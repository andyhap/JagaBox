# Deploying JagaBox

This runbook covers a self-hosted JagaBox: the API, the web app, and PostgreSQL in containers, with HTTPS from a reverse proxy in front. The landing page is separate and is hosted on Vercel (`apps/landing`).

Every value in this folder is a placeholder. Never commit a real hostname, IP address, port plan, Linux user, password, or token.

## What runs where

```text
board / browser ──HTTPS──▶ reverse proxy (or CDN/tunnel ▶ reverse proxy)
                                  │  http://127.0.0.1:<web port>
                                  ▼
                           jagabox-web (nginx, port 8080)
                           ├─ /            the SPA, with the route fallback
                           ├─ /api/*       proxied to jagabox-api:3000
                           └─ /health      proxied to jagabox-api:3000
                                  │
                                  ▼
                           jagabox-api (Bun, port 3000, not published)
                           ├─ PostgreSQL (role jagabox_app)
                           └─ evidence volume /var/lib/jagabox/evidence (API only)
```

- The browser, the mobile app, and the boards all use one origin. The session cookie therefore stays first-party, and the boards reach `/api/v1/device/*` on the same host.
- Only the web container publishes a port, and only on `127.0.0.1`. The API and the database are not reachable from outside the container network.

## Images

`.github/workflows/images.yml` builds both images for `linux/amd64` and pushes them to GHCR:

| Image | Contents |
|---|---|
| `ghcr.io/<owner>/jagabox-api` | The API on port 3000. The same image runs the one-off migration (`bun run db:migrate:deploy`) and `bun run master:create`. |
| `ghcr.io/<owner>/jagabox-web` | The built SPA behind unprivileged nginx on port 8080, with `/api` proxied to `API_UPSTREAM`. |

| Trigger | Tags |
|---|---|
| Git tag `vX.Y.Z` | `X.Y.Z`, `X.Y`, `latest`, `sha-<short>` |
| Manual run (Actions > Images > Run workflow) | `staging`, `sha-<short>` |

In production, pin a `sha-` tag (or an exact version). Then a rollback means changing one value back.

Both containers run as non-root with a read-only root filesystem, a tmpfs on `/tmp`, all capabilities dropped, and `no-new-privileges`. Secrets are never in an image. They come from an environment file at run time.

## 1. Log in to GHCR (only if the packages are private)

Create a GitHub personal access token (classic) with only the `read:packages` scope. Then log in on the server, with the token piped in so it stays out of shell history:

```sh
podman login ghcr.io -u <github-user> --password-stdin < /path/to/token-file
# Docker: docker login ghcr.io -u <github-user> --password-stdin < /path/to/token-file
```

Delete the token file afterwards. If the packages are public, skip this step.

## 2. Write the environment file

```sh
cp deploy/env.example deploy/jagabox.env
chmod 0600 deploy/jagabox.env
```

Edit `deploy/jagabox.env` on the server with an editor, so no value lands in shell history. `deploy/*.env` is ignored by Git. Things to know:

