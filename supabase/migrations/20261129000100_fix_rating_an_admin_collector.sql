-- Migration 20261129000100: rating a collector who is an admin failed.
--
-- The guard from 20261007000200 rejected any write to a profile with is_admin = true unless the caller was an admin,
-- even when is_admin did not change. rate_and_confirm_pickup updates the collector's rating_avg and rating_count as
-- the requester, so confirming a pickup collected by an admin raised "only an existing admin may grant admin
-- privileges". Only creating an admin profile, or changing is_admin, is blocked now.
create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    if tg_op = 'INSERT' then
      if new.is_admin then
        raise exception 'only an existing admin may grant admin privileges';
      end if;
    elsif new.is_admin is distinct from old.is_admin then
      raise exception 'only an existing admin may change admin privileges';
    end if;
  end if;
  return new;
end;
$$;
