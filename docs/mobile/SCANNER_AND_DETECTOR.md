# Scanner and detector

**Covers:** how a photo becomes a list of boxed, named items on the phone: loading the model, the stages of a scan (centre crop, resize, tensor, inference, decode, NMS, thresholds), how the review screen uses the result, how a newer model is downloaded and checked, and how the app falls back to the bundled model.
**Does not cover:** how the model is trained or exported ([../ml/TRAINING_RECIPE.md](../ml/TRAINING_RECIPE.md), [../ml/EXPORT_AND_DEPLOYMENT.md](../ml/EXPORT_AND_DEPLOYMENT.md)), why this model was chosen ([../ml/MODEL_SELECTION_STUDY.md](../ml/MODEL_SELECTION_STUDY.md)), how the admin publishes a model ([../admin/DETECTOR_WORKFLOW.md](../admin/DETECTOR_WORKFLOW.md)), or saving scans and photo uploads ([OFFLINE_AND_SYNC.md](./OFFLINE_AND_SYNC.md)).

Source: `apps/mobile/src/lib/detector/` (`scanner.ts`, `preprocess.ts`, `postprocess.ts`, `manifest.ts`, `types.ts`, `manager.ts`, `model-files.ts`, `model-update-policy.ts`, `model-update-prompt.ts`, `model-download-status.ts`, `sha256.ts`, `rules.ts`, `presentation.ts`) and `apps/mobile/assets/models/`.

## The contract: `model_manifest.json`

Everything the app needs to know about a model is in `assets/models/model_manifest.json` and is read through `parseManifest` (`manifest.ts`). The code does not hard-code any of it. The manifest holds:

| Field | Meaning |
|---|---|
| `version`, `file`, `sha256`, `framework`, `role` | Identity of the file. The bundled model has `version: "v0"` and `role: "bundled_fallback"`. |
| `input` | Width and height (384 × 384), layout (`NCHW` or `NHWC`), `float32`, values scaled 0–1, and how the photo is made square (`centre_crop` or `letterbox`). |
| `output` | Format `yolo_raw` (no NMS inside the model), the tensor `shape` (currently `[1, 10, 3024]`), `layout` (`attributes_first` or `candidates_first`), box format `cx,cy,w,h` and whether box values are `normalised` or in `pixels`. |
| `nms` | Class-wise NMS settings: IoU `0.5`, at most `30` boxes. |
| `labels` | In fixed order: `plastic, glass, metal, paper, food_waste, general_waste`. `parseManifest` rejects any other labels or order (`DETECTOR_LABELS` in `rules.ts`). Labels are plain text, never database enums. |
| `thresholds` | `default.confident` = 0.8 and `default.uncertain` = 0.25, with an optional `per_class` override (empty today). |
| `min_app_version`, `dataset_version`, `metrics` | Information about the model; the app does not use these to decide anything. |

`parseManifest` also checks that the number of output attributes equals 4 box values plus one score per label (10 for six labels). Then `validateManifestAgainstTensors` compares the manifest with the **real** tensors of the loaded model (input dtype and shape, output shape, output dtype `float32`). A model whose tensors disagree with the manifest is refused with a clear error, so a wrongly exported file can never produce silently wrong boxes.

**The bundled model is YOLO26 Small.** It is the file `waste_detector_v0.tflite`; the internal version name `v0` is kept because every fallback, rollback and delete rule points at it. The values above are what the manifest says when this page was written; if the manifest changes, the manifest is right and this table is stale. How a file is bundled and verified: [../ml/EXPORT_AND_DEPLOYMENT.md](../ml/EXPORT_AND_DEPLOYMENT.md).

## Loading the model

`react-native-fast-tflite` loads **only a URL or a file path**. Two gotchas follow, both handled in `scanner.ts`:

- The bundled file is **never passed as a `require()`d asset directly**. A release build resolves it to a bare resource name and crashes with `MalformedURLException`. The code copies it to a local file with `expo-asset` (`Asset.fromModule(...).downloadAsync()`) and loads the `localUri`. The literal `require('../../../assets/models/waste_detector_v0.tflite')` stays in the code because Metro needs a static path for a bundled binary; Metro also needs `tflite` in `resolver.assetExts`.
- Models are loaded with an **empty delegates list (`[]`)**, i.e. the CPU. Inputs and outputs are `ArrayBuffer`s.

`loadActiveDetector()` picks the model: the stored active version (`AsyncStorage` key `snappick_active_model_version`), the bundled model if it is `v0`, otherwise the downloaded file. A downloaded model **reuses the bundled manifest** (labels, tensor layout, NMS) and may bring only its own `thresholds` (a registry row with empty thresholds keeps the bundled ones). The tensor check runs for downloaded models too.

