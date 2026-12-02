# Deployment Plan

**Status:** repository part implemented on 2 Dec 2026 (ticket JB-010); the owner's production deploy on the VPS is online since 3 Dec 2026 (Quadlet, health and Master login checked from outside); the device `whoami` check, the root CA for the boards, and backups are still open. The decisions are in section 3. Files: `apps/api/Containerfile`, `apps/web/Containerfile` (with `apps/web/deploy/`), `.dockerignore`, `.github/workflows/images.yml`, and `deploy/` (`compose.yaml`, `quadlet/`, `env.example`, `postgres/init-roles.sh`, and the runbook `README.md`). Both images were built locally with Podman and the compose stack passed a smoke test (section 3b). Recorded first on 25 Nov 2026. The confirmed hosting direction (one VPS for web, API, and PostgreSQL behind a reverse proxy) is in `architecture.md` section 5. Section 5 records the evidence photo volume decided on 30 Nov 2026 (ticket JB-005).

## 1. Background

An earlier staging deploy was written and then removed from `main` on 25 Nov 2026. It is kept on the owner's local `staging` branch and in Git history (commit `55e6044`). It packed `HEAD` with `git archive`, copied it to the VPS with a PowerShell script, built the image on the VPS with rootless Podman, ran it as a Quadlet user service behind Traefik (reachable through Tailscale only), and rolled back if `/health` failed.

Problems with that approach:

- It depends on a Windows/PowerShell script and owner-specific local config.
- The image is built on the VPS, using CPU and memory that production needs.
- Nobody else can deploy or self-host JagaBox from it.

Parts worth reusing: the multi-stage, non-root, read-only-ready `apps/api/Containerfile` and the hardened Quadlet unit (loopback-only port, read-only filesystem, dropped capabilities, healthcheck, CPU and memory limits).

## 2. Direction: prebuilt images on GHCR

GitHub Actions builds the images and pushes them to GitHub Container Registry (`ghcr.io/<owner>/jagabox-...`). The owner pulls them manually on the VPS and restarts the service. Anyone else can pull the same images and self-host.

Decided by the project owner on 25 Nov 2026:

- **Trigger and tags:** pushing a Git tag `v*` (for example `v0.1.0`) builds and pushes `:0.1.0`, `:0.1`, `:latest`, and `:sha-<short>`. A manual run (`workflow_dispatch`) can build any branch as `:staging`.
- **Visibility:** the GHCR package stays private while the repository is private. The VPS logs in once with a classic personal access token limited to `read:packages`. The package becomes public when the repository is made public.
- **Owner's VPS:** rootless Podman with the hardened Quadlet unit, changed from building locally to `Image=ghcr.io/...`. Updating is `podman pull` followed by a service restart.
- **Self-hosting:** a `deploy/compose.yaml` (API, web, PostgreSQL; which services it holds depends on the open image question in section 3) for Docker Compose or Podman Compose, next to the Quadlet files.

## 3. Decided on 2 Dec 2026 (ticket JB-010 resumed)

- Images: API and web (a small static server with the SPA route fallback and `/api` proxied to the API, one origin for the session cookie). The landing page stays on Vercel.
- Platform: `linux/amd64` only.
- Migrations: a one-off run of the API image with `MIGRATION_DATABASE_URL` (migration role), started by the owner. Never on API start.
- Deploy files live on `main` under `deploy/`, generic and open-source-ready: no owner hostnames, IPs, Linux users, ports, or tokens.
- Device traffic: the boards connect to the **public production** deploy. Staging stays private (Tailscale only); it is not used by the boards.
- TLS through a CDN or tunnel: when a CDN such as Cloudflare terminates TLS in front of the reverse proxy, the boards see the CDN's certificate chain. The firmware trust store must cover the root CAs that the CDN may use, and the CDN needs a rule that skips WAF and bot challenges for `/api/v1/device/*` (`device-communication.md` section 2).
- Backups: decided later, but before real users or real data (open item in `CHECKLIST.md`).

## 3b. Implementation (2 Dec 2026)

