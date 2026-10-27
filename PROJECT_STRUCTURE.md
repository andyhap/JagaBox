# Project Structure — SmartSafe / JagaBox

This tree distinguishes the files and folders currently established from planned locations. Generated folders such as `node_modules/` and `dist/` are intentionally excluded because they are recreated by installation/build commands.

```text
JagaBox/
├── .git/                              # Git metadata (local)
├── .gitignore                         # Ignore dependencies, build outputs, and secrets
├── AGENTS.md                          # Single shared coding-agent instruction file
├── README.md                          # Project overview and run commands
├── PROJECT_STRUCTURE.md               # This repository map
├── package.json                       # Root React/Vite scripts and Bun workspace declaration
├── bun.lock                           # Bun lockfile for root/workspaces
├── index.html                         # Vite HTML entry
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
│   ├── App.tsx                        # App shell: sidebar + Dashboard page
│   ├── App.css                        # App shell layout
│   ├── index.css                      # Global styles and design tokens (CSS variables)
│   ├── main.tsx                       # React entry point
│   ├── components/                    # Shared reusable UI components
│   │   ├── ui/icons.tsx               # Inline SVG icons
│   │   └── layout/Sidebar.tsx(.css)   # Sidebar navigation
│   └── features/
│       └── dashboard/                 # Dashboard design preview (static demo data)
│           ├── DashboardPage.tsx
│           ├── Dashboard.css
│           ├── demoData.ts            # Illustrative placeholders, not live telemetry
│           └── components/            # Header, banner, metric cards, panels
│   # Planned as features are implemented:
│   # ├── features/
│   # │   ├── monitoring/
│   # │   ├── alerts/
│   # │   ├── camera-evidence/
│   # │   └── settings/
│   # ├── lib/                          # API client and shared utilities
│   # └── types/                        # Shared frontend types
│
├── api/                               # Backend: Bun + Elysia workspace
│   ├── package.json                   # Current backend dependencies/scripts
│   └── src/
│       └── index.ts                   # Current GET / and GET /health scaffold
│   # Planned later: routes/, services/, plugins/, lib/, types/, tests/
│   # Planned for Vercel only after adapter/deployment is validated: vercel.json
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
│       └── api-contracts.md             # Proposed API operations/contracts
│
└── smartsafe-dashboard-handoff/       # Local Figma design handoff for later UI implementation
    ├── README.md                      # How to use the design references
    ├── reference/
    │   └── dashboard-reference.png     # Visual target screenshot
    └── docs/
        └── dashboard-design-handoff.md # Design tokens, layout, content, and constraints
```

## Root package and workspace

The root is the Vite frontend package and declares `api/` as a Bun workspace. The frontend's dependencies and scripts remain in root `package.json`; the API owns its separate `api/package.json`. One root `bun.lock` is used for the workspace. Do not move the frontend into `apps/dashboard/` unless the project owner deliberately changes the layout.

## Agent instructions

`AGENTS.md` is the only shared agent-instruction file in this repository. Do not create or rely on `CLAUDE.md`. Project-specific implementation details belong in `docs/system-design/` or a scoped handoff document.

## Current versus planned

**Current/created:** root Vite app, Bun workspace configuration, `api/package.json`, `api/src/index.ts`, root agent/doc files, four system-design documents, Dashboard reference screenshot/specification, Dashboard UI as a static design preview with clearly labeled demo data.

**Planned, not yet implemented:** Dashboard connected to real API data, other pages (Monitoring, Alerts & Events, Camera & Evidence, Settings, Login), database engine/migrations, authentication, final API routes beyond smoke tests, notification delivery, evidence storage, firmware code, CI/CD, and verified Vercel deployment. Empty planned folders need not be created until work begins.
