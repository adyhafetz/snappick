# Detector guide: datasets, training and comparing

Goal: a **6-label** model (plastic, glass, metal, paper, food waste, general waste; labels and datasets in [DATASETS.md](./DATASETS.md)) that is good on single items and on mixed scenes. Judge a model on the mixed-scene photos (Malaysian streets and tables, the piles), not only on clean single items. The whole flow lives in the **Detector** section of the admin app; [MODEL_LIFECYCLE.md](./MODEL_LIFECYCLE.md) shows how it fits with the phone.

## Start the admin app

Run it on the computer that holds the repository (the lab reads and writes `ml/`), after the one-time [Kaggle setup](./KAGGLE_SETUP.md):

```bash
cd apps/admin
```

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3001 and sign in as an admin. The numbers at the top of each Detector page show where you are: **Data, Review, Recipe, Train, Compare, Release**. Compare usually sends you back to Data or Recipe to improve something, then to Train again.

## Data

Tick which datasets take part and see how many photos and items of each material they bring.

| Dataset | Type | What you do |
|---|---|---|
| **Garbage Classification (Single)** | One item per photo, about 2,300 picked from 8,160 | Nothing (private Kaggle dataset `snappick-garbage-subset`). |
| **Malaysian Trash (Mixed)** | Busy Malaysian scenes, about 1,200 usable | Press **Download**; the labels download first and photos one by one as they are opened. |
| **Real-World Waste (Single)** | About 1,600 campus photos; the main source of metal and paper | Nothing (`snappick-real-world-waste`). |
| **Household Waste (Mixed)** | About 220 dense piles with every item boxed | Nothing (`snappick-household-waste`). |
| **MRS Waste (Single)** | About 1,500 phone photos in different light, centre-cropped | Nothing (`snappick-mrs-waste`). |
| **Bower Waste (Single)** | About 1,400 close-up photos of packaging | Nothing (`snappick-bower-waste`). |
| **SnapPick Photos** | Our own photos plus photos shared by app users, in one pool | Add them (below), then approve them in Review. |

**Folders on this computer.** Public datasets live in `ml/data/public/`, one folder each (for example `ml/data/public/malaysian-trash`). Our own photos live in `ml/data/my-photos`: put new photos in its `add-here` folder and press **Add my photos** on the Data page. They are imported into the inbox and moved to `added`.

The Kaggle datasets are made from raw downloads by `node scripts/curate-datasets.mjs`: one copy of each photo (Roboflow exports repeat photos with augmented copies, which would leak between training and test), photos with unmappable classes left out, and a capped, balanced sample so training stays short. To rebuild, put the raw downloads in `ml/data/_incoming`, run the script, then upload the output folders as private Kaggle datasets.

### Two ways to add photos

Both end in the **New photos** inbox in Review. Nothing reaches training before it is approved there.

- **Add** (Data page, one bar for both sources): imports the photos in `ml/data/my-photos/add-here` (for example copied from the phone with `adb pull /sdcard/DCIM/Camera`). Photos are turned upright, shrunk to 1024 px and stripped of location data. Shots of the same item are suggested from colour and time; fix them in Review. All shots of one item go to training or to testing together, so the test score stays honest.
- **App users** (same Add button): scans from people who turned on both Photo Backup and AI Model Training. Photos with label edits that no admin has checked also arrive, and are decided in Review like every other photo. Each photo is cut to the centre square like the phone sees it and arrives with the boxes the app found. Photos already in the pool are not touched, and photos whose owner stopped sharing are removed on the next check.

One bar (also on Overview, where it opens the Data page) counts the photos in the folder, the shared scans not yet added and the photos already added, **Open folder** opens the drop folder, and **Add** brings both into the inbox. In Review every photo looks the same whatever its source. Photos made here reach Kaggle as a zip in the private `training-data` bucket behind a 24 hour link (only approved photos are packed), so no Supabase keys go to Kaggle.

## Review

- **The inbox** (every new photo, whatever its source): Each photo shows its boxes with their materials; drag on the photo to draw as many boxes as you like (also inside another box), click a box to select it, drag its tag to move it, drag a corner to resize it, Delete removes it, keys 1 to 6 set its material. Fix them if needed, then **Approve and next** (or Enter), **Reject**, or **Remove**. A photo moves through To label, Labelled, Approved or Rejected; changing an approved photo sends it back for approval. You can label by hand, or press **Ask AI** (one photo) or **Ask AI to label** (all your own photos that have no answer yet). AI fills only photos that have no label, shows its suggestion beside anything already labelled, and never approves. **Approve all labelled** approves everything labelled in one go after a confirmation that lists who labelled them (you, AI, Claude, the app).
  - AI works through the admin-only `ai-label` edge function (the OpenAI key stays in Supabase). Only photos we added are ever sent; photos from app users never are.
- **Dataset labels** (small link on the page): with six labels there is nothing you must label before training. This tab is for fixing mistakes: after a run, the notebook lists photos where the model disagrees with the label ("wrong class?", "missing box?", "box not found"). Most flags are the model being wrong, so look before you change anything. Pick the material and save.

| Key | Does |
|---|---|
| 1–6 | plastic, glass, metal, paper, food waste, general waste |
| 7 | Nothing here (the box is wrong) |
| Enter | Save and go to the next item |
| S | Skip photo: leave the whole photo out of training (use it when unsure) |
| ← / → | Previous / next |
| U | Undo |

Rules of thumb: paper and cardboard together are **paper**; food scraps and peels are **food waste**; anything that cannot be recycled (wrappers, polystyrene, tissues, shoes, ceramics) is **general waste**. Decisions save into `ml/relabels/` (commit those files now and then). Unfinished photos are simply not used yet.

## Recipe

