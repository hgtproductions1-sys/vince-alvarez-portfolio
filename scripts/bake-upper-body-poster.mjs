// Render the same preserved bust and parametric torso used by the live canvas.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { makeUpperBody, portraitBase, shoulderJoin, shoulderWidth } from '../lib/upper-body-points.ts';

const directory = new URL('../public/portrait/', import.meta.url);
const binary = await readFile(new URL('vince-points-200k.bin', directory));
const sourceCount = binary.readUInt32LE(4);
const scale = binary.readFloatLE(8);
const torso = makeUpperBody();
const imageWidth = 900;
const imageHeight = 920;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const smoothstep = (a, b, value) => {
  const t = clamp((value - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const dots = [];
const rgba = Buffer.alloc(imageWidth * imageHeight * 4);
const fit = Math.min(imageWidth / (shoulderWidth * 2 + .12), imageHeight / (2.4 - portraitBase)) * .98;
const colors = [[228,238,248], [145,196,224], [189,204,224], [154,175,199]];

function point(x, y, z, nx, ny, nz, torsoPoint, seed) {
  if (nz <= -.03) return;
  const joinWeight = smoothstep(shoulderJoin.lower, shoulderJoin.upper, y);
  const yBelowNeck = Math.max(0, -1.16 - y);
  const maxNeckWidth = 0.85 + 0.36 * yBelowNeck;
  const collarRimFade = !torsoPoint && y < -1.16
    ? 1 - smoothstep(maxNeckWidth, maxNeckWidth + 0.14, Math.abs(x))
    : 1;
  const coverage = torsoPoint ? 1 - joinWeight : joinWeight * collarRimFade;
  const key = clamp((nx * .78 + ny * .44 + nz * .44 + .22) / 1.22, 0, 1);
  const facing = smoothstep(-.035, .31, nz);
  const face = smoothstep(-1.25, -.57, y) * (1 - smoothstep(1.28, 1.93, y));
  const opacity = (.33 + key * .4 + Math.max(0, nz) * face * .27) * coverage * facing * (.68 + seed * .32);
  if (opacity < .045) return;
  const projection = 1 + clamp(z, -1.6, 1.6) * .045;
  const sx = imageWidth / 2 + x * fit * projection;
  const sy = imageHeight / 2 + (imageHeight / 2 - (y - portraitBase) * fit) * projection;
  const faceLight = face * Math.max(0, nz);
  const color = key > .57 ? colors[0] : nx > .3 ? colors[1] : faceLight > .3 ? colors[2] : colors[3];
  const radius = .37 + .62 * seed * (.55 + .45 * key);
  dots.push({ z, sx, sy, opacity, color, radius });
}

for (let index = 0; index < sourceCount; index++) {
  const offset = 16 + index * 10;
  point(binary.readInt16LE(offset) * scale, binary.readInt16LE(offset + 2) * scale, binary.readInt16LE(offset + 4) * scale,
    binary.readInt8(offset + 6) / 127, binary.readInt8(offset + 7) / 127, binary.readInt8(offset + 8) / 127,
    false, (index + 1) * .61803398875 % 1);
}
for (let offset = 0; offset < torso.positions.length; offset += 3) {
  const { positions, normals } = torso;
  point(positions[offset], positions[offset + 1], positions[offset + 2], normals[offset], normals[offset + 1],
    normals[offset + 2], true, (offset / 3 + sourceCount + 1) * .61803398875 % 1);
}
dots.sort((a, b) => a.z - b.z);
for (const { sx, sy, opacity, color, radius } of dots) {
  const extent = radius + .45;
  const left = Math.max(0, Math.floor(sx - extent)), right = Math.min(imageWidth - 1, Math.ceil(sx + extent));
  const top = Math.max(0, Math.floor(sy - extent)), bottom = Math.min(imageHeight - 1, Math.ceil(sy + extent));
  for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
    const alpha = opacity * clamp(extent - Math.hypot(x + .5 - sx, y + .5 - sy), 0, 1);
    if (alpha < .015) continue;
    const offset = (y * imageWidth + x) * 4;
    const back = rgba[offset + 3] / 255 * (1 - alpha);
    const total = alpha + back;
    for (let channel = 0; channel < 3; channel++) {
      rgba[offset + channel] = (color[channel] * alpha + rgba[offset + channel] * back) / total;
    }
    rgba[offset + 3] = total * 255;
  }
}
const image = sharp(rgba, { raw: { width: imageWidth, height: imageHeight, channels: 4 } });
await Promise.all([
  image.clone().resize(800, 818).webp({ quality: 82, alphaQuality: 80 }).toFile(fileURLToPath(new URL('vince-upper-body.webp', directory))),
  image.clone().resize(480, 491).webp({ quality: 81, alphaQuality: 78 }).toFile(fileURLToPath(new URL('vince-upper-body-mobile.webp', directory))),
]);
