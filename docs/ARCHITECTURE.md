# SnapPick Architecture

SnapPick is a community recycling app for Perak, Malaysia (Android only). Residents photograph waste, an on-device model detects the material, and the resident can request a pickup that a community collector claims. Verified scans become training data, and the admin retrains and publishes better detector models.

| Part | Where | Status |
|---|---|---|
| Mobile app (Expo, React Native) | `apps/mobile` | Done |
| Database, storage, edge functions | `supabase/` | Done |
| Admin dashboard (Next.js) | `apps/admin` | Done |
| Public website and dashboard (Next.js) | `apps/web` | Built; reads only the `public_*` snapshot tables (migration `20261107000100`) |
| Model training (Kaggle notebook) | `ml/` | Built; driven from the admin Detector section |

```
 Phone (Expo app) ───────────────┐
   on-device YOLO TFLite         │ Supabase client (RLS everywhere)
                                 ▼
                     Supabase (Postgres + PostGIS)
              Auth · RLS · RPCs · Realtime · Storage · pg_cron
              Edge functions: snapbot-chat, dashboard-ai, ai-label, notify,
              get-pickup-private-details, get-pickup-proof
                                 ▲                     ▲
 Admin dashboard (Next.js) ──────┘                     │ admin session (Send to Release)
   Detector · Disputes                               │ (no Supabase keys in Kaggle)
          │  Train page                            │
          └────────────► Kaggle notebook (GPU) ────────┘
                         trains, exports .tflite, registers a candidate model
```

## Mobile app (`apps/mobile`)

Expo SDK 57, React Native 0.86 (new architecture), Expo Router, NativeWind, `react-native-fast-tflite` (CPU), MapLibre, Supabase JS. It needs a development build (`npx expo run:android`); Expo Go does not work.

Five tabs:

| Tab | What it does |
|---|---|
| Home | Impact stats (cached offline), news, scan and SnapBot shortcuts. Syncs offline scans and checks for a new detector model when opened. |
| Activity | **My Requests** (cancel, view proof, confirm and rate, dispute) and **Claimed Pickups** (start, release, route, submit proof). |
| Scan | Pick or take a photo, review detections, add or remove items, read the preparation guide, then schedule a pickup. |
| Collect | Live map of pending pickups (grid-snapped pins), one-tap claim, at most 3 active claims. |
| Profile | Name and phone, privacy toggles, **Check for Detector Update** (with download progress and the detector in use), sign out, delete account. |

Key behaviour:

