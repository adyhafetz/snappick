# SnapPick Admin

Admin dashboard for SnapPick (Next.js 15, App Router). Sign-in requires an account whose profile has `is_admin = true`; the middleware protects every page and API route, and the API routes run with the signed-in admin's session so Row Level Security applies.

## Pages

| Page | Purpose |
|---|---|
| Overview | Live model, items waiting for review, open disputes, dataset progress |
| Detector: Data, Review, Recipe, Train, Compare, Release (`/data`, `/review`, `/recipe`, `/train`, `/results`, `/models`) | Build datasets (public datasets plus the SnapPick photo pool: photos we upload and photos from app users, each approved in Review first), review label edits, train and compare six YOLO models (YOLOv8n/s, YOLO11n/s, YOLO26n/s) on Kaggle, send one to Release and set it live. Needs the repo on this computer |
| Models | Compare model versions, make one live (**Use**), delete a rejected one, reset to the built-in model, upload a `.tflite` file |
| Disputes | View the proof photo and uphold, reject or close a dispute |

API routes (admin only): everything under `/api/lab/*` (datasets, runs, the photo pool and AI labelling, app photo sync, results, register candidate).

## Run

```powershell
cd apps\admin
copy .env.example .env.local   # Supabase URL and anon key, plus the Kaggle values for training
npm install
npm run dev                    # http://localhost:3001
```

Training needs a one-time Kaggle setup: [../../docs/KAGGLE_SETUP.md](../../docs/KAGGLE_SETUP.md). The flow itself: [../../docs/MODEL_LIFECYCLE.md](../../docs/MODEL_LIFECYCLE.md).

No service-role key is used in this app, and none goes to Kaggle either: the notebook needs no Supabase secrets (photos made in the admin reach it through a 24 hour signed link to the private `training-data` bucket, and Send to Release is done by this app with your session). See [KAGGLE_SETUP.md](../../docs/KAGGLE_SETUP.md).
