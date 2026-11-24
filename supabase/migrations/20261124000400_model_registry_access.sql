-- Migration 20261124000400: tighter access to the model registry.
--
-- 1. get_eligible_model_for_user and compute_user_rollout_bucket were executable by PUBLIC and anon. The app calls
--    get_eligible_model_for_user only when signed in (apps/mobile/src/lib/detector/manager.ts); the bucket function is
--    only called from inside it. Both stay available to authenticated and service_role.
-- 2. model_versions_authenticated_select exposed 'candidate' models to every signed-in user. No app code reads
--    model_versions directly, so candidates are limited to admins (model_versions_admin_all already covers them).
revoke all on function public.compute_user_rollout_bucket(uuid) from public, anon;
grant execute on function public.compute_user_rollout_bucket(uuid) to authenticated, service_role;

revoke all on function public.get_eligible_model_for_user(uuid) from public, anon;
grant execute on function public.get_eligible_model_for_user(uuid) to authenticated, service_role;

drop policy if exists model_versions_authenticated_select on public.model_versions;
create policy model_versions_authenticated_select on public.model_versions
  for select to authenticated
  using (status in ('approved', 'rolling_out', 'stable'));
