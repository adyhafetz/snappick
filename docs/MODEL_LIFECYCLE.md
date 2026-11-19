# Model lifecycle

How the waste detector improves over time. The flow is deliberately simple: **gather images → review them → retrain → the admin decides whether to use the new model → phones update.**

```
Users scan waste ──► consented, verified images ──► admin reviews label edits
                                                          │
                                           Retrain button (Dataset page)
                                                          ▼
                                     Kaggle GPU notebook trains a new model
                                                          ▼
                              new version appears on the Models page (not live)
                                                          ▼
                       admin compares it and presses Use (or deletes it)
                                                          ▼
                            phones are offered the update and switch
```

## 1. Gathering images

A scan image reaches the training pool only when all of these are true:

- the user turned on **Photo Backup** (`image_storage_consent`) **and** **AI Model Training** (`training_opt_in`) in Profile;
- the scan was selected for upload (low-confidence detections, user corrections and a small random sample are preferred, with a daily cap per user);
- the photo reached storage (offline scans are saved and uploaded when the phone is back online).

Photos are downsized to 800 px and stripped of EXIF/GPS before upload. Exact locations, names and addresses are never part of training data.

## 2. Reviewing

On the admin **Dataset** page, the **Review** tab lists scans where a user removed a detection or changed its label. The admin chooses:

| Edit | Actions |
|---|---|
| Label changed by the user | **Confirm** (optionally pick a different material first) or **Discard** (the user was wrong). |
| Item removed by the user | **Keep removed** (the box is dropped from training) or pick a material and **Restore as…**. **Discard** ignores the removal. |

Scans stay out of training until their edits are reviewed. The progress card shows how many verified images exist and how many are **new since the latest model**, which tells the admin when retraining is worthwhile. Retrain is allowed at any time, even with few community images.

## 3. Retraining

Press **Retrain** on the Dataset page. The admin app pushes `ml/retraining/kaggle_waste_detector_retraining.ipynb` to one fixed Kaggle notebook and starts a GPU run (one-time setup: [KAGGLE_SETUP.md](./KAGGLE_SETUP.md)). The dialog shows a timer and the run state: queued, training, done or failed. Training usually takes 30 to 60 minutes.

The notebook:

1. reads the verified community scans and detections from Supabase (service-role secret kept in Kaggle);
2. applies the review: removed items are dropped, corrected labels replace the model's label;
3. combines them with two public datasets: the base dataset `sumn2u/garbage-classification-v2-bbox-384` (its 7 classes are mapped to the 6 labels when the files are linked: cardboard into paper, trash into general_waste, biological into food_waste) and the **Malaysian Trash Annotation (MTA)** dataset, Build 20260418 (pinned commit, CC BY 4.0, Larm & Lawi 2026, doi:10.5281/zenodo.17862878). MTA's 14 material classes are mapped to the 6 labels (rigid plastic, soft plastic and ikat tepi → plastic; paper → paper; litter and composite items → general_waste; organic → food_waste; metal and glass unchanged). Photos showing e-waste, hazardous items, textiles, "other" or cigarette butts are left out entirely, because leaving an object in a photo without a box teaches the model that it is background: hazards must never look recyclable, and cigarette butts are mostly a few pixels wide at 384 px and are not collected. Boxes whose longer side is under 12 px at 384 × 384 are dropped. Every MTA photo is centre-cropped and resized to 384 × 384 like the phone does; boxes less than half inside the crop are dropped. MTA is treated like any other new photos: its train and test folders go to training and its valid folder to validation (about 80/20). The base dataset is split with a seed of 42 (20% validation). Community images go to training; once there are 25 or more, one in five is held out for validation. Finally the confirmed label fixes listed in the notebook (`LABEL_FIXES`, Step 5b) are applied: drop a photo, change a box's class or delete a box;
4. trains **YOLO11s**. YOLO11s is larger than the "nano" models: a TFLite file of about 37 MB instead of 10–12 MB and slower scans, so time a scan on a phone before making it live. Training uses 384 × 384, batch 16, 50 epochs, stopping early once validation accuracy has not improved for 10 epochs (the best epoch is kept; the epochs actually run are recorded). Expect about 2 hours (the Retrain dialog waits up to 4). This notebook was ported to the 6 labels on 2026-11-19 and has not been run since; the Dataset Lab's notebook (`ml/baseline/`) is the one that built the bundled model;
5. scores the best epoch again per class and per photo source (base dataset, MTA, photos from the app) and prints a table, so weak classes or sources are visible instead of one combined number (if this step fails, the run continues). Then a **label check** runs the trained model over every training and validation photo and lists where it confidently disagrees with the label ("wrong class?", "missing box?", "box not found"). The list (`label_check.csv`, with a ready-to-paste fix per flag) and pictures of the most convincing cases are in the Kaggle run's Output tab, folder `label_check`. A person checks them and adds the confirmed ones to `LABEL_FIXES`, which the next run applies; the model is often wrong too, so nothing is changed automatically;
6. exports float32 TFLite (`[1, 3, 384, 384]` input, `[1, 10, 3024]` output, labels in the fixed order) and checks the file's tensors against that contract; a mismatch stops the run before anything is registered, because phones could not load the model;
7. uploads it to the `models` bucket and registers the next version (`v1`, `v2`, …) as a **candidate at 0% rollout**, recording its accuracy (mAP50), the accuracy per class and per photo source (`per_class_map50`, `map50_by_source`, `per_class_map50_by_source`, `val_images_by_source`; not shown on the Models page), the label fixes applied and the label check's counts (`label_fixes_applied`, `label_check_flags`), the architecture (`yolo11s`), the datasets used, the number of community, MTA and base images, the epochs and the training time. An accuracy that training did not report is recorded as empty, never as a guessed number, and the admin shows "Accuracy not measured yet".

