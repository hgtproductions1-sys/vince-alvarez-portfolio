import { writeFile, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Node 22 polyfill for GLTFExporter binary buffer conversion
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class FileReaderPolyfill {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then(buf => {
        this.result = buf;
        if (typeof this.onloadend === 'function') this.onloadend();
      });
    }
    readAsDataURL(blob) {
      blob.arrayBuffer().then(buf => {
        const mime = blob.type || 'application/octet-stream';
        this.result = `data:${mime};base64,${Buffer.from(buf).toString('base64')}`;
        if (typeof this.onloadend === 'function') this.onloadend();
      });
    }
  };
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../public/world/blender');

// Deterministic PRNG + smooth 2D/3D gradient noise for natural organic surfaces
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix, iz, seed = 1337) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function hash3(ix, iy, iz, seed = 7331) {
  let h =
    Math.imul(ix, 374761393) ^
    Math.imul(iy, 668265263) ^
    Math.imul(iz, 2246822519) ^
    Math.imul(seed, 3266489917);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function valueNoise2D(x, z, seed = 101) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smoothstep(x - ix);
  const fz = smoothstep(z - iz);
  const n00 = hash2(ix, iz, seed);
  const n10 = hash2(ix + 1, iz, seed);
  const n01 = hash2(ix, iz + 1, seed);
  const n11 = hash2(ix + 1, iz + 1, seed);
  return lerp(lerp(n00, n10, fx), lerp(n01, n11, fx), fz);
}

function valueNoise3D(x, y, z, seed = 307) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);
  const fz = smoothstep(z - iz);
  const c000 = hash3(ix, iy, iz, seed);
  const c100 = hash3(ix + 1, iy, iz, seed);
  const c010 = hash3(ix, iy + 1, iz, seed);
  const c110 = hash3(ix + 1, iy + 1, iz, seed);
  const c001 = hash3(ix, iy, iz + 1, seed);
  const c101 = hash3(ix + 1, iy, iz + 1, seed);
  const c011 = hash3(ix, iy + 1, iz + 1, seed);
  const c111 = hash3(ix + 1, iy + 1, iz + 1, seed);
  const x00 = lerp(c000, c100, fx);
  const x10 = lerp(c010, c110, fx);
  const x01 = lerp(c001, c101, fx);
  const x11 = lerp(c011, c111, fx);
  return lerp(lerp(x00, x10, fy), lerp(x01, x11, fy), fz);
}

function fbm2D(x, z, octaves = 5, seed = 101) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise2D(x * freq, z * freq, seed + i * 37);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

function ridgedFbm2D(x, z, octaves = 6, seed = 509) {
  let sum = 0;
  let amp = 0.52;
  let freq = 1.0;
  let weight = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = valueNoise2D(x * freq, z * freq, seed + i * 71);
    let signal = 1.0 - Math.abs(n * 2.0 - 1.0);
    signal = signal * signal * weight;
    weight = Math.max(0.2, Math.min(1.0, signal * 1.85));
    sum += signal * amp;
    norm += amp;
    amp *= 0.48;
    freq *= 2.07;
  }
  return sum / norm;
}

/**
 * Create a smooth superellipse-revolved vessel (luxury rectangular-oval perfume flacon)
 */
