# Deployment Plan (DRAFT)

**Status:** DRAFT, not implemented, and the work is postponed. Recorded on 25 Nov 2026 so that work can resume from any machine. Nothing here is deployed, and `main` has no container or deploy files yet. The confirmed hosting direction (one VPS for web, API, and PostgreSQL behind a reverse proxy) is in `architecture.md` section 5.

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

## 3. Still open

- Which images to publish: API only, or API and web (a small static server with the SPA route fallback and `/api` proxied to the API, keeping one origin for the session cookie). Deferred by the owner. The landing page stays on Vercel either way.
- How self-hosters run migrations (for example a one-off container run with `MIGRATION_DATABASE_URL`). Migrations never run automatically inside the API container.
- CPU architectures: `linux/amd64` only, or also `linux/arm64`.
- Where the deploy files live on `main` (for example `deploy/`), environment-neutral and without owner-specific values.
- The public route for device traffic: devices cannot use Tailscale, so `/api/v1/device/*` needs a public HTTPS route (`device-communication.md` section 8).
- The rest of the P1 deploy list: production domain and certificate, backups, `Secure` cookie and `TRUSTED_PROXY_IP_HEADER` behind the proxy, and the 1 MB request limit at the proxy.

## 4. Rules that already apply

- No secrets in images or in the repository. The API reads `DATABASE_URL` (runtime role), `RESEND_API_KEY`, and `NOTIFICATION_SECRET_KEY` from an environment file on the server, mode 0600.
- The API container connects with the restricted application role; migrations use the separate migration role (`database.md` section 1).
- Server addresses, user names, ports, and tokens stay out of the repository.
