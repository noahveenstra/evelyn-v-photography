// Only copy and labels belong in the catalog. Photographs stay behind the preview gate.
import { template } from '../concepts/editorial-starter/template.mjs'
import { chromium } from '../api/admin/media/node_modules/playwright-core/index.mjs'
import { readFile, writeFile } from 'node:fs/promises'
import { layout } from '../concepts/editorial-starter/layout.mjs'
import { pages } from '../concepts/editorial-starter/pages.mjs'

const browser = await chromium.launch({ executablePath: process.env.MEDIA_CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] })
try {
  const tab = await browser.newPage()
  await tab.addScriptTag({ content: layout.toString() })
  const catalog = {}, photographs = {}, placements = {}
  for (const route of Object.keys(pages)) {
    const html = await template(route, pages[route])
    const blocks = await tab.evaluate(({ html, route }) => {
      const template = document.createElement('template')
      template.innerHTML = html
      return [...layout(template.content, route).groups.values()].map(({ owner, id, fields, photos }) =>
        [owner, id, photos.filter(img => img.hasAttribute('src')).map(img => [img.getAttribute('src').slice(8), img.alt]), Object.fromEntries([...fields].map(([label, field]) => [label, field.value]))])
    }, { route, html })
    for (const [owner, id, photos, values] of blocks) {
      for (const [name, alt] of photos) {
        if (!/^[\w-]+\.(?:jpg|webp)$/.test(name)) throw Error('Unexpected photograph path')
        photographs['static:' + name] ||= alt
      }
      if (id === 'album' || id === 'albums' || id === 'investment')
        placements[owner] = photos.map(([name]) => 'static:' + name)
      const sections = catalog[owner] ??= {}
      if (sections[id] && JSON.stringify(sections[id]) !== JSON.stringify(values)) throw Error('Inconsistent ' + id)
      sections[id] = values
    }
  }
  const path = 'api/admin/content/site.json'
  const output = JSON.stringify({ photographs, placements, pages: catalog }, null, 2) + '\n'
  if (process.argv.includes('--check')) {
    if (output !== await readFile(path, 'utf8')) throw Error('Review template changes and regenerate the site catalog.')
  } else await writeFile(path, output)
} finally {
  await browser.close()
}
