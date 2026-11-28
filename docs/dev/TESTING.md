# Testing

**Covers:** every automated check in the repository, the commands to run them, what each one proves, and what has to be tested by hand.
**Does not cover:** release steps ([RELEASE_CHECKLIST.md](./RELEASE_CHECKLIST.md)); model accuracy testing ([MODEL_SELECTION_STUDY.md](../ml/MODEL_SELECTION_STUDY.md)); machine setup ([SETUP_AND_ENVIRONMENT.md](./SETUP_AND_ENVIRONMENT.md)).
**Source of truth:** the `scripts` sections of `apps/*/package.json`, `supabase/tests/`, and the test files named below. Counts below were measured on 2026-11-25 or 2026-11-26.

Rule 8 of AGENTS.md applies to every piece of work: end by listing which checks were run and which were **not** tested. Never claim a check passed that was not run.

## 1. Commands at a glance

| What | Folder | Command | Latest result |
|---|---|---|---|
| Mobile unit tests | `apps/mobile` | `npm test` (`vitest run`) | 189 tests in 26 files passed (2026-11-28) |
| Mobile typecheck | `apps/mobile` | `npm run typecheck` | passed (2026-11-28) |
| Mobile lint | `apps/mobile` | `npm run lint` (`expo lint`) | passed (2026-11-28) |
| Admin unit tests | `apps/admin` | `npm test` (`vitest run`) | 64 tests in 5 files passed (2026-11-28) |
| Admin typecheck | `apps/admin` | `npm run typecheck` | passed (2026-11-28) |
| Admin lint | `apps/admin` | `npm run lint` (`next lint`) | not set up: it opens an interactive setup prompt |
| Website unit tests | `apps/web` | `npm test` | 20 tests in 5 files passed (2026-11-28) |
| Website typecheck / build | `apps/web` | `npm run typecheck`, `npm run build` | passed (2026-11-26) |
| Backend checks (remote) | `supabase/tests` | `npm run test:remote` | see section 3; not run |

Always run the commands from inside the folder; each app is its own package root.

## 2. Unit tests

Pure TypeScript with Vitest. Anything with logic is meant to be a small pure module with a test (transforms, decode, NMS, rules, queues).

### Mobile (`apps/mobile`)

Tests live next to the code (`*.test.ts`). They cover the on-device detector (image preparation, output decoding, non-maximum suppression, thresholds), the pickup rules and routing estimate (`lib/pickup/routing.ts`), the guide animation scenes (`guideScenes.test.ts`: pour positions, liquid only going down, glass not squashed, stacks resting on each other), the offline queues and other helpers. They do not run the real model, the camera, the map or any native code.

### Admin (`apps/admin`)

`src/lib/lab/lab.test.ts` and neighbours test the pure lab logic: model list, dataset parsing, relabel decisions, experiment result parsing and ranking, notebook config building, run downloads and the photo pool. The rest of the admin app (pages, middleware, sign-in) has no automated test.

### Website (`apps/web`)

`range.test.ts`, `selectors.test.ts`, `rate-limit.test.ts`: custom range rules, the hide-fewer-than-5 rule, selectors and the in-memory limiter.

## 3. Backend checks against the remote project

`supabase/tests/remote-e2e.mjs` signs in as two test accounts of your choice (A is the requester, B is the collector) on the **remote** Supabase project and runs 33 checks of permissions, privacy, proof-photo rules, disputes, ratings and request limits. It creates and cancels pickup requests, so it only runs on opt-in:

```powershell
cd supabase\tests
npm install
$env:E2E_CONFIRM_REMOTE = "yes"
$env:SUPABASE_URL = "..."; $env:SUPABASE_ANON_KEY = "..."
$env:TEST_USER_A_EMAIL = "..."; $env:TEST_USER_A_PASSWORD = "..."
$env:TEST_USER_B_EMAIL = "..."; $env:TEST_USER_B_PASSWORD = "..."
npm run test:remote
```

Without `E2E_CONFIRM_REMOTE=yes` the script throws and writes nothing. The requests it leaves behind (one completed, one disputed) can be removed with `scripts/clean_database.sql`. It was written before the 2026-11-24 migrations; whether all 33 checks still pass after them was **not re-run** in this documentation pass.

### Time-based behaviour

