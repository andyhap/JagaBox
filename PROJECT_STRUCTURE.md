# Project Structure — SmartSafe / JagaBox

This tree distinguishes the files and folders currently established from planned locations. Generated folders such as `node_modules/` and `dist/` are intentionally excluded because they are recreated by installation/build commands.

```text
JagaBox/
├── .git/                              # Git metadata (local)
├── .gitignore                         # Ignore dependencies, build outputs, secrets, local databases
├── AGENTS.md                          # Single shared coding-agent instruction file
├── README.md                          # Project overview and run commands
├── PROJECT_STRUCTURE.md               # This repository map
├── CHECKLIST.md                       # Progress: done, fixes, to verify, pending team decisions (FE/BE)
├── package.json                       # Root React/Vite scripts and Bun workspace declaration
├── bun.lock                           # Bun lockfile for root/workspaces
├── index.html                         # Vite HTML entry; applies the saved theme before first paint
├── vite.config.ts                     # Vite configuration
├── tsconfig.json                      # TypeScript project references/config
├── tsconfig.app.json                  # App TypeScript config
├── tsconfig.node.json                 # Tooling/Node config
├── eslint.config.js                   # ESLint config
│
├── public/                            # Current public frontend assets
│   ├── favicon.svg
│   └── icons.svg
│
├── src/                               # Frontend: React + TypeScript
│   ├── App.tsx                        # Routes; app shell with sidebar, or standalone auth pages
│   ├── App.css                        # App shell layout
│   ├── index.css                      # Global styles, light/dark tokens, theme transition, viewport scaling
│   ├── main.tsx                       # React entry point
│   ├── components/                    # Shared reusable UI components
│   │   ├── ui/                        # Icons, banner, metric cards, filter controls, pagination, modal, theme toggle
│   │   └── layout/                    # Sidebar, page header, shared Page.css (incl. buttons)
│   ├── lib/
│   │   ├── router.ts                  # Minimal History API router (no dependency)
│   │   ├── theme.ts                   # Light/dark theme state and circular transition
│   │   ├── dateRanges.ts              # Relative date-range filters
│   │   ├── paginate.ts                # List pagination
│   │   ├── formatTime.ts              # WIB timestamp formatting
│   │   ├── lib.test.ts                # bun test for the helpers above
│   │   └── demoMetrics.ts             # Shared illustrative metric placeholders
│   └── features/                      # Design previews with static demo data
│       ├── dashboard/                 # Route "/"
│       ├── monitoring/                # Route "/monitoring"
│       ├── alerts/                    # Route "/alerts-events" (filters + *.test.ts)
│       ├── camera/                    # Route "/camera-evidence" (filters + *.test.ts)
│       ├── settings/                  # Route "/settings", Profile tab (UI only, no backend yet; validation + *.test.ts)
│       └── auth/                      # Routes "/login", "/forgot-password" (UI only, no backend yet; validation + *.test.ts)
│   # Planned as features are implemented:
│   # ├── lib/api/                      # API client
│   # └── types/                        # Shared frontend types
│
├── api/                               # Backend: Bun + Elysia workspace
│   ├── package.json                   # Current backend dependencies/scripts
│   ├── .env.example                   # Placeholder environment values
│   ├── prisma.config.ts               # Prisma CLI config
│   ├── prisma/                        # schema.prisma and migrations (users, sessions)
│   ├── scripts/
│   │   └── create-master.ts           # One-time CLI that creates the first Master
│   └── src/
│       ├── index.ts                   # Validates env and starts the server
│       ├── app.ts                     # Elysia app, safe error handler, GET / and GET /health
│       ├── lib/                       # Env, database client, errors, account, password, token, rate limit, session guard
│       ├── routes/                    # HTTP routes (auth so far)
│       ├── services/                  # Account and session logic
│       └── generated/                 # Prisma client from `bun run db:generate` (not committed)
│   # Planned later: plugins/, types/
│
├── firmware/                          # Planned: embedded code; not created yet
│   ├── esp32-controller/              # Planned: main ESP32 firmware
│   └── esp32-cam/                     # Planned: separate camera firmware
│
├── docs/                              # Project documentation
│   ├── frontend.md                    # General frontend guidelines
│   ├── backend.md                     # General backend/API guidelines
│   └── system-design/
│       ├── architecture.md             # System architecture and decisions
│       ├── data-flow.md                # Conceptual device/API/user flows
│       ├── database.md                 # Conceptual entities and persistence questions
│       ├── authentication.md           # Hybrid authentication, session, and password policies
│       ├── authorization.md            # Master/Member roles and account lifecycle
│       └── api-contracts.md             # Proposed API operations/contracts
│
└── smartsafe-dashboard-handoff/       # Local Figma design handoff for each screen
    ├── README.md                      # How to use the design references
    ├── reference/                     # Visual target screenshots, one *-reference.png per screen
    └── docs/                          # One *-design-handoff.md per screen: layout, content, constraints
        └── settings-account-design-handoff.md # Accepted Settings / Profile (Account) handoff
```

## Root package and workspace

The root is the Vite frontend package and declares `api/` as a Bun workspace. The frontend's dependencies and scripts remain in root `package.json`; the API owns its separate `api/package.json`. One root `bun.lock` is used for the workspace. Do not move the frontend into `apps/dashboard/` unless the project owner deliberately changes the layout.

## Agent instructions

`AGENTS.md` is the only shared agent-instruction file in this repository. Do not create or rely on `CLAUDE.md`. Project-specific implementation details belong in `docs/system-design/` or a scoped handoff document.

## Current versus planned

**Current/created:** root Vite app, Bun workspace configuration, `api/package.json`, `api/src/index.ts`, root agent/doc files, system-design documents including PostgreSQL, hybrid authentication and authorization designs, screen handoffs and reference screenshots, Dashboard, Monitoring, Alerts & Events, and Camera & Evidence UIs as static design previews with clearly labeled demo data, Login and Forgot Password UIs without a backend connection, Account Settings handoff (Profile tab only), and light/dark themes.

**Planned, not yet implemented:** Dashboard/Monitoring/Alerts & Events/Camera & Evidence connected to real API data, Login and Forgot Password connected to real authentication/recovery, Account Settings Profile backend integration, the new-password overlay for recovery, production SPA route fallback, profile and account management endpoints, password recovery endpoints, notification delivery, evidence storage, firmware code, CI/CD, and verified VPS deployment. Settings Notifications and Device Connection designs remain under revision. Empty planned folders need not be created until work begins.
