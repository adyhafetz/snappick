# Admin operations

**Covers:** the recurring jobs an admin does by hand – deciding disputes, making a detector model live, rolling it back, resetting to the built-in model, checking the audit log, and moderation (reports, account removal).
**Does not cover:** how a model is trained and compared ([DETECTOR_WORKFLOW.md](./DETECTOR_WORKFLOW.md)); screens and sign-in ([ADMIN_OVERVIEW.md](./ADMIN_OVERVIEW.md)); the pickup flow itself ([PICKUP_MARKETPLACE.md](../mobile/PICKUP_MARKETPLACE.md)).
**Source of truth:** the SQL functions `resolve_dispute`, `admin_approve_model_version`, `admin_rollback_model_version`, `admin_delete_model_version` (see `supabase/migrations/`), and `apps/admin/src/app/disputes/page.tsx` and `apps/admin/src/app/(detector)/models/page.tsx`.

## 1. Disputes

A requester can dispute a pickup while it is `awaiting_confirmation` (the 48-hour confirmation window). The request becomes `disputed`. The admin opens **Disputes**, looks at the collector's proof photo (a one-hour signed link from the `proofs` bucket), then picks an outcome and may write a note (max 1,000 characters; a default note is used if left empty).

| Outcome | Effect on the request | Effect on the collector |
|---|---|---|
| **Upheld** (the requester was right) | `not_collected` | A 1-star rating "Dispute upheld" is recorded and the collector's average is refreshed. The requester can use **Request Again**. |
| **Rejected** (the proof is valid) | `completed` | None. |
| **Inconclusive** (closed with no judgement) | `completed` | None. |

Rules enforced by `resolve_dispute` (`20261112000100_pickup_expiry_timeouts_relist.sql`):

- Only an admin can call it (`ADMIN_REQUIRED`), only on an open dispute (`DISPUTE_NOT_OPEN`) and only while the request is `disputed` (`REQUEST_NOT_DISPUTED`).
- Each resolution writes one `audit_log` row (`dispute_resolved`) with the request, the outcome and the collector.
- If the collector has deleted their account, the request has no collector; the dispute is still resolved normally and no rating is written.

If nobody decides, a request left in `awaiting_confirmation` is completed automatically 48 hours after the proof was submitted (`auto_complete_pickups`, every 15 minutes). A `disputed` request is not auto-completed, so open disputes wait for an admin. Check **Overview → open disputes** regularly.

## 2. Detector model: release, roll back, reset

Models are managed on the **Release** page (`/models`). A candidate arrives there from the Detector flow at **0% rollout** (it is not live and no phone is offered it).

| Action | What it does | Database function |
|---|---|---|
| **Use** | Makes that version live for everyone (rollout 100%). The previous live model becomes `archived` (the built-in model returns to `bundled_fallback`). A model below 65% mAP shows a warning and the button reads "Go live anyway". | `admin_approve_model_version(version, 100)` |
| **Reset to base model** (round arrow on the live card) | Rolls the live version back (`rolled_back`, 0%) and makes the built-in `v0` the live model again. Phones switch back to the file inside the app; nothing is downloaded. | `admin_rollback_model_version(version, reason)` |
| **Delete** (trash icon) | Removes a rejected version and its file in the `models` bucket. The live model and `v0` cannot be deleted; the database enforces it as well. | `admin_delete_model_version(version)` |
| **Upload** | Registers a `.tflite` trained elsewhere as the next `vN`. It must be a real TensorFlow Lite file; the page computes its SHA-256. | file upload to the `models` bucket, then a `model_versions` upsert |

Notes:

- The page always uses 100% when you press **Use**. The SQL function also accepts 1–99 (staged rollout, status `rolling_out`) and 0 (approved but not live); the page does not offer these.
- Any earlier version can be made live again with **Use**; that is the normal rollback path. A rolled-back or archived model keeps its file.
- `v0` (the model bundled inside the app) cannot be rolled back or deleted. It is also what every phone falls back to if a downloaded model fails to load or fails during a scan. See [EXPORT_AND_DEPLOYMENT.md](../ml/EXPORT_AND_DEPLOYMENT.md) for how the bundled file itself is replaced (an app release, not an admin action).
- Phones are offered a new live model when the Home tab opens (checked at most every 6 hours; "Later" is remembered 24 hours) or when the user taps **Check for Detector Update** in Profile. The phone checks the SHA-256 before using it.
- A signed-in user can see only models whose status is `approved`, `rolling_out` or `stable`; candidates are visible to admins only (migration `20261124000400`).

**Before you press Use:** scan real, messy photos on a phone with the candidate, and compare its accuracy with the live model on the same test photos. A newly trained model is not automatically better. See [MODEL_SELECTION_STUDY.md](../ml/MODEL_SELECTION_STUDY.md).

## 3. The audit log

Every admin action that changes a model or resolves a dispute writes a row to `audit_log` (actor, action, table, record, metadata). Only admins can read it (policy `audit_admin_only`). The actions recorded in the migrations are:

| `action` | Written by | Metadata |
|---|---|---|
| `dispute_resolved` | `resolve_dispute` | request id, outcome, collector id |
| `model_rolled_back` | `admin_rollback_model_version` | version, reason, restored version |
| `model_deleted` | `admin_delete_model_version` | version |
| `model_approved` | `admin_approve_model_version` | version and rollout percent (metadata keys not listed here; read from the migration, not the live table) |

There is no screen for the audit log; read it in the Supabase SQL editor, for example:

```sql
select created_at, action, metadata from public.audit_log order by created_at desc limit 50;
```

Nothing in the app lets anyone switch off or edit the audit log; do not weaken that.

## 4. Moderation

- **Training photos.** Photos from app users appear in Detector → Review only when the user turned on both Photo Backup and AI Model Training, and are approved or rejected there. Photos whose owner stops sharing are removed on the next sync. Users' photos are never sent to an AI service.
- **Reports.** The `reports` table exists for a future "report a user or pickup" feature. No app screen reads or writes it yet. A reporter can only create and read their own reports; only admins can change them (migration `20261124000500`). Until a screen exists, use the SQL editor.
- **Removing an account.** Users delete their own account in the app (their stored photos go first). If a collector deletes theirs while a request is `awaiting_confirmation` or `disputed`, the request keeps no collector and the existing flows finish it (decision of 2026-11-24, see [DECISIONS.md](../dev/DECISIONS.md)). There is no admin screen for suspending users.

## 5. Routine checklist

| When | Check |
|---|---|
| Daily while pilot users exist | Overview: open disputes, label edits waiting. |
| After approving photos | Run the Detector flow only when enough new approved photos exist. |
| After a model goes live | Watch for failures reported by users; roll back with **Reset to base model** if needed. |
| After any migration or function change | Follow [RELEASE_CHECKLIST.md](../dev/RELEASE_CHECKLIST.md). |

## Unverified

- The audit actions were read from the migrations, not queried from the live table.
- No automated test covers the Release page buttons; they were exercised by hand in earlier sessions only.
