# Deploying the website and admin

The website (`apps/web`) and the admin (`apps/admin`) run on one Linux server in Docker, and reach the internet through a **Cloudflare Tunnel**: the server opens no web ports and needs no certificates.

| Address | Goes to (inside Docker) |
|---|---|
| `snappick.adyhafetz.dev` | `http://web:3002` |
| `snappick-admin.adyhafetz.dev` | `http://admin:3001` |

## First time

1. On the server: `git clone https://github.com/adyhafetz/snappick.git ~/snappick`.
2. `cd ~/snappick/deploy && cp .env.example .env && chmod 600 .env`, then fill it in. Only public values and the two secrets it lists; **never** the service-role, OpenAI or Kaggle keys.
3. Build one at a time on a small server (2 GB memory with swap is enough): `docker compose build web`, then `docker compose build admin`.
4. In Cloudflare, create a tunnel, copy its token into `TUNNEL_TOKEN`, and add the two public hostnames above.
5. `docker compose --profile tunnel up -d`.
6. In Supabase (Authentication, URL configuration) add the admin address to the redirect URLs.

## Updating

```bash
cd ~/snappick && git pull && cd deploy && docker compose build web && docker compose build admin && docker compose --profile tunnel up -d
```

Database changes still go through `supabase/migrations/` from the developer's computer.

## Checking

```bash
docker compose ps
docker compose logs --tail 50 web
curl -I http://127.0.0.1:3002/
```

## Limits

- The hosted admin shows Overview, Disputes, Release and Evaluation. The Detector's photo, review, training and compare work needs the developer's computer (datasets, weights, Kaggle key).
- **ML metrics** show the results files as they were at the last build.
- The admin is reachable by anyone who knows the address; only an admin account gets past sign-in. Cloudflare Access can add a second lock.
- The website's rate limit is kept in memory and resets when the container restarts.
