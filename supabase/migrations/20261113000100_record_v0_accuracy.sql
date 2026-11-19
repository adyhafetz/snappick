-- Migration 20261113000100: record the bundled v0 detector's measured accuracy.
--
-- v0 was measured when it was trained (ml/baseline-v0/waste_detection_training.ipynb, saved output of the
-- validation cell): 1,632 validation images (20% of sumn2u/garbage-classification-v2-bbox-384, shuffled with seed
-- 42), PyTorch weights before the TFLite export. The number was never written to model_versions, so the admin
-- showed "Accuracy not measured yet". Data only; no schema change.
update public.model_versions
   set manifest = coalesce(manifest, '{}'::jsonb) || jsonb_build_object(
         'accuracy_map50', 0.844,
         'accuracy_map50_95', 0.643,
         'per_class_map50', jsonb_build_object(
           'metal', 0.914, 'trash', 0.818, 'glass', 0.932, 'paper', 0.806,
           'cardboard', 0.925, 'plastic', 0.791, 'biological', 0.724),
         'accuracy_source', 'Baseline training notebook: 1,632 validation images (20% of the base dataset, seed 42), PyTorch weights before TFLite export',
         'epochs', 50)
 where version = 'v0';
