# Portfolio

The Owner's Portfolio: a Next.js app with a built-in admin dashboard, Postgres for content and Reactions, and S3-compatible storage (Cloudflare R2) for media. It runs on Vercel first and moves later to the Owner's private server (Docker Compose). Why: [docs/adr/0002-vercel-first-portable-by-design.md](docs/adr/0002-vercel-first-portable-by-design.md). Terms: [GLOSSARY.md](GLOSSARY.md).

## Local dev

Needs Node 22.9 or newer (CI and the Docker image use 24), pnpm and Docker.

```bash
pnpm db:up                       # Postgres 17 on 127.0.0.1:5432
cp .env.example .env.local       # then fill in the values (see below)
pnpm db:migrate                  # reads DATABASE_URL from .env.local
pnpm dev                         # http://localhost:3000
```

- Every variable in `.env.example` is described there. The defaults for `DATABASE_URL` and `SITE_URL` work as they are. Owner sign-in needs your own dev GitHub OAuth app (callback `http://localhost:3000/api/auth/callback/github`) and your `OWNER_GITHUB_ID`. Uploads need the R2 dev bucket (`S3_*`, `PUBLIC_MEDIA_BASE_URL`).
- **Ports.** `compose.yaml` does not publish the db port, so the server never exposes Postgres. `pnpm db:up` adds `compose.dev.yaml`, which publishes `127.0.0.1:5432`. Use it (not a bare `docker compose up -d db`) on your machine, and never pass `compose.dev.yaml` on the server.
- `pnpm test` runs unit and integration tests in-process (PGlite), with no database needed.
- `pnpm e2e` runs the Playwright flows. It needs `pnpm db:up`, builds the app, creates its own `portfolio_e2e` database and uses dummy credentials, so it never touches your dev data. First run: `pnpm exec playwright install chromium`.
- Before pushing: `pnpm lint && pnpm typecheck && pnpm test`.

## Vercel setup

1. **Import the repo** in Vercel. `vercel.json` sets the build command to `node scripts/migrate.mjs && pnpm build`, so every deploy applies pending migrations first. Vercel builds migrate over Neon's unpooled URL (`DATABASE_URL_UNPOOLED`, falling back to `DATABASE_URL`), while the running app uses the pooled `DATABASE_URL`. If both are missing the migration step exits non-zero and the build fails. Migrations run before `pnpm build` and the old deployment keeps serving until the new one is live, so they must be additive (expand-only): never drop or rename a column in the same deploy that stops using it.
2. **Neon.** Add Neon from the Vercel marketplace and turn on branch-per-preview. Each preview then gets its own database branch, so a preview build never migrates the production database. Do not point Preview at the production `DATABASE_URL`.
3. **R2 buckets.** Create three: prod media, dev media and backups.
   - Backups: add a lifecycle rule that deletes objects after 14 days.
   - Prod media: add a public domain (custom domain or the `r2.dev` URL). That URL, with no trailing slash, is `PUBLIC_MEDIA_BASE_URL`.
   - Prod media: set CORS so the Owner's browser can upload images, PDFs, demo videos and Gallery photos and videos straight to the bucket. Replace the origin with your exact `SITE_URL`:

     ```json
     [
       {
         "AllowedOrigins": ["https://your-domain.example"],
         "AllowedMethods": ["GET", "PUT"],
         "AllowedHeaders": ["content-type"],
         "MaxAgeSeconds": 3600
       }
     ]
     ```

   - Create one API token per purpose: media (read and write on the prod and dev media buckets) and backups (write on the backups bucket only).
