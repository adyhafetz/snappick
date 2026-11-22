# Building a new built-in model

Goal: a new **6-label** model (plastic, glass, metal, paper, food waste, general waste; plan in [SIX_CLASS_PLAN.md](./SIX_CLASS_PLAN.md)) to bundle in the app (done once, see "Replacing the built-in model"), good on single items and on mixed scenes. Judge it on the mixed-scene photos (Malaysian Trash and the piles), not only on the clean ones. Everything happens in the **Dataset Lab**, a small website that runs only on your computer. Training runs on a free Kaggle GPU.

## Start the lab

The lab is part of the admin app (Detector section). Run it from the computer that holds the repository:

```bash
cd apps/admin
```

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3001 and sign in as an admin. The Detector section has six numbered steps: **Data, Review, Recipe, Train, Compare, Release**. (In the text below the older names map as: Datasets = Data, Label = Review > Labels, Preprocess = Recipe, Results = Compare.) Train offers only four models, YOLOv8n, YOLOv8s, YOLO11n and YOLO11s, and **Compare models** trains several of them with identical datasets, test photos and settings. Compare ends with **Send to Release**, which registers the model as a candidate. Besides the public datasets, Data can include **My photos** (your own, labelled in the admin) and **community photos** (synced from the app).

## 1. Datasets

Two numbers at the top:

- **To label**: photos that need your decision before they can be used.
- **Ready to train**: photos from all datasets together that training will use, with the number of items per class.

Below are your datasets:

| Dataset | What it is | What you do |
|---|---|---|
| **Garbage Classification (balanced sample)** | Clean photos, one item each, about 2,300 chosen from the original 8,160 | Nothing. It is a private Kaggle dataset (`snappick-garbage-subset`) built by `tools/curate.mjs`. |
| **Malaysian Trash** (Hugging Face) | Busy scenes from Malaysia, about 1,200 usable | Press **Download its labels** (a few MB). Photos are downloaded one by one as you label them. |
| **Real-World Waste (5 classes)** | About 1,600 real campus photos, one item each, with metal and paper | Nothing: private Kaggle dataset `snappick-real-world-waste`. |
| **Household Waste (piles)** | About 220 dense piles with every item boxed | Nothing: private Kaggle dataset `snappick-household-waste`. |
| **MRS Waste (phone photos)** | About 1,500 photos with varied lighting and backgrounds, centre-cropped | Nothing: private Kaggle dataset `snappick-mrs-waste`. |

The four Kaggle datasets are made from raw downloads (Roboflow zips, the ModelScope MRS dataset, the original Garbage Classification) by `node tools/curate.mjs` (run in `apps/dataset-lab`): one copy of each photo (Roboflow exports repeat a photo with augmented copies, which would leak between training and test photos), photos with unmappable classes left out, and a capped, balanced sample so training stays short. Each source keeps its own class ids; the mapping to the 6 labels is `classIds` in `ml/datasets.json`. To rebuild: put the raw downloads in `ml/data/_incoming`, run the tool, then upload each folder with `kaggle datasets create` (or `version`).

## 2. Label

With the 6 labels there is nothing you must label before training: paper and cardboard are one label and Malaysian Trash's mixed-material items count as general waste. The Label tab is now for **fixing mistakes**: after a run the notebook lists photos where the model disagrees with the label ("wrong class?", "missing box?", "box not found"). Most flags are the model being wrong, so look before you change anything.

Each item shows the photo with the item in orange and a close-up. Pick the class and save.

| Key | Does |
|---|---|
| 1–6 | plastic, glass, metal, paper, food waste, general waste |
| 7 | Nothing here (the box is wrong) |
| Enter | Save and go to the next item |
| S | Skip photo: leave the whole photo out of training (use it when unsure) |
| ← / → | Previous / next |
| U | Undo |

Rule of thumb: paper and cardboard together are **paper**; food scraps and peels are **food waste**; anything that cannot be recycled (wrappers, polystyrene, tissues, shoes, ceramics) is **general waste**. The darkened area is the part the app never looks at. Everything saves at once into `ml/relabels/` (commit those files to Git now and then).

You do not have to finish before training: unfinished photos are simply not used yet.

## 3. Preprocess

The **Preprocessing** page is a pipeline builder, like Roboflow's, with a live preview on a real photo.

