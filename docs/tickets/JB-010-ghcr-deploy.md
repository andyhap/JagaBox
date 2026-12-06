# JB-010 — Prebuilt images on GHCR and the VPS deploy

| Status | Who | Depends on |
|---|---|---|
| done | Agent (repo files) + owner (VPS) | — |

## Goal

Build the API and web images in GitHub Actions, push them to GHCR, and document a generic deploy that anyone can follow. The owner then runs it on the VPS as a public production deploy over HTTPS, so the hardware team can connect the boards in JB-008.

## Read first

- `docs/system-design/deployment.md` (sections 2 to 6; decisions of 25 Nov and 2 Dec 2026)
- `docs/system-design/architecture.md` section 5 (hosting)
- `docs/system-design/device-communication.md` sections 2 (TLS) and 8 (device routes must be public)
- `docs/system-design/database.md` section 1 (runtime and migration roles)
- `apps/api/src/env.ts` or the env validation (every variable the API needs)
- The earlier deploy files on the owner's local `staging` branch (commit `55e6044`): `apps/api/Containerfile` and the hardened Quadlet unit are worth reusing. Read them with `git show 55e6044:<path>`. Never copy owner-specific values out of them.

## Before starting

Owner decisions on 2 Dec 2026:

- **Images:** API and web. The landing page stays on Vercel.
- **Where the boards connect:** the **public production** deploy, through the owner's public ingress. Staging stays private (Tailscale only) and is not part of this ticket.
- **Platform:** `linux/amd64` only.
- **Migrations:** a one-off run of the API image with `MIGRATION_DATABASE_URL`, started by the owner. The API never migrates on start.
- **Backups:** decided later. Before real users or real data, this must be decided (open item in `CHECKLIST.md`).
- **Open source:** every file in the repository is generic and works with any reverse proxy. No owner hostnames, IPs, Linux users, ports, or tokens.

No questions left. Images are rebuilt by a manual workflow run whenever `main` changes, so ongoing API changes are not a blocker.

## Scope (agent, in the repository)

- **`apps/api/Containerfile`:**
  - Multi-stage and non-root, ready for a read-only root filesystem.
  - Has a healthcheck on `GET /health`.
  - Holds what the one-off migration run and `create-master` need.
  - Reuse the earlier file.
- **`apps/web/Containerfile`:**
  - The built SPA served by a small static server running as non-root.
  - SPA route fallback.
  - `/api` proxied to the API container, so the session cookie stays on one origin.
  - Pick a well-known base image and record the choice in the Log.
- **`.github/workflows/images.yml`:**
  - Builds both images for `linux/amd64` and pushes them to `ghcr.io/<owner>/jagabox-api` and `jagabox-web`.
  - Tag `v*` gives `:X.Y.Z`, `:X.Y`, `:latest`, and `:sha-<short>`. `workflow_dispatch` gives `:staging` and `:sha-<short>`.
  - Uses `GITHUB_TOKEN` with `packages: write` only.
  - Keep the existing CI workflow as it is.
- **`deploy/compose.yaml`:** API, web, and PostgreSQL for self-hosting.
  - Named volumes for the database and for `EVIDENCE_DIR`; the evidence volume is mounted into the API only.
  - Ports bound to loopback by default.
  - Secrets come from an env file, never from the compose file.
- **`deploy/quadlet/`:** generic Quadlet units for rootless Podman, with placeholders.
  - Loopback-only ports, read-only root filesystem, dropped capabilities.
  - Healthcheck, CPU and memory limits.
  - The evidence volume.
