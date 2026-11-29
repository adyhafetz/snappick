# Database

**Covers:** the tables, views, functions, storage buckets and access rules of the Supabase project, and how the schema is changed.
**Does not cover:** how the app uses them step by step ([DATA_FLOWS.md](./DATA_FLOWS.md)), edge functions and secrets ([BACKEND_AND_SECURITY.md](./BACKEND_AND_SECURITY.md)).

Sources: `supabase/migrations/` (the only way the schema changes). The table, policy, function, bucket and job lists below were also read from the live remote project on 2026-11-25. If a migration was added after that, the migration wins.

## Rules for changing it

- Every schema change is a new file in `supabase/migrations/`, applied with `npx supabase db push --linked`. Never edit the schema in the Supabase dashboard and never rewrite an applied migration; add a new one.
- Ask before running anything destructive on the remote project. Development and tests use that one project; there is no local Supabase.
- Class names (the six labels) are plain text columns, not database enums.

## Main tables (ER diagram)

```mermaid
erDiagram
  profiles ||--o{ scans : "user_id"
  scans ||--o{ detections : "scan_id"
  scans ||--o| feedback_samples : "scan_id"
  scans ||--o{ scan_upload_queue : "scan_id"
  scans ||--o{ label_feedback : "scan_id"
  profiles ||--o{ pickup_requests_public : "requester_id"
  profiles ||--o{ pickup_requests_public : "collector_id"
  perak_districts ||--o{ pickup_requests_public : "district_id"
  pbt_rule_sets ||--o{ pickup_requests_public : "rule_set_id"
  pickup_requests_public ||--|| pickup_request_private_details : "request_id"
  pickup_requests_public ||--o{ pickup_waste_items : "request_id"
  pickup_requests_public ||--o{ pickup_proofs : "request_id"
  pickup_requests_public ||--o{ pickup_ratings : "request_id"
  pickup_requests_public ||--o{ disputes : "request_id"
  pickup_waste_items ||--o{ label_feedback : "pickup_waste_item_id"
  profiles ||--o{ push_tokens : "user_id"

  profiles {
    uuid id PK
    text display_name
    bool image_storage_consent
    bool training_opt_in
    bool is_admin
    numeric rating_avg
  }
  scans {
    uuid id PK
    uuid user_id FK
    text model_version
    text image_path
    timestamptz retention_date
  }
  detections {
    uuid id PK
    uuid scan_id FK
    text app_class
    numeric score
    text source
  }
  pickup_requests_public {
    uuid id PK
    uuid requester_id FK
    uuid collector_id FK
    enum status
    geography approximate_location
    jsonb material_summary
  }
  pickup_request_private_details {
    uuid request_id PK
    geography exact_location
    text street
    text unit_number
  }
  pickup_proofs {
    uuid id PK
    uuid request_id FK
    text storage_path
    timestamptz captured_at
  }
  pickup_ratings {
    uuid id PK
    uuid collector_id FK
    int rating
  }
  disputes {
    uuid id PK
    uuid request_id FK
    enum outcome
  }
  model_versions {
    uuid id PK
    text version
    text status
    int rollout_percent
    text sha256
  }
```

`model_versions` has no foreign keys: it is the model registry and stands alone. `scans.user_id` and `pickup_requests_public.requester_id` and `collector_id` point at `auth.users` (the same ids as `profiles.id`).

## All tables

