import { inquiryFields } from '../api/admin/crm/inquiry.ts'
import { inquiryConfig } from './inquiry-config.mjs'
import { createHash } from 'node:crypto'
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pages } from '../concepts/editorial-starter/pages.mjs'
import { albumPage } from '../concepts/editorial-starter/portfolio/albums.mjs'
import sources from '../concepts/editorial-starter/portfolio/sources.json' with { type: 'json' }

const root = process.cwd()
const out = path.join(root, 'dist', 'editorial-starter')
const source = path.join(root, 'concepts', 'editorial-starter')
const read = file => readFile(path.join(source, file), 'utf8')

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
const frame = await read('frame.html')
const mark = (await read('marks/lily.svg')).replace('color="#35130d"', 'aria-hidden="true"')
const viewer = await read('viewer.html')
const images = new Set()
for (const [route, title] of Object.entries(pages)) {
  const content = route.startsWith('portfolio/')
    ? albumPage(route.split('/')[1])
    : await read(path.join(route, 'index.html'))
  const selected = route.split('/')[0]
  const page = selected ? '/' + selected + '/' : '/'
  const subject = selected === 'weddings' || route === 'portfolio/weddings' ? '#wedding' : ''
  const invitation = `<a class="ink-loop" href="/inquire/${subject}">start an inquiry
        <svg viewBox="0 0 264 88" aria-hidden="true">
          <path d="M192 15 C152 2 52 9 18 35 S34 84 119 79 C207 75 263 52 254 31 C244 6 129 0 65 23 Q54 27 50 31" pathLength="1" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"/>
        </svg>
      </a>`
  const contact = `<section class="contact" id="contact" tabindex="-1" aria-labelledby="contact-title">
      <h2 id="contact-title">Tell me what you’re <i>dreaming up.</i></h2>
      <p>Share a little about what you’re planning. A date and location are helpful if you have them.</p>
      {{invitation}}
    </section>`
  const html = frame.replace('{{title}}', route ? title + ' | Evelyn V Photography' : title)
    .replaceAll('{{mark}}', mark)
    .replaceAll(`href="${page}"`, `href="${page}" aria-current="page"`)
    .replace('{{content}}', content)
    .replace('{{inquiryFields}}', inquiryFields)
    .replace('{{inquiryConfig}}', inquiryConfig)
    .replace('{{viewer}}', viewer)
    .replace('{{contact}}', route === 'inquire' ? '' : contact)
    .replaceAll('{{invitation}}', invitation)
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