Claim expiry after 24 hours and auto-complete after 48 hours cannot be waited for. Back-date a test request with SQL, then call `expire_unstarted_pickup_claims(now())` or `auto_complete_pickups(now())`. Overdue handling runs through `expire_overdue_pickups(now())`.

### Rule for destructive checks

Development and testing happen against the linked remote project. Before anything destructive (deleting data, dropping tables, `db:clean`), confirm with the owner. When you only need to see how something behaves, prefer a transaction that rolls back.

## 4. Manual and device checks

These cannot be automated here and need a phone or a browser.

| Area | What to check |
|---|---|
| Scanner | A release build on the Redmi Note 10: scan real messy household photos; check the confident/uncertain thresholds (0.8 and 0.25), speed, and that oversized unsure boxes (over 30% of the photo) are dropped. Re-do after any model change. |
| Model file | After changing the bundled model or `model_manifest.json`, verify the APK really contains the new file (sha256 check in [RELEASE_CHECKLIST.md](./RELEASE_CHECKLIST.md)). |
| Fallback | A downloaded model that fails to load or fails mid-scan must fall back to the bundled model. |
| Offline | Offline scans are kept and saved on the next Home visit; photo uploads go through a second queue. A relaunch with no network after a release install was **not tested**. |
| Pickup flow | Request → claim → start → proof → confirm and rate; dispute; Request Again; expiry. Two phones or one phone plus the e2e script. |
| Push | Notifications on status change (Xiaomi battery and Autostart settings, see setup). |
| Admin | Sign-in refuses a non-admin; Disputes and Release actions; the Detector flow in the browser. |
| Website | Both languages, the feedback form, dashboard filters, custom range, "?" explanations, SnapBot, report preview; phone-size layout and accessibility are **not verified**. |

## 5. Model measurements

Accuracy comes from the training notebook (mAP50 on the shared test photos, `ml/baseline/experiments/*.json`). Phone speed is measured separately with the TensorFlow Lite `benchmark_model` binary over `adb`, CPU with 4 threads, because the app loads models with delegates `[]` (CPU). Measure every pipeline stage (centre crop, resize, JPEG decode, tensor creation, inference, decode, NMS) on its own; do not reuse timings from another model. Method and results: [EXPORT_AND_DEPLOYMENT.md](../ml/EXPORT_AND_DEPLOYMENT.md) and [MODEL_SELECTION_STUDY.md](../ml/MODEL_SELECTION_STUDY.md).

## 6. Black-box testing, UAT and SUS

Records are kept in the admin **Evaluation** section ([ADMIN_OVERVIEW.md](../admin/ADMIN_OVERVIEW.md)).

**Black-box tests:** 141 cases in 23 numbered groups, meant to be run from top to bottom. Some need a second account or phone (claiming, notifications), a 48-hour wait (`CONF-06`) or a finished Kaggle run (`TRN-05`); mark a case Blocked if you cannot set it up. Run each case on the release build or the website, using only what a user can see. Open the case, write the actual result, set Pass, Fail or Blocked, and your tester name. Check that each expected result still matches the app before running it: the cases were written from the code and docs and have not been run. Export the CSV for the report.

**UAT and SUS session**, one participant at a time:

1. Give the participant a code (P01, P02, ...) and keep any list linking codes to people away from this project.
2. Prepare the phone or browser and test accounts; a collector needs a pickup to claim, a resident needs a claimed one to confirm.
3. Let them try the tasks for their role without help; help only when they are stuck, so that "with help" means something.
4. Straight afterwards they open `/feedback` (or **Give feedback** in the app's Profile), choose their language and answer before any discussion.
5. Check the response arrived in Evaluation, in both the UAT and the SUS tab. Delete practice entries before collecting real ones.

Report the number of participants by role, and the SUS mean with its spread. A small group gives only an indication.

## 7. Before you say it is done

1. Typecheck and unit tests for every app you touched.
2. If you changed a migration or function: dry-run, apply only after confirmation, then the remote checks.
3. If you changed what a user sees: look at it (browser pane or phone).
4. Write down what was run and what was not.

## Unverified

- Today's typecheck/lint status of the mobile and web apps and the admin test count.
- Whether the 33 remote checks pass after the 2026-11-24 permission migrations.
