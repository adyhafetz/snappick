# Data flows

**Covers:** how data moves through SnapPick in the five main cases: a scan, a shared photo becoming training data, a pickup request, a model update, and a collector reading an address.
**Does not cover:** table columns ([DATABASE.md](./DATABASE.md)), rules and permissions ([BACKEND_AND_SECURITY.md](./BACKEND_AND_SECURITY.md)), the screens ([APP_OVERVIEW.md](../mobile/APP_OVERVIEW.md)).

Sources: `apps/mobile/src/lib/detector/` (`scanner.ts`, `persistence.ts`, `upload.ts`, `upload-queue.ts`, `active-learning.ts`, `manager.ts`), `supabase/migrations/`, `apps/admin/src/lib/lab/server/community.ts`.

## 1. A scan, from photo to saved result

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant App as Mobile app
  participant TF as On-device model
  participant DB as Supabase
  participant ST as Storage scans bucket

  U->>App: Take or pick a photo
  App->>TF: Centre crop, resize to the manifest size, run on the CPU
  TF-->>App: Raw output
  App->>App: Decode boxes, apply NMS, apply thresholds
  App-->>U: Boxes with material and confidence
  U->>App: Confirm, fix or add items
  App->>App: Show the preparation guide
  App->>DB: RPC upsert_scan, upsert_detections, upsert_feedback_sample
  Note over App,DB: If this fails (no network) the whole session is kept on the phone and saved at the next Home visit
  App->>App: Decide whether the photo is selected for upload
  opt Consent and selected and under the daily cap
    App->>ST: Upload the photo, 800 px, no EXIF
    App->>DB: RPC set_scan_image_path
  end
```

What each step uses:

- **Steps 2 to 4** are on the phone only. The model file, labels, input size, output format, NMS (IoU 0.5, at most 30 boxes) and thresholds (0.8 confident, 0.25 uncertain) come from `model_manifest.json`, checked against the loaded model. See [SCANNER_AND_DETECTOR.md](../mobile/SCANNER_AND_DETECTOR.md).
- **Step 7** saves the scan record and its detections. No photo leaves the phone yet.
- **The upload decision** needs both `image_storage_consent` (Photo Backup) and `training_opt_in` (AI Model Training), a selection reason, and room under the daily cap (`check_daily_upload_cap`, 20 per user per UTC day by default). Selection reasons in `active-learning.ts`: `uncertain` (a detection scoring 0.40 to 0.79), `corrected` (the user changed a label), `mismatch`, and `random_5pct` (a 5% random sample of confident scans).
- Uploads go through a second queue on the phone (`upload-queue.ts`) that retries when the phone is online again. A queued scan from another account on the same phone is never uploaded.

## 2. A photo becoming training data

```mermaid
flowchart TD
  A["Scan photo uploaded by a consenting user"] --> B[("scans bucket + scans table")]
  X["Admin own photos in Google Drive snappick/images"] --> C
  B -->|"Add: admin session pulls new scans"| C["Review inbox in the admin app: photo and the boxes the app found"]
  C --> D{"Admin decision"}
  D -->|"Approve"| E["Approved SnapPick photos"]
  D -->|"Reject / Remove"| F["Not used"]
  C -.->|"Ask AI, own photos only"| G["ai-label edge function"]
  G -.-> C
  E --> H["Retrain: locked setup + approved photos"]
  H -->|"zip in training-data bucket, 24 h signed link"| I["Kaggle or Colab GPU"]
  I --> J["Result file + .tflite on the admin's computer"]
  J --> K["Compare, then Send to Release as a candidate"]
