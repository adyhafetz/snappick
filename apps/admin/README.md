# SnapPick Admin

Admin dashboard for SnapPick (Next.js 15, App Router). Sign-in requires an account whose profile has `is_admin = true`; the middleware protects every page and API route, and the API routes run with the signed-in admin's session so Row Level Security applies.

## Pages

| Page | Purpose |
|---|---|
| Overview | Live model, items waiting for review, open disputes, dataset progress |
| Detector: Photos, Review, Recipe, Train, Compare, Release (`/data`, `/review`, `/recipe`, `/train`, `/results`, `/models`) | The retraining flow. The detector is final (YOLO26 Small), so the only thing to pick is the recipe: add SnapPick photos (ours and app users'), approve them in Review, press **Retrain** (the locked setup of the four-model study plus the approved photos, on Kaggle), check the result on Compare (it shows accuracy, size and phone speed; a retrain also tests on SnapPick photos, so only its six public-dataset columns are compared one to one with earlier runs) and send it to Release as a candidate. Needs the repo on this computer |
| Models | Compare model versions, make one live (**Use**), delete a rejected one, reset to the built-in model, upload a `.tflite` file |
| Disputes | View the proof photo and uphold, reject or close a dispute |

API routes (admin only): everything under `/api/lab/*` (the locked setup, recipes and their previews, the retrain run, the photo pool and AI labelling, app photo sync, results, register candidate).

## Run

```powershell
cd apps\admin
copy .env.example .env.local   # Supabase URL and anon key, plus the Kaggle values for training
npm install
npm run dev                    # http://localhost:3001
```

Training needs a one-time Kaggle setup: [../../docs/ml/RUNNING_TRAINING.md](../../docs/ml/RUNNING_TRAINING.md). The flow itself: [../../docs/admin/DETECTOR_WORKFLOW.md](../../docs/admin/DETECTOR_WORKFLOW.md).

No service-role key is used in this app, and none goes to Kaggle either: the notebook needs no Supabase secrets (photos made in the admin reach it through a 24 hour signed link to the private `training-data` bucket, and Send to Release is done by this app with your session). See [RUNNING_TRAINING.md](../../docs/ml/RUNNING_TRAINING.md).