| Group | Tables | Purpose |
|---|---|---|
| Users | `profiles`, `push_tokens` | Name, phone, consent switches, `is_admin`, collector rating; Firebase push tokens. |
| Scanning | `scans`, `detections`, `label_feedback`, `feedback_samples`, `scan_upload_queue` | A scan and its detections; label changes by the user; which scans are selected for training upload and their upload state. |
| Pickups | `pickup_requests_public`, `pickup_request_private_details`, `pickup_waste_items`, `pickup_proofs`, `pickup_ratings`, `disputes`, `pickup_claim_log` | The request, its private address, the declared items, proof photos, ratings and disputes. |
| Reference | `perak_districts`, `pbt_rule_sets` | District outlines (PostGIS); the recycling rule sets with versions. |
| Models | `model_versions` | The registry: version, status, rollout percent, SHA-256, size, scores, storage path. |
| Assistant | `instruction_cache`, `llm_usage` | Cached SnapBot answers; one row per language-model call, used for the per-user limit. |
| Safety and audit | `reports`, `audit_log` | Reserved for a future "report a user" feature (no app code uses it yet); admin actions. |
| Evaluation | `uat_responses`, `test_cases` | Anonymous answers from the website's feedback form; the black-box test cases and their latest results (migrations `20261128000100` to `20261128000400`; the last one replaced the plan with the full ordered set). |
| Public statistics | `public_meta`, `public_stats_period`, `public_stats_monthly`, `public_stats_materials` | Hourly snapshots read by the public website. |

Row level security is **on for every table**.

Three views serve the app's lists: `pending_pickup_marketplace` (the collector map, grid-snapped), `my_pickup_requests` and `my_claimed_pickups`.

## Access rules

Writes to the pickup tables go through RPC functions, not direct updates. The policies are:

| Table | Who can read or write |
|---|---|
| `profiles` | Own row. Signed-in users can update only 10 safe columns (name, phone, consent and acknowledgement fields with their timestamps and versions, training opt-in); `rating_avg`, `rating_count` and `is_admin` are written only by server functions (migration `20261124000300`). `anon` has no write grant. A trigger lets only an admin create an admin profile or change `is_admin`; other updates to an admin's profile, such as their rating, are allowed (migration `20261129000100`). |
| `scans`, `detections`, `label_feedback`, `scan_upload_queue`, `push_tokens` | Own rows only. |
| `feedback_samples` | Read and update own; admins everything. Users cannot insert directly (migration `20261124000200`); rows come from `upsert_feedback_sample`. |
| `pickup_requests_public` | Requester reads own. Collectors read through the views and RPCs. |
| `pickup_request_private_details` | The requester reads own. A collector gets the address only through the edge function after claiming. |
| `pickup_waste_items`, `pickup_proofs`, `disputes` | Participants (requester and collector) read. |
| `pickup_ratings` | The two people involved and admins read. |
| `model_versions` | Admins everything. Anonymous and signed-in users can read only non-candidate versions (migration `20261124000400`); the app reads them through `get_eligible_model_for_user`. |
| `reports` | A reporter can insert and read their own; only admins change them (migration `20261124000500`). |
| `pbt_rule_sets`, `perak_districts` | Signed-in users read; admins write. |
| `llm_usage`, `audit_log` | Admins only. |
| `uat_responses` | Admins read and delete. Nobody inserts directly: anyone (also `anon`) submits through `submit_uat_response`. |
| `test_cases` | Admins only. |
| `instruction_cache` | RLS on with no policy: only the service role (the edge function) touches it. |
| `public_*` | Anyone (anon and signed-in) can read. |

## Functions

All are `security definer` unless noted. Functions called by users check `auth.uid()` or `is_admin()`; the ones for the server (scheduled jobs, edge functions) are not granted to users.

