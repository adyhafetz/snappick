-- Migration 20261126000200: privacy and security fixes from the 2026-11-26 audit.
--
-- 1. Turning Photo Backup or AI Model Training off now also withdraws the scans already saved.
-- 2. Proof photos cannot be replaced once submitted, nor deleted while the requester can still confirm or dispute.
-- 3. A collector can make at most 10 claims in 24 hours, and cannot claim again a request they released that day.
--    (Each claim reveals the exact address.)
-- 4. Public statistics no longer carry the household count of hidden districts, and a second district is hidden when the
--    statewide total minus the visible ones would give a hidden figure away.

-- 1. Consent -----------------------------------------------------------------------------------------------------------

create or replace function public.withdraw_scan_consent()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.image_storage_consent and not new.image_storage_consent then
    update public.scans set image_storage_consent = false where user_id = new.id and image_storage_consent;
  end if;
  if old.training_opt_in and not new.training_opt_in then
    update public.scans set training_opt_in = false where user_id = new.id and training_opt_in;
  end if;
  return new;
end;
$$;
revoke all on function public.withdraw_scan_consent() from public, anon, authenticated;

drop trigger if exists profiles_withdraw_scan_consent on public.profiles;
create trigger profiles_withdraw_scan_consent
  after update of image_storage_consent, training_opt_in on public.profiles
  for each row execute function public.withdraw_scan_consent();

-- A scan can never claim more consent than the profile gives at the moment it is written (the phone may be out of date).
create or replace function public.limit_scan_consent()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  p record;
begin
  select image_storage_consent, training_opt_in into p from public.profiles where id = new.user_id;
  new.image_storage_consent := new.image_storage_consent and coalesce(p.image_storage_consent, false);
  new.training_opt_in := new.training_opt_in and coalesce(p.training_opt_in, false);
  return new;
end;
$$;
revoke all on function public.limit_scan_consent() from public, anon, authenticated;

drop trigger if exists scans_limit_consent on public.scans;
create trigger scans_limit_consent
  before insert or update of image_storage_consent, training_opt_in on public.scans
  for each row execute function public.limit_scan_consent();

-- Scans saved before this migration, by people who have since switched sharing off.
update public.scans s
   set image_storage_consent = s.image_storage_consent and p.image_storage_consent,
       training_opt_in = s.training_opt_in and p.training_opt_in
  from public.profiles p
 where p.id = s.user_id
   and ((s.image_storage_consent and not p.image_storage_consent) or (s.training_opt_in and not p.training_opt_in));

-- 2. Proof photos ------------------------------------------------------------------------------------------------------

create or replace function public.proof_file_state(p_name text)
returns text language sql stable security definer set search_path = public as $$
  -- 'free': not submitted; 'submitted': part of a finished pickup; 'locked': the requester can still confirm or dispute.
  select case
    when exists (select 1 from public.pickup_proofs p join public.pickup_requests_public r on r.id = p.request_id
                  where p.storage_path = p_name and r.status in ('awaiting_confirmation', 'disputed')) then 'locked'
    when exists (select 1 from public.pickup_proofs p where p.storage_path = p_name) then 'submitted'
    else 'free'
  end
$$;
revoke all on function public.proof_file_state(text) from public, anon;
grant execute on function public.proof_file_state(text) to authenticated;

drop policy if exists proofs_objects_owner on storage.objects;
create policy proofs_objects_owner_read on storage.objects for select to authenticated
  using (bucket_id = 'proofs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy proofs_objects_owner_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'proofs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy proofs_objects_owner_update on storage.objects for update to authenticated
  using (bucket_id = 'proofs' and (storage.foldername(name))[1] = auth.uid()::text and public.proof_file_state(name) = 'free')
  with check (bucket_id = 'proofs' and (storage.foldername(name))[1] = auth.uid()::text and public.proof_file_state(name) = 'free');
-- Deleting stays possible after a pickup is finished, so account deletion can remove the person's files.
create policy proofs_objects_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'proofs' and (storage.foldername(name))[1] = auth.uid()::text and public.proof_file_state(name) <> 'locked');