function buildSuperellipseVessel({
  width,
  depth,
  height,
  exponent = 3.2,
  shoulderStart = 0.74,
  neckRadius = 0.16,
  baseCurve = 0.06,
  radialSegments = 72,
  heightSegments = 48,
  openTop = false,
  puntHeight = 0,
}) {
  const positions = [];
  const uvs = [];
  const indices = [];

  const halfW = width * 0.5;
  const halfD = depth * 0.5;

  function superPoint(theta, rx, rz, p) {
    const ct = Math.cos(theta);
    const st = Math.sin(theta);
    const x = Math.sign(ct) * Math.pow(Math.abs(ct), 2 / p) * rx;
    const z = Math.sign(st) * Math.pow(Math.abs(st), 2 / p) * rz;
    return [x, z];
  }

  for (let iy = 0; iy <= heightSegments; iy++) {
    const v = iy / heightSegments;
    let y = v * height;
    let rx = halfW;
    let rz = halfD;
    let exp = exponent;

    if (v < 0.08) {
      // Smooth rounded bottom foot bevel
      const t = v / 0.08;
      const profile = Math.sqrt(Math.max(0.02, 1 - Math.pow(1 - t, 2)));
      rx *= 0.86 + 0.14 * profile;
      rz *= 0.86 + 0.14 * profile;
    } else if (v > shoulderStart) {
      // Graceful sloped architectural shoulder transitioning to cylindrical neck
      const t = (v - shoulderStart) / (1 - shoulderStart);
      const ease = t * t * (3 - 2 * t);
      rx = lerp(halfW, neckRadius, Math.pow(ease, 0.92));
      rz = lerp(halfD, neckRadius, Math.pow(ease, 0.92));
      exp = lerp(exponent, 2.0, ease);
    } else {
      // Subtle organic entasis (0.8% mid-body fullness so highlights bend naturally)
      const mid = Math.sin(((v - 0.08) / (shoulderStart - 0.08)) * Math.PI);
      rx *= 1 + 0.012 * mid;
      rz *= 1 + 0.012 * mid;
    }

    for (let ir = 0; ir <= radialSegments; ir++) {
      const u = ir / radialSegments;
      const theta = u * Math.PI * 2;
      const [px, pz] = superPoint(theta, rx, rz, exp);
      positions.push(px, y, pz);
      uvs.push(u, v);
    }
  }

  const rowStride = radialSegments + 1;
  for (let iy = 0; iy < heightSegments; iy++) {
    for (let ir = 0; ir < radialSegments; ir++) {
      const a = iy * rowStride + ir;
      const b = a + 1;
      const c = a + rowStride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  // Bottom cap (with optional upward optical glass punt)
  const bottomCenterIndex = positions.length / 3;
  positions.push(0, puntHeight, 0);
  uvs.push(0.5, 0.5);
  for (let ir = 0; ir < radialSegments; ir++) {
    indices.push(bottomCenterIndex, ir, ir + 1);
  }

  // Optional top cap (used for liquid meniscus!)
  if (!openTop) {
    const topRowStart = heightSegments * rowStride;
    const topCenterIndex = positions.length / 3;
    positions.push(0, height - baseCurve, 0);
    uvs.push(0.5, 0.5);
    for (let ir = 0; ir < radialSegments; ir++) {
      indices.push(topCenterIndex, topRowStart + ir + 1, topRowStart + ir);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sweep a variable-profile elliptical/superellipse cross-section along a 3D CatmullRomCurve3
 * Essential for realistic tapered Danish furniture joinery and sculptural organic fine jewellery!
 */
function buildSweptTube({
  curve,
  tubularSegments = 96,
  radialSegments = 28,
  closed = false,
  profileFn, // (t, angle) => [rx, ry]
}) {
  const frames = curve.computeFrenetFrames(tubularSegments, closed);
  const positions = [];
  const uvs = [];
  const indices = [];

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const V = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(closed ? t % 1 : t, P);
    N.copy(frames.normals[i]);
    B.copy(frames.binormals[i]);

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2;
      const [rx, ry] = profileFn(t, theta);
      const cx = Math.cos(theta) * rx;
      const cy = Math.sin(theta) * ry;
      V.copy(P).addScaledVector(N, cx).addScaledVector(B, cy);
      positions.push(V.x, V.y, V.z);
      uvs.push(u, t * 4);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  if (!closed) {
    // Smooth rounded end caps
    for (const [endRow, dir] of [
      [0, -1],
      [tubularSegments, 1],
    ]) {
      const t = endRow / tubularSegments;
      curve.getPointAt(t, P);
      const tangent = curve.getTangentAt(t).multiplyScalar(dir);
      const [rx, ry] = profileFn(t, 0);
      const capTip = P.clone().addScaledVector(tangent, Math.min(rx, ry) * 0.35);
      const centerIdx = positions.length / 3;
      positions.push(capTip.x, capTip.y, capTip.z);
      uvs.push(0.5, 0.5);
      const base = endRow * stride;
      for (let j = 0; j < radialSegments; j++) {
        if (dir < 0) indices.push(centerIdx, base + j + 1, base + j);
        else indices.push(centerIdx, base + j, base + j + 1);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 1. AERIS BOTTLE — Architectural French Optical Glass Flacon
 */
function createAerisBottleScene() {
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  root.name = 'aeris-flacon-root';

  const glassMat = new THREE.MeshPhysicalMaterial({
    name: 'aeris-optical-glass',
    color: new THREE.Color('#ffffff'),
    metalness: 0.0,
    roughness: 0.025,
    transmission: 0.96,
    ior: 1.54,
    thickness: 0.72,
    attenuationColor: new THREE.Color('#d8e6fa'),
    attenuationDistance: 3.4,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
  });

  const liquidMat = new THREE.MeshPhysicalMaterial({
    name: 'aeris-parfum-liquid',
    color: new THREE.Color('#e6cd93'),
    metalness: 0.0,
    roughness: 0.03,
    transmission: 0.92,
    ior: 1.37,
    thickness: 0.65,
    attenuationColor: new THREE.Color('#d4ad63'),
    attenuationDistance: 1.85,
  });

  const dipTubeMat = new THREE.MeshPhysicalMaterial({
    name: 'aeris-dip-tube',
    color: new THREE.Color('#eef3fb'),
    metalness: 0.0,
    roughness: 0.14,
    transmission: 0.72,
    ior: 1.46,
    thickness: 0.06,
  });

  const brushedChampagneMat = new THREE.MeshStandardMaterial({
    name: 'aeris-champagne-brass',
    color: new THREE.Color('#ded3be'),
    metalness: 0.94,
    roughness: 0.19,
  });

  const capMineralMat = new THREE.MeshPhysicalMaterial({
    name: 'aeris-fluted-cap',
    color: new THREE.Color('#273142'),
    metalness: 0.42,
    roughness: 0.26,
    clearcoat: 0.58,
    clearcoatRoughness: 0.14,
  });

  const labelPaperMat = new THREE.MeshStandardMaterial({
    name: 'cotton-paper-label-mat',
    color: new THREE.Color('#f4efe4'),
    metalness: 0.0,
    roughness: 0.86,
  });

  const letterpressInkMat = new THREE.MeshStandardMaterial({
    name: 'aeris-ink-mat',
    color: new THREE.Color('#2e384b'),
    metalness: 0.08,
    roughness: 0.52,
  });

  // Outer crystal flacon (W 1.48, D 0.78, H 2.08)
  const outerGeo = buildSuperellipseVessel({
    width: 1.48,
    depth: 0.78,
    height: 2.06,
    exponent: 3.1,
    shoulderStart: 0.76,
    neckRadius: 0.23,
    puntHeight: 0.075,
    radialSegments: 80,
    heightSegments: 52,
    openTop: true,
  });
  const outerMesh = new THREE.Mesh(outerGeo, glassMat);
  outerMesh.name = 'flacon-outer-glass';
  root.add(outerMesh);

  // Heavy optical glass sham (inner cavity wall dome at bottom)
  const innerGlassGeo = buildSuperellipseVessel({
    width: 1.24,
    depth: 0.58,
    height: 1.58,
    exponent: 2.8,
    shoulderStart: 0.82,
    neckRadius: 0.16,
    puntHeight: 0.04,
    radialSegments: 64,
    heightSegments: 36,
    openTop: true,
  });
  innerGlassGeo.translate(0, 0.24, 0);
  const innerGlassMesh = new THREE.Mesh(innerGlassGeo, glassMat);
  innerGlassMesh.name = 'flacon-inner-cavity';
  root.add(innerGlassMesh);

  // Parfum liquid volume with concave capillary meniscus
  const liquidGeo = buildSuperellipseVessel({
    width: 1.21,
    depth: 0.555,
    height: 1.24,
    exponent: 2.8,
    shoulderStart: 0.94,
    neckRadius: 0.54,
    baseCurve: 0.028, // concave meniscus dip!
    puntHeight: 0.035,
    radialSegments: 64,
    heightSegments: 32,
    openTop: false,
  });
  liquidGeo.translate(0, 0.255, 0);
  const liquidMesh = new THREE.Mesh(liquidGeo, liquidMat);
  liquidMesh.name = 'parfum-liquid-volume';
  root.add(liquidMesh);

  // Bright meniscus rim highlight ring
  const meniscusPoints = [];
  for (let i = 0; i <= 64; i++) {
    const th = (i / 64) * Math.PI * 2;
    const ct = Math.cos(th);
    const st = Math.sin(th);
    const x = Math.sign(ct) * Math.pow(Math.abs(ct), 2 / 2.8) * 0.598;
    const z = Math.sign(st) * Math.pow(Math.abs(st), 2 / 2.8) * 0.272;
    meniscusPoints.push(new THREE.Vector3(x, 1.488, z));
  }
  const meniscusCurve = new THREE.CatmullRomCurve3(meniscusPoints, true);
  const meniscusGeo = new THREE.TubeGeometry(meniscusCurve, 72, 0.011, 10, true);
  const meniscusMesh = new THREE.Mesh(meniscusGeo, glassMat);
  meniscusMesh.name = 'liquid-meniscus-rim';
  root.add(meniscusMesh);

  // Curved internal dip-tube from neck pump to bottom-right corner
  const dipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 2.06, 0),
    new THREE.Vector3(0.02, 1.55, 0.01),
    new THREE.Vector3(0.11, 0.85, 0.03),
    new THREE.Vector3(0.32, 0.29, 0.06),
  ]);
  const dipGeo = new THREE.TubeGeometry(dipCurve, 44, 0.016, 12, false);
  const dipMesh = new THREE.Mesh(dipGeo, dipTubeMat);
  dipMesh.name = 'atomizer-dip-tube';
  root.add(dipMesh);

  // Glass neck thread ring + stepped machined champagne-brass collar
  const collarProfile = [
    new THREE.Vector2(0.17, 2.02),
    new THREE.Vector2(0.255, 2.02),
    new THREE.Vector2(0.268, 2.04),
    new THREE.Vector2(0.268, 2.24),
    new THREE.Vector2(0.252, 2.26),
    new THREE.Vector2(0.225, 2.265),
    new THREE.Vector2(0.225, 2.38),
    new THREE.Vector2(0.195, 2.395),
    new THREE.Vector2(0.0, 2.395),
  ];
  const collarGeo = new THREE.LatheGeometry(collarProfile, 64);
  const collarMesh = new THREE.Mesh(collarGeo, brushedChampagneMat);
  collarMesh.name = 'brass-atomizer-collar';
  root.add(collarMesh);

  // Micro-nozzle aperture facing +Z
  const nozzleGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.035, 24);
  nozzleGeo.rotateX(Math.PI / 2);
  nozzleGeo.translate(0, 2.32, 0.218);
  const nozzleMesh = new THREE.Mesh(nozzleGeo, letterpressInkMat);
  nozzleMesh.name = 'atomizer-nozzle';
  root.add(nozzleMesh);

  // Finely fluted magnetic mineral cap (48 subtle vertical flutes + chamfered crown)
  const capSegR = 96;
  const capSegH = 24;
  const capPos = [];
  const capUv = [];
  const capIdx = [];
  const capBottom = 2.25;
  const capTop = 2.86;
  for (let iy = 0; iy <= capSegH; iy++) {
    const v = iy / capSegH;
    const y = lerp(capBottom, capTop, v);
    let baseR = lerp(0.305, 0.288, v);
    // Top & bottom subtle bevel
    if (v < 0.07) baseR *= 0.95 + 0.05 * (v / 0.07);
    if (v > 0.9) baseR *= 0.92 + 0.08 * ((1 - v) / 0.1);
    const fluteAmp = v > 0.08 && v < 0.9 ? 0.0055 : 0.001;
    for (let ir = 0; ir <= capSegR; ir++) {
      const u = ir / capSegR;
      const th = u * Math.PI * 2;
      const r = baseR + Math.cos(th * 44) * fluteAmp;
      capPos.push(Math.cos(th) * r, y, Math.sin(th) * r);
      capUv.push(u, v);
    }
  }
  for (let iy = 0; iy < capSegH; iy++) {
    for (let ir = 0; ir < capSegR; ir++) {
      const a = iy * (capSegR + 1) + ir;
      const b = a + 1;
      const c = a + capSegR + 1;
      const d = c + 1;
      capIdx.push(a, c, b, b, c, d);
    }
  }
  const capTopCenter = capPos.length / 3;
  capPos.push(0, capTop + 0.012, 0);
  capUv.push(0.5, 0.5);
  const topStart = capSegH * (capSegR + 1);
  for (let ir = 0; ir < capSegR; ir++) {
    capIdx.push(capTopCenter, topStart + ir + 1, topStart + ir);
  }
  const capGeo = new THREE.BufferGeometry();
  capGeo.setAttribute('position', new THREE.Float32BufferAttribute(capPos, 3));
  capGeo.setAttribute('uv', new THREE.Float32BufferAttribute(capUv, 2));
  capGeo.setIndex(capIdx);
  capGeo.computeVertexNormals();
  const capMesh = new THREE.Mesh(capGeo, capMineralMat);
  capMesh.name = 'fluted-cap';
  root.add(capMesh);

  // Brass trim ring at base of cap
  const trimRingGeo = new THREE.TorusGeometry(0.296, 0.013, 16, 64);
  trimRingGeo.rotateX(Math.PI / 2);
  trimRingGeo.translate(0, 2.255, 0);
  const trimRingMesh = new THREE.Mesh(trimRingGeo, brushedChampagneMat);
  trimRingMesh.name = 'brass-cap-ring';
  root.add(trimRingMesh);

  // Cotton rag inset paper label curved slightly to hug the front +Z superellipse face
  const labelGeo = new RoundedBoxGeometry(0.86, 0.64, 0.018, 4, 0.022);
  // Subtle cylindrical bend so it hugs the flacon front face naturally without floating
  const lPos = labelGeo.attributes.position;
  for (let i = 0; i < lPos.count; i++) {
    const lx = lPos.getX(i);
    const bendZ = -0.042 * lx * lx;
    lPos.setZ(i, lPos.getZ(i) + bendZ);
  }
  labelGeo.computeVertexNormals();
  const labelMesh = new THREE.Mesh(labelGeo, labelPaperMat);
  labelMesh.name = 'cotton-paper-label';
  labelMesh.position.set(0, 1.02, 0.394);
  root.add(labelMesh);

  // Fine hairline border & minimal letterpress bars (hidden automatically when dynamic canvas texture attaches!)
  const ruleGeo = new THREE.BoxGeometry(0.54, 0.008, 0.004);
  const ruleMesh = new THREE.Mesh(ruleGeo, letterpressInkMat);
  ruleMesh.name = 'aeris-letterpress-rule';
  ruleMesh.position.set(0, -0.08, 0.011);
  labelMesh.add(ruleMesh);

  scene.add(root);
  return scene;
}

/**
 * 2. STILLFORM CHAIR — Organic Danish-Japandi Solid Oak & Envelope-Woven Paper Cord Chair
 */
function createStillformChairScene() {
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  root.name = 'stillform-chair-root';

  const woodMat = new THREE.MeshStandardMaterial({
    name: 'stillform-solid-oak-wood',
    color: new THREE.Color('#c49b6c'),
    metalness: 0.02,
    roughness: 0.46,
  });

  const cordMat = new THREE.MeshStandardMaterial({
    name: 'stillform-paper-cord-weave',
    color: new THREE.Color('#d2b78e'),
    metalness: 0.0,
    roughness: 0.84,
  });

  // Dimensions in meters (scaled cleanly in sculptures.js to 2.02 height)
  // Seat height = 0.45m, Total height = 0.78m, Width = 0.50m, Depth = 0.48m
  const seatY = 0.445;
  const halfWFront = 0.235;
  const halfWRear = 0.215;
  const zFront = 0.215;
  const zRear = -0.205;

  // Rear continuous steam-bent legs (floor -> seat -> curved lumbar upright)
  for (const sign of [-1, 1]) {
    const rearCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sign * (halfWRear + 0.018), 0.0, zRear - 0.028),
      new THREE.Vector3(sign * halfWRear, 0.22, zRear - 0.008),
      new THREE.Vector3(sign * halfWRear, seatY, zRear),
      new THREE.Vector3(sign * (halfWRear + 0.006), 0.61, zRear - 0.032),
      new THREE.Vector3(sign * (halfWRear + 0.012), 0.768, zRear - 0.072),
    ]);
    const rearGeo = buildSweptTube({
      curve: rearCurve,
      tubularSegments: 64,
      radialSegments: 22,
      profileFn: t => {
        // Graceful taper toward floor and top tip, full strength at seat mortise
        const r =
          t < 0.55
            ? lerp(0.0135, 0.0195, Math.sin((t / 0.55) * (Math.PI * 0.5)))
            : lerp(0.0195, 0.0145, (t - 0.55) / 0.45);
        return [r, r * 1.08];
      },
    });
    const rearLeg = new THREE.Mesh(rearGeo, woodMat);
    rearLeg.name = `oak-leg-rear-${sign < 0 ? 'l' : 'r'}`;
    root.add(rearLeg);

    // Front turned & tapered legs with subtle organic entasis
    const frontCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sign * (halfWFront + 0.014), 0.0, zFront + 0.016),
      new THREE.Vector3(sign * (halfWFront + 0.005), 0.22, zFront + 0.006),
      new THREE.Vector3(sign * halfWFront, seatY + 0.006, zFront),
    ]);
    const frontGeo = buildSweptTube({
      curve: frontCurve,
      tubularSegments: 40,
      radialSegments: 22,
      profileFn: t => {
        const entasis = Math.sin(t * Math.PI) * 0.0022;
        const r = lerp(0.0125, 0.018, Math.pow(t, 0.65)) + entasis;
        return [r, r];
      },
    });
    const frontLeg = new THREE.Mesh(frontGeo, woodMat);
    frontLeg.name = `oak-leg-front-${sign < 0 ? 'l' : 'r'}`;
    root.add(frontLeg);
  }

  // Seat rails (Front, Rear, Left, Right) + Lower Side & Cross Stretchers
  const railSpecs = [
    // Front & rear seat rails (slightly arched underneath)
    [
      [
        [-halfWFront, seatY - 0.008, zFront],
        [0, seatY - 0.004, zFront + 0.006],
        [halfWFront, seatY - 0.008, zFront],
      ],
      [0.013, 0.017],
      'oak-frame-rail-front',
    ],
    [
      [
        [-halfWRear, seatY - 0.008, zRear],
        [0, seatY - 0.006, zRear - 0.004],
        [halfWRear, seatY - 0.008, zRear],
      ],
      [0.013, 0.017],
      'oak-frame-rail-rear',
    ],
    // Left & right seat rails
    [
      [
        [-halfWRear, seatY - 0.006, zRear],
        [-(halfWFront + halfWRear) * 0.5, seatY - 0.005, 0.005],
        [-halfWFront, seatY - 0.006, zFront],
      ],
      [0.013, 0.018],
      'oak-frame-rail-left',
    ],
    [
      [
        [halfWRear, seatY - 0.006, zRear],
        [(halfWFront + halfWRear) * 0.5, seatY - 0.005, 0.005],
        [halfWFront, seatY - 0.006, zFront],
      ],
      [0.013, 0.018],
      'oak-frame-rail-right',
    ],
    // Side H-stretchers at y = 0.165 & 0.195 (authentic Danish staggered mortise heights!)
    [
      [
        [-(halfWRear + 0.009), 0.175, zRear - 0.014],
        [-(halfWFront + 0.007), 0.175, zFront + 0.008],
      ],
      [0.0095, 0.011],
      'oak-stretcher-left',
    ],
    [
      [
        [halfWRear + 0.009, 0.175, zRear - 0.014],
        [halfWFront + 0.007, 0.175, zFront + 0.008],
      ],
      [0.0095, 0.011],
      'oak-stretcher-right',
    ],
    [
      [
        [-0.228, 0.175, -0.01],
        [0.228, 0.175, -0.01],
      ],
      [0.009, 0.01],
      'oak-stretcher-center',
    ],
  ];

  for (const [pts, [rx, ry], name] of railSpecs) {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
    const geo = buildSweptTube({
      curve,
      tubularSegments: 28,
      radialSegments: 18,
      profileFn: () => [rx, ry],
    });
    const m = new THREE.Mesh(geo, woodMat);
    m.name = name;
    root.add(m);
  }

  // Sculpted Steam-Bent Wraparound Backrest (Wegner CH24 / Jasper Morrison inspired)
  const backCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.255, 0.705, -0.035),
    new THREE.Vector3(-0.242, 0.742, -0.155),
    new THREE.Vector3(-0.145, 0.772, -0.258),
    new THREE.Vector3(0.0, 0.782, -0.285),
    new THREE.Vector3(0.145, 0.772, -0.258),
    new THREE.Vector3(0.242, 0.742, -0.155),
    new THREE.Vector3(0.255, 0.705, -0.035),
  ]);
  const backGeo = buildSweptTube({
    curve: backCurve,
    tubularSegments: 84,
    radialSegments: 24,
    profileFn: t => {
      const center = Math.sin(t * Math.PI);
      const thickness = lerp(0.0105, 0.0145, center);
      const height = lerp(0.021, 0.044, Math.pow(center, 0.75));
      return [thickness, height];
    },
  });
  const backMesh = new THREE.Mesh(backGeo, woodMat);
  backMesh.name = 'oak-steam-bent-backrest';
  root.add(backMesh);

  // Delicate curved Y/spindle back splat connecting rear rail to center of backrest
  for (const sign of [-1, 1]) {
    const splatCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sign * 0.055, seatY - 0.004, zRear),
      new THREE.Vector3(sign * 0.022, 0.61, zRear - 0.042),
      new THREE.Vector3(sign * 0.048, 0.778, -0.278),
    ]);
    const splatGeo = buildSweptTube({
      curve: splatCurve,
      tubularSegments: 36,
      radialSegments: 16,
      profileFn: t => [0.0065, lerp(0.012, 0.009, t)],
    });
    const splatMesh = new THREE.Mesh(splatGeo, woodMat);
    splatMesh.name = `oak-splat-${sign < 0 ? 'l' : 'r'}`;
    root.add(splatMesh);
  }

  // Authentic Envelope-Woven Danish Paper-Cord Seat
  // Trapezoidal saddle cushion with 4-quadrant envelope weave micro-relief!
  const segX = 64;
  const segZ = 64;
  const sPos = [];
  const sUv = [];
  const sIdx = [];
  for (let iz = 0; iz <= segZ; iz++) {
    const vz = iz / segZ; // 0 = rear, 1 = front
    const z = lerp(zRear + 0.004, zFront - 0.004, vz);
    const halfW = lerp(halfWRear - 0.012, halfWFront - 0.012, vz);
    for (let ix = 0; ix <= segX; ix++) {
      const vx = ix / segX;
      const nx = vx * 2 - 1; // -1..1
      const nz = vz * 2 - 1; // -1..1
      const x = nx * halfW;

      // Ergonomic saddle dip + pillowed rail roll-over at edges
      const edgeRollX = 1 - Math.pow(Math.abs(nx), 6);
      const edgeRollZ = 1 - Math.pow(Math.abs(nz), 6);
      const edgeLift = edgeRollX * edgeRollZ;
      const saddleDip = -0.014 * (1 - nx * nx * 0.7) * (1 - nz * nz * 0.65);

      // 4-quadrant envelope weave pattern: cords run parallel to the nearest edge!
      const ax = Math.abs(nx);
      const az = Math.abs(nz);
      const diagSeam = Math.exp(-Math.pow((ax - az) * 26, 2)) * -0.0024;
      const cordFreq = 92;
      const strandWave =
        ax > az
          ? Math.sin(vz * cordFreq) * 0.0014 + Math.sin(vx * 18) * 0.0005
          : Math.sin(vx * cordFreq) * 0.0014 + Math.sin(vz * 18) * 0.0005;

      const y = seatY + 0.008 + edgeLift * 0.014 + saddleDip + diagSeam + strandWave;
      sPos.push(x, y, z);
      sUv.push(vx * 3, vz * 3);
    }
  }
  for (let iz = 0; iz < segZ; iz++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iz * (segX + 1) + ix;
      const b = a + 1;
      const c = a + segX + 1;
      const d = c + 1;
      sIdx.push(a, c, b, b, c, d);
    }
  }
  // Underside closure of woven seat
  const sBotPos = [];
  const sBotUv = [];
  const sBotIdx = [];
  const baseCount = sPos.length / 3;
  for (let iz = 0; iz <= 12; iz++) {
    const vz = iz / 12;
    const z = lerp(zRear + 0.008, zFront - 0.008, vz);
    const halfW = lerp(halfWRear - 0.016, halfWFront - 0.016, vz);
    for (let ix = 0; ix <= 12; ix++) {
      const vx = ix / 12;
      sBotPos.push((vx * 2 - 1) * halfW, seatY - 0.008, z);
      sBotUv.push(vx, vz);
    }
  }
  for (let iz = 0; iz < 12; iz++) {
    for (let ix = 0; ix < 12; ix++) {
      const a = baseCount + iz * 13 + ix;
      const b = a + 1;
      const c = a + 13;
      const d = c + 1;
      sBotIdx.push(a, b, c, b, d, c);
    }
  }
  const seatGeo = new THREE.BufferGeometry();
  seatGeo.setAttribute('position', new THREE.Float32BufferAttribute([...sPos, ...sBotPos], 3));
  seatGeo.setAttribute('uv', new THREE.Float32BufferAttribute([...sUv, ...sBotUv], 2));
  seatGeo.setIndex([...sIdx, ...sBotIdx]);
  seatGeo.computeVertexNormals();
  const seatMesh = new THREE.Mesh(seatGeo, cordMat);
  seatMesh.name = 'woven-cord-seat';
  root.add(seatMesh);

  scene.add(root);
  return scene;
}

