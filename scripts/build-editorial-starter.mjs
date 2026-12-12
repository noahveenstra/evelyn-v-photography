import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const out = path.join(root, "dist", "editorial-starter");
const source = path.join(root, "concepts", "editorial-starter");
const imageNames = [
  "photo-01.webp", "photo-07.webp", "photo-13.webp", "photo-14.webp", "photo-22.webp",
  "photo-03.webp", "photo-04.webp", "photo-05.webp", "photo-08.webp", "photo-12.webp",
  "photo-15.webp", "photo-16.webp", "photo-19.webp", "photo-20.webp", "photo-21.webp",
];

await rm(out, { recursive: true, force: true });
await mkdir(path.join(out, "images"), { recursive: true });
await mkdir(path.join(out, "fonts"), { recursive: true });

let html = await readFile(path.join(source, "index.html"), "utf8");
html = html.replaceAll("../../public/images/", "/images/");
await writeFile(path.join(out, "index.html"), html);
await cp(path.join(source, "about"), path.join(out, "about"), { recursive: true });
await cp(path.join(source, "paper"), path.join(out, "paper"), { recursive: true });
await cp(path.join(source, "site.css"), path.join(out, "site.css"));
await cp(path.join(source, "site.js"), path.join(out, "site.js"));
if (!process.argv.includes("--worker-assets")) {
  await cp(path.join(root, "api", "preview", "worker.mjs"), path.join(out, "_worker.js"));
}

for (const name of imageNames) {
  await cp(path.join(root, "public/images", name), path.join(out, "images", name));
}
await cp(path.join(root, "public/fonts"), path.join(out, "fonts"), { recursive: true });
console.log(`Prepared Cloudflare Pages output at ${out}`);
