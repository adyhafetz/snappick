# Other models considered

**Covers:** which detector families were looked at, why four YOLO models made the final comparison, and why the rest were rejected or left unrun.
**Does not cover:** the comparison itself ([MODEL_SELECTION_STUDY.md](./MODEL_SELECTION_STUDY.md)).
**Sources:** research and phone tests done during the project (the notes are in the project's working history, not as files in the repository). Most claims below are **unverified on SnapPick's data** unless a row says it was run. Treat the rows marked "not run" as research notes, not facts.

## Why YOLO11 and YOLO26 only

The app runs the model on the phone CPU, so only small detectors are realistic. The app reads a fixed tensor layout (`[1, 3, 384, 384]` in, raw `[1, 10, 3024]` out, no NMS in the model). Models that export to this layout need no app change. Models with a different output format need a new decoder in the app and a new training and export path in the notebook, which is real work for each family.

Within the Ultralytics family the choice was: YOLOv8, YOLO11 and YOLO26, each in Nano and Small. YOLO11 and YOLO26 are the two newest generations that were verified to export to the app's layout; the models trained earlier on older data (YOLOv8n/s) are archived. The notebook and the admin app still accept the YOLOv8 sizes, but they are not part of the final study.

```mermaid
flowchart TD
    Q["Which detector for the phone?"] --> L{"Exports to the app tensor layout without app changes?"}
    L -- yes --> Y["Ultralytics YOLO: v8, 11, 26"]
    L -- no --> O["Other families"]
    Y --> S["Study: YOLO11 n/s and YOLO26 n/s"]
    O --> T{"Fast enough on phone CPU and a working training toolchain?"}
    T -- no --> R["Rejected"]
    T -- unknown --> U["Not run"]
```

## Candidates

| Model | Family | Status | Why |
|---|---|---|---|
| **YOLO11 Nano and Small** | Ultralytics CNN | **Run** (in the study) | Same toolchain and export layout as the earlier bundled model. Proven in the app |
| **YOLO26 Nano and Small** | Ultralytics CNN | **Run** (in the study); Small chosen | Exports with the default raw head to the same `[1, 10, 3024]` tensor, so the app needs no change. Supported since Ultralytics 8.4.0 and works with the pinned 8.4.212 |
| YOLOv8 Nano and Small | Ultralytics CNN | Run earlier on older data (files since deleted) | Scored 74.0 and 75.5% on the 2026-11-24 cleaned data (1,366-photo test set, not comparable with the study). Older generation; dropped from the final four |
| YOLO11 Medium | Ultralytics CNN | Run once, earlier (seven labels) | 83.7% against 83.8% for YOLO11 Small; larger with no gain |
| RF-DETR Nano | Transformer (Apache-2.0 for Nano, Small, Medium; other sizes are not) | **Probed on the phone, rejected** | Exports as two graphs with a host step between them, outputs no NMS-ready format, needs top-K selection outside the model, and would need a new decoder. About 1 second per photo on the test phone CPU in our test (figure not stored in the repository); the published model card's own TFLite GPU delegate test did not run |
| D-FINE and DEIM | Transformer | Not run | No official TFLite route. A community card reports 154 to 450 ms on faster phones, which is "not real-time" for a mid-range phone |
| EfficientDet-Lite (Lite0 or Lite2) | Google CNN | Not run | The turnkey trainer `tflite-model-maker` is unmaintained and reportedly does not install on the Python 3.12 or newer that Kaggle uses. MediaPipe Model Maker does not support EfficientDet. The export is 8-bit quantized by default and float32 export is unconfirmed. Needs a new decoder |
| SSD-MobileNetV2 (FPN-Lite) | Mobile CNN | Not run | The TensorFlow Object Detection API setup is old and fragile; accuracy on small items is usually lower than YOLO's. Needs a new decoder |
| YOLOv10 (n, s) | Ultralytics CNN, no NMS inside | Not run | Cheap to try in the same notebook, but unknown whether version 8.4.212 still includes it and which TFLite layout it exports |
| YOLOv9 (t, s) and YOLOv5u | Ultralytics CNN | Not run | Same toolchain; their export layout is unconfirmed |
| YOLO12 (n) | Attention-based Ultralytics | Not run | Attention layers are often slower on phone CPUs, and Ultralytics itself recommends YOLO11 or YOLO26 for edge use. Export unverified |
| YOLOX (tiny, s) | Apache-2.0 CNN, separate codebase | Not run | Last release 2022; install on current Python unverified; needs our labels converted to COCO and a decoder change. The only candidate with a non-AGPL licence |
| NanoDet-Plus and PicoDet | Small mobile detectors | Not run | A different framework with no confirmed TFLite route |
| RT-DETR | Transformer | Rejected | Heavy on phones, unreliable TFLite export, different output format |
| A plain image classifier | Classification only | Not considered for the app | Most scan photos hold one item, but mixed scenes need boxes |

## Licence note

Ultralytics YOLO (YOLO11, YOLO26) is AGPL-3.0. Shipping an app that contains it commercially may require an Ultralytics enterprise licence. EfficientDet, SSD-MobileNet, YOLOX and the permitted RF-DETR sizes are Apache-2.0. This was not resolved for SnapPick; check before publishing the app. See [dev/DECISIONS.md](../dev/DECISIONS.md) for any recorded decision.

## What would change the answer

- A decoder for a second output format (separate boxes, scores and classes) in the app, plus a matching training path, would open EfficientDet-Lite, SSD-MobileNet and YOLOX.
- Accuracy in this study is limited more by data and label quality than by architecture (all four candidates sit within about 4 points). A different family would most likely land in the same band; adding real SnapPick photos is expected to matter more than switching models. This is an expectation, not a measurement.
- Several seeds per model would show whether the YOLO26 Small lead is real ([MODEL_SELECTION_STUDY.md](./MODEL_SELECTION_STUDY.md), caveats).

Future retraining keeps the YOLO26 Small setup and adds approved SnapPick photos: [admin/DETECTOR_WORKFLOW.md](../admin/DETECTOR_WORKFLOW.md).