- **`deploy/env.example`:** every variable with a placeholder, the `0600` note, `EVIDENCE_DIR=/var/lib/jagabox/evidence`, and the `Secure` cookie and `TRUSTED_PROXY_IP_HEADER` settings explained.
- **`deploy/README.md`:** the generic runbook:
  - log in to GHCR when the package is private;
  - pull the images;
  - write the env file;
  - run the migration once;
  - create the Master with the CLI in a one-off run;
  - start the services and update them later;
  - roll back to an earlier `:sha-` tag.

  It also covers the reverse proxy rules:
  - public HTTPS;
  - a 1 MB request limit (photos are at most 300 KB);
  - never serve the evidence volume;
  - forward the client IP.

  Include an example for Traefik with the File Provider. Add a section for a CDN or tunnel in front, for example Cloudflare:
  - a WAF/bot-protection skip rule for `/api/v1/device/*`, because boards cannot solve challenges;
  - which client-IP header to trust;
  - the CA that the boards will see.

## Scope (owner, on the VPS; not done by the agent)

- Production container setup under the production Linux user, following `deploy/README.md` and the VPS fieldbook.
- DNS and tunnel ingress for the production hostname, and the Traefik router on the public entrypoint.
- The production database and its runtime and migration roles, plus the env file.
- The first migration and `create-master`.
- Check from outside: `GET /health`, then `GET /api/v1/device/whoami` with a Device Key from a machine that is not on Tailscale.
- Check which certificate chain the public hostname serves (for example with `openssl s_client -showcerts`), and give the root CA names to the hardware team for JB-008.

## Out of scope

- Staging on the VPS, backups (decided later), the landing page (Vercel).
- Firmware changes (JB-008).
- Multi-arch images.

## Acceptance criteria

- A manual workflow run on `main` pushes both images to GHCR. A `v*` tag pushes the version tags.
- `deploy/compose.yaml` starts a working stack on a clean machine from the README alone: health is OK, login works, and the SPA routes survive a reload.
- No secret, owner hostname, IP, or Linux user is in the repository.
- After the owner deploys: the public HTTPS `GET /health` answers, a device request with a valid key reaches the API through the ingress without a challenge page, and the web app works over HTTPS with the `Secure` cookie.

## Verify

- `direnv exec . bun run lint`, plus the existing tests and builds for the files touched.
- `podman build` (or `docker build`) for both images, and a local `compose up` smoke test, if a container runtime is available. If it is not, say so in the Log.
- The workflow run after the owner pushes.

## Docs to update

- `deployment.md`: status, the implemented files, and the section 3 decisions.
- `architecture.md` section 5, `device-communication.md` sections 2 and 8, `README.md`, `PROJECT_STRUCTURE.md`, `CHECKLIST.md`, `DOCUMENTATION-UPDATE.md`.

## Log

- 2026-11-25: ticket created as postponed.
- 2026-12-02: resumed by the owner so the hardware team has a public HTTPS API for JB-008. Owner decisions (see Before starting):
  - API and web images, `linux/amd64` only;
  - the boards use the public production deploy, and staging stays Tailscale only;
  - migrations as a one-off container run;
  - backups decided later, but before real data;
  - generic, open-source-ready deploy files.

  From the owner's VPS notes, which are not in the repository: the public ingress is a CDN tunnel in front of Traefik (File Provider) with rootless Podman and Quadlet. TLS ends at the CDN edge, so the boards see the CDN's certificate chain, not one issued for the VPS. Status set to ready.
