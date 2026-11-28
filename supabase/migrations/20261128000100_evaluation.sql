-- Migration 20261128000100: evaluation records for FYP objective (c).
--
-- 1. uat_responses: one row per User Acceptance Testing participant, from the public bilingual form at /feedback on
--    the website. Anonymous: a participant code, never a name, email or address. Anyone may submit through
--    submit_uat_response(); only admins can read or delete. It is not part of the public statistics.
-- 2. test_cases: the black-box test plan with its latest result, kept and edited by admins in the admin Evaluation
--    section. Seeded with the initial cases below (all "not_run").

-- 1. UAT + SUS responses ---------------------------------------------------------------------------------------------
create table if not exists public.uat_responses (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  participant_code text not null check (char_length(participant_code) between 1 and 20),
  role text not null check (role in ('resident', 'collector', 'dashboard_viewer')),
  age_group text check (age_group in ('under_18', '18_24', '25_34', '35_44', '45_54', '55_plus')),
  android_use text check (android_use in ('daily', 'weekly', 'rarely')),
  language text not null default 'en' check (language in ('en', 'ms')),
  source text not null default 'web' check (source in ('web', 'app')),
  consent boolean not null check (consent),
  tasks jsonb not null default '[]'::jsonb check (jsonb_typeof(tasks) = 'array'),
  acceptance jsonb not null default '{}'::jsonb check (jsonb_typeof(acceptance) = 'object'),
  sus_app smallint[] check (sus_app is null or (array_length(sus_app, 1) = 10 and 1 <= all (sus_app) and 5 >= all (sus_app))),
  sus_dashboard smallint[] check (sus_dashboard is null or (array_length(sus_dashboard, 1) = 10 and 1 <= all (sus_dashboard) and 5 >= all (sus_dashboard))),
  liked text check (liked is null or char_length(liked) <= 1000),
  improve text check (improve is null or char_length(improve) <= 1000),
  check (sus_app is not null or sus_dashboard is not null)
);

alter table public.uat_responses enable row level security;
revoke all on public.uat_responses from anon, authenticated;
grant select, delete on public.uat_responses to authenticated;

