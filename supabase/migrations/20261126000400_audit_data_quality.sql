-- Migration 20261126000400: data quality and reliability fixes from the 2026-11-26 audit.
--
-- 1. The phone cannot ask for a photo to be kept longer than 90 days.
-- 2. The exact address is given to a collector only after the pickup has started (the app already waited; the server did not).
-- 3. "Not collected" in the public figures means expired or not collected by the collector. Requests a resident cancelled
--    are no longer counted as such, and failed collections no longer disappear.
-- 4. A daily job asks the purge-expired edge function to delete photos past their retention date.

-- 1. Retention period --------------------------------------------------------------------------------------------------

create or replace function public.limit_scan_retention()
returns trigger language plpgsql set search_path = public as $$
begin
  new.retention_date := least(greatest(new.retention_date, now() + interval '1 day'), now() + interval '90 days');
  return new;
end;
$$;
revoke all on function public.limit_scan_retention() from public, anon, authenticated;

drop trigger if exists scans_limit_retention on public.scans;
create trigger scans_limit_retention
  before insert or update of retention_date on public.scans
  for each row execute function public.limit_scan_retention();

-- 2. Address only after the start --------------------------------------------------------------------------------------

create or replace function public.get_pickup_private_details_for_collector(p_request_id uuid, p_collector_user_id uuid)
returns jsonb language sql security definer set search_path = public, extensions as $$
  select jsonb_build_object(
    'longitude', extensions.st_x(private_details.exact_location)::double precision,
    'latitude', extensions.st_y(private_details.exact_location)::double precision,
    'unit_number', private_details.unit_number,
    'street', private_details.street,
    'landmark', private_details.landmark,
    'access_instructions', private_details.access_instructions,
    'pickup_note', private_details.pickup_note
  )
  from public.pickup_requests_public r
  join public.pickup_request_private_details private_details on private_details.request_id = r.id
  where r.id = p_request_id and r.collector_id = p_collector_user_id
    and r.status = 'in_progress';
$$;
revoke all on function public.get_pickup_private_details_for_collector(uuid, uuid) from public, anon, authenticated;
grant execute on function public.get_pickup_private_details_for_collector(uuid, uuid) to service_role;

-- 3. What "not collected" counts ---------------------------------------------------------------------------------------

do $do$
declare
  target regprocedure;
  def text;
  old constant text := $$status in ('cancelled', 'expired')$$;
begin
  foreach target in array array['public.refresh_public_stats()'::regprocedure, 'public.get_public_range_stats(date,date)'::regprocedure] loop
    def := pg_get_functiondef(target);
    -- The list of finished statuses ('completed', 'not_collected', 'cancelled', 'expired') is a different text and stays.
    if position(old in def) = 0 then
      if position($$status in ('expired', 'not_collected')$$ in def) > 0 then continue; end if;
      raise exception '% changed: the status filter was not found', target;
    end if;
    execute replace(def, old, $$status in ('expired', 'not_collected')$$);
  end loop;
end
$do$;

-- 4. Retention ---------------------------------------------------------------------------------------------------------

-- Files whose retention period is over. Proof photos of a pickup that is still open to confirmation or dispute stay.
create or replace function public.list_expired_files(p_limit integer default 200)
returns table (kind text, record_id uuid, bucket text, path text)
language sql stable security definer set search_path = public as $$
  (select 'scan'::text, s.id, 'scans'::text, s.image_path
     from public.scans s
    where s.image_path is not null and s.retention_date < now())
  union all
  (select 'proof'::text, p.id, 'proofs'::text, p.storage_path
     from public.pickup_proofs p
     join public.pickup_requests_public r on r.id = p.request_id
    where p.retention_until < now() and r.status not in ('accepted', 'in_progress', 'awaiting_confirmation', 'disputed'))
  limit greatest(1, least(p_limit, 1000))
$$;
revoke all on function public.list_expired_files(integer) from public, anon, authenticated;
grant execute on function public.list_expired_files(integer) to service_role;

-- Called after the files are gone from storage.
create or replace function public.mark_files_purged(p_scan_ids uuid[], p_proof_ids uuid[])
returns void language sql security definer set search_path = public as $$
  update public.scans set image_path = null where id = any(p_scan_ids);
  delete from public.pickup_proofs where id = any(p_proof_ids);
$$;
revoke all on function public.mark_files_purged(uuid[], uuid[]) from public, anon, authenticated;
grant execute on function public.mark_files_purged(uuid[], uuid[]) to service_role;

-- Same secrets as the pickup notifications (Vault): the project address, the anon key and the server-only notify secret.
create or replace function public.request_file_purge()
returns void language plpgsql security definer set search_path = public, extensions as $$
declare
  endpoint text;
  anon_key text;
  secret text;
begin
  select decrypted_secret into endpoint from vault.decrypted_secrets where name = 'app.supabase_url' limit 1;
  select decrypted_secret into anon_key from vault.decrypted_secrets where name = 'app.supabase_anon_key' limit 1;
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'app.notify_secret' limit 1;
  if endpoint is null or anon_key is null or secret is null then
    raise warning 'request_file_purge: Vault secrets are missing';
    return;
  end if;
  perform net.http_post(
    url := endpoint || '/functions/v1/purge-expired',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || anon_key, 'x-notify-secret', secret),
    body := '{}'::jsonb);
end;
$$;
revoke all on function public.request_file_purge() from public, anon, authenticated;

select cron.schedule('purge-expired-files', '30 19 * * *', 'select public.request_file_purge();');  -- 03:30 in Malaysia

select public.refresh_public_stats();
