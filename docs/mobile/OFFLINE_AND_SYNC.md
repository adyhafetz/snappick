# Offline use, saving scans and photo uploads

**Covers:** what works without a connection, how a scan is saved, which scans are chosen for photo upload and when, the two on-phone queues (unsaved scans and photo uploads), their retry rules, and the other things the app keeps in local storage.
**Does not cover:** how the admin turns uploaded photos into training data ([../ml/DATASETS.md](../ml/DATASETS.md), [../admin/DETECTOR_WORKFLOW.md](../admin/DETECTOR_WORKFLOW.md)), the database tables ([../architecture/DATABASE.md](../architecture/DATABASE.md)) or the consent rules in full ([../architecture/PRIVACY.md](../architecture/PRIVACY.md)). The whole picture is in [../architecture/DATA_FLOWS.md](../architecture/DATA_FLOWS.md).

Source: `apps/mobile/src/lib/detector/` (`persistence.ts`, `active-learning.ts`, `pending-sessions.ts`, `upload-queue.ts`, `upload.ts`), `src/lib/pickup/proof-metadata.ts`, `src/lib/home/stats.ts`, the Home and Scan screens, and migration `20261021000100_phase10_feedback_home_stats.sql`.

## What works offline, what does not

| Works without a connection | Needs a connection |
|---|---|
| Scanning a photo (the detector runs on the phone) | Signing in or up |
| Reviewing and correcting the detections | Requesting a pickup (the form says "Connect to submit pickup"; it is **not** queued) |
| The preparation guides and their animations | The Collect map, claiming, starting, proof upload and confirming |
| Home numbers, shown from the last saved copy | SnapBot (offline it gives a short built-in answer instead) |
| Saving a scan: kept on the phone and saved later | Checking for or downloading a new detector model |

The downloaded detector model, once on the phone, also works offline, because it is stored locally and does not depend on a link ([SCANNER_AND_DETECTOR.md](./SCANNER_AND_DETECTOR.md)).

## From a scan to the server

The scan is saved **when the person presses Continue** (or **View Disposal Guide**) on the review screen, once per scan (`persistCurrentScan` in `app/(tabs)/scan.tsx`). A scan that is abandoned before that is not saved. The scan id is a UUID made on the phone, so retrying the same scan never creates a duplicate (`upsert_scan` is idempotent).

```mermaid
flowchart TD
  cont["Person presses Continue"] --> persist["persistScanSession (persistence.ts)"]
  persist --> ok{"Saved?"}
  ok -- "Yes" --> gate{"Selected for upload and both consents on and under the daily cap?"}
  gate -- "Yes" --> enq["enqueueScanUpload (photo queue on the phone)"]
  gate -- "No" --> done["Nothing more: the photo stays on the phone"]
  ok -- "No (offline or error)" --> pend["queuePendingScanSession (kept on the phone)"]
  pend --> home["Next Home visit or refresh: syncOfflineScans"]
  home --> flushP["flushPendingScanSessions: save the scan, then maybe enqueue the photo"]
  flushP --> flushU["flushOfflineUploadQueue: upload queued photos"]
  enq --> flushU
  flushU --> up["Resize to 800 px, JPEG 0.65, strip metadata, upload to the private scans bucket"]
```

`persistScanSession` does these steps in order:

1. Asks the server how many uploads are left today (`check_daily_upload_cap`; default cap **20 per day**; if the call fails the app assumes the full 20).
2. **Active learning**: decides whether this scan is worth a photo (next section).
3. **Upload gating**: both consents on, scan selected, cap not reached.
4. Resolves the rule set id and saves the scan (`upsert_scan`: model version, rule set, the two consent flags, photo size, preprocess and inference milliseconds, retention 90 days).
5. Saves the detections (`upsert_detections`) and the person's corrections into `label_feedback` (`confirm`, `change_label`, `remove`, `condition_change`).
6. Saves a `feedback_samples` row with the selection reason, and, if the photo will be uploaded, a `scan_upload_queue` row with status `queued`.

If saving the scan itself (`upsert_scan`) fails, typically because there is no network, the whole session is stored by `pending-sessions.ts` and retried later, so the scan is not lost. A failure in the **later** steps (detections, corrections, the feedback sample or its selection metadata) is only logged as a warning and is **not** retried.

## Which scans become training photos

A photo is uploaded only when **all** of these hold (`evaluateUploadGating`):

1. **Photo Backup** is on (`image_storage_consent`);
2. **AI Model Training** is on (`training_opt_in`);
3. active learning **selected** the scan;
4. the daily cap is not used up.

Selection (`classifyScanActiveLearning`), first match wins:

| Reason | Rule | Label tier |
|---|---|---|
| `corrected` | The person changed the material of a detector box or removed one. | C |
| `uncertain` | Any detector box is uncertain (below the confident threshold) or scores between 0.40 and 0.79. | D |
| `random_5pct` | Otherwise a random 5% of scans. | D |
| none | The scan is not selected and its photo is not uploaded. | |

