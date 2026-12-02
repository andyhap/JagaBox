# JB-017 — Landing: hero comparison slider and theme-matched screenshots

| Status | Who | Depends on |
|---|---|---|
| done | Agent | — |

## Goal

Let the landing page show the product in both themes. The hero becomes an image comparison slider of the Dashboard (light against dark). The Features and Demo previews show the screenshot that matches the site's current theme.

## Read first

- `docs/design/handoffs/landing-page-design-handoff.md` sections 6 (Hero) and 15 (screenshot assets). Section 15 was updated on 2 Dec 2026 for this ticket.
- `docs/frontend.md`
- Existing code in `apps/landing/src/`:
  - `components/Preview.tsx` (browser frame, skeleton, placeholder, `Sample data` chip)
  - `screens.ts` (one `src` per screen today)
  - `theme.ts` (`useTheme()`, the view-transition theme switch)
  - `sections/Hero.tsx`, `sections/Features.tsx`, `sections/Demo.tsx`
  - `content.ts` (EN/ID copy)
  - `motion.ts` (reduced-motion handling)

## Before starting

Owner decisions (2 Dec 2026):

- **Hero:** an image comparison slider with the Dashboard in the light theme and the Dashboard in the dark theme. The user drags the divider to compare them.
- **Features and Demo:** every preview follows the site theme. The light theme shows the light screenshot and the dark theme shows the dark one.
- **Screenshots:** build the code now. No real screenshots exist yet. The owner adds the light and dark WebP files later, and only registers them in `screens.ts`. Until then the placeholders stay.
- This replaces the 7 Nov 2026 rule "one light screenshot for both themes" (handoff section 15).
- The owner approves the slider as an addition to the Figma hero, which shows a single static preview.

None left to settle.

## Scope

- **`screens.ts`:**
  - Each screen gets a `light` and a `dark` source, both optional, plus `sampleData`.
  - Update the comment that explains how to add a screenshot. Suggested file names: `/screens/<screen>-light.webp` and `/screens/<screen>-dark.webp`, about 2880 px wide.
- **`Preview`:**
  - Pick the source for the current theme with `useTheme()`.
  - If only one theme's file exists, show that one instead of the placeholder.
  - Keep the skeleton, the error fallback, and the `Sample data` chip.
  - Switching theme swaps the image without a layout jump.
- **Hero comparison slider** (new component):
  - Two stacked images in the same browser frame. The top image is clipped at the divider.
  - The divider has a visible handle and starts at 50 %.
  - Pointer and touch dragging work, and so does clicking or tapping a position.
  - Keyboard support: a focusable control with left/right arrows plus Home/End, as `role="slider"` or a native range input. It has an accessible name and value text in EN and ID, from `content.ts`.
  - Labels on each side say which theme it is (for example `Light` / `Dark`, `Terang` / `Gelap`).
  - Respect `prefers-reduced-motion` (no animated hint), and keep vertical scrolling on touch.
  - With only one or no screenshot, fall back to the normal `Preview` (placeholder or single image). Never show a broken slider.
  - Keep the hero sizes from handoff section 6 at 1440, 768, and 390, with no horizontal overflow.
- All new copy in both languages.

## Out of scope

- Taking the screenshots (owner, `CHECKLIST.md`).
- Changes to the web app, video, or GIF previews.
- New dependencies. `bun.lock` stays unchanged.

## Acceptance criteria

- With both Dashboard files registered, the hero slider works with mouse, touch, and keyboard, in both languages and both themes.
- With only light files registered, Features and Demo show the light image in both themes. With both registered, they follow the theme, including right after the theme switch.
- With nothing registered, the page looks exactly as it does today (placeholders).
- Tests cover choosing the source per theme and the fallbacks.

## Verify

- `direnv exec . bun run test`, `direnv exec . bun run lint`, `direnv exec . bun run build` (landing).
- To check the slider before real screenshots exist, use two temporary test images that are never committed. Record what could not be checked in a browser; the owner checks at 1440, 768, and 390.

## Docs to update

- Landing handoff sections 6 and 15 if the implementation adds details.
- `CHECKLIST.md` (landing items and the screenshot item: light and dark files).
- `README.md` or `PROJECT_STRUCTURE.md` if they describe `screens.ts`.
- `DOCUMENTATION-UPDATE.md`.

## Log

- 2026-12-02: ticket created with the owner's decisions above.
- 2026-12-02: done. `screens.ts` holds an optional `light` and `dark` file per screen with `sourceFor()` and `comparePair()`; `Preview` follows `useTheme()` and resets its load state per file; new `components/CompareSlider.tsx` in the hero (light left, dark right, keyboard step 5%). Tests in `screens.test.ts`. Checks: landing `bun run test` 23 pass, 0 fail; repo `bun run lint` pass; landing `bun run build` pass. Not verified: the slider and the per-theme swap in a browser (no screenshots yet, and no temporary test images were used); the owner checks at 1440, 768, and 390 once the Dashboard files exist.
