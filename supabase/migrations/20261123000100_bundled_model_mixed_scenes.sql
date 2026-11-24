-- Migration 20261123000100: the bundled baseline (version 'v0') is now Dataset Lab run yolo11s-100ep-mixed-scenes-1.
--
-- The run (YOLO11s, 6 labels, recipe mixed-scenes: Malaysian Trash shown 2 times, the Household Waste piles and the SnapPick
-- photos 3 times per epoch) stopped early at epoch 84 of 100 and scored 77.6% mAP50 (60.3% mAP50-95) on 1,676 test photos never
-- trained on (466 Garbage Classification sample, 240 Malaysian Trash, 319 Real-World Waste, 44 Household Waste, 292 MRS, 279 Bower,
-- 36 SnapPick Photos), PyTorch weights before the TFLite export. The previous bundled model, run
-- yolo11s-100ep-mixed-weighted-2 (sha256 b611ef02..., 76.9% on 1,640 photos that did not include the SnapPick Photos), is noted
-- in the manifest. The two test sets differ and the 0.7 point gap is within run-to-run noise, so this is a deliberate swap of
-- the bundled model, not proof that it is better. The thresholds (0.8 confident, 0.25 uncertain) are unchanged.
-- Data only; no schema change.
update public.model_versions
   set sha256     = '94a2a7d939353e1cc61d2bd78f41308e2a5f0fbc2ebb45d11c1eeb5b1fdb144f',
       size_bytes = 37894296,
       metrics    = coalesce(metrics, '{}'::jsonb) || jsonb_build_object('model_size_bytes', 37894296),
       manifest   = coalesce(manifest, '{}'::jsonb) || jsonb_build_object(
         'sha256', '94a2a7d939353e1cc61d2bd78f41308e2a5f0fbc2ebb45d11c1eeb5b1fdb144f',
         'dataset_version', 'Dataset Lab run yolo11s-100ep-mixed-scenes-1 (YOLO11s, stopped at epoch 84 of 100, 6 labels, recipe mixed-scenes): Garbage Classification balanced sample, Malaysian Trash (x2), Real-World Waste 5-class, Household Waste piles (x3), MRS Waste, Bower Waste, SnapPick Photos (x3, 158 training photos); label decisions in ml/relabels as of 2026-11-23; test set fingerprint 5ad5d81361c5ac31',
         'accuracy_map50', 0.776,
         'accuracy_map50_95', 0.603,
         'per_class_map50', jsonb_build_object(
           'plastic', 0.734, 'glass', 0.888, 'metal', 0.869, 'paper', 0.831,
           'food_waste', 0.715, 'general_waste', 0.619),
         'accuracy_source', 'Dataset Lab run yolo11s-100ep-mixed-scenes-1: 1,676 test photos never trained on, PyTorch weights before TFLite export. Mixed 6-label test set: not comparable with the earlier 7-label 83.8%; 0.7 points above the previous model on a slightly different test set, within run-to-run noise.',
         'epochs', 84,
         'replaced_model', jsonb_build_object(
           'architecture', 'yolo11s',
           'run', 'yolo11s-100ep-mixed-weighted-2',
           'labels', jsonb_build_array('plastic', 'glass', 'metal', 'paper', 'food_waste', 'general_waste'),
           'sha256', 'b611ef0213795821a1af0ac9419cb0fa3973e648c77e028da12ab3e10735df4a',
           'size_bytes', 37894296,
           'accuracy_map50', 0.769,
           'accuracy_source', '1,640 test photos, 6 labels')),
       updated_at = now()
 where version = 'v0';