Items the person added by hand do not count as corrections. Because the detector's floor is 0.25, an unsure box (0.25 to 0.79) already makes a scan "uncertain", so low-confidence scans are favoured. Uploaded photos wait for an admin's review before any training use ([../admin/DETECTOR_WORKFLOW.md](../admin/DETECTOR_WORKFLOW.md)).

Photos from scans that were **not** selected never leave the phone. Location, name and address are never part of a training photo: the upload step removes the metadata and the training pipeline uses no user ids ([../architecture/PRIVACY.md](../architecture/PRIVACY.md)).

## Queue 1: scans that could not be saved

`lib/detector/pending-sessions.ts`, stored under `snappick:pending-scan-sessions`.

- **One entry per scan id** (repeated failures do not duplicate it); each keeps the detections, corrections, scan numbers and the photo location on the phone.
- **Flushed** by `syncOfflineScans()`, which the Home tab calls when it gets focus and on pull-to-refresh.
- **Per account:** an entry is saved only by the account that made it. If another account signs in on the same phone, those entries are kept, not saved under the wrong person.
- **Retry limits:** an entry is dropped after **10 failed attempts** or **30 days**, whichever comes first.
- A scan that saves successfully and is selected for upload moves on to Queue 2.

## Queue 2: photo uploads

`lib/detector/upload-queue.ts`, stored under `snappick:scan-upload-queue`.

- An item has a status: `pending`, `uploading`, `done`, `failed` or `skipped`, an attempt count and the last error.
- **Flush rules:** only one flush runs at a time; callers that arrive meanwhile share one follow-up flush, so an item queued during a flush is still picked up. All changes to the stored queue go through a lock so overlapping callers cannot overwrite each other. A flush is started on Scan focus, after queuing a photo, and by `syncOfflineScans()`. It uploads only the **signed-in user's** items.
- **Per item:** resize so the longest side is at most **800 px**, JPEG quality **0.65**, remove the metadata segments (EXIF/GPS and others, `stripJpegMetadata`), upload to the private `scans` bucket as `<user id>/<scan id>.jpg`, record the image path (`set_scan_image_path`), mark `feedback_samples.upload_status = 'done'` and upsert the `scan_upload_queue` row.
- **Retries:** a failed item is retried on later flushes, up to **5 attempts**; then it is marked `skipped` (the server row records the error). A failure caused by having no connection does not count as an attempt and ends that flush. Finished items are removed from the phone's queue; at most the 20 newest `skipped` records are kept for history.
- **Account safety:** an item queued by another account is never uploaded by the current one (storage would reject it anyway).

## Other things stored on the phone

| Key | What | Where used |
|---|---|---|
| `snappick_active_model_version`, `snappick_active_model_config` | Which detector is active and its downloaded file | `lib/detector/manager.ts` |
| `snappick_model_update_last_check`, `snappick_model_update_dismissed` | When the app last looked for a new model, and the "Later" snooze | `model-update-prompt.ts` |
| `snappick:home-stats-cache` | Last Home numbers, shown with an "offline" mark when the server cannot be reached | `lib/home/stats.ts` |
| Last pickup address (unit, street, landmark, access instructions) | Pre-fills the next pickup form | `PickupRequestSection.tsx` |
| `snappick:profile:<user id>` | The signed-in person's profile, so the app starts without a connection | `lib/profile-cache.ts` |
| `snappick:last-pickup-address:<user id>` | The last address and pin of that account | `lib/pickup/saved-address.ts` |
| The signed-in session | Supabase Auth token | `lib/supabase.ts` (`AsyncStorage`) |
| Downloaded model files | In the app's document folder under `models/` | `lib/detector/model-files.ts` |

Deleting an account removes the person's stored `scans` and `proofs` files on the server; clearing the app's data clears the local copies ([APP_OVERVIEW.md](./APP_OVERVIEW.md)).

## Things to know (limits found while reading the code)

- **Consent is checked again before uploading.** The queue reads the profile first: if Photo Backup or AI Model Training is now off, that account's queued photos are dropped; if the profile cannot be read, nothing is uploaded and no attempt is counted.
- **The queue keeps the original photo's file location.** If the phone's cache is cleared before the upload happens, the upload fails and the item eventually becomes `skipped`. Not tested.
- **The upload queue has no age limit.** Items from another account that never signs in again stay in the queue; only the unsaved-scan queue drops old entries.
- **Partial saves are not repaired.** If the scan row is saved but a later call fails (for example the detections), the app does not retry that part, because the scan is already considered saved.
- A scan is recorded as `confident` or `uncertain` for selection purposes by the model manifest's own thresholds. Every detection gets its own id, and each correction names the detection it applies to.

## Not verified here

Written from the code and migration text. No unit test was run, nothing was timed, and the queues were not exercised on a phone (airplane-mode test not done). The daily cap counts rows in `scan_upload_queue` for the current date as the database sees it.
