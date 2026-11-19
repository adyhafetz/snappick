# SnapPick ML

Detector training for SnapPick, in two separate flows:

- **Retraining** (`retraining/kaggle_waste_detector_retraining.ipynb`): the admin dashboard's **Retrain** button pushes it to Kaggle; it trains on the public datasets plus verified app photos and registers a candidate the admin can make live. See [../docs/MODEL_LIFECYCLE.md](../docs/MODEL_LIFECYCLE.md).
- **New built-in model** (`baseline/baseline_training.ipynb`): the Dataset Lab (`apps/dataset-lab`) starts it on Kaggle, or prepares it for Colab, with your chosen model, length, datasets (from `datasets.json`) and labelling decisions, then takes in the results. It registers nothing. See [../docs/BASELINE_GUIDE.md](../docs/BASELINE_GUIDE.md).

- Collecting and labelling your own photos: [../docs/DATASET_COLLECTION.md](../docs/DATASET_COLLECTION.md)
- One-time Kaggle setup for Retrain (credentials and secrets): [../docs/KAGGLE_SETUP.md](../docs/KAGGLE_SETUP.md)

## Folder layout

```text
ml/
  README.md
  datasets.json                              tracked; every training dataset: name, source, label rules
  retraining/
    kaggle_waste_detector_retraining.ipynb   tracked; the admin app reads this exact path
  baseline/
    baseline_training.ipynb                  tracked; started by apps/dataset-lab with your choices
    experiments/                             tracked; one results .json per run
    v0/                                      local only, ignored by Git (the original v0 files)
  relabels/                                  tracked; your labelling decisions, <dataset id>.json
  data/                                      local only, ignored by Git
    <dataset id>/                            a dataset's files on this computer (e.g. malaysian-trash/)
    label_check/label_check.csv              the latest run's "check after training" list
    models/<run name>/                       each run's model files
    lab-runs.json                            the lab's record of runs it started
    photos/                                  your own photos (docs/DATASET_COLLECTION.md)
```

`baseline/v0/` holds the original source files of the bundled baseline model (the first, verified "milestone 0" model, version `v0`): its `.tflite` file, `labels.json`, `tensor_inspection.json` (the recorded tensor shapes) and the notebook it was trained with. The `.tflite` file is byte-identical to `apps/mobile/assets/models/waste_detector_v0.tflite`, which was the copy the app used until 2026-11-16, when the bundled file became run `yolo11s-100ep-2` (see `docs/BASELINE_GUIDE.md`); the original is also in Git history. The folder is ignored by Git because the training notebook is large and its licence has not been verified. (Migration `20261113000100` still names its old path, `ml/baseline-v0/`; applied migrations are never edited.)

Keep anything under `data/` free of user IDs, addresses and exact coordinates.

## Training data

| Dataset | Use | Licence |
|---|---|---|
| `sumn2u/garbage-classification-v2-bbox-384` (Kaggle) | Base dataset, YOLO boxes at 384 px | See the Kaggle page |
| [Malaysian Trash Annotation (MTA)](https://huggingface.co/datasets/larmkaixian/malaysia-trash-annotation), Build 20260418, pinned to commit `65bdc20` | Malaysian scenes; mapped to the 6 labels (paper → paper, litter and composite → general_waste, organic → food_waste), centre-cropped to 384 px. 62 photos are stored sideways compared with their labels; the baseline notebook turns them 90° clockwise (`sidewaysPhotos` in `datasets.json`, checked by eye), the retraining notebook leaves them out. MTA's train and test folders are used for training, its valid folder for testing | CC BY 4.0. Credit: Larm, K. X. & Lawi, A. (2026), doi:10.5281/zenodo.17862878 |
| SnapPick community scans | Verified, consented photos from the app (retraining only) | Users' consent (`image_storage_consent` and `training_opt_in`) |

The MTA class mapping and the photos left out are explained in [../docs/MODEL_LIFECYCLE.md](../docs/MODEL_LIFECYCLE.md) (step 3) and in each notebook.

## Model contract

YOLO (Ultralytics) exported to float32 TFLite; the bundled model and both notebooks use YOLO11s. Same tensors for every model: 384 × 384 centre-crop input (`[1, 3, 384, 384]`), raw output `[1, 10, 3024]`. Labels in fixed order (the bundled v0 and the app since 2026-11-19): `plastic, glass, metal, paper, food_waste, general_waste` ([../docs/SIX_CLASS_PLAN.md](../docs/SIX_CLASS_PLAN.md)). The phone reads all of this from `apps/mobile/assets/models/model_manifest.json` and checks it against the loaded model, so a new model must keep the same contract (the baseline notebook checks it after export).