4. **GitHub OAuth app** (Settings > Developer settings > OAuth Apps). Callback URL: `${SITE_URL}/api/auth/callback/github`. Its client ID and secret are `AUTH_GITHUB_ID` and `AUTH_GITHUB_SECRET`.
5. **`OWNER_GITHUB_ID`**: open `https://api.github.com/users/<username>` and copy the numeric `id`. Only this account can sign in.
6. **`GITHUB_TOKEN`**: a fine-grained personal access token with public repositories read-only access and no other permissions. `GITHUB_USERNAME` is the account whose repositories are shown.
7. **Environment variables.** Set every app variable from `.env.example` (the first section) for each Vercel environment. `DATABASE_URL` comes from the Neon integration. Generate `AUTH_SECRET` with `openssl rand -base64 32`.
   - Production: `SITE_URL` must be the exact public origin, for example `https://your-domain.example`, with no trailing slash and the same `www` or non-`www` host that Visitors use.
   - Preview: use the dev media bucket and a throwaway `AUTH_SECRET`.
   - The Compose-only variables (`SITE_DOMAIN`, `POSTGRES_*`, `HTTP_PORT`, `HTTPS_PORT`, `APP_IMAGE`) are not needed on Vercel.
8. **Backup workflow.** In the GitHub repo, add these Actions secrets for `.github/workflows/backup.yml`:

   | Secret                        | Value                                                                |
   | ----------------------------- | -------------------------------------------------------------------- |
   | `NEON_DATABASE_URL`           | Neon's direct (unpooled) connection string for the production branch |
   | `R2_ENDPOINT`                 | `https://<account-id>.r2.cloudflarestorage.com`                      |
   | `R2_BACKUP_BUCKET`            | the backups bucket name                                              |
   | `R2_BACKUP_ACCESS_KEY_ID`     | backups token access key ID                                          |
   | `R2_BACKUP_SECRET_ACCESS_KEY` | backups token secret                                                 |

   It runs daily at 03:00 UTC and on demand (Actions > Backup > Run workflow). It runs `pg_dump -Fc` with the Postgres 17 client (Neon runs 17), checks the archive can be read, and uploads `db/<UTC timestamp>.dump`. Retention is the bucket's 14-day lifecycle rule.

### Behaviours that are expected

- **Reactions return 403 on Vercel preview URLs.** The Reactions endpoint only accepts requests whose `Origin` equals `SITE_URL`, and a preview has a different origin. Admin sign-in also fails there, because the OAuth callback is registered for `SITE_URL` only. Test both on production.
- **Caching.** An unpublished or deleted Post can stay in the RSS feed, and keep its OG card on the CDN, for up to about 10 minutes (`s-maxage=600`).
- **Watch the first CI run after pushing.** The e2e job's fresh-database path (create `portfolio_e2e`, migrate, seed) has never run in CI, so expect to fix something small there. The image is only pushed to GHCR from `main` after `verify` and `e2e` both pass.

## Moving to the private server

Only one host is live at a time. The move is a data copy plus env changes.

1. **Server prerequisites.** Docker with Compose, ports 80 and 443 open, and a clone of this repo at the commit you are deploying (Compose bind-mounts `Caddyfile` and `docker/backup.sh` from it). Log in to the registry if the package is private: `docker login ghcr.io`.
2. **Configure.** `cp .env.example .env` and set the app variables, plus:
   - `SITE_DOMAIN`: the public hostname Caddy serves.
   - `SITE_URL`: `https://<SITE_DOMAIN>`.
   - `AUTH_URL`: the same value as `SITE_URL`. Without it, sign-in ends at `https://0.0.0.0:3000/admin/sign-in?error=Configuration` and the app log shows `redirect_uri_mismatch`, because Auth.js builds its callback from the container's own address.
   - `POSTGRES_PASSWORD`: letters and digits only. Compose interpolates it into `DATABASE_URL` without URL-encoding, so symbols break the connection string. Compose builds `DATABASE_URL` for `app` and `migrate` from `POSTGRES_*`, so the `DATABASE_URL` in `.env` is ignored there.
   - `APP_IMAGE`: pin to a commit tag built by CI, for example `ghcr.io/<owner>/portfolio:<sha>` (the owner lowercased, the full 40-character commit sha). Avoid `:latest` so a rollback is one edit.
