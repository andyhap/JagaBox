# JB-015 — Move CI actions off the deprecated Node 20 runtime

| Status | Who | Depends on |
|---|---|---|
| ready | Agent | — |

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
