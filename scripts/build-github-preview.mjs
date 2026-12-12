import { missingPage } from '../concepts/editorial-starter/template.mjs'
import { inquiryOrigin, challengeOrigin } from './inquiry-config.mjs'
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

import { pages } from '../concepts/editorial-starter/pages.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const source = path.join(root, 'concepts/editorial-starter')
const out = path.join(root, 'dist/github-preview')
function workerOrigin(value) {
  const url = new URL(value)
  if (url.protocol !== 'https:' || !/^[a-z0-9.-]+$/.test(url.hostname) || url.username || url.password) {
    throw new Error('Use the HTTPS hostname of the preview Worker.')
  }
  return url.origin
}
const api = workerOrigin(process.env.PREVIEW_API_URL ?? 'https://evp-editorial-preview.noahveenstra.workers.dev')
const cookieApi = workerOrigin(process.env.PREVIEW_COOKIE_API_URL ?? 'https://preview-auth.evelynvphotography.com')

await rm(out, { recursive: true, force: true })

const icon = await readFile(path.join(source, 'marks/lily-icon.svg'), 'base64')
const { env } = JSON.parse(await readFile(path.join(root, 'api/wrangler.json'), 'utf8'))
const shell = (await readFile(path.join(source, 'preview-shell.html'), 'utf8'))
  .replace('%%LILY_ICON%%', 'data:image/svg+xml;base64,' + icon)
  .replaceAll('%%EDITOR_SITE%%', workerOrigin(env.production.vars.EDITOR_ORIGIN))
  .replaceAll('%%EDITOR_API%%', workerOrigin(env.production.vars.ADMIN_ORIGIN))
  .replaceAll('%%CHALLENGE%%', challengeOrigin)
  .replaceAll('%%INQUIRY_API%%', inquiryOrigin)
  .replaceAll('%%PREVIEW_API%%', api)
  .replaceAll('%%PREVIEW_COOKIE_API%%', cookieApi)
for (const route of Object.keys(pages)) {
  const directory = path.join(out, route)
  const prefix = route ? '../'.repeat(route.split('/').length) : './'
  await mkdir(directory, { recursive: true })
  await writeFile(path.join(directory, 'index.html'), shell.replaceAll('%%ROOT%%', prefix))
}
await writeFile(path.join(out, 'routes.js'), 'export default ' + JSON.stringify(Object.keys(pages)))
await writeFile(path.join(out, '.nojekyll'), '')
await writeFile(path.join(out, '404.html'), await missingPage())
await cp(path.join(source, 'preview.mjs'), path.join(out, 'preview.js'))
for (const file of ['layout.mjs', 'render.mjs', 'editor.mjs', 'editor.css']) {
  await cp(path.join(source, file), path.join(out, file))
}
await cp(path.join(source, 'paper'), path.join(out, 'paper'), { recursive: true })
await cp(path.join(source, 'site.css'), path.join(out, 'site.css'))
await cp(path.join(source, 'site.js'), path.join(out, 'site.js'))
await cp(path.join(root, 'public/fonts'), path.join(out, 'fonts'), { recursive: true })
console.log(`Prepared the public GitHub Pages shell at ${out}`)
