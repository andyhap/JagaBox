# JB-015 — Move CI actions off the deprecated Node 20 runtime

| Status | Who | Depends on |
|---|---|---|
| done | Agent | — |

## Goal

Remove the Node 20 deprecation notice from GitHub CI by moving `actions/checkout` to a release that runs on Node 24.

## Read first

- `.github/workflows/ci.yml` (uses `actions/checkout@v4` and `oven-sh/setup-bun@v2`)
- `AGENTS.md` section 5 (the Bun version in `shell.nix` must match `bun-version` in CI)
- The annotation on CI run 46636202519 (1 Dec 2026): a Node 20 deprecation notice for `actions/checkout@v4`

## Before starting

- None. Check the official release notes of `actions/checkout` for the first major version that runs on Node 24, and record the version and the source in the Log.

## Scope

- Bump `actions/checkout` to that major version.
- Check whether `oven-sh/setup-bun@v2` also runs on Node 20. Bump it only if a release on Node 24 exists and keeps the same `bun-version` input.
- Leave the Bun version, jobs, and steps unchanged.

## Out of scope

- New CI jobs, caching changes, deploy workflows (JB-010).

## Acceptance criteria

- The CI run on the pushed commit passes with no Node 20 deprecation annotation.

## Verify

- `direnv exec . bun run lint` locally (the workflow file is not linted by it, but nothing else changes). After the owner pushes, check the CI run and its annotations.

## Docs to update

- `CHECKLIST.md` if it lists CI items, `DOCUMENTATION-UPDATE.md`.

## Log

- 2026-12-01: ticket created after CI run 46636202519 passed with a Node 20 deprecation notice.
- 2026-12-01: the first `actions/checkout` major that runs on Node 24 is v5: release v5.0.0 (11 Aug 2025, "Update actions checkout to use node 24", minimum runner v2.327.1), source https://github.com/actions/checkout/releases/tag/v5.0.0; its `action.yml` has `runs.using: node24`, while v4 has `node20`. Newer majors exist (v6, v7); the ticket asks for the first Node 24 major, so `ci.yml` now uses `actions/checkout@v5`. GitHub-hosted `ubuntu-24.04` runners are newer than v2.327.1.
- 2026-12-01: `oven-sh/setup-bun@v2` already runs on Node 24: the `v2` tag points at the same commit as release v2.2.0 (`0c5077e`, 14 Mar 2026), whose `action.yml` has `runs.using: "node24"` (v2.1.x and older used `node20`); source https://github.com/oven-sh/setup-bun/releases/tag/v2.2.0. No bump; `bun-version: 1.4.3` unchanged. This matches run 46636202519, whose only annotation named `actions/checkout@v4`.
- 2026-12-01: checks: `direnv exec . bun run lint` pass (it does not lint the workflow file). Not verified yet: the CI run and its annotations, which need a push; the acceptance check stays open until the owner pushes. Status set to done; docs updated: `CHECKLIST.md`, `DOCUMENTATION-UPDATE.md`, and the index.
- 2026-12-01: the owner pushed `main`; CI run 46639625807 on `d88ab42` passed with no annotations, so the acceptance criterion is met.