- 2026-12-02: repository part done by the agent; the owner's VPS part is next, so the status is `in-progress`.
  - Files: `apps/api/Containerfile`, `apps/web/Containerfile` with `apps/web/deploy/` (nginx config), `.dockerignore` (replaces the old `.containerignore`; Docker and Podman both read it), `.github/workflows/images.yml`, `deploy/compose.yaml`, `deploy/quadlet/` (network, evidence volume, API, web), `deploy/env.example`, `deploy/postgres/init-roles.sh`, and `deploy/README.md`. `deploy/*.env` is ignored by Git.
  - Base images: `oven/bun:1.4.3-slim` for both builds, `nginxinc/nginx-unprivileged:1.28-alpine` for the web runtime (well known, non-root on port 8080, envsubst templates for `API_UPSTREAM`).
  - The API image keeps the Prisma CLI and its schema engine (OpenSSL installed), so one image serves the API, the migration run, and `master:create`; about 540 MB.
  - The workflow uses plain `docker buildx` instead of third-party actions, so no action needs a Node runtime update (JB-015).
  - The API has no published port in Compose or Quadlet; all traffic goes through the web container. The Quadlet setup expects the owner's own PostgreSQL.
  - Checks: Podman 5.8.9 (through `nix-shell`) built both images for `linux/amd64`. A podman-compose 1.5.0 smoke test with throwaway values: the init script created the roles; `run --rm migrate` applied all migrations on a read-only root filesystem; `/health` through the web answered `ok`; `/monitoring` returned `index.html` with `200`; `master:create` (in the running API container) and `POST /api/v1/auth/login` through the `/api` proxy worked, with a `Secure` session cookie; `GET /api/v1/device/whoami` without a key answered `401`; a 1.2 MB body answered `413`; the evidence directory belonged to `bun` with mode `0700`. The stack, volumes, and test values were removed afterwards. Lint, tests, and builds of the repository passed.
  - Not verified: the GitHub workflow run (needs a push), Docker Compose (only podman-compose was used), the Quadlet units under a real systemd user session, and anything on the VPS, CDN, or tunnel.
- 2026-12-03: owner checkpoint (production deploy). Owner-specific values (hostnames, Linux users, ports, paths, digests) stay in the owner's notes, not here.
  - PR #6 merged after CI passed. The Images workflow ran on `main` at `19d7c59` (`workflow_dispatch`, success) and pushed `:staging` and `:sha-19d7c59` for both images. The VPS runs both images pinned by digest, pulled with a read-only package token. Not yet confirmed: that the pinned digests are the `:sha-19d7c59` images.
  - Database: a separate production database with an owner role (no login), a migration role, and a runtime role; the env files are `0600` in a `0700` directory. The one-off migration run applied all 9 migrations.
  - Quadlet under a real systemd user session: network, evidence volume, API, and web units; the API has no published port and the web port is bound to loopback; read-only root filesystem, `/tmp` tmpfs, no new privileges, all capabilities dropped, resource limits. Both containers healthy; `/health` and `/healthz` answer 200 through the web container and through Traefik (File Provider router with a 1 MiB body limit).
  - The Master was created with `master:create` in the running API container and signed in on the public site.
  - CDN tunnel to Traefik, `TRUSTED_PROXY_IP_HEADER=CF-Connecting-IP`. A WAF rule for the production host and `/api/v1/device/*` skips the managed rules, bot fight mode, browser integrity check, and security level; it does not skip other custom rules or rate limiting. A cache rule bypasses the cache for `/api/*`.
  - Checked from outside Tailscale: public HTTPS `/health` 200 with `status: ok`, the web app loads, Master login works.
  - Still open: register a SmartSafe on production and call `GET /api/v1/device/whoami` with its Device Key from outside Tailscale (expect 200, no challenge page; also check that no other custom rule blocks it); read the served chain with `openssl s_client -showcerts` and give the root CA names to the hardware team; Docker Compose stays untested (production uses Quadlet). Backups stay open in `CHECKLIST.md`.
  - The demo PIN and card UIDs in commit `fd89f32` are intentional demo values, not real credentials (owner, 3 Dec 2026).
- 2026-12-03: owner checks on production:
  - `GET /api/v1/device/whoami` with a Device Key from outside Tailscale answered `200`, with no challenge page;
  - the session cookie is `Secure` over HTTPS;
  - the audit log records the real client IP, so the trusted proxy header is right;
  - the CDN zone's minimum TLS version is 1.2.

  Every acceptance criterion is now met. The status stays `in-progress` until the owner confirms that the hardware team has the TLS guide (`firmware/TLS.md`) together with the host name and the Device Key, which are sent privately.
- 2026-12-07: the owner confirmed that the hardware team received `firmware/TLS.md`, the API URL, and the Device Keys (sent privately), and that the ESP32-CAM connected to production and shows in Device Connection. Ticket `done`. Backups stay open in `CHECKLIST.md`; the board TLS tests stay in JB-008.