- **Detection runs on the phone.** The model, labels, input size and thresholds come from `assets/models/model_manifest.json`, checked against the loaded model's tensor shapes. The labels, in fixed order, are `plastic, glass, metal, paper, food_waste, general_waste`.
- **Detector model updates.** The bundled model (`v0`) is never overwritten by an update; it changes only through a deliberate replacement (`docs/BASELINE_GUIDE.md`). When the admin makes a newer model live, the phone offers it: automatically when Home opens (checked at most every 6 hours, "Later" is remembered for 24 hours) or via Profile, **Check for Detector Update**. The model is downloaded once to the phone and checked against its SHA-256 before use. While it downloads, Home and Profile show its progress ("Downloading V4 · 42% of 38 MB"), an alert confirms when it is in use or that the update failed, and Profile shows the detector in use. Any load or scan failure falls back to the bundled model.
- **Preparation guide.** After a scan, each detected class gets a guide page (`lib/guidance/recyclingGuides.ts`): what the class includes, 3 preparation steps, and an important note. The animation above the steps (`components/guidance/RecyclingAnimation.tsx`) fills the card width at 16:9 and acts out the 3 steps in order. Every class is played in the app (`GuideScene.tsx`): cut-out illustrations in `assets/animations/<class>/` (one Google Flow sprite sheet per class in the guide's style plus its containers, cut out with a transparent background; each liquid layer is made from its container's own interior so it lines up exactly) are moved by keyframes on one looping Reanimated clock. A scene is a list of layers drawn back to front (sprites that can fade, items, caps and lids, pours, plain bars). Poured liquid is drawn with animated `react-native-svg` paths from `lib/guidance/pourShapes.ts`: the stream leaves the mouth and curves down like a falling jet, narrowing and rippling, and lands in a smooth irregular puddle beside the container. The shared builders are in `lib/guidance/pourScene.ts` (`pourItem` for items that are opened and poured out, `dropItem` for items that just float in, optionally folded flat), and each class has a timeline: `plasticTimeline.ts` (bottle, tub and cup each hover above the bag, open, pour beside it until empty, close, get squashed and drop in; then a carrier bag floats in), `glassTimeline.ts` (a tall bottle, a juice bottle and a jar each have their cap or lid set aside, pour beside an open basin until empty, then are lowered whole and upright into the basin, a wide basin so all three fit side by side), `metalTimeline.ts` (a can, a tin and a foil tray pour out, are crushed and drop into the same recycling bag), `paperTimeline.ts` (newspaper, office paper and a magazine stack up on the left; cardboard boxes are folded flat and stacked on the right), `foodTimeline.ts` (food scraps drop one by one into a compost bag) and `generalTimeline.ts` (rubbish drops into a black bag, the bag is tied, lifted and dropped into a council wheelie bin). Each container has a second, front-wall layer (`<container>_front.png`: the sprite with its opening and everything above the front rim cut away), drawn over the items, so items go into the opening and sink behind the front wall instead of passing behind the whole container. Because every frame comes from the same images and keyframes, items never change shape or refill; unit tests (`guideScenes.test.ts`) check the pour position, the gap above the container, that liquid only goes down, that glass is never squashed, that paper stacks rest on each other, and where every item ends up. Only the visible page animates and restarts at step 1; the phone's reduce-motion setting shows a still frame. Guide notes must agree with the pickup rules in `lib/detector/rules.ts`.
- **Offline scans.** If saving a scan fails (no network), the whole scan session is kept on the phone and saved on the next Home visit. Photos upload through a second queue, only for users who consented.
- **Low confidence is shown.** Detections under 80% show "Low confidence" and need a tap to confirm.
- **Proof photos** must be taken within 12 hours (camera, or a gallery photo with a readable capture time), are downsized to 800 px and stripped of EXIF/GPS before upload.
- **Ratings.** Only collectors are rated, by the requester, when the requester confirms a pickup (1 to 5 stars, required). New collectors show "New" until they have a rating.
- **Account deletion** removes the user's stored photos first, then the account.
  - If a collector deletes their account while a request is `awaiting_confirmation` or `disputed`, the request is left with no collector (`on delete set null`) and the existing flows finish it: `auto_complete_pickups` completes it at its deadline and an admin resolves a dispute (`resolve_dispute` handles a missing collector). The only loss is that the requester cannot confirm or rate early. Decision 2026-11-24: no extra migration.
- **Routing is private.** The pickup screen shows a straight-line distance and time estimate computed on the phone and a line on the map. Real directions come from the collector's own maps app (the Navigate button). No routing service receives the collector's position or the exact pickup coordinates (AGENTS.md rule 6). Decision 2026-11-24: the public OSRM demo server call was removed.

## Backend (`supabase/`)

All schema changes are files in `supabase/migrations/` (applied to the linked remote project with `supabase db push`). Never edit the schema in the dashboard and never rewrite an applied migration.

