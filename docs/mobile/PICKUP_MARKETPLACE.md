# Pickup marketplace

**Covers:** how a resident requests a pickup, how a collector finds and claims it, how a pickup moves through its states (request, claim, start, proof, confirm and rate, dispute, expiry, request again), what each side can see, and the privacy rules around addresses, coordinates and proof photos.
**Does not cover:** the database tables, policies and cron jobs behind it ([../architecture/DATABASE.md](../architecture/DATABASE.md), [../architecture/BACKEND_AND_SECURITY.md](../architecture/BACKEND_AND_SECURITY.md)), how an admin resolves a dispute ([../admin/DETECTOR_WORKFLOW.md](../admin/DETECTOR_WORKFLOW.md) lists the admin pages), or detection ([SCANNER_AND_DETECTOR.md](./SCANNER_AND_DETECTOR.md)).

Source: `apps/mobile/src/components/pickup/*`, `apps/mobile/src/lib/pickup/*`, `app/(tabs)/activity.tsx`, `app/(tabs)/collect.tsx`, `app/pickup/[id].tsx`; the status rules were checked against `supabase/migrations/20261018000100`, `…000200`, `…000300`, `20261112000100` and `20261124000600`. The system diagrams are in [../architecture/DATA_FLOWS.md](../architecture/DATA_FLOWS.md).

## Roles

There is one kind of account. A person is a **requester** for pickups they asked for and a **collector** for pickups they claimed; the pickup details screen works out which by trying the `my_claimed_pickups` view first and then `my_pickup_requests`. Only collectors are rated, and only by the requester when the requester confirms.

Only **clean, recyclable** items (plastic, glass, metal, paper, found eligible by the rules in `lib/detector/rules.ts`) can be requested. Food waste and general waste are shown a disposal guide only. Batteries, bulbs, e-waste, chemicals and sharp objects are never collected ("hazards remain manual safety declarations").

## The pickup states

```mermaid
stateDiagram-v2
  [*] --> pending: Requester creates the request
  pending --> accepted: Collector claims it
  pending --> cancelled: Requester cancels
  pending --> expired: Pickup window ends unclaimed
  accepted --> pending: Collector releases it, or no start within 24 hours
  accepted --> in_progress: Collector starts the pickup
  accepted --> expired: Pickup window ends
  in_progress --> awaiting_confirmation: Collector submits proof of collection
  in_progress --> not_collected: Collector reports it could not collect, or 12 hours after the window with no proof
  awaiting_confirmation --> completed: Requester rates and confirms, or 48 hours pass
  awaiting_confirmation --> disputed: Requester raises a dispute in time
  disputed --> not_collected: Admin upholds the dispute
  disputed --> completed: Admin rejects or closes the dispute
  not_collected --> pending: Requester presses Request Again
  expired --> pending: Requester presses Request Again
  completed --> [*]
  cancelled --> [*]
```

Each arrow is a database function the app calls (or a scheduled job); the database, not the app, enforces who may do what and when.

| Step | Who | App call (RPC) | Rules the database enforces |
|---|---|---|---|
| Create | Requester | `create_pickup_request` | At most **5 open requests** per requester. The address and exact coordinates go to the private table only. |
| Cancel | Requester | `cancel_pickup_request` | Only while `pending`. |
| Claim | Collector | `claim_pickup_request` | Not your own request; at most **3 active claims** (accepted or in progress) per collector; the request must still be pending and its window not over. At most **10 claims in 24 hours**, and a request you released cannot be claimed again for 24 hours (each claim reveals the address). |
| Release | Collector | `release_pickup_request` | Only while `accepted`; the request goes back to `pending`. |
| Start | Collector | `start_pickup` | Only your own claim, claimed within the last 24 hours, window not over. |
| Submit proof | Collector | `submit_collection` | A proof file must exist in storage (at least 1 KB), be a JPEG and have been captured within the last **12 hours**. |
| Confirm and rate | Requester | `rate_and_confirm_pickup` | Confirms only by giving a 1 to 5 star rating. |
| Dispute | Requester | `raise_dispute` | Only while `awaiting_confirmation` and before the confirmation deadline; a reason of 1 to 500 characters. |
| Request Again | Requester | `relist_pickup` | Only `not_collected` or `expired`; the previous collector's results are cleared; the 5-open-request limit applies. |

