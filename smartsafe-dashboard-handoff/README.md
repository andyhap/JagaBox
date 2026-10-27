# SmartSafe Dashboard — Design Handoff

This folder keeps the local reference material for a future implementation of the SmartSafe Dashboard. It is design reference material, not an implementation prompt and not evidence that the UI is already built.

## Contents

- `reference/dashboard-reference.png` — visual reference screenshot. Use it as a comparison target; do not use the screenshot as a background or as a substitute for real UI components.
- `docs/dashboard-design-handoff.md` — design dimensions, content, colors, component layout, and implementation constraints.

## Use when implementation begins

1. Start the coding agent from the repository root.
2. Ensure it reads root `AGENTS.md`, `docs/frontend.md`, and relevant `docs/system-design/` documents.
3. Provide `docs/dashboard-design-handoff.md` and the screenshot as Dashboard-specific design references.
4. Implement with the existing root React + TypeScript + Vite setup and Bun commands (`bun run dev`, `bun run build`, and `bun run lint`).
5. Keep demo sensor values and event rows explicitly illustrative until a real API/device contract is implemented.

## Figma source

- File: SmartSafe Dashboard — Desktop
- Page: `04 Dashboard Desktop`
- Frame: `Dashboard / Desktop — 1440`
- Node ID: `4:2`
- URL: https://www.figma.com/design/dY7HjncxRnpJky5C4LCD3X/SmartSafe-Dashboard-%E2%80%94-Desktop?node-id=2-3&t=XYfcUxzBIqadtGMO-1
