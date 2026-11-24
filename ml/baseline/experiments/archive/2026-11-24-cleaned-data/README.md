# Results of the 2026-11-24 cleaned-data comparison

Five runs trained on the cleaned public datasets (yolov8n, yolo11n, yolov8s, yolo11s standard recipe, yolo11s mixed-scenes), all scored on the same 1,366 test photos, plus the old bundled model v0 (yolo11s-100ep-mixed-scenes-1, file kept as `yolo11s-100ep-mixed-scenes-1.json`) scored on those photos by an evaluation-only Kaggle run: 77.0 percent mAP50.

mAP50: v0 77.0, yolo11s 75.7, yolo11s mixed-scenes 75.5, yolov8s 75.5, yolo11n 74.3, yolov8n 74.0.
Note: `yolo11s-100ep-mixed-scenes-1.json` here is v0's ORIGINAL result (77.6 percent on the old 1,676-photo test set), not comparable with the other files.
Model files stay in ml/data/models/ (ignored by Git).
