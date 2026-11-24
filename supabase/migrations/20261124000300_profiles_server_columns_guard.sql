-- Migration 20261124000300: people can change only their own editable profile columns.
--
-- profiles_update_own allowed any column, so a user could set their own rating_avg / rating_count. Column privileges
-- now limit what the 'authenticated' role can write. rating_avg and rating_count are written only by security definer
-- functions (rate_and_confirm_pickup, refresh_collector_rating), which run as the function owner and are not affected.
-- is_admin is also outside the grant (it was already guarded by the profiles_prevent_privilege_escalation trigger,
-- which stays); admin tooling that changes it must use the service role or SQL. The set_updated_at trigger still
-- maintains updated_at. The columns match ProfileUpdate in apps/mobile/src/providers/AuthProvider.tsx.
-- anon also holds Supabase's default table-wide write grants here. No policy lets anon write (auth.uid() is null), but
-- the grants are not needed, so they go too.
revoke insert, update on public.profiles from anon;

revoke update on public.profiles from authenticated;
grant update (
  display_name, phone,
  image_storage_consent, image_storage_consent_at, image_storage_consent_version,
  community_pickup_safety_acknowledged, community_pickup_safety_acknowledged_at, community_pickup_safety_acknowledged_version,
  training_opt_in, training_opt_in_at
) on public.profiles to authenticated;

-- New rows are created by handle_new_user (security definer). A direct insert may only set the same safe columns.
revoke insert on public.profiles from authenticated;
grant insert (
  id, display_name, phone,
  image_storage_consent, image_storage_consent_at, image_storage_consent_version,
  community_pickup_safety_acknowledged, community_pickup_safety_acknowledged_at, community_pickup_safety_acknowledged_version,
  training_opt_in, training_opt_in_at
) on public.profiles to authenticated;
