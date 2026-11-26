-- Migration 20261125000200: two fields of the bundled model row ('v0') that 20261125000100 left behind.
--
-- The manifest still named the old architecture (yolo11s) and metrics.map50 was empty. Data only; no schema change.
update public.model_versions
   set manifest   = coalesce(manifest, '{}'::jsonb) || jsonb_build_object('architecture', 'yolo26s', 'run', 'yolo26s-100ep-1'),
       metrics    = coalesce(metrics, '{}'::jsonb) || jsonb_build_object('map50', 0.785),
       updated_at = now()
 where version = 'v0'
   and sha256 = '4bc755018ef63dc3dd7f4e2739ca03ba9b4f23201e32de139489bc1793e5cf8a';
