# Release checklist

**Covers:** the steps to ship a change: applying database migrations, deploying edge functions, building the Android app with the chosen detector model, checking the model file is really inside the build, and checking the admin and website apps.
**Does not cover:** training a model ([RUNNING_TRAINING.md](../ml/RUNNING_TRAINING.md)); how to decide which model wins ([MODEL_SELECTION_STUDY.md](../ml/MODEL_SELECTION_STUDY.md)); what the manifest fields mean ([EXPORT_AND_DEPLOYMENT.md](../ml/EXPORT_AND_DEPLOYMENT.md)).
**Source of truth:** AGENTS.md (rules and gotchas), `apps/mobile/android`, `apps/mobile/assets/models/model_manifest.json`, `supabase/config.toml`.

Anything that changes the live remote project is **hard to reverse and affects real users**: state exactly what will run and get the owner's yes first (AGENTS.md rule 7).

```mermaid
flowchart TD
  A[Code and docs reviewed] --> B[Typecheck + unit tests]
  B --> C{Database change?}
  C -- yes --> D[Dry run, confirm, db push]
  C -- no --> E
  D --> E{Function change?}
  E -- yes --> F[Deploy functions, confirm]
  E -- no --> G
  F --> G[Rebuild Android release]
  G --> H[Check model hash inside the APK]
  H --> I[Test on the phone]
  I --> J[Update docs and commit]
```

## The release key

Run `scripts/create-release-key.ps1` once, in your own PowerShell window. It creates the key and `signing.properties` in `<home>/snappick-keys` (outside Git); **back that folder up**. Release builds are then signed with it (config plugin `apps/mobile/plugins/withReleaseSigning.js`); without the folder they use the debug key. After creating or changing the key: add its **SHA-1** to the Android OAuth client in Google Cloud (Google sign-in), and uninstall the old app once, because an app signed with another key cannot be installed over it.

For the APK you share, set `EXPO_PUBLIC_WEB_URL=https://snappick.adyhafetz.dev` in `apps/mobile/.env` and build for 64-bit ARM phones only (`-PreactNativeArchitectures=arm64-v8a`), which makes the file much smaller but leaves out 32-bit phones.

## 1. Before anything

- [ ] `git status` is understood; nothing unrelated is staged.
- [ ] Typecheck and unit tests pass in each app you changed ([TESTING.md](./TESTING.md)).
- [ ] No secrets in the diff. `.env`, `.env.local` stay ignored; `.env.example` files list every variable name that is needed. Service-role, OpenAI and Kaggle keys appear in no app code.
- [ ] Docs in `docs/` match the new behaviour (AGENTS.md rule 9).

## 2. Database migrations

Migrations are the only way the schema changes. Never edit the schema in the dashboard and never rewrite an applied migration; add a new one.

```powershell
npx supabase db push --linked --dry-run     # shows what would be applied
```

Read the dry run and each new `supabase/migrations/*.sql` file (grants, policies, data changes). Then, **after confirmation**:

```powershell
npx supabase db push --linked --yes
```

The CLI labels the linked project "production" and refuses to run without consent, so `--yes` is needed in a non-interactive shell. Afterwards check that the file appears in the migration list and run the remote checks ([TESTING.md](./TESTING.md)).

## 3. Edge functions

Functions: `snapbot-chat`, `dashboard-ai`, `ai-label`, `notify`, `get-pickup-private-details`, `get-pickup-proof`. JWT settings are in `supabase/config.toml` (`dashboard-ai` and `notify` use `verify_jwt = false` because they check their own shared secret).

Deploy one function at a time, after confirmation:

```powershell
npx supabase functions deploy <name> --project-ref <ref> --use-api --yes
```

`--use-api` deploys without Docker. If a function fails to bundle, read the exact error (an earlier deploy failed on a raw U+2028 character in a regex literal in `snapbot-chat`; the fix was to write it as ` `). New secrets are set with `npx supabase secrets set NAME=value` and must also be named in the matching `.env.example` ([SETUP_AND_ENVIRONMENT.md](./SETUP_AND_ENVIRONMENT.md) lists names that are missing from `supabase/functions/.env.example`).

## 4. Android release build with the chosen model

The bundled model is `apps/mobile/assets/models/waste_detector_v0.tflite`; `model_manifest.json` beside it describes it (version name `v0` stays because every fallback, rollback and delete rule points at it). Replacing the file is one deliberate change; see [EXPORT_AND_DEPLOYMENT.md](../ml/EXPORT_AND_DEPLOYMENT.md) for the contract and the replacement steps. When the file or manifest changed:

1. Confirm the manifest matches the file: its `sha256`, labels (`plastic, glass, metal, paper, food_waste, general_waste`), input size, output shape, framework version and metrics.
2. Force Gradle to re-bundle. Gradle can skip re-bundling (`createBundleReleaseJsAndAssets UP-TO-DATE`) and silently reinstall the **old** model:

```powershell
cd apps\mobile\android
.\gradlew.bat :app:createBundleReleaseJsAndAssets --rerun
.\gradlew.bat :app:assembleRelease
```

(AGENTS.md writes the Unix form `./gradlew`; on Windows PowerShell use `gradlew.bat`.) A new native library or config plugin needs a rebuild through `npx expo run:android` instead of a reload.

3. Check the model inside the APK (`apps/mobile/android/app/build/outputs/apk/release/app-release.apk`) matches the manifest:

```bash
cd apps/mobile/android/app/build/outputs/apk/release
unzip -p app-release.apk 'res/*.tflite' | sha256sum
grep '"sha256"' ../../../../../../assets/models/model_manifest.json
```

Both hashes must be identical. In PowerShell, `Get-FileHash` on a copy of the extracted file does the same. If the APK holds more than one `.tflite`, extract and hash each.

4. Install on the test phone, scan real messy photos, and check scan speed and the confident/uncertain thresholds (0.8 and 0.25 in the manifest, tuned for an earlier model).
5. If the stored model record changed, add a migration for the `v0` row in `model_versions` (sha256, size, accuracy, notes). The most recent examples are `20261125000100_bundled_model_yolo26s.sql` and `20261125000200_bundled_model_architecture_field.sql` and `20261119000100_six_label_taxonomy.sql`.

Phones on an older app build keep the previous bundled file until they update. Check that rule is not broken by a label change: since the six-label migration the database rejects pickup requests that carry old labels (`cardboard`, `trash`, `biological`) from old builds.

## 5. Admin and website

- [ ] `apps/admin`: `npm run typecheck`, `npm test`, then open `http://localhost:3001`, sign in as an admin and open the page you changed. Do not restart a running dev server without asking.
- [ ] `apps/web`: `npm run typecheck`, `npm test`, `npm run build`; open `http://localhost:3002`, check `/dashboard` and the report preview.
- [ ] `NEXT_PUBLIC_*` variables contain only public values.
- [ ] For a public release: domain and hosting (open decision D1), the APK values `NEXT_PUBLIC_APK_*`, and a shared rate limiter in front of the website (the built-in one is per instance).

## 6. After release

- [ ] Overview in the admin app shows the expected live model.
- [ ] One real scan and one real pickup on the phone.
- [ ] Record the work in [DECISIONS.md](./DECISIONS.md) if a decision was made, and commit with `feat:`, `fix:` or `docs:`.
- [ ] List the checks that were run and the ones that were not.

## Unverified

- The `unzip`/`grep` snippet was written from AGENTS.md's instructions and the paths on this machine; it was not run for this document.
- A release APK for public distribution has not been built or signed for the store; only local release builds are covered.