**Storage** (all private): `scans` (scan photos), `proofs` (JPEG only, 10 MB max), `models` (`.tflite` files), and `training-data` (admin-only: zips of the admin's own and shared photos for a training run, 50 MB limit, handed to Kaggle through a 24 hour signed link; migration `20261122000100`). Owners read their own folder (`<user id>/...`); admins can read `scans` and `proofs` and use `training-data`.

**Pickup status flow:** `pending` → `accepted` (claimed) → `in_progress` → `awaiting_confirmation` → `completed`, with `not_collected`, `cancelled`, `expired` and `disputed` as the other states.

**Rules enforced in the database:**

- Exact coordinates and address live only in `pickup_request_private_details`. Public views show grid-snapped points (0.01°) and the district. The collector gets the address through an edge function, only after claiming.
- At most 5 open requests per requester, at most 3 active claims per collector.
- A submitted proof must exist in storage (at least 1 KB), be a JPEG and have been captured within the last 12 hours.
- A requester can only confirm by rating (`rate_and_confirm_pickup`). Ratings are readable only by the two people involved and admins.
- An admin who **upholds** a dispute sets the request to `not_collected` and records a 1-star rating for the collector.
- **Request Again** (`relist_pickup`): a `not_collected` or `expired` request goes back to `pending`. If its pickup time has passed, the requester picks a new one; the previous collector's checklist results are cleared and the 5 open requests limit applies. Every dispute resolution is written to `audit_log`.
- `pg_cron` jobs (every 15 minutes): unstarted claims return to `pending` after 24 hours; unconfirmed pickups complete automatically 48 hours after submission (unless disputed); `expire_overdue_pickups` sets `pending` and `accepted` requests whose pickup time has ended to `expired`, and an `in_progress` pickup still open 12 hours after its pickup time ended to `not_collected` (reason `collector_timeout`).

**Main tables:** `profiles`, `scans`, `detections`, `label_feedback`, `feedback_samples`, `scan_upload_queue`, `pickup_requests_public`, `pickup_request_private_details`, `pickup_waste_items`, `pickup_proofs`, `pickup_ratings`, `disputes`, `perak_districts`, `pbt_rule_sets`, `model_versions`, `push_tokens`, `audit_log`, `llm_usage`, `instruction_cache`.

The `reports` table (migration `20261007000100`) is kept for a future "report a user or pickup" feature, a safety need in a marketplace where strangers meet. No app code reads or writes it yet (its rows were deleted in `20261101000100`). Since migration `20261124000500` a reporter can only create and read their own reports; only admins can change them.

**Public statistics** (read by `apps/web` with the anon key only): `public_meta`, `public_stats_period`, `public_stats_monthly`, `public_stats_materials`, `public_stats_hotspots`, rebuilt hourly by `refresh_public_stats()`; `get_public_districts()` (map outlines) and `get_public_range_stats(from, to)` (figures for a chosen date range). Any figure based on fewer than 5 households is returned as null. See [PUBLIC_WEBSITE_AND_DASHBOARD.md](./PUBLIC_WEBSITE_AND_DASHBOARD.md).

**Edge functions** (`supabase/functions/`): `snapbot-chat` (recycling chat assistant, signed-in users only), `dashboard-ai` (language-model gateway for the public website, same `OPENAI_API_KEY` secret, accepts only the shared secret `DASHBOARD_AI_SECRET`), `ai-label` (admins only: suggests a material and a box for one photo the admin added to the training pool, same `OPENAI_API_KEY` secret; never receives photos from app users), `notify` (push notifications on status changes via Firebase), `get-pickup-private-details` and `get-pickup-proof` (return the address or a signed proof link to the people allowed to see them).

## Admin dashboard (`apps/admin`)

Next.js 15 (App Router) on port 3001. Sign-in requires an account with `profiles.is_admin = true`; the middleware protects every page and API route (and serves nothing if the Supabase settings are missing), and the API routes run with the signed-in admin's session.

| Page | What the admin does |
|---|---|
| Overview | Live model, items waiting for review, open disputes, dataset progress. |
| Review (`/review`) | Decide on the label edits users made in the app (Confirm, Discard, Keep removed, Restore as…) and approve photos of the SnapPick pool. |
| Dataset labels (`/review/labels`) | Fix labels and boxes of the public datasets (Fix boxes editor, AI drafts, batch save). The lab pages need the repo on the computer running the admin app. |
| Detector: Data, Recipe, Train, Compare (`/data`, `/recipe`, `/train`, `/results`) | Build datasets (public datasets plus the SnapPick photo pool), choose the recipe, train and compare YOLOv8n/s, YOLO11n/s and YOLO26n/s on Kaggle with identical settings. |
| Release (`/models`) | Send a finished run to Release as a candidate, make a version live with **Use**, delete a rejected one, reset to the built-in model or upload a `.tflite`. |
| Disputes | Open the proof photo and uphold, reject or close a dispute. |

## Retraining (`ml/`)

See [MODEL_LIFECYCLE.md](./MODEL_LIFECYCLE.md) for the full flow and [KAGGLE_SETUP.md](./KAGGLE_SETUP.md) for the one-time Kaggle setup. In short: the admin's Train page pushes `ml/baseline/baseline_training.ipynb` to one fixed Kaggle notebook, which trains the chosen model on the selected datasets; the result is shown on Compare and "Send to Release" registers it as a candidate with the admin's own session (no Supabase keys go to Kaggle). The admin decides whether to use it.


## Testing

- **Mobile unit tests:** `npm test` in `apps/mobile` (Vitest, pure TypeScript).
- **Backend checks against the remote project:** `supabase/tests/remote-e2e.mjs` signs in as the two test accounts and checks permissions, privacy, proof rules, disputes, ratings and limits. See [DEVELOPMENT_GUIDE.md](./DEVELOPMENT_GUIDE.md).
- Development and testing happen directly against the remote Supabase project; there is no local Supabase workflow.
