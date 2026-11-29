import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const source = path.join(root, 'concepts/editorial-starter')
const out = path.join(root, 'dist/github-preview')
const api = new URL(process.env.PREVIEW_API_URL ?? 'https://evp-editorial-preview.noahveenstra.workers.dev')
if (api.protocol !== 'https:' || !/^[a-z0-9.-]+$/.test(api.hostname) || api.username || api.password) {
  throw new Error('Use the HTTPS hostname of the preview Worker.')
}

await rm(out, { recursive: true, force: true })
await mkdir(path.join(out, 'about'), { recursive: true })
const shell = (await readFile(path.join(source, 'preview-shell.html'), 'utf8')).replaceAll('%%PREVIEW_API%%', api.origin)
await writeFile(path.join(out, 'index.html'), shell.replaceAll('%%ROOT%%', './'))
await writeFile(path.join(out, 'about/index.html'), shell.replaceAll('%%ROOT%%', '../'))
await writeFile(path.join(out, '.nojekyll'), '')
await cp(path.join(source, 'preview.mjs'), path.join(out, 'preview.js'))
await cp(path.join(source, 'site.css'), path.join(out, 'site.css'))
await cp(path.join(root, 'public/fonts'), path.join(out, 'fonts'), { recursive: true })
console.log(`Prepared the public GitHub Pages shell at ${out}`)
