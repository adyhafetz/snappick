# SnapPick ML

Detector training for SnapPick. The admin app's Detector section drives it:

- **Training and comparison** (`baseline/baseline_training.ipynb`): the admin app's Detector section (Train, Compare models) pushes it to Kaggle with your chosen model (YOLOv8n, YOLOv8s, YOLO11n, YOLO11s, YOLO26n or YOLO26s), length, datasets (from `datasets.json`) and labelling decisions, then takes in the results. Finished runs are sent to Release from the Compare page. See [../docs/MODEL_LIFECYCLE.md](../docs/MODEL_LIFECYCLE.md) and [../docs/BASELINE_GUIDE.md](../docs/BASELINE_GUIDE.md).

- One-time Kaggle setup (credentials): [../docs/KAGGLE_SETUP.md](../docs/KAGGLE_SETUP.md)

## Folder layout

```text
ml/
  README.md
  datasets.json                              tracked; every training dataset: name, source, label rules
  baseline/
    baseline_training.ipynb                  tracked; started by the admin Detector section with your choices
    experiments/                             tracked; one results .json per run
  relabels/                                  tracked; your labelling decisions, <dataset id>.json, and the balance-2026-11-24*.log.json records
  data/                                      local only, ignored by Git
    public/<dataset id>/                     every downloaded public dataset, one folder each (e.g. public/malaysian-trash/)
    my-photos/                               our own dataset: drop new photos in add-here/, then press Add on the Data page
    label_check/label_check.csv              the latest run's "check after training" list
    models/<run name>/                       each run's model files
    lab-runs.json                            the lab's record of runs it started
```

`baseline/v0/` no longer exists: it held the original 7-label "milestone 0" model (its `.tflite`, `labels.json`, `tensor_inspection.json` and training notebook), and it was deleted on purpose on 2026-11-23 when `v0` became run `yolo11s-100ep-mixed-scenes-1` (see `docs/BASELINE_GUIDE.md`). The original `.tflite` is in Git history (it was the bundled file until 2026-11-16); its training notebook was never in Git and is gone. The other lab runs' model folders in `data/models/` were deleted at the same time; their result files, and that of the run that became `v0` (`yolo11s-100ep-mixed-scenes-1`), were moved to `baseline/experiments/archive/` (Compare reads only the top level of `baseline/experiments/`, so it no longer lists them) and they can no longer be sent to Release. (Migration `20261113000100` still names the old path, `ml/baseline-v0/`; applied migrations are never edited.)

Keep anything under `data/` free of user IDs, addresses and exact coordinates.

## Training data

Every dataset in `datasets.json` (the file is the source of truth; the mapping to the 6 labels is in [../docs/DATASETS.md](../docs/DATASETS.md)):

| Dataset id | What it is and where it comes from | Credit and licence |
|---|---|---|
| `garbage-classification-subset` | Garbage Classification (Single): Clean photos with one item each. About 2,300 photos picked to balance the six materials. Source: Kaggle `adyhafetz/snappick-garbage-subset`. | sumn2u/garbage-classification-v2-bbox-384 on Kaggle (licence: see the dataset page) |
| `malaysian-trash` | Malaysian Trash (Mixed): Busy real scenes from Malaysia with several items per photo: the main source for mixed scenes. Paper and cardboard count as one material; items made of mixed materials count as general waste. Source: Hugging Face `larmkaixian/malaysia-trash-annotation` (pinned to `65bdc20`). | Larm, K. X. & Lawi, A. (2026). Malaysian Trash Annotation (MTA), Build 20260418. doi:10.5281/zenodo.17862878. CC BY 4.0 |
| `real-world-waste` | Real-World Waste (Single): Real photos taken on a campus, one item each. The main source of metal and paper. Source: Kaggle `adyhafetz/snappick-real-world-waste`. | Tuhana Sinan et al., Real-World Garbage-Waste Classification (5 classes), Roboflow Universe recycle-yyyqk/my-first-project-sktde v2. CC BY 4.0 |
| `household-waste` | Household Waste (Mixed): Dense piles with every item boxed: egg shells, bottles, bags, cutlery. Photos with the unclear "cup" class are left out. Source: Kaggle `adyhafetz/snappick-household-waste`. | Roboflow Universe training-model-zgfsy/household-waste-mhpzv v1. CC BY 4.0 |
| `mrs-waste` | MRS Waste (Single): Photos taken with phones in different light and on different backgrounds, cropped to a centre square like the app does. Hazards and electronics are left out. Source: Kaggle `adyhafetz/snappick-mrs-waste`. | Ren, Li & Gao (2024), MRS-YOLO dataset, ModelScope YizheDev/trash_detection. Apache-2.0 |
| `bower-waste` | Bower Waste (Single): Close-up phone photos of household packaging, mostly one or two items: plastic, cardboard, metal, glass. Photos with hazardous, electronic or mixed-material items are left out. Source: Kaggle `adyhafetz/snappick-bower-waste`. | Hugging Face BowerApp/bower-waste-annotations (Bower, Sugi Group AB). MIT |
| `snappick-photos` | SnapPick Photos: Photos we add ourselves (single items, several shots of each) and photos people share from the app. Each one is labelled and approved in Review before it is used. All shots of one item stay together, either for training or for testing. Source: Photos added in the admin app and shared by app users. | SnapPick: our own photos and photos shared by app users who agreed to it |

The Malaysian Trash class mapping and the photos left out are explained in [../docs/DATASETS.md](../docs/DATASETS.md) and [../docs/MODEL_LIFECYCLE.md](../docs/MODEL_LIFECYCLE.md) (step 3). The training notebook turns the 62 sideways Malaysian Trash photos 90 degrees clockwise (`sidewaysPhotos` in `datasets.json`, checked by eye). SnapPick photos are used only once approved in Review and only with the users' consent (`image_storage_consent` and `training_opt_in`).

## Model contract

YOLO (Ultralytics) exported to float32 TFLite; the bundled model is YOLO11s (the lab can train other architectures, see above). Same tensors for every model: 384 × 384 centre-crop input (`[1, 3, 384, 384]`), raw output `[1, 10, 3024]`. Labels in fixed order (the bundled v0 and the app since 2026-11-19): `plastic, glass, metal, paper, food_waste, general_waste` (mapping and reasons: [../docs/DATASETS.md](../docs/DATASETS.md)). The phone reads all of this from `apps/mobile/assets/models/model_manifest.json` and checks it against the loaded model, so a new model must keep the same contract (the baseline notebook checks it after export).
