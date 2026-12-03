/** Full-surface VPT1 bake, based on the project's original deterministic sampler. */
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BufferAttribute, BufferGeometry, Matrix3, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
const TYPES = {
  5120: { bytes: 1, get: 'getInt8', max: 127, signed: true },
  5121: { bytes: 1, get: 'getUint8', max: 255 },
  5122: { bytes: 2, get: 'getInt16', max: 32767, signed: true },
  5123: { bytes: 2, get: 'getUint16', max: 65535 },
  5125: { bytes: 4, get: 'getUint32', max: 4294967295 },
  5126: { bytes: 4, get: 'getFloat32', floating: true },
};
const POSITION_MULTIPLIER = 6000;
const SEED = 0x76696e63;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function randomGenerator(seed = SEED) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let value = Math.imul(seed ^ seed >>> 15, 1 | seed);
    value = value + Math.imul(value ^ value >>> 7, 61 | value) ^ value;
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

/** Parse geometry only. External buffers, compression and posed skins are explicit errors. */
export function parseGlb(bytes, yawDegrees = 0) {
  assert(bytes.byteLength >= 20, 'GLB header is truncated.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  assert(view.getUint32(0, true) === 0x46546c67, 'Input is not a GLB file.');
  assert(view.getUint32(4, true) === 2, 'Only glTF 2.0 GLB is supported.');
  assert(view.getUint32(8, true) === bytes.byteLength, 'GLB length does not match the file.');
  let json, binary;
  for (let offset = 12; offset < bytes.byteLength;) {
    assert(offset + 8 <= bytes.byteLength, 'GLB chunk header is truncated.');
    const length = view.getUint32(offset, true);
    const type = view.getUint32(offset + 4, true);
    offset += 8;
    assert(offset + length <= bytes.byteLength, 'GLB chunk data is truncated.');
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(bytes.subarray(offset, offset + length)).replace(/\0+$/, '').trim());
    if (type === 0x004e4942) binary = bytes.subarray(offset, offset + length);
    offset += length;
  }
  assert(json && binary, 'GLB needs both JSON and embedded binary chunks.');
  assert(json.buffers?.length === 1 && !json.buffers[0].uri, 'Only a single embedded GLB buffer is supported.');
  const bin = new DataView(binary.buffer, binary.byteOffset, binary.byteLength);
  const accessors = new Map();

  function bufferView(index) {
    const item = json.bufferViews?.[index];
    assert(item && (item.buffer ?? 0) === 0, `Invalid embedded buffer view ${index}.`);
    assert(!item.extensions?.EXT_meshopt_compression, 'Decode EXT_meshopt_compression before baking.');
    assert((item.byteOffset ?? 0) + item.byteLength <= binary.byteLength, `Buffer view ${index} exceeds the binary chunk.`);
    return item;
  }

  function readComponent(type, offset, normalized) {
    const spec = TYPES[type];
    assert(spec, `Unsupported accessor component type ${type}.`);
    assert(offset >= 0 && offset + spec.bytes <= binary.byteLength, 'Accessor exceeds the binary chunk.');
    let value = bin[spec.get](offset, true);
    if (normalized && !spec.floating) value = spec.signed ? Math.max(-1, value / spec.max) : value / spec.max;
    assert(Number.isFinite(value), 'Accessor contains a non-finite value.');
    return value;
  }

  function accessor(index) {
    if (accessors.has(index)) return accessors.get(index);
    const item = json.accessors?.[index];
    const components = COMPONENTS[item?.type];
    const spec = TYPES[item?.componentType];
    assert(item && components && spec && Number.isInteger(item.count) && item.count > 0, `Invalid accessor ${index}.`);
    const values = new Float64Array(item.count * components);
    if (item.bufferView !== undefined) {
      const source = bufferView(item.bufferView);
      const stride = source.byteStride ?? components * spec.bytes;
      const start = (source.byteOffset ?? 0) + (item.byteOffset ?? 0);
      assert(stride >= components * spec.bytes, 'Accessor byte stride is too small.');
      assert((item.byteOffset ?? 0) + (item.count - 1) * stride + components * spec.bytes <= source.byteLength, `Accessor ${index} exceeds its buffer view.`);
      for (let i = 0; i < item.count; i++) for (let c = 0; c < components; c++) {
        values[i * components + c] = readComponent(item.componentType, start + i * stride + c * spec.bytes, item.normalized);
      }
    } else assert(item.sparse, `Accessor ${index} has no data.`);
    if (item.sparse) {
      const sparse = item.sparse;
      assert([5121, 5123, 5125].includes(sparse.indices.componentType), 'Invalid sparse index type.');
      const indexSource = bufferView(sparse.indices.bufferView);
      const valueSource = bufferView(sparse.values.bufferView);
      const indexSize = TYPES[sparse.indices.componentType].bytes;
      for (let i = 0; i < sparse.count; i++) {
        const at = readComponent(sparse.indices.componentType, (indexSource.byteOffset ?? 0) + (sparse.indices.byteOffset ?? 0) + i * indexSize, false);
        assert(Number.isInteger(at) && at < item.count, 'Sparse index is out of range.');
        for (let c = 0; c < components; c++) values[at * components + c] = readComponent(item.componentType, (valueSource.byteOffset ?? 0) + (sparse.values.byteOffset ?? 0) + (i * components + c) * spec.bytes, item.normalized);
      }
    }
    const result = { values, count: item.count, components, componentType: item.componentType };
    accessors.set(index, result);
    return result;
  }

  const primitives = [], triangles = [];
  const bounds = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  const p = new Vector3(), a = new Vector3(), b = new Vector3(), c = new Vector3(), ab = new Vector3(), ac = new Vector3();
  const yaw = new Matrix4().makeRotationY(yawDegrees * Math.PI / 180);
  let totalArea = 0;

  function mesh(index, world) {
    const definition = json.meshes?.[index];
    assert(definition, `Missing mesh ${index}.`);
    const normalMatrix = new Matrix3().getNormalMatrix(world);
    for (const primitive of definition.primitives ?? []) {
      assert(!primitive.extensions?.KHR_draco_mesh_compression, 'Decode KHR_draco_mesh_compression before baking.');
      assert(!primitive.targets?.length, 'Apply morph targets to the mesh before baking.');
      const mode = primitive.mode ?? 4;
      if (![4, 5, 6].includes(mode)) continue;
      const source = accessor(primitive.attributes?.POSITION);
      assert(source.components === 3, 'Mesh positions must be VEC3.');
      const positions = new Float64Array(source.values.length);
      for (let i = 0; i < source.count; i++) {
        p.fromArray(source.values, i * 3).applyMatrix4(world).toArray(positions, i * 3);
      }
      let normals = null;
      if (primitive.attributes.NORMAL !== undefined) {
        const input = accessor(primitive.attributes.NORMAL);
        assert(input.components === 3 && input.count === source.count, 'Mesh normals must match positions.');
        normals = new Float64Array(input.values.length);
        for (let i = 0; i < input.count; i++) p.fromArray(input.values, i * 3).applyNormalMatrix(normalMatrix).toArray(normals, i * 3);
      }
      const indexed = primitive.indices === undefined ? null : accessor(primitive.indices);
      if (indexed) assert(indexed.components === 1 && [5121, 5123, 5125].includes(indexed.componentType), 'Triangle indices must be unsigned integers.');
      const count = indexed?.count ?? source.count;
      if (mode === 4) assert(count % 3 === 0, 'Triangle index count is not divisible by three.');
      const data = { positions, normals };
      primitives.push(data);
      const vertex = at => indexed ? indexed.values[at] : at;
      function triangle(i0, i1, i2) {
        const indices = [vertex(i0), vertex(i1), vertex(i2)];
        assert(indices.every(i => Number.isInteger(i) && i >= 0 && i < source.count), 'Triangle index exceeds vertex count.');
        a.fromArray(positions, indices[0] * 3); b.fromArray(positions, indices[1] * 3); c.fromArray(positions, indices[2] * 3);
        ab.subVectors(b, a); ac.subVectors(c, a); ab.cross(ac);
        const area = ab.length() / 2;
        if (area <= 1e-15) return;
        for (const value of [a, b, c]) for (let axis = 0; axis < 3; axis++) {
          bounds.min[axis] = Math.min(bounds.min[axis], value.getComponent(axis));
          bounds.max[axis] = Math.max(bounds.max[axis], value.getComponent(axis));
        }
        totalArea += area;
        triangles.push({ data, indices, cumulative: totalArea, normal: ab.normalize().toArray() });
      }
      if (mode === 4) for (let i = 0; i < count; i += 3) triangle(i, i + 1, i + 2);
      if (mode === 5) for (let i = 0; i + 2 < count; i++) triangle(i + (i % 2), i + (1 - i % 2), i + 2);
      if (mode === 6) for (let i = 1; i + 1 < count; i++) triangle(0, i, i + 1);
    }
  }

  const visiting = new Set();
  function visit(index, parent) {
    assert(!visiting.has(index), 'Scene contains a node cycle.');
    const node = json.nodes?.[index];
    assert(node, `Missing node ${index}.`);
    assert(node.skin === undefined, 'Apply the skin pose to the mesh before baking.');
    visiting.add(index);
    const local = node.matrix ? new Matrix4().fromArray(node.matrix) : new Matrix4().compose(
      new Vector3().fromArray(node.translation ?? [0, 0, 0]),
      new Quaternion().fromArray(node.rotation ?? [0, 0, 0, 1]),
      new Vector3().fromArray(node.scale ?? [1, 1, 1]),
    );
    const world = new Matrix4().multiplyMatrices(parent, local);
    if (node.mesh !== undefined) mesh(node.mesh, world);
    for (const child of node.children ?? []) visit(child, world);
    visiting.delete(index);
  }
  const scene = json.scenes?.[json.scene ?? 0];
  if (scene) for (const root of scene.nodes ?? []) visit(root, yaw);
  else if (json.nodes?.length) {
    const children = new Set(json.nodes.flatMap(node => node.children ?? []));
    json.nodes.forEach((_, index) => { if (!children.has(index)) visit(index, yaw); });
  } else (json.meshes ?? []).forEach((_, index) => mesh(index, yaw));
  assert(triangles.length && totalArea > 0, 'GLB contains no nondegenerate triangle surface.');
  return { bounds, triangles, totalArea, primitiveCount: primitives.length };
}

