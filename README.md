# SnapPick

A community recycling app for Perak, Malaysia (Android only). Residents photograph household waste and an on-device model identifies the material. They can request a pickup, a community collector claims it, and verified scans help train a better detector over time.

## Status

| Part | Location | Status |
|---|---|---|
| Mobile app | `apps/mobile` | Done |
| Database, storage, edge functions | `supabase/` | Done |
| Admin dashboard | `apps/admin` | Done |
| Public website and dashboard | `apps/web` | Built (see docs/web/WEBSITE_AND_DASHBOARD.md) |
| Model training (Kaggle) | `ml/`, admin Detector section | Built; see docs/admin/DETECTOR_WORKFLOW.md and docs/ml/MODEL_SELECTION_STUDY.md |

## What it does

- **Scan:** on-device YOLO (Ultralytics) TFLite detection of 6 materials (`plastic, glass, metal, paper, food_waste, general_waste`; paper includes cardboard), works offline, with preparation guides and a safety declaration.
- **Pickups:** request a pickup inside the 13 Perak districts. Exact addresses stay private; collectors see a grid-snapped pin until they claim.
- **Collect:** collectors claim jobs on a live map, collect with a proof photo, and the requester confirms and rates (or disputes).
- **SnapBot:** a recycling chat assistant.
- **Admin:** review user label edits, build datasets (public datasets plus the SnapPick photo pool: photos we upload and photos from app users, each approved in Review first), retrain the detector (YOLO26 Small, chosen from a four-model comparison) with the approved SnapPick photos, decide which model is live, resolve disputes.

## Repository layout

Single Git repository with independent package roots (no root JavaScript workspace; the root `package.json` exists only to install the Supabase CLI):

```text
apps/mobile      Expo (React Native) Android app
apps/admin       Next.js admin dashboard (port 3001)
apps/web         Next.js public website and community dashboard (port 3002)
ml/              Kaggle training notebook (baseline/), dataset registry (datasets.json), relabel decisions (relabels/)
supabase/        migrations, edge functions, seed data, remote test script
scripts/         database helpers and the Perak district importer
docs/            documentation
```

## Quick start

```powershell
cd apps\mobile
copy .env.example .env      # fill in the Supabase URL and anon key
npm install
npx expo run:android        # development build on a connected phone
```

```powershell
cd apps\admin
copy .env.example .env.local
npm install
npm run dev                 # http://localhost:3001
```

Everything is developed and tested against the linked remote Supabase project. See [docs/dev/SETUP_AND_ENVIRONMENT.md](docs/dev/SETUP_AND_ENVIRONMENT.md).

## Documentation

Every topic has its own document; [docs/README.md](docs/README.md) is the full index.

| Document | What it covers |
|---|---|
| [docs/overview/PROJECT_OVERVIEW.md](docs/overview/PROJECT_OVERVIEW.md) | What SnapPick is and its scope |
| [docs/architecture/SYSTEM_OVERVIEW.md](docs/architecture/SYSTEM_OVERVIEW.md) | How the system fits together |
| [docs/mobile/APP_OVERVIEW.md](docs/mobile/APP_OVERVIEW.md) | The mobile app |
| [docs/ml/MODEL_SELECTION_STUDY.md](docs/ml/MODEL_SELECTION_STUDY.md) | The four-model comparison and why YOLO26 Small was chosen |
| [docs/admin/DETECTOR_WORKFLOW.md](docs/admin/DETECTOR_WORKFLOW.md) | The retraining flow in the admin app |
| [docs/dev/SETUP_AND_ENVIRONMENT.md](docs/dev/SETUP_AND_ENVIRONMENT.md) | Setup, running, versions |
| [docs/dev/TESTING.md](docs/dev/TESTING.md) | Tests and remote checks |
| [docs/BRAND_IDENTITY.md](docs/BRAND_IDENTITY.md) | Colours, type, components, tone of voice |
| [docs/README.md](docs/README.md) | Index of every document in `docs/` |
| [PRODUCT.md](PRODUCT.md) | Product purpose, users and principles |
| [AGENTS.md](AGENTS.md) | Rules for the AI assistant working on this repository |
