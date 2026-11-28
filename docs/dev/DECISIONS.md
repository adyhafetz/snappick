# Decision log

**Covers:** the decisions that shaped SnapPick, newest first, each with the reason and where it shows up. Add a line here whenever a decision is made.
**Does not cover:** how things work today (see the other docs) or open product questions (see [WEBSITE_AND_DASHBOARD.md](../web/WEBSITE_AND_DASHBOARD.md) for the website's D1–D6).
**Source of truth:** `git log`, the migrations, and the older docs this log was built from. Dates are the commit or migration date; where no date could be found the entry says "undated".

## 2026

### 2026-11-27 – Pickup requests no longer need Photo Backup

The app refused a pickup request while Photo Backup was off, but collectors never see scan photos, so the switch had no part in a pickup. The gate and its messages were removed. Photo Backup now only decides, together with AI Model Training, whether scan photos are uploaded. The server never required it.

### 2026-11-26 – Twelve districts

Selama is a sub-district of the district of Larut, Matang and Selama, but the boundary source lists it separately. The two outlines are merged (small gaps along their shared border are filled) in migration `20261126000600`, and the seed script does the same. The slug of the merged district is `larut-matang-dan-selama`.

### 2026-11-26 – Data quality fixes and legacy removal

Corrections now name their detection; sessions and uploads made offline are not counted as failures; photos past their retention date are deleted by a daily job (admin copies already pulled for training are not); "not collected" in public figures means expired or failed collections, no longer resident cancellations; AI report text with numbers that are not in the figures is dropped; runs with different test labels are shown as not comparable; a model version is never overwritten. Per-item results from collectors were **not** built: the simplified collection flow stays, and the unused helper code was removed. Unused database functions, columns and the hotspot table are removed by migration `20261126000500`.

### 2026-11-26 – Privacy and broken-feature fixes from the audit

Sharing can now be withdrawn from saved scans; submitted proof photos are protected; claims are limited to 10 per 24 hours with no re-claim of a released request that day (the numbers are a judgement, adjust if collectors hit them); public statistics hide extra districts when totals would reveal hidden ones; the pickup pin must be placed by the user; the collector sees the written address and note; test passwords left the repository (they remain in the Git history). Migrations `20261126000200` and `20261126000300`.

### 2026-11-26 – Wrapper labels corrected and the four models retrained

A snack wrapper was read as recyclable plastic because the training data mostly labelled film as `plastic`. 698 box labels were corrected to the wrapper rule and all four models were retrained on the same settings (Kaggle). Results on the 1,627 test photos (mAP50): YOLO11 Nano 74.4%, YOLO11 Small 75.9%, YOLO26 Nano 75.8%, **YOLO26 Small 78.6%**. YOLO26 Small remains the choice. Test labels changed, so these are not directly comparable with the 2026-11-25 figures below. The earlier results and weights are archived. The retrained YOLO26 Small was bundled in the app the same day: on 151 of the owner's own photos it got 84% right against 78% for the earlier file and read 10 of 15 wrapper-type items correctly against none, while some paper trays and carrier bags got worse. Migration `20261126000100` updates the database record. Details: [MODEL_SELECTION_STUDY.md](../ml/MODEL_SELECTION_STUDY.md).

### 2026-11-25 – The final detector is YOLO26 Small; the training setup is locked

Four models were trained on **identical settings and data** and scored on the same 1,627 test photos (fingerprint `135106ab241a52ad`): standard recipe, 100 epochs, image size 384, batch 16, patience 20, seed 42, six public datasets with the relabels applied, Ultralytics 8.4.212.

| Model | mAP50 | mAP50-95 | TFLite size | Phone CPU time (best of 3 rounds) |
|---|---|---|---|---|
| YOLO11 Nano | 75.5% | 58.0% | 10.6 MB | 48 ms |
| YOLO11 Small | 76.9% | 59.6% | 37.9 MB | 146 ms |
| YOLO26 Nano | 76.8% | 59.7% | 9.8 MB | 42 ms |
| **YOLO26 Small** | **78.5%** | **61.9%** | 38.1 MB | 182 ms |

YOLO26 Small was chosen for accuracy: it leads overall and on four of six classes. Phone time was measured on the Redmi Note 10 CPU (4 threads) and drifted with heat; the Small models take about four times as long as the Nano ones for about two points of accuracy. Each run used one seed, so the gaps of 1.4–1.7 points between Small and Nano are likely but not certain. The bundled model (internal name `v0`) is replaced by this run, `yolo26s-100ep-1`. The earlier `v0` (YOLO11s on the older test set) was only a temporary placeholder and is not compared in the study. Details: [MODEL_SELECTION_STUDY.md](../ml/MODEL_SELECTION_STUDY.md).

**Why:** a fair comparison on the same photos with the same settings is easy to explain in a report and removes the "different test set" doubt that made earlier numbers unreliable.

**Locked setup:** the next training is exactly this setup plus the approved SnapPick photos (the admin's own and consenting users'). Public-dataset choice, relabelling of public datasets and multi-model comparison are no longer in the admin screens. **Changed the same day:** recipe editing stays, so future training can try other recipes; the Recipe step is back and the recipe is the one choice on Train (default `standard`). Compare (now with graphs) and Release are separate steps, so the flow is Photos, Review, Recipe, Train, Compare, Release.

**Database:** the bundled model record was updated on 2026-11-25 (migrations `20261125000100` and `20261125000200`, applied).

### 2026-11-24/25 – YOLO11 runs moved from Kaggle to Colab

A Kaggle notebook session stayed queued for about 1 h 50 min and the Kaggle API cannot cancel runs, so the YOLO11 Nano and Small runs were done on Google Colab (T4) with the same script and settings, names reset to `-1`. Results were collected through a private Kaggle dataset. The admin Train page still drives Kaggle. See [RUNNING_TRAINING.md](../ml/RUNNING_TRAINING.md).

### 2026-11-24 – Test set cleaned and the seed made real

The six public datasets were relabelled and de-duplicated, the plastic-cap change that had made `plastic` worse was reverted, and the training seed was actually passed to `model.train` (`seed=42`; earlier runs used the Ultralytics default seed 0). Older runs are not comparable with the new ones. Their result files and weights were deleted on 2026-11-25; only the four study runs are kept (older files remain in the Git history). Commits `801e1c5` and `07cd28d`.

### 2026-11-24 – Privacy and security hardening (migrations `20261124000100`–`700`)

- Exact coordinates exist only in `pickup_request_private_details`. The call that sent them to the public OSRM routing server was **removed**; the pickup screen now shows a straight-line distance and time estimate computed on the phone, and real directions come from the collector's own maps app (AGENTS.md rule 6).
- Profile columns are limited by grants so a user cannot write their own `rating_avg`, `rating_count` or `is_admin`; `anon` cannot write profiles; users cannot insert `feedback_samples`; candidate models are hidden from non-admins; the reports table is limited to the reporter; `rate_and_confirm_pickup` takes a row lock; a test helper was dropped.
- `snapbot-chat`: single-turn answers only, input sanitised, 30 calls per user per hour (`llm_usage`). `notify` checks its secret in constant time and validates ids; `dashboard-ai` does the same for its shared secret. All were deployed with `--use-api --yes`.
- **Why:** a full-repository audit found these gaps. The fixes were committed by area on 2026-11-24 (for example `fix(supabase): close permission gaps and rate-limit SnapBot`, `fix(mobile): keep exact pickup coordinates on the phone`).

### 2026-11-24 – The `reports` table is kept

It exists for a future "report a user or pickup" feature, a safety need in a marketplace where strangers meet. No app code uses it yet. Since `20261124000500` a reporter can only create and read their own reports.

### 2026-11-24 – No extra migration for collector deletion

If a collector deletes their account while a request is `awaiting_confirmation` or `disputed`, the request keeps no collector (`on delete set null`) and the existing flows finish it (auto-complete at the deadline; the admin resolves a dispute). The only loss is that the requester cannot confirm or rate early.

### 2026-11-23 – Bundled model replaced by a lab run

`yolo11s-100ep-mixed-scenes-1` became the bundled `v0` (migration `20261123000100`). It was a deliberate, documented swap, not proof it was better (0.7 points on a slightly different test set). It was always meant to be replaced once the four-model study was done, which happened on 2026-11-25.

### 2026-11-22 – Dataset Lab merged into the admin Detector section

One place for the model flow; one pool of SnapPick photos (own photos plus consenting users') with a review inbox and optional AI labelling of the admin's own photos only. `ml/data` was split into `public/` and `my-photos/`. Commits of 2026-11-22.

### 2026-11-19 – Six detector labels

Labels, in fixed order: `plastic`, `glass`, `metal`, `paper` (paper and cardboard together), `food_waste`, `general_waste`. They replaced the earlier seven (`metal`, `trash`, `glass`, `paper`, `cardboard`, `plastic`, `biological`). Migration `20261119000100` converted stored data. Batteries, bulbs, e-waste and other hazards stay manual safety declarations, not detector classes. Class names are plain text, never database enums. The "unsure" threshold went from 0.4 to 0.25, and an unsure box covering more than 30% of the photo is dropped.

### 2026-11-13 – Pickup expiry, Request Again and one-time model download

Overdue requests expire, abandoned pickups time out (`collector_timeout`), a not-collected or expired request can be requested again, and new detector models are downloaded once and verified by SHA-256 before use (migration `20261112000100` and mobile commits).

### 2026-11-09 – Public website and community dashboard

`apps/web` reads only the `public_*` snapshot tables; figures from fewer than 5 households are hidden; AI goes through the `dashboard-ai` function so the website holds no OpenAI key.

### 2026-11-06 – Admin-only model registry actions and audit log

Promoting, rolling back and deleting a model are SQL functions that check `is_admin()` and write to `audit_log`. The old retrain table pipeline was dropped. An upheld dispute counts as a 1-star rating for the collector.

### Undated (from the start of the repository, October 2026 commits)

- **Android only.** No iOS code, CoreML or APNs.
- **On-device detector.** YOLO (Ultralytics) exported to TFLite and run with `react-native-fast-tflite` on the CPU; everything about the model comes from `model_manifest.json` and is checked against the loaded model's tensor shapes. Any load or inference failure falls back to the bundled model.
- **Database changes only through migrations** in `supabase/migrations/`; never edit the schema in the dashboard and never rewrite an applied migration.
- **No secrets in code.** Only public values in `EXPO_PUBLIC_*` and `NEXT_PUBLIC_*`; the service-role key, OpenAI key and Kaggle credentials never enter the apps or git.
- **Privacy by design.** Exact coordinates, user ids, images, notes and addresses never go into LLM prompts, cache keys or logs. The one exception is the admin's own training photos, which the admin may send to the `ai-label` function; photos shared by app users are never sent.
- **Test against the remote project.** Development uses the linked remote Supabase project; destructive actions need the owner's confirmation first; prefer a rolled-back transaction to check behaviour.
- **Independent package roots.** No root JavaScript workspace; each app has its own `package.json` and lockfile.
- **Honest reporting.** Mark anything unverified, simulated or simplified, and end work by listing the checks run and not run.

## 2026-11-28: evaluation records and two languages

- **One feedback form** for all roles, at the website's `/feedback`, in English and Bahasa Melayu, anonymous. **Why:** one link to share and one place to read results. Migration `20261128000100`.
- **Black-box cases and results live in the admin Evaluation section**, next to the ML metrics and UAT + SUS answers, with CSV export for the report. UAT and SUS have **separate admin tabs and CSV files** but stay **one form** with two marked parts, so a participant answers once.
- **Website and dashboard offer English | Bahasa Melayu** through a cookie, not separate addresses. The PDF report stays in English.
- **The Android app offers the same two languages** (Profile), with a Community Dashboard card on Home and website links in Profile, taken from `EXPO_PUBLIC_WEB_URL`.

## 2026-11-28: hosting

- The website and admin run in Docker on the owner's server, published through a **Cloudflare Tunnel** (`deploy/`), at `snappick.adyhafetz.dev` and `snappick-admin.adyhafetz.dev`. **Why:** the server already runs other sites this way, and it needs no open web ports or certificates.

## 2026-11-28: own training photos come from Google Drive

- The admin's own photos come from the owner's Drive folder `snappick/images` (OAuth, `drive.file` + `drive.readonly`); the local drop folder (`add-here`) was removed. App users' photos stay in Supabase. The live admin on the server is the home of the photo pool.

## How to add an entry

Newest first, under its date: what was decided, **why**, and where it shows up (file, migration or doc). If a decision reverses an older one, say so in both places.

## Unverified

- Dates for the "undated" items come from nowhere more precise than the earliest commits (October 2026).
- The exact commit numbers for the 2026-11-24 security work are summarised, not listed; use `git log --since=2026-11-24` for them.
- The 2026-11-25 results are taken from `ml/baseline/experiments/*-100ep-1.json` and a benchmark run that day; they are one seed each.
