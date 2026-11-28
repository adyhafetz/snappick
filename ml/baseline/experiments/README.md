# Baseline experiments

One results file per run of `../baseline_training.ipynb` (`<EXPERIMENT>.json`, from a Kaggle run's Output tab). The admin Detector section's **Compare** page reads every `.json` file here, and so does **Evaluation**. `../detection_metrics.py` adds precision, recall, F1 and the confusion matrix to a run (key `detection_metrics`). Commit them, so the choice of the new built-in model can be traced. Model files (`.tflite`, `.pt`) do not belong here; keep them in `ml/data/models/` (ignored by Git).

The four files here are the model study retrained after the wrapper label fix (YOLO11 Nano and Small, YOLO26 Nano and Small; finished 2026-11-26). The new `yolo26s-100ep-1` is the model bundled in the app; the result files of the earlier round are in `archive/2026-11-25-before-wrapper-fix/`. Older runs were deleted on 2026-11-25; their result files remain in the Git history.
