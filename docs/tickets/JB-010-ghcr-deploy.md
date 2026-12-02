# JB-010 — Prebuilt images on GHCR and the VPS deploy

| Status | Who | Depends on |
|---|---|---|
| postponed | Agent + owner | — |

## Goal

Build the images in GitHub Actions, push them to GHCR, and run them on the VPS with a manual pull, plus a compose file for self-hosting. Postponed by the owner on 25 Nov 2026.

## Read first

- `docs/system-design/deployment.md` (decisions and open points)
- `docs/system-design/architecture.md` section 5 (hosting)
- `docs/system-design/device-communication.md` section 8 (device routes must be public over HTTPS)
- The earlier deploy files on the owner's local `staging` branch (commit `55e6044`): `apps/api/Containerfile` and the Quadlet unit are worth reusing

## Before starting

- Settle the open points in `deployment.md` section 3, starting with which images to publish.

## Scope

- To be filled in when the work is picked up, from `deployment.md`.

## Log

- 2026-11-25: ticket created as postponed.
