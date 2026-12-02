// Test helper: the smallest byte layout readJpegInfo accepts, with a chosen size and length.
// It is not a decodable picture; the API never decodes photos.

const u16 = (value: number) => [(value >> 8) & 0xff, value & 0xff]

/** SOI, APP0, a SOF0 frame header with the size, SOS, filler scan data, and EOI. */
export function makeJpeg({ width = 640, height = 480, byteLength = 0 }: { width?: number; height?: number; byteLength?: number } = {}) {
  const head = [
    ...[0xff, 0xd8],
    ...[0xff, 0xe0, ...u16(16), 0x4a, 0x46, 0x49, 0x46, 0x00, 1, 1, 0, 0, 1, 0, 1, 0, 0],
    ...[0xff, 0xc0, ...u16(17), 8, ...u16(height), ...u16(width), 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1],
    ...[0xff, 0xda, ...u16(12), 3, 1, 0, 2, 0x11, 3, 0x11, 0, 0x3f, 0],
  ]
  const fill = Math.max(1, byteLength - head.length - 2)
  const bytes = new Uint8Array(head.length + fill + 2)
  bytes.set(head)
  bytes.fill(0x55, head.length, head.length + fill)
  bytes.set([0xff, 0xd9], head.length + fill)
  return bytes
}