export function sampleMeshSurface(geometry, count = 200000) {
  assert(Number.isInteger(count) && count >= 1000 && count <= 450000, 'Surface count must be an integer from 1000 to 450000.');
  const height = geometry.bounds.max[1] - geometry.bounds.min[1];
  assert(height > 0, 'Surface height is zero.');
  const scale = 4.8 / height;
  const center = geometry.bounds.min.map((minimum, axis) => (minimum + geometry.bounds.max[axis]) / 2);
  const bounds = {
    min: geometry.bounds.min.map((value, axis) => (value - center[axis]) * scale),
    max: geometry.bounds.max.map((value, axis) => (value - center[axis]) * scale),
  };
  assert([...bounds.min, ...bounds.max].every(value => Number.isFinite(value) && Math.abs(value * POSITION_MULTIPLIER) <= 32767), 'Normalized surface exceeds the VPT1 int16 range.');
  const vertices = geometry.triangles.length * 3;
  const positions = new Float32Array(vertices * 3), normals = new Float32Array(vertices * 3);
  // Some converters omit NORMAL and duplicate vertices at texture seams. Share
  // geometric positions for area-weighted vertex normals, without moving any
  // vertex or smoothing away the sculpted hair grooves.
  const generatedNormals = new Map();
  const normalStats = { missingNormalPrimitives: 0, sourceVertices: 0, weldedPositions: 0, creaseDegrees: 70, method: 'Original normals retained; missing normals reconstructed from area-weighted incident faces with 70-degree crease preservation' };
  for (const data of new Set(geometry.triangles.map(triangle => triangle.data))) {
    if (data.normals) continue;
    normalStats.missingNormalPrimitives++;
    normalStats.sourceVertices += data.positions.length / 3;
    const groups = new Map();
    const vertexKeys = [];
    for (let index = 0; index < data.positions.length; index += 3) {
      const key = [0, 1, 2].map(axis => Math.round(data.positions[index + axis] * 1e6)).join(',');
      vertexKeys.push(key);
      if (!groups.has(key)) groups.set(key, []);
    }
    const cross = new Vector3(), edgeA = new Vector3(), edgeB = new Vector3();
    for (const triangle of geometry.triangles) if (triangle.data === data) {
      const [a, b, c] = triangle.indices.map(index => new Vector3().fromArray(data.positions, index * 3));
      cross.crossVectors(edgeA.subVectors(b, a), edgeB.subVectors(c, a));
      const area = cross.length();
      for (const index of triangle.indices) groups.get(vertexKeys[index]).push({ normal: triangle.normal, weight: area });
    }
    normalStats.weldedPositions += groups.size;
    generatedNormals.set(data, { groups, vertexKeys });
  }
  const normal = new Vector3();
  const creaseCos = Math.cos(normalStats.creaseDegrees * Math.PI / 180);
  let at = 0;
  for (const triangle of geometry.triangles) for (const index of triangle.indices) {
    if (triangle.data.normals) normal.fromArray(triangle.data.normals, index * 3);
    else {
      const generated = generatedNormals.get(triangle.data);
      normal.set(0, 0, 0);
      for (const adjacent of generated.groups.get(generated.vertexKeys[index])) {
        const similarity = adjacent.normal.reduce((sum, value, axis) => sum + value * triangle.normal[axis], 0);
        if (similarity < creaseCos) continue;
        for (let axis = 0; axis < 3; axis++) normal.setComponent(axis, normal.getComponent(axis) + adjacent.normal[axis] * adjacent.weight);
      }
      if (normal.lengthSq() < 1e-10) normal.fromArray(triangle.normal);
    }
    normal.normalize();
    for (let axis = 0; axis < 3; axis++) {
      positions[at * 3 + axis] = (triangle.data.positions[index * 3 + axis] - center[axis]) * scale;
      normals[at * 3 + axis] = normal.getComponent(axis);
    }
    at++;
  }
  const surface = new BufferGeometry();
  surface.setAttribute('position', new BufferAttribute(positions, 3));
  surface.setAttribute('normal', new BufferAttribute(normals, 3));
  const mesh = new Mesh(surface);
  const random = randomGenerator();
  const sampler = new MeshSurfaceSampler(mesh).setRandomGenerator(random).build();
  const position = new Vector3();
  const points = [], binary = Buffer.alloc(16 + count * 10);
  binary.write('VPT1', 0, 4, 'ascii'); binary.writeUInt32LE(count, 4);
  binary.writeFloatLE(1 / POSITION_MULTIPLIER, 8); binary.writeUInt32LE(2, 12);
  const uniquePositions = new Set();
  for (let i = 0; i < count;) {
    sampler.sample(position, normal);
    assert(normal.lengthSq() > 1e-10, 'MeshSurfaceSampler produced a zero normal.');
    normal.normalize();
    const quantized = position.toArray().map(value => Math.round(value * POSITION_MULTIPLIER));
    const key = quantized.join(',');
    if (uniquePositions.has(key)) continue;
    uniquePositions.add(key);
    const offset = 16 + i * 10;
    for (let axis = 0; axis < 3; axis++) {
      const value = position.getComponent(axis);
      assert(Number.isFinite(value) && Math.abs(value * POSITION_MULTIPLIER) <= 32767, 'Sampled surface point exceeds the VPT1 int16 range.');
      binary.writeInt16LE(quantized[axis], offset + axis * 2);
      binary.writeInt8(Math.max(-127, Math.min(127, Math.round(normal.getComponent(axis) * 127))), offset + 6 + axis);
    }
    // Source has no glasses. Kind 1 is reserved for a separately supplied specs
    // mesh; neither glasses geometry nor a segmentation heuristic is invented.
    binary.writeUInt8(0, offset + 9);
    points.push({ position: position.toArray(), normal: normal.toArray(), seed: Math.floor(random() * 256), kind: 0 });
    i++;
  }
  surface.dispose(); mesh.material.dispose();
  return {
    binary, points, bounds,
    normalization: { center, scale, height: 4.8, mode: 'uniform full-mesh normalization' },
    sampling: { method: 'three/addons/math/MeshSurfaceSampler.js', distribution: 'Unweighted surface area', seed: SEED, completeSurface: true, normals: normalStats, kinds: { 0: 'bust' }, glasses: false },
  };
}