-- 3. Claim limits ------------------------------------------------------------------------------------------------------

create table if not exists public.pickup_claim_log (
  id bigint generated always as identity primary key,
  collector_id uuid not null references auth.users (id) on delete cascade,
  request_id uuid not null references public.pickup_requests_public (id) on delete cascade,
  claimed_at timestamptz not null default now()
);
create index if not exists pickup_claim_log_collector_idx on public.pickup_claim_log (collector_id, claimed_at);
alter table public.pickup_claim_log enable row level security;
revoke all on table public.pickup_claim_log from public, anon, authenticated;

create or replace function public.claim_pickup_request(request_id uuid)
returns table (id uuid, status public.pickup_request_status)
language plpgsql security definer set search_path = public, extensions as $$
declare
  collector uuid := auth.uid();
  target public.pickup_requests_public%rowtype;
  active_count integer;
begin
  if collector is null then raise exception using errcode = '28000', message = 'AUTHENTICATION_REQUIRED'; end if;
  perform pg_advisory_xact_lock(hashtextextended(collector::text, 0));
  select r.* into target from public.pickup_requests_public r where r.id = claim_pickup_request.request_id for update;
  if not found then raise exception using errcode = 'P0001', message = 'REQUEST_UNAVAILABLE'; end if;
  if target.requester_id = collector then raise exception using errcode = 'P0001', message = 'CANNOT_CLAIM_OWN_REQUEST'; end if;
  if target.status <> 'pending' then
    if target.status = 'accepted' or target.status = 'in_progress' then raise exception using errcode = 'P0001', message = 'REQUEST_ALREADY_CLAIMED';
    elsif target.status = 'cancelled' then raise exception using errcode = 'P0001', message = 'REQUEST_CANCELLED';
    elsif target.status = 'expired' or target.pickup_window_end <= now() then raise exception using errcode = 'P0001', message = 'REQUEST_EXPIRED';
    else raise exception using errcode = 'P0001', message = 'REQUEST_UNAVAILABLE'; end if;
  end if;
  select count(*) into active_count from public.pickup_requests_public r
   where r.collector_id = collector and r.status in ('accepted', 'in_progress');
  if active_count >= 3 then raise exception using errcode = 'P0001', message = 'ACTIVE_CLAIM_LIMIT_REACHED'; end if;
  if exists (select 1 from public.pickup_claim_log l
              where l.collector_id = collector and l.request_id = target.id and l.claimed_at > now() - interval '24 hours') then
    raise exception using errcode = 'P0001', message = 'CLAIM_REPEAT_BLOCKED';
  end if;
  if (select count(*) from public.pickup_claim_log l
       where l.collector_id = collector and l.claimed_at > now() - interval '24 hours') >= 10 then
    raise exception using errcode = 'P0001', message = 'CLAIM_RATE_LIMITED';
  end if;
  update public.pickup_requests_public r set collector_id = collector, status = 'accepted', claimed_at = now()
   where r.id = target.id and r.status = 'pending' and r.pickup_window_end > now()
   returning r.id, r.status into id, status;
  if not found then raise exception using errcode = 'P0001', message = 'REQUEST_EXPIRED'; end if;
  insert into public.pickup_claim_log (collector_id, request_id) values (collector, target.id);
  return next;
end;
$$;
revoke all on function public.claim_pickup_request(uuid) from public, anon;
grant execute on function public.claim_pickup_request(uuid) to authenticated;

-- 4. Public statistics -------------------------------------------------------------------------------------------------

-- Which districts to hide, given the household count of every district in one period. Districts under 5 are always hidden.
-- If those hidden ones could still be worked out from the statewide total (only one of them, or fewer than 5 households
-- together), the next smallest districts are hidden too until that is no longer true.
create or replace function public.stats_hidden_districts(p_keys text[], p_households integer[])
returns text[] language sql immutable set search_path = public as $$
  with d as (
    select k, h,
           row_number() over (order by h, k) as rn,
           sum(h) over (order by h, k rows between unbounded preceding and current row) as running,
           count(*) filter (where h < 5) over () as small,
           count(*) over () as total
    from unnest(p_keys, p_households) as u(k, h)
  ), cut as (
    select case when max(small) = 0 then 0
                else coalesce(min(rn) filter (where rn >= greatest(small, 2) and running >= 5), max(total)) end as n
    from d
  )
  select coalesce(array_agg(d.k), array[]::text[]) from d, cut where d.rn <= cut.n
