-- Migration 20261119000300: let people update the upload bookkeeping of their own feedback samples.
--
-- After a scan the phone updates its own feedback_samples row (selection_reason, upload_selected, upload_selected_at,
-- daily_cap_date) and, after the photo is uploaded, upload_status. Row level security only allowed insert and select for
-- people, so those updates changed nothing and no error showed: the selection reason, the upload state and the daily
-- upload cap were never recorded. Found on 2026-11-19 while seeding demo data.
--
-- Only those five columns can be updated, and only on rows of the person's own scans. review_status, label_tier,
-- collector_count_match and training_opt_in stay out of reach, so nobody can approve their own sample for training.
-- Admins keep their existing full-access policy.
revoke update on public.feedback_samples from authenticated;
grant update (selection_reason, upload_selected, upload_selected_at, daily_cap_date, upload_status)
  on public.feedback_samples to authenticated;

create policy feedback_samples_update_own on public.feedback_samples
  for update to authenticated
  using (exists (select 1 from public.scans s where s.id = feedback_samples.scan_id and s.user_id = auth.uid()))
  with check (exists (select 1 from public.scans s where s.id = feedback_samples.scan_id and s.user_id = auth.uid()));