/**
 * 3. STILLFORM BENCH — Authentic Japandi Solid Timber & 3-Bay Woven Paper-Cord Gather Bench
 */
function createStillformBenchScene() {
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  root.name = 'stillform-bench-root';

  const woodMat = new THREE.MeshStandardMaterial({
    name: 'stillform-solid-oak-wood',
    color: new THREE.Color('#c49b6c'),
    metalness: 0.02,
    roughness: 0.46,
  });

  const cordMat = new THREE.MeshStandardMaterial({
    name: 'stillform-paper-cord-weave',
    color: new THREE.Color('#d2b78e'),
    metalness: 0.0,
    roughness: 0.84,
  });

  // Proportions: W = 1.32m, D = 0.41m, H = 0.45m, feet strictly on y = 0.0!
  const benchY = 0.435;
  const halfX = 0.62;
  const halfZ = 0.185;

  // 4 gently splayed tapered solid-oak legs
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const legCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * (halfX + 0.024), 0.0, sz * (halfZ + 0.018)),
        new THREE.Vector3(sx * (halfX + 0.01), 0.22, sz * (halfZ + 0.008)),
        new THREE.Vector3(sx * halfX, benchY, sz * halfZ),
      ]);
      const legGeo = buildSweptTube({
        curve: legCurve,
        tubularSegments: 36,
        radialSegments: 22,
        profileFn: t => {
          const r = lerp(0.014, 0.021, Math.pow(t, 0.65));
          return [r, r];
        },
      });
      const leg = new THREE.Mesh(legGeo, woodMat);
      leg.name = `oak-bench-leg-${sx < 0 ? 'l' : 'r'}-${sz < 0 ? 'b' : 'f'}`;
      root.add(leg);
    }

    // End rail & lower end stretcher
    for (const [yPos, rad, zSpread, tag] of [
      [benchY - 0.008, [0.015, 0.022], halfZ, 'rail'],
      [0.165, [0.011, 0.014], halfZ + 0.011, 'stretcher'],
    ]) {
      const c = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * (halfX + (tag === 'stretcher' ? 0.014 : 0)), yPos, -zSpread),
        new THREE.Vector3(sx * (halfX + (tag === 'stretcher' ? 0.014 : 0)), yPos, zSpread),
      ]);
      const g = buildSweptTube({ curve: c, tubularSegments: 20, radialSegments: 18, profileFn: () => rad });
      const m = new THREE.Mesh(g, woodMat);
      m.name = `oak-bench-${tag}-${sx < 0 ? 'l' : 'r'}`;
      root.add(m);
    }
  }

  // Long front & back chamfered rails + central lower tie-stretcher
  for (const sz of [-1, 1]) {
    const longCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-halfX - 0.015, benchY - 0.008, sz * halfZ),
      new THREE.Vector3(0, benchY - 0.006, sz * halfZ),
      new THREE.Vector3(halfX + 0.015, benchY - 0.008, sz * halfZ),
    ]);
    const longGeo = buildSweptTube({
      curve: longCurve,
      tubularSegments: 40,
      radialSegments: 20,
      profileFn: () => [0.016, 0.022],
    });
    const longRail = new THREE.Mesh(longGeo, woodMat);
    longRail.name = `oak-bench-long-rail-${sz < 0 ? 'b' : 'f'}`;
    root.add(longRail);
  }

  const centerStretcher = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-halfX - 0.012, 0.165, 0),
    new THREE.Vector3(halfX + 0.012, 0.165, 0),
  ]);
  const csMesh = new THREE.Mesh(
    buildSweptTube({ curve: centerStretcher, tubularSegments: 32, radialSegments: 16, profileFn: () => [0.011, 0.013] }),
    woodMat
  );
  csMesh.name = 'oak-bench-center-stretcher';
  root.add(csMesh);

  // 2 solid oak cross-dividers creating 3 rhythmic woven bays
  const dividers = [-0.205, 0.205];
  for (const [idx, dx] of dividers.entries()) {
    const dCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(dx, benchY - 0.006, -halfZ),
      new THREE.Vector3(dx, benchY - 0.006, halfZ),
    ]);
    const dMesh = new THREE.Mesh(
      buildSweptTube({ curve: dCurve, tubularSegments: 20, radialSegments: 18, profileFn: () => [0.014, 0.019] }),
      woodMat
    );
    dMesh.name = `oak-bench-divider-${idx}`;
    root.add(dMesh);
  }

  // 3 Envelope-Woven Danish Paper-Cord Seat Bays
  const bayRanges = [
    [-halfX + 0.018, -0.222],
    [-0.188, 0.188],
    [0.222, halfX - 0.018],
  ];
  for (const [bIdx, [x0, x1]] of bayRanges.entries()) {
    const sx = 44;
    const sz = 44;
    const pos = [];
    const uv = [];
    const idx = [];
    for (let iz = 0; iz <= sz; iz++) {
      const vz = iz / sz;
      const nz = vz * 2 - 1;
      const z = lerp(-halfZ - 0.006, halfZ + 0.006, vz);
      for (let ix = 0; ix <= sx; ix++) {
        const vx = ix / sx;
        const nx = vx * 2 - 1;
        const x = lerp(x0, x1, vx);
        const rollZ = Math.sqrt(Math.max(0, 1 - Math.pow(nz, 4)));
        const rollX = 1 - Math.pow(Math.abs(nx), 6) * 0.4;
        const ax = Math.abs(nx);
        const az = Math.abs(nz);
        const seam = Math.exp(-Math.pow((ax - az) * 22, 2)) * -0.002;
        const strand =
          ax > az ? Math.sin(vz * 76) * 0.0013 : Math.sin(vx * 76) * 0.0013;
        const y = benchY - 0.002 + rollZ * rollX * 0.022 + seam + strand;
        pos.push(x, y, z);
        uv.push(vx * 2, vz * 2);
      }
    }
    for (let iz = 0; iz < sz; iz++) {
      for (let ix = 0; ix < sx; ix++) {
        const a = iz * (sx + 1) + ix;
        const b = a + 1;
        const c = a + sx + 1;
        const d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const bayMesh = new THREE.Mesh(g, cordMat);
    bayMesh.name = `woven-bench-cord-bay-${bIdx}`;
    root.add(bayMesh);
  }

  scene.add(root);
  return scene;
}

/**
 * 4A. MAISON VELA PENDANT ("Still" — 18k Gold Fine Chain & Natural Freshwater Baroque Pearl)
 */
function createMaisonVelaPendantScene() {
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  root.name = 'maison-vela-still-pendant';

  const gold18kMat = new THREE.MeshPhysicalMaterial({
    name: 'vela-18k-gold',
    color: new THREE.Color('#ebd094'),
    metalness: 1.0,
    roughness: 0.13,
    clearcoat: 0.25,
    clearcoatRoughness: 0.08,
  });

  const baroquePearlMat = new THREE.MeshPhysicalMaterial({
    name: 'vela-baroque-pearl-nacre',
    color: new THREE.Color('#faf5ec'),
    metalness: 0.03,
    roughness: 0.13,
    clearcoat: 0.94,
    clearcoatRoughness: 0.06,
    iridescence: 0.86,
    iridescenceIOR: 1.36,
    sheen: 0.62,
    sheenColor: new THREE.Color('#ffe3ed'),
    sheenRoughness: 0.28,
  });

  // Sculpted organic asymmetrical Freshwater Baroque Pearl (high-res 96x72 mesh)
  const segU = 96;
  const segV = 72;
  const pPos = [];
  const pUv = [];
  const pIdx = [];
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const phi = v * Math.PI; // 0 = crown, PI = bottom drop
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);

    // Natural pear-drop silhouette: narrower neck near crown (phi ~ 0), lush fuller belly below equator (phi ~ 0.65*PI)
    const dropProfile = 0.72 + 0.34 * Math.sin(phi * 0.86) - 0.08 * Math.cos(phi * 2);
    // Whisper-subtle natural nacre surface undulation (never terraced!)
    const growthRings = Math.sin(phi * 7 + 0.4) * 0.0022;

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const theta = u * Math.PI * 2;
      const nx = sinP * Math.cos(theta);
      const ny = cosP;
      const nz = sinP * Math.sin(theta);

      // Gentle low-frequency organic baroque asymmetry
      const organic =
        (valueNoise3D(nx * 1.25 + 2.1, ny * 1.2 + 1.3, nz * 1.25 + 4.7, 901) - 0.5) * 0.068 +
        (valueNoise3D(nx * 2.2 + 5.2, ny * 2.0 + 3.4, nz * 2.2 + 1.9, 902) - 0.5) * 0.015;

      const radX = 0.285 * dropProfile * (1 + organic) + growthRings;
      const radY = 0.44 * (1 + organic * 0.45);
      const radZ = 0.275 * dropProfile * (1 + organic * 0.85) + growthRings;

      // Slight graceful baroque S-lean
      const leanX = Math.sin(phi) * 0.018;
      pPos.push(nx * radX + leanX, ny * radY + 0.54, nz * radZ);
      pUv.push(u, v);
    }
  }
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + segU + 1;
      const d = c + 1;
      pIdx.push(a, b, c, b, d, c);
    }
  }
  const pearlGeo = new THREE.BufferGeometry();
  pearlGeo.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3));
  pearlGeo.setAttribute('uv', new THREE.Float32BufferAttribute(pUv, 2));
  pearlGeo.setIndex(pIdx);
  pearlGeo.computeVertexNormals();
  const pearlMesh = new THREE.Mesh(pearlGeo, baroquePearlMat);
  pearlMesh.name = 'baroque-pearl';
  root.add(pearlMesh);

  // 18k Gold Flared Tulip Bail Cap embracing the crown of the pearl
  const bailProfile = [
    new THREE.Vector2(0.115, 0.945),
    new THREE.Vector2(0.098, 0.975),
    new THREE.Vector2(0.064, 1.025),
    new THREE.Vector2(0.044, 1.065),
    new THREE.Vector2(0.036, 1.095),
    new THREE.Vector2(0.0, 1.095),
  ];
  const bailGeo = new THREE.LatheGeometry(bailProfile, 48);
  bailGeo.translate(0.008, 0, 0);
  const bailMesh = new THREE.Mesh(bailGeo, gold18kMat);
  bailMesh.name = 'gold-tulip-bail';
  root.add(bailMesh);

  // 18k Gold Vertical Oval Jump Ring
  const jumpGeo = new THREE.TorusGeometry(0.056, 0.015, 18, 44);
  jumpGeo.scale(0.78, 1.18, 1);
  jumpGeo.translate(0.008, 1.14, 0);
  const jumpMesh = new THREE.Mesh(jumpGeo, gold18kMat);
  jumpMesh.name = 'gold-jump-ring';
  root.add(jumpMesh);

  // Delicate 18k Gold Interlocking Cable Chain draping in a natural catenary loop
  const chainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.46, 1.88, -0.18),
    new THREE.Vector3(-0.34, 1.62, -0.08),
    new THREE.Vector3(-0.18, 1.34, -0.02),
    new THREE.Vector3(0.008, 1.19, 0.0),
    new THREE.Vector3(0.19, 1.34, -0.02),
    new THREE.Vector3(0.35, 1.62, -0.08),
    new THREE.Vector3(0.47, 1.88, -0.18),
  ]);
  const linkBaseGeo = new THREE.TorusGeometry(0.028, 0.0072, 12, 26);
  linkBaseGeo.scale(1.38, 0.86, 1.0);
  const linkGeos = [];
  const linkCount = 45;
  const up = new THREE.Vector3(0, 1, 0);
  const quat = new THREE.Quaternion();
  const rotMat = new THREE.Matrix4();
  for (let i = 0; i < linkCount; i++) {
    const t = i / (linkCount - 1);
    const pt = chainCurve.getPointAt(t);
    const tan = chainCurve.getTangentAt(t).normalize();
    const g = linkBaseGeo.clone();
    quat.setFromUnitVectors(new THREE.Vector3(1, 0, 0), tan);
    const twist = new THREE.Quaternion().setFromAxisAngle(tan, (i % 2) * (Math.PI * 0.5) + 0.25);
    quat.premultiply(twist);
    rotMat.compose(pt, quat, new THREE.Vector3(1, 1, 1));
    g.applyMatrix4(rotMat);
    linkGeos.push(g);
  }
  const mergedChain = BufferGeometryUtils.mergeGeometries(linkGeos, false);
  const chainMesh = new THREE.Mesh(mergedChain, gold18kMat);
  chainMesh.name = 'gold-cable-chain';
  root.add(chainMesh);

  scene.add(root);
  return scene;
}