## One scan, stage by stage

```mermaid
flowchart TD
  photo["Photo from camera or gallery (any size)"] --> crop["1. Centre crop to a square (the app only looks at the middle)"]
  crop --> resize["2. Resize to the manifest input size (384 x 384), JPEG round trip"]
  resize --> decodejpg["3. Decode JPEG to RGBA pixels (jpeg-js)"]
  decodejpg --> tensor["4. Build float32 tensor, values 0 to 1, layout from manifest"]
  tensor --> infer["5. Inference on the CPU (fast-tflite)"]
  infer --> decode["6. Decode: best label per candidate, box to original photo coordinates"]
  decode --> nms["7. Class-wise NMS (IoU 0.5, max 30 boxes)"]
  nms --> thr["8. Thresholds: under 0.25 hidden, 0.25 to 0.8 uncertain, 0.8 and over confident"]
  thr --> big["9. Drop an uncertain box covering more than 30 percent of the photo"]
  big --> review["Review screen"]
```

`scanPhoto(uri, width, height)` in `scanner.ts` runs the stages and returns the detections plus timings.

1. **Centre crop.** With `resize: "centre_crop"` the photo is cut to the largest centred square. Anything outside that square is never seen by the model; this matches how the model was trained (training photos are cut the same way, see [../ml/TRAINING_RECIPE.md](../ml/TRAINING_RECIPE.md)). The manifest can also say `letterbox` (keep the whole photo, pad with grey 0.5); the code supports both, the current manifest uses `centre_crop`.
2. **Resize** to 384 × 384 with `expo-image-manipulator`, which returns a JPEG at quality 1 (`compress: 1`).
3. **Decode** that JPEG to RGBA bytes with `jpeg-js`.
4. **Tensor** (`createInputTensor` in `preprocess.ts`): RGB values divided by 255 into a `Float32Array`, laid out as `NCHW` or `NHWC` according to the manifest.
5. **Inference**: `model.run([input.buffer])`.
6. **Decode** (`decodeYoloOutput` in `postprocess.ts`): the output is read as `attributes_first` or `candidates_first` from the manifest. Each of the 3,024 candidates has `cx, cy, w, h` and six label scores; the best score and its label win (there is no separate objectness score). Boxes are converted to corner form and mapped **back to the original photo** (`inverseBox`), so they line up with the photo shown on screen even though the model saw a cropped square. Candidates with a non-positive score or an empty box are dropped.
7. **NMS** (`classWiseNms`): per label, keep the highest-scoring box and remove boxes that overlap it by more than IoU 0.5; then keep the best 30 overall. If a manifest says `postprocess_in_model: true`, the app skips its own NMS.
8. **Thresholds** (`classifyConfidence`): a box below `uncertain` is hidden; at or above `confident` it is confident; in between it is **uncertain**. A `per_class` entry overrides the default for that label.
9. **Oversized unsure boxes** (`OVERSIZED_BOX_AREA = 0.3`): with a low floor the model sometimes draws one big unsure box around a whole pile or bin. An **uncertain** box covering more than 30% of the photo is dropped; a **confident** one is kept, and the person can still add an item by hand.

`ScanResult.timings` records `preprocessMs`, `inferenceMs` and `decodeNmsMs` separately. The first two are saved with the scan (`preprocess_ms`, `inference_ms`). When judging speed, measure every stage on its own and do not copy timings from another model: the model-only time (what the benchmark tool reports) is only part of what the person waits for. Phone benchmark method: [../ml/EXPORT_AND_DEPLOYMENT.md](../ml/EXPORT_AND_DEPLOYMENT.md).

## From detections to the review screen

`app/(tabs)/scan.tsx` turns each detection into a review item and applies the recycling rules:

- A **confident** detection starts as confirmed. An **uncertain** one shows "Low confidence · NN% sure" in grey and needs a tap on **Confirm** before the app will say whether it can be collected (`presentation.ts`, `pickupDecision`).
- The person can **change the material**, **remove** (or restore) a box, or **add an item by hand** (it is stored as `source: user_added`, score 1.0, no box).
- **Rules** (`rules.ts`, bundled rule set `rules_general` version 2; the pickup form may replace it with the rule set of the district the pin is in): plastic, glass, metal and paper are recyclable and **eligible** when `clean_dry`; food waste and general waste are never eligible for pickup. Contaminated or broken items are not eligible or restricted. Batteries, bulbs, e-waste, chemicals and sharp objects are **manual safety declarations**, not detector classes.
- The review screen has no control to change an item's condition, so every item stays `clean_dry`; instead, when at least one item is eligible, the person must tick **"Items are clean, dry & hazard-free"** before continuing.
- Pressing **Continue** (or **View Disposal Guide**) saves the scan (`persistCurrentScan`, once per scan). A scan the person abandons before that is not saved. What is saved and uploaded: [OFFLINE_AND_SYNC.md](./OFFLINE_AND_SYNC.md).

