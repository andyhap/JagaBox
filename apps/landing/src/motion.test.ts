import { describe, expect, test } from 'bun:test'
import { easeInOutCubic, revealOrder, scrollDuration } from './motion'

describe('easeInOutCubic', () => {
  test('starts at 0, passes the middle at 0.5, and ends at 1', () => {
    expect(easeInOutCubic(0)).toBe(0)
    expect(easeInOutCubic(0.5)).toBe(0.5)
    expect(easeInOutCubic(1)).toBe(1)
  })

  test('is slow at both ends and fast in the middle', () => {
    expect(easeInOutCubic(0.1)).toBeLessThan(0.1)
    expect(easeInOutCubic(0.9)).toBeGreaterThan(0.9)
  })

  test('never overshoots, even for progress outside 0 to 1', () => {
    expect(easeInOutCubic(-1)).toBe(0)
    expect(easeInOutCubic(2)).toBe(1)
  })
})

describe('scrollDuration', () => {
  test('grows with distance in both directions, within 600 to 1400 ms', () => {
    expect(scrollDuration(100)).toBe(600)
    expect(scrollDuration(2000)).toBeGreaterThan(scrollDuration(1000))
    expect(scrollDuration(-2000)).toBe(scrollDuration(2000))
    expect(scrollDuration(100_000)).toBe(1400)
  })
})

describe('revealOrder', () => {
  test('passes the position to CSS as --reveal-order', () => {
    expect(revealOrder(3)).toEqual({ '--reveal-order': 3 })
  })
})
