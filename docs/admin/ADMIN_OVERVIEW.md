# Admin dashboard overview

**Covers:** what the admin dashboard (`apps/admin`) is, who can sign in, how access is enforced, and what each non-Detector page is for.
**Does not cover:** the Detector pages (photos, review, train, compare) – see [DETECTOR_WORKFLOW.md](./DETECTOR_WORKFLOW.md); day-to-day rules for disputes and model releases – see [OPERATIONS.md](./OPERATIONS.md).
**Source of truth:** `apps/admin/src` (pages, `middleware.ts`, `lib/supabase-server.ts`) and the admin functions in `supabase/migrations/`.

## What it is

A Next.js 15 (App Router) app that runs on port 3001 (`npm run dev` in `apps/admin`). It is the single place where the owner of SnapPick looks after the things users cannot: disputes, the detector model, and the training photos. It talks to the same Supabase project as the phone app, **using the signed-in admin's own session**. There is no service-role key in the admin app, so every action is still checked by the database's Row Level Security (RLS) and by `is_admin()` inside the SQL functions.

## Who can sign in

Only accounts whose `profiles.is_admin` is `true`.

| Check | Where | Behaviour |
|---|---|---|
| Sign-in page | `app/login/page.tsx` | After a successful Supabase sign-in it reads `profiles.is_admin`; a non-admin is refused ("Access denied: account is not an admin"). |
| Every page and API route | `middleware.ts` | Reads the session on each request. Not signed in → redirected to `/login`; signed in but not admin → redirected to `/login?error=unauthorized`. Static files and images are not gated. If the Supabase URL or anon key is missing it answers `503` and serves nothing (fails closed). |
| API routes | `lib/supabase-server.ts` | Re-checks `is_admin` on the server before running. |
| Database | RLS and `is_admin()` | Even a forged request cannot read or change admin-only rows. |

**How to make someone an admin.** `is_admin` cannot be changed through the app or the normal client (migration `20261124000300` removed it from the columns a user may update, and a trigger also blocks it). Set it with SQL as the project owner, for example in the Supabase SQL editor:

```sql
update public.profiles set is_admin = true where id = '<user id>';
```

This is a security-sensitive change; do it only for people who should see proof photos and decide disputes.

## Pages

| Page | Route | What the admin does |
|---|---|---|
| Overview | `/` | Sees the live model, how many photos are ready, the photos waiting in Review ("To review"), open disputes, and the new-photos bar. |
| Disputes | `/disputes` | Opens the proof photo and the two sides, then upholds, rejects or closes a dispute (rules in [OPERATIONS.md](./OPERATIONS.md)). |
| Release (Models) | `/models` | Lists model versions; makes one live with **Use**, resets to the built-in model, deletes a rejected one, or uploads a `.tflite` trained elsewhere. |
| Detector steps | `/data`, `/review`, `/train`, `/results` | The model-improvement flow. Described in [DETECTOR_WORKFLOW.md](./DETECTOR_WORKFLOW.md). It needs the repository on the computer running the admin app. |
| Evaluation | `/evaluation` | The project's test records, with CSV export (below). |
| Sign-in | `/login` | Admin sign-in. |

The Overview, Disputes and Release pages work from the database alone. The Detector steps read and write the `ml/` folder and use the Kaggle credentials in the admin's server-side settings: on the developer's computer that is the repository, and on the server it is kept in Docker volumes ([deploy/README.md](../../deploy/README.md)).

## Evaluation

Four tabs for the project's evaluation (accuracy, function and usability):

