-- Migration 20261126000500: removes database objects nothing uses any more (2026-11-26 audit).
-- Apply only after the website that no longer reads public_stats_hotspots is the one deployed.

-- The hotspot table was filled every hour and never shown. Take it out of the refresh first.
do $do$
declare
  def text := replace(pg_get_functiondef('public.refresh_public_stats()'::regprocedure), chr(13), '');
  from_at int;
  to_at int;
begin
  if position('public_stats_hotspots' in def) = 0 then return; end if;
  def := replace(def, '  delete from public.public_stats_hotspots;' || chr(10), '');
  from_at := position('  insert into public.public_stats_hotspots' in def);
  to_at := position('  perform public.protect_public_stats();' in def);
  if from_at = 0 or to_at <= from_at then raise exception 'refresh_public_stats changed: hotspot block not found'; end if;
  def := substr(def, 1, from_at - 1) || substr(def, to_at);
  if position('public_stats_hotspots' in def) > 0 then raise exception 'refresh_public_stats still mentions the hotspot table'; end if;
  execute def;
end
$do$;
drop table if exists public.public_stats_hotspots;

-- Replaced by rate_and_confirm_pickup, which makes the rating compulsory.
drop function if exists public.confirm_pickup(uuid);
drop function if exists public.update_collector_count_match(uuid);

-- Columns nothing reads or writes.
alter table public.feedback_samples drop column if exists collector_count_match;
alter table public.label_feedback drop column if exists pickup_waste_item_id;
alter table public.model_versions drop column if exists model_card;
alter table public.model_versions drop column if exists rejection_reason;

select public.refresh_public_stats();