const SOURCE_HASH = '69ec2d8fc73c8cf0e7d76dd35286141cd8f20a04fda2d894e569cd73f4660f70';

function makePoster(points, bounds) {
  const width = 800;
  const height = 900;
  const scale = Math.min(714 / (bounds.max[0] - bounds.min[0]), 816 / (bounds.max[1] - bounds.min[1]));
  const visible = points.filter(point => point.normal[2] > .03);
  visible.sort((a, b) => a.position[2] - b.position[2]);
  const dots = visible.map(({ position: [x, y], normal: [nx, ny, nz], seed }) => {
    const key = Math.max(0, nx * -.54 + ny * .42 + nz * .73);
    const face = Math.min(1, Math.max(0, (y + 1.22) / .75)) * Math.min(1, Math.max(0, (1.9 - y) / .8));
    const fade = .20 + .80 * Math.min(1, Math.max(0, (y + 2.4) / .68));
    const color = nx > .35 ? '#abdcf5' : key > .65 ? '#e4eef8' : '#b7c7db';
    const opacity = Math.min(.94, .30 + key * .43 + face * nz * .25) * fade;
    const radius = .28 + .58 * (seed / 255) * (.48 + .52 * key);
    return '<circle cx="' + (400 + x * scale).toFixed(2) + '" cy="' + (450 - y * scale).toFixed(2)
      + '" r="' + radius.toFixed(2) + '" fill="' + color + '" opacity="' + opacity.toFixed(2) + '"/>';
  }).join('');
  return Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="0 0 800 900">'
    + '<defs><radialGradient id="halo"><stop stop-color="#a9edff" stop-opacity=".82"/><stop offset=".28" stop-color="#67cfef" stop-opacity=".23"/><stop offset="1" stop-color="#67cfef" stop-opacity="0"/></radialGradient></defs>'
    + dots
    + '<circle cx="684" cy="287" r="38" fill="url(#halo)"/><path d="M648 287h72m-36-31v62" stroke="#74cdec" stroke-opacity=".38" stroke-width=".8"/><circle cx="684" cy="287" r="2.8" fill="#e7faff"/>'
    + '</svg>');
}

