# Deployment

How JagaBox is packaged and run on a server. The step-by-step runbook, with commands, is [`deploy/README.md`](../../deploy/README.md). The overall architecture is in [`architecture.md`](./architecture.md) section 5.

## 1. Shape of a deployment

- One server runs the web app, the API, and PostgreSQL in containers, behind a reverse proxy that terminates HTTPS.
- One origin: the web app at `/`, the API at `/api`. The session cookie stays first-party, and the boards reach `/api/v1/device/*` on the same host.
- The web container publishes a port, and only on loopback. The API and the database are reachable only inside the container network.
- The landing page (`apps/landing`) is a separate static site and is not part of this deployment.
- Two ways to run the containers, both in `deploy/`: `compose.yaml` for Docker Compose or Podman Compose, and `quadlet/` for rootless Podman managed by systemd.

## 2. Images and migrations

GitHub Actions (`.github/workflows/images.yml`) builds two images for `linux/amd64` and pushes them to GitHub Container Registry, so nobody has to build on the server.

| Image | Contents |
|---|---|
| `ghcr.io/<owner>/jagabox-api` | `oven/bun` slim, multi-stage, user `bun`. Runs the API on port 3000. The same image runs the migrations (`bun run db:migrate:deploy`) and `bun run master:create`, so it carries the Prisma CLI and OpenSSL. Caches go to `/tmp`. |
| `ghcr.io/<owner>/jagabox-web` | `nginx-unprivileged` (non-root, port 8080). Serves the built SPA with the route fallback, proxies `/api` and `/health` to `API_UPSTREAM`, limits request bodies to 1 MB, never caches `index.html`, caches `/assets/` for a long time, and answers `/healthz` for the container check. |

| Trigger | Tags |
|---|---|
| Git tag `vX.Y.Z` | `X.Y.Z`, `X.Y`, `latest`, `sha-<short>` |
| Manual run (`workflow_dispatch`) | `staging`, `sha-<short>` |

The workflow uses plain `docker buildx` commands and `GITHUB_TOKEN` with `packages: write`, without third-party actions. In production, pin a `sha-` tag or an exact version, so a rollback is one changed value.

Migrations never run when the API starts. The deployer runs them as a one-off container from the API image, with `MIGRATION_DATABASE_URL` pointing at the migration role. The compose file has this as the `migrate` service in the `tools` profile.

PostgreSQL uses three roles (owner, migration, and application; [`database.md`](./database.md) section 1). In the compose setup, `deploy/postgres/init-roles.sh` creates them on the first start of an empty database.

## 3. Device traffic, TLS, and a CDN

- The boards connect over the public internet to the same host as the apps. A private network such as Tailscale is fine for a staging copy, but the boards cannot use it.
- When a CDN such as Cloudflare terminates TLS in front of the reverse proxy, the boards see the CDN's certificate chain. The firmware trusts a full CA bundle for this reason ([`device-communication.md`](./device-communication.md) section 2).
- The CDN needs a rule that skips WAF and bot challenges for `/api/v1/device/*`. A board cannot solve a challenge, and every device request carries its own Device Key.
- The CDN's minimum TLS version must allow TLS 1.2, which is what the boards negotiate.

## 4. Configuration and secrets

- No secret is in an image or in the repository. The API reads `DATABASE_URL` (application role), `RESEND_API_KEY`, `EMAIL_FROM`, `NOTIFICATION_SECRET_KEY`, and `TRUSTED_PROXY_IP_HEADER` from an environment file on the server, mode `0600`. The image sets `EVIDENCE_DIR`, `HOST`, and `PORT`.
- `MIGRATION_DATABASE_URL` is never in the API's environment, only in the one-off migration run.
- Leave `NODE_ENV` unset in production, so the session cookie keeps its `Secure` attribute.
- Set `TRUSTED_PROXY_IP_HEADER` to a header that the proxy in front overwrites with the client IP. Rate limits and the audit log depend on it.
- `deploy/env.example` lists every variable with a placeholder. Server addresses, user names, port plans, and tokens stay out of the repository.

## 5. Evidence photo storage

- The API keeps alarm photos in the directory named by `EVIDENCE_DIR`: required, an absolute path, no default. The API refuses to start without it. On start it creates the directory with mode `0700` if it is missing, checks that it can write there, and removes half-written `.incoming/*.part` files. Photos are files with mode `0600` at `<yyyy>/<mm>/<uuid>.jpg` (`api-contracts.md` section 9).
- In a container: `EVIDENCE_DIR=/var/lib/jagabox/evidence`, on a named volume mounted **only into the API container**. The rest of the API container stays read-only, because the API writes only to this volume. The container user must own the volume, or the API stops at start with "EVIDENCE_DIR is not writable by the API.".
- The reverse proxy and the web server never serve this directory or volume. The apps get photos only through the API's authorized route.
- Uploads are refused with `503 storage_unavailable` while less than 1 GB is free on the volume's disk, so photos never fill the disk that PostgreSQL also uses. At the upload limits one camera can add up to about 18 MB an hour (60 photos of 300 KB); real alarms are rare, but size the disk with that ceiling in mind.
- Photos are deleted 90 days after they are received.
- Local development: set `EVIDENCE_DIR` in `apps/api/.env` to an absolute path outside the repository and outside any served folder, for example under `~/.local/share/jagabox/evidence`.

## 6. Backups

The deploy files do not set up backups. Set them up before the installation holds real data:

- Back up the PostgreSQL database (a `pg_dump`) and the evidence volume together, at about the same time, so photo rows and files match after a restore.
- Keep the backups off the server.
- Test a restore.

A restore tolerates missing photo files: a photo whose file is gone fails to send to Telegram as `photo_unavailable`, and the cleanup removes its row after 90 days.

## 7. Stopping and restarting

The API container has no init process: the API itself is PID 1 and handles `SIGTERM` (`podman stop`, `docker stop`, `systemctl restart`) and `SIGINT`. On either signal it:

1. Stops its background timers and ends the Telegram queue run before the next message. Messages not yet sent stay pending and go out after the next start.
2. Stops accepting connections and waits up to 6 seconds for running requests and background passes. Connections still open at that point are closed.
3. Closes its database connections and exits with code 0.

If these steps take longer than 9 seconds, the API exits with code 1; a second signal exits at once. Both limits stay under the 10-second stop timeout that Docker and Podman use by default, so do not lower that timeout.

A clean stop takes about a second and logs `Received SIGTERM, shutting down`. When background work outlasts the 6 seconds, the log names it, for example `Background work still running at the deadline (notification worker), stopping without it`.

A new database connection gives up after 5 seconds. A database that cannot be reached therefore fails the request or background pass with an error instead of holding it, and a stop, open.
