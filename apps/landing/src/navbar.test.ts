import { describe, expect, test } from 'bun:test'
import { compactLayout, FULL_LAYOUT, lengthToPx, type NavbarMetrics } from './navbar'

// Close to the real phone pill at 390px: logo, then the language, theme, GitHub, and menu buttons.
const phone: NavbarMetrics = {
  width: 358,
  paddingStart: 16,
  paddingEnd: 12,
  logoWidth: 34,
  gap: 16,
  linksLeft: 0,
  linksWidth: 0,
  actionsWidth: 176,
  targetWidth: 288,
}

// Close to the real desktop pill at 1440px, with the six links in the middle.
const desktop: NavbarMetrics = {
  width: 1080,
  paddingStart: 20,
  paddingEnd: 20,
  logoWidth: 34,
  gap: 16,
  linksLeft: 250,
  linksWidth: 430,
  actionsWidth: 264,
  targetWidth: 816,
}

describe('compactLayout', () => {
  test('shortens the phone pill to the design width, evenly from both sides', () => {
    const layout = compactLayout(phone)
    expect(layout.shift).toBe(35)
    expect(layout.scale).toBeCloseTo(288 / 358)
    expect(layout.linksShift).toBe(0)
  })

  test('centres the desktop links between the logo and the controls', () => {
    const layout = compactLayout(desktop)
    expect(layout.shift).toBe(132)
    const roomStart = 132 + 20 + 34 + 16
    const roomEnd = 1080 - 132 - 20 - 264 - 16
    const linksCentre = 250 + 430 / 2 + layout.linksShift
    expect(linksCentre).toBeCloseTo((roomStart + roomEnd) / 2)
    // Nothing overlaps: the links stay inside the room.
    expect(linksCentre - 430 / 2).toBeGreaterThanOrEqual(roomStart)
    expect(linksCentre + 430 / 2).toBeLessThanOrEqual(roomEnd)
  })

  test('stays wide enough for longer labels, such as the Indonesian ones', () => {
    const layout = compactLayout({ ...desktop, linksWidth: 520 })
    const compactWidth = 1080 - 2 * layout.shift
    expect(compactWidth).toBe(20 + 34 + 16 + 520 + 16 + 264 + 20)
    expect(compactWidth).toBeGreaterThan(desktop.targetWidth)
  })

  test('never grows the pill or moves things outward', () => {
    expect(compactLayout({ ...phone, width: 288 })).toEqual({ shift: 0, linksShift: 0, scale: 1 })
    expect(compactLayout({ ...phone, targetWidth: 900 }).shift).toBe(0)
  })

  test('falls back to the full pill before anything is measured', () => {
    expect(compactLayout({ ...phone, width: 0 })).toEqual(FULL_LAYOUT)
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
