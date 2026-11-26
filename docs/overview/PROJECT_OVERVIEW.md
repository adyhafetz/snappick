# Project overview

**Covers:** what SnapPick is, who uses it, what it does, what it does not do, and how the pieces fit together.
**Does not cover:** how each piece works inside. Follow the links at the end.

Sources: `PRODUCT.md`, `AGENTS.md`, `apps/mobile/assets/models/model_manifest.json`.

## What SnapPick is

SnapPick is an Android app for residents of Perak, Malaysia. A resident photographs household waste. A model that runs on the phone finds each item and names its material. The app then shows how to prepare that material for recycling and lets the resident ask for a pickup. A community collector who lives nearby can claim the pickup, collect the waste, and upload a proof photo.

It is an academic final year project and a community pilot. It is not an official municipal or statutory collection scheme.

## Who uses it

| User | What they do |
|---|---|
| Resident (requester) | Scans waste, reads the preparation guide, requests a pickup, confirms and rates the collection, or raises a dispute. |
| Community collector | Browses pending pickups on a map, claims up to 3 at a time, collects, uploads a proof photo. Any signed-in user can collect. |
| Administrator | Reviews photos and label edits, retrains the detector, decides which model goes live, and resolves disputes. |
| Public visitor | Reads the public website and dashboard (anonymous statistics only). |

## What the detector does

The detector is a YOLO model exported to TensorFlow Lite. It runs on the phone, so scanning works offline. It knows six labels, always in this order:

`plastic`, `glass`, `metal`, `paper` (paper and cardboard together), `food_waste`, `general_waste`

Batteries, bulbs, chemicals and e-waste are not detected. The resident declares them by hand during scheduling.

### How the model was chosen

SnapPick compared **four detectors with identical settings** (same data, same 1,627-photo test set, same seed, same training length):

| Model | mAP50 |
|---|---|
| YOLO11 Nano | 74.4% |
| YOLO11 Small | 75.9% |
| YOLO26 Nano | 75.8% |
| **YOLO26 Small** | **78.6%** |

These are the results after the wrapper label fix of 2026-11-25. YOLO26 Small was chosen. It is the **bundled model**: the file inside the app. Its internal version name stays `v0` because the update, fallback, rollback and delete rules all point at that name. Full study: [MODEL_SELECTION_STUDY.md](../ml/MODEL_SELECTION_STUDY.md).

### How it keeps improving

The setup is now final. The next training uses the same locked setup (only the recipe can be changed) plus **approved SnapPick photos**: photos the admin adds, and photos shared by users who turned on both Photo Backup and AI Model Training. The admin reviews every photo before it is used. A new model goes live only when the admin chooses it, and a phone switches only after its user accepts the update. See [DETECTOR_WORKFLOW.md](../admin/DETECTOR_WORKFLOW.md).

## Scope and limits

- **Android only.** There is no iOS code, CoreML or APNs.
- **Perak only.** Requests must fall inside the supported district boundaries.
- **English only** on the website (the app's languages were not checked for this doc).
- **Privacy by design.** Exact coordinates and addresses are stored in one table and shown only to the collector who claimed the pickup. Everyone else sees grid-snapped points. See [PRIVACY.md](../architecture/PRIVACY.md).
- **No automatic quality gate** for new models. The admin decides, using the scores and real-photo checks.

## The parts

| Part | Folder | Read |
|---|---|---|
| Mobile app (Expo, React Native) | `apps/mobile` | [APP_OVERVIEW.md](../mobile/APP_OVERVIEW.md) |
| Database, storage, edge functions (Supabase) | `supabase/` | [DATABASE.md](../architecture/DATABASE.md), [BACKEND_AND_SECURITY.md](../architecture/BACKEND_AND_SECURITY.md) |
| Admin dashboard (Next.js) | `apps/admin` | [ADMIN_OVERVIEW.md](../admin/ADMIN_OVERVIEW.md) |
| Public website and dashboard (Next.js) | `apps/web` | [WEBSITE_AND_DASHBOARD.md](../web/WEBSITE_AND_DASHBOARD.md) |
| Training notebook, datasets, results | `ml/` | [MODEL_SELECTION_STUDY.md](../ml/MODEL_SELECTION_STUDY.md) |

How they connect: [SYSTEM_OVERVIEW.md](../architecture/SYSTEM_OVERVIEW.md). Terms: [GLOSSARY.md](./GLOSSARY.md).
