// Reframe the supplied clay surface at the collarbones and bake the normals and skylight
// that belong to the reshaped points. The original 200k surface remains the source.
import { readFile, writeFile } from 'node:fs/promises';
import { parseGlb, sampleMeshSurface } from './bake-portrait-200k.mjs';

const folder = new URL('../public/portrait/', import.meta.url);
const sourcePath = process.argv[2];
if (!sourcePath) throw new Error('Usage: node scripts/bake-shoulder-bust.mjs ORIGINAL.glb');
const targetCount = 200000;
const { binary: source } = sampleMeshSurface(parseGlb(await readFile(sourcePath)), 400000);
const count = source.readUInt32LE(4);
const unit = source.readFloatLE(8);
if (source.toString('ascii', 0, 4) !== 'VPT1' || source.length !== 16 + count * 10 || source.readUInt32LE(12) !== 2) {
  throw new Error('Expected the original VPT1 clay surface.');
}

function smooth(a, b, value) {
  const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function breadth(y) {
  // Keep the original head and neck. Broaden only the outer shoulder sweep.
  return 1 + .36 * (1 - smooth(-1.94, -1.13, y));
}

const points = [];
const gridSize = 192, extent = 5.4;
const frontDepth = new Float32Array(gridSize * gridSize).fill(-Infinity);
function grid(value) {
  return Math.max(0, Math.min(gridSize - 1, Math.round((value / extent + .5) * (gridSize - 1))));
}

const epsilon = .006;
for (let index = 0; index < count; index++) {
  const offset = 16 + index * 10;
  const x = source.readInt16LE(offset) * unit, y = source.readInt16LE(offset + 2) * unit;
  const z = source.readInt16LE(offset + 4) * unit;
  if (y < -2.26) continue;
  const sx = breadth(y);
  const dxdy = x * (breadth(y + epsilon) - breadth(y - epsilon)) / (2 * epsilon);
  // Solve the inverse-transpose Jacobian, so light follows the new three-dimensional surface.
  const nz = source.readInt8(offset + 8) / 127;
  const nx = source.readInt8(offset + 6) / 127 / sx;
  const ny = source.readInt8(offset + 7) / 127 - dxdy * nx;
  const length = Math.hypot(nx, ny, nz);
  const point = { x: x * sx, y, z, nx: nx / length, ny: ny / length, nz: nz / length };
  const cell = grid(y) * gridSize + grid(point.x);
  frontDepth[cell] = Math.max(frontDepth[cell], point.z);
  points.push(point);
}

// A short-range horizon integral picks up the shadow under curls, brow and jaw.
// It only affects indirect light; the unmodified rear surface keeps its own light.
const directions = Array.from({length: 12}, (_, i) => [Math.cos(i * Math.PI / 6), Math.sin(i * Math.PI / 6)]);
function skyVisibility(p) {
  const cx = grid(p.x), cy = grid(p.y);
  if (p.nz < -.1 || p.z < frontDepth[cy * gridSize + cx] - .20) return .9;
  let occlusion = 0;
  for (const [dx, dy] of directions) {
    let horizon = 0;
    for (const step of [2, 4, 7, 11, 17]) {
      const x = cx + Math.round(dx * step), y = cy + Math.round(dy * step);
      if (x < 0 || x >= gridSize || y < 0 || y >= gridSize) continue;
      const z = frontDepth[y * gridSize + x];
      if (!Number.isFinite(z)) continue;
      const distance = step * extent / (gridSize - 1);
      const rise = z - p.z - .035;
      const angle = (distance * (p.nx * dx + p.ny * dy) + p.nz * rise) / Math.hypot(distance, rise);
      horizon = Math.max(horizon, angle * (1 - .018 * step));
    }
    occlusion += horizon;
  }
  return Math.max(.38, 1 - occlusion / directions.length);
}

// A minimum 3D separation replaces clusters of coincident screen highlights with even stippling.
const spacing = .007;
const spacingSquared = spacing ** 2;
const cells = new Map(), selected = [];
const cellKey = (x, y, z) => x + y * 1024 + z * 1024 * 1024;
for (const p of points) {
  const cx = Math.floor(p.x / spacing), cy = Math.floor(p.y / spacing), cz = Math.floor(p.z / spacing);
  let crowded = false;
  for (let dz = -1; dz <= 1 && !crowded; dz++) for (let dy = -1; dy <= 1 && !crowded; dy++) {
    for (let dx = -1; dx <= 1 && !crowded; dx++) {
      const neighbors = cells.get(cellKey(cx + dx, cy + dy, cz + dz));
      crowded = neighbors?.some(q => (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2 < spacingSquared) ?? false;
    }
  }
  if (crowded) continue;
  const key = cellKey(cx, cy, cz);
  if (!cells.has(key)) cells.set(key, []);
  cells.get(key).push(p);
  selected.push(p);
  if (selected.length === targetCount) break;
}
if (selected.length !== targetCount) throw new Error('Could not sample 200,000 spaced points within the collarbone crop.');

const packed = Buffer.alloc(16 + selected.length * 10);
source.copy(packed, 0, 0, 16);
packed.writeUInt32LE(selected.length, 4);
packed.writeUInt32LE(3, 12); // XYZ, signed normal, baked skylight exposure.
selected.forEach((p, i) => {
  const offset = 16 + i * 10;
  [p.x, p.y, p.z].forEach((v, j) => packed.writeInt16LE(Math.round(v / unit), offset + 2 * j));
  [p.nx, p.ny, p.nz].forEach((v, j) => packed.writeInt8(Math.round(127 * v), offset + 6 + j));
  packed[offset + 9] = Math.round(255 * skyVisibility(p));
});
await writeFile(new URL('vince-shoulder-bust.bin', folder), packed);
console.log('Baked', selected.length, 'points from hair through collarbones.');

