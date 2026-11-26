-- Migration 20261126000300: two broken features found by the 2026-11-26 audit.
--
-- 1. The admin marks rejected label edits as 'discarded', which the table did not allow, so rejecting a photo failed.
-- 2. The collector never received the resident's pickup note.

alter table public.label_feedback drop constraint label_feedback_feedback_type_check;
alter table public.label_feedback add constraint label_feedback_feedback_type_check
  check (feedback_type in ('confirm', 'change_label', 'remove', 'condition_change', 'collector_verification', 'discarded'));

create or replace function public.get_pickup_private_details_for_collector(p_request_id uuid, p_collector_user_id uuid)
returns jsonb language sql security definer set search_path = public, extensions as $$
  select jsonb_build_object(
    'longitude', extensions.st_x(private_details.exact_location)::double precision,
    'latitude', extensions.st_y(private_details.exact_location)::double precision,
    'unit_number', private_details.unit_number,
    'street', private_details.street,
    'landmark', private_details.landmark,
    'access_instructions', private_details.access_instructions,
    'pickup_note', private_details.pickup_note
  )
  from public.pickup_requests_public r
  join public.pickup_request_private_details private_details on private_details.request_id = r.id
  where r.id = p_request_id and r.collector_id = p_collector_user_id
    and r.status in ('accepted', 'in_progress');
$$;
revoke all on function public.get_pickup_private_details_for_collector(uuid, uuid) from public, anon, authenticated;
grant execute on function public.get_pickup_private_details_for_collector(uuid, uuid) to service_role;
