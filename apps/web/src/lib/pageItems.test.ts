import { describe, expect, test } from 'bun:test'
import { pageCountOf, pageItems } from './pageItems'

describe('pageItems', () => {
  test('lists every page when they fit', () => {
    expect(pageItems(1, 1)).toEqual([1])
    expect(pageItems(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  test('keeps seven slots near the start, middle and end', () => {
    expect(pageItems(1, 16)).toEqual([1, 2, 3, 4, 5, 'gap-end', 16])
    expect(pageItems(4, 16)).toEqual([1, 2, 3, 4, 5, 'gap-end', 16])
    expect(pageItems(5, 16)).toEqual([1, 'gap-start', 4, 5, 6, 'gap-end', 16])
    expect(pageItems(12, 16)).toEqual([1, 'gap-start', 11, 12, 13, 'gap-end', 16])
    expect(pageItems(13, 16)).toEqual([1, 'gap-start', 12, 13, 14, 15, 16])
    expect(pageItems(16, 16)).toEqual([1, 'gap-start', 12, 13, 14, 15, 16])
  })
})

describe('pageCountOf', () => {
  test('is at least one page', () => {
    expect(pageCountOf(0, 9)).toBe(1)
    expect(pageCountOf(9, 9)).toBe(1)
    expect(pageCountOf(10, 9)).toBe(2)
  })
})