- **Preprocessing** (every photo, and on the phone): auto-orient, centre square for centre-crop datasets, resize to 384 px. These are shown but locked, because the phone has to do exactly the same before it scans. Grayscale, contrast and similar steps are deliberately not offered: they would need an app change, slow every scan, and give the model different pictures in training and in the app.
- **Augmentation** (training photos only): switches and sliders for flip left-right, flip upside-down, colour (hue, saturation, brightness), rotate, shear, tilt (perspective), zoom, shift, mosaic and mix-up. Each is one Ultralytics training argument (`fliplr`, `flipud`, `hsv_h/s/v`, `degrees`, `shear`, `perspective`, `scale`, `translate`, `mosaic`, `close_mosaic`, `mixup`), limited to the documented ranges; a switch that is off sets the value to 0. Ultralytics applies them on the fly with a random strength every epoch, so no two epochs see the same picture (unlike Roboflow, nothing is baked into extra files). `bgr` (red/blue swap, it would make colours wrong) and `cutmix` (not confirmed for the pinned Ultralytics version) are left out.
- **Repeat photos**: show a dataset's training photos 2 to 5 times per epoch so it counts for more (the notebook adds copies of its training photos only).
- **Save**: give the pipeline a name and press Save. It is stored as `ml/pipelines/<id>.json` (commit it so runs can be reproduced); the two built-in pipelines cannot be changed or deleted, so change the settings and save under a new name. Pick it on the Train page.
- **Preview**: choose a dataset and a photo. The page shows (A) the preparation (original, labels after your decisions, the centre square with boxes clipped like the notebook's `box_in_frame`, resize to 384 px), (B) one example of each switched-on augmentation at the strength you set, with the boxes moved along, and (C) what the phone does before the model sees a photo (centre square, resize, red/green/blue channels as a float32 `[1, 3, 384, 384]` tensor). **Download the whole figure (PNG)** saves it all with titles and captions for a report.

The preview is an illustration: Ultralytics picks a random strength up to your setting every time, its mosaic uses a random centre (the figure uses a plain 2 x 2 layout), and its exact pixel resampling may differ slightly. Rotated, sheared and tilted boxes are recomputed by the lab with the same geometry (an item that is tilted gets a looser upright box), and a box that mostly leaves the picture is dropped.

Before any slow step the notebook checks that every augmentation setting is a training argument of the installed Ultralytics, so a bad setting stops the run in seconds with a clear message instead of after the Kaggle queue.

## 4. Train

1. **Pick where to train**: Kaggle (the lab starts it and fetches the results by itself) or Colab (you start it in your browser; see below).
2. **Pick a model.** They are listed from smallest to biggest. YOLO11 Small is selected by default (scanning with it felt as fast as v0 on your phone); bigger models can be more accurate but make the app bigger and slower, so test them on your phone.
3. **Pick a length**: Quick, Standard (default) or Long. Longer runs take more time and can score higher; every run stops early once it stops improving.
4. **Pick a picture size**: 384 px (the size the app uses) or 512 px. A 512 px run is named with the size (for example `yolo11s-100ep-512-1`). It was tried once (2026-11-17) and scored 83.5% against 83.8% for the 384 px run, within the noise, while scanning needs about 1.8 times the work, so the lab defaults to 384 px. A 512 px model also cannot go in the app without changing the manifest input size and output shape (`[1, 11, 5376]`).
5. **Pick a pipeline** (preprocessing and augmentation, built in step 3). *Standard* is Ultralytics' default augmentation. *Real-world angles* is for photos taken from odd angles and mixed piles: it also rotates up to 15 degrees, tilts (perspective 0.0005), shears 3 degrees and zooms a bit more (scale 0.6), and shows every Malaysian Trash training photo 3 times per epoch. Your own saved pipelines are listed too. Test photos are never changed, so the score stays comparable with other runs. A run with a pipeline other than Standard has the pipeline id in its name (for example `yolo11s-100ep-real-scenes-1`), and its results file records `recipe` (the pipeline id), `augment` (every value) and `repeat`. Whether a pipeline helps is measured, not assumed: compare its score on Malaysian Trash and the piles with run 2.
6. **Tick the datasets** and press **Start training** (Kaggle) or **Get Colab notebook** (Colab).

### On Kaggle

Training runs on a free Kaggle GPU (Kaggle picks "GPU T4 x2"; asking for a P100 was ignored, so the lab does not offer it), so you can close the lab or the laptop. "Queued" means Kaggle is waiting for a free GPU; you can check it in Kaggle's Active Events panel (the clock icon at the bottom left on kaggle.com). Stopping and restarting puts the run at the back of the queue. The queue is on Kaggle's side (nothing in the lab repeats or re-pushes a run, and the account's GPU quota is shown on kaggle.com); other users have reported GPU runs queued for hours with no fix but waiting. If a run is still queued after about an hour, stop it there and use Colab; the lab then shows it as Cancelled. When it finishes, the lab downloads the results into `ml/baseline/experiments/` and the model files into `ml/data/models/<run name>/`. One run at a time.

Kaggle access comes from `apps/admin/.env.local` (see `apps/admin/.env.example`). It stays on this computer.

### On Colab

Google offers no way for the lab to start a free Colab run, so this one is half by hand. The lab downloads `<run name>.ipynb` (the same notebook, with your choices and decisions filled in) and shows the steps on the Train page:

1. Open https://colab.research.google.com/ → File → Upload notebook → pick `<run name>.ipynb`.
2. First time only: Secrets (the key icon on the left) → add `KAGGLE_USERNAME` and `KAGGLE_KEY` (the same values as in `.env.local`) and allow notebook access. The notebook needs them to download Garbage Classification from Kaggle; they stay in your Google account, not in the notebook.
3. Check Runtime → Change runtime type is **T4 GPU**, then Runtime → **Run all**. Keep the tab open: free Colab stops when the tab closes or sits idle too long, and limits how long a session can run.
4. At the end, `<run name>_results.zip` downloads. On the Train page press **Add results** and pick it. The lab puts the files in the same places as for a Kaggle run.

A Colab run can run alongside a Kaggle run. **Cancel** on its card only stops the lab waiting; stop Colab itself in Colab.

## 5. Results

Each run's accuracy on its test photos (photos it never trained on), per dataset, best first. Click a run for each class. Things to know:

- The **Garbage Classification** column is the 90% target. v0's 84.4% was measured on a different random set of those photos, so treat it as a rough guide.
- "Still improving when it ended" (under a run) means a Long run may score higher.
- After each run, the Label page also lists items the trained model strongly disagrees with. Most are real label mistakes; fixing them and training again usually helps. This includes Garbage Classification photos, so you need its photos on your computer for that list: download the zip from https://www.kaggle.com/datasets/sumn2u/garbage-classification-v2-bbox-384 and extract it into `ml/data/garbage-classification/` (the dataset's own folders directly inside it).

## Adding another dataset

Add an entry to `ml/datasets.json`; the lab and the notebook pick it up. For a Kaggle dataset with YOLO labels whose class ids are, say, 0 = glass and 1 = bottle cap (to ignore):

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
- `source`: `kaggle` (attached to the run) or `huggingface` (pinned `revision`; list `annotationFiles` so the lab can download them).
- `sidewaysPhotos` (COCO only, optional): `turn-clockwise` or `turn-anticlockwise`. Some datasets store a photo sideways compared with the photo its boxes were drawn on (width and height swapped). With this set, such photos are turned that way in training and on the Label page; without it they are left out ("photo size differs from its labels" in the results). Look at a few such photos with their boxes before choosing the direction. For Malaysian Trash it is `turn-clockwise`: all 62 such photos were checked by eye.
- `prepare`: `centre-crop` when photos are not square and the item may be anywhere (the app only looks at the centre square); `as-is` for photos already framed like the app's.
- `test`: `random` share with a `seed`, or the dataset's own test `folders`.
- `listed`: the dataset's photo and item counts, shown on the Datasets page (YOLO datasets are not downloaded by the lab).

The lab checks the file and shows a clear message when something is wrong. Check the dataset's licence before using it.

## Replacing the built-in model

Done on 2026-11-19 with run `yolo11s-100ep-mixed-weighted-1` (earlier: 2026-11-16 with `yolo11s-100ep-2`). Replacing `v0` is one deliberate change: copy the run's `.tflite` over `apps/mobile/assets/models/waste_detector_v0.tflite` (same file name, so no code changes), update `model_manifest.json` (sha256, labels, output shape, framework version, dataset, metrics), add a migration for the `v0` row (`20261119000100_six_label_taxonomy.sql`: sha256, size, accuracy, the replaced model noted, and for this change the stored labels), update `AGENTS.md`, `PRODUCT.md` and the docs, then rebuild the app natively (`npx expo run:android`). The version name `v0` stays because every fallback, rollback and delete rule points at it. Apply the migration with the usual database push, after confirming. Before releasing, scan real messy household photos on a phone with the new build and check scan speed and the confident/uncertain thresholds, which were tuned for an earlier model.
