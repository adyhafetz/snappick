-- Migration 20261124000600: rate_and_confirm_pickup locks the request row.
--
-- The definition from migration 20261105000300 is repeated unchanged except for 'for update' on the request lookup,
-- so two concurrent calls (or a call racing with a dispute or auto-complete) cannot both see 'awaiting_confirmation'.
CREATE OR REPLACE FUNCTION public.rate_and_confirm_pickup(p_request_id uuid, p_rating integer, p_feedback_note text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_actor uuid := auth.uid();
  v_collector_id uuid;
begin
  if v_actor is null then
    raise exception using errcode = '28000', message = 'AUTHENTICATION_REQUIRED';
  end if;

  if p_rating < 1 or p_rating > 5 then
    raise exception using errcode = '22023', message = 'INVALID_RATING_VALUE';
  end if;

  -- 1. Check pickup request
  select collector_id into v_collector_id
  from public.pickup_requests_public
  where id = p_request_id
    and requester_id = v_actor
    and status = 'awaiting_confirmation'
  for update;

  if v_collector_id is null then
    raise exception using errcode = 'P0001', message = 'REQUEST_NOT_CONFIRMABLE';
  end if;

  -- 2. Mark confirmed / completed
  update public.pickup_requests_public
  set
    status = 'completed',
    completed_at = now()
  where id = p_request_id;

  update public.pickup_proofs
  set requester_confirmed_at = now()
  where request_id = p_request_id
    and is_non_collection_evidence = false
    and requester_confirmed_at is null;

  -- 3. Insert or update rating
  insert into public.pickup_ratings (request_id, requester_id, collector_id, rating, feedback_note)
  values (p_request_id, v_actor, v_collector_id, p_rating, nullif(btrim(p_feedback_note), ''))
  on conflict (request_id, collector_id) do update
  set
    rating = excluded.rating,
    feedback_note = excluded.feedback_note;

  -- 4. Update collector rating stats
  update public.profiles
  set
    rating_avg = (
      select coalesce(round(avg(rating)::numeric, 2), 5.0)
      from public.pickup_ratings
      where collector_id = v_collector_id
    ),
    rating_count = (
      select count(*)
      from public.pickup_ratings
      where collector_id = v_collector_id
    )
  where id = v_collector_id;

  return jsonb_build_object(
    'success', true,
    'request_id', p_request_id,
    'status', 'completed',
    'rating', p_rating
  );
end;
$function$
;

revoke all on function public.rate_and_confirm_pickup(uuid, integer, text) from public, anon;
grant execute on function public.rate_and_confirm_pickup(uuid, integer, text) to authenticated;
