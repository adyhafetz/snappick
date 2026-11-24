# Model lifecycle

How the waste detector improves over time. The flow is deliberately simple: **gather images → review them → train and compare → the admin decides whether to use the new model → phones update.** All of it happens in the admin app's **Detector** section (steps Data, Review, Recipe, Train, Compare, Release).

```
Users scan waste ─► consented, verified images ─► Review (label edits)
My own photos ────────────────┐                          │
Public datasets ──────────────┼─► Data ─► Recipe ─► Train (Kaggle GPU)
Community photos (sync) ──────┘                          ▼
                                       Compare (same test photos, same settings)
                                                          ▼
                              "Send to Release" registers a candidate (0% rollout)
                                                          ▼
                              Release: admin tests it and presses Use (or deletes it)
                                                          ▼
                                    phones are offered the update and switch
```

## 1. Gathering images

A scan image reaches the training pool only when all of these are true:

- the user turned on **Photo Backup** (`image_storage_consent`) **and** **AI Model Training** (`training_opt_in`) in Profile;
- the scan was selected for upload (low-confidence detections, user corrections and a small random sample are preferred, with a daily cap per user);
- the photo reached storage (offline scans are saved and uploaded when the phone is back online).

Photos are downsized to 800 px and stripped of EXIF/GPS before upload. Exact locations, names and addresses are never part of training data.

Besides photos from users, the admin can add **photos of their own** (drop them in `ml/data/my-photos/add-here`, then press Add on the Data page). Both kinds go into one **SnapPick photos** pool and wait in Review > New photos: the admin labels or fixes them (by hand, or with the **Ask AI** button for photos we added) and approves them. Only approved photos are used for training; photos from users are never sent to an AI service.

## 2. Reviewing

