# SnapPick Dataset Lab

Local-only website for building a new built-in model: see the datasets (`ml/datasets.json`), label the items that need a decision, start training runs on Kaggle or Colab and compare the results. It runs on http://127.0.0.1:3003 (this computer only), reads and writes files under `ml/`, and never talks to Supabase. Full walkthrough: [../../docs/BASELINE_GUIDE.md](../../docs/BASELINE_GUIDE.md).

```bash
npm install
```

```bash
npm run dev
```

| Page | Does |
|---|---|
| 1. Datasets | Photos waiting for you and ready to train, per dataset and class; downloads Hugging Face label files |
| 2. Label | One item at a time: pick the class, nothing here, or skip the photo. Saves to `ml/relabels/<dataset id>.json` |
| 3. Preprocess | A pipeline builder like Roboflow's: locked preprocessing steps (the phone must do the same), switchable augmentations with sliders (flip, colour, rotate, shear, tilt, zoom, shift, mosaic, mix-up), repeat settings per dataset, and a live preview on a real photo with the boxes moved along. Save a pipeline to `ml/pipelines/<id>.json` and pick it in step 4 (Train). "Download the whole figure" saves one PNG with titles and captions for a report |
| 4. Train | Kaggle or Colab, model, length, picture size, pipeline and datasets. Kaggle: pushes `ml/baseline/baseline_training.ipynb` with your choices and decisions, follows the run and downloads its results. Colab: downloads that notebook to run in Colab, then takes the results zip it produces (Add results) |
| 5. Results | Accuracy per dataset and class for every run in `ml/baseline/experiments/` |

Setup for training: copy `.env.example` to `.env.local` with your Kaggle username and API token (the same as `apps/admin/.env.local`). The token stays in this server and is only sent to Kaggle. Run records are kept in `ml/data/lab-runs.json`, model files in `ml/data/models/<run name>/`.

- `npm test`: unit tests.
- `npm run typecheck`. Avoid `npm run build` while `npm run dev` is running: both use `.next/`.
- `DATASET_LAB_ML_DIR` (optional, in `.env.local`) points the lab at another `ml/` folder, e.g. a test copy.