**The bundled `v0` is the Dataset Lab's run `yolo11s-100ep-mixed-weighted-2`** since 2026-11-19 (migrations `20261119000100` and `20261119000200`, `model_manifest.json`): YOLO11s, 36 MB, **6 labels**, stopped at epoch 75, 76.9% mAP50 on 1,640 mixed test photos it never trained on (Garbage Classification sample 75.4%, Malaysian Trash 73.6%, Real-World Waste 80.1%, Household Waste piles 79.6%, MRS 81.2%, Bower 78.1%); it adds the Bower phone photos to the training mix of the run before it (`yolo11s-100ep-mixed-weighted-1`, 76.7% on 1,361 photos, plastic 68.6 and food waste 67.4; now plastic 71.1 and food waste 69.9, metal 86.0 down from 89.4 and general waste 61.7 down from 63.9), `[1, 3, 384, 384]` input and `[1, 10, 3024]` output. It replaced, through `yolo11s-100ep-mixed-weighted-1`, the 7-label run `yolo11s-100ep-2` (83.8% on a different, easier test set, so the numbers are not comparable). On 1,397 Bower phone photos that neither model had trained on (plastic, glass, metal and paper only) the new model scored 41.7% against 36.4%: both generalise poorly to new phone photos, so treat the 76.7% as an upper bound for real use. The previous file is not in Git; it is in `ml/data/models/yolo11s-100ep-2/` on the training computer and its details are in the `replaced_model` note of the `v0` record. The confident/uncertain thresholds are 0.8 and, since 2026-11-19, **0.25** (it was 0.4): at 0.25 the model finds more items (recall about 70% instead of 67%) at lower precision (68% instead of 75%), so more boxes appear marked low confidence and need a tap to confirm. To keep that from filling the list with one huge unsure box around a whole pile, an unsure box covering more than 30% of the photo is dropped (`OVERSIZED_BOX_AREA` in `postprocess.ts`); a confident one is kept, and the person can add an item by hand. Checked on 2026-11-19 on five gallery photos: it removed the huge boxes (paper 29%, plastic 67%) and left every other box unchanged. Phones on an older app build keep the previous bundled file (7 labels) until they update, and since the migration was applied to the live project on 2026-11-19 such builds are rejected when they send a pickup request with `cardboard`, `trash` or `biological`, so everyone testing needs the new app build.

## 4. Deciding

On the **Models** page every version shows its overall accuracy, size and date.

- **Use** makes a version live for everyone (the current live model becomes archived). A model below 65% mAP shows a warning and the button reads "Go live anyway".
- **Delete** (trash icon) removes a rejected version and its file. The live model and the built-in `v0` cannot be deleted.
- **Reset to base model** (round arrow on the live card) makes the built-in `v0` live again. Phones then switch back to the file inside the app; nothing is downloaded.
- **Upload** registers a `.tflite` file trained elsewhere (it must be a real TensorFlow Lite file and a new `vN` version).

Any earlier version can be made live again with **Use**, which is the rollback path. All of these actions are written to `audit_log`.

## 5. Phones update

The bundled `v0` model is never overwritten by an update (it changes only through a deliberate replacement, see below). When a phone opens Home it checks (at most every 6 hours) whether a newer model is live and asks "Better detector available. Update now?". "Later" is remembered for 24 hours. Users can also go to **Profile → Check for Detector Update**. The phone downloads the model once into its own storage, checks it against the SHA-256 registered for that version (a mismatch is deleted and the current detector stays), then stores which version is active, so it works offline and never depends on a link that expires. While the model downloads, Home and Profile show a progress bar with the percentage and size, then the checksum step; a second tap waits for the same download. An alert confirms "Detector updated" (or that the update failed), and Profile shows "Detector in use: V4". Switching versions takes effect on the next scan. If a downloaded model cannot be loaded, or fails while scanning, the app falls back to the bundled `v0` (and retries that scan with it).

## Model contract

Everything about the model comes from `apps/mobile/assets/models/model_manifest.json` (labels, input size and layout, output format, NMS and thresholds) and is checked against the loaded model's tensor shapes. Do not hard-code these values. The labels, in fixed order, are `plastic, glass, metal, paper, food_waste, general_waste`; they are plain text, not database enums.

## Known limits

- There is no automatic quality gate or separate test set. The accuracy shown is each run's validation accuracy. Versions trained by the Retrain button are validated on a different mix of photos (base dataset, MTA and community photos) than the Dataset Lab runs, so their numbers are not directly comparable with the bundled `v0`; a lower number does not always mean a worse model. Judge a new model with real photos before pressing Use.
- MTA photos are mostly several items in real scenes; the base dataset is mostly one clean item per photo. Retraining starts from the general `yolo11s.pt` checkpoint each time, not from the live model.
- A newly trained model is not necessarily better. Check the difference from the live model and the number of community images.
