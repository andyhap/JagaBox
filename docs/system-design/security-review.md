# Security review

The security controls built into the JagaBox API, web app, and deploy files, and what a deployer still has to set up outside the repository. This is a review of the code, not a penetration test.

## 1. Controls in the code

| Area | What the code does |
|---|---|
| Passwords | Argon2id (`Bun.password`, 64 MiB memory, 2 passes). |
| Sessions | 32 random bytes per token, stored only as a SHA-256 hash. The web cookie is `HttpOnly`, `Secure` (unless `NODE_ENV=development`), `SameSite=Lax`, path `/api`. Mobile uses a Bearer token and never a cookie. |
| CSRF | Every cookie request other than GET, HEAD, and OPTIONS needs `X-CSRF-Token`, an HMAC of the session token compared in constant time. Login only accepts JSON, which a cross-site form cannot send without a preflight. |
| Rate limits | Login per account and IP and per IP; password confirmation for Device Keys and the Safe PIN (5 per 15 minutes); recovery codes; failed Device Keys per IP (30 per 15 minutes) and requests per board (120 per minute). |
| Authorization | Every route outside sign-in and password recovery has a session or device guard. Master-only actions use `session: 'master'` on the server, not only hidden buttons. |
| Device Keys | 32 random bytes, stored only as a SHA-256 hash, shown once. A device token is refused on user routes and a session on device routes. |
| Photos | Stored in a private directory under a server-made key. The key is checked against its pattern and must resolve inside `EVIDENCE_DIR`. A file is accepted by its JPEG structure, not by its `Content-Type`. Files are served only through the authorized route (`Cache-Control: private, no-cache`, `nosniff`). The storage key is never returned. |
| Request size | 1 MB in the API and in the web container; photos at most 300 KB. |
| Errors | A 500 returns a generic message; details stay in the server log. |
| Audit | Account, notification, device, Safe PIN, and photo-delete actions are written in the same transaction as the change. |
| Secrets in Git | `.env` files and firmware `secrets.h` files are ignored. The examples and CI use placeholders. |
| Containers | Non-root, read-only root filesystem, a tmpfs on `/tmp`, all capabilities dropped, `no-new-privileges`. The API port is not published, and the web port only on loopback. |

## 2. HTTP headers from the web container

`apps/web/deploy/jagabox.conf.template` sends:

- `Strict-Transport-Security: max-age=31536000`, for this host only, without `includeSubDomains`.
- A `Permissions-Policy` that turns off the camera, microphone, geolocation, payment, and USB.
- On HTML responses, `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`.

The policy allows only the app's own origin. The Inter font is served from `apps/web/public/fonts` under the SIL Open Font License (`Inter-OFL.txt` next to it), and the theme script is a file (`public/theme-init.js`) instead of an inline script. Anything new that loads from another origin, such as a font, an image, or an analytics script, needs this header changed.

## 3. Known limits

- **In-memory rate limits.** They reset when the API restarts and are not shared between instances. This fits one API container; running the API more than once needs a shared store.
- **Development dependencies.** `bun audit` reports advisories in tooling dependencies: `cross-spawn` (Windows only) and `effect` through the Prisma CLI and config, and `ws`, `terser`, `glob`, `minimatch`, and `node-forge` through Expo and Metro. None is in the API's request path or the web bundle. Run `bun audit` before a release to see the current list.

## 4. Deployer checklist

These are outside the repository and are the deployer's job:

- Serve the site over HTTPS. Behind a CDN such as Cloudflare, use the strict TLS mode that checks the origin certificate.
- Add a CDN rule that skips WAF and bot challenges for `/api/v1/device/*`, because the boards cannot solve a challenge ([`deployment.md`](./deployment.md)).
- Keep tunnel software such as `cloudflared` up to date if you use it.
- Leave `NODE_ENV` unset in production, and set `TRUSTED_PROXY_IP_HEADER` to the header your proxy overwrites.
- Set up backups of the PostgreSQL database and the evidence volume, taken together, and test a restore ([`deployment.md`](./deployment.md) section 6).
