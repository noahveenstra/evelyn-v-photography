// Run after build-editorial-starter. Upload these small previews only to the
// private DERIVATIVES bucket under studio-previews/, never to Pages.
import { chromium } from '../api/admin/media/node_modules/playwright-core/index.mjs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import catalog from '../api/admin/content/site.json' with { type: 'json' }

await mkdir('dist/studio-previews', { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.MEDIA_CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] })
try {
  const tab = await browser.newPage()
  for (const id of Object.keys(catalog.photographs)) {
    const name = id.slice(7)
    const bytes = await readFile('dist/editorial-starter/images/' + name, 'base64')
    const preview = await tab.evaluate(async src => {
      const image = new Image()
      image.src = src
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = Math.min(480, image.width)
      canvas.height = Math.round(canvas.width * image.height / image.width)
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
      return canvas.toDataURL('image/webp', .78).split(',')[1]
    }, 'data:image/' + (name.endsWith('.jpg') ? 'jpeg' : 'webp') + ';base64,' + bytes)
    await writeFile('dist/studio-previews/' + name + '.webp', Buffer.from(preview, 'base64'))
  }
} finally { await browser.close() }
