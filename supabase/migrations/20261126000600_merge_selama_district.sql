-- Migration 20261126000600: Perak has 12 districts. Selama is a sub-district (daerah kecil) of the district of Larut,
-- Matang and Selama, but the boundary source lists it separately, so the app showed 13. The two outlines are merged.
--
-- The source outlines do not meet exactly along their shared border: joining them leaves a few small gaps that belong to
-- no district. Only the outer ring is kept, so those gaps become part of the merged district.

do $$
declare
  keep uuid := (select id from public.perak_districts where slug = 'larut-dan-matang');
  gone uuid := (select id from public.perak_districts where slug = 'selama');
  merged extensions.geometry;
begin
  if gone is null then return; end if;
  if keep is null then raise exception 'merge: the Larut Dan Matang district is missing'; end if;
  select extensions.st_union(boundary) into merged from public.perak_districts where id in (keep, gone);
  if extensions.st_numgeometries(extensions.st_multi(merged)) <> 1 then
    raise exception 'merge: the two outlines do not join into one area';
  end if;
  update public.perak_districts
     set name = 'Larut, Matang dan Selama',
         slug = 'larut-matang-dan-selama',
         boundary = extensions.st_multi(extensions.st_makepolygon(extensions.st_exteriorring(extensions.st_geometryn(extensions.st_multi(merged), 1))))
   where id = keep;
  update public.pickup_requests_public set district_id = keep where district_id = gone;
  delete from public.perak_districts where id = gone;
end;
$$;

select public.refresh_public_stats();
