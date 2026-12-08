# Privacy

**Covers:** what personal data SnapPick holds, where it lives, who can see it, what never leaves which zone, and what the user controls.
**Does not cover:** database permissions in detail ([DATABASE.md](./DATABASE.md)), function checks ([BACKEND_AND_SECURITY.md](./BACKEND_AND_SECURITY.md)).

Sources: `AGENTS.md` (rule 6), `PRODUCT.md`, `supabase/migrations/`, `supabase/functions/`, `apps/mobile/src/lib/` (`consent.ts`, `detector/upload.ts`, `pickup/proof.ts`, `pickup/routing.ts`, `account/delete-stored-files.ts`), `apps/admin/src/lib/lab/server/`.

## The rules

1. **Exact coordinates and addresses exist in one table only:** `pickup_request_private_details`. Public surfaces use a point snapped to a 0.01° grid (about 1 km) and the district.
2. **A collector sees the address only after claiming** the pickup, and only while it is `accepted` or `in_progress`.
3. **No user id, photo, note, address or exact coordinate goes into a language-model prompt, a cache key or a log.** The one exception: the admin's own training photos may be sent to the `ai-label` function. Photos shared by app users are never sent.
4. **Photos are shrunk to 800 px and stripped of EXIF and GPS data** on the phone before upload (scan photos and proof photos).
5. **Sharing photos for training is opt-in** and needs two separate switches (below).
6. **No routing or map service receives the exact pickup point or the collector's position.**
7. **Public statistics hide any figure based on fewer than 5 households.**

## Privacy zones

```mermaid
flowchart LR
  subgraph Phone["Zone 1: the user's phone"]
    P1["Original photos and GPS"]
    P2["Detection runs here"]
    P3["Straight-line distance computed here"]
  end

  subgraph Private["Zone 2: Supabase, private"]
    D1["pickup_request_private_details: exact point and address"]
    D2["scans bucket: shrunk photos, no EXIF, only if consent"]
    D3["proofs bucket: shrunk proof photos"]
    D4["profiles, scans, detections"]
  end

  subgraph Limited["Zone 3: shown to other people"]
    L1["Collector who claimed: address via edge function"]
    L2["Other collectors: grid-snapped pin and district"]
  end

  subgraph Public["Zone 4: public"]
    U1["public_* tables: counts by period and district, 5-household rule"]
  end

  subgraph Admin["Zone 5: admin computer"]
    A1["Approved training photos, copies"]
  end

  subgraph Third["Zone 6: third parties"]
    T1["OpenAI: SnapBot text, published figures, admin's own photos"]
    T2["Firebase: push messages and tokens"]
    T3["Kaggle or Colab: approved training zip"]
  end

  P1 -->|"EXIF stripped, 800 px, consent"| D2
  P1 -->|"proof photo"| D3
  D1 --> L1
  D1 -.->|"snapped to 0.01 degrees"| L2
  D4 -->|"aggregated hourly"| U1
  D2 -->|"admin reviews and approves"| A1
  A1 -->|"24 h signed link"| T3
```

Nothing in zone 1 goes anywhere without the user acting or consenting. Exact coordinates stay in zones 1 and 2, and reach zone 3 only for the collector who claimed.

## What is stored, and for how long

