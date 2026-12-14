/*
 * Geometry for the navbar pill's compact state on a laptop with a mouse, from 1024px wide
 * (below that the bar turns into a pill without shrinking; see styles.css). The pill only
 * gets shorter from the sides: its height never changes (owner request, 3 Dec 2026). It
 * shortens to the brand (logo and JagaBox name) and the buttons; the links fade out in
 * place, so they take no room (owner request, 14 Dec 2026). Nothing in the navbar is
 * re-laid out while it animates: the pill's rounded end caps and the controls at each end
 * slide inward by `shift`, and the flat middle between the caps is scaled by `middleScale`
 * so its edges stay under them. These values are measured once per layout change (resize,
 * language, font load), never per scroll frame.
 */

export type NavbarMetrics = {
  /** Width of the full pill. */
  width: number
  /** Space from the pill's left edge to the brand. */
  paddingStart: number
  /** Space from the right end of the controls to the pill's right edge. */
  paddingEnd: number
  /** The logo and the JagaBox name. */
  brandWidth: number
  /** Gap between the brand and the controls. */
  gap: number
  actionsWidth: number
  /** Space from each end of the pill to its flat middle part. */
  middleInset: number
  /** The design's compact width. */
  targetWidth: number
}

export type CompactLayout = {
  shift: number
  middleScale: number
}

export const FULL_LAYOUT: CompactLayout = { shift: 0, middleScale: 1 }

/** Never narrower than its contents, so no control is covered, in either language. */
export function compactLayout(metrics: NavbarMetrics): CompactLayout {
  const { width, paddingStart, paddingEnd, brandWidth, gap, actionsWidth, middleInset } = metrics
  if (width <= 0) return FULL_LAYOUT

  const contentWidth = paddingStart + brandWidth + gap + actionsWidth + paddingEnd
  const compactWidth = Math.min(Math.max(metrics.targetWidth, contentWidth), width)
  const shift = Math.max((width - compactWidth) / 2, 0)

  const middleWidth = width - 2 * middleInset
  const middleScale = middleWidth > 0 ? (middleWidth - 2 * shift) / middleWidth : 1

  return { shift: round(shift), middleScale }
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
