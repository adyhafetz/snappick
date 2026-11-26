-- Migration 20261125000100: the bundled model (version 'v0') is now model study run yolo26s-100ep-1 (YOLO26 Small).
--
-- Four detectors (YOLO11n, YOLO11s, YOLO26n, YOLO26s) were trained on identical settings and scored on the same 1,627 test
-- photos (fingerprint 135106ab241a52ad). YOLO26 Small scored highest: 78.5% mAP50, 61.9% mAP50-95. The test photos come from
-- the same public sources as the training photos, so real-world scores on new phone photos will be lower. The thresholds
-- (0.8 confident, 0.25 uncertain) are unchanged and have not been re-tuned for this model.
-- The replaced file (run yolo11s-100ep-mixed-scenes-1, sha256 94a2a7d9...) is noted in the manifest and stays in Git history.
-- Data only; no schema change.
update public.model_versions
   set sha256     = '4bc755018ef63dc3dd7f4e2739ca03ba9b4f23201e32de139489bc1793e5cf8a',
       size_bytes = 38139844,
       metrics    = coalesce(metrics, '{}'::jsonb) || jsonb_build_object('model_size_bytes', 38139844),
       manifest   = coalesce(manifest, '{}'::jsonb) || jsonb_build_object(
         'sha256', '4bc755018ef63dc3dd7f4e2739ca03ba9b4f23201e32de139489bc1793e5cf8a',
         'dataset_version', 'Model study run yolo26s-100ep-1 (YOLO26 Small, 100 epochs, seed 42, 6 labels, standard recipe, 384 px): Garbage Classification balanced sample, Malaysian Trash, Real-World Waste 5-class, Household Waste piles, MRS Waste, Bower Waste; label decisions in ml/relabels as of 2026-11-24; test set fingerprint 135106ab241a52ad',
         'accuracy_map50', 0.785,
         'accuracy_map50_95', 0.619,
         'per_class_map50', jsonb_build_object(
           'plastic', 0.709, 'glass', 0.880, 'metal', 0.888, 'paper', 0.864,
           'food_waste', 0.711, 'general_waste', 0.658),
         'accuracy_source', 'Model study run yolo26s-100ep-1: 1,627 test photos never trained on, PyTorch weights before TFLite export. Best of four detectors trained on identical settings. Real-world scores on new phone photos will be lower.',
         'epochs', 100,
         'replaced_model', jsonb_build_object(
           'architecture', 'yolo11s',
           'run', 'yolo11s-100ep-mixed-scenes-1',
           'labels', jsonb_build_array('plastic', 'glass', 'metal', 'paper', 'food_waste', 'general_waste'),
           'sha256', '94a2a7d939353e1cc61d2bd78f41308e2a5f0fbc2ebb45d11c1eeb5b1fdb144f',
           'size_bytes', 37894296,
           'accuracy_map50', 0.776,
           'accuracy_source', '1,676 test photos, 6 labels, a different test set')),
       updated_at = now()
 where version = 'v0';
