# Staging API deploy

The staging API runs as a rootless Podman container on the project VPS, behind the shared Traefik, reachable only through Tailscale. The VPS holds no clone of this repository: each deploy sends the committed code from a laptop, builds the image on the VPS, and restarts the service.

```text
Laptop / phone on Tailscale
  -> Traefik entrypoint `staging`, bound to the VPS Tailscale address only
  -> router: /jagabox/... with the /jagabox prefix stripped
  -> 127.0.0.1:<port>, host loopback only
  -> container jagabox-api :3000, owned by the staging Linux user
  -> PostgreSQL staging database, runtime role
```

Server-specific values (addresses, Linux users, ports, paths) are deliberately not in this repository. They live in files matching `deploy/staging/*.local.*`, which Git ignores, and in the owner's VPS operations notes.

## Files

| File | Purpose |
|---|---|
| `apps/api/Containerfile` | API image, built from the repository root |
| `deploy/staging/deploy-api.ps1` | Run on the laptop for every deploy |
| `deploy/staging/remote-deploy-api.sh` | Run on the VPS by `deploy-api.ps1`, read from the deployed archive |
| `deploy/staging/jagabox-api.container` | Quadlet template; the deploy fills in the port and installs it for the staging user |
| `deploy/staging/traefik-router.example.yml` | Traefik router template, installed once by hand |
| `deploy/staging/api-staging.env.example` | Keys for the secret file on the VPS, created once by hand |
| `deploy/staging/staging.example.psd1` | Template for `staging.local.psd1`, the laptop-side server values |
| `deploy/staging/*.local.*` | Real values and the private runbook. Ignored by Git |

## One-time setup

1. Copy `staging.example.psd1` to `staging.local.psd1` and fill it in.
2. On the VPS: make sure the staging user has lingering enabled, add a Traefik entrypoint named `staging` bound to the Tailscale address only, allow it in the firewall on the Tailscale interface only, create the secret file (mode 0600) from `api-staging.env.example`, and install the router from `traefik-router.example.yml`.
3. Apply pending migrations from the laptop with `MIGRATION_DATABASE_URL` set to the staging migration role. Migrations never run inside the container.

Back up every server config before changing it, and check the existing routes still work afterwards.

## Deploying

Commit first: only committed code is deployed, and the script warns about uncommitted changes. Then, from the repository root on a laptop connected to Tailscale:

```powershell
.\deploy\staging\deploy-api.ps1
```

It needs only Git and the OpenSSH client built into Windows, no Podman or Docker on the laptop. The script:

1. Packs `HEAD` with `git archive`: the API, the lockfile, every workspace `package.json`, and `deploy/staging` (about 150 KB). Ignored files such as `.env` and `*.local.*` are never included.
2. Copies it to `/tmp` on the VPS with `scp`, then runs `remote-deploy-api.sh` over `ssh -t`, so `sudo` can ask for a password.
3. On the VPS: checks the user, lingering, and the secret file; builds the image as the staging user with CPU and memory capped; installs the Quadlet unit if it changed, backing up the old one; restarts `jagabox-api.service`; and waits up to 60 seconds for `/health`.
4. On success, prints the effective resource limits and the listening address. On failure, prints the last 60 log lines and switches back to the previous image.
5. Deletes the archive and the build directory either way, and prunes unused image layers older than three days.

The first build downloads the Bun base image and every package, so it takes a few minutes. Later builds reuse cached layers unless `bun.lock` or a `package.json` changed.

## Clients

Web, in `apps/web/.env.local`: `API_PROXY_TARGET=<staging address>/jagabox`. The browser stays on `http://localhost:5173` and Vite forwards `/api`. The session cookie keeps `Secure`; Chrome, Edge, and Firefox accept it on `localhost` over plain HTTP, Safari does not.

Mobile, in `apps/mobile/.env`: `EXPO_PUBLIC_API_URL=<staging address>/jagabox`, then restart the Expo dev server. The phone needs Tailscale connected. Plain HTTP works in development builds and Expo Go only.
