# Baseline experiments

One results file per run of `../baseline_training.ipynb` (`<EXPERIMENT>.json`, from a Kaggle run's Output tab). The admin Detector section's **Compare** page reads every `.json` file here. Commit them, so the choice of the new built-in model can be traced. Model files (`.tflite`, `.pt`) do not belong here; keep them in `ml/data/models/` (ignored by Git).

Older results live under `archive/` (the 2026-11-24 cleaned-data runs in `archive/2026-11-24-cleaned-data/`, and the earlier runs, including `yolo11s-100ep-mixed-scenes-1.json`, the run that became the bundled `v0`). Compare reads only the top level of this folder, so archived runs are not listed and can no longer be sent to Release. They are records: do not delete them.
