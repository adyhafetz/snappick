# System overview

**Covers:** the parts of SnapPick, what each one does, and how they connect.
**Does not cover:** step-by-step flows ([DATA_FLOWS.md](./DATA_FLOWS.md)), tables ([DATABASE.md](./DATABASE.md)), security ([BACKEND_AND_SECURITY.md](./BACKEND_AND_SECURITY.md)).

Sources: the folders named below, `supabase/config.toml`, `supabase/functions/`.

## System context

```mermaid
flowchart LR
  R["Resident or collector (Android phone)"]
  A["Admin (browser)"]
  V["Public visitor (browser)"]

  subgraph SnapPick
    M["Mobile app (apps/mobile), on-device YOLO26 Small"]
    AD["Admin dashboard (apps/admin, port 3001)"]
    W["Public website (apps/web)"]
    SB["Supabase: Postgres + PostGIS, Auth, Storage, Realtime, pg_cron, edge functions"]
  end

  K["Kaggle or Colab, GPU training"]
  O["OpenAI API"]
  F["Firebase Cloud Messaging"]

  R --> M
  A --> AD
  V --> W
  M -->|"Supabase client, RLS"| SB
  AD -->|"admin session"| SB
  W -->|"anon key, public_* tables only"| SB
  AD -->|"pushes the notebook, reads results"| K
  K -.->|"zip link, 24 h"| SB
  SB -->|"snapbot-chat, dashboard-ai, ai-label"| O
  SB -->|"notify"| F
  F --> M
```

The dotted arrow means Kaggle downloads the training photos through a signed link. It never holds a Supabase key.

## The parts

| Part | Folder | Runs where | What it does |
|---|---|---|---|
| Mobile app | `apps/mobile` | Android phone | Scan, detect on the phone, guidance, pickup requests, collector map, profile. Expo SDK 57, React Native 0.86 (new architecture), Expo Router, `react-native-fast-tflite` on the CPU, MapLibre. Needs a development build; Expo Go does not work. |
| Database and storage | `supabase/migrations` | Supabase (region `ap-southeast-1`) | Postgres with PostGIS, Auth, row level security, RPC functions, Realtime, `pg_cron` jobs and four private storage buckets. |
| Edge functions | `supabase/functions` | Supabase (Deno) | Six functions: `snapbot-chat`, `dashboard-ai`, `ai-label`, `notify`, `get-pickup-private-details`, `get-pickup-proof`. |
| Admin dashboard | `apps/admin` | The admin's own computer | Next.js 15. Review, Detector (training lab), Release, Disputes, Evaluation. The Detector pages read and write `ml/`, so the app must run where the repository is. |
| Public website | `apps/web` | Any Next.js host | Next.js 15. Marketing pages, a public statistics dashboard and the feedback form, in English and Bahasa Melayu. Reads only the `public_*` snapshot tables. |
| ML | `ml/` | The admin's computer plus Kaggle or Colab | Training notebook, `datasets.json`, relabel files, result files. |

## Who talks to whom

| From | To | How | Why |
|---|---|---|---|
| Mobile app | Supabase | Supabase JS client with the user's session; most writes are RPCs | Everything the app stores or reads. |
| Mobile app | Edge functions | HTTPS with the user's token | SnapBot chat, collector address, proof photo link. |
| Admin dashboard | Supabase | The signed-in admin's session (never the service-role key) | Review, model registry, disputes, training-photo sync. |
| Admin dashboard | Kaggle | Kaggle API with the key in `apps/admin/.env.local` | Push the notebook, check status, read results. |
| Public website | Supabase | Anon key, `public_*` tables, two read functions and `submit_uat_response` | Public statistics; sending the feedback form. |
| Public website | `dashboard-ai` | Shared secret header | AI text for the report and chat. |
| Database | `notify` | `pg_net` HTTP call from a trigger, secret read from Vault | Push notifications on pickup status changes. |
| `notify` | Firebase | FCM HTTP v1 | Deliver the push. |

## What runs on a schedule

Five `pg_cron` jobs:

| Job | Schedule | Does |
|---|---|---|
| `expire-unstarted-pickup-claims` | every 15 minutes | Returns claims that were never started to `pending` after 24 hours. |
| `auto-complete-pickups` | every 15 minutes | Completes unconfirmed pickups 48 hours after submission, unless disputed. |
| `expire-overdue-pickups` | every 15 minutes | Expires requests whose pickup time has ended; times out stuck `in_progress` pickups. |
| `refresh-public-stats` | every hour, at minute 5 | Rebuilds the public snapshot tables. |
| `purge-expired-files` | daily, 03:30 Malaysia time | Asks the `purge-expired` function to delete photos past their retention date (migration `20261126000400`). |

## Environments

Development and testing use the single linked remote Supabase project. There is no local Supabase workflow. All schema changes are files in `supabase/migrations/`. See [SETUP_AND_ENVIRONMENT.md](../dev/SETUP_AND_ENVIRONMENT.md).

## Read next

[DATA_FLOWS.md](./DATA_FLOWS.md) for what happens when a user scans, shares a photo or requests a pickup. [APP_OVERVIEW.md](../mobile/APP_OVERVIEW.md) for the app. [ADMIN_OVERVIEW.md](../admin/ADMIN_OVERVIEW.md) for the dashboard.
