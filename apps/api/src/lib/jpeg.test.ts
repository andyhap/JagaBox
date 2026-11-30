import { describe, expect, test } from 'bun:test'
import { readJpegInfo } from './jpeg'
import { makeJpeg } from './test-jpeg'

describe('readJpegInfo', () => {
  test('reads the size from the frame header', () => {
    expect(readJpegInfo(makeJpeg({ width: 800, height: 600 }))).toEqual({ width: 800, height: 600 })
    expect(readJpegInfo(makeJpeg({ width: 1, height: 4096 }))).toEqual({ width: 1, height: 4096 })
  })

  test('reads a progressive frame header and skips fill bytes before a marker', () => {
    const bytes = makeJpeg({ width: 320, height: 240 })
    const progressive = Uint8Array.from(bytes)
    progressive[21] = 0xc2
    expect(readJpegInfo(progressive)).toEqual({ width: 320, height: 240 })

    const filled = new Uint8Array([0xff, 0xd8, 0xff, ...bytes.slice(2)])
    expect(readJpegInfo(filled)).toEqual({ width: 320, height: 240 })
  })

  test('refuses bytes that are not one complete JPEG', () => {
    const good = makeJpeg()
    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
    const cases: Uint8Array[] = [
      new Uint8Array(0),
      Uint8Array.from([0xff, 0xd8, 0xff, 0xd9]),
      png,
      new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>'),
      // Cut off: no end marker.
      good.slice(0, good.length - 2),
      // A segment length that runs past the end.
      Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x7f, 0xff, 0xff, 0xd9]),
      // Scan data before any frame header.
      Uint8Array.from([0xff, 0xd8, 0xff, 0xda, 0x00, 0x02, 0x00, 0xff, 0xd9]),
    ]
    for (const bytes of cases) expect(readJpegInfo(bytes)).toBeUndefined()
  })

  test.each([
    [0, 480],
    [640, 0],
    [4097, 480],
    [640, 4097],
  ])('refuses a %i x %i frame', (width, height) => {
    expect(readJpegInfo(makeJpeg({ width, height }))).toBeUndefined()
  })
})
