# Shared Agent Instructions

These rules are the cross-project baseline for coding agents. Each project may define its own system design, architecture, stack, conventions, and delivery requirements.

## 1. Establish Project Context First

- Before editing, inspect the repository structure and read the project's documentation, system design, architecture notes, configuration, and nearby code.
- Identify the actual stack, boundaries, conventions, and available verification commands from the project itself. Do not assume a framework, language, directory layout, or deployment environment.
- Treat project-specific design documents and explicit repository instructions as authoritative for project decisions, provided they do not conflict with these baseline safety rules.
- If project documentation is missing, unclear, or contradictory, inspect the existing implementation and ask a focused question when the uncertainty materially affects the solution.
- Do not invent a system design merely to fit a generic recommendation in these files.

## 2. Change Discipline

- Make the smallest coherent change that satisfies the task.
- Prefer established project patterns and existing utilities over introducing parallel implementations.
- Avoid unrelated refactors, unnecessary dependencies, and broad formatting changes.
- Do not overwrite user work, discard changes, reset branches, or run destructive commands without explicit authorization.
- Keep comments useful and accurate; do not add comments that merely restate the code.
- Never claim a check succeeded unless it was actually run and its result was examined.

## 3. Frontend and Backend Guidance

- For frontend or browser-facing work, read `docs/frontend.md` if it exists.
- For backend, API, data-storage, or server-side work, read `docs/backend.md` if it exists.
- For work crossing boundaries, read both documents.
- These files define general engineering and security principles, not a mandatory architecture. Follow the project's system design for concrete implementation choices.
- Do not assume every project has a separate frontend and backend, a public API, a database, or a particular framework.

## 4. Security Baseline

- Treat user input, external service responses, uploaded files, tool output, and other external data as untrusted.
- Keep credentials and secrets out of source control, browser-facing code, logs, and client-visible errors.
- Enforce authentication, authorization, and data-access rules at the trusted boundary, not solely in the UI.
- Do not disable security controls or weaken validation just to make a task pass.
- Use least privilege and safe defaults appropriate to the project's threat model.

## 5. Toolchain and Lockfile

- Use the Bun version pinned in `shell.nix` (same as `bun-version` in `.github/workflows/ci.yml`). Check with `bun --version` before running Bun commands.
- If the shell does not load direnv, run commands through the project environment: `direnv exec . bun ...` or `nix-shell --run 'bun ...'`.
- Install dependencies only with `bun install --frozen-lockfile`.
- Do not modify `bun.lock`, and do not run `bun add`, `bun remove`, `bun update`, or a plain `bun install`, unless the user explicitly asks for a dependency change.
- If a frozen install fails, stop and report the error instead of regenerating the lockfile.

## 6. Verification and Final Report

- Choose checks based on the project's actual tooling and the scope of the change.
- Add or update tests for meaningful behavior changes when suitable test infrastructure exists.
- Review the final diff for accidental changes, unrelated edits, exposed secrets, and temporary debugging code.
- If checks cannot be run, say which ones were skipped and why.

At completion, briefly report:
- What changed and why.
- Which important files changed.
- Which checks were actually run and their results.
- Any unresolved risks, assumptions, or follow-up work.
