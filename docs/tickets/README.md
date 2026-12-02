# Tickets

Work units for the next sessions. One ticket is sized for one working session, so work does not pile up in a single long conversation. Tickets are committed to Git so that every machine, agent, and team member sees the same list. Never put secrets, server addresses, or real credentials in a ticket.

`CHECKLIST.md` stays the project-wide status overview. A ticket describes *how* to do one piece of it. Decisions live in `docs/system-design/`; a ticket links to them and never makes a new product decision on its own.

## Workflow for one session

1. Pick a ticket with status `ready` from the index below. Check that every ticket in its **Depends on** list is `done`.
2. Read `AGENTS.md`, then every file under **Read first** in the ticket.
3. Settle the **Before starting** questions with the project owner. Do not answer them with assumptions.
4. Set the ticket status to `in-progress` (in the ticket and in the index).
5. Do only what is in **Scope**. Anything found outside it becomes a note in the ticket or a new ticket.
6. Run the checks under **Verify** and record the real results in the ticket's **Log**.
7. Update the documents named under **Docs to update** and the matching `CHECKLIST.md` items.
8. Set the status to `done`, add a dated line to the **Log**, and commit locally. Push only when the owner asks.

Project rules that apply to every ticket:

- Agents do not apply database migrations by default. The agent changes `apps/api/prisma/schema.prisma` and prepares the migration; the project owner creates or applies it with `bun run db:migrate:dev` / `bun run db:migrate:deploy` inside the nix shell.
  - Exception: when the owner explicitly allows it for one ticket, the agent may apply that ticket's migration to the **local** dev and test databases only (check first that the URLs point to the local server), and records it in the ticket's Log. Staging and production are always migrated by the owner. Decided by the owner on 30 Nov 2026; first used in JB-004, and again in JB-005 and JB-006.
- Use the toolchain from `shell.nix` (`direnv exec . bun ...`). Do not change `bun.lock` or add dependencies unless the ticket says the owner approved it.
- Do not implement a screen without a Figma design. A ticket that needs one stays `blocked` until the design exists.
- Commits use the owner's git identity and carry no AI attribution.

## Statuses

| Status | Meaning |
|---|---|
| `ready` | Can start now |
| `blocked` | Waits for the dependency or decision named in the ticket |
| `postponed` | Decided to do later |
| `in-progress` | Being worked on in a session |
| `done` | Finished and verified |

## Index

| ID | Title | Who | Status | Depends on |
|---|---|---|---|---|
| [JB-001](./JB-001-door-forced-category.md) | Add the `alarm.door_forced` category and rename the access label | Agent | done | — |
| [JB-002](./JB-002-device-registry-and-tokens.md) | Device registry and device tokens | Agent + owner (migration) | done | — |
| [JB-003](./JB-003-heartbeat-and-telemetry.md) | Heartbeat, telemetry, Offline and Stale | Agent + owner (migration) | done | JB-002 |
| [JB-004](./JB-004-device-events-and-notifications.md) | Device events and their notifications | Agent + owner (migration) | done | JB-001, JB-002, JB-003 |
| [JB-005](./JB-005-evidence-upload.md) | Evidence photo upload, storage, and Telegram photos | Agent + owner (migration) | done | JB-004 |
| [JB-006](./JB-006-safe-pin-sync-api.md) | Safe PIN sync (API side) | Agent + owner (migration) | done | JB-002, JB-003 |
| [JB-007](./JB-007-firmware-into-repo.md) | Move the firmware into the repository | Hardware team | in-progress | — |
| [JB-008](./JB-008-firmware-server-connection.md) | Firmware changes for the server connection | Hardware team | blocked | JB-007; JB-003 to JB-006 for the server side (all done) |
| [JB-009](./JB-009-dashboard-read-api.md) | Dashboard read API and real data in the apps (split into JB-018 to JB-022) | Agent | in-progress | JB-003, JB-004, JB-005 (all done); design decisions settled 3 Dec 2026 |
| [JB-010](./JB-010-ghcr-deploy.md) | Prebuilt images on GHCR and the VPS deploy | Agent (repo files) + owner (VPS: online, device check and root CA left) | in-progress | — |
| [JB-011](./JB-011-device-connection-page.md) | Settings / Device Connection web page | Agent | done | JB-002, JB-003, JB-006 |
| [JB-012](./JB-012-live-device-status-in-shell.md) | Real device status in the sidebar card and header chip | Agent | done | JB-003, JB-011 |
| [JB-013](./JB-013-safe-pin-remove-or-reset.md) | Remove the safe PIN or reset it to the firmware default | Agent + hardware team + owner | blocked | JB-006, JB-011; decisions and design |
| [JB-014](./JB-014-smartsafe-deregister.md) | Deregister the SmartSafe | Agent + owner | blocked | JB-002, JB-011; decisions and design |
| [JB-015](./JB-015-ci-actions-node24.md) | Move CI actions off the deprecated Node 20 runtime | Agent | done | — |
| [JB-016](./JB-016-web-english-indonesian.md) | English and Indonesian in the web app | Agent | done | — |
| [JB-017](./JB-017-landing-theme-screenshots.md) | Landing: hero comparison slider and theme-matched screenshots | Agent | done | — |
| [JB-018](./JB-018-dashboard-read-api.md) | Dashboard read API: overview, telemetry, events, evidence | Agent | done | JB-009 decisions |
| [JB-019](./JB-019-web-dashboard-monitoring-real-data.md) | Web: Dashboard and Monitoring with real data | Agent | ready | JB-018 (done) |
| [JB-020](./JB-020-web-alerts-events-real-data.md) | Web: Alerts & Events with real data | Agent | ready | JB-018 (done) |
| [JB-021](./JB-021-web-camera-evidence-real-data.md) | Web: Camera & Evidence with real data | Agent | ready | JB-018 (done) |
| [JB-022](./JB-022-mobile-real-data.md) | Mobile: the four tabs with real data | Agent | ready | JB-018 (done) |

Work for people outside this list (designer revisions, landing screenshots, Vercel, EAS Build) stays in `CHECKLIST.md`.

## Ticket template

```markdown
# JB-000 — Title

| Status | Who | Depends on |
|---|---|---|
| ready | Agent | — |

## Goal
One or two sentences.

## Read first
- Files and sections.

## Before starting
- Questions for the owner, or "None".

## Scope
- What to build or change.

## Out of scope
- What not to touch.

## Acceptance criteria
- Checkable results.

## Verify
- Commands to run.

## Docs to update
- Files and CHECKLIST items.

## Log
- YYYY-MM-DD: what happened.
```
