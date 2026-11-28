# Setup and environment

**Covers:** what to install, how to configure the three apps, how to run them, and the facts about the development machine and test phone.
**Does not cover:** running tests ([TESTING.md](./TESTING.md)), building a release ([RELEASE_CHECKLIST.md](./RELEASE_CHECKLIST.md)), training ([RUNNING_TRAINING.md](../ml/RUNNING_TRAINING.md)).
**Source of truth:** each app's `package.json` and `.env.example`, `apps/mobile/app.json`, `supabase/config.toml`. Machine rows were recorded from commands on 2026-11-24 (see "Unverified").

SnapPick is **Android only** and is developed and tested directly against the **linked remote Supabase project**. There is no local Supabase workflow.

## 1. Machine and toolchain

| Item | Value |
|---|---|
| OS | Windows 11 (build 10.0.26300); PowerShell, Git Bash also available |
| Repository path | `C:\Projects\snappick` – keep it short; long Windows paths break Android native builds |
| Node.js / npm | 24.20.0 / 11.19.0 |
| Git | 2.56.0 |
| JDK | OpenJDK Temurin 21.0.12.1 |
| `adb` | 1.0.41 |
| Android SDK | Platform API 37, Build-Tools 37.0.0, NDK 30.0.16248370, CMake 4.1.2 (`ANDROID_HOME` = `%LOCALAPPDATA%\Android\Sdk`) |
| Supabase CLI | 2.119.0 installed globally; the root `package.json` also pins `supabase` ^3.1.0, used as `npx supabase` |
| Python | Not needed for training (Kaggle or Colab). Only the optional `scripts/import_perak_districts.py` uses it |

### Test phone

Redmi Note 10 (model M2101K7AG), Android 12 (MIUI), USB debugging on. On Xiaomi phones also enable "Install via USB"; for notification tests set the app's battery mode to "No restrictions" and enable Autostart. The phone has a "Dual apps" copy of SnapPick; launching from `adb`, choose the first (non-dual) one.

### Project identifiers (do not change)

| Item | Value |
|---|---|
| Android package | `com.snappick.mobile` (`app.json`, `android/app/build.gradle`; `versionCode 1`, `versionName 1.0.0`) |
| Supabase region | `ap-southeast-1` (Singapore) |
| Supabase project | the linked remote project (`supabase link`) |

### Key library versions

| App | Versions (from the old ENVIRONMENT guide, checked 2026-11-24) |
|---|---|
| Mobile | Expo ~57.0.27, expo-router ~57.0.25, React Native 0.86.3, React 19.2.3, NativeWind ^4.2.7, react-native-fast-tflite 3.0.1, MapLibre 11.5.0, `@supabase/supabase-js` 2.117.2, google-signin 16.1.5 |
| Admin | Next.js 15.5.29, React ^19, Tailwind ^3.4.1, `@supabase/ssr` ^0.5.2 |
| Web | Next.js ^15.5.29, React ^19, Tailwind ^3.4.1 |

Use `npx expo install` for Expo packages so versions stay compatible with SDK 57. Run `npm ls` in an app to see exact installed versions.

## 2. One-time setup

```powershell
git clone <repo> C:\Projects\snappick
cd C:\Projects\snappick
npm install                                    # root: installs the Supabase CLI only
npx supabase login
npx supabase link --project-ref <your-project-ref>
```

Each app is its own package root (no root workspace): `apps/mobile`, `apps/admin`, `apps/web`, plus `scripts` and `supabase/tests`. Run `npm install` inside each one you use.

### Environment files (never commit real values)

Copy each `.env.example` and fill it in. Only public values may use `EXPO_PUBLIC_*` or `NEXT_PUBLIC_*`.

| File | Variables |
|---|---|
| `apps/mobile/.env` | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, optional `EXPO_PUBLIC_MAP_STYLE_URL`, `EXPO_PUBLIC_WEB_URL` (the published website, no trailing slash) |
| `apps/admin/.env.local` | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `KAGGLE_USERNAME`, `KAGGLE_KEY`, optional `KAGGLE_BASELINE_SLUG` |
| `apps/web/.env.local` | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`; optional server-only `DASHBOARD_AI_SECRET`; `OPENAI_API_KEY` and `OPENAI_MODEL` for local use only; optional `NEXT_PUBLIC_APK_*` |
| Supabase function secrets (`npx supabase secrets set`) | In `supabase/functions/.env.example`: `OPENAI_API_KEY`, `LLM_ENABLED`, `LLM_DAILY_LIMIT`, `LLM_TEST_FORCE_TIMEOUT`. Also read by function code but **not in that file**: `DASHBOARD_AI_SECRET` (same value as the website's), `OPENAI_MODEL`, `OPENAI_LABEL_MODEL`, and for `notify`: `NOTIFY_SECRET`, `FCM_PROJECT_ID`, `FCM_CLIENT_EMAIL`, `FCM_PRIVATE_KEY` |

The names were read from the function code on 2026-11-25 (`Deno.env.get`), not checked against the deployed project. `LLM_ENABLED`, `LLM_DAILY_LIMIT` and `LLM_TEST_FORCE_TIMEOUT` were not found in a `Deno.env.get` search of `supabase/functions` on 2026-11-25, so whether they have any effect is **unverified**; keep `LLM_TEST_FORCE_TIMEOUT=false`.

The service-role key and the OpenAI key never go into the mobile app, the admin app, the website or git. Google sign-in and Firebase push are configured in Google Cloud and Firebase. The admin dashboard signs in with email and password or with Google; either way the account needs `profiles.is_admin`. For Google, enable the provider in Supabase Auth and add `http://localhost:3001/**` under Authentication → URL Configuration → Redirect URLs.

