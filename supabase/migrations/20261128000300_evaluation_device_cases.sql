-- Migration 20261128000300: the phone model on the feedback form, a corrected test case (your own pickup has no claim
-- button) and a test case for notifications.

alter table public.uat_responses add column if not exists device_model text;
alter table public.uat_responses drop constraint if exists uat_responses_device_model_check;
alter table public.uat_responses add constraint uat_responses_device_model_check
  check (device_model is null or char_length(device_model) <= 60);

/** Validates and stores one form submission. Returns the new id. */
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

  insert into public.uat_responses (participant_code, role, gender, device_model, age_group, android_use, language, source, consent, tasks, acceptance, sus_app, sus_dashboard, liked, improve)
  values (
    left(trim(p ->> 'participant_code'), 20),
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

-- Only while the case has not been run, so a recorded result is never rewritten.
update public.test_cases
   set title = 'Your own request cannot be claimed',
       steps = 'Open the Collect tab and tap the pin of your own request',
       input = 'Own pending request',
       expected = 'No claim button; it shows "Your pickup is active and waiting for a collector."',
       updated_at = now()
 where id = 'COL-03' and status = 'not_run';

insert into public.test_cases (id, module, title, steps, input, expected, sort) values
  ('NTF-01', 'Notifications', 'Notification when a pickup is claimed', 'Allow notifications on the requester''s phone; claim the request with a second account; tap the notification', 'Pending request, two accounts', 'The requester gets a notification without an address, and tapping it opens that pickup', 396)
on conflict (id) do nothing;
