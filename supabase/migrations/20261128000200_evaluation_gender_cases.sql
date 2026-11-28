-- Migration 20261128000200: an optional gender question on the feedback form, and twelve more black-box test cases for
-- functions the first forty did not cover (new ones start as "not_run").

alter table public.uat_responses add column if not exists gender text;
alter table public.uat_responses drop constraint if exists uat_responses_gender_check;
alter table public.uat_responses add constraint uat_responses_gender_check
  check (gender is null or gender in ('male', 'female', 'prefer_not_to_say'));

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

  insert into public.uat_responses (participant_code, role, gender, age_group, android_use, language, source, consent, tasks, acceptance, sus_app, sus_dashboard, liked, improve)
  values (
    left(trim(p ->> 'participant_code'), 20),
    p ->> 'role',
    nullif(p ->> 'gender', ''),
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

insert into public.test_cases (id, module, title, steps, input, expected, sort) values
  ('APP-17', 'Pickup', 'Cancel your own request', 'In My Requests open a pending request, tap Cancel Request and confirm', 'Pending request', 'Status Cancelled; it leaves the collector map', 162),
  ('APP-18', 'Pickup', 'Request again', 'Open a request that was not collected or expired, tap Request Again (choose a new time if asked)', 'Request marked Not Collected', 'Status returns to Pending and collectors can claim it again', 164),
  ('COL-09', 'Collect', 'Release a claimed pickup', 'Open a claimed pickup, tap Release Pickup and confirm', 'Claimed request', 'It returns to the map for other collectors', 242),
  ('COL-10', 'Collect', 'Open directions', 'Start a pickup, tap Navigate', 'Pickup in progress', 'A navigation app opens with the pickup as the destination', 244),
  ('PRO-03', 'Profile', 'Edit name and phone', 'Profile, change the display name and phone number, tap Save', 'New name and phone number', 'Message "Profile updated."; the new values remain after reopening the app', 272),
  ('PRO-04', 'Profile', 'Turn on Photo Backup and AI training', 'Profile, switch Photo Backup and AI Model Training on', 'Both switches on', 'Messages confirm each choice; both stay on after reopening the app', 274),
  ('PRO-05', 'Profile', 'Check for a detector update', 'Profile, tap Check for Detector Update', 'No newer model released', 'Message "You have the newest detector."', 276),
  ('PRO-06', 'Account', 'Sign out', 'Profile, tap Sign Out', 'Signed-in account', 'The sign-in screen opens; tabs cannot be reached without signing in', 278),
  ('PRO-07', 'Language', 'Switch the app language', 'Profile, choose Bahasa Melayu, close and reopen the app', 'Bahasa Melayu', 'The app text is in Bahasa Melayu and stays so after reopening', 282),
  ('PRO-08', 'Web links', 'Open the website from the app', 'Tap the Community Dashboard card on Home, then Give feedback in Profile', 'Website published and configured', 'The browser opens the dashboard and the feedback form in the app''s language', 284),
  ('WEB-09', 'Dashboard', 'Valid custom date range', 'Choose Custom range, pick dates at least 7 days apart, tap Show this range', 'Two-week range', 'Figures, map and charts follow the chosen dates', 322),
  ('ADM-04', 'Admin', 'Reject a dispute', 'Open Disputes, reject an open dispute', 'Open dispute with a valid proof photo', 'Pickup becomes Completed and the dispute shows as rejected', 392)
on conflict (id) do nothing;
