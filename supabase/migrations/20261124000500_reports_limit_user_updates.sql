-- Migration 20261124000500: a reporter can file and read their own reports but not change them.
--
-- reports_own_or_admin was 'for all', so a reporter could set status to 'resolved' or 'dismissed'. Nothing in the
-- apps, scripts or functions uses public.reports yet. Admins keep full access.
drop policy if exists reports_own_or_admin on public.reports;

create policy reports_select_own_or_admin on public.reports
  for select to authenticated
  using (reporter_id = auth.uid() or public.is_admin());

create policy reports_insert_own on public.reports
  for insert to authenticated
  with check (reporter_id = auth.uid() and status = 'open' and resolved_at is null);

create policy reports_admin_all on public.reports
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());