```

Rules that hold at every step:

- A photo from an app user reaches training only if that user turned on both switches. If the user later stops sharing, the photo is removed from the pool on the next check.
- Each photo is cut to the centre square the phone sees, and arrives with the boxes the app found. If the user changed or removed a label, the admin sees that in Review. **Approve** keeps the label as it now stands; **Reject** discards the edit.
- **Ask AI** (the `ai-label` function) is admin-only and only ever receives photos the admin added. **Photos from app users are never sent to an AI service.**
- Only approved photos are packed into the zip. Kaggle never receives a Supabase key; it downloads the zip through the signed link.
- All shots of one item go to training or to testing together, so the test score stays honest.

Details: [DETECTOR_WORKFLOW.md](../admin/DETECTOR_WORKFLOW.md), [DATA_CLEANING_AND_REVIEW.md](../ml/DATA_CLEANING_AND_REVIEW.md).

## 3. A pickup request, from request to completion

```mermaid
stateDiagram-v2
  [*] --> pending: create_pickup_request
  pending --> cancelled: requester cancels
  pending --> accepted: collector claims
  pending --> expired: pickup time ended
  accepted --> pending: collector releases or 24 h without starting
  accepted --> in_progress: collector starts
  accepted --> expired: pickup time ended, collector cleared
  in_progress --> awaiting_confirmation: proof photo submitted
  in_progress --> not_collected: collector reports a reason, or 12 h after pickup time ended
  awaiting_confirmation --> completed: requester rates and confirms, or auto 48 h after submission
  awaiting_confirmation --> disputed: requester disputes before the deadline
  disputed --> completed: admin rejects or marks inconclusive
  disputed --> not_collected: admin upholds, collector gets 1 star
  not_collected --> pending: requester relists
  expired --> pending: requester relists
  completed --> [*]
  cancelled --> [*]
```

Notes (from migrations `20261018000100`, `20261018000300`, `20261101000100`, `20261105000300`, `20261112000100`, `20261124000600`):

- **Limits:** at most 5 open requests per requester and at most 3 active claims (`accepted` or `in_progress`) per collector, at most 10 claims in 24 hours, and no re-claim of a released request that day. You cannot claim your own request.
- **Proof:** a submitted proof must exist in storage (at least 1 KB), be a JPEG, and have been captured within the last 12 hours.
- **Not collected:** the collector gives a reason (`contaminated`, `missing`, `unsafe`, `access_issue`, `other`) and may attach evidence.
- **Confirming** is done only by rating the collector 1 to 5 stars (`rate_and_confirm_pickup`). The requester has 48 hours before auto-completion.
- **Relisting** (`relist_pickup`) puts a `not_collected` or `expired` request back to `pending`. The previous collector's checklist results are cleared and the 5-open-requests limit applies again.
- The three `pg_cron` jobs that move requests on their own are in [SYSTEM_OVERVIEW.md](./SYSTEM_OVERVIEW.md). A trigger on `pickup_requests_public` (`pickup_notify_status`, after an update of `status`) calls `notify`, which sends a push to the requester and collector.
- Screens and rules from the user's side: [PICKUP_MARKETPLACE.md](../mobile/PICKUP_MARKETPLACE.md).

## 4. A model update reaching a phone

```mermaid
sequenceDiagram
  autonumber
  participant App as Mobile app
  participant DB as Supabase
  participant ST as Storage models bucket

  App->>DB: RPC get_eligible_model_for_user (Home opens, at most every 6 h, or Profile check)
  DB-->>App: Live model and whether this user's rollout bucket is eligible
  App->>App: Ask "Better detector available. Update now?"
  App->>ST: Signed link for the file (valid 600 s), download once
  App->>App: Check SHA-256 against the registered value
  alt Checksum matches
    App->>App: Store the file, mark the version active, use it from the next scan
  else Mismatch, load failure or scan failure
    App->>App: Delete the download and keep or fall back to the bundled model
  end
```

- The bundled model is never overwritten by an update. It changes only through a deliberate release of a new app build.
- "Later" is remembered for 24 hours.
- The admin side (register as candidate, **Use**, rollback) is in [OPERATIONS.md](../admin/OPERATIONS.md). File and contract: [EXPORT_AND_DEPLOYMENT.md](../ml/EXPORT_AND_DEPLOYMENT.md).

## 5. A collector reading the address

```mermaid
sequenceDiagram
  autonumber
  actor C as Collector
  participant App as Mobile app
  participant EF as get-pickup-private-details
  participant DB as Supabase

  C->>App: Open a claimed pickup
  App->>EF: request_id with the collector's token
  EF->>DB: get_pickup_private_details_for_collector (service role)
  Note over DB: Returns data only if this user is the collector and the status is accepted or in_progress
  DB-->>EF: Address, unit, landmark, access note, exact point
  EF-->>App: Details, or 403
  App->>App: Straight-line distance and time computed on the phone
```

Before claiming, a collector sees only the grid-snapped pin and the district. No routing service receives any coordinates. See [PRIVACY.md](./PRIVACY.md).
