# Deploying the website and admin

The website (`apps/web`) and the admin (`apps/admin`) run on one Linux server in Docker, and reach the internet through a **Cloudflare Tunnel**: the server opens no web ports and needs no certificates.

| Address | Goes to (inside Docker) |
|---|---|
| `snappick.adyhafetz.dev` | `http://web:3002` |
| `snappick-admin.adyhafetz.dev` | `http://admin:3001` |

## First time

1. On the server: `git clone https://github.com/adyhafetz/snappick.git ~/snappick`.
2. `cd ~/snappick/deploy && cp .env.example .env && chmod 600 .env`, then fill it in. Public values and the secrets it lists (tunnel token, dashboard secret and, for the admin, the Google Drive client secret and Kaggle key); **never** the service-role or OpenAI keys.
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

- The Detector works here with your own photos (through Google Drive) and the Kaggle key: add photos, review, retrain, compare, release. Looking at or relabelling the **public** dataset photos still needs a computer that has them in `ml/data/public`.
- The server is the home of what the live admin writes (volumes `ml-data`, `ml-experiments`, `ml-relabels`, `ml-pipelines`). It does not flow back into Git by itself, and a newer version in Git of a file the volume already has is **not** copied over. Do not work on the same photos in the local and the live admin.
- **Back up** those volumes, for example: `docker run --rm -v snappick_ml-data:/d -v $HOME:/b busybox tar -czf /b/snappick-ml-data.tgz -C /d .`
- The admin is reachable by anyone who knows the address; only an admin account gets past sign-in. It can start training runs and reach your Drive photos, so adding **Cloudflare Access** as a second lock is recommended.
- The website's rate limit is kept in memory and resets when the container restarts.
