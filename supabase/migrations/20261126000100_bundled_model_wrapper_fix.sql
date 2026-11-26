-- Migration 20261126000100: the bundled model (version 'v0') is now YOLO26 Small retrained after the wrapper label fix.
--
-- 698 box labels in the public datasets were corrected so that food and snack wrappers are general waste, and the four study
-- models were retrained on the same settings. YOLO26 Small scored highest: 78.6% mAP50, 61.6% mAP50-95 on 1,627 test
-- photos. The test labels were corrected too, so these figures are not directly comparable with the replaced file's.
-- The thresholds (0.8 confident, 0.25 uncertain) are unchanged and have not been re-tuned. Data only; no schema change.
update public.model_versions
   set sha256     = 'f772add4519e8378e4dc2ac627835a4397b96cad5641e61940fbc55742e3c646',
       size_bytes = 38139845,
       metrics    = coalesce(metrics, '{}'::jsonb) || jsonb_build_object('map50', 0.786, 'model_size_bytes', 38139845),
       manifest   = coalesce(manifest, '{}'::jsonb) || jsonb_build_object(
         'sha256', 'f772add4519e8378e4dc2ac627835a4397b96cad5641e61940fbc55742e3c646',
         'architecture', 'yolo26s',
         'run', 'yolo26s-100ep-1',
         'dataset_version', 'Model study run yolo26s-100ep-1 retrained after the wrapper label fix (YOLO26 Small, up to 100 epochs, stopped at 88, seed 42, 6 labels, standard recipe, 384 px): Garbage Classification balanced sample, Malaysian Trash, Real-World Waste 5-class, Household Waste piles, MRS Waste, Bower Waste; label decisions in ml/relabels as of 2026-11-25; test set fingerprint 135106ab241a52ad',
         'accuracy_map50', 0.786,
         'accuracy_map50_95', 0.616,
         'per_class_map50', jsonb_build_object(
           'plastic', 0.693, 'glass', 0.901, 'metal', 0.868, 'paper', 0.84, 'food_waste', 0.724, 'general_waste', 0.69),
         'accuracy_source', 'Model study run yolo26s-100ep-1 (after the wrapper label fix): 1,627 test photos never trained on (466 Garbage Classification sample, 240 Malaysian Trash, 309 Real-World Waste, 44 Household Waste, 289 MRS, 279 Bower), PyTorch weights before TFLite export. Chosen from four detectors trained on identical settings (YOLO11n 74.4, YOLO11s 75.9, YOLO26n 75.8, YOLO26s 78.6). The test photos come from the same public sources as the training photos, so real-world scores on new phone photos will be lower.',
         'epochs', 88,
         'replaced_model', jsonb_build_object(
           'architecture', 'yolo26s',
           'run', 'yolo26s-100ep-1 (before the wrapper label fix)',
           'labels', jsonb_build_array('plastic', 'glass', 'metal', 'paper', 'food_waste', 'general_waste'),
           'sha256', '4bc755018ef63dc3dd7f4e2739ca03ba9b4f23201e32de139489bc1793e5cf8a',
           'size_bytes', 38139844,
           'accuracy_map50', 0.785,
           'accuracy_source', 'same 1,627 test photos, labels from before the wrapper fix')),
       updated_at = now()
 where version = 'v0';
