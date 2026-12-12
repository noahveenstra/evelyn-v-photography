// Run after build-editorial-starter. Keep the personal, ungated review OUTSIDE deployable assets.
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pages } from '../concepts/editorial-starter/pages.mjs'

const base = 'dist/editorial-starter'
const read = file => readFile(path.join(base, file), 'utf8')
async function embed(file) {
  const type = { '.ttf': 'font/ttf', '.webp': 'image/webp', '.jpg': 'image/jpeg' }[path.extname(file)]
  const data = await readFile(path.join(base, file))
  return 'data:' + type + ';base64,' + data.toString('base64')
}

const originals = ['01-Cameo', '02-Correspondence', '03-Lily', '04-Studio', '05-Bow']
const names = ['The Cameo', 'Correspondence', 'The Lily', 'Studio Seal', 'The Bow']
const marks = await Promise.all(originals.map(async name => {
  const svg = await readFile('concepts/editorial-starter/marks/' + name + '.svg', 'utf8')
  return svg.replace('color="#35130d"', 'aria-hidden="true"')
}))
const photos = {}
const titles = {}
const templates = []
for (const route of Object.keys(pages)) {
  const html = await read(path.join(route, 'index.html'))
  const key = route || 'home'
  titles[key] = html.match(/<title>(.*?)<\/title>/)[1]
  let body = html.split('<body>')[1].split('</body>')[0]
    .replace(/<form action="\/sign-out".*?<\/form>/, '<a class="preview-signout" href="#marks">compare marks</a>')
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
<style>
${css}
.proof { min-height:100svh; padding:8vh 5vw; text-align:center }
.proof h1 { margin-bottom:1rem }
.proof div { display:flex; flex-wrap:wrap; justify-content:center; gap:2rem 1.5vw; margin:7vh 0 }
.proof button { width:clamp(135px,16vw,260px); font:italic 1.23rem var(--serif) }
.proof button:hover, .proof button[aria-pressed=true] { text-decoration:underline; text-underline-offset:.4rem }
.proof svg { display:block; width:94%; margin:auto auto 1.6rem }

</style>
<script type="text/plain" id="font-licenses">${licenses.join('\n')}</script>
</head>
<body>
${templates.join('\n')}
<template id="view-marks">
  <main class="proof">
    <h1>Evelyn V Photography</h1>
    <p>Choose a mark to try it on the site. Use “compare marks” in the footer to switch.</p>
    <div>${marks.map((svg, i) => '<button type="button" data-choice="' + i + '">' + svg + names[i] + '</button>').join('')}</div>
    <a href="#home">back to the site</a>
  </main>
</template>
<noscript>Open this file in a browser with JavaScript enabled.</noscript>
<script>
const photos = ${JSON.stringify(photos)}
const titles = ${JSON.stringify(titles)}
const marks = ${JSON.stringify(marks)}
${await read('site.js')}
const views = new Map(Array.from(document.querySelectorAll('template'), el => [el.id.slice(5), el.content]))
let active
let chosen = 2
function navigate() {
  const [requested, anchor] = location.hash.slice(1).split(':')
  const key = views.has(requested) ? requested : 'home'
  if (active !== key) {
    active = key
    document.title = titles[key] || 'Five marks | Evelyn V Photography'
    const fragment = views.get(key).cloneNode(true)
    for (const photo of fragment.querySelectorAll('[data-photo]')) photo.src = photos[photo.dataset.photo]
    for (const svg of fragment.querySelectorAll('.wordmark svg, .seal svg')) svg.outerHTML = marks[chosen]
    fragment.querySelector('[data-choice="' + chosen + '"]')?.setAttribute('aria-pressed', 'true')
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
  const choice = event.target.closest('[data-choice]')
  if (choice) {
    chosen = Number(choice.dataset.choice)
    location.hash = 'home'
  }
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
