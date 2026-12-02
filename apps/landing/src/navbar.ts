/*
 * Geometry for the navbar pill's compact state. The pill only gets shorter from the
 * sides: its height never changes (owner request, 3 Dec 2026). Nothing in the navbar is
 * re-laid out while it animates. The compact state is drawn with transforms alone: the
 * two halves of the pill and the controls at each end slide inward by `shift`, the
 * desktop links slide by `linksShift` to sit centred in the room left between them, and
 * the shadow is scaled by `scale`. These values are measured once per layout change
 * (resize, language, font load), never per scroll frame.
 */

export type NavbarMetrics = {
  /** Width of the full pill. */
  width: number
  /** Space from the pill's left edge to the logo. */
  paddingStart: number
  /** Space from the right end of the controls to the pill's right edge. */
  paddingEnd: number
  logoWidth: number
  /** Gap between the logo, the links, and the controls. */
  gap: number
  /** Where the links start, from the pill's left edge; ignored while they are hidden. */
  linksLeft: number
  /** 0 while the links are hidden (below 1024px, where they live in the menu). */
  linksWidth: number
  actionsWidth: number
  /** The design's compact width for this breakpoint. */
  targetWidth: number
}

export type CompactLayout = {
  shift: number
  linksShift: number
  scale: number
}

export const FULL_LAYOUT: CompactLayout = { shift: 0, linksShift: 0, scale: 1 }

/** Never narrower than its contents, so no control is covered, in either language. */
export function compactLayout(metrics: NavbarMetrics): CompactLayout {
  const { width, paddingStart, paddingEnd, logoWidth, gap, linksLeft, linksWidth, actionsWidth } = metrics
  if (width <= 0) return FULL_LAYOUT

  const hasLinks = linksWidth > 0
  const contentWidth =
    paddingStart + logoWidth + gap + (hasLinks ? linksWidth + gap : 0) + actionsWidth + paddingEnd
  const compactWidth = Math.min(Math.max(metrics.targetWidth, contentWidth), width)
  const shift = Math.max((width - compactWidth) / 2, 0)

  let linksShift = 0
  if (hasLinks) {
    const roomStart = shift + paddingStart + logoWidth + gap
    const roomEnd = width - shift - paddingEnd - actionsWidth - gap
    linksShift = (roomStart + roomEnd) / 2 - (linksLeft + linksWidth / 2)
  }

  return { shift: round(shift), linksShift: round(linksShift), scale: compactWidth / width }
}

function round(value: number): number {
  return Math.round(value * 100) / 100
}

/** A length such as `18rem` or `288px` in pixels; anything else counts as 0. */
export function lengthToPx(value: string, remPx: number): number {
  const match = /^\s*(-?\d*\.?\d+)(rem|px)\s*$/.exec(value)
  if (!match) return 0
  const amount = Number(match[1])
  return match[2] === 'rem' ? amount * remPx : amount
}
