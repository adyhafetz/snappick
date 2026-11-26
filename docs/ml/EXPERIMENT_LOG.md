# Experiment log

**Covers:** a dated record of every training run and decision that shaped the detector, with the lessons from each. Newest at the bottom.
**Does not cover:** the final comparison in detail ([MODEL_SELECTION_STUDY.md](./MODEL_SELECTION_STUDY.md)).
**Sources of truth:** result files in `ml/baseline/experiments/` (the four study runs), plus the git history. Older result files were deleted on 2026-11-25, so figures for older runs rest on the git history. Figures from before 2026-11-23 come from the project's earlier documents and are not backed by result files in the repository (marked "earlier docs").

**Reading the numbers:** mAP50 scores are only comparable between runs with the same test set. Test sets changed several times, so each entry names its test set.

## Timeline

| Date | What happened | Test set | Result |
|---|---|---|---|
| 2026-11-16 | Seven-label YOLO11s run `yolo11s-100ep-2` replaced the original milestone-0 model as the bundled one (earlier docs) | older, easier set | 83.8% mAP50 |
| 2026-11-17 | Tried 512 px input and YOLO11m (seven labels) (earlier docs) | same older set | 512 px: 83.5%; YOLO11m: 83.7%. Neither beat 384 px YOLO11s (83.8%) so neither was kept |
| 2026-11-18 | Public datasets curated into private Kaggle datasets by `scripts/curate-datasets.mjs` | | About 6,800 photos |
| 2026-11-19 | Switched from 7 labels to 6 (plastic, glass, metal, paper, food_waste, general_waste); stored data converted by migration `20261119000100`. Two runs on 1,361 test photos (earlier docs) | 1,361 photos | `yolo11s-100ep-6` standard 75.8%; `yolo11s-100ep-mixed-weighted-1` (Malaysian Trash x2, Household piles x3) 76.7% |
| 2026-11-19 | Bower Waste added; run `mixed-weighted-2` bundled (earlier docs) | 1,640 photos | 76.9% |
| 2026-11-23 | Five runs on one test set: mixed-scenes recipe and four standard runs | 1,676 photos, fingerprint `5ad5d81361c5ac31` (included 36 SnapPick photos) | mixed-scenes 77.6%, yolo11s 76.8%, yolov8s 76.7%, yolo11n 75.4%, yolov8n 75.0%. `yolo11s-100ep-mixed-scenes-1` became the bundled model |
| 2026-11-23 | Label clean-up batch 1 by a blind AI reviewer: 25 box decisions; wrapper rule decided | | Most flags were false alarms ([DATA_CLEANING_AND_REVIEW.md](./DATA_CLEANING_AND_REVIEW.md)) |
| 2026-11-24 | Batch 2: 61 near-duplicates dropped, 32 boxes added; plastic capped by dropping 1,400 plastic-only photos | | |
| 2026-11-24 | Five cleaned-data runs plus an evaluation-only rescore of the old bundled model | 1,366 photos, fingerprint `837a3fcfe3915828` | old bundled model 77.0%, yolo11s 75.7%, yolo11s mixed-scenes 75.5%, yolov8s 75.5%, yolo11n 74.3%, yolov8n 74.0%. Plastic scored only 58 to 61% in every new run |
| 2026-11-24 | **Plastic cap reverted**: all 1,400 photos restored. The runs above are therefore on data that no longer exists and are not comparable | | Lesson: check per-class accuracy before capping |
| 2026-11-24 | Notebook change: `seed=SEED` is now passed to `model.train` (older runs used default seed 0). The label check skips repeat copies | | |
| 2026-11-24 | Phone probes of YOLO26 exports and of RF-DETR Nano (not stored in the repository) | | YOLO26 loads in the app's decoder without code change; RF-DETR rejected ([OTHER_MODELS_CONSIDERED.md](./OTHER_MODELS_CONSIDERED.md)) |
| 2026-11-24 | Study run: `yolo26n-100ep-1` on Kaggle | 1,627 photos, `135106ab241a52ad` | 76.8% mAP50, 59.7% mAP50-95, 1.82 h |
| 2026-11-24 | Study run: `yolo26s-100ep-1` on Kaggle | same | 78.5% mAP50, 61.9% mAP50-95, 2.01 h |
| 2026-11-24 | Kaggle queue stalled for about 1 h 50 min; remaining runs moved to Google Colab | | [RUNNING_TRAINING.md](./RUNNING_TRAINING.md) |
| 2026-11-24 | Study run: `yolo11n-100ep-1` on Colab | same | 75.5% mAP50, 58.0% mAP50-95, 1.90 h |
| 2026-11-24 | Study run: `yolo11s-100ep-1` on Colab | same | 76.9% mAP50, 59.6% mAP50-95, 2.05 h |
| 2026-11-25 | Results downloaded from the Kaggle dataset `snappick-colab-results` into `ml/baseline/experiments/` and `ml/data/models/`; settings checked identical | | |
| 2026-11-25 | Phone benchmark of the four study models (M2101K7AG, CPU, 4 threads); `phone` block added to the result files | | Nano 42 to 63 ms, Small 146 to 199 ms |
| 2026-11-25 | **Decision: YOLO26 Small chosen** and bundled in the app | | [MODEL_SELECTION_STUDY.md](./MODEL_SELECTION_STUDY.md) |
| 2026-11-25 | Release build with YOLO26 Small installed on the test phone (APK model hash matched the manifest); 9 gallery photos scanned in the app, no scan saved | 7 of the owner's own photos (not in training) and 2 public test photos | 7 of 9 main labels as expected. Wrong: a moulded cardboard cup tray read as general waste (78%, low confidence) and a Milo wrapper read as plastic (83%), though the project's wrapper rule says general waste. A bottle also got a second box on its cap. A spot check, not an accuracy measure |
| 2026-11-25 | Wrapper label fix: 698 box labels corrected, old results and weights archived | same photos, labels changed | [DATA_CLEANING_AND_REVIEW.md](./DATA_CLEANING_AND_REVIEW.md) |
| 2026-11-26 | Retrain on corrected labels, Kaggle: `yolo26n-100ep-1` (95 epochs, 1.71 h) and `yolo26s-100ep-1` (88 epochs, 1.78 h) | 1,627 photos, `135106ab241a52ad` | YOLO26n 75.8% mAP50, 59.6% mAP50-95; YOLO26s 78.6%, 61.6% |
| 2026-11-26 | YOLO11 runs tried on Colab, then moved to Kaggle when its slots freed; the Colab runtime was deleted at about epoch 40, nothing from it used | | |
| 2026-11-26 | Retrain on corrected labels, Kaggle: `yolo11n-100ep-1` (95 epochs, 1.36 h) and `yolo11s-100ep-1` (95 epochs, 1.54 h) | same | YOLO11n 74.4% mAP50, 58.0% mAP50-95; YOLO11s 75.9%, 59.5%. YOLO26 Small remains the choice |
| 2026-11-26 | Phone benchmark of the four retrained models (CPU, 4 threads, 3 rounds) | | YOLO26n 42.8 to 43.5 ms, YOLO11n 47.9 to 48.5, YOLO26s 140.3 to 142.4, YOLO11s 144.7 to 145.4 |
| 2026-11-26 | Retrained YOLO26 Small bundled; release build installed on the test phone (APK model hash matched), no scan saved | own photos, not in training | Right: the snack pack (general waste 89%, was plastic 83%), a tortilla wrapper, bottle, cereal box, glass jar, one carrier bag. Wrong or empty: cup tray (low confidence), egg tray (food waste 39%), two carrier bags and one bubble wrap showed nothing (the earlier file found both bags), another bubble wrap and a bubble mailer read wrong |
| 2026-11-26 | Before/after comparison of all four models on 151 own photos, on a computer | see [MODEL_SELECTION_STUDY.md](./MODEL_SELECTION_STUDY.md) | YOLO26 Small 78% to 84% right; wrapper-type items 0 to 10 of 15 |

