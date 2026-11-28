# Model selection study: which detector goes in the app?

**Covers:** the question, the four candidate models, what was held identical, how the winner was chosen, the results, and the caveats. This is the record to cite in a report.
**Does not cover:** how to run training ([RUNNING_TRAINING.md](./RUNNING_TRAINING.md)), the data ([DATASETS.md](./DATASETS.md)), how the winner is put in the app ([EXPORT_AND_DEPLOYMENT.md](./EXPORT_AND_DEPLOYMENT.md)) or the other models we rejected ([OTHER_MODELS_CONSIDERED.md](./OTHER_MODELS_CONSIDERED.md)).
**Sources of truth:** the four result files `ml/baseline/experiments/{yolo11n,yolo11s,yolo26n,yolo26s}-100ep-1.json` (the accuracy tables in section 5 are copied from them), and the notebook `ml/baseline/baseline_training.ipynb`.

## 1. Objective

Find the best machine-learning model for detecting waste in photos taken by the SnapPick Android app. The detector must name one of six materials (plastic, glass, metal, paper, food waste, general waste) and draw a box around each item. "Best" means the highest accuracy on one fixed set of test photos, among models that fit and run acceptably on a mid-range phone CPU.

## 2. The four candidates

| Model | Generation | Size class |
|---|---|---|
| YOLO11 Nano (`yolo11n`) | YOLO11 | about 10 MB |
| YOLO11 Small (`yolo11s`) | YOLO11 | about 38 MB |
| YOLO26 Nano (`yolo26n`) | YOLO26 | about 10 MB |
| YOLO26 Small (`yolo26s`) | YOLO26 | about 38 MB |

All four are Ultralytics detection models that export to the same TFLite layout (input `[1, 3, 384, 384]`, raw output `[1, 10, 3024]`), so the app reads each of them without code changes. Why these four and not others: [OTHER_MODELS_CONSIDERED.md](./OTHER_MODELS_CONSIDERED.md). Earlier YOLOv8 and YOLO11 runs on older data are not part of this study (see section 7).

## 3. What was held identical

Every run used exactly the same:

| Item | Value |
|---|---|
| Training and test photos | The six public datasets after cleaning: 6,523 training photos (11,429 boxes) and 1,627 test photos (2,864 boxes) |
| Label decisions | The relabel files in `ml/relabels/`, baked into each run |
| Test set | The same 1,627 photos, fingerprint `135106ab241a52ad` (checked in all four result files) |
| Recipe | `standard` (Ultralytics augmentation: flip 0.5, HSV 0.015/0.7/0.4, scale 0.5, translate 0.1, mosaic 1.0, close mosaic 10, no mixup) |
| Epochs | Up to 100 with early stopping after 20 epochs without improvement (all four stopped early, at 88 to 95) |
| Image size, batch | 384 px, batch 16 |
| Seed | 42, passed to `model.train(seed=SEED)` |
| Software | Ultralytics 8.4.212 |
| Export | float32 TFLite, checked against the app contract |

All four ran on Kaggle GPU sessions. Training time was 1.4 to 1.8 hours per run. Details: [TRAINING_RECIPE.md](./TRAINING_RECIPE.md).

## 4. Decision rule

1. Rank by **mAP50 on the common test set** (overall, all six classes pooled).
2. A model is only eligible if it exports to the app's tensor contract and runs acceptably on the test phone.
3. If accuracy is within noise, prefer the smaller and faster model.

mAP50 is the average precision when a box counts as correct if it overlaps the true box by at least 50% (IoU 0.5). mAP50-95 repeats this at stricter overlaps from 0.5 to 0.95 and is shown for information. See [the glossary](../overview/GLOSSARY.md).

```mermaid
flowchart TD
    A["Question: best detector for the Android app"] --> B["Choose 4 candidates: YOLO11 n/s, YOLO26 n/s"]
    B --> C["Freeze data: 6 public datasets, relabels, 1,627 test photos"]
    C --> D["Fix settings: standard recipe, 100 epochs, 384 px, batch 16, seed 42"]
    D --> E["Train all four on Kaggle"]
    E --> F["Score all four on the same test photos"]
    F --> G["Time each model on the test phone"]
    G --> H{"Highest mAP50 and acceptable on the phone?"}
    H -- yes --> I["Winner: YOLO26 Small"]
    H -- no --> J["Next best model or change the data"]
```

