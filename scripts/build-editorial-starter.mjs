import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const out = path.join(root, "dist", "editorial-starter");
const source = path.join(root, "concepts", "editorial-starter");
const imageNames = [
  "photo-01.webp", "photo-04.webp", "photo-05.webp", "photo-07.webp",
  "photo-12.webp", "photo-15.webp", "photo-16.webp", "photo-20.webp",
];

await rm(out, { recursive: true, force: true });
await mkdir(path.join(out, "images"), { recursive: true });
await mkdir(path.join(out, "fonts"), { recursive: true });

let html = await readFile(path.join(source, "index.html"), "utf8");
html = html.replaceAll("../../public/images/", "/images/");
await writeFile(path.join(out, "index.html"), html);
await cp(path.join(source, "about"), path.join(out, "about"), { recursive: true });
await cp(path.join(source, "site.css"), path.join(out, "site.css"));
if (!process.argv.includes("--worker-assets")) {
  await cp(path.join(root, "api", "preview", "worker.mjs"), path.join(out, "_worker.js"));
}

for (const name of imageNames) {
  await cp(path.join(root, "public/images", name), path.join(out, "images", name));
}
await cp(path.join(root, "public/fonts/fonts.css"), path.join(out, "fonts/fonts.css"));
for (let i = 0; i <= 12; i++) {
  const name = `font-${i}.ttf`;
  await cp(path.join(root, "public/fonts", name), path.join(out, "fonts", name));
}
console.log(`Prepared Cloudflare Pages output at ${out}`);
