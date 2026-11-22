-- Migration 20261122000100: a private bucket that carries photos made in the admin app to a training run.
--
-- The admin app (Data page) packs photos that live on the admin's computer (their own photos, and photos people shared
-- from the app) into a zip, uploads it here and gives the Kaggle run a private link that works for 24 hours. This replaces
-- the old way, where the Kaggle notebook held Supabase keys and read the scans bucket itself. Only admins can touch it.
insert into storage.buckets (id, name, public, file_size_limit)
values ('training-data', 'training-data', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists training_data_admin_all on storage.objects;
create policy training_data_admin_all on storage.objects
  for all to authenticated
  using (bucket_id = 'training-data' and public.is_admin())
  with check (bucket_id = 'training-data' and public.is_admin());