| Data | Where | Who can see it | Notes |
|---|---|---|---|
| Name, phone | `profiles` | The user; admins through the admin tools | Editable by the user. |
| Consent switches and their versions | `profiles` | The user | `image_storage_consent` (Photo Backup), `training_opt_in` (AI Model Training), a safety acknowledgement. Each stores a timestamp and a version (`CONSENT_VERSION` is 1 in `consent.ts`). |
| Scans and detections | `scans`, `detections` | The user | Created even without photo consent; the photo itself is optional. |
| Scan photos | `scans` bucket, in the owner's folder | The owner; admins | Uploaded only with both switches on, and only if selected. Each scan has a `retention_date` (90 days by default in `upsert_scan`). |
| Exact address and point | `pickup_request_private_details` | The requester; the collector who claimed | Never in public views. |
| Proof photos | `proofs` bucket | The requester and the collector (5-minute signed link); admins | JPEG, 800 px, no EXIF. Must be captured within 12 hours. Retention default 90 days (`retention_until`). |
| Ratings | `pickup_ratings` | The two people involved; admins | Only collectors are rated. |
| Push tokens | `push_tokens` | The user | Deleted with the account. |
| Language-model usage | `llm_usage` | Admins | Counts and token numbers, not the question text. |
| Feedback form answers | `uat_responses` | Admins only | Anonymous: an automatic participant number (P01, P02, ...), role, optional gender, age group, device model and Android use, answers and free-text comments. No name, email or address is asked; participants are told not to write personal details. Kept until an admin deletes them. |
| Public statistics | `public_*` | Everyone | Aggregates by period and district. No user ids, names, notes, addresses, photos, exact points, or times finer than a day. |

A daily job (`purge-expired`, once deployed and scheduled by migration `20261126000400`) deletes scan and proof photos after their retention date. Copies the admin already pulled into the training pool, training zips on Kaggle and trained models are not recalled.

## Training photos

Two switches must both be on: **Photo Backup** and **AI Model Training**. Then a scan may be selected (uncertain detections, user corrections, and a 5% random sample), up to a daily cap of 20 per user. Selected photos go to the private `scans` bucket.

The admin pulls new shared photos into a Review inbox, checks each one, and only approved photos are packed into a training zip. If the owner stops sharing, their photo is removed from the pool at the next check. Location data is never part of training data. Full flow: [DATA_FLOWS.md](./DATA_FLOWS.md).

## What third parties receive

| Service | Receives | Does not receive |
|---|---|---|
| OpenAI, via `snapbot-chat` | The user's question and a short item context (cut to 100 characters) | User ids, photos, addresses, coordinates. The cache key is a hash of the question and item context. |
| OpenAI, via `dashboard-ai` | The website's message and the published figures for the chosen period and district | Anything from private tables. |
| OpenAI, via `ai-label` | One of the admin's own photos at a time | Any photo from an app user. |
| Firebase Cloud Messaging | The push token, a generic message such as "Your pickup is completed.", and the request id and status | Addresses, coordinates, names or photos (checked in `notify/index.ts`). |
| Kaggle or Colab | The approved training zip through a signed link | Any Supabase key. |
| Routing services | Nothing | Everything. The OSRM call was removed on 2026-11-24; the app shows a straight-line distance and time computed on the phone, and real directions come from the collector's own maps app. |

## User controls

- **Profile** switches for Photo Backup and AI Model Training can be turned off at any time. Turning one off withdraws it from the scans already saved: the admin's next sync removes those photos from the training pool, and photos still queued on the phone are not uploaded. Photos already copied into a training zip or used to train a model are not recalled.
- **Sign out** removes the phone's notification token from the account.
- **Proof photos** of a pickup that awaits confirmation or is disputed are kept as evidence, even if the collector deletes their account at that time.
- **Delete account** the app first removes every scan photo and proof photo the user uploaded from storage (`delete-stored-files.ts`; deleting the account alone would leave the files), then calls `delete_user_account`. That function cancels the user's unfulfilled requests, releases claims they held, and deletes the account; foreign keys remove their profile, scans, detections, feedback, queue rows, push tokens, ratings and their own requests. If a collector deletes their account while a request is awaiting confirmation or disputed, the request keeps going with no collector and ends through auto-completion or the admin's dispute decision (decision of 2026-11-24).

## Known limits

- The public dashboard's custom date range could, in principle, let someone compare two ranges a few days apart and infer what a few households did. A 7-day minimum limits this (from the website doc; not re-tested).
- Admin training copies live on the admin's computer under `ml/data/` (ignored by Git). Keep that disk protected.
- Reading the code is not a privacy audit. A review by a person who did not write it is still needed before a public release.