On the admin **Review** page every new photo, whether we added it or an app user shared it, goes through the same flow: check the box and material (the app's own boxes arrive with the photo), then **Approve**, **Reject** or fix it first.

If the user changed or removed a label in the app, the photo shows it ("The user changed Plastic to Glass", "Removed: Plastic" with **Put back**). **Approving** the photo confirms the label as it now stands (a removal stays a removal unless you put the item back); **rejecting** it discards the user's edit. Nothing from a photo reaches training before that. A separate **Dataset labels** page (linked on Review) is for mistakes the trained model flags in the public datasets; those decisions are saved in `ml/relabels/`.

## 3. Training and comparing

Training runs on Kaggle (one-time setup: [KAGGLE_SETUP.md](./KAGGLE_SETUP.md)) and is started from the admin app **running on your own computer**, because the lab reads and writes the repository's `ml/` folder (`ml/datasets.json`, `ml/data/`). There is no one-click retrain button any more.

1. **Data and Review**: add photos (upload, or check for new photos from app users) and approve them. Photos made here (the SnapPick photos) reach Kaggle as a zip in the private `training-data` bucket through a 24 hour signed link, so no Supabase keys enter the notebook.
2. **Recipe**: the preprocessing pipeline (steps and repeats) applied before training.
3. **Train**: pick the model and start. Only six detectors can be chosen: **YOLOv8n, YOLOv8s, YOLO11n, YOLO11s, YOLO26n and YOLO26s** (YOLO26 is exported with the default raw head so the app decodes it like the others; first YOLO26 run unverified). **Compare models** trains several of them one after another with the *same datasets, same test photos and same settings*, so their scores are comparable (Kaggle runs one notebook at a time; the next starts automatically while the Train page, or the run watcher, is open). A confirmation dialog shows what will run. Kaggle has no cancel API: cancel a run in Kaggle's Version History.
4. **Compare**: each finished run's results (`ml/baseline/experiments/<run>.json`) are shown by overall, per dataset and per class mAP50. Runs are ranked only when tested on the same photos (same `test_set_fingerprint`). The model now in the app is shown as a reference line.
5. **Send to Release as a candidate**: the admin app (with the signed-in admin's session, not a notebook) uploads the run's TFLite file to the `models` bucket and registers the next version (`v1`, `v2`, …) as a candidate at **0% rollout** with its scores. The model's tensors are checked against the app contract first and an identical file cannot be registered twice.

Since 2026-11-24 the notebook passes `seed=42` to `model.train`; runs before that date used the Ultralytics default seed 0, so their results are not seed-42 results.

The notebook is the single `ml/baseline/baseline_training.ipynb`; the lab replaces its config cell for each run, so every run of a comparison uses identical code. Training uses the settings in the config (image size, epochs, early stopping; the best epoch is kept). TFLite float32 export matches `model_manifest.json`.

**Larger models are slower on phones**: YOLO11s and YOLOv8s files are about 36 MB versus about 10 MB for the nano models. Time a scan on a phone before making one live.

### The bundled model (v0)

**The bundled `v0` is the admin Detector section's run `yolo11s-100ep-mixed-scenes-1`** since 2026-11-23 (migration `20261123000100`, `model_manifest.json`): YOLO11s, 36 MB, **6 labels**, recipe mixed-scenes (Malaysian Trash shown 2 times, the Household Waste piles and the SnapPick photos 3 times per epoch), stopped at epoch 84 of 100, 77.6% mAP50 (60.3% mAP50-95) on 1,676 mixed test photos it never trained on (Garbage Classification sample 76.8%, Malaysian Trash 75.8%, Real-World Waste 79.9%, Household Waste piles 77.4%, MRS 79.5%, Bower 80.2%, SnapPick Photos 88.5%), `[1, 3, 384, 384]` input and `[1, 10, 3024]` output. Per label: plastic 73.4, glass 88.8, metal 86.9, paper 83.1, food waste 71.5, general waste 61.9. It replaced run `yolo11s-100ep-mixed-weighted-2` (76.9% on 1,640 photos that did not include the SnapPick photos), which in turn replaced `yolo11s-100ep-mixed-weighted-1` and, before the six labels, the 7-label run `yolo11s-100ep-2` (83.8% on a different, easier test set, so those numbers are not comparable). The gap to the previous model is 0.7 points on a slightly different test set and the five runs of the 2026-11-23 comparison scored between 75.0% and 77.6% with one seed each, so this is a deliberate swap, not proof that the new file is better. The planned four-model comparison with several seeds on a frozen dataset may replace `v0` again. Both generalise poorly to new phone photos (an earlier model scored 41.7% on Bower photos it had never seen), so treat 77.6% as an upper bound for real use. This run trained on 158 SnapPick photos, so those photos are not an honest test of it. The previous file is in Git history (it was the bundled file until this change) and its details are in the `replaced_model` note of the `v0` record. The confident/uncertain thresholds are 0.8 and, since 2026-11-19, **0.25** (it was 0.4): at 0.25 the model finds more items (recall about 70% instead of 67%) at lower precision (68% instead of 75%), so more boxes appear marked low confidence and need a tap to confirm. To keep that from filling the list with one huge unsure box around a whole pile, an unsure box covering more than 30% of the photo is dropped (`OVERSIZED_BOX_AREA` in `postprocess.ts`); a confident one is kept, and the person can add an item by hand. Checked on 2026-11-19 on five gallery photos: it removed the huge boxes (paper 29%, plastic 67%) and left every other box unchanged. Phones on an older app build keep the previous bundled file (7 labels) until they update, and since the migration was applied to the live project on 2026-11-19 such builds are rejected when they send a pickup request with `cardboard`, `trash` or `biological`, so everyone testing needs the new app build.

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

- There is no automatic quality gate. The accuracy shown is each run's score on its own test photos; runs are only comparable when they show the same test set. The bundled `v0` was scored on its own mixed test set, so compare it with a new model only as a rough guide and check real photos on a phone before going live.
- The Detector section needs the repository on the computer running the admin app (it uses `ml/` and Kaggle credentials in `apps/admin/.env.local`). On a hosted admin the Overview, Models and Review pages still work from the database; the lab pages need the local copy.
- Not yet run end to end against the live services: a Kaggle comparison group, the signed-link upload of local datasets, community sync and candidate registration against the real database.
- A newly trained model is not necessarily better. Check the difference from the live model and the number of community images.
