// A small structural check of an uploaded JPEG (ticket JB-005). It does not decode the image:
// it checks the start and end markers and walks the marker segments to the frame header, which
// holds the size. The Content-Type header alone is never trusted.

export type JpegInfo = { width: number; height: number }

// The largest side the database accepts (evidence_photos_dimensions_check).
const MAX_SIDE = 4096

// SOF0 to SOF15, except DHT (C4), JPG (C8), and DAC (CC), which share the range.
const isFrameHeader = (marker: number) => marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)
// Markers without a length field.
const isStandalone = (marker: number) => marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)

/** The image size, or undefined when the bytes are not a complete baseline or progressive JPEG. */
export function readJpegInfo(bytes: Uint8Array): JpegInfo | undefined {
  const length = bytes.byteLength
  if (length < 6) return undefined
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return undefined
  if (bytes[length - 2] !== 0xff || bytes[length - 1] !== 0xd9) return undefined

  const u16 = (at: number) => ((bytes[at] ?? 0) << 8) | (bytes[at + 1] ?? 0)
  let at = 2
  while (at + 1 < length) {
    if (bytes[at] !== 0xff) return undefined
    // Any number of 0xFF fill bytes may come before a marker.
    while (bytes[at + 1] === 0xff && at + 2 < length) at += 1
    const marker = bytes[at + 1] ?? 0
    if (isStandalone(marker)) {
      at += 2
      continue
    }
    // Scan data or the end before any frame header: no size to read.
    if (marker === 0xda || marker === 0xd9 || marker === 0xd8 || marker === 0x00) return undefined

    if (at + 4 > length) return undefined
    const segmentLength = u16(at + 2)
    if (segmentLength < 2 || at + 2 + segmentLength > length) return undefined

    if (isFrameHeader(marker)) {
      // Length (2), precision (1), height (2), width (2).
      if (segmentLength < 7) return undefined
      const height = u16(at + 5)
      const width = u16(at + 7)
      if (width < 1 || height < 1 || width > MAX_SIDE || height > MAX_SIDE) return undefined
      return { width, height }
    }
    at += 2 + segmentLength
  }
  return undefined
}