$$;
revoke all on function public.stats_hidden_districts(text[], integer[]) from public, anon, authenticated;

-- Applied after each refresh of the snapshot tables.
create or replace function public.protect_public_stats()
returns void language plpgsql security definer set search_path = public as $$
declare
  g record;
  hidden text[];
begin
  for g in select period, array_agg(district_key) as keys, array_agg(households) as households
             from public.public_stats_period where district_key <> 'state' group by period loop
    hidden := public.stats_hidden_districts(g.keys, g.households);
    update public.public_stats_period p
       set requested = null, completed = null, unclaimed = null, items_recycled = null, median_claim_hours = null, suppressed = true
     where p.period = g.period and p.district_key = any(hidden);
  end loop;
  for g in select month, array_agg(district_key) as keys, array_agg(households) as households
             from public.public_stats_monthly where district_key <> 'state' group by month loop
    hidden := public.stats_hidden_districts(g.keys, g.households);
    update public.public_stats_monthly m
       set requested = null, completed = null, unclaimed = null, suppressed = true
     where m.month = g.month and m.district_key = any(hidden);
  end loop;
  delete from public.public_stats_materials x using public.public_stats_period p
   where p.period = x.period and p.district_key = x.district_key and p.suppressed;
  update public.public_stats_period set households = 0 where suppressed;
  update public.public_stats_monthly set households = 0 where suppressed;
end;
$$;
revoke all on function public.protect_public_stats() from public, anon, authenticated;

-- refresh_public_stats calls the protection as its last step before recording the snapshot hash. The function body is
-- long and unchanged otherwise, so it is edited in place from its current definition.
do $do$
declare
  def text := pg_get_functiondef('public.refresh_public_stats()'::regprocedure);
  marker constant text := 'insert into public.public_meta';
begin
  if position('protect_public_stats' in def) = 0 then
    if position(marker in def) = 0 then raise exception 'refresh_public_stats changed: marker not found'; end if;
    execute replace(def, marker, 'perform public.protect_public_stats();' || chr(10) || '  ' || marker);
  end if;
end
$do$;

-- The same rule for a chosen date range.
do $do$
declare
  def text := replace(pg_get_functiondef('public.get_public_range_stats(date,date)'::regprocedure), chr(13), '');
  step text;
begin
  if position('stats_hidden_districts' in def) > 0 then return; end if;

  step := def;
  def := replace(def, '  ), it as (', $new$  ), hidden as (
    select public.stats_hidden_districts(array_agg(dk), array_agg(households)) as keys from agg where dk <> 'state'
  ), shown as (
    select a.*, (a.households < 5 or a.dk = any(coalesce((select keys from hidden), array[]::text[]))) as hide from agg a
  ), it as ($new$);
  if def = step then raise exception 'get_public_range_stats changed: items step not found'; end if;

  step := def;
  def := replace(def, 'case when a.households >= 5 then', 'case when not a.hide then');
  def := replace(def, $old$'households', a.households,$old$, $new$'households', case when not a.hide then a.households else 0 end,$new$);
  def := replace(def, $old$'suppressed', a.households < 5))$old$, $new$'suppressed', a.hide))$new$);
  def := replace(def, 'from agg a left join itt t on t.dk = a.dk', 'from shown a left join itt t on t.dk = a.dk');
  def := replace(def, 'from it i join agg a on a.dk = i.dk and a.households >= 5', 'from it i join shown a on a.dk = i.dk and not a.hide');
  if position('a.households >= 5' in def) > 0 or position('from shown a left join' in def) = 0 or position('join shown a on' in def) = 0 then
    raise exception 'get_public_range_stats changed: replacement incomplete';
  end if;
  execute def;
end
$do$;

select public.refresh_public_stats();
