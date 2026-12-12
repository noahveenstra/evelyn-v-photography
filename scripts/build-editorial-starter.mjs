import { template, missingPage } from '../concepts/editorial-starter/template.mjs'
import { createHash } from 'node:crypto'
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pages } from '../concepts/editorial-starter/pages.mjs'
import sources from '../concepts/editorial-starter/portfolio/sources.json' with { type: 'json' }

const root = process.cwd()
const out = path.join(root, 'dist', 'editorial-starter')
const source = path.join(root, 'concepts', 'editorial-starter')

// Keep new portfolio images out of the public repository and GitHub Pages.
// Cache the four public source images locally for offline review builds.
async function weddingPhoto(name) {
  const { url, sha256 } = sources[name]
  const cache = path.join(root, 'dist', 'album-sources', name)
  let bytes
  try {
    bytes = await readFile(cache)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    const response = await fetch(url, { signal: AbortSignal.timeout(30000) })
    if (!response.ok) throw new Error(`Unable to fetch ${name}: ${response.status}`)
    bytes = Buffer.from(await response.arrayBuffer())
  }
  if (createHash('sha256').update(bytes).digest('hex') !== sha256) {
    throw new Error(`Review the changed Pixieset image before using ${name}`)
  }
  await mkdir(path.dirname(cache), { recursive: true })
  await writeFile(cache, bytes)
  await writeFile(path.join(out, 'images', name), bytes)
}

await rm(out, { recursive: true, force: true })
await mkdir(path.join(out, 'images'), { recursive: true })
await cp(path.join(source, 'marks/lily-icon.svg'), path.join(out, 'lily-icon.svg'))
const images = new Set()
await writeFile(path.join(out, '404.html'), await missingPage())
for (const [route,title] of Object.entries(pages)) {
  const html = await template(route,title)
  for (const [, name] of html.matchAll(/src="\/images\/([^"]+)"/g)) images.add(name)
  await mkdir(path.join(out, route), { recursive: true })
  await writeFile(path.join(out, route, 'index.html'), html)
}
await Promise.all([...images].map(name => Object.hasOwn(sources, name)
  ? weddingPhoto(name)
  : cp(path.join(root, 'public/images', name), path.join(out, 'images', name))))
for (const name of ['paper', 'site.css', 'site.js']) {
  await cp(path.join(source, name), path.join(out, name), { recursive: true })
}
if (!process.argv.includes('--worker-assets')) {
  await cp(path.join(root, 'api/preview/worker.mjs'), path.join(out, '_worker.js'))
}
await cp(path.join(root, 'public/fonts'), path.join(out, 'fonts'), { recursive: true })
console.log(`Prepared ${Object.keys(pages).length} routes with ${images.size} photographs at ${out}`)
