# Glossary

**Covers:** the terms used across the SnapPick docs, in alphabetical order.
**Does not cover:** how the things work. Each entry links to the doc that does.

| Term | Meaning |
|---|---|
| **Approved photo** | A SnapPick photo an admin checked in Review. Only approved photos are used for training. |
| **Audit log** | The `audit_log` table. Admin actions such as dispute decisions and model changes are written here. |
| **Bundled model** | The detector file inside the app (`waste_detector_v0.tflite`), currently YOLO26 Small. It is the fallback if anything else fails. Its version name is `v0`. See [EXPORT_AND_DEPLOYMENT.md](../ml/EXPORT_AND_DEPLOYMENT.md). |
| **Candidate** | A model version registered with 0% rollout. It does not reach phones until an admin presses **Use**. |
| **Collector** | A resident who claims and collects a pickup. Collectors are the only people who get ratings. |
| **Config cell** | The notebook cell marked `# LAB-CONFIG`. The admin app rewrites it for each run so every run uses identical code. |
| **Confident / uncertain** | A detection scoring 0.8 or more is confident. One from 0.25 up to 0.8 is shown as "Low confidence" and needs a tap to confirm. Below 0.25 it is dropped. The numbers come from the manifest. |
| **Edge function** | Server code that runs on Supabase (Deno). See [BACKEND_AND_SECURITY.md](../architecture/BACKEND_AND_SECURITY.md). |
| **Fingerprint (test set)** | A short hash of the list of test photos. Two runs are comparable only if their fingerprints match. The model study used `135106ab241a52ad`. |
| **Grid snapping** | Rounding a coordinate to a 0.01° grid (about 1 km) so public views never show the exact spot. |
| **Label** | One of the six material classes the detector can output. |
| **Manifest** | `apps/mobile/assets/models/model_manifest.json`. It holds the labels, input size, output format and thresholds. The app reads these from the manifest and checks them against the model's tensor shapes. |
| **mAP50** | Mean average precision at an overlap (IoU) of 0.5. The main accuracy score in this project. Higher is better. |
| **mAP50-95** | The same score averaged over overlap thresholds from 0.5 to 0.95. Stricter, so it is lower. |
| **NMS** | Non-maximum suppression. Removes overlapping boxes for the same item. The app uses an IoU of 0.5 and keeps at most 30 boxes. |
| **Pickup request** | A resident's request for a collector to collect scanned waste. Its states are in [DATA_FLOWS.md](../architecture/DATA_FLOWS.md). |
| **Proof photo** | A photo the collector uploads to show a collection. It must be taken within 12 hours, is shrunk to 800 px and has its EXIF data removed. |
| **Recipe** | The random changes (mirror, rotate, recolour, zoom and so on) applied to training photos. The study used the `standard` recipe; a retrain can use another one. See [TRAINING_RECIPE.md](../ml/TRAINING_RECIPE.md). |
| **Relabel** | A saved decision that changes a public dataset's labels, for example "this box is food waste, not general waste". Stored in `ml/relabels/` and applied when a run starts. See [DATA_CLEANING_AND_REVIEW.md](../ml/DATA_CLEANING_AND_REVIEW.md). |
| **RLS** | Row level security. Postgres rules that decide which rows each user can read or write. |
| **Rollout percent** | The share of users (0 to 100) who are offered a model version. Each user has a fixed bucket from 0 to 99 derived from their id. |
| **RPC** | A database function the app calls through Supabase. Most writes go through RPCs. |
| **SnapPick photos** | The training pool made of the admin's own photos and photos shared by consenting users. |
| **SnapBot** | The recycling chat assistant in the app. It runs through the `snapbot-chat` edge function. |
| **Test set** | Photos kept out of training and used only to score a model. |
| **TFLite** | TensorFlow Lite. The model file format the phone runs. |
| **Training opt-in** | The profile setting `training_opt_in` (AI Model Training). With Photo Backup it allows a scan photo to be considered for training. |
| **YOLO** | "You only look once". A family of fast object detectors. SnapPick uses Ultralytics YOLO11 and YOLO26. |