## 5. Results

All numbers are percentages on the same 1,627 test photos, one run per model, one seed.

### Overall

| Model | mAP50 | mAP50-95 | TFLite size | Train hours | Epochs run |
|---|---|---|---|---|---|
| YOLO11 Nano | 74.4 | 58.0 | 10.6 MB | 1.36 | 95 |
| YOLO11 Small | 75.9 | 59.5 | 37.9 MB | 1.54 | 95 |
| YOLO26 Nano | 75.8 | 59.6 | 9.8 MB | 1.71 | 95 |
| **YOLO26 Small** | **78.6** | **61.6** | 38.1 MB | 1.78 | 88 |

### Per class (mAP50)

| Model | plastic | glass | metal | paper | food waste | general waste |
|---|---|---|---|---|---|---|
| YOLO11 Nano | 64.5 | 85.8 | 85.2 | 83.2 | 65.1 | 62.4 |
| YOLO11 Small | 64.2 | 87.2 | **87.2** | 82.7 | 69.8 | 64.5 |
| YOLO26 Nano | 65.5 | 86.2 | 86.4 | 82.2 | 67.9 | 66.7 |
| **YOLO26 Small** | **69.3** | **90.1** | 86.8 | **84.0** | **72.4** | **69.0** |

### Per dataset (mAP50, overall)

| Model | Garbage Class. | Malaysian Trash | Real-World Waste | Household Waste | MRS Waste | Bower Waste |
|---|---|---|---|---|---|---|
| Test photos | 466 | 240 | 309 | 44 | 289 | 279 |
| YOLO11 Nano | 73.7 | 69.0 | 81.0 | 72.4 | 66.5 | 73.8 |
| YOLO11 Small | 74.1 | 72.7 | 80.5 | 71.7 | 68.4 | 74.1 |
| YOLO26 Nano | 74.4 | 69.9 | 79.9 | 67.2 | 68.7 | 75.8 |
| YOLO26 Small | 77.9 | 76.5 | 82.7 | 76.3 | 69.3 | 75.6 |

Household Waste has only 44 test photos, so its column is noisy.

### Phone speed

Measured on 2026-11-26 on the retrained files.

| Model | Best round | Slowest round |
|---|---|---|
| YOLO11 Nano | 47.9 ms | 48.5 ms |
| YOLO11 Small | 144.7 ms | 145.4 ms |
| YOLO26 Nano | 42.8 ms | 43.5 ms |
| YOLO26 Small | 140.3 ms | 142.4 ms |