## Updating the model

When the admin makes a newer model live (see [../admin/DETECTOR_WORKFLOW.md](../admin/DETECTOR_WORKFLOW.md)), phones are offered it. **The bundled `v0` file is never overwritten by an update**; a downloaded model lives separately in the app's document folder (`models/`).

```mermaid
sequenceDiagram
  participant H as Home screen
  participant P as model-update-prompt.ts
  participant M as manager.ts
  participant DB as Supabase (RPC and Storage)
  participant F as model-files.ts
  participant S as scanner.ts
  H->>P: Home gets focus
  P->>P: Last check under 6 hours ago? Stop
  P->>M: checkForModelUpdate(userId)
  M->>DB: rpc get_eligible_model_for_user
  DB-->>M: eligible models (live first, rollout bucket applied)
  M-->>P: update available?
  P->>H: Alert "Better detector available" (Later is remembered for 24 hours)
  H->>M: activateRemoteModel(model)
  M->>DB: storage models: createSignedUrl (600 seconds)
  M->>F: downloadVerifiedModel(url, version, sha256)
  F->>F: download file, compute SHA-256
  F-->>M: path, or error and the file is deleted if the checksum differs
  M->>M: save active version and config, delete older downloads
  Note over S: next scan: loadActiveDetector loads the new file, checks tensors against the manifest
```

- **When it asks** (`model-update-policy.ts`): at most every 6 hours (`MODEL_CHECK_INTERVAL_MS`); after the person taps **Later** it does not ask about the same version for 24 hours (`MODEL_PROMPT_SNOOZE_MS`). An offline start does not use up the 6-hour wait. Profile → **Check for Detector Update** asks at any time.
- **Rollout:** whether a phone is eligible is decided in the database (`get_eligible_model_for_user`, staged rollout by user bucket); the app just follows the answer. It offers the first eligible model if its version differs from the active one. If the admin makes `v0` live again ("Reset to base model"), the phone switches back to the bundled file and **downloads nothing**.
- **Download and check:** the model is downloaded once into the app's document folder, then its SHA-256 is computed on the phone (`sha256.ts`, pure TypeScript) and compared with the checksum registered for that version. A mismatch deletes the file and keeps the current detector. Home and Profile show progress through the shared state in `model-download-status.ts` ("Downloading V4 · 42% of 38 MB", then "Checking V4..."); a second tap while a download runs waits for the same download.
- **Works offline afterwards:** the file stays on the phone, so it does not depend on a link that expires (the signed link lasts 10 minutes).

## Fallback to the bundled model

The bundled model is the safety net. Any of these puts the phone back on `v0` (`rollbackToBundledFallback`: clears the stored config, sets the active version to `v0`, deletes downloaded models):

- the downloaded file is missing or cannot be loaded;
- its tensors do not match the manifest;
- it fails while scanning: the scan is then **retried with the bundled model** automatically.

If the bundled model itself fails, the scan screen shows the error ("Scan failed. Please retry.") because there is nothing left to fall back to.

## Gotchas

- Keep model files outside `src/app` (Expo Router treats that folder as routes).
- After changing the bundled model or the manifest, Gradle can skip re-bundling and silently reinstall the old model; use the rebuild and hash check in [../ml/EXPORT_AND_DEPLOYMENT.md](../ml/EXPORT_AND_DEPLOYMENT.md) before testing on a phone.
- A change to a native library needs a native rebuild (`npx expo run:android`).
- Exported models differ in input layout and output format; read them from the tensor shapes, not from assumptions. The manifest is the single place to say it.
- The confident and uncertain thresholds were tuned for an earlier model. After swapping the bundled model, check them with real photos on a phone.

## Not verified here

Written from the code. The unit tests (`detector.test.ts`, `manager.test.ts`, `model-update-policy.test.ts`, `sha256.test.ts`, `rules.test.ts`) were not run for this write-up, and nothing here was timed or tested on a phone. The `[1, 10, 3024]` output shape and the manifest values are what `model_manifest.json` contained at writing time.