3. **Copy the data.** Start only the database, then dump from Neon with a Postgres 17 client and restore into the compose `db`:

   ```bash
   docker compose up -d db
   export NEON_DATABASE_URL='<direct, unpooled URL of the production branch>'
   docker run --rm -e NEON_DATABASE_URL postgres:17 sh -c 'exec pg_dump -Fc "$NEON_DATABASE_URL"' > portfolio.dump
   docker compose exec -T db pg_restore -U portfolio -d portfolio --no-owner --no-acl < portfolio.dump
   ```

   Use your `POSTGRES_USER` and `POSTGRES_DB` in place of `portfolio` if you changed them. Media stays in R2, so there is nothing else to copy. Take this dump just before the DNS switch: Reactions added on Vercel after it are not carried over.

4. **Start everything.** `docker compose --profile prod up -d`. This runs `migrate` (a no-op on restored data), then `app`, `caddy` and `backup`.
5. **Update the external pieces.** If the hostname changes, change the GitHub OAuth app's callback URL to `https://<SITE_DOMAIN>/api/auth/callback/github`, and change the prod media bucket's CORS `AllowedOrigins` to the new origin. If the hostname is unchanged, both stay as they are.
6. **Switch DNS** to the server (lower the TTL a day earlier). Caddy gets its certificate on the first requests after DNS points at it; watch `docker compose logs caddy`. Then check `https://<SITE_DOMAIN>/api/health` returns `db: "ok"` and sign in at `/admin`. Pause the Vercel project once happy.

**Rollback.** Older `:<sha>` tags exist for each `main` push. Set `APP_IMAGE` back to the previous commit tag and run `docker compose --profile prod up -d`. Migrations only move forward, so if the bad release added one, restore the latest dump instead of just swapping the image.

### Server notes

- **Keep the app port unpublished.** Only Caddy is exposed. Rate limiting trusts the `X-Forwarded-For` header as Caddy sets it, and publishing port 3000 would let anyone spoof it.
- **Check Docker's IPv6 and userland proxy.** If Docker's userland proxy fronts IPv6 clients, they all reach Caddy from one address and share a single rate-limit bucket. Enable IPv6 properly and set `"userland-proxy": false` in `/etc/docker/daemon.json`, restart Docker, then confirm two different IPv6 clients are not throttled together.
- **Backups live on the same host as the data.** The `backups` volume sits next to `pgdata`, so a dead disk takes both. The `backup` service writes a dump on start and then every 24 hours, and keeps the 10 newest of those (restarts count towards the 10; dumps you make under other names are never removed). Copy the dumps off-host, for example with `rclone sync` from the volume's path (`docker volume inspect <project>_backups`) to the R2 backups bucket.
- To restore a dump: `docker compose exec -T db pg_restore -U portfolio -d portfolio --clean --if-exists --no-owner --no-acl < portfolio.dump`.

## Owner checklist

Needs your accounts and secrets, so it has to be done by hand.

- [ ] R2 backups bucket exists with a 14-day lifecycle rule, and the five Actions secrets are set.
- [ ] Merge to `main` first: GitHub only runs scheduled workflows, and only lists **Run workflow**, for workflow files on the default branch. GitHub also disables scheduled workflows after 60 days without repository activity, so re-enable it under Actions if the nightly dumps stop.
- [ ] Run **Actions > Backup > Run workflow**. It goes green and one `db/<timestamp>.dump` object appears in the backups bucket.
- [ ] Push to `main`. The Vercel build succeeds, with the migration step in its log.
- [ ] `${SITE_URL}/api/health` returns `{"success":true,"data":{"db":"ok"}}`.
- [ ] Signing in with the Owner's GitHub account at `${SITE_URL}/admin` reaches the dashboard. A different GitHub account is refused.
- [ ] The first CI run on GitHub is green, including the e2e job.
- [ ] A Reaction on a published Post works on the production URL.
- [ ] Uploading an image in the dashboard succeeds (this proves the R2 CORS rule and `PUBLIC_MEDIA_BASE_URL`).
