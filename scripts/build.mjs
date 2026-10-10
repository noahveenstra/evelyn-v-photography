import { mkdir, readFile, writeFile, cp, rm, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
execFileSync(process.execPath, ['--check', join(root, 'shared/site.js')]);
for (const name of ['editorial', 'editorial-album', 'editorial-art-journal', 'cinematic', 'cinematic-analog', 'cinematic-blue-hour', 'scrapbook', 'heirloom', 'love-letters', 'evergreen', 'golden-hour', 'afterglow']) {
  const source = join(root, 'concepts', name);
  const target = join(root, 'dist', name);
  await rm(target, { recursive: true, force: true });
  await mkdir(target, { recursive: true });
  await cp(source, target, { recursive: true });
  const files = await readdir(source);
  if (!files.includes('site.js')) await cp(join(root, 'shared/site.js'), join(target, 'site.js'));
  execFileSync(process.execPath, ['--check', join(target, 'site.js')]);
  await cp(join(root, 'public/images'), join(target, 'assets'), { recursive: true });
  await cp(join(root, 'public/fonts'), join(target, 'assets/fonts'), { recursive: true });
  for (const page of files.filter(file => file.endsWith('.html'))) {
    let html = await readFile(join(target, page), 'utf8');
    html = html.replaceAll('../../public/images/', 'assets/')
      .replaceAll('../../public/fonts/', 'assets/fonts/')
      .replaceAll('../../shared/site.js', 'site.js');
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
    if (new Set(ids).size !== ids.length) throw new Error(`${name}/${page}: duplicate IDs`);
    for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) {
      if (!ids.includes(id)) throw new Error(`${name}/${page}: missing anchor ${id}`);
    }
    for (const [, path] of html.matchAll(/(?:src|href|data-photo)="((?:assets\/|style\.css|site\.js|favicon\.svg)[^"]*)"/g)) {
      await readFile(join(target, path));
    }
    for (const [, path] of html.matchAll(/href="([^"#?:]+\.html)"/g)) await readFile(join(target, path));
    await writeFile(join(target, page), html);
  }
  // New concepts use source-relative font paths; convert them for independent deployment.
  const cssPath = join(target, 'style.css');
  const css = (await readFile(cssPath, 'utf8')).replaceAll('../../public/fonts/', 'assets/fonts/');
  await writeFile(cssPath, css);
  console.log(`Built and checked dist/${name}/`);
}
