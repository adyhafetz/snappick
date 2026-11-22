# Kaggle setup for training

One-time setup so the admin app (Detector > Train) can train models on Kaggle's free GPU. For the overall flow see [MODEL_LIFECYCLE.md](./MODEL_LIFECYCLE.md).

## 1. Credentials for the admin app

Create an API token in your Kaggle account settings and put it in `apps/admin/.env.local`:

```text
KAGGLE_USERNAME="your_username"
KAGGLE_KEY="KGAT_..."
KAGGLE_KERNEL_SLUG="your_username/snappick-ml"
```

`KAGGLE_KERNEL_TITLE` is optional. The title must turn into the slug's name (for `snappick-ml` the default title is "Snappick ML"); otherwise Kaggle creates a different notebook.

## 2. Run

Restart `npm run dev` after editing `.env.local`, sign in to the admin app, open **Detector > Train** and start a run (or **Compare models**). The admin app pushes `ml/baseline/baseline_training.ipynb` to your account as the fixed notebook above, with GPU and internet enabled. Each run adds a new version to the same notebook.

The notebook needs **no Supabase secrets**: local datasets (my own photos, community photos) are handed to it as a 24 hour signed link, and a finished model is registered by the admin app itself (Compare > Send to Release). The service-role key never goes to Kaggle.

The admin app must run on the computer that holds the repository, because the lab reads and writes `ml/`.

## Troubleshooting

| Message | Cause and fix |
|---|---|
| "Kaggle did not start the run: … title … already in use" | A different notebook already has that title. Use the title that matches your slug, or set `KAGGLE_KERNEL_TITLE`. |
| "Kaggle is not configured" | `KAGGLE_USERNAME` or `KAGGLE_KEY` is missing in `apps/admin/.env.local`. |
| A run must be stopped | The Kaggle API has no cancel. Open the notebook on Kaggle, Version History, Cancel. |
| No result appears in Compare | Open the notebook's log on Kaggle and read the last error. |