Scheduled jobs (`pg_cron`, every 15 minutes; see [../architecture/BACKEND_AND_SECURITY.md](../architecture/BACKEND_AND_SECURITY.md)): an unstarted claim returns to `pending` after 24 hours; a pickup left in `awaiting_confirmation` completes automatically 48 hours after the proof was submitted unless a dispute is open; a pending or accepted request whose window ended becomes `expired`; an `in_progress` pickup still open 12 hours after its window ended becomes `not_collected` with reason `collector_timeout`.

When an admin **upholds** a dispute the request becomes `not_collected` and the collector receives a 1-star rating; every resolution is written to `audit_log`.

## Requesting a pickup (Scan tab, Schedule step)

The requester gets here from the guide's **Choose a Pickup Time** button (`components/pickup/PickupRequestSection.tsx`). The form needs:

1. **A place.** A map pin. The request can only be sent after the person has placed the pin (moved the map or used their location) or it was restored from their last request; the last address and pin are kept on the phone separately for each account (default start near Perak; **Use my location** asks for location permission and moves the pin; a reverse-geocoded street name may pre-fill the street). The app asks the server which **district** and **rule set** the pin is in (`resolve_pickup_area`). Outside the supported Perak service area the request is refused ("outside the supported Perak service area").
2. **An address:** house or unit number and street are required; landmark, access instructions and a note are optional. The last address is remembered on the phone for next time.
3. **A time:** tomorrow, in 2 days or in 3 days, in the **morning (9 am to 12 pm)** or **afternoon (1 pm to 4 pm)** in the phone's local time (`lib/pickup/window.ts`).
4. **Confirmations:** at least one eligible item, and the "clean, dry & hazard-free" tick from the review screen.
5. **A connection.** Pickup requests are **not** queued offline; the form says "Connect to submit pickup".

On success the request is `pending`, and the app opens **Activity → My Requests**. The exact address stays private: the public side sees only a grid cell and the district.

## Finding and claiming a pickup (Collect tab)

`components/pickup/PickupCollect.tsx` shows a MapLibre map of **pending** requests from the view `pending_pickup_marketplace`.

- Pins are **grid-snapped** (the public point is stored snapped to a 0.01° grid when the request is created; the app groups requests into one pin per cell and shows the count). Your own requests show in a different colour (`is_mine`). A pin shows the district, the materials and quantities, and the pickup window, never an address.
- The list refreshes when the tab gets focus and when a realtime **broadcast** event `refresh` arrives on the channel `pickup-marketplace`; a small badge shows `Live`, `connecting`, `reconnecting` or `offline`. Offline, nothing loads and the badge says so.
- **Claim** calls `claim_pickup_request`. The app translates the errors: already collecting 3 pickups, released it earlier today, claimed 10 today, cannot claim your own request, no longer available. On success it opens **Activity → Claimed Pickups**.

## Working a claimed pickup

In **Claimed Pickups** (or the pickup details screen) the collector sees the district and window, the requester's name and rating, and the item list while the request is `accepted`; the exact address shows as **locked**.