drop policy if exists uat_responses_admin_read on public.uat_responses;
create policy uat_responses_admin_read on public.uat_responses for select to authenticated using (public.is_admin());
drop policy if exists uat_responses_admin_delete on public.uat_responses;
create policy uat_responses_admin_delete on public.uat_responses for delete to authenticated using (public.is_admin());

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

  insert into public.uat_responses (participant_code, role, age_group, android_use, language, source, consent, tasks, acceptance, sus_app, sus_dashboard, liked, improve)
  values (
    left(trim(p ->> 'participant_code'), 20),
    p ->> 'role',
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

-- 2. Black-box test cases --------------------------------------------------------------------------------------------
create table if not exists public.test_cases (
  id text primary key check (id ~ '^[A-Z]{2,6}-[0-9]{2,3}$'),
  module text not null,
  title text not null,
  steps text not null default '',
  input text not null default '',
  expected text not null,
  actual text not null default '',
  status text not null default 'not_run' check (status in ('not_run', 'pass', 'fail', 'blocked')),
  tested_on date,
  tester text check (tester is null or char_length(tester) <= 40),
  sort integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.test_cases enable row level security;
revoke all on public.test_cases from anon, authenticated;
grant select, insert, update, delete on public.test_cases to authenticated;

drop policy if exists test_cases_admin_all on public.test_cases;
create policy test_cases_admin_all on public.test_cases for all to authenticated using (public.is_admin()) with check (public.is_admin());

insert into public.test_cases (id, module, title, steps, input, expected, sort) values
  ('APP-01', 'Account', 'Sign up with email', 'Open the app, tap Sign up, enter an email and password', 'New email, 8-character password', 'Account is created and the consent screens open', 10),
  ('APP-02', 'Account', 'Sign in with a wrong password', 'Enter a known email and a wrong password', 'Wrong password', 'Message "The email or password is incorrect."; no sign-in', 20),
  ('APP-03', 'Account', 'Sign in with Google', 'Tap Continue with Google and choose an account', 'Google account', 'Signed in and Home opens', 30),
  ('APP-04', 'Consent', 'Keep photos on the phone', 'On Photo Backup choose Keep Photos on My Phone', 'Choice: off', 'App continues; Profile shows Photo Backup off', 40),
  ('APP-05', 'Scan', 'Scan a recyclable item', 'Scan a plastic bottle with the camera', 'Photo of a plastic bottle', 'A box and the label Plastic, marked Recyclable', 50),
  ('APP-06', 'Scan', 'Scan general waste', 'Scan a snack wrapper', 'Photo of a snack wrapper', 'Labelled General waste, Not recyclable', 60),
  ('APP-07', 'Scan', 'Scan from the gallery', 'Open Gallery and pick a photo', 'Gallery photo', 'Detections are shown for the picked photo', 70),
  ('APP-08', 'Scan', 'Scan offline', 'Turn on airplane mode, scan an item', 'No connection', 'Detection still works; the scan is saved later', 80),
  ('APP-09', 'Scan', 'Correct a detection', 'Tap edit on an item and choose another material', 'Change Plastic to Paper', 'Item shows Paper; the correction is saved with the scan', 90),
  ('APP-10', 'Scan', 'Low-confidence item', 'Scan an unclear item', 'Blurry photo', 'Item is marked Low confidence and needs a tap to confirm', 100),
  ('APP-11', 'Guide', 'Preparation guide', 'Continue from a plastic result', 'Plastic item', 'Guide shows Empty it, Squash it, Bag it together', 110),
  ('APP-12', 'Pickup', 'Request without a pin', 'Fill the address but do not move the map', 'No pin chosen', 'Submit is disabled with "Move the map so the pin is on your house"', 120),
  ('APP-13', 'Pickup', 'Request outside Perak', 'Move the pin outside Perak', 'Pin in Selangor', 'Message that the point is outside the Perak service area', 130),
  ('APP-14', 'Pickup', 'Request a pickup', 'Fill address, choose a day and slot, submit', 'Valid address in Kinta', 'Request is Pending and appears in My Requests', 140),
  ('APP-15', 'Pickup', 'Sixth open request', 'Submit a request while 5 are open', '5 open requests', 'Message "You already have 5 open pickups"', 150),
  ('APP-16', 'Pickup', 'Request while offline', 'Turn off the connection and submit', 'No connection', 'Message "Connect to submit pickup"; nothing is sent', 160),
  ('COL-01', 'Collect', 'See open pickups', 'Open the Collect tab', 'Open requests exist', 'Pins show the area only, never an address', 170),
  ('COL-02', 'Collect', 'Claim a pickup', 'Tap a pin, Claim Pickup', 'Pending request by another user', 'Status Claimed; it appears in Claimed Pickups', 180),
  ('COL-03', 'Collect', 'Claim your own request', 'Tap your own pin and claim', 'Own request', 'Refused with "cannot claim your own request"', 190),
  ('COL-04', 'Collect', 'Fourth active job', 'Claim a job while holding 3', '3 active jobs', 'Refused: already collecting 3 pickups', 200),
  ('COL-05', 'Collect', 'Address after start', 'Claim, then Start Pickup', 'Claimed request', 'Address appears only after Start Pickup', 210),
  ('COL-06', 'Collect', 'Old proof photo', 'Attach a photo older than 12 hours', 'Old gallery photo', 'Refused: take a new photo', 220),
  ('COL-07', 'Collect', 'Complete with proof', 'Attach a new photo, Complete Pickup', 'Fresh photo', 'Status Waiting for Confirmation', 230),
  ('COL-08', 'Collect', 'Could not collect', 'Tap Couldn''t Collect, choose a reason', 'Reason: missing', 'Pickup ends as Not collected with the reason', 240),
  ('CON-01', 'Confirm', 'Confirm and rate', 'As requester open the pickup, Confirm Collection, 5 stars', '5 stars', 'Status Completed; collector rating updates', 250),
  ('CON-02', 'Confirm', 'Report an issue', 'Tap Report Issue and submit', 'Reason text', 'Status Disputed; it appears in admin Disputes', 260),
  ('PRO-01', 'Profile', 'Turn off Photo Backup', 'Profile, switch Photo Backup off', 'Switch off', 'Notice "New photos stay on this phone"', 270),
  ('PRO-02', 'Profile', 'Delete account', 'Profile, Delete Account, confirm', 'Test account', 'Photos removed, account deleted, signed out', 280),
  ('BOT-01', 'SnapBot', 'Ask about bottle caps', 'Open SnapBot, ask "Do plastic bottles need caps removed?"', 'Question', 'Plain-text answer: caps can stay on', 290),
  ('WEB-01', 'Dashboard', 'Open the dashboard', 'Open /dashboard', 'None', 'Key numbers, map and charts load; hidden figures say not enough data', 300),
  ('WEB-02', 'Dashboard', 'Filter by district', 'Choose a district', 'Kinta', 'All cards and the map follow Kinta', 310),
  ('WEB-03', 'Dashboard', 'Custom date range', 'Pick a range shorter than 7 days', '3-day range', 'Refused: at least 7 days', 320),
  ('WEB-04', 'Dashboard', 'Card explanation', 'Tap "?" on a card', 'Any card', 'SnapBot explains the card from the shown figures', 330),
  ('WEB-05', 'Dashboard', 'Preview report', 'Tap Preview report', 'Whole state, 90 days', 'A PDF report opens', 340),
  ('WEB-06', 'Website', 'Switch language', 'Tap the language switch', 'Bahasa Melayu', 'Page text changes to Bahasa Melayu and stays after reload', 350),
  ('WEB-07', 'Feedback', 'Submit the UAT form', 'Fill /feedback with consent and all SUS answers', 'Complete form', 'Thank-you message; the response appears in admin Evaluation', 360),
  ('WEB-08', 'Feedback', 'Submit without consent', 'Leave consent unticked and submit', 'No consent', 'Form is not sent and asks for consent', 370),
  ('ADM-01', 'Admin', 'Non-admin sign-in', 'Sign in to the admin with a normal account', 'Non-admin account', 'Access denied and signed out', 380),
  ('ADM-02', 'Admin', 'Resolve a dispute', 'Open Disputes, uphold one', 'Open dispute', 'Pickup becomes Not collected; 1-star rating recorded', 390),
  ('ADM-03', 'Admin', 'Release a model', 'Release, set a candidate to Use', 'Candidate model', 'It becomes the live model; the app downloads it', 400)
on conflict (id) do nothing;
