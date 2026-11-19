-- Migration 20261116000100: the bundled baseline (version 'v0') is now Dataset Lab run yolo11s-100ep-2.
--
-- A deliberate replacement of the built-in detector (apps/mobile/assets/models/waste_detector_v0.tflite and its
-- model_manifest.json). The version name 'v0' stays: it means "the model bundled in the app" and is what every
-- fallback, rollback and delete rule in the database and the apps points at. The previous bundled model (YOLOv8n,
-- 12,705,251 bytes, sha256 ffb52406...) is kept in Git history and noted below. Phones that still run an older app
-- build keep their old bundled file until they update the app.
--
-- Measured on the Dataset Lab's test photos for run yolo11s-100ep-2 (ml/baseline/experiments/yolo11s-100ep-2.json):
-- 1,860 photos never trained on (1,617 Garbage Classification, 243 Malaysian Trash), PyTorch weights before the
-- TFLite export. The earlier 84.4% belongs to a different set of Garbage Classification photos, so the two numbers
-- are not comparable. The 'models/v0/...' storage object is not used by phones (the bundled file is never
-- downloaded) and is left as it is. Data only; no schema change.
update public.model_versions
   set sha256     = 'c2e71748c82194b888a8203381a8c7198862a1f26376014cfb61e001a9c01d58',
       size_bytes = 37895851,
       metrics    = coalesce(metrics, '{}'::jsonb) || jsonb_build_object('model_size_bytes', 37895851),
       manifest   = coalesce(manifest, '{}'::jsonb) || jsonb_build_object(
         'sha256', 'c2e71748c82194b888a8203381a8c7198862a1f26376014cfb61e001a9c01d58',
         'framework', jsonb_build_object('name', 'ultralytics', 'version', '8.4.212'),
         'architecture', 'yolo11s',
         'dataset_version', 'Dataset Lab run yolo11s-100ep-2 (YOLO11s, 100 epochs): sumn2u/garbage-classification-v2-bbox-384 plus Malaysian Trash Annotation build 20260418, label decisions in ml/relabels as of 2026-11-15, test set fingerprint 0ab278eb2d1720ad',
         'accuracy_map50', 0.838,
         'accuracy_map50_95', 0.648,
         'per_class_map50', jsonb_build_object(
           'metal', 0.907, 'trash', 0.718, 'glass', 0.937, 'paper', 0.821,
           'cardboard', 0.938, 'plastic', 0.860, 'biological', 0.687),
         'accuracy_source', 'Dataset Lab run yolo11s-100ep-2: 1,860 test photos never trained on (1,617 Garbage Classification, 243 Malaysian Trash), PyTorch weights before TFLite export',
         'epochs', 100,
         'replaced_model', jsonb_build_object(
           'architecture', 'yolov8n',
           'sha256', 'ffb5240658fdffabbf27ee5de6a9cc33c27a20882467723a0f4771a41468dd7d',
           'size_bytes', 12705251,
           'accuracy_map50', 0.844,
           'accuracy_source', 'Baseline training notebook: 1,632 validation images (20% of the base dataset, seed 42), PyTorch weights before TFLite export'))
 where version = 'v0';