- **Start Pickup** (`start_pickup`) unlocks the address on screen. The app then fetches it from the edge function **`get-pickup-private-details`**. Be aware of where the rule lives: the database function behind it (`get_pickup_private_details_for_collector`) returns the exact address to the claiming collector while the request is `accepted` **or** `in_progress`, so "locked until Start" is how the **app** behaves (it asks only after Start), not something the database enforces. The function never returns it to anyone but the request's own collector. A map preview shows the pin and a **straight-line distance and time estimate** ("About X away, about Y by car"). It is computed on the phone from the collector's location and the destination (`lib/pickup/routing.ts`, `estimateRoute`), assuming about 35 km/h; it is **not** a driving route. The **Navigate** button hands the destination to the collector's own maps app (a `google.navigation:` link, or a Google Maps web link as fallback).
- **Release Pickup** is offered only while `accepted`.
- **After starting**, the collector sees the written address (unit, street, landmark, access instructions and the resident's note) above the map.
- **Couldn't collect** opens a dialog with three reasons: items missing, dirty or unsafe, couldn't reach the place.
- **Proof photos** cannot be replaced once submitted, and cannot be deleted while the requester can still confirm or dispute.
- **Proof photo** (required): taken with the camera, or chosen from the gallery. A gallery photo must carry a readable capture time (EXIF) within the last 12 hours (a 5-minute clock skew is tolerated); otherwise the app refuses it ("Cannot verify photo" or "Photo is too old"). The app shrinks it to 800 px, saves it as JPEG at quality 0.65 and removes the metadata markers (EXIF, Photoshop and other app segments, see `lib/pickup/proof-metadata.ts`), then uploads it to the private `proofs` bucket as `<user id>/<request id>/<time>.jpg` and calls `submit_collection` with the path and the capture time.
- **Could not collect:** the collector still takes a proof photo, then chooses a reason (Items Missing, Dirty or Unsafe, Couldn't Reach the Place); the request becomes `not_collected` and the requester can ask for another collector.

The item list on the details screen is a read-only receipt of what the requester offered (`CollectionChecklist`). The app submits **no per-item results**: it calls `submit_collection` with `p_items: null`.

## Confirming, rating and disputing

When the request is `awaiting_confirmation`, the requester sees the proof photo (a signed link from the edge function **`get-pickup-proof`**, opened on demand) and can:

- **Confirm Collection:** opens the rating sheet. A **1 to 5 star** rating is required, a note is optional (`rate_and_confirm_pickup`). The request becomes `completed`.
- **Dispute:** pick a reason (Waste was not picked up; Fake or invalid proof photo; Incomplete collection; Collector was disrespectful or caused damage) with optional extra detail, sent as one text of up to 500 characters (`raise_dispute`). The request becomes `disputed` and waits for an admin.
- Do nothing: it completes by itself 48 hours after the proof was submitted.

Ratings are stored per pickup and are readable only by the two people involved and admins. A collector with no ratings shows **New**, not the database default of 5.0 (`lib/pickup/rating.ts`).

For `not_collected` and `expired` requests, **Request Again** shows: if the old pickup time has not started yet it can be reused ("Ask another collector for the same pickup time"); otherwise the requester picks a new day and time first.

If a collector deletes their account while a request is `awaiting_confirmation` or `disputed`, the request is left without a collector and the usual flows finish it (automatic completion, or an admin's resolution). The only loss is that the requester cannot confirm or rate early.

## Status labels

`lib/pickup/status.ts` gives every status a role-aware label: `accepted` reads **Assigned** for the requester and **Claimed** for the collector; `awaiting_confirmation` reads **Confirm Pickup** and **Waiting for Confirmation**; `not_collected` reads **Not Collected**. Pending and awaiting states are amber, in-progress states blue, completed green, cancelled and expired grey, disputed red.

## Privacy rules that shape this feature

- **Exact coordinates and the address exist only in `pickup_request_private_details`.** Public views show grid-snapped points and the district. The collector gets the address through an edge function, only for their own claim (the app asks for it after Start; see above).
- **No exact coordinates go to a third party.** The earlier call to a public routing server was removed; the distance shown is computed on the phone and real directions come from the collector's own maps app. (The map tiles are fetched from the map style server, `https://tiles.openfreemap.org/styles/liberty` unless `EXPO_PUBLIC_MAP_STYLE_URL` is set; tile requests reveal which map area is viewed, not an address.)
- **Push notifications** (`notify` function) carry only the request id and the new status, no address, image, note or user id.
- **Proof photos** are private, downsized and stripped of metadata; admins can open them for a dispute.

More: [../architecture/PRIVACY.md](../architecture/PRIVACY.md).

## Not verified here

Written from the code and the migration text. The flows were not run on a phone for this write-up and the database functions were not called. The scheduled-job timings come from the migrations and the scheduled-job migrations; they were not observed running. Tapping a push notification opens the pickup (`components/NotificationNavigator.tsx`; not tried with a real push).

## Start and submit checks

- Starting a pickup more than two hours before its window asks first ("Start before the pickup time?"), from the Activity pop-up and the details screen alike (`lib/pickup/early-start.ts`).
- Without a connection the request form says "Connect to submit pickup." and checks the service area again once the connection returns.
