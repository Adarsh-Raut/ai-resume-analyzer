// Converts the desktop PNGs embedded in the README to WebP. Next.js installs Sharp.
import { stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const directory = fileURLToPath(new URL(".", import.meta.url));
const raw = process.env.OUT_DIR ?? path.join(directory, "raw");
const images = ["home", "analysis", "questions", "analysis-dark"];
const kib = (bytes) => `${(bytes / 1024).toFixed(1)} KiB`;

let sourceBytes = 0;
let webpBytes = 0;
for (const name of images) {
  const source = path.join(raw, `${name}-desktop.png`);
  const target = path.join(directory, `${name}.webp`);
  const { size: originalSize } = await stat(source);
  const { size } = await sharp(source)
    .resize({ width: 1600, withoutEnlargement: true })
    .webp({ quality: 80, effort: 6 })
    .toFile(target);
  sourceBytes += originalSize;
  webpBytes += size;
  console.log(`${name}: ${kib(originalSize)} PNG → ${kib(size)} WebP`);
}
console.log(`Total: ${kib(sourceBytes)} PNG → ${kib(webpBytes)} WebP`);