/**
 * 4B. MAISON VELA ORBIT — Sculptural 925 Sterling Silver Signet Ring
 */
function createMaisonVelaOrbitScene() {
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  root.name = 'maison-vela-orbit-ring';

  const silverMat = new THREE.MeshPhysicalMaterial({
    name: 'vela-925-polished-silver',
    color: new THREE.Color('#efeee9'),
    metalness: 1.0,
    roughness: 0.068,
    clearcoat: 0.3,
    clearcoatRoughness: 0.06,
  });

  // Closed circle curve in XY plane, poised at an architectural gallery tilt
  const pts = [];
  const ringR = 0.56;
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * ringR, Math.sin(a) * ringR, 0));
  }
  const ringCurve = new THREE.CatmullRomCurve3(pts, true);

  const ringGeo = buildSweptTube({
    curve: ringCurve,
    tubularSegments: 160,
    radialSegments: 48,
    closed: true,
    profileFn: (t, theta) => {
      // Top crest at t = 0.25 (y = +ringR), palm base at t = 0.75
      const crest = 0.5 + 0.5 * Math.sin(t * Math.PI * 2);
      const crestPow = Math.pow(crest, 1.55);
      // Radial thickness swells from 0.068 at palm to 0.165 at crest
      const radialThick = lerp(0.068, 0.168, crestPow);
      // Band width swells from 0.105 at palm to 0.245 at crest
      const bandWidth = lerp(0.105, 0.248, crestPow);
      // Subtle sculptural concave saddle dimple on the outer face of the crest
      const outerFace = Math.max(0, Math.cos(theta));
      const saddle = 1 - 0.11 * crestPow * Math.pow(outerFace, 3) * Math.cos(theta * 2);
      return [radialThick * saddle, bandWidth];
    },
  });

  const ringMesh = new THREE.Mesh(ringGeo, silverMat);
  ringMesh.name = 'sterling-orbit-ring';
  ringMesh.rotation.set(-0.34, 0.42, -0.22);
  ringMesh.position.set(0, 0.68, 0);
  root.add(ringMesh);

  scene.add(root);
  return scene;
}

