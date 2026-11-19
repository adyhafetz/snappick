-- Migration 20261119000200: the bundled baseline (version 'v0') is now Dataset Lab run yolo11s-100ep-mixed-weighted-2,
-- and the lowest score shown to people drops from 0.4 to 0.25.
--
-- The run adds the Bower phone photos (MIT) to the six-label training mix. It stopped early at epoch 75 and scored 76.9%
-- mAP50 on 1,640 test photos never trained on (466 Garbage Classification sample, 240 Malaysian Trash, 319 Real-World Waste,
-- 44 Household Waste, 292 MRS, 279 Bower), PyTorch weights before the TFLite export. The previous bundled model, run
-- yolo11s-100ep-mixed-weighted-1 (sha256 64c0f151..., 76.7% on 1,361 photos), is noted in the manifest. The test sets differ,
-- so the two numbers are not directly comparable.
--
-- The 0.25 floor comes from the earlier confidence sweep (more of a pile is found, at lower precision); detections between
-- 0.25 and 0.8 still need a tap to confirm. Data only; no schema change.
update public.model_versions
   set sha256     = 'b611ef0213795821a1af0ac9419cb0fa3973e648c77e028da12ab3e10735df4a',
       size_bytes = 37894296,
       thresholds = jsonb_set(coalesce(thresholds, '{"default":{"confident":0.8,"uncertain":0.4},"per_class":{}}'::jsonb), '{default,uncertain}', '0.25'::jsonb),
       metrics    = coalesce(metrics, '{}'::jsonb) || jsonb_build_object('model_size_bytes', 37894296),
       manifest   = jsonb_set(coalesce(manifest, '{}'::jsonb), '{thresholds,default,uncertain}', '0.25'::jsonb, true) || jsonb_build_object(
         'sha256', 'b611ef0213795821a1af0ac9419cb0fa3973e648c77e028da12ab3e10735df4a',
         'dataset_version', 'Dataset Lab run yolo11s-100ep-mixed-weighted-2 (YOLO11s, stopped at epoch 75 of 100, 6 labels): Garbage Classification balanced sample, Malaysian Trash (x2), Real-World Waste 5-class, Household Waste piles (x3), MRS Waste, Bower Waste; label decisions in ml/relabels as of 2026-11-19; test set fingerprint 1bcabb676be1b200',
         'accuracy_map50', 0.769,
         'accuracy_map50_95', 0.594,
         'per_class_map50', jsonb_build_object(
           'plastic', 0.711, 'glass', 0.878, 'metal', 0.860, 'paper', 0.846,
           'food_waste', 0.699, 'general_waste', 0.617),
         'accuracy_source', 'Dataset Lab run yolo11s-100ep-mixed-weighted-2: 1,640 test photos never trained on, PyTorch weights before TFLite export. Mixed 6-label test set: not comparable with the earlier 7-label 83.8%.',
         'epochs', 75,
         'replaced_model', jsonb_build_object(
           'architecture', 'yolo11s',
           'run', 'yolo11s-100ep-mixed-weighted-1',
           'labels', jsonb_build_array('plastic', 'glass', 'metal', 'paper', 'food_waste', 'general_waste'),
           'sha256', '64c0f15121bcd74f8c654f60ef796f42559a02b1f5fa6a5af625e935945487e8',
           'size_bytes', 37894297,
           'accuracy_map50', 0.767,
           'accuracy_source', '1,361 test photos, 6 labels')),
       updated_at = now()
 where version = 'v0';
