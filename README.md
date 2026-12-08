# Heidi Next Site (Legacy HTML Refactor)

This Next.js app keeps the original Heidi website design and refactors the HTML into valid React/Next syntax.

## What is preserved

- Original visual style and layout from legacy HTML
- Original CSS/JS theme assets (`/css`, `/js`, `/lib`, `/style.css`)
- Original detail pages available as static `.html` files in `public/`

## What is modernized

- Home and Portfolio are rendered by Next.js pages
- Detail pages are dynamic at `/portfolio/[slug]`
- Reusable detail templates:
  - `single`
  - `gallery3`
  - `carousel`
- Portfolio data is read/written from `../data/portfolio-items.json`
- Admin panel at `/admin` can manage artworks, template type, detail image lists, and uploads

## Run

```bash
cd /Users/tarek/Documents/Heidi/Heidi-website-v2/next-site
cp .env.example .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment

- `NEXT_ADMIN_PASSWORD` for `/admin` login
- Optional `PORTFOLIO_DATA_PATH` to override default JSON path
- Optional `PORTFOLIO_UPLOADS_PATH` to override uploaded files path

## CI/CD to Dokploy through Harbor

`.github/workflows/deploy-dokploy.yml` runs on pushes to `main` and manual dispatch.
Three dependent jobs test and typecheck the app, build and push commit and `latest` tags to
`harbor.kallioops.fi/hv/heidi-next-site`, then deploys the immutable image digest
to the existing Dokploy `website` application. Dokploy receives the same robot
credentials to pull the private image. The robot needs push and pull permissions
for the Harbor `hv` project.

Configure these in **tarek9900/hv-portfolio**, the separate repository in `next-site`:

| Setting | Type | Purpose |
| --- | --- | --- |
| `HARBOR_USER` | Optional variable | Overrides the default robot username `robot$hv+github-ci` |
| `HARBOR_SECRET` | Secret | Harbor robot token |
| `DOKPLOY_API_KEY` | Secret | Authenticate deployment requests |
| `SERVER_SSH_PRIVATE_KEY` | Secret | Private SSH tunnel to Dokploy |
| `NEXT_ADMIN_PASSWORD` | Secret | Website admin password, at least 16 characters |

The robot username is passed through action inputs and environment variables,
so its `$` is preserved literally. `REPOFLOW_TOKEN` is no longer used.

The Dokploy API remains private. SSH host verification uses `ci/hostkey_known_hosts`.
The existing `heidi-website-data` volume is mounted at `/data` for portfolio data
and uploads. Both `heidivestin.com` and `www.heidivestin.com` use HTTPS through
Dokploy. Runtime verification checks the deployed digest, homepage, writable
uploads, and rejection of forged admin cookies.

Deployment is gated on successful tests and the image build, and the build job passes its
exact Harbor digest to the deployment job. Only `main` can publish and deploy.

`.github/workflows/ci.yml` runs tests, type checking and builds for pull requests;
it does not publish images or deploy.
The `k8s/` manifests are legacy and are not used by the Dokploy pipeline.

## Garage photo storage

Production uploads use the private Garage bucket `heidi-photos` via
`http://kallio-garage:3900` on `dokploy-network`. The app uses S3 path-style
requests in region `garage`. The bucket is private; the website serves image
bytes at the existing `/uploads/<filename>` URLs. New uploads go only to Garage.
Missing Garage objects fall back to older local files; storage failures return
503 rather than silently saving to disk. Uploads are limited to 20 MB.

Dokploy deployment sets `PORTFOLIO_STORAGE=garage` and
`GARAGE_CONFIG_FILE=/data/.garage-storage.json`. The credential file is provisioned
on the VPS, owned by the app's UID 1000 with mode 0400 in `heidi-website-data`.
It contains `endpoint`, `region`, `bucket`, `accessKeyId`, and `secretAccessKey`.
It must never be committed, served publicly, or printed in logs. The key has
read/write access only to `heidi-photos`, without bucket administration rights.
No additional GitHub secrets are required. The root recovery copy is at
`/etc/garage/heidi-storage.json`.

Runtime verification performs an authenticated Garage write/read/checksum test,
then migrates legacy photos with `node scripts/garage-maintenance.mjs migrate`.
Migration verifies SHA-256 after upload, skips identical objects, refuses to
overwrite different objects, and retains every local original. It is safe to rerun.
Development defaults to local storage unless `PORTFOLIO_STORAGE=garage` is set.

Garage object data and metadata persist under `/srv/garage`, mounted at
`/var/lib/garage`. Back up `/srv/garage`, `/etc/garage`, and the website's
`heidi-website-data` volume (including portfolio JSON and the credential file).
Off-site backups are not configured; Garage currently runs on the same VPS.
