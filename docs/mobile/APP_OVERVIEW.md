# Mobile app overview

**Covers:** what the Android app is made of, its screens and navigation, how people sign in, which choices they make on first run (the two consents), and where each part of the app's code lives.
**Does not cover:** the detector pipeline ([SCANNER_AND_DETECTOR.md](./SCANNER_AND_DETECTOR.md)), preparation guides and SnapBot ([GUIDANCE_AND_SNAPBOT.md](./GUIDANCE_AND_SNAPBOT.md)), pickups ([PICKUP_MARKETPLACE.md](./PICKUP_MARKETPLACE.md)), offline behaviour ([OFFLINE_AND_SYNC.md](./OFFLINE_AND_SYNC.md)), the database ([../architecture/DATABASE.md](../architecture/DATABASE.md)) or privacy rules in full ([../architecture/PRIVACY.md](../architecture/PRIVACY.md)).

Source: `apps/mobile` (code in `apps/mobile/src`). Terms are explained in [../overview/GLOSSARY.md](../overview/GLOSSARY.md); the whole system is drawn in [../architecture/SYSTEM_OVERVIEW.md](../architecture/SYSTEM_OVERVIEW.md).

## What the app is

SnapPick is an **Android-only** app for residents and community collectors in Perak, Malaysia. A resident photographs waste; a detector that runs **on the phone** boxes each item and names its material (plastic, glass, metal, paper, food waste, general waste); the app then shows how to prepare it, and, for recyclable items, lets the resident request a pickup that a community collector claims. The same person can be a requester and a collector: there is no separate collector account.

Built with Expo SDK 57, React Native 0.86 (new architecture), Expo Router (file-based routes), NativeWind (Tailwind styles), `react-native-fast-tflite` (the detector), MapLibre (maps) and the Supabase JavaScript client. It needs a **development build** (`npx expo run:android`); Expo Go does not work because of the native modules. Setup and commands: [../dev/SETUP_AND_ENVIRONMENT.md](../dev/SETUP_AND_ENVIRONMENT.md). Package name `com.snappick.mobile` (`apps/mobile/app.json`).

## Screens and navigation

Expo Router builds the navigation from the folders under `src/app`.

```mermaid
flowchart TD
  start["App start: app/index.tsx"] --> session{"Signed in?"}
  session -- "No" --> auth["(auth)/sign-in and sign-up"]
  session -- "Yes" --> prof{"Profile loaded?"}
  prof -- "Error" --> retry["Error screen with Try again"]
  prof -- "OK" --> cons{"Safety declaration accepted (current version)?"}
  cons -- "No" --> img["(consent)/image-storage"]
  img --> safe["(consent)/safety"]
  safe --> tabs
  cons -- "Yes" --> tabs["(tabs): Home, Activity, Scan, Collect, Profile"]
  tabs --> detail["pickup/[id] (pickup details)"]
  auth --> start
```

| Route | File | What it does |
|---|---|---|
| Start | `app/index.tsx` | Shows a loading screen, then sends the person to sign-in, the consent screens or the tabs. A profile load failure shows "Something went wrong" with **Try again**. |
| Sign-in and sign-up | `app/(auth)/*`, `components/AuthForm.tsx` | Email and password, or Google (`AuthProvider.signInWithGoogle`). |
| Photo Backup choice | `app/(consent)/image-storage.tsx` | First consent screen (see below). |
| Safety declaration | `app/(consent)/safety.tsx` | Second consent screen. |
| **Home** | `app/(tabs)/index.tsx` | Impact numbers (cached offline), recent scans, a Perak eco-news list, shortcut cards for Scan Waste, Ask SnapBot and the **Community Dashboard** (opens the website). Syncs offline scans and checks for a new detector when it comes into focus. |
| **Activity** | `app/(tabs)/activity.tsx` | Two lists: **My Requests** (requests I made: cancel, view proof, confirm and rate, dispute) and **Claimed Pickups** (pickups I claimed: start, release, open details). |
| **Scan** | `app/(tabs)/scan.tsx` | Camera or gallery, review the detections, preparation guide, then scheduling a pickup. |
| **Collect** | `app/(tabs)/collect.tsx` → `components/pickup/PickupCollect.tsx` | Live map of pending pickups for collectors. |
| **Profile** | `app/(tabs)/profile.tsx` | Name and phone, the Photo Backup and AI Model Training switches, **Check for Detector Update**, the language choice, **SnapPick on the web**, sign out, delete account. |
| Pickup details | `app/pickup/[id].tsx` | One request, seen as requester or as collector (the role is worked out by which view returns the row). |

The tab bar (`app/(tabs)/_layout.tsx`) also protects the tabs: no session redirects to sign-in, and a profile without the current safety declaration redirects to the consent screens.

## Accounts and first-run consents

- **Sign-in:** Supabase Auth with email and password, or Google through `@react-native-google-signin/google-signin` (needs `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`). The session is stored in `AsyncStorage` and refreshes only while the app is in the foreground (`lib/supabase.ts`). Signing out also signs out of Google, so the next Google sign-in asks which account.
- **Profile:** `providers/AuthProvider.tsx` loads the row from `profiles` and exposes `updateProfile`, which may change only the columns the database allows (name, phone, the consent columns, `training_opt_in`; see the column grants in [../architecture/DATABASE.md](../architecture/DATABASE.md)). Rating columns and `is_admin` cannot be changed from the app.
- **Push notifications:** after sign-in the provider registers the phone's Android push token in `push_tokens` (`lib/notifications.ts`). Tapping a notification opens that pickup (`components/NotificationNavigator.tsx`; not tried with a real push). Signing out removes the token.

