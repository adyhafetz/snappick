-- Only the scans of seeded accounts are touched.
-- Marks the seeded training scans the way the app intends: selected for upload, uploaded, in the upload queue.
-- The seeder cannot do this as a user: feedback_samples only lets users insert and read their own rows, so the app's own
-- update of these fields (selection_reason, upload_status) changes nothing for them. Run as the project owner here.
update public.feedback_samples f
   set selection_reason = case when f.label_tier = 'C' then 'corrected' else 'uncertain' end,
       upload_selected = true,
       upload_selected_at = s.created_at,
       daily_cap_date = s.created_at::date,
       upload_status = 'done'
  from public.scans s
 where s.id = f.scan_id and s.image_path is not null
   and s.user_id in (select id from auth.users where raw_app_meta_data ->> 'seeded' = 'true');

insert into public.scan_upload_queue (scan_id, user_id, status, attempts, last_attempt_at)
select s.id, s.user_id, 'done', 1, s.created_at
  from public.scans s
 where s.image_path is not null
   and s.user_id in (select id from auth.users where raw_app_meta_data ->> 'seeded' = 'true')
on conflict (scan_id) do update set status = 'done';
