# Training recipe: the fixed settings

These are the settings of the four-model study and the default for retraining. In a retrain only the recipe can be changed (admin Recipe step, [DETECTOR_WORKFLOW.md](../admin/DETECTOR_WORKFLOW.md)).

**Covers:** every setting used in the model study, what "identical settings" means, and what is deliberately left at defaults.
**Does not cover:** where training runs ([RUNNING_TRAINING.md](./RUNNING_TRAINING.md)) or the results ([MODEL_SELECTION_STUDY.md](./MODEL_SELECTION_STUDY.md)).
**Sources of truth:** the config cell of `ml/baseline/baseline_training.ipynb` (marked `# LAB-CONFIG`) and the saved config in each result file `ml/baseline/experiments/<run>.json` (`recipe`, `augment`, `repeat`, `batch`, `epochs_max`, `patience`, `imgsz`, `seed`, `ultralytics`).

## The settings

| Setting | Value | Notes |
|---|---|---|
| Framework | Ultralytics 8.4.212 (pinned in the notebook install line) | The same version for all four models |
| Starting weights | `<architecture>.pt` pretrained on COCO (`yolo11n.pt`, `yolo11s.pt`, `yolo26n.pt`, `yolo26s.pt`) | Downloaded by Ultralytics on first use |
| Epochs | up to 100 | |
| Early stopping (`patience`) | 20 epochs without improvement; the best epoch is kept | The four current runs stopped early, at 88 to 95 epochs |
| Image size | 384 px | What the app feeds the model |
| Batch size | 16 | |
| Seed | 42 | Passed as `seed=SEED` to `model.train` since 2026-11-24. Runs before that date used the Ultralytics default seed 0 |
| Recipe | `standard` | See below |
| Repeat | none (`REPEAT = {}`) | No dataset is shown more than once per epoch |
| Test split | fixed, seed 42, fingerprint `135106ab241a52ad` | [DATASETS.md](./DATASETS.md) |
| Export | float32 TFLite at 384 px, no quantization | [EXPORT_AND_DEPLOYMENT.md](./EXPORT_AND_DEPLOYMENT.md) |

### The `standard` recipe (augmentation)

Applied to training photos only, each time a photo is shown. Values saved in the result files:

| Setting | Value | Meaning |
|---|---|---|
| `fliplr` | 0.5 | mirror left-right half the time |
| `flipud` | 0 | never flip upside down |
| `hsv_h`, `hsv_s`, `hsv_v` | 0.015, 0.7, 0.4 | small hue, strong saturation and brightness changes |
| `degrees`, `shear`, `perspective` | 0, 0, 0 | no rotation, shear or perspective |
| `scale` | 0.5 | random zoom up to 50% |
| `translate` | 0.1 | shift up to 10% |
| `mosaic` | 1.0 | join four photos into one (turned off for the last 10 epochs) |
| `close_mosaic` | 10 | |
| `mixup` | 0 | off |

Before any of that, every photo is turned upright, cut to its centre square where needed and resized to 384 px like the phone does. That part is fixed.

Test photos are never augmented.

## What "identical settings" means

Two runs are directly comparable when all of these match, which the result files let you check:

- the same `test_set_fingerprint`;
- the same `datasets` list, relabel decisions, `train_photos` and `train_boxes`;
- the same `recipe`, `augment`, `repeat`, `batch`, `epochs_max`, `patience`, `imgsz`, `seed`;
- the same `ultralytics` version.

For the four study runs all of these were verified equal on 2026-11-26 (the Compare page in the admin app also marks any run tested on other photos as "other test photos").

## Left at defaults (not pinned)

- **Optimizer and learning rate.** Ultralytics chooses automatically from the model and training length. The result files do not record the choice, and YOLO26 may choose differently from YOLO11. Not verified.
- **Warm-up, weight decay, loss weights, mosaic details** other than those listed.
- **Hardware session.** All four current runs trained on Kaggle GPU sessions, 1.4 to 1.8 hours each. (In the first round, before the wrapper label fix, YOLO11 trained on Colab.)

## Reading results

Each run produces `<run>.json` with: overall, per-dataset and per-class mAP50, overall mAP50-95, test and train photo and box counts, the label-check counts, and the TFLite file's size, SHA-256 and tensor shapes. The admin Compare page reads these files. The phone speed field (`phone`) is added by hand after benchmarking.

The notebook warns "Still improving when it ended" through `stopped_early = false`: a longer run might score higher. All four current study runs stopped early (88 to 95 epochs).
