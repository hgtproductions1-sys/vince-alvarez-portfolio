import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { minify } = require('next/dist/compiled/terser');
const three = new URL('../node_modules/three/', import.meta.url);
const target = new URL('../public/assets/portfolio-worlds/', import.meta.url);

await mkdir(target, { recursive: true });
for (const filename of ['three.core.js', 'three.module.js']) {
  const input = await readFile(new URL('build/' + filename, three), 'utf8');
  const output = await minify(input, { module: true, format: { comments: /^!/ } });
  await writeFile(new URL(filename, target), output.code + '\n');
}
for (const [directory, filename] of [
  ['loaders', 'GLTFLoader.js'],
  ['utils', 'BufferGeometryUtils.js'],
  ['utils', 'SkeletonUtils.js'],
]) {
  const source = await readFile(new URL('examples/jsm/' + directory + '/' + filename, three), 'utf8');
  const input = source.replaceAll("from 'three'", "from './three.module.js'").replaceAll('../utils/', './');
  const output = await minify(input, { module: true, format: { comments: /^!/ } });
  await writeFile(new URL(filename, target), output.code + '\n');
}
await copyFile(new URL('LICENSE', three), new URL('three.LICENSE.txt', target));
