-- Migration 20261119000100: the detector moves from 7 labels to 6 (docs/SIX_CLASS_PLAN.md, decided 2026-11-18).
--
--   old label    new label
--   metal        metal
--   glass        glass
--   plastic      plastic
--   paper        paper            (paper and cardboard are one recycling stream)
--   cardboard    paper
--   biological   food_waste
--   trash        general_waste
--
-- The app, admin, public website, bundled model and manifest change in the same release. Class names are plain
-- text, so no schema change is needed: this migration rewrites the stored values, the active rule set, the two
-- functions that list the labels, and the record of the bundled model (version 'v0', now Dataset Lab run
-- yolo11s-100ep-mixed-weighted-1). The previous bundled model (run yolo11s-100ep-2, 7 labels, sha256 c2e71748...)
-- is noted in the model's manifest. Phones that still run an older app build keep that model until they update.
--
-- Old rows are mapped, not deleted: a scan that detected "cardboard" now reads "paper", and a pickup request that
-- listed 5 cardboard and 12 paper items now lists 17 paper items. The mapping loses the old split on purpose.

create or replace function public._six_label(old text) returns text
language sql immutable as $$
  select case old
    when 'cardboard' then 'paper'
    when 'biological' then 'food_waste'
    when 'trash' then 'general_waste'
    else old
  end
$$;

-- 1. Stored labels --------------------------------------------------------------------------------------------
update public.detections
   set app_class = public._six_label(app_class),
       model_label = public._six_label(model_label),
       second_best_label = public._six_label(second_best_label)
 where app_class in ('cardboard', 'biological', 'trash')
    or model_label in ('cardboard', 'biological', 'trash')
    or second_best_label in ('cardboard', 'biological', 'trash');

update public.pickup_waste_items
   set app_class = public._six_label(app_class)
 where app_class in ('cardboard', 'biological', 'trash');

update public.label_feedback
   set corrected_app_class = public._six_label(corrected_app_class),
       original_model_label = public._six_label(original_model_label)
 where corrected_app_class in ('cardboard', 'biological', 'trash')
    or original_model_label in ('cardboard', 'biological', 'trash');

-- The public summary of each request lists {class, quantity}; merge classes that now share a name.
-- The triggers that stamp updated_at and broadcast a marketplace refresh are paused: nothing about these requests changed.
alter table public.pickup_requests_public disable trigger pickup_public_set_updated_at;
alter table public.pickup_requests_public disable trigger pickup_marketplace_realtime;
update public.pickup_requests_public r
   set material_summary = (
     select coalesce(jsonb_agg(jsonb_build_object('class', g.cls, 'quantity', g.qty) order by g.cls), '[]'::jsonb)
       from (
         select public._six_label(e->>'class') as cls, sum((e->>'quantity')::integer)::integer as qty
           from jsonb_array_elements(r.material_summary) e
          group by 1
       ) g)
 where jsonb_typeof(r.material_summary) = 'array'
   and r.material_summary::text ~ '(cardboard|biological|trash)';
alter table public.pickup_requests_public enable trigger pickup_public_set_updated_at;
alter table public.pickup_requests_public enable trigger pickup_marketplace_realtime;

-- 2. Active rule set (perak_general v2, edited in place like the earlier guidance migrations) --------------------
update public.pbt_rule_sets rs
   set rules = jsonb_set(
     rs.rules, '{classes}',
     ((rs.rules->'classes') - 'cardboard' - 'trash' - 'biological' - 'paper')
     || jsonb_build_object(
          'paper', replace(replace(replace((rs.rules->'classes'->'paper')::text,
            'Clean, dry paper is', 'Clean, dry paper and cardboard are'),
            'Wet or contaminated paper is', 'Wet or contaminated paper and cardboard are'),
            'Check that the paper is', 'Check that the paper or cardboard is')::jsonb,
          'general_waste', rs.rules->'classes'->'trash',
          'food_waste', replace((rs.rules->'classes'->'biological')::text, 'Biological waste', 'Food waste')::jsonb))
 where rs.name = 'perak_general' and rs.version = 2 and rs.rules->'classes' ? 'trash';

-- 3. Functions that list the labels. The live definition is read and the list swapped, so nothing else in them changes.
do $$
declare
  def text;
