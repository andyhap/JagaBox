import { describe, expect, test } from 'bun:test'
import { clampPosition, comparePair, positionForKey, positionFromPointer, sourceFor } from './screens'

const both = { light: '/l.webp', dark: '/d.webp', sampleData: true }
const lightOnly = { light: '/l.webp', sampleData: true }
const darkOnly = { dark: '/d.webp', sampleData: true }
const none = { sampleData: true }

describe('sourceFor', () => {
  test('picks the file for the current theme', () => {
    expect(sourceFor(both, 'light')).toBe('/l.webp')
    expect(sourceFor(both, 'dark')).toBe('/d.webp')
  })

  test('uses the only file in both themes', () => {
    expect(sourceFor(lightOnly, 'dark')).toBe('/l.webp')
    expect(sourceFor(lightOnly, 'light')).toBe('/l.webp')
    expect(sourceFor(darkOnly, 'light')).toBe('/d.webp')
  })

  test('returns nothing without files, so the placeholder shows', () => {
    expect(sourceFor(none, 'light')).toBeUndefined()
    expect(sourceFor(none, 'dark')).toBeUndefined()
  })
})

describe('comparePair', () => {
  test('needs both a light and a dark file', () => {
    expect(comparePair(both)).toEqual({ light: '/l.webp', dark: '/d.webp' })
    expect(comparePair(lightOnly)).toBeUndefined()
    expect(comparePair(darkOnly)).toBeUndefined()
    expect(comparePair(none)).toBeUndefined()
  })
})

describe('slider position', () => {
  test('clamps to 0–100', () => {
    expect(clampPosition(-10)).toBe(0)
    expect(clampPosition(140)).toBe(100)
    expect(clampPosition(42)).toBe(42)
  })

  test('follows the pointer across the frame', () => {
    expect(positionFromPointer(150, 100, 200)).toBe(25)
    expect(positionFromPointer(50, 100, 200)).toBe(0)
    expect(positionFromPointer(400, 100, 200)).toBe(100)
    expect(positionFromPointer(150, 100, 0)).toBe(50)
  })

  test('moves with arrows, Home, and End', () => {
    expect(positionForKey('ArrowLeft', 50)).toBe(45)
    expect(positionForKey('ArrowRight', 50)).toBe(55)
    expect(positionForKey('ArrowRight', 98)).toBe(100)
    expect(positionForKey('Home', 50)).toBe(0)
    expect(positionForKey('End', 50)).toBe(100)
    expect(positionForKey('Tab', 50)).toBeUndefined()
  })
})