## What the earlier runs taught us

1. **Architecture matters little in this data.** Across five runs on one test set, nano and small versions of YOLOv8 and YOLO11 ranged over 2.6 points (75.0 to 77.6%). The data and its labels set the ceiling, not the model. The study with YOLO26 gave a similar band: 75.5 to 78.5% before the wrapper label fix and 74.4 to 78.6% after it.
2. **A bigger input or a bigger model did not help** on the old seven-label set (512 px 83.5%, YOLO11m 83.7%, against 83.8%).
3. **Recipes shift sources, not the whole score.** The mixed-scenes recipe lifted the mixed sources (Household piles 73.8% to 77.4%, Malaysian Trash 74.1% to 75.8%) and cost about 2 points on metal (89.0% to 86.9%).
4. **Pooled test scores are an upper bound.** An earlier model scored 36 to 42% on Bower phone photos it had never seen.
5. **Capping the largest class hurt.** See the plastic-cap entry.
6. **Do not compare across test sets.** Fingerprints differ between the three sets above, and the 77.6% (1,676 photos) of the earlier bundled model is not comparable with the study's scores (1,627 photos).

## Where the files are

- Current study results: `ml/baseline/experiments/*.json` (four files). The round before the wrapper label fix is in `ml/baseline/experiments/archive/2026-11-25-before-wrapper-fix/`, its weights in `ml/data/models-archive/`.
- Older runs: deleted on 2026-11-25 (result files remain in the Git history; their weights are gone).
- Model files (not in Git): `ml/data/models/<run>/`. Only the four study runs are kept.
