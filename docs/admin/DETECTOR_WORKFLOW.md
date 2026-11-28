# Detector workflow (retraining)

**Covers:** the six steps of the admin Detector section, recipes, what a retrain does, how results are compared, and how a model reaches phones.
**Does not cover:** how the four-model study chose YOLO26 Small ([MODEL_SELECTION_STUDY](../ml/MODEL_SELECTION_STUDY.md)), the Kaggle and Colab setup ([RUNNING_TRAINING](../ml/RUNNING_TRAINING.md)), or the other admin pages ([ADMIN_OVERVIEW](./ADMIN_OVERVIEW.md), [OPERATIONS](./OPERATIONS.md)).
**Source of truth:** `apps/admin/src/lib/lab/final-setup.ts` (the locked setup), `steps.ts` (the six steps), `pipeline.ts` (recipes), `apps/admin/src/app/api/lab/train/route.ts` (what Start does).

## The idea

The model choice is final: **YOLO26 Small**. The next training is **the setup of the study, plus the approved SnapPick photos** (our own photos and photos shared by app users who agreed). The model, the public datasets and the training settings are fixed in `final-setup.ts`. The one thing you can choose is the **recipe** (how training photos are randomly changed); the default is the study's `standard` recipe.

```mermaid
flowchart LR
  A["1 Photos, add own photos,, sync app-user photos"] --> B["2 Review, label, approve, reject"]
  B --> R["3 Recipe, choose or make one"]
  R --> C["4 Train, one Retrain button"]
  C --> D["5 Compare, check the result"]
  D --> E["6 Release, set it live"]
  E -->|"more photos later"| A
```

The numbers at the top of each page show where you are. Training reads and writes the admin's `ml/` folder: the repository on the developer's computer, or Docker volumes on the server ([deploy/README.md](../../deploy/README.md)). Work in one of the two, not both.

## 1. Photos (`/data`)

- **Add my photos:** they come from your Google Drive folder `snappick/images`. Put photos there with the Drive app, or press **Upload** on this page, then press **Add**. Each photo is added once, turned upright, shrunk to 1024 px and stripped of location data ([ADMIN_OVERVIEW](./ADMIN_OVERVIEW.md#google-drive-your-own-photos)).
- **App-user photos** stay in Supabase: the same Add button also brings in scans from people who turned on both Photo Backup and AI Model Training. Photos whose owner stopped sharing are removed on the next check.
- **Counts** show new photos in Drive, shared scans not yet added, and photos already added.
- **Locked training setup** is a read-only box listing the six public datasets and the fixed settings.

Everything added lands in the **New photos** inbox in Review. Nothing reaches training before it is approved there. See [PRIVACY](../architecture/PRIVACY.md) for what users agreed to.

## 2. Review (`/review`)

Each photo shows its boxes. You can draw, move, resize and delete boxes, and set the material with keys 1 to 6 (plastic, glass, metal, paper, food waste, general waste).

- **Approve and next**, **Reject** or **Remove**. Approving a photo the user edited confirms the label as it now stands; rejecting discards the user's edit.
- Changing the boxes of an approved photo shows **Save changes**; the photo then returns to Waiting to be approved again.
- **Put back** restores a removed item on screen at once, keeping any unsaved edits.
- If downloading a finished run's results fails, it is retried (30 attempts, about one a minute) before the run counts as failed.
- **Ask AI** fills photos that have no label. It works only on photos we added; photos from app users are never sent to an AI service. AI never approves.
- **Approve all** approves the labelled photos after a confirmation. Photos from the app that carry a user's label changes are left out, to be checked one by one.
- All shots of one item go to training or to testing together, so the test score stays honest.

Public-dataset labels have no screen. The label decisions saved in `ml/relabels/` are applied to every run.

## 3. Recipe (`/recipe`)

A recipe says how training photos are randomly changed every time they are shown (mirrored, rotated, recoloured, zoomed, joined four-in-one and so on) and how many times each dataset's photos are shown per round. Switch a change on to see it on a real photo. The built-in recipes (Standard, Real-world angles, Mixed scenes, Single items, Small items, Different lighting, Light, Strong) cannot be changed. Change the switches, name it and save to make your own (saved in `ml/pipelines`). Test photos are never changed. Turning upright, centre crop and resize to 384 px are fixed, because the phone does the same.

## 4. Train (`/train`)

The page shows the locked setup, a **Recipe** list (default Standard), how many approved SnapPick photos will be added, and one **Retrain the detector** button.

| Setting | Value |
|---|---|
| Model | YOLO26 Small |
| Epochs, patience | 100, 20 |
| Picture size, batch | 384, 16 |
| Seed | 42 |
| Recipe | your choice, default standard |
| Data | the six public datasets plus the approved SnapPick photos |

- Start asks for a confirmation, then names the run `yolo26s-retrain-N` (with the recipe added to the name if it is not standard, for example `yolo26s-retrain-2-light`) and sends it to Kaggle.
- A run with another recipe differs from the study in two ways (recipe and added photos), so you cannot tell which one changed the score. Change one thing at a time if you want to know.
- Start is refused with a clear message if no SnapPick photo is approved, or if another run is active.
- Training runs on a Kaggle GPU, so you can close the page. Keep the admin app running so finished results are downloaded. "Queued" means Kaggle is waiting for a free GPU. Kaggle has no cancel API: stop a running version in Kaggle (Version History, Cancel).
- About 20% of the SnapPick photos are held out as test photos.

## 5. Compare (`/results`)

Four graphs sit above the table: overall accuracy, accuracy against phone speed, accuracy by material, and accuracy by dataset (the last two show up to four runs, chosen with the buttons). Graphs draw only runs tested on comparable photos.

**Compare** shows each run's score on test photos it never trained on: overall, per dataset, per material, plus size, phone speed and training time.

Because every retrain holds out some SnapPick photos, its full test set differs from the study's. Compare therefore marks each run:

| Mark | Meaning | What you can compare |
|---|---|---|
| (none) | Same test photos as the common set | Everything |
| "also tested on SnapPick photos" | The six public test sets are identical (public fingerprint `135106ab241a52ad`), but SnapPick photos were added | The public columns only; the overall column is not comparable |
| "other test photos" | Different public test photos | Nothing directly |

The phone speed column is entered by hand into the run's result file (`phone` field) after a benchmark; see [EXPORT_AND_DEPLOYMENT](../ml/EXPORT_AND_DEPLOYMENT.md).

**Send to Release as a candidate** (open a run in the table) uploads the model with its scores as the next version at 0% rollout. It does not go live.

## 6. Release (`/models`)

On this page the admin tests it and presses **Use** (or deletes it). Any earlier version can be made live again with Use, which is the rollback. **Reset to base model** makes the bundled model live again. Every action is written to `audit_log`.

## How a model reaches phones

```mermaid
sequenceDiagram
  participant Admin
  participant DB as Supabase
  participant Phone
  Admin->>DB: Send to Release (candidate, 0%)
  Admin->>DB: Use (live)
  Phone->>DB: Home checks for a newer model (every 6 h)
  Phone->>Phone: user accepts, model downloads, SHA-256 checked
  Phone->>Phone: next scan uses it, bundled model is the fallback
```

Details: [SCANNER_AND_DETECTOR](../mobile/SCANNER_AND_DETECTOR.md).

## Honest limits

- A retrain is not automatically better. Compare the public columns with the study's YOLO26 Small row and scan real photos on a phone before pressing Use.
- Not yet exercised end to end: a real retrain, the confirm dialog on a live run, and a Compare row for a retrain.
- The Colab route used for the YOLO11 study runs is manual and not part of this flow.