- API image: `oven/bun:1.4.3-slim`, multi-stage, user `bun`, OpenSSL for Prisma's schema engine, so the same image runs `bun run db:migrate:deploy` and `bun run master:create`. Caches go to `/tmp`; it runs with a read-only root filesystem and a tmpfs on `/tmp`. About 540 MB, because it carries the Prisma CLI for migrations.
- Web image: `nginxinc/nginx-unprivileged:1.28-alpine` (non-root, port 8080). SPA fallback, `/api` and `/health` proxied to `API_UPSTREAM`, 1 MB body limit, no-cache `index.html`, long-lived `/assets/`, and `/healthz` for the container check.
- Workflow: plain `docker buildx` commands, no third-party actions; `GITHUB_TOKEN` with `packages: write`.
- Compose: `postgres:18` with a first-start script that creates the three roles; the API has no published port, the web port binds to loopback; `migrate` is a `tools` profile service.
- Local check (Podman 5.8 and podman-compose 1.5): both images built; the migration applied every migration as the migration role on a read-only filesystem; `/health` through the web answered `ok`; `/monitoring` returned `index.html`; `master:create` and sign-in through the `/api` proxy worked with a `Secure` cookie; `GET /api/v1/device/whoami` without a key answered `401`; a 1.2 MB body answered `413`. Not checked: the GitHub workflow run, Docker Compose itself, and the Quadlet units on a real systemd user session.

## 3a. Still open (earlier list)

The items above replace the first four points below, which are kept for history.


- Which images to publish: API only, or API and web (a small static server with the SPA route fallback and `/api` proxied to the API, keeping one origin for the session cookie). Deferred by the owner. The landing page stays on Vercel either way.
- How self-hosters run migrations (for example a one-off container run with `MIGRATION_DATABASE_URL`). Migrations never run automatically inside the API container.
- CPU architectures: `linux/amd64` only, or also `linux/arm64`.
- Where the deploy files live on `main` (for example `deploy/`), environment-neutral and without owner-specific values.
- The public route for device traffic: devices cannot use Tailscale, so `/api/v1/device/*` needs a public HTTPS route (`device-communication.md` section 8).
- The rest of the P1 deploy list: production domain and certificate, the backup schedule and where backups go, `Secure` cookie and `TRUSTED_PROXY_IP_HEADER` behind the proxy, and the 1 MB request limit at the proxy.

## 4. Rules that already apply

- No secrets in images or in the repository. The API reads `DATABASE_URL` (runtime role), `RESEND_API_KEY`, `NOTIFICATION_SECRET_KEY`, and `EVIDENCE_DIR` from an environment file on the server, mode 0600.
- The API container connects with the restricted application role; migrations use the separate migration role (`database.md` section 1).
- Server addresses, user names, ports, and tokens stay out of the repository.

## 5. Evidence photo storage

Decided by the project owner on 30 Nov 2026 (ticket JB-005; storage and 90-day retention decided 25 Nov 2026, `device-communication.md` section 6). The API side is implemented; the container setup below is not, like the rest of this plan.

- The API keeps alarm photos in the directory named by `EVIDENCE_DIR`: required, an absolute path, no default. The API refuses to start without it. On start it creates the directory with mode `0700` if it is missing, checks that it can write there, and removes half-written `.incoming/*.part` files. Photos are files with mode `0600` at `<yyyy>/<mm>/<uuid>.jpg` (`api-contracts.md` section 9).
- In a container (Docker or Podman, on the VPS or self-hosted): `EVIDENCE_DIR=/var/lib/jagabox/evidence`, on a named volume mounted **only into the API container**. The rest of the API container can stay read-only, because the API writes only to this volume. The container user must own the volume, or the API stops at start with "EVIDENCE_DIR is not writable by the API.".
- The reverse proxy and the web server never serve this directory or volume. The apps will get photos only through the API (JB-009).
- Backups include the evidence volume together with the PostgreSQL dump, taken at about the same time, so photo rows and files match after a restore. Missing files are tolerated: a photo whose file is gone fails to send as `photo_unavailable`, and the cleanup removes its row after 90 days.
- Uploads are refused with `503 storage_unavailable` while less than 1 GB is free on the volume's disk, so photos never fill the disk that PostgreSQL also uses. At the upload limits one camera can add up to about 18 MB an hour (60 photos of 300 KB); real alarms are rare, but size the disk with that ceiling in mind.
- Local development: set `EVIDENCE_DIR` in `apps/api/.env` to an absolute path outside the repository and outside any served folder, for example under `~/.local/share/jagabox/evidence`.