| Tab | Shows | Source |
|---|---|---|
| ML metrics | mAP50, mAP50-95, size and phone speed per run; per class scores; precision, recall and F1 from the `detection_metrics` key of a results file (the four study runs have it; a new run needs `ml/baseline/detection_metrics.py`). The confusion matrix panel is archived: its code stays in `MlTab.tsx` behind `SHOW_CONFUSION_MATRIX = false` | `ml/baseline/experiments/*.json`, so it needs the repository on the same computer |
| Black-box tests | The test cases with expected and actual result, pass / fail / blocked, date and tester; add, edit, delete | `test_cases` table (141 cases in 23 groups, in testing order: app, website, admin including retraining; all start as not run) |
| UAT | Responses by role and gender, task completion and ease, acceptance statements, comments; delete a response (removes its UAT and SUS answers) | `uat_responses` table, filled by the website's `/feedback` |
| SUS | Mean, median, range and standard deviation of SUS for the app and the dashboard, the mean answer per statement, and each participant's answers and score | the same responses |

A SUS score is: odd items (answer − 1), even items (5 − answer), summed and multiplied by 2.5. 68 is the commonly cited average. The CSV files open in Excel. UAT and SUS each have their own CSV (matched by the automatic participant number). Both write every choice in English whatever language the participant used (`response_language` shows which); typed comments (UAT file) stay as written, for translating by hand. The form itself stays one form with two marked parts: 1 UAT (tasks, statements, comments) and 2 SUS.

## Google Drive (your own photos)

Drive is where the owner's own training photos come from. On the Detector's **Photos** page the owner connects it, and the admin finds or creates `snappick/images`. **Upload** saves photos there and adds them to Review; **Add** brings in photos dropped into the folder with the Drive app (JPEG, PNG or WebP under 25 MB, each file once), together with new app-user photos; **Open Drive** opens the folder. Deleting a photo in the admin does not delete it from Drive. Photos from app users stay in Supabase.

- OAuth as the owner (not a service account), with `drive.file` and `drive.readonly`. The second is a **restricted** scope: Google shows an "unverified app" warning, which the owner accepts for their own account. The admin reads only that folder, although the permission itself covers the whole Drive.
- The refresh token is stored on the admin server (`ml/data/google-drive.json`), encrypted with a key made from the client secret. **Disconnect** deletes it and revokes it at Google.
- Set `GOOGLE_DRIVE_CLIENT_ID`, `GOOGLE_DRIVE_CLIENT_SECRET` and `ADMIN_URL`. That client's consent screen must be **In production**, otherwise Google ends the connection after 7 days.

## Configuration

`apps/admin/.env.local` (copy `.env.example`):

| Variable | Use |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public values; same project as the phone app. |
| `KAGGLE_USERNAME`, `KAGGLE_KEY`, optional `KAGGLE_BASELINE_SLUG` | Only for starting training runs on Kaggle (see [RUNNING_TRAINING.md](../ml/RUNNING_TRAINING.md)). Never leave the admin app. |

Only public values may use the `NEXT_PUBLIC_` prefix. The Drive client secret and the Kaggle key are server-side only. The service-role key and the OpenAI key never enter the admin app (AGENTS.md rule 5). AI label suggestions go through the `ai-label` Supabase edge function, which keeps the OpenAI key in Supabase secrets; see [BACKEND_AND_SECURITY.md](../architecture/BACKEND_AND_SECURITY.md).

## How the pieces connect

```mermaid
flowchart LR
  Admin[Admin browser] -->|signed-in admin session| App[apps/admin on port 3001]
  App -->|RLS + is_admin| DB[(Supabase)]
  App -->|ai-label, admin only| Fn[Edge function]
  App -->|Detector only, local repo| ML[ml/ folder + Kaggle]
  DB --> Phone[Phone app gets the live model]
```

## Tests

`npm run typecheck` and `npm test` in `apps/admin` (Vitest, mostly the lab logic). See [TESTING.md](../dev/TESTING.md). The sign-in redirect and middleware have no automated test; they were checked by hand in a browser.

## Known limits

- The admin app has no role levels: an admin can do everything an admin can do. There is no per-action approval.
- Since 2026-11-28 it also runs at `https://snappick-admin.adyhafetz.dev` ([deploy/README.md](../../deploy/README.md)); Google sign-in was checked there by the owner. The Detector pages are not usable on the server.
