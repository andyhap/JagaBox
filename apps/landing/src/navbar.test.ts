import { describe, expect, test } from 'bun:test'
import { compactLayout, FULL_LAYOUT, lengthToPx, type NavbarMetrics } from './navbar'

// Close to the real laptop pill at 1440px: the logo and name, then the language, theme and
// GitHub buttons.
const laptop: NavbarMetrics = {
  width: 1080,
  paddingStart: 20,
  paddingEnd: 20,
  brandWidth: 118,
  gap: 16,
  actionsWidth: 264,
  middleInset: 24,
  targetWidth: 512,
}

describe('compactLayout', () => {
  test('shortens the pill to the design width, evenly from both sides', () => {
    const layout = compactLayout(laptop)
    expect(layout.shift).toBe(284)
  })

  test('keeps the flat middle between the end caps, which slide in by the shift', () => {
    const layout = compactLayout(laptop)
    const middleWidth = 1080 - 2 * 24
    const middleLeft = 1080 / 2 - (middleWidth * layout.middleScale) / 2
    // The middle's edge moves exactly as far as the caps do, so it stays tucked under them.
    expect(middleLeft).toBeCloseTo(24 + layout.shift)
  })

  test('stays wide enough for the brand and the buttons, such as the longer Indonesian ones', () => {
    const layout = compactLayout({ ...laptop, actionsWidth: 380 })
    const compactWidth = 1080 - 2 * layout.shift
    expect(compactWidth).toBe(20 + 118 + 16 + 380 + 20)
    expect(compactWidth).toBeGreaterThan(laptop.targetWidth)
  })

  test('never grows the pill or moves things outward', () => {
    expect(compactLayout({ ...laptop, width: 400 })).toEqual({ shift: 0, middleScale: 1 })
    expect(compactLayout({ ...laptop, targetWidth: 1200 }).shift).toBe(0)
  })

  test('falls back to the full pill before anything is measured', () => {
    expect(compactLayout({ ...laptop, width: 0 })).toEqual(FULL_LAYOUT)
  })
})

describe('lengthToPx', () => {
  test('reads rem and px lengths', () => {
    expect(lengthToPx('18rem', 16)).toBe(288)
    expect(lengthToPx(' 25.5rem ', 16)).toBe(408)
    expect(lengthToPx('300px', 16)).toBe(300)
  })

  test('treats anything else as 0', () => {
    expect(lengthToPx('', 16)).toBe(0)
    expect(lengthToPx('50%', 16)).toBe(0)
    expect(lengthToPx('calc(1rem)', 16)).toBe(0)
  })
})
