import { readFile } from 'node:fs/promises'
import { inquiryFields } from '../../api/admin/crm/inquiry.ts'
import { inquiryConfig } from '../../scripts/inquiry-config.mjs'
import { albumPage } from './portfolio/albums.mjs'

const read = file => readFile(new URL('./' + file, import.meta.url), 'utf8')
const frame = await read('frame.html')
const mark = (await read('marks/lily.svg')).replace('color="#35130d"', 'aria-hidden="true"')
const viewer = await read('viewer.html')

export async function template(route, title) {
  const content = route.startsWith('portfolio/')
    ? albumPage(route.split('/')[1])
    : await read(route ? route + '/index.html' : 'index.html')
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
  return  frame.replace('{{title}}', route ? title + ' | Evelyn V Photography' : title)
    .replaceAll('{{mark}}', mark)
    .replaceAll(`href="${page}"`, `href="${page}" aria-current="page"`)
    .replace('{{content}}', content)
    .replace('{{inquiryFields}}', inquiryFields)
    .replace('{{inquiryConfig}}', inquiryConfig)
    .replace('{{viewer}}', viewer)
    .replace('{{contact}}', route === 'inquire' ? '' : contact)
    .replaceAll('{{invitation}}', invitation)
}

// GitHub Pages returns this document for arbitrary paths, including deep links.
// Only public branding, type and textures belong here.
export async function missingPage() {
  const icon = await readFile(new URL('./marks/lily-icon.svg', import.meta.url), 'base64')
  return (await read('404.html')).replace('{{mark}}', mark).replace('{{icon}}', 'data:image/svg+xml;base64,' + icon)
}