## 3. Run each app

**Mobile** (needs a development build; Expo Go does not work):

```powershell
cd apps\mobile
npm install
npx expo run:android      # first time, and after any native change
npx expo start            # day to day; reloads JavaScript
```

- A new native library or config plugin needs `npx expo run:android` again, not a reload.
- After changing `metro.config.js`, run `npx expo start -c`.
- Keep model files outside `src/app` (Expo Router treats that folder as routes) and keep `tflite` in `resolver.assetExts`.
- The scanner copies the bundled model to a cache file with `expo-asset` and loads that file; `react-native-fast-tflite` only reads URLs and file paths. In a development build that copy comes from the laptop's Metro server, so the first launch needs the phone to reach the laptop.

**Admin** (port 3001):

```powershell
cd apps\admin
npm install
npm run dev
```

Sign in with an account whose `profiles.is_admin` is true ([ADMIN_OVERVIEW.md](../admin/ADMIN_OVERVIEW.md)). Run it on the computer that holds the repository if you use the Detector steps.

**Website** (port 3002):

```powershell
cd apps\web
copy .env.example .env.local
npm install
npm run dev
```

## 4. Database and functions

```powershell
npx supabase migration new <name>                 # creates supabase/migrations/<timestamp>_<name>.sql
npx supabase db push --linked --dry-run           # preview
npx supabase db push --linked                     # apply to the REMOTE project (confirm first)
npx supabase db query --linked "select ..."       # run SQL against the remote project
```

Rules: the schema changes only through migration files; never edit an applied migration (add a new one); never change the schema in the dashboard. Applying migrations and deploying functions is covered in [RELEASE_CHECKLIST.md](./RELEASE_CHECKLIST.md).

### Sample data (run from `apps/mobile`)

These act on the **linked remote project**. Confirm before running any of them (AGENTS.md rule 7). Each refuses to run without `--yes`.

| Command | Effect |
|---|---|
| `npm run db:seed -- --yes` | Adds 136 sample accounts with six months of activity, a pickup in every state, open map pins, proof photos and training scans. Changes no existing account. Refuses to run twice. `--no-photos` adds database rows only; `--photos-only` repeats the photo steps. |
| `npm run db:unseed -- --yes` | Removes the seeded accounts, their data and their photos. |
| `npm run db:clean -- --yes` | Deletes **all** scans, pickups, proofs, ratings and disputes, of real accounts too. Keeps users and profiles; does not delete files in storage. |
| `npm run db:reset -- --yes` | Unseed, clean, then seed. |

**Seeded accounts.** Invented Malaysian names with `@example.com` addresses, marked `"seeded": true` in `raw_app_meta_data` (users cannot change it). Sign in as `aisyah.rahman@example.com` or `weijie.lim@example.com`: each requests some pickups and collects others. No admin account is created.

**Password.** Every seeded account uses `12345678` (`SEED_PASSWORD` in the environment replaces it). Anyone who knows or guesses an address can sign in, and a signed-in collector can claim real requests and see their address once started. Seed for a demonstration, then unseed before real people use the app.

**Limits.** The data is synthetic: say so wherever dashboard figures from it are shown. Open and active pickups expire after 7 to 14 days (unseed and seed again). Proof and scan photos come from the public datasets under `ml/data/public`, so remove the seeded data before retraining. Photo steps need `apps/mobile/.env`, `npm install` in `scripts` and in `apps/admin`.

`node scripts/run-sql.mjs <file> --yes` runs one SQL file without the Supabase CLI (one-time: `cd scripts && npm install`, copy `scripts/.env.example` to `scripts/.env.local`, set `SUPABASE_DB_URL` from Supabase → Connect → Session pooler). The runner refuses to connect to any other project. Seed details are in the headers of `scripts/db-seed.mjs` and the files under `scripts/seed/`.

## 5. Common problems

| Symptom | Fix |
|---|---|
| Model file not found / Metro errors about `.tflite` | `tflite` must be in `resolver.assetExts`; then `npx expo start -c`. |
| `react-native-fast-tflite` errors | Load with a delegates list (`[]` for CPU); pass and receive `ArrayBuffer`s; read the input layout from the tensor shapes. |
| Map does not render | MapLibre needs the new architecture and a development build. Coordinates are `[longitude, latitude]`. |
| Android build fails with a path-too-long error | Move the repository to a shorter path. |
| After a model swap the phone still has the old model | Gradle re-bundling was skipped; see [RELEASE_CHECKLIST.md](./RELEASE_CHECKLIST.md). |
| Admin shows "Access denied: account is not an admin" | Set `is_admin = true` on that profile with SQL. |
| Detector pages say a lab file is missing | Run the admin app from the computer that holds the repository. |

## Unverified

- Android SDK, NDK, CMake and test-phone rows were last re-checked on 2026-11-06; the rest on 2026-11-24.
- The old note that a release build was scanned on a phone on 2026-11-17 and that relaunching with no network was not tested is carried over unchanged.
