import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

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
await mkdir(path.join(out, 'about'), { recursive: true })
const shell = (await readFile(path.join(source, 'preview-shell.html'), 'utf8'))
  .replaceAll('%%PREVIEW_API%%', api)
  .replaceAll('%%PREVIEW_COOKIE_API%%', cookieApi)
await writeFile(path.join(out, 'index.html'), shell.replaceAll('%%ROOT%%', './'))
await writeFile(path.join(out, 'about/index.html'), shell.replaceAll('%%ROOT%%', '../'))
await writeFile(path.join(out, '.nojekyll'), '')
await cp(path.join(source, 'preview.mjs'), path.join(out, 'preview.js'))
await cp(path.join(source, 'paper'), path.join(out, 'paper'), { recursive: true })
await cp(path.join(source, 'site.css'), path.join(out, 'site.css'))
await cp(path.join(source, 'site.js'), path.join(out, 'site.js'))
await cp(path.join(root, 'public/fonts'), path.join(out, 'fonts'), { recursive: true })
console.log(`Prepared the public GitHub Pages shell at ${out}`)