async function main() {
  const [sourcePath, outputPath] = process.argv.slice(2);
  if (!sourcePath) throw new Error('Usage: node scripts/bake-portrait-200k.mjs ORIGINAL.glb [OUTPUT_DIR]');
  const source = await readFile(resolve(sourcePath));
  const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
  assert(sha256(source) === SOURCE_HASH, 'The GLB does not match the approved Vince Alvarez portrait source.');
  const geometry = parseGlb(source);
  const { binary, points, bounds, normalization, sampling } = sampleMeshSurface(geometry);
  const output = resolve(outputPath ?? resolve(ROOT, 'public', 'portrait'));
  await mkdir(output, { recursive: true });
  const { default: sharp } = await import('sharp');
  const still = makePoster(points, bounds);
  const filenames = ['vince-points-200k.bin', 'vince-portrait-200k.webp', 'vince-portrait-200k-mobile.webp'];
  const data = await Promise.all([
    binary,
    sharp(still).resize({ width: 680 }).webp({ quality: 79, alphaQuality: 70, effort: 6 }).toBuffer(),
    sharp(still).resize({ width: 440 }).webp({ quality: 78, alphaQuality: 72, effort: 6 }).toBuffer(),
  ]);
  const manifest = {
    format: 'VPT1', flags: 2, count: points.length, uniqueQuantizedPositions: points.length, stride: 10, headerBytes: 16,
    positionScale: 1 / POSITION_MULTIPLIER, normalScale: 1 / 127, frontAxis: '+Z', bounds, normalization,
    source: { file: basename(sourcePath), bytes: source.byteLength, sha256: SOURCE_HASH },
    surface: { triangles: geometry.triangles.length, primitives: geometry.primitiveCount },
    sampling,
    files: filenames.map((file, index) => ({ file, bytes: data[index].length, sha256: sha256(data[index]) })),
    generator: 'scripts/bake-portrait-200k.mjs',
  };
  await Promise.all(filenames.map((file, index) => writeFile(resolve(output, file), data[index])));
  await writeFile(resolve(output, 'manifest-200k.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log('Wrote 200,000 verified surface positions and two matching point-cloud stills.');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
