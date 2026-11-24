-- Migration 20261124000200: people can no longer insert feedback_samples rows directly.
--
-- The insert policy only checked scan ownership, so a user could insert a row for their own scan with
-- review_status = 'approved', training_opt_in = true or any label_tier. The app never inserts directly: it calls
-- public.upsert_feedback_sample (security definer, sets review_status 'pending'), then updates five bookkeeping
-- columns (migration 20261119000300). Dropping the policy leaves admins with feedback_samples_admin_all.
drop policy if exists feedback_samples_insert_own on public.feedback_samples;