Consent is versioned (`CONSENT_VERSION = 1` in `lib/consent.ts`). There are two separate choices:

| Choice | Where | Stored as | Effect |
|---|---|---|---|
| **Photo Backup** | First consent screen, later the Profile switch | `image_storage_consent` | Lets scan photos be stored online. Pickup requests do not need it. A person may answer "Keep Photos on My Phone" and carry on; either answer is remembered and not asked again (`hasImageStorageChoice`). |
| **Safety declaration** | Second consent screen | `community_pickup_safety_acknowledged` | The only consent that is **required** to use the app (`hasRequiredConsents` checks only this one). |
| **AI Model Training** | Profile switch (off by default) | `training_opt_in` | Together with Photo Backup, lets selected scan photos be used to train the detector. |

Both Photo Backup **and** AI Model Training must be on for any scan photo to be uploaded for training ([OFFLINE_AND_SYNC.md](./OFFLINE_AND_SYNC.md) explains which scans are picked). Photos are shrunk to 800 px and stripped of camera metadata and location first.

**Deleting an account** (Profile) removes the person's stored `scans` and `proofs` files first (`lib/account/delete-stored-files.ts`), then calls the `delete_user_account` database function, then signs out. The warning in the app says photos already compiled into past training sets cannot be individually removed.

## Languages

English (British) and Bahasa Melayu, chosen in Profile under **Language / Bahasa**. The choice is saved on the phone; before one is made the app uses Malay when the phone's locale is Malay, otherwise English.

- Code is written in English and wrapped in `tr('…')`; the Malay is in `src/lib/i18n/ms.ts`, keyed by the English text, with `{name}` placeholders. A constant outside a function is marked `msg('…')` and translated where it is shown. A new text needs a Malay entry or `i18n.test.ts` fails.
- Changing the language re-mounts the screens (the root layout keys them by language).
- Stored data stays English (material keys, dispute reasons, pickup rules), so both languages and the admin read the same values.
- Still English: SnapBot's online answers (from the server), error messages from the server or libraries, "min" and "hr" in the route estimate, and push notifications.
- The Malay was written for this project and has **not been reviewed by a second Malay speaker**.

## SnapPick on the web

The Home card and the Profile rows (Community dashboard, Website, Give feedback, Privacy policy) open the website in the phone's browser with `?lang=` set to the app's language; the feedback link also sends `source=app` and the phone model, which the person can change on the form. The address comes from `EXPO_PUBLIC_WEB_URL` (`lib/web.ts`). While it is empty they say the website is not published yet. It is fixed when the app is built, so **publishing the website needs a new APK**.

## Code map

| Folder | Holds |
|---|---|
| `src/app` | Screens and routes (Expo Router). Keep model files **out** of this folder: Expo Router would treat them as routes. |
| `src/components` | `guidance/` (guide animation, SnapBot), `pickup/` (request form, collect map, proof, rating, dispute, route preview), `ui/` (buttons, cards, switches) and a few shared pieces such as `ModelDownloadBanner.tsx`. |
| `src/lib/detector` | Everything about scanning: model loading and fallback, pre- and post-processing, rules, active learning, save and upload queues. |
| `src/lib/pickup` | Pure pickup helpers (status labels, pickup windows, routing estimate, proof checks, navigation links). |
| `src/lib/guidance` | The class guides, animation timelines and the SnapBot client. |
| `src/lib/home`, `lib/news`, `lib/account` | Home numbers, the static news list, account deletion. |
| `src/lib/i18n`, `lib/web.ts`, `lib/web-url.ts` | The two languages and the links to the website. |
| `src/providers` | `AuthProvider`. |
| `assets/models` | `waste_detector_v0.tflite` and `model_manifest.json` (see below). |

Small, logic-heavy modules have Vitest unit tests next to them (`*.test.ts`); run them with `npm test` in `apps/mobile` ([../dev/TESTING.md](../dev/TESTING.md)).

## The bundled model, in one paragraph

The app ships with one detector file, `assets/models/waste_detector_v0.tflite`, described by `assets/models/model_manifest.json`. The bundled model is **YOLO26 Small**, the winner of the four-model comparison ([../ml/MODEL_SELECTION_STUDY.md](../ml/MODEL_SELECTION_STUDY.md)). Its internal version name stays **`v0`**: every fallback, rollback and "cannot delete" rule in the app and database points at that name. Anything the app needs to know about the model (labels, input size and layout, output format, NMS, thresholds) comes from the manifest and is checked against the loaded model's tensors, never hard-coded. Details: [SCANNER_AND_DETECTOR.md](./SCANNER_AND_DETECTOR.md).

## Known gotchas

- **A native change needs a native rebuild** (`npx expo run:android`), not a reload.
- **Metro needs `tflite` in `resolver.assetExts`** (`metro.config.js`); after changing the Metro config run `npx expo start -c`.
- **MapLibre:** coordinates are `[longitude, latitude]`; it needs the new architecture and a development build; `Marker` has no clustering. Map tiles come from `https://tiles.openfreemap.org/styles/liberty` unless `EXPO_PUBLIC_MAP_STYLE_URL` is set.
- **Keep the repository path short on Windows** (path-length limits in Android native builds).
- After replacing the bundled model or the manifest, Gradle can silently reinstall the old model; the check is in [../ml/EXPORT_AND_DEPLOYMENT.md](../ml/EXPORT_AND_DEPLOYMENT.md).

## Not verified here

This page was written by reading the code. The app was not run for this write-up, and the screen list reflects the files in `src/app`, not a walk through every screen on a phone.
