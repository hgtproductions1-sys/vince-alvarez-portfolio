import { stat, readdir } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let errors = 0;

async function check(directory, maximum) {
  for (const file of await readdir(directory, { withFileTypes: true })) {
    const target = path.join(directory, file.name);
    if (file.isDirectory()) {
      await check(target, maximum);
      continue;
    }

    const limit = maximum(target);
    if (!limit) continue;
    const {size} = await stat(target);
    console.log(`${size.toString().padStart(8)}  ${target}`);
    if (size > limit) {
      console.error(`Asset is ${size - limit} bytes above its budget: ${target}`);
      errors++;
    }
  }
}

if (process.argv.length > 2) {
  const sharp = require('sharp');
  for (const original of process.argv.slice(2)) {
    const filename = path.parse(original).name;
    const resized = sharp(original).rotate().resize({ width: 1600, withoutEnlargement: true });
    await resized.clone().webp({ quality: 82 }).toFile(`public/generated/optimized/${filename}.webp`);
    await resized.clone().avif({ quality: 76, effort: 5 }).toFile(`public/generated/optimized/${filename}.avif`);
  }
}

const videoBudget = file => /\.(mp4|webm)$/i.test(file) ? 450_000 : 0;
await check('public/generated', file => {
  if (/\.gif$/i.test(file)) return 1_200_000;
  if (/hero-orbital-atmosphere/.test(file)) return 180_000;
  if (/stage-.*\.(webp|avif)$/i.test(file)) return 120_000;
  return videoBudget(file);
});
await check('public/video/previews', videoBudget);
process.exitCode = errors ? 1 : 0;