Test phone M2101K7AG, CPU with 4 threads (XNNPACK), 384x384 input, TFLite `benchmark_model` with 10 warm-up and 100 timed runs, three rounds per model in alternating order, 32 to 34 °C. The figure is the model only: camera, resize and drawing boxes are not included. How to repeat it: [EXPORT_AND_DEPLOYMENT.md](./EXPORT_AND_DEPLOYMENT.md#benchmark-on-a-phone). The order was the same in every round; the two Small models are only a few milliseconds apart.

### Check on the owner's own photos

None of these photos was used in training. 151 of the 165 photos whose main material is clear were run through the PyTorch weights on a computer (centre crop, 384 px, confidence 0.25), before and after the label fix. The top detection counts. The expected material of each photo was judged by eye by the AI assistant, following the wrapper rule.

| Model | Right, before | Right, after | Wrapper-type items right, before | after |
|---|---|---|---|---|
| YOLO11 Nano | 76% | 77% | 0 of 15 | 7 of 15 |
| YOLO11 Small | 77% | 79% | 0 of 15 | 9 of 15 |
| YOLO26 Nano | 78% | 76% | 0 of 15 | 9 of 15 |
| **YOLO26 Small** | **78%** | **84%** | **0 of 15** | **10 of 15** |

For YOLO26 Small: plastic 62 of 71 both times, paper 46 then 45 of 54, glass 8 of 9 both times, metal 2 of 2 both times. Recyclable items shown as general waste went from 4 to 8. Limits: several photos show the same item, so they are not independent; the sample is small and from one home; the phone resizes pictures differently from the computer, and borderline photos can come out differently there (two of three green carrier bags were found on the computer or by the old model but showed nothing on the phone).

### Precision, recall and F1

Computed on 2026-11-28 from each run's best weights on the same test photos (fingerprint `135106ab241a52ad`, 1,627 photos, 2,864 boxes), at the confidence where the mean F1 over the six classes peaks.

| Model | Precision | Recall | F1 | At confidence |
|---|---|---|---|---|
| YOLO26 Small | 79.4% | 71.8% | 75.2% | 0.41 |
| YOLO26 Nano | 77.6% | 68.3% | 72.3% | 0.44 |
| YOLO11 Small | 77.9% | 68.4% | 72.5% | 0.47 |
| YOLO11 Nano | 75.2% | 67.2% | 70.6% | 0.41 |

Precision, recall and F1 are means over the six classes. YOLO26 Small is highest on all three, so they support the same choice.

YOLO26 Small per class:

| Class | Precision | Recall | F1 |
|---|---|---|---|
| Plastic | 77.5% | 59.4% | 67.3% |
| Glass | 83.4% | 81.8% | 82.6% |
| Metal | 85.0% | 80.8% | 82.8% |
| Paper | 80.9% | 78.8% | 79.8% |
| Food waste | 77.4% | 65.8% | 71.2% |
| General waste | 71.9% | 64.1% | 67.8% |

### Confusion matrix (YOLO26 Small)

Rows are what the model said, columns what the label says; counted at confidence 0.41 and IoU 0.5. The **Background** row holds labelled items it missed; the Background column holds detections where nothing is labelled.

| Predicted \ Actual | Plastic | Glass | Metal | Paper | Food waste | General waste | Background |
|---|---|---|---|---|---|---|---|
| **Plastic** | **530** | 16 | 10 | 8 | 1 | 23 | 110 |
| **Glass** | 19 | **246** | 4 | 0 | 0 | 1 | 30 |
| **Metal** | 10 | 5 | **318** | 1 | 2 | 5 | 34 |
| **Paper** | 6 | 1 | 2 | **304** | 2 | 17 | 48 |
| **Food waste** | 1 | 1 | 0 | 0 | **285** | 4 | 77 |
| **General waste** | 29 | 2 | 6 | 6 | 3 | **268** | 65 |
| **Background** | 317 | 36 | 55 | 72 | 140 | 108 | – |

Of 2,864 labelled items, 1,951 (68.1%) were found with the right class, 185 (6.5%) were found but given another class, and 728 (25.4%) were missed; there were also 364 detections with no matching label. The weakness is mainly **missed items**, most of all plastic (317 of 912), more than confusion between materials.

**How and limits:** `ml/baseline/detection_metrics.py` rebuilds the test photos with the notebook's own preparation code, refuses to continue unless the photo fingerprint and the boxes per class match the run, and writes a `detection_metrics` key into each results file. It ran on a laptop CPU with Ultralytics 8.4.173, while training used 8.4.212; the recomputed mAP50 is within 0.12 points of the saved values and the tables above keep the training run's mAP. The numbers describe the PyTorch weights, not the TFLite file in the app, and the app uses its own confidence thresholds (0.8 confident, 0.25 uncertain), so what users see differs from this operating point. One training seed each.

## 6. Outcome

**YOLO26 Small is the choice** (run `yolo26s-100ep-1`, 78.6% mAP50, 61.6% mAP50-95). It is the most accurate overall and wins five of the six classes (YOLO11 Small is 0.4 points ahead on metal). It is 2.7 points ahead of the next model on mAP50 and 2.0 points ahead on mAP50-95. YOLO26 Nano is the best choice if a smaller file matters: 75.8% at 9.8 MB, about the same score as YOLO11 Small at a quarter of the size.

The cost of Small is size (38 MB against 10 MB) and speed (about 140 ms against 43 to 48 ms per photo on the test phone). That is fine for taking a photo and scanning it; it was not tested as a live camera loop in the app.

The retrained file has been the app's bundled model since 2026-11-26 ([EXPORT_AND_DEPLOYMENT.md](./EXPORT_AND_DEPLOYMENT.md)). Later retraining keeps this setup and adds approved SnapPick photos: [admin/DETECTOR_WORKFLOW.md](../admin/DETECTOR_WORKFLOW.md).

## 7. The first round, before the wrapper label fix

The same four models were first trained on 2026-11-24 with labels that mostly called film and wrappers `plastic`. A phone check then read a snack wrapper as recyclable plastic, 698 box labels were corrected ([DATA_CLEANING_AND_REVIEW.md](./DATA_CLEANING_AND_REVIEW.md)) and all four were retrained on 2026-11-25/26. The old result files are in `ml/baseline/experiments/archive/2026-11-25-before-wrapper-fix/`.

| Model | mAP50 before | mAP50 after |
|---|---|---|
| YOLO11 Nano | 75.5 | 74.4 |
| YOLO11 Small | 76.9 | 75.9 |
| YOLO26 Nano | 76.8 | 75.8 |
| YOLO26 Small | 78.5 | 78.6 |

**These two columns are not a like-for-like comparison.** The test photos are the same, but their labels changed too (plastic test boxes 969 to 912, general waste 362 to 426). In all four models the general-waste score went up and the plastic score went down. In a phone check the snack pack that started this now reads as general waste (89%), but soft clear or crumpled plastic is weak: some carrier bags and bubble wrap showed nothing or the wrong material. The ranking did not change at the top.

## 8. Caveats

- **The test photos also guided training.** Early stopping and the choice of best epoch used the same photos the scores are reported on; there is no separate set the models never influenced. The scores are probably a little optimistic. All four were treated the same way, so the comparison between them holds.

- **One seed per model.** The gap between Small and Nano is 1.5 points (YOLO11) and 2.8 points (YOLO26). The YOLO26 Small lead over YOLO11 Small is 2.7 points. Run-to-run noise with one seed is probably about 1 point (not measured), so the winner is likely but the order of the other three is not settled. Several seeds would be needed.
- **Optimizer left on automatic.** The result files do not record which optimizer Ultralytics chose; YOLO26 may choose differently from YOLO11. Not verified.
- **Test photos come from the same public sources as the training photos** (a random 20% of each, or the dataset's own test folder). Scores on new phone photos will be lower. Earlier in the project a model scored 41.7% on Bower photos it had never trained on, against 76.7% on its own pooled test set.
- **Single-item photos make up most of the data.** The mixed-scene sources (Malaysian Trash, Household Waste) are the closest to real use and are the smaller part.
- **Older runs are not comparable.** YOLOv8n/s and the first YOLO11n/s runs were trained on an earlier cleaned dataset with a different test set (1,366 photos, fingerprint `837a3fcfe3915828`, plastic capped) and, before 2026-11-24, with the default seed 0. Their files were deleted on 2026-11-25 (result files remain in the Git history). See [EXPERIMENT_LOG.md](./EXPERIMENT_LOG.md).
- **No real-world field test.** No measurement exists yet on photos taken by app users. The first real check is the SnapPick photos collected after release.
- **Label noise remains.** The label check after each run still flags hundreds of items (for the YOLO26 Small run: 155 "wrong class?", 321 "missing box?", 837 "box not found"). Most flags are the model being wrong, but some are real label mistakes. The wrapper fix was reviewed by AI, not checked box by box by a person. See [DATA_CLEANING_AND_REVIEW.md](./DATA_CLEANING_AND_REVIEW.md).

## 9. Data pipeline behind the study

```mermaid
flowchart LR
    S["6 public sources"] --> C["Curate: one copy per photo, map to 6 labels"]
    C --> R["Apply relabels: drops, class fixes, box fixes"]
    R --> SP["Split: random 20% test, fixed seed 42"]
    SP --> TR["Train 6,523 photos"]
    SP --> TE["Test 1,627 photos, fingerprint 135106ab241a52ad"]
    TR --> M["Train model"]
    M --> EX["Score on test photos"]
    TE --> EX
    M --> TF["Export float32 TFLite"]
    TF --> CK["Check app tensor contract"]
```
