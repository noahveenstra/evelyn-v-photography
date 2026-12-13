import { MediaInput } from './render.ts'
import type { Bindings } from '../../worker.ts'

const prefixLimit = 256 * 1024
const sourceLimit = 32 * 1024 * 1024

// Inspect dimensions before allowing a browser decode. The Worker never
// expands the camera file. The prepared path passes only bounded pixels to the renderer.
export function inspect(bytes: Uint8Array, type: string) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let width = 0,
    height = 0
  if (
    type === 'image/png' &&
    bytes.length >= 33 &&
    v.getUint32(0) === 0x89504e47 &&
    v.getUint32(4) === 0x0d0a1a0a &&
    v.getUint32(8) === 13 &&
    v.getUint32(12) === 0x49484452 &&
    bytes[24] === 8 &&
    [2, 6].includes(bytes[25]) &&
    bytes[26] === 0 &&
    bytes[27] === 0 &&
    bytes[28] <= 1
  ) {
    // Only static images. Stop at the first data chunk without inflating it.
    let offset = 33
    while (offset + 8 <= bytes.length) {
      const tag = v.getUint32(offset + 4)
      if (tag === 0x6163544c) throw new MediaInput()
      if (tag === 0x49444154) {
        width = v.getUint32(16)
        height = v.getUint32(20)
        break
      }
      offset += 12 + v.getUint32(offset)
    }
  } else if (
    type === 'image/jpeg' &&
    bytes.length >= 4 &&
    v.getUint16(0) === 0xffd8
  ) {
    let i = 2
    while (i + 4 <= bytes.length && bytes[i++] === 255) {
      while (bytes[i] === 255) i++
      const marker = bytes[i++]
      if (i + 2 > bytes.length || marker === 0xda || marker === 0xd9) break
      const length = v.getUint16(i)
      if (length < 2 || i + length > bytes.length) break
      if ([0xc0, 0xc1, 0xc2].includes(marker)) {
        if (length < 11 || bytes[i + 2] !== 8 || ![1, 3].includes(bytes[i + 7]))
          break
        height = v.getUint16(i + 3)
        width = v.getUint16(i + 5)
        break
      }
      i += length
    }
  }
  if (
    !width ||
    !height ||
    Math.max(width, height) > 12000 ||
    width * height > 24_000_000
  )
    throw new MediaInput()
  return { width, height }
}

export async function retainSource(
  request: Request,
  env: Pick<Bindings, 'ORIGINALS' | 'STAGING'>,
  hash: string,
  existing = false,
) {
  const type = request.headers.get('Content-Type') ?? ''
  const size = Number(request.headers.get('Content-Length'))
  if (
    !['image/jpeg', 'image/png'].includes(type) ||
    !request.body ||
    !Number.isSafeInteger(size) ||
    size <= 0 ||
    size > sourceLimit
  )
    throw new MediaInput()
  if (existing) {
    const digest = new crypto.DigestStream('SHA-256')
    await request.body.pipeTo(digest)
    const actual = Array.from(new Uint8Array(await digest.digest), byte =>
      byte.toString(16).padStart(2, '0')).join('')
    if (actual !== hash) throw new MediaInput()
    return
  }
  const temp = 'incoming/' + crypto.randomUUID()
  try {
    // R2 validates the complete SHA-256, and the network body carries a
    // platform-enforced length. No full camera file enters Worker memory.
    await env.STAGING.put(temp, request.body, { sha256: hash })
    const head = await env.STAGING.get(temp, {
      range: { offset: 0, length: Math.min(size, prefixLimit) },
    })
    if (!head || head.size !== size) throw new MediaInput()
    const dimensions = inspect(new Uint8Array(await head.arrayBuffer()), type)
    const source = await env.STAGING.get(temp)
    if (!source) throw Error('source unavailable')
    await env.ORIGINALS.put(hash, source.body, {
      sha256: hash,
      customMetadata: {
        prepared: '1',
        type,
        width: String(dimensions.width),
        height: String(dimensions.height),
      },
    })
    return dimensions
  } finally {
    await env.STAGING.delete(temp)
  }
}