- **`DATABASE_URL`** uses the restricted application role. **`MIGRATION_DATABASE_URL`** uses the migration role, and only the migration run reads it.
- **`EMAIL_FROM`** is the sender of recovery email, as `no-reply@example.com` or `SmartSafe <no-reply@example.com>`. Its domain must be verified in your Resend account.
- **`NOTIFICATION_SECRET_KEY`** is 32 random bytes in base64 (`openssl rand -base64 32`). Keep a copy somewhere safe. Losing it means entering the Telegram Bot Token again.
- **`TRUSTED_PROXY_IP_HEADER`** names the header that the proxy in front **overwrites** with the client IP. The API uses it for rate limits and the audit log. See [Client IP](#client-ip).
- **`NODE_ENV`** stays unset. The session cookie then keeps its `Secure` attribute, so sign-in works only over HTTPS. That is intended.
- **`EVIDENCE_DIR`** is set by the image to `/var/lib/jagabox/evidence`, which is the evidence volume.

## 3a. Run with Compose (Docker or Podman)

Run these commands from the repository root. They need only `deploy/compose.yaml`, `deploy/postgres/init-roles.sh`, and your env file, so a checkout of the repository is enough. No build is needed.

```sh
C="docker compose --env-file deploy/jagabox.env -f deploy/compose.yaml"
# Podman: C="podman-compose --env-file deploy/jagabox.env -f deploy/compose.yaml"

$C pull
$C up -d db                                   # first start creates the roles and the database
$C --profile tools run --rm migrate           # apply migrations once, as the migration role
$C up -d                                      # API and web
$C exec api bun run master:create --name "Full Name" --email you@example.com
```

- **`deploy/postgres/init-roles.sh`** runs only on the first start with an empty data volume. It creates `jagabox_owner` (no login), `jagabox_migrate`, `jagabox_app`, and the `jagabox` database, as described in `docs/system-design/database.md` section 1.1.
- **`master:create`** asks for the password twice without echoing it. Run it once.
- **Check the stack:**
  - `curl http://127.0.0.1:<web port>/health` answers `{"status":"ok",...}`.
  - `curl -I http://127.0.0.1:<web port>/monitoring` answers `200` (the SPA fallback).

  Sign-in only works once HTTPS is in front, because the cookie is `Secure`.

## 3b. Run with rootless Podman and Quadlet

`deploy/quadlet/` holds generic units for a dedicated Linux user. This setup expects **your own PostgreSQL**, with the three roles from `database.md` section 1.1 (or from `deploy/postgres/init-roles.sh`). It is not part of these units.

1. **Install the units.** Copy `jagabox.network`, `jagabox-evidence.volume`, `jagabox-api.container`, and `jagabox-web.container` to `~/.config/containers/systemd/`. In the copies, replace `OWNER`, `TAG`, and `PORT` (the loopback port for the reverse proxy).
2. **Write the API environment file.** Create `~/.config/jagabox/api.env` (mode `0600`) with only these five variables: `DATABASE_URL`, `RESEND_API_KEY`, `EMAIL_FROM`, `NOTIFICATION_SECRET_KEY`, and `TRUSTED_PROXY_IP_HEADER`. Never put the migration URL in it.
3. **Run the migration once.** Keep the migration URL in a separate `0600` file:

   ```sh
   podman run --rm --network jagabox --read-only --tmpfs /tmp \
     --env-file ~/.config/jagabox/migrate.env \
     ghcr.io/<owner>/jagabox-api:<tag> bun run db:migrate:deploy
   ```

   `migrate.env` holds only `MIGRATION_DATABASE_URL`. If PostgreSQL runs on the host rather than in the `jagabox` network, use a host address that the container can reach. With rootless Podman, `host.containers.internal` works for that.
4. **Start the services.**

   ```sh
   systemctl --user daemon-reload
   systemctl --user start jagabox-api jagabox-web
   podman exec -it jagabox-api bun run master:create --name "Full Name" --email you@example.com
   ```

   For the services to start at boot without a login, run `loginctl enable-linger <user>` once as an administrator.

## 4. Update and roll back

The order for an update is always pull, then migrate, then restart:

1. Pick the new tag, for example `sha-abc1234` from the workflow run.
2. Set it as `JAGABOX_TAG` (Compose) or in `Image=` (Quadlet).
3. Pull the images.
4. Run the migration (step 3a or 3b). It does nothing when there is nothing new.
5. Restart:
   - Compose: `$C up -d`
   - Quadlet: `systemctl --user daemon-reload && systemctl --user restart jagabox-api jagabox-web`
6. Check `/health`.

A clean restart of the API takes about a second, and its log shows `Received SIGTERM, shutting down`. `Shutdown took too long` or a warning that the container had to be killed means something held up the stop; see `docs/system-design/deployment.md` section 7.

**Roll back** by setting the previous `sha-` tag and restarting. Migrations only move forward, so a rollback across a migration needs the older code to accept the newer schema. Check the release notes, or restore the backup taken before the update.

## 5. Reverse proxy rules

These rules apply to any reverse proxy:

- **Public HTTPS only.** Plain HTTP only redirects to HTTPS.
- **Forward everything to the web container on its loopback port.** Never point the proxy at the evidence volume or any host directory.
- **Limit request bodies to 1 MB.** Evidence photos are at most 300 KB. The web container also enforces 1 MB.
- **Overwrite `X-Real-IP` with the client address** on every request, and set `X-Forwarded-Proto`. Never pass a client-supplied `X-Real-IP` through.
- **Do not add authentication, challenges, or caching on `/api/`.** The boards and the mobile app cannot solve them.
- **Security headers come from the web container:** HSTS (one year, this host only), `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`, and a Content-Security-Policy that allows only the same origin (no external fonts or scripts). A CDN may add its own HSTS; keep `includeSubDomains` off unless every subdomain is on HTTPS.

### Example: Traefik with the File Provider

Save this as a file in Traefik's dynamic configuration directory. Replace `jagabox.example.com`, the entrypoint names, the certificate resolver, and the port.

```yaml
http:
  routers:
    jagabox:
      entryPoints: [websecure]
      rule: "Host(`jagabox.example.com`)"
      middlewares: [jagabox-body-limit]
      service: jagabox-web
      tls:
        certResolver: letsencrypt    # or omit when a CDN/tunnel terminates TLS in front

  middlewares:
    jagabox-body-limit:
      buffering:
        maxRequestBodyBytes: 1048576

  services:
    jagabox-web:
      loadBalancer:
        servers:
          - url: "http://127.0.0.1:8080"   # JAGABOX_WEB_PORT / the Quadlet PublishPort
```

Traefik sets `X-Forwarded-Proto` itself and overwrites `X-Real-IP` with the address of the peer it accepted the connection from. With `TRUSTED_PROXY_IP_HEADER=X-Real-IP`, the API therefore sees the real client IP when clients connect to Traefik directly.

## 6. Behind a CDN or tunnel (for example Cloudflare)

When a CDN or a tunnel sits in front of the reverse proxy, TLS ends at the CDN edge. This changes three things.

### Skip WAF and bot challenges for device routes

The boards cannot run JavaScript or solve a challenge page. Add a rule that skips the WAF managed rules, Bot Fight Mode or Super Bot Fight Mode, and any challenge for:

```text
(http.host eq "jagabox.example.com" and starts_with(http.request.uri.path, "/api/v1/device/"))
```

Keep caching off for `/api/*`. In Cloudflare, use a WAF custom rule with the action **Skip** (all remaining custom rules, the managed rules, and Super Bot Fight Mode) for this expression. Also check that "Browser Integrity Check" and "Under Attack" mode do not apply to it.

The device routes still require a Device Key in the `Authorization` header. The API is the real check.

### Client IP

Behind a tunnel, every request reaches Traefik from the tunnel connector, so `X-Real-IP` holds the connector's address. Trust the CDN's header instead:

- **Cloudflare:** `TRUSTED_PROXY_IP_HEADER=CF-Connecting-IP`. This is safe only when the origin accepts traffic from Cloudflare alone, for example through Cloudflare Tunnel with no other public route. Otherwise anyone could send that header.
- **Other CDNs:** use the header that the CDN overwrites on every request, under the same condition.

### Which CA the boards see

The boards verify the certificate of the CDN edge, not one issued for your server. The firmware trust store must therefore hold the root CAs that the CDN may use for your hostname. A CDN can switch between CAs, so include all of them, not just the one you see today.

Check the chain that is served now from a machine outside your network:

```sh
openssl s_client -connect jagabox.example.com:443 -servername jagabox.example.com -showcerts </dev/null
```

Give the root CA names (the last certificate's issuer) to whoever builds the firmware. For Cloudflare, see its documentation on edge certificate CAs. The device side is described in `docs/system-design/device-communication.md` section 2.

## 7. Before real data: backups

Backups are not set up by these files. Before real users or real data, decide where backups go and how often they run. Back up the PostgreSQL dump and the evidence volume together, at about the same time (`docs/system-design/deployment.md` section 6).
