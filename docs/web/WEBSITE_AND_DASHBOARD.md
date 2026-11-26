# Public website and community dashboard

**Covers:** the public website (`apps/web`): its pages, the community dashboard, the AI report and SnapBot, rate limits, and the data and privacy rules behind them.
**Does not cover:** the phone app ([APP_OVERVIEW.md](../mobile/APP_OVERVIEW.md)), the admin app ([ADMIN_OVERVIEW.md](../admin/ADMIN_OVERVIEW.md)), colours and type ([BRAND_IDENTITY.md](../BRAND_IDENTITY.md)).
**Source of truth:** `apps/web/src` and the snapshot migrations `20261107000100`, `20261107000200`, `20261107000400`; the AI gateway is `supabase/functions/dashboard-ai`.

## Purpose

Household recycling in Perak is voluntary. SnapPick shows that residents separate and hand over recyclables when it is easy. The dashboard turns the app's real activity into figures communities and decision makers can read: where people recycle, what, where requests go uncollected, and suggestions in a report that can go to a committee. The website explains SnapPick and lets people download the Android APK.

Wording about Act 672 and Perak's status is **not verified** against an official source (open decision D3), so the site keeps to neutral statements.

## Run it

```powershell
cd apps/web
copy .env.example .env.local     # fill in the values
npm install
npm run dev                       # http://localhost:3002
npm test                          # unit tests
```

| Variable | Use |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Read the published statistics (public values). |
| `NEXT_PUBLIC_SITE_URL` | The site address. Never hard-code the domain (it is not bought yet). |
| `DASHBOARD_AI_SECRET` | Server only. Lets the website call the `dashboard-ai` function. |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | Server only, local alternative that skips Supabase. Do not use in production. |
| `NEXT_PUBLIC_APK_URL`, `_VERSION`, `_SIZE`, `_SHA256` | The download page; leave empty until a release APK exists. |
| `TRUSTED_PROXY_HOPS` | How many proxies sit in front of the site, so the rate limit reads the right visitor address. |

## Pages

| Route | Content |
|---|---|
| `/` | Hero, **How it works** (six steps with screen recordings in a phone frame, plus SnapBot and privacy), **Who it's for**, dashboard teaser, news, questions, closing call to action. |
| `/dashboard` | The public dashboard. |
| `/download` | APK button, version, size, SHA-256, install steps. |
| `/about` | Why SnapPick exists, four pillars, pilot status. |
| `/privacy` | Privacy and community rules, written from the app's behaviour. It is a plain-language description, **not reviewed legal terms**. |
| `/api/range`, `/api/report`, `/api/snapbot` | Server routes used by the dashboard (below). |

`/how-it-works` redirects to `/#how`. The home page news is the same three Perak articles as the app's Home tab (`src/content/site.ts`, copied from `apps/mobile/src/lib/news/perakNews.ts`); it is a curated list, not a live feed, and the two copies must be kept in sync.

## The dashboard

1. **Filters:** period (30 days, 90 days, all time, or a custom range), district, data date, and **Preview report**.
2. **Four key numbers:** pickups completed, households taking part, items recycled, completion rate (with median hours to claim).
3. **Map and side panel:** districts shaded by completed pickups, with the top districts or the chosen district's summary; "Show as table" gives the same facts as a table.
4. **Four charts:** pickups per month, what is recycled, completed pickups by district, requests not collected.
5. **SnapBot:** a round icon bottom-right that opens a chat.
6. **Footer note:** figures come from app users, figures from fewer than 5 households are hidden, and insights and suggestions are AI-generated from real data ("generated automatically" when no AI is configured).

**Custom range:** two dates at least 7 days apart, not in the future, read as Malaysia time. Numbers, map, charts, SnapBot, the "?" explanations and the report all follow it, except the monthly chart, which always shows whole months.

**Requests not collected:** the "?" explanation of this card also lists what can be done and where to turn: **one entry per district** (the chosen district alone, or all 12 for the whole state); the report has the same section. An entry is a recycling business where one could be read on a public page (Kinta, Hilir Perak, Kampar, and Larut, Matang dan Selama), otherwise the council or district office, labelled as such. The list is hand-kept in `apps/web/src/content/recyclers.ts`: only details read on the linked page, no personal names, with the date they were checked. Some sources are directory or community lists that may be out of date; nobody was contacted, and SnapPick is not affiliated with any of them. Re-check before relying on them.

