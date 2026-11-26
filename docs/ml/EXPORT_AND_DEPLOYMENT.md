# Export and deployment: from trained weights to the app

**Covers:** the model contract the app expects, the TFLite export, the manifest, how a model becomes the bundled one, checking the right file shipped, and benchmarking a model on a phone.
**Does not cover:** how the app uses the model at scan time ([mobile/SCANNER_AND_DETECTOR.md](../mobile/SCANNER_AND_DETECTOR.md)) or how a new model is rolled out to users through the Release page ([admin/DETECTOR_WORKFLOW.md](../admin/DETECTOR_WORKFLOW.md)).
**Sources of truth:** `apps/mobile/assets/models/model_manifest.json`, the notebook's export cell (step 9), the `tflite` block of each result file, and the migrations for the `v0` model record (`supabase/migrations/`).

## The model contract

Everything about the model comes from the manifest. Never hard-code these in the app.

| Item | Value |
|---|---|
| Input tensor | `[1, 3, 384, 384]`, float32, values 0 to 1, channels first (NCHW) |
| Preparation | centre-crop to a square, resize to 384 px |
| Output tensor | `[1, 10, 3024]`, float32: 4 box values (centre x, centre y, width, height, as fractions of the picture) plus 6 class scores, for 3,024 candidate boxes |
| Where 3,024 comes from | 48x48 + 24x24 + 12x12 positions at strides 8, 16 and 32 for a 384 px input |
| Postprocess in the model | none: the app decodes and runs non-maximum suppression itself (IoU 0.5, at most 30 boxes) |
| Labels, fixed order | `plastic, glass, metal, paper, food_waste, general_waste` |
| Thresholds | confident 0.8, uncertain 0.25 (tuned for an earlier model; retest after a model change) |

The app also checks the loaded model's tensor shapes against the manifest. A model that does not match is rejected and the app falls back to the bundled file.

## Export

The notebook exports with `YOLO(best.pt).export(format="tflite", imgsz=384, int8=False)`: float32, no quantization. It then loads the exported file in the TFLite interpreter and compares the tensor shapes with `[1, 3, 384, 384]` in and `[1, 4 + classes, 3024]` out. The result is saved in the result file as `tflite.matches_app_contract` together with the file size and SHA-256. A model with a mismatch cannot be sent to Release.

**YOLO26 uses the default raw head.** YOLO26 can also be exported with an NMS-free head that outputs final boxes. SnapPick uses the default export, which gives the same raw `[1, 10, 3024]` tensor as YOLO11, so the decoder and NMS in the app stayed unchanged. All four study models passed the contract check (see the `tflite` block in each result file).

An image size other than 384 changes the output size and needs a manifest update; the notebook prints a note in that case.

## Replacing the bundled model

The bundled model is the file inside the app (`apps/mobile/assets/models/waste_detector_v0.tflite`). Its internal version name stays `v0` because every fallback, rollback and delete rule in the database and the app points at that name. It changes only through a deliberate, documented change, never through an update.

As of 2026-11-26 the bundled model is YOLO26 Small, run `yolo26s-100ep-1` retrained after the wrapper label fix (`tflite.sha256` `f772add4519e8378e4dc2ac627835a4397b96cad5641e61940fbc55742e3c646`, 38,139,845 bytes). The file it replaced is in `ml/data/models-archive/2026-11-25-before-wrapper-fix/`. Check the manifest in the repository for the current hash; this document may lag behind it.

Steps for any replacement:

1. Copy the run's `.tflite` from `ml/data/models/<run>/` over `apps/mobile/assets/models/waste_detector_v0.tflite` (same file name, so no code change).
2. Update `model_manifest.json`: `sha256`, `output` shape, framework version, `dataset_version`, `metrics` (mAP50, mAP50-95, per-class values, `model_size_bytes`).
3. Add a migration that updates the `v0` record (sha256, size, accuracy, a note naming the model it replaces). Never edit an applied migration. The latest pattern is `supabase/migrations/20261126000100_bundled_model_wrapper_fix.sql`. Apply it with `npx supabase db push --linked --yes`, after confirming with the owner (the linked project is the live one).
4. Update the docs that name the bundled model.
5. Rebuild the app natively: `npx expo run:android` (a reload is not enough).
6. Verify on a phone (below).

The replaced file stays in Git history and in the `replaced_model` note of the `v0` record.

### Gradle may reinstall the old model

After changing the bundled model or the manifest, Gradle can skip re-bundling (`createBundleReleaseJsAndAssets UP-TO-DATE`) and silently ship the old file. Force it:

```powershell
cd apps/mobile/android
./gradlew :app:createBundleReleaseJsAndAssets --rerun
./gradlew :app:assembleRelease
```

Then check the file inside the APK against the manifest:

```bash
unzip -p app-release.apk 'res/*.tflite' | sha256sum
```

The printed hash must equal `sha256` in `model_manifest.json` (and in the run's result file).

### Fast-tflite loading rule

`react-native-fast-tflite` loads only URLs and file paths. Do not pass it a `require()`d asset directly (a release build crashes with `MalformedURLException`). The app copies the bundled model to a cache file with `expo-asset` first. Load with a delegates list (`[]` for CPU).

## Before it goes live

Scan real, messy household photos on a phone with the new build. Check scan speed and the confident and uncertain thresholds. Do not copy timings from another model: measure each pipeline stage (centre crop, resize, JPEG decode, tensor creation, inference, decode, NMS) separately. The thresholds were set for an earlier model, and the study's numbers come from public test photos, so they are an upper bound for real use.

## Benchmark on a phone

Measures the model only (not the camera or drawing). The study's numbers in [MODEL_SELECTION_STUDY.md](./MODEL_SELECTION_STUDY.md) were measured this way on 2026-11-26.

You need: a phone with USB debugging, `adb`, and the TFLite `benchmark_model` binary for Android arm64.

1. Push the binary and the models. In Git Bash set `MSYS_NO_PATHCONV=1` first, or Git Bash rewrites `/data/local/tmp` into a Windows path. `adb push` itself needs Windows-style paths when run from Git Bash for local files (for example with `cygpath -w`).

```bash
export MSYS_NO_PATHCONV=1
adb push benchmark_model /data/local/tmp/bm
adb shell chmod +x /data/local/tmp/bm
adb push yolo26s-100ep-1.tflite /data/local/tmp/yolo26s.tflite
```

2. Run it (CPU, 4 threads, 10 warm-up runs, 100 timed runs):

```bash
adb shell "/data/local/tmp/bm --graph=/data/local/tmp/yolo26s.tflite --num_threads=4 --warmup_runs=10 --num_runs=100"
```

3. Read the last `count=` line: `avg`, `median` and `p95` are in microseconds.
4. Repeat for every model, in more than one round and in alternating order. The phone heats up and slows down, so one pass in a fixed order is unfair to the models run last. Record the best and slowest round.
5. Record the result in the run's result file as a `phone` block (device, delegate, threads, input, method, `ms_best`, `ms_worst`, `measured_at`); the admin Compare page shows it.

Test phone for the study: model M2101K7AG. The app uses the CPU (no delegate), so CPU numbers are the relevant ones. GPU delegates were not part of the study.

## Unverified

- Speed inside the running app (camera, preprocessing, drawing) was not measured for the new model.
- Behaviour with the YOLO26 Small file on other phones was not tested.
