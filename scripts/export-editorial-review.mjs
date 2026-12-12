// Run after build-editorial-starter. Keep the personal, ungated review OUTSIDE deployable assets.
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pages } from '../concepts/editorial-starter/pages.mjs'

const base = 'dist/editorial-starter'
const read = file => readFile(path.join(base, file), 'utf8')
async function embed(file) {
  const type = { '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.webp': 'image/webp', '.jpg': 'image/jpeg' }[path.extname(file)]
  const data = await readFile(path.join(base, file))
  return 'data:' + type + ';base64,' + data.toString('base64')
}

const photos = {}
const titles = {}
const templates = []
for (const route of Object.keys(pages)) {
  const html = await read(path.join(route, 'index.html'))
  const key = route || 'home'
  titles[key] = html.match(/<title>(.*?)<\/title>/)[1]
  let body = html.split('<body>')[1].split('</body>')[0]
    .replace(/<form action="\/sign-out".*?<\/form>/, '')
    .replace(/data-api="[^"]+" data-sitekey="[^"]+"/, '')
    .replaceAll('href="#main"', 'href="#' + key + ':main"')
    .replaceAll('href="/"', 'href="#home"')
    .replace(/href="\/([a-z/]+)\/(?:#([a-z]+))?"/g, (_, page, anchor) =>
      'href="#' + page + (anchor ? ':' + anchor : '') + '"')
  for (const [, file] of body.matchAll(/src="\/images\/([^"]+)"/g)) {
    photos[file] ??= await embed('images/' + file)
  }
  body = body.replaceAll('src="/images/', 'data-photo="')
  templates.push('<template id="view-' + key + '">' + body + '</template>')
}
const fonts = (await read('fonts/fonts.css')).match(/@font-face\s*\{[^}]+\}/g)
  .filter(rule => /Averia Serif Libre|Instrument Sans/.test(rule)).join('\n').replaceAll('url(./', 'url(./fonts/')
let css = fonts + '\n' + await read('site.css')
for (const [, file] of css.matchAll(/url\(\.\/([^)]+)\)/g)) {
  css = css.replaceAll('url(./' + file + ')', 'url("' + await embed(file) + '")')
}
const licenses = await Promise.all(['Federo', 'CutiveMono', 'averiaseriflibre', 'instrumentsans'].map(name => read('fonts/' + name + '-OFL.txt')))
const review = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta name="referrer" content="no-referrer">
<title>Evelyn V Photography</title>
<link rel="icon" type="image/svg+xml" href="${await embed('lily-icon.svg')}">
<style>
${css}
</style>
<script type="text/plain" id="font-licenses">${licenses.join('\n')}</script>
</head>
<body>
${templates.join('\n')}
<noscript>Open this file in a browser with JavaScript enabled.</noscript>
<script>
const photos = ${JSON.stringify(photos)}
const titles = ${JSON.stringify(titles)}
${await read('site.js')}
const views = new Map(Array.from(document.querySelectorAll('template'), el => [el.id.slice(5), el.content]))
let active
function navigate() {
  const [requested, anchor] = location.hash.slice(1).split(':')
  const key = views.has(requested) ? requested : 'home'
  if (active !== key) {
    active = key
    document.title = titles[key]
    const fragment = views.get(key).cloneNode(true)
    for (const photo of fragment.querySelectorAll('[data-photo]')) photo.src = photos[photo.dataset.photo]
    document.body.replaceChildren(fragment)
    document.dispatchEvent(new Event('pagechange'))
  }
  const target = anchor && document.getElementById(anchor)
  if (target) {
    target.scrollIntoView({block:'start'})
    target.focus({preventScroll:true})
  } else {
    window.scrollTo(0,0)
    document.querySelector('main').focus({preventScroll:true})
  }
}
history.scrollRestoration = 'manual'
window.addEventListener('hashchange', navigate)
document.addEventListener('click', event => {
  const link = event.target.closest('a')
  if (link?.hash && link.hash === location.hash) {
    event.preventDefault()
    navigate()
  }
})
navigate()
</script>
</body></html>`
await writeFile('dist/Evelyn-V-Photography.html', review)
console.log('Exported dist/Evelyn-V-Photography.html for private offline review.')
