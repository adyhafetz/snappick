# AGENTS.md: rules for the AI assistant working on SnapPick

Read this file first in every session. The docs index is `docs/README.md`: architecture in `docs/architecture/`, the mobile app in `docs/mobile/`, the model study and training in `docs/ml/`, the retraining flow in `docs/admin/DETECTOR_WORKFLOW.md`, setup, tests and decisions in `docs/dev/`.

## Working rules

1. **Do what was asked.** Keep changes focused. Do not refactor unrelated code; if a fix requires touching something else, say so.
2. **Diagnose before changing code** when something fails. Read the exact error, find the cause, then fix it.
3. **Pinned versions.** Use `npx expo install` for Expo packages. Never guess a library API: read the installed package's types or the official docs first. If you cannot verify an API, say so.
4. **Migrations only.** The database schema changes only through files in `supabase/migrations/`. Never edit the schema in the dashboard and never rewrite an applied migration; add a new one.
5. **No secrets in code.** Only public values go in `EXPO_PUBLIC_*` and `NEXT_PUBLIC_*`. The service-role key and OpenAI key never enter the mobile app, the admin app or git. Kaggle credentials and the Google Drive client secret never enter the mobile app, git or any `NEXT_PUBLIC_*` value: they exist only in the admin's **server-side** settings (`apps/admin/.env.local`, or `deploy/.env` on the server). Keep `.env.example` files current and `.env` files ignored.
6. **Privacy by design.** Exact coordinates exist only in `pickup_request_private_details`. Never put user IDs, images, notes, addresses or exact coordinates in LLM prompts, cache keys or logs. The one exception is the admin's own training photos, which the admin may send to the `ai-label` edge function (key in Supabase secrets); photos shared by app users are never sent.
7. **Test against the remote project.** Development and testing use the linked remote Supabase project. Before running anything destructive on it (deleting data, dropping tables, `db:clean`), confirm with the user. Prefer a transaction that rolls back when you only need to check behaviour.
8. **Be honest about limits.** Mark anything unverified, simulated or simplified. Never claim a test passed that was not run. End a piece of work by listing the checks that were run and what was not tested.
9. **Keep docs current.** When behaviour changes, update the matching file in `docs/` in the same change.

## Repository layout

Single Git repository with **independent package roots** (no root JavaScript workspace; the root `package.json` exists only to install the Supabase CLI): `apps/mobile` (Expo), `apps/admin` (Next.js admin dashboard; its Detector section is the former Dataset Lab), `apps/web` (Next.js public website and dashboard), `apps/video` (Remotion project for the marketing video, see `docs/web/MARKETING_VIDEO_PLAN.md`), `ml` (Kaggle notebook `baseline/baseline_training.ipynb`, dataset registry `datasets.json`, relabel decisions in `relabels/`; the admin's Detector section drives it, on the computer that holds the repo or on the server, where it keeps its files in Docker volumes), `supabase` (migrations, functions, seed, remote test script), `scripts`, `docs`. Each JavaScript app has its own `package.json` and lockfile.

## Project facts that must not drift

- **Android only.** No iOS code, CoreML or APNs.
- **Detector:** YOLO (Ultralytics) exported to TFLite, run on device with `react-native-fast-tflite`. **The bundled model (v0) and the app use 6 labels** since 2026-11-19, in fixed order: `plastic`, `glass`, `metal`, `paper` (paper and cardboard together), `food_waste`, `general_waste`. They replaced the earlier 7 labels (`metal`, `trash`, `glass`, `paper`, `cardboard`, `plastic`, `biological`); the mapping and reasons are in `docs/ml/DATASETS.md` and the stored data was converted by migration `20261119000100`. Batteries, bulbs, e-waste and other hazards remain manual safety declarations. Class names are plain text, never database enums.
- **Everything about the model comes from `apps/mobile/assets/models/model_manifest.json`** (labels, input size and layout, output format, NMS, thresholds) and is checked against the loaded model's tensor shapes. Never hard-code them.
- **Model flow:** the detector is final: **YOLO26 Small**, chosen from a four-model comparison (YOLO11n, YOLO11s, YOLO26n, YOLO26s on identical settings; `docs/ml/MODEL_SELECTION_STUDY.md`). It is the bundled model (internal version name `v0`, which every fallback, rollback and delete rule points at). Retraining is the admin Detector section's six steps: Photos, Review, Recipe (built-in or saved recipes; default `standard`), Train (one Retrain action on Kaggle: model, public datasets and settings are locked, the recipe is the one choice, approved SnapPick photos are added), Compare (graphs and table), Release (a finished run is sent to Release as a candidate at 0% rollout and the admin decides whether it goes live). The bundled file is replaced only by a deliberate, documented change (`docs/ml/EXPORT_AND_DEPLOYMENT.md`), never by an update, and any model load or inference failure falls back to it. See `docs/admin/DETECTOR_WORKFLOW.md`.
- **Statuses, RPCs, edge functions, tables, buckets, environment variable names** are defined by the migrations and `docs/architecture/SYSTEM_OVERVIEW.md`. Keep them identical across the app, admin and database.

## Known gotchas

- Keep model files outside `src/app` (Expo Router treats that folder as routes).
- Metro needs `tflite` in `resolver.assetExts`. After Metro config changes run `npx expo start -c`.
- fast-tflite only loads URLs and file paths: never pass it a `require()`d asset directly (a release build crashes with `MalformedURLException`); copy the bundled model with `expo-asset` first (see `scanner.ts`).
- fast-tflite: load with a delegates list (`[]` for CPU); pass and receive `ArrayBuffer`s. Exported models differ in input layout (channels-first vs channels-last) and output format; read them from the tensor shapes.
- MapLibre: coordinates are `[longitude, latitude]`; new architecture only; development build, not Expo Go. `Marker` has no clustering.
- A native library change needs a native rebuild (`npx expo run:android`), not a reload.
- Keep the repository path short on Windows (path-length limits in Android native builds).
- After changing the bundled model or `model_manifest.json`, Gradle can skip re-bundling (`createBundleReleaseJsAndAssets UP-TO-DATE`) and silently reinstall the OLD model. Run `cd apps/mobile/android && ./gradlew :app:createBundleReleaseJsAndAssets --rerun`, then `:app:assembleRelease`, and check that `unzip -p app-release.apk res/*.tflite | sha256sum` matches the manifest before testing on a phone.
- Measure every pipeline stage (centre crop, resize, JPEG decode, tensor creation, inference, decode, NMS) separately; do not copy timings from another model.

## Style

TypeScript strict. Small pure modules with unit tests for anything with logic (transforms, decode, NMS, rules, queues). Clear error messages shown to users. Commit messages: `feat: ...`, `fix: ...`, `docs: ...`.
