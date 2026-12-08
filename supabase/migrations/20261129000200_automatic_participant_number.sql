-- Migration 20261129000200: the feedback form no longer asks for a participant code. submit_uat_response gives each new
-- response the next free number (P01, P02, ...): one more than the highest existing P-number. A code sent by a client is
-- ignored. Responses already stored keep their codes.

create or replace function public.submit_uat_response(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_id uuid;
  sus_a smallint[];
  sus_d smallint[];
  next_no int;
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'invalid_response'; end if;
  -- A crude flood guard; the website also rate-limits each visitor.
  if (select count(*) from public.uat_responses where created_at > now() - interval '1 hour') >= 300 then
    raise exception 'too_many_responses';
  end if;
  if jsonb_typeof(p -> 'tasks') is distinct from 'array' or jsonb_array_length(p -> 'tasks') > 20 then raise exception 'invalid_tasks'; end if;
  if jsonb_typeof(p -> 'acceptance') is distinct from 'object' then raise exception 'invalid_acceptance'; end if;
  if jsonb_typeof(p -> 'sus_app') = 'array' then
    select array_agg(v::smallint order by o) into sus_a from jsonb_array_elements_text(p -> 'sus_app') with ordinality as t(v, o);
  end if;
  if jsonb_typeof(p -> 'sus_dashboard') = 'array' then
    select array_agg(v::smallint order by o) into sus_d from jsonb_array_elements_text(p -> 'sus_dashboard') with ordinality as t(v, o);
  end if;

  -- Two people submitting at the same moment must not get the same number.
  perform pg_advisory_xact_lock(hashtext('uat_participant_number'));
  select coalesce(max(substring(participant_code from '^P(\d+)$')::int), 0) + 1 into next_no from public.uat_responses;

  insert into public.uat_responses (participant_code, role, gender, device_model, age_group, android_use, language, source, consent, tasks, acceptance, sus_app, sus_dashboard, liked, improve)
  values (
    'P' || lpad(next_no::text, 2, '0'),
    p ->> 'role',
    nullif(p ->> 'gender', ''),
    nullif(left(trim(p ->> 'device_model'), 60), ''),
    nullif(p ->> 'age_group', ''),
    nullif(p ->> 'android_use', ''),
    coalesce(nullif(p ->> 'language', ''), 'en'),
    coalesce(nullif(p ->> 'source', ''), 'web'),
    coalesce((p ->> 'consent')::boolean, false),
    p -> 'tasks',
    p -> 'acceptance',
    sus_a,
    sus_d,
    nullif(left(trim(p ->> 'liked'), 1000), ''),
    nullif(left(trim(p ->> 'improve'), 1000), '')
  )
  returning id into new_id;
  return new_id;
end;
$$;

revoke all on function public.submit_uat_response(jsonb) from public;
grant execute on function public.submit_uat_response(jsonb) to anon, authenticated;
