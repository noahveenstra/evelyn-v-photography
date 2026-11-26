import jpeg from 'jpeg-js'

export const sizes = [320, 1280] as const
export class MediaInput extends Error {}

// Read orientation before stripping all metadata. Profiled and CMYK files need
// a color-managed conversion before import. Never silently change their color.
function orientation(bytes: Uint8Array) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (v.getUint16(0) !== 0xffd8) throw new MediaInput()
  let rotate = 1
  for (let i = 2; i < bytes.length;) {
    if (bytes[i++] !== 255) throw new MediaInput()
    while (bytes[i] === 255) i++
    const marker = bytes[i++]
    if (marker === 0xda || marker === 0xd9) break
    const len = v.getUint16(i),
      end = i + len
    if (len < 2 || end > bytes.length) throw new MediaInput()
    if (
      marker === 0xe2 ||
      ([0xc0, 0xc1, 0xc2].includes(marker) && bytes[i + 7] === 4)
    )
      throw new MediaInput()
    if (
      marker === 0xe1 &&
      String.fromCharCode(...bytes.slice(i + 2, i + 8)) === 'Exif\0\0'
    ) {
      const t = i + 8,
        little = v.getUint16(t) === 0x4949
      const dir = t + v.getUint32(t + 4, little)
      if (dir < t || dir + 2 > end) throw new MediaInput()
      const count = v.getUint16(dir, little)
      for (let n = 0; n < count; n++) {
        const p = dir + 2 + n * 12
        if (p + 12 > end) throw new MediaInput()
        if (v.getUint16(p, little) === 274) rotate = v.getUint16(p + 8, little)
      }
    }
    i = end
  }
  if (rotate < 1 || rotate > 8) throw new MediaInput()
  return rotate
}

function chunk(type: string, data: Uint8Array) {
  const out = new Uint8Array(data.length + 12),
    view = new DataView(out.buffer)
  view.setUint32(0, data.length)
  out.set(new TextEncoder().encode(type), 4)
  out.set(data, 8)
  let crc = -1
  for (const byte of out.subarray(4, -4)) {
    crc ^= byte
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  view.setUint32(out.length - 4, ~crc)
  return out
}

export async function render(
  bytes: Uint8Array,
  crop: number[],
  prepared = false,
) {
  if (prepared) {
    if (bytes.byteLength < 8) throw new MediaInput()
    const header = new DataView(bytes.buffer, bytes.byteOffset, 8)
    const width = header.getUint32(0),
      height = header.getUint32(4)
    if (
      !width ||
      !height ||
      Math.max(width, height) > 1600 ||
      bytes.length !== 8 + width * height * 4
    )
      throw new MediaInput()
    return renderPixels(width, height, bytes.subarray(8), 1, crop)
  }
  let pixels, direction
  try {
    direction = orientation(bytes)
    pixels = jpeg.decode(bytes, {
      useTArray: true,
      tolerantDecoding: false,
      maxMemoryUsageInMB: 48,
      maxResolutionInMP: 5,
    })
  } catch {
    throw new MediaInput()
  }
  return renderPixels(pixels.width, pixels.height, pixels.data, direction, crop)
}
async function renderPixels(
  w: number,
  h: number,
  data: Uint8Array,
  direction: number,
  crop: number[],
) {
  const swapped = direction >= 5,
    width = swapped ? h : w,
    height = swapped ? w : h
  const outputs = []
  for (const size of sizes) {
    const cw = crop[2] * width,
      ch = crop[3] * height,
      scale = Math.min(1, size / Math.max(cw, ch))
    const ow = Math.max(1, Math.round(cw * scale)),
      oh = Math.max(1, Math.round(ch * scale))
    const row = 1 + 3 * ow,
      scan = new Uint8Array(row * oh)
    const flipX = [2, 3, 7, 8].includes(direction),
      flipY = [3, 4, 6, 7].includes(direction)
    for (let y = 0; y < oh; y++)
      for (let x = 0; x < ow; x++) {
        const u = Math.min(
          width - 1,
          Math.floor(crop[0] * width + ((x + 0.5) * cw) / ow),
        )
        const v = Math.min(
          height - 1,
          Math.floor(crop[1] * height + ((y + 0.5) * ch) / oh),
        )
        let sx = swapped ? v : u,
          sy = swapped ? u : v
        if (flipX) sx = w - 1 - sx
        if (flipY) sy = h - 1 - sy
        const source = (sy * w + sx) * 4,
          dest = y * row + 1 + x * 3
        scan[dest] = data[source]
        scan[dest + 1] = data[source + 1]
        scan[dest + 2] = data[source + 2]
      }
    const header = new Uint8Array(13),
      view = new DataView(header.buffer)
    view.setUint32(0, ow)
    view.setUint32(4, oh)
    header.set([8, 2], 8)
    const compressed = new Response(
      new Response(scan).body!.pipeThrough(new CompressionStream('deflate')),
    )
    const body = new Blob([
      new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', header),
      chunk('IDAT', new Uint8Array(await compressed.arrayBuffer())),
      chunk('IEND', new Uint8Array()),
    ])
    outputs.push({ size, bytes: await body.arrayBuffer() })
  }
  return { width, height, outputs }
}