/**
 * 4C. MAISON VELA ARC — Hand-Brushed 925 Sterling Silver Open Cuff
 */
function createMaisonVelaArcScene() {
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  root.name = 'maison-vela-arc-cuff';

  const brushedSilverMat = new THREE.MeshPhysicalMaterial({
    name: 'vela-925-brushed-silver',
    color: new THREE.Color('#e7e6e0'),
    metalness: 1.0,
    roughness: 0.155,
    clearcoat: 0.18,
    clearcoatRoughness: 0.14,
  });

  // Open anatomical oval wrist cuff (290 degree arc)
  const arcPts = [];
  const startAngle = -Math.PI * 0.81;
  const endAngle = Math.PI * 0.81;
  for (let i = 0; i <= 72; i++) {
    const t = i / 72;
    const a = lerp(startAngle, endAngle, t);
    // Wrist oval: wider in X (0.72), slightly flatter in Z (0.56), subtle sculptural rise in Y
    const x = Math.sin(a) * 0.72;
    const z = Math.cos(a) * 0.56;
    const y = Math.cos(a * 0.85) * 0.085;
    arcPts.push(new THREE.Vector3(x, y, z));
  }
  const arcCurve = new THREE.CatmullRomCurve3(arcPts, false);
  const arcGeo = buildSweptTube({
    curve: arcCurve,
    tubularSegments: 144,
    radialSegments: 44,
    closed: false,
    profileFn: (t, theta) => {
      // Swells organically through the center arch, tapers and rounds into teardrop terminals
      const mid = Math.sin(t * Math.PI);
      const terminalSwell = Math.exp(-Math.pow(t * 14, 2)) + Math.exp(-Math.pow((1 - t) * 14, 2));
      const thick = lerp(0.052, 0.105, Math.pow(mid, 0.7)) + terminalSwell * 0.018;
      const width = lerp(0.115, 0.255, Math.pow(mid, 0.65)) + terminalSwell * 0.024;
      // Comfort-fit flat inner wrist profile, domed outer profile
      const dome = Math.cos(theta) < 0 ? 0.72 : 1.08;
      return [thick * dome, width];
    },
  });

  const cuffMesh = new THREE.Mesh(arcGeo, brushedSilverMat);
  cuffMesh.name = 'sterling-arc-cuff';
  cuffMesh.rotation.set(0.44, -0.36, 0.18);
  cuffMesh.position.set(0, 0.62, 0);
  root.add(cuffMesh);

  scene.add(root);
  return scene;
}