**"?" on every card:** SnapBot flies to the card and types an explanation written by the page from the published figures (`src/lib/cardHelp.ts`). There is no AI call. The phone's reduce-motion setting skips the animation.

**Report:** Preview report builds a PDF through `/api/report` (PDFKit, A4, about 4 pages: cover, summary, method and data notes, participation, materials, districts, service gaps, recommendations, appendix; no logo or map).

## Data and privacy

The web app never reads private tables. With the public (anon) key it reads only:

| Source | Content |
|---|---|
| `public_meta` | When the figures were refreshed, and a hash of the snapshot. |
| `public_stats_period` | Per period (30d, 90d, all) and district (or `state`): requested, completed, unclaimed, households, items, median hours to claim. |
| `public_stats_monthly` | The same by month, for the trend chart. |
| `public_stats_materials` | Items by material, per period and district. |
| `get_public_districts()` | District outlines for the map. |
| `get_public_range_stats(from, to)` | The same figures for a custom range, computed on demand. |

- `refresh_public_stats()` (hourly, `pg_cron`) rebuilds the tables. Only requests that reached a final outcome (completed, not collected, cancelled, expired) count.
- **Suppression:** a figure based on fewer than 5 households is stored as null and shown as "not enough data". The household count of a hidden district is 0. If hidden districts could be worked out from the state total (only one, or fewer than 5 households together), the next smallest districts are hidden as well. The range function applies the same rules.
- **Not collected** means a request expired or the collector could not collect it. Requests a resident cancelled are counted as requested only.
- No user ids, names, notes, addresses, photos, exact coordinates or timestamps finer than a day leave the database. None reach AI prompts, caches or logs (AGENTS.md rule 6).
- **Known limit:** because any dates can be chosen, comparing two ranges that differ by a few days could reveal what a few households did in those days, even though each range alone has 5 or more households. The 7-day minimum limits this; restricting the picker to whole months would remove it.
- The service-role and AI keys are server-only. The site sets no cookies and uses no analytics.

More on the data zones: [PRIVACY.md](../architecture/PRIVACY.md).

## AI

The website holds no OpenAI key. SnapBot answers and the report's suggestions go through the `dashboard-ai` edge function, which uses the project's `OPENAI_API_KEY` secret. The function needs no login, so it accepts only requests that carry the shared secret `DASHBOARD_AI_SECRET` in the `x-dashboard-secret` header (compared in constant time). It takes at most 4 messages and 12,000 characters, and runs with `verify_jwt = false` in `supabase/config.toml` for that reason.

- **SnapBot** (`/api/snapbot`) is given a JSON block of the published figures for the chosen period, range and district and may answer only from it. Without AI configured it answers from keyword rules.
- **Report suggestions** (`src/lib/ai.ts`) rewrite the rule-based suggestions (`src/lib/insights.ts`), cached per snapshot, period, range and district. A suggestion that contains a number which is not in the figures is dropped. If the model fails, the rule-based text is used and labelled as automatic.

## Rate limits

`src/lib/rate-limit.ts` keeps a per-visitor counter **in memory, per server instance** (an `x-forwarded-for`-based key; commit `7c1ad94` made it trust the right side of that header).

| Route | Limit |
|---|---|
| `/api/report` | 10 per visitor per 10 minutes |
| `/api/snapbot` | 20 per visitor per 10 minutes |
| `/api/range` | 60 per visitor per 10 minutes |

Several instances count separately, so production needs a shared limiter in front (for example the host's own).

## Tests and status

- `npm test` in `apps/web`: 15 tests in 3 files, all passing on 2026-11-25 (selectors, small-count hiding, range rules, rate limiter). `npm run typecheck` and `npm run build` also exist.
- Checked in a browser earlier: dashboard, filters, custom range (matched the database), map, charts, the "?" guide, SnapBot chat, report preview.
- **Not verified:** the report's page layout, the PDF preview in a browser with a viewer, phone-sized screens, accessibility (keyboard, contrast, screen reader), the demo videos on a phone, hosting, a release APK, and the in-memory limiter across instances. The videos show the demo account's name and email and Ipoh map areas; check them before launch.

## Open decisions

| # | Question | Default |
|---|---|---|
| D1 | Domain and hosting (on hold) | Host default URL via `NEXT_PUBLIC_SITE_URL` |
| D3 | Verified wording and sources for Act 672 and Perak's status | Neutral wording |
| D4 | Public contact address on the About page | Placeholder |
| D5 | Review AI text before it is public? | Auto-publish with the "generated from real data" line |
| D6 | Keep "community pilot" wording | Kept |