A recipe says how training photos are randomly changed every time they are shown (mirrored, rotated, recoloured, zoomed, joined four-in-one…). Switch a change on to see an example on a real photo. Built-in recipes (Standard, Real-world angles, Mixed scenes, Single items, Small items, Different lighting, Light, Strong) cannot be changed; change the switches, name it and save to make your own (saved in `ml/pipelines`). Test photos are never changed, and every photo is also turned upright, cut to its centre square where needed and resized to 384 px like the phone does. That part is fixed.

## Train

1. Pick the model: **YOLOv8 Nano, YOLOv8 Small, YOLO11 Nano or YOLO11 Small**. Pick **two or more to compare them**: they train one after another on exactly the same photos, test photos, recipe and settings, so their scores can be compared fairly (the notebook is built for each model up front, so editing labels meanwhile changes nothing).
2. Pick how long (50, 100 or 150 rounds; training stops early when the score stops improving) and the picture size (384 px is what the app uses today).
3. Pick the recipe and tick the datasets. **Count** is how many times a dataset's photos are used in every round: a higher count makes a dataset matter more.
4. Press **Review and start**, check the summary and **Start**.

Training runs on a free Kaggle GPU (Kaggle picks "GPU T4 x2"), so you can close the page; keep the admin app running so finished runs are downloaded and the next model of a comparison starts. "Queued" means Kaggle is waiting for a free GPU. The Kaggle API has no cancel: stop a running version in Kaggle (Version History, menu, Cancel). A model that is still waiting its turn can be removed from the line here.

## Compare

Each run's accuracy on test photos it never trained on, overall and per dataset, per material when you open a run. Things to know:

- Runs are ranked only when they were tested on the same photos. A run from a different set is marked "other test photos".
- "Still improving when it ended" means a longer run may score higher.
- The model now in the app is shown for reference only: its score is the one recorded when it was bundled, which may come from a different set of test photos than the runs.
- After each run the notebook also lists items the trained model strongly disagrees with (Review > Dataset labels). Most are real label mistakes; fixing them and training again usually helps.
- **Send to Release as a candidate** uploads the model with its scores as the next version at 0% rollout. It does not go live; that is decided on Release.

## Adding another dataset

Add an entry to `ml/datasets.json`; the admin and the notebook pick it up. For a Kaggle dataset with YOLO labels whose class ids are, say, 0 = glass and 1 = bottle cap (to ignore):

```json
{
  "id": "glass-bottles",
  "name": "Glass Bottles",
  "about": "Extra glass photos.",
  "source": { "type": "kaggle", "dataset": "owner/glass-bottle-dataset" },
  "labels": "yolo",
  "classIds": ["glass", null],
  "listed": { "photos": 1200, "boxes": { "glass": 1500 } },
  "prepare": "as-is",
  "test": { "random": 0.2, "seed": 42 },
  "credit": "owner/glass-bottle-dataset on Kaggle (check its licence)"
}
```

- `id`: lowercase letters, digits and dashes; it names the dataset's decision file (`ml/relabels/<id>.json`) and its folder (`ml/data/<id>/`).
- `labels`: `yolo` (one `.txt` per photo; map ids with `classIds`, `null` = ignore) or `coco` (annotation files; map classes with `classMap`, list classes that need your decision under `ask`, and classes whose photos must always be left out under `skipPhotosWith`, like hazards).
- `source`: `kaggle` (attached to the run) or `huggingface` (pinned `revision`; list `annotationFiles` so the admin can download them).
- `sidewaysPhotos` (COCO only, optional): `turn-clockwise` or `turn-anticlockwise`. Some datasets store a photo sideways compared with the photo its boxes were drawn on (width and height swapped). With this set, such photos are turned that way in training and on the Review page; without it they are left out ("photo size differs from its labels" in the results). Look at a few such photos with their boxes before choosing the direction. For Malaysian Trash it is `turn-clockwise`: all 62 such photos were checked by eye.
- `prepare`: `centre-crop` when photos are not square and the item may be anywhere (the app only looks at the centre square); `as-is` for photos already framed like the app's.
- `test`: `random` share with a `seed`, or the dataset's own test `folders`.
- `listed`: the dataset's photo and item counts, shown on the Data page (YOLO datasets are not downloaded by the admin).

The admin app checks the file and shows a clear message when something is wrong. Check the dataset's licence before using it.

## Replacing the built-in model

Done on 2026-11-23 with run `yolo11s-100ep-mixed-scenes-1` (earlier: 2026-11-19 with `yolo11s-100ep-mixed-weighted-1` and, the same day, `yolo11s-100ep-mixed-weighted-2`; 2026-11-16 with `yolo11s-100ep-2`). Replacing `v0` is one deliberate change: copy the run's `.tflite` over `apps/mobile/assets/models/waste_detector_v0.tflite` (same file name, so no code changes), update `model_manifest.json` (sha256, labels, output shape, framework version, dataset, metrics), add a migration for the `v0` row (`20261123000100_bundled_model_mixed_scenes.sql` is the latest and a good template: sha256, size, accuracy, the replaced model noted; `20261119000100_six_label_taxonomy.sql` also changed the stored labels), update `AGENTS.md`, `PRODUCT.md` and the docs, then rebuild the app natively (`npx expo run:android`). The version name `v0` stays because every fallback, rollback and delete rule points at it. Apply the migration with the usual database push, after confirming. The replaced bundled file stays in Git history and in the `replaced_model` note of the `v0` record; the lab folders of runs you no longer need in `ml/data/models/` can be deleted (they are ignored by Git), but keep the folder of the run that became `v0`. Before releasing, scan real messy household photos on a phone with the new build and check scan speed and the confident/uncertain thresholds, which were tuned for an earlier model.