| Area | Functions |
|---|---|
| Scanning | `upsert_scan`, `upsert_detections`, `upsert_feedback_sample`, `set_scan_image_path`, `check_daily_upload_cap` (default 20 per user per UTC day) |
| Pickups | `create_pickup_request`, `cancel_pickup_request`, `claim_pickup_request`, `release_pickup_request`, `start_pickup`, `submit_collection`, `rate_and_confirm_pickup`, `raise_dispute`, `resolve_dispute`, `relist_pickup`, `resolve_pickup_area`, `get_pickup_private_details_for_collector`, `is_pickup_participant`, `refresh_collector_rating` |
| Scheduled | `expire_unstarted_pickup_claims`, `auto_complete_pickups`, `expire_overdue_pickups`, `refresh_public_stats` |
| Models | `get_eligible_model_for_user`, `compute_user_rollout_bucket` (not `security definer`), `admin_approve_model_version`, `admin_rollback_model_version`, `admin_delete_model_version` |
| Accounts and stats | `handle_new_user`, `delete_user_account`, `get_home_stats`, `is_admin`, `get_public_districts`, `get_public_range_stats` |
| Evaluation | `submit_uat_response` (callable without sign-in; checks consent, lists and SUS values; refuses more than 300 responses an hour) |
| Triggers and helpers | `prevent_profile_privilege_escalation`, `notify_pickup_status_change`, `broadcast_pickup_marketplace_refresh`, `set_updated_at`, `public_stats_hide_small_counts` |

`get_eligible_model_for_user` and `compute_user_rollout_bucket` are not callable by `anon` (migration `20261124000400`).

## Rules the database enforces

- At most **5 open requests** per requester and **3 active claims** per collector. At most 10 claims in 24 hours, and no second claim of a released request that day (`pickup_claim_log`, not readable by users). You cannot claim your own request.
- A submitted proof must exist in storage (at least 1 KB), be a JPEG, and have been captured within the last 12 hours.
- Only `rate_and_confirm_pickup` confirms a pickup, and it locks the row first (migration `20261124000600`).
- An upheld dispute sets the request to `not_collected` and records a 1-star rating for the collector. Every dispute resolution is written to `audit_log`.
- Public statistics: any figure based on fewer than 5 households is stored as null and its household count as 0. If the hidden districts could still be worked out from the statewide total, the next smallest are hidden too (`stats_hidden_districts`).
- Retention: a scan's photo is kept at most 90 days and proof photos until `retention_until`; a daily job calls the `purge-expired` function (`list_expired_files`, `mark_files_purged`). The address is returned to a collector only while the pickup is `in_progress`.
- Consent: switching Photo Backup or AI Model Training off also clears that flag on the scans already saved, and a new scan can never claim more than the profile allows (triggers on `profiles` and `scans`).
- Proof files: a collector can add files in their own folder; a submitted proof cannot be replaced, and cannot be deleted while the pickup awaits confirmation or is disputed.

## Storage buckets

All four are private (checked on the remote project).

| Bucket | Holds | Limits | Who |
|---|---|---|---|
| `scans` | Scan photos, in a folder named by the owner's user id | none set | Owner reads and writes; admins read. |
| `proofs` | Proof photos | JPEG only, 10 MB | Owner writes; participants get a 5-minute signed link from `get-pickup-proof`; admins read. |
| `models` | `.tflite` model files, one per registered version | none set | Signed-in users read; admins write. |
| `training-data` | Zips of approved training photos for one run | 50 MB | Admins only. Handed to the training notebook through a 24-hour signed link. |

## Scheduled jobs

The `pg_cron` jobs are listed in [SYSTEM_OVERVIEW.md](./SYSTEM_OVERVIEW.md).

## The model registry

`model_versions` currently holds the bundled model as `v0` (role `champion`, status `stable`, 100% rollout). New versions (`v1`, `v2`, ...) are registered by the admin app as `candidate` at 0% rollout. **Use** makes one live; the previous live model becomes archived. A user's rollout bucket is `md5(user id)` reduced to 0 to 99, so each user has a fixed bucket, and a version is offered when the bucket is below its rollout percent. The `v0` row's checksum, size and scores are changed by a migration whenever the bundled file is replaced. See [OPERATIONS.md](../admin/OPERATIONS.md) and [EXPORT_AND_DEPLOYMENT.md](../ml/EXPORT_AND_DEPLOYMENT.md).

## Not verified here

- The exact column lists in the ER diagram are a selection, not the full tables. Read the migrations for all columns.
- The `v0` row's scores in the live database were not checked against the current bundled model.
