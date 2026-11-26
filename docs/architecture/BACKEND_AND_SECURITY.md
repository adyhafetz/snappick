# Backend and security

**Covers:** the six edge functions, how each one checks who is calling, rate limits, secrets, and the security rules the project follows.
**Does not cover:** tables and row level security ([DATABASE.md](./DATABASE.md)), personal data handling ([PRIVACY.md](./PRIVACY.md)).

Sources: `supabase/functions/*/index.ts`, `supabase/config.toml`, the `.env.example` files in each app, migrations `20261124000100` to `20261124000700`.

## Edge functions

All are Deno functions on Supabase.

| Function | Who may call it | Check in the code | Does | Limits |
|---|---|---|---|---|
| `snapbot-chat` | Signed-in users | `verify_jwt = true`, then `auth.getUser` | Answers recycling questions with OpenAI (default model `gpt-4o-mini`, from `OPENAI_MODEL`). Falls back to built-in advice if the key is missing or the call fails. | 30 model calls per user per hour (counted in `llm_usage`). Only a single-turn question is cached (14 days, `instruction_cache`); the server ignores assistant turns sent by the client. The item context is cut to 100 characters and stripped of control characters. |
| `dashboard-ai` | The public website server | `verify_jwt = false`; header `x-dashboard-secret` compared in constant time with `DASHBOARD_AI_SECRET` | Language-model gateway for the website's chat and report text. | At most 4 messages and about 12,000 characters per call. The website adds its own per-IP limits. |
| `ai-label` | Admins | `verify_jwt = true`, `auth.getUser`, then `profiles.is_admin` must be true (else 403) | Suggests a material and box for one photo the admin added. | One JPEG of about 1 MB (base64 up to 1.4 million characters). Never receives photos from app users. |
| `notify` | The database trigger only | `verify_jwt = false`; header `x-notify-secret` compared in constant time with `NOTIFY_SECRET` | Sends a push through Firebase Cloud Messaging to the requester and collector of a request. | The body must hold a valid UUID and one of the nine pickup statuses. |
| `purge-expired` | The daily database job only | `verify_jwt = false`; header `x-notify-secret` compared with `NOTIFY_SECRET` | Deletes scan and proof photos past their retention date. | At most 500 files per run. |
| `get-pickup-private-details` | A collector of that request | Token checked with `auth.getUser`; the function then calls `get_pickup_private_details_for_collector` with the service role | Returns the exact address, unit, landmark, access note and point. | Only while the caller is the collector and the status is `accepted` or `in_progress`. Otherwise 403. |
| `get-pickup-proof` | The requester or the collector of that request | `verify_jwt = true`, token checked, participant check | Returns a signed link to the latest proof photo. | The link is valid for 300 seconds. |

`get-pickup-private-details` and `purge-expired` run with `verify_jwt = false` and check the caller themselves: the first the user's token, the second the server-only notify secret.

### How the database calls `notify`

The trigger `pickup_notify_status` (after an update of `status` on `pickup_requests_public`) runs `notify_pickup_status_change`. That function reads the project URL, anon key and `notify` secret from Supabase Vault and calls the function with `pg_net`. If Firebase settings or push tokens are missing, `notify` returns `sent: 0` and does nothing.

## Secrets: where each lives

| Secret | Lives in | Never in |
|---|---|---|
| Supabase service-role key | Supabase edge function environment only | The mobile app, the admin app, the website, Git, Kaggle |
| `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENAI_LABEL_MODEL` | Supabase secrets | Any app (the website's `OPENAI_API_KEY` is a local-only alternative, not for production) |
| `DASHBOARD_AI_SECRET` | Supabase secrets and `apps/web/.env.local` | Git |
| `NOTIFY_SECRET` and the Firebase values (`FCM_PROJECT_ID`, `FCM_CLIENT_EMAIL`, `FCM_PRIVATE_KEY`) | Supabase secrets; the notify secret also in Vault | Git |
| Kaggle credentials (`KAGGLE_USERNAME`, `KAGGLE_KEY`, `KAGGLE_BASELINE_SLUG` (optional)) | `apps/admin/.env.local` on the admin's computer | The mobile app, the website, Git |

Public values only go in `EXPO_PUBLIC_*` and `NEXT_PUBLIC_*` variables (the Supabase URL and anon key, the Google web client id, the map style URL, the site URL, APK download details). A grep of `apps/admin/src`, `apps/web/src` and `apps/mobile/src` found no use of the service-role key. `.env.example` files are kept current and `.env` files are ignored by Git.

## Security rules in force

1. **Row level security on every table**, plus column grants on `profiles` so a user cannot change their own rating or admin flag. See [DATABASE.md](./DATABASE.md).
2. **Writes through functions.** The pickup tables have only read policies; changes go through `security definer` functions that check `auth.uid()`, state and limits.
3. **Admin checks in two places.** The admin app's middleware protects every page and API route, and the database re-checks `is_admin()` in policies and functions. The admin app runs with the signed-in admin's session, not a service key.
4. **Private buckets only.** Photos are read through signed links that expire (300 seconds for proofs, 600 seconds for model downloads, 24 hours for training zips).
5. **Constant-time secret compare** in the two functions that accept a shared secret.
6. **Models are verified.** A phone checks a downloaded model's SHA-256 against the registry before using it, and falls back to the bundled model on any mismatch or failure.
7. **Candidate models are hidden** from ordinary users; only admins can read them.
8. **Public data is aggregated.** The website reads only `public_*` snapshot tables and two functions, and any figure from fewer than 5 households is hidden.
9. **Audit trail.** Dispute decisions and model changes are written to `audit_log`.
10. **Least privilege on grants.** `anon` has no write grants on `profiles`, and the model-registry functions are not callable by `anon`.

## Known limits

- The website's in-memory per-IP rate limits are per server instance, so several instances would each keep their own count (from the old website doc; not re-tested).
- `get-pickup-private-details` and `notify` were read, not run, for this doc. The remote end-to-end script `supabase/tests/remote-e2e.mjs` covers permissions, privacy, proofs, disputes, ratings and limits; see [TESTING.md](../dev/TESTING.md).
- Reading policies and functions from the live project does not prove they are correct under attack; it shows what is configured.