/**
 * 5. NORTHLINE RELIEF — Ridged Multifractal Arctic Fjord & Coastal Alpine Bathymetry Model
 */
function createNorthlineReliefScene() {
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  root.name = 'northline-arctic-relief';

  const W = 4.8;
  const D = 3.12;
  const segX = 156;
  const segZ = 112;
  const seaLevel = 0.12;

  function sampleArcticElevation(x, z) {
    // Normalize coordinates: nx in [-1, 1], nz in [-1, 1]
    const nx = x / (W * 0.5);
    const nz = z / (D * 0.5);

    // Domain warp for realistic tectonic & glacial valley curvature
    const wx = x + (fbm2D(x * 0.55 + 3.1, z * 0.55 + 7.4, 4, 211) - 0.5) * 0.85;
    const wz = z + (fbm2D(x * 0.55 + 9.2, z * 0.55 + 1.8, 4, 223) - 0.5) * 0.75;

    // 1. Main Norwegian Sea / Fjord channel carving diagonally from (-1.6, -0.3) through (-0.35, 0.1) to (0.4, -0.9)
    const fjordAxis = Math.abs(wz - (0.28 * wx + 0.18 * Math.sin(wx * 1.4) - 0.08));
    const fjordCarve = smoothstep(Math.min(1, fjordAxis / 0.82));

    // Secondary branch fjord
    const branchAxis = Math.abs(wx + 0.65 - 0.42 * wz);
    const branchCarve = smoothstep(Math.min(1, branchAxis / 0.52));

    // Western open sea drop-off with dramatic Lofoten island peaks rising offshore!
    const coastalRamp = smoothstep(Math.max(0, Math.min(1, (nx + 0.78) / 1.15)));
    const lofotenIslands =
      nx < -0.18
        ? Math.pow(ridgedFbm2D(wx * 1.35 + 14.2, wz * 1.35 + 6.1, 5, 613), 1.65) *
          smoothstep(Math.max(0, 1 - Math.hypot(nx + 0.58, nz - 0.12) / 0.62)) *
          0.95
        : 0;

    // Sharp Lyngen Alps & Abisko highland ridges
    const alpineRidges = ridgedFbm2D(wx * 0.92 + 4.5, wz * 0.92 + 8.3, 6, 701);
    const fineCrags = ridgedFbm2D(wx * 2.4 + 11.1, wz * 2.4 + 3.7, 4, 733) * 0.16;
    const highlandBase = fbm2D(wx * 0.48 + 1.7, wz * 0.48 + 5.9, 4, 757) * 0.42;

    let h =
      (alpineRidges * 0.88 + highlandBase + fineCrags) *
        coastalRamp *
        (0.14 + 0.86 * fjordCarve) *
        (0.32 + 0.68 * branchCarve) +
      lofotenIslands;

    // Glacial U-valley floor flattening near sea level
    if (h < 0.22) {
      h = h * 0.58;
    }

    // Gentle edge vignette taper so borders sit cleanly above plinth base without harsh spikes
    const edgeMargin =
      smoothstep(Math.min(1, (1 - Math.abs(nx)) / 0.08)) *
      smoothstep(Math.min(1, (1 - Math.abs(nz)) / 0.08));
    return 0.04 + h * (0.35 + 0.65 * edgeMargin) * 1.05;
  }

  // Sample grid first so we can compute exact slope gradients for snow accumulation!
  const heights = new Float32Array((segX + 1) * (segZ + 1));
  for (let iz = 0; iz <= segZ; iz++) {
    const z = (iz / segZ - 0.5) * D;
    for (let ix = 0; ix <= segX; ix++) {
      const x = (ix / segX - 0.5) * W;
      heights[iz * (segX + 1) + ix] = sampleArcticElevation(x, z);
    }
  }

  const dx = W / segX;
  const dz = D / segZ;
  const positions = [];
  const colors = [];
  const uvs = [];
  const indices = [];

  const cDeepBathymetry = new THREE.Color('#132838');
  const cCoastalSlate = new THREE.Color('#283a45');
  const cTundraMoss = new THREE.Color('#3d4e50');
  const cGraniteCliff = new THREE.Color('#2b3542');
  const cAlpineRock = new THREE.Color('#566674');
  const cGlacialIce = new THREE.Color('#b8d4e3');
  const cFreshSnow = new THREE.Color('#eaf3f8');
  const tmpColor = new THREE.Color();

  for (let iz = 0; iz <= segZ; iz++) {
    const z = (iz / segZ - 0.5) * D;
    for (let ix = 0; ix <= segX; ix++) {
      const x = (ix / segX - 0.5) * W;
      const idx = iz * (segX + 1) + ix;
      const h = heights[idx];

      const hL = heights[iz * (segX + 1) + Math.max(0, ix - 1)];
      const hR = heights[iz * (segX + 1) + Math.min(segX, ix + 1)];
      const hD = heights[Math.max(0, iz - 1) * (segX + 1) + ix];
      const hU = heights[Math.min(segZ, iz + 1) * (segX + 1) + ix];
      const gx = (hR - hL) / (2 * dx);
      const gz = (hU - hD) / (2 * dz);
      const slope = Math.hypot(gx, gz); // steepness

      if (h < seaLevel) {
        const depthT = Math.max(0, Math.min(1, (seaLevel - h) / 0.1));
        tmpColor.copy(cCoastalSlate).lerp(cDeepBathymetry, depthT);
      } else {
        const alt = h - seaLevel;
        const micro = valueNoise2D(x * 7.5, z * 7.5, 811);
        // Snowline lowers on sheltered north slopes, sheds off steep granite cliffs!
        const snowFactor =
          smoothstep(Math.max(0, Math.min(1, (alt - 0.15 + micro * 0.06) / 0.24))) *
          (1 - smoothstep(Math.max(0, Math.min(1, (slope - 0.72) / 0.65))));

        if (alt < 0.11) {
          tmpColor.copy(cCoastalSlate).lerp(cTundraMoss, smoothstep(alt / 0.11));
        } else {
          tmpColor.copy(cTundraMoss).lerp(cAlpineRock, smoothstep(Math.min(1, (alt - 0.11) / 0.28)));
        }
        // Steep exposed gneiss cliff face darkening
        const cliffMask = smoothstep(Math.max(0, Math.min(1, (slope - 0.58) / 0.55)));
        tmpColor.lerp(cGraniteCliff, cliffMask * 0.78);

        // Glacial ice transition into sunlit alpine snowpack
        if (snowFactor > 0.01) {
          const snowTone = cGlacialIce.clone().lerp(cFreshSnow, smoothstep(Math.min(1, alt / 0.52)));
          tmpColor.lerp(snowTone, snowFactor);
        }
      }

      positions.push(x, h, z);
      colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
      uvs.push(ix / segX, iz / segZ);
    }
  }

  for (let iz = 0; iz < segZ; iz++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iz * (segX + 1) + ix;
      const b = a + 1;
      const c = a + segX + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const terrainGeo = new THREE.BufferGeometry();
  terrainGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  terrainGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  terrainGeo.setIndex(indices);
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    name: 'northline-alpine-terrain',
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.04,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.name = 'arctic-topography-mesh';
  root.add(terrainMesh);

  // Specular dark Arctic fjord & Norwegian Sea water plane at seaLevel
  const waterGeo = new THREE.PlaneGeometry(W - 0.02, D - 0.02, 48, 32);
  waterGeo.rotateX(-Math.PI / 2);
  waterGeo.translate(0, seaLevel, 0);
  const waterMat = new THREE.MeshPhysicalMaterial({
    name: 'northline-fjord-water',
    color: new THREE.Color('#143342'),
    metalness: 0.18,
    roughness: 0.09,
    transmission: 0.42,
    ior: 1.333,
    thickness: 0.18,
    attenuationColor: new THREE.Color('#0c2230'),
    attenuationDistance: 0.35,
    clearcoat: 0.85,
    clearcoatRoughness: 0.08,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.name = 'fjord-water-surface';
  root.add(waterMesh);

  // Clean museum cartographic slate plinth base under the relief
  const baseGeo = new RoundedBoxGeometry(W + 0.06, 0.11, D + 0.06, 3, 0.02);
  baseGeo.translate(0, 0.052, 0);
  const baseMat = new THREE.MeshStandardMaterial({
    name: 'northline-slate-plinth',
    color: new THREE.Color('#14202c'),
    metalness: 0.16,
    roughness: 0.64,
  });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.name = 'relief-slate-plinth';
  root.add(baseMesh);

  scene.add(root);
  return scene;
}

/**
 * 6. QUEST MART MOSSWOOD — Authentic Molded Retro Game Cartridge with Illustrated Sticker & Gold PCB
 */
function createQuestMartMosswoodScene() {
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  root.name = 'quest-mart-mosswood-cartridge';

  const shellMat = new THREE.MeshPhysicalMaterial({
    name: 'cartridge-sage-abs',
    color: new THREE.Color('#84a386'),
    metalness: 0.04,
    roughness: 0.42,
    clearcoat: 0.22,
    clearcoatRoughness: 0.32,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    name: 'cartridge-slate-trim',
    color: new THREE.Color('#1d2f42'),
    metalness: 0.12,
    roughness: 0.55,
  });

  const goldPinMat = new THREE.MeshStandardMaterial({
    name: 'cartridge-gold-pcb-pins',
    color: new THREE.Color('#e8b85c'),
    metalness: 0.96,
    roughness: 0.18,
  });

  const pcbMat = new THREE.MeshStandardMaterial({
    name: 'cartridge-pcb-board',
    color: new THREE.Color('#1f593c'),
    metalness: 0.15,
    roughness: 0.45,
  });

  // Main molded ABS cartridge body (W 1.08, H 1.24, D 0.22)
  const mainShell = new THREE.Mesh(
    new RoundedBoxGeometry(1.08, 1.22, 0.21, 5, 0.042),
    shellMat
  );
  mainShell.position.set(0, 0.64, 0);
  mainShell.name = 'cartridge-main-body';
  root.add(mainShell);

  // Top header cap with classic right-corner hardware lock notch
  const topCap = new THREE.Mesh(
    new RoundedBoxGeometry(0.96, 0.14, 0.19, 4, 0.03),
    shellMat
  );
  topCap.position.set(-0.045, 1.26, 0);
  topCap.name = 'cartridge-header-cap';
  root.add(topCap);

  // 5 horizontal grip ribs across the top header
  for (let i = 0; i < 5; i++) {
    const rib = new THREE.Mesh(
      new RoundedBoxGeometry(0.76, 0.016, 0.222, 2, 0.006),
      darkTrimMat
    );
    rib.position.set(-0.04, 1.13 + i * 0.028, 0);
    rib.name = `cartridge-grip-rib-${i}`;
    root.add(rib);
  }

  // Recessed label well + crisp layered relief sticker ("MOSSWOOD TALES" forest art!)
  const labelBacking = new THREE.Mesh(
    new RoundedBoxGeometry(0.84, 0.72, 0.018, 3, 0.022),
    new THREE.MeshPhysicalMaterial({
      name: 'cartridge-sticker-sky',
      color: new THREE.Color('#f7e8bd'),
      roughness: 0.22,
      clearcoat: 0.85,
      clearcoatRoughness: 0.1,
    })
  );
  labelBacking.position.set(0, 0.69, 0.104);
  labelBacking.name = 'cartridge-label-backing';
  root.add(labelBacking);

  // Decorative miniature relief artwork on the cartridge sticker (sunset moon, cedar pines, lantern cottage, red header band)
  const bannerMat = new THREE.MeshStandardMaterial({
    name: 'sticker-crimson-banner',
    color: new THREE.Color('#cc6344'),
    roughness: 0.35,
  });
  const forestDarkMat = new THREE.MeshStandardMaterial({
    name: 'sticker-forest-pine',
    color: new THREE.Color('#2c5240'),
    roughness: 0.45,
  });
  const forestMidMat = new THREE.MeshStandardMaterial({
    name: 'sticker-moss-hill',
    color: new THREE.Color('#537d58'),
    roughness: 0.45,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    name: 'sticker-lantern-gold',
    color: new THREE.Color('#f6b94d'),
    emissive: new THREE.Color('#e08b26'),
    emissiveIntensity: 0.35,
    roughness: 0.25,
  });

  // Top title ribbon on sticker
  const titleRibbon = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.13, 0.01, 2, 0.01), bannerMat);
  titleRibbon.position.set(0, 0.96, 0.112);
  root.add(titleRibbon);

  // Left vertical indie stripe
  const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.52, 0.008), darkTrimMat);
  sideStripe.position.set(-0.335, 0.62, 0.112);
  root.add(sideStripe);

  // Golden harvest moon on sticker
  const moonDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.008, 32), lanternGlowMat);
  moonDisc.rotateX(Math.PI / 2);
  moonDisc.position.set(0.18, 0.77, 0.111);
  root.add(moonDisc);

  // Layered pine trees on sticker
  for (const [px, py, sc] of [
    [-0.14, 0.61, 1.05],
    [0.02, 0.64, 1.22],
    [0.24, 0.59, 0.92],
  ]) {
    for (let tier = 0; tier < 3; tier++) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.085 * sc * (1 - tier * 0.2), 0.12 * sc, 4),
        tier === 0 ? forestDarkMat : forestMidMat
      );
      cone.rotation.y = Math.PI / 4;
      cone.scale.z = 0.08;
      cone.position.set(px, py + tier * 0.068 * sc, 0.114);
      root.add(cone);
    }
  }

  // Mossy foreground strip at bottom of sticker
  const mossGround = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.09, 0.009), forestDarkMat);
  mossGround.position.set(0.05, 0.41, 0.113);
  root.add(mossGround);

  // Molded insertion triangle arrow at bottom center
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(-0.075, 0);
  arrowShape.lineTo(0.075, 0);
  arrowShape.lineTo(0, -0.085);
  arrowShape.closePath();
  const arrowGeo = new THREE.ExtrudeGeometry(arrowShape, { depth: 0.012, bevelEnabled: false });
  arrowGeo.translate(0, 0.22, 0.102);
  const arrowMesh = new THREE.Mesh(arrowGeo, darkTrimMat);
  root.add(arrowMesh);

  // Bottom recessed edge-connector slot + fiberglass PCB + 12 gold contact pins!
  const pcbStrip = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.09, 0.026), pcbMat);
  pcbStrip.position.set(0, 0.055, 0);
  pcbStrip.name = 'cartridge-pcb';
  root.add(pcbStrip);

  for (let p = 0; p < 12; p++) {
    const px = -0.355 + p * (0.71 / 11);
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.072, 0.032), goldPinMat);
    pin.position.set(px, 0.045, 0);
    pin.name = `cartridge-gold-pin-${p}`;
    root.add(pin);
  }

  scene.add(root);
  return scene;
}

