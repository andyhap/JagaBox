# Security review — 3 Dec 2026

A review of the repository before production use and before the repository goes public. It covers the API, the web app, the deploy files, and the dependencies. It is a code review, not a penetration test. The checks on Cloudflare and the VPS are listed at the end as open items.

## Checked and in order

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
| Secrets in Git | No real token, key, or password in tracked files. The examples and CI use placeholders. The demo PIN and card values in old commit `fd89f32` were confirmed as demo data. |
| Containers | Non-root, read-only root filesystem, a tmpfs on `/tmp`, all capabilities dropped, `no-new-privileges`. The API port is not published, and the web port only on loopback. |

## Changed in this review

- The web container (`apps/web/deploy/jagabox.conf.template`) now sends `Strict-Transport-Security: max-age=31536000` (this host only, no `includeSubDomains`) and a `Permissions-Policy` that turns off the camera, microphone, geolocation, payment, and USB. Both are on every response, including `/api/` and `/assets/`. This was checked with nginx 1.30 against the rendered template.

## Open items

1. **Dependency advisories.** `bun audit` lists 14 advisories (1 critical, 3 high, 8 moderate, 2 low). None is in the API's request path or the web bundle:
   - `cross-spawn` (critical) affects Windows only. It comes in through the Prisma CLI.
   - `effect` comes in through the Prisma config.
   - `ws`, `terser`, `glob`, `minimatch`, and `node-forge` come in through Expo and Metro tooling.

   Fixing them means `bun update` and a new `bun.lock`, which needs the project owner's approval.
2. ~~**No Content-Security-Policy on the web app.**~~ Done on 3 Dec 2026:
   - Inter 4 (variable, weights 400 to 700, latin and latin-ext) is served from `apps/web/public/fonts` under the SIL Open Font License (`Inter-OFL.txt` next to it), so no request goes to Google;
   - the theme script moved from inline to `public/theme-init.js`, so no hash is needed;
   - `apps/web/deploy/jagabox.conf.template` sends `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'` on HTML responses. Checked with the template in a local nginx and headless Chromium on every page: no violations and no request to another origin.
   - Anything new that loads from another origin (a font, an image, an analytics script) needs this header changed.
3. **In-memory rate limits.** They reset when the API restarts and are not shared between instances. This is fine for one API container on one VPS, but needs a shared store if the API ever runs more than once.
4. **Outside the repository (done by the project owner):**
   - Cloudflare SSL mode Full (strict);
   - a review of the WAF rules (the skip rule for `/api/v1/device/*` stays);
   - an up-to-date `cloudflared`;
   - backups (`CHECKLIST.md`).
