# SnapPick Development Guide

Day-to-day workflow. SnapPick is developed and tested **directly against the remote Supabase project** (linked with the Supabase CLI). There is no local Supabase workflow, and all code is Android only.

## 1. Prerequisites

Versions that work on the development machine are in [ENVIRONMENT.md](./ENVIRONMENT.md). In short: Node 24, npm, JDK 21, Android SDK (API 37, NDK 30) with `adb`, the Supabase CLI, Git, and an Android phone with USB debugging. Keep the repository at a short path such as `C:\Projects\snappick`; long Windows paths break Android native builds.

## 2. One-time setup

```powershell
git clone <repo> C:\Projects\snappick
cd C:\Projects\snappick
supabase login
supabase link --project-ref <your-project-ref>
```

Environment files (never commit real values):

| File | Variables |
|---|---|
| `apps/mobile/.env` | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, optional `EXPO_PUBLIC_MAP_STYLE_URL` |
| `apps/admin/.env.local` | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `KAGGLE_USERNAME`, `KAGGLE_KEY`, `KAGGLE_KERNEL_SLUG`, optional `KAGGLE_KERNEL_TITLE` |
| `apps/web/.env.local` | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`; optional server-only `DASHBOARD_AI_SECRET` (AI via the `dashboard-ai` function, see below), or `OPENAI_API_KEY` and `OPENAI_MODEL` for local use only; optional APK values `NEXT_PUBLIC_APK_*` |
| Supabase function secrets (`supabase secrets set`) | Listed in `supabase/functions/.env.example`: `OPENAI_API_KEY`, `LLM_ENABLED`, `LLM_DAILY_LIMIT`, `LLM_TEST_FORCE_TIMEOUT` (a test switch named in the example file, keep `false`; no code under `supabase/functions` reads it as of 2026-11-24, so its effect is unverified). Read by the functions but **not listed in that example file**: `DASHBOARD_AI_SECRET` (the same value as in `apps/web/.env.local`; lets the website call `dashboard-ai`), `OPENAI_MODEL` and `OPENAI_LABEL_MODEL` (optional), and for `notify`: `NOTIFY_SECRET`, `FCM_PROJECT_ID`, `FCM_CLIENT_EMAIL`, `FCM_PRIVATE_KEY` (Firebase service account). Names read from the function code, not checked against the deployed project. |

Copy `.env.example` in each folder and fill it in. The service-role key and the OpenAI key never go into the mobile app, the admin app or git. The service-role key is used only inside Supabase edge functions (Supabase provides it to them); it is never given to the mobile app, the admin app or Kaggle. The training notebook needs no Supabase secrets (see [KAGGLE_SETUP.md](./KAGGLE_SETUP.md)).

Google sign-in and Firebase push notifications are configured in Google Cloud and Firebase. The Android package name is `com.snappick.mobile`.

## 3. Run the mobile app

```powershell
cd apps\mobile
npm install
npx expo run:android      # first time, and after any native change
npx expo start            # day-to-day; reloads JavaScript changes
```

- Use the **development build**, not Expo Go (MapLibre, TFLite and Google sign-in are native).
- A new native library or config plugin needs `npx expo run:android` again, not a reload.
- After changing `metro.config.js`, run `npx expo start -c`.
- The scanner copies the bundled model to a cache file with `expo-asset` and loads that file, because react-native-fast-tflite only reads URLs and file paths (a release build's bundled asset is a bare resource name, which crashed scanning before this). In a development build the copy comes from your laptop's Metro server, so the first launch needs the phone to reach the laptop. A release build was scanned on a phone on 2026-11-17 and worked; relaunching with no network was not tested.

## 4. Run the admin dashboard

```powershell
cd apps\admin
npm install
npm run dev               # http://localhost:3001
```

Sign in with an account that has `profiles.is_admin = true`. See [KAGGLE_SETUP.md](./KAGGLE_SETUP.md) before training.

## 5. Tests and checks

```powershell
cd apps\mobile
npm test                  # Vitest unit tests (pure TypeScript)
npm run typecheck
cd ..\admin
npx tsc --noEmit
```

**Backend checks against the remote project** (`supabase/tests/remote-e2e.mjs`) sign in as the two test accounts and check permissions, privacy, proof rules, disputes, ratings and limits. They create and cancel pickup requests, so they only run when you opt in:

```powershell
cd supabase\tests
npm install
$env:E2E_CONFIRM_REMOTE = "yes"
$env:SUPABASE_URL = "..."; $env:SUPABASE_ANON_KEY = "..."
$env:TEST_USER_A_EMAIL = "test_a@gmail.com"; $env:TEST_USER_A_PASSWORD = "..."
$env:TEST_USER_B_EMAIL = "test_b@gmail.com"; $env:TEST_USER_B_PASSWORD = "..."
npm run test:remote
```

Behaviour that depends on time (claim expiry after 24 hours, auto-complete after 48 hours) cannot be waited for. To test it, backdate a test request with SQL and call `expire_unstarted_pickup_claims(now())` or `auto_complete_pickups(now())`.

## 6. Database

```powershell
supabase migration new <name>     # create supabase/migrations/<timestamp>_<name>.sql
supabase db push --linked --dry-run
supabase db push --linked         # apply to the remote project
supabase db query --linked "select ..."   # run SQL against the remote project
```

Rules: schema changes only through migration files; never edit an applied migration (add a new one); keep migrations small and reversible where possible. Edge functions are deployed with `supabase functions deploy <name>`.

Test data helpers (run from `apps/mobile`):

| Command | Effect |
|---|---|
| `npm run db:clean -- --yes` | Deletes scans, pickups, proofs, ratings and disputes on the linked remote project. **Keeps users and profiles.** Refuses to run without `--yes` (AGENTS.md rule 7: confirm with the user first). |
| `npm run db:seed` | Runs `scripts/seed/accounts.sql`: states for every mobile screen for the two test accounts. |
| `npm run db:reset` | Clean, then seed. |
| `npm run db:demo -- --yes` | **The one to use for a demo.** Resets the remote project to accounts only, then seeds everything below in order (dashboard community, test accounts in every state, the demo account, training scans with real photos and label edits), and prints a summary. `--from N` resumes at step N. |
| `npx supabase db query --linked -f scripts/clean_all_data.sql` | Resets the remote project to **accounts only**: keeps the four real accounts (`<your-email>`, `test_a`, `test_b`, `test_admin`), the districts, rule sets and model v0; deletes every sample user and all activity, the AI caches and the dashboard figures. Does not delete files in storage. A single transaction that stops if one of the four accounts is missing. |

These act on the **linked remote project**, so only use them while it holds test data.

### Seeding the demo (run in this order)

Each file can be run with `node scripts/run-sql.mjs <file> --yes` (works without the Supabase CLI; one-time setup: `cd scripts && npm install`, then copy `scripts/.env.example` to `scripts/.env.local` and set `SUPABASE_DB_URL` from Supabase, Connect, Session pooler, URL-encoding any special characters in the password), with `npx supabase db query --linked -f <file>`, or by pasting it into the Supabase SQL editor. The runner refuses to connect to any project other than this one, and `--record` also records a migration file in Supabase's history. Every seeded user is tagged (`@demo.snappick.test`, or the test and demo accounts), dates are counted back from today, and re-running replaces the previous run.

1. `scripts/seed/community.sql`: about 120 residents and 16 collectors with six months of scans, pickups, ratings and a few disputes across the 13 districts, for the public dashboard. It refreshes the dashboard figures at the end.
2. `scripts/seed/accounts.sql`: the two test accounts in every state (pending, accepted, in progress, awaiting confirmation, completed, disputed, cancelled; open pins on the Collect map). It uses the one sample proof photo that already sits in the `proofs` bucket, so do not delete that file.
3. `scripts/seed/demo_account.sql`, then `node supabase/tests/seed-demo.mjs` (see its header for the variables): makes the Google demo account look lived-in, with open pins from the test accounts and a pickup awaiting confirmation with a real proof upload. Remove with `scripts/seed/clean_demo_account.sql` and `seed-demo.mjs clean`.

`scripts/clean_all_data.sql` resets everything back to the four accounts. `scripts/seed-training-data.mjs` (step 5 of `db:demo`) signs in as the test accounts and does what the phone does after a scan, with about 28 real photos from the public datasets on this computer (`ml/data`): scans with boxes in the six labels, about one box in five given a wrong model label, user corrections, removed boxes and user-added items, so the admin Dataset and Feedback pages have content. `scripts/seed/training_status.sql` then marks those samples as uploaded (users cannot update `feedback_samples` themselves). Still to build: candidate models for the Models page (a real one comes from a retrain) and disputes with proof photos.

## 7. Common problems

| Symptom | Fix |
|---|---|
| Model file not found / Metro errors about `.tflite` | `tflite` must be in `resolver.assetExts`; then `npx expo start -c`. Keep model files outside `src/app` (Expo Router treats that folder as routes). |
| `react-native-fast-tflite` errors | Load with a delegates list (`[]` for CPU) and pass and receive `ArrayBuffer`s. Read the input layout (channels-first or last) from the tensor shapes. |
| Map does not render | MapLibre needs the new architecture and a development build. Coordinates are `[longitude, latitude]`. |
| Android build fails with a path-too-long error | Move the repository to a shorter path. |
| Admin shows "Access denied: account is not an admin" | Set `is_admin = true` on that profile. |
| Detector pages say a lab file is missing | Run the admin app from the computer that holds the repository (`ml/datasets.json`). |