async function exportGlb(name, scene) {
  const exporter = new GLTFExporter();
  const arrayBuffer = await exporter.parseAsync(scene, { binary: true });
  const buf = Buffer.from(arrayBuffer);
  const outPath = path.join(OUT_DIR, `${name}.glb`);
  await writeFile(outPath, buf);
  const sha256 = createHash('sha256').update(buf).digest('hex');
  console.log(`✓ Wrote ${name}.glb (${(buf.byteLength / 1024).toFixed(1)} KB, sha256=${sha256.slice(0, 12)}…)`);
  return { file: `${name}.glb`, bytes: buf.byteLength, sha256 };
}

async function main() {
  const targets = [
    ['aeris-bottle', createAerisBottleScene()],
    ['stillform-chair', createStillformChairScene()],
    ['stillform-bench', createStillformBenchScene()],
    ['maison-vela-pendant', createMaisonVelaPendantScene()],
    ['maison-vela-orbit', createMaisonVelaOrbitScene()],
    ['maison-vela-arc', createMaisonVelaArcScene()],
    ['northline-relief', createNorthlineReliefScene()],
    ['quest-mart-mosswood', createQuestMartMosswoodScene()],
  ];

  const results = [];
  for (const [name, scene] of targets) {
    results.push(await exportGlb(name, scene));
  }

  // Update public/world/blender/manifest.json for exported .glb files
  const manifestPath = path.join(OUT_DIR, 'manifest.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  for (const item of results) {
    manifest.files[item.file] = { bytes: item.bytes, sha256: item.sha256 };
  }
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log('✓ Updated public/world/blender/manifest.json');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
