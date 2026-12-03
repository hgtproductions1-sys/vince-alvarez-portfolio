export const shoulderJoin = { lower: -1.42, upper: -1.08 };
export const portraitBase = -2.82;
export const shoulderWidth = 2.46;
export const torsoPointCount = 65_000;

// Smooth classical bust trapezius-to-shoulder flare transitioning from the clay neck.
function section(y: number, angle: number) {
  const depth = Math.max(0, Math.min(1, (-y - 1.07) / (2.82 - 1.07)));
  const neckToShoulder = Math.max(0, Math.min(1, (depth - .06) / .76));
  const flare = Math.sin(neckToShoulder * Math.PI * .5) ** 1.55;
  const width = .85 + (shoulderWidth - .85) * flare - .08 * Math.max(0, (depth - .78) / .22);
  const x = width * Math.sin(angle);
  const front = Math.cos(angle);
  const z = -.15 + front * (.68 + .16 * depth - .03 * Math.sin(depth * Math.PI));
  return [x, z] as const;
}

function scatter(index: number, salt: number) {
  let a = Math.imul(index + 1, salt);
  a = Math.imul(a ^ (a >>> 16), 0x7feb352d);
  a = Math.imul(a ^ (a >>> 15), 0x846ca68b);
  return ((a ^ (a >>> 16)) >>> 0) / 4294967296;
}

export function makeUpperBody() {
  const positions = new Float32Array(torsoPointCount * 3);
  const normals = new Float32Array(torsoPointCount * 3);
  const spread = 2.82 - 1.07;
  const step = .001;
  for (let index = 0; index < torsoPointCount; index++) {
    const angle = 2 * Math.PI * scatter(index, 0x68bc21eb);
    const y = index === 0 ? portraitBase : -1.07 - spread * scatter(index, 0x2c1b3c6d) ** .88;
    const [x, z] = section(y, angle);
    const [tangentX, tangentZ] = section(y, angle + step);
    const [upX, upZ] = section(y + step, angle);
    const tx = (tangentX - x) / step, tz = (tangentZ - z) / step;
    const sx = (upX - x) / step, sz = (upZ - z) / step;
    const nx = -tz, ny = tz * sx - tx * sz, nz = tx;
    const scale = 1 / Math.hypot(nx, ny, nz);
    const jitter = (scatter(index, 0x51ed270b) - 0.5) * 0.016;
    const offset = index * 3;
    positions[offset] = x + nx * scale * jitter;
    positions[offset + 1] = y + ny * scale * jitter;
    positions[offset + 2] = z + nz * scale * jitter;
    normals[offset] = nx * scale;
    normals[offset + 1] = ny * scale;
    normals[offset + 2] = nz * scale;
  }
  return { positions, normals };
}