begin
  def := pg_get_functiondef('public.create_pickup_request'::regproc);
  if position($old$class_name not in ('metal', 'trash', 'glass', 'paper', 'cardboard', 'plastic', 'biological')$old$ in def) = 0 then
    raise exception 'create_pickup_request does not contain the old label list';
  end if;
  execute replace(def,
    $old$class_name not in ('metal', 'trash', 'glass', 'paper', 'cardboard', 'plastic', 'biological')$old$,
    $new$class_name not in ('plastic', 'glass', 'metal', 'paper', 'food_waste', 'general_waste')$new$);

  def := pg_get_functiondef('public.get_home_stats'::regproc);
  if position($old$w.app_class not in ('trash', 'biological')$old$ in def) = 0 then
    raise exception 'get_home_stats does not contain the old reject list';
  end if;
  execute replace(replace(def,
    $old$w.app_class not in ('trash', 'biological')$old$,
    $new$w.app_class not in ('food_waste', 'general_waste')$new$),
    $old$Only classes that are not 'trash' or 'biological' (the reject labels).$old$,
    $new$Only classes that are not 'food_waste' or 'general_waste' (the reject labels).$new$);
end
$$;

-- 4. The bundled model: version 'v0' is now Dataset Lab run yolo11s-100ep-mixed-weighted-1 (6 labels) -----------
-- Measured on 1,361 test photos never trained on (466 Garbage Classification sample, 240 Malaysian Trash,
-- 319 Real-World Waste, 44 Household Waste, 292 MRS), PyTorch weights before the TFLite export. This is a mixed
-- 6-label test set, not comparable with the earlier 7-label 83.8%. On 1,397 Bower phone photos that neither model
-- had trained on (plastic, glass, metal and paper only) the new model scored 41.7% and the previous one 36.4%.
update public.model_versions
   set sha256     = '64c0f15121bcd74f8c654f60ef796f42559a02b1f5fa6a5af625e935945487e8',
       size_bytes = 37894297,
       metrics    = coalesce(metrics, '{}'::jsonb) || jsonb_build_object('model_size_bytes', 37894297),
       manifest   = jsonb_set(coalesce(manifest, '{}'::jsonb), '{output,shape}', '[1, 10, 3024]'::jsonb, true) || jsonb_build_object(
         'sha256', '64c0f15121bcd74f8c654f60ef796f42559a02b1f5fa6a5af625e935945487e8',
         'labels', jsonb_build_array('plastic', 'glass', 'metal', 'paper', 'food_waste', 'general_waste'),
         'architecture', 'yolo11s',
         'dataset_version', 'Dataset Lab run yolo11s-100ep-mixed-weighted-1 (YOLO11s, 100 epochs, 6 labels): Garbage Classification balanced sample, Malaysian Trash (x2), Real-World Waste 5-class, Household Waste piles (x3), MRS Waste; label decisions in ml/relabels as of 2026-11-19; test set fingerprint 4e422913b374e7e1',
         'accuracy_map50', 0.767,
         'accuracy_map50_95', 0.595,
         'per_class_map50', jsonb_build_object(
           'plastic', 0.686, 'glass', 0.868, 'metal', 0.894, 'paper', 0.838,
           'food_waste', 0.674, 'general_waste', 0.639),
         'accuracy_source', 'Dataset Lab run yolo11s-100ep-mixed-weighted-1: 1,361 test photos never trained on, PyTorch weights before TFLite export. Mixed 6-label test set: not comparable with the earlier 7-label 83.8%.',
         'epochs', 100,
         'replaced_model', jsonb_build_object(
           'architecture', 'yolo11s',
           'run', 'yolo11s-100ep-2',
           'labels', jsonb_build_array('metal', 'trash', 'glass', 'paper', 'cardboard', 'plastic', 'biological'),
           'sha256', 'c2e71748c82194b888a8203381a8c7198862a1f26376014cfb61e001a9c01d58',
           'size_bytes', 37895851,
           'accuracy_map50', 0.838,
           'accuracy_source', '1,860 test photos (1,617 Garbage Classification, 243 Malaysian Trash), 7 labels')),
       updated_at = now()
 where version = 'v0';

-- 5. Public statistics are rebuilt from the rewritten items.
select public.refresh_public_stats();

drop function public._six_label(text);
