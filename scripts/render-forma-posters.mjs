#!/usr/bin/env node
/**
 * Render transparent 900x900 .webp and 560x560 -mobile.webp PBR studio posters
 * for all 16 Forma (.forma -> .glb) 3D models in public/world/forma/.
 */

import http from 'node:http';
import { readFile, writeFile, stat, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const FORMA_OUT_DIR = path.join(PUBLIC_DIR, 'world', 'forma');
const TMP_PNG_DIR = '/tmp/forma-poster-pngs';

const require = createRequire(path.join(ROOT, 'package.json'));
const { chromium } = require('playwright');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.webp': 'image/webp',
  '.png': 'image/png',
};

const HARNESS_HTML = `<!doctype html>
<html>
<head><meta charset="utf-8"><style>html,body{margin:0;background:transparent;overflow:hidden}</style></head>
<body>
<canvas id="c" width="900" height="900"></canvas>
<script type="module">
import * as T from '/assets/portfolio-worlds/three.module.js';
import { GLTFLoader } from '/assets/portfolio-worlds/GLTFLoader.js';
import { createStudio } from '/assets/portfolio-worlds/studio.js';
import { createSculpture } from '/assets/portfolio-worlds/sculptures.js';

const detailFraming = {
  aeris: { x: 0.92, y: 1.6, z: 5.05, level: 1.28 },
  stillform: { x: 2.28, y: 1.86, z: 4.85, level: 0.94 },
  'maison-vela': { x: 0.82, y: 1.54, z: 4.25, level: 0.94 },
  northline: { x: 1.75, y: 2.95, z: 5.75, level: 0.42 },
  'aurel-house': { x: 1.95, y: 2.38, z: 5.85, level: 0.62 },
  'quest-mart': { x: 0.98, y: 1.56, z: 4.35, level: 0.88 },
  'cherry-byte': { x: 0.88, y: 1.52, z: 4.25, level: 0.95 },
};

const canvas = document.getElementById('c');
const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(900, 900, false);
renderer.setPixelRatio(1);
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.AgXToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.transmissionResolutionScale = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;

const loader = new GLTFLoader();
const routeCache = new Map();
const glbCache = new Map();

window.renderConceptPoster = async ({ route, glbMap = {}, state = {}, yaw = 0.26, bg = null }) => {
  let entry = routeCache.get(route);
  if (!entry) {
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(35, 1, 0.1, 50);
    const studio = createStudio(T, renderer, scene, route, false);
    const sculpture = createSculpture(T, route, false);
    scene.add(sculpture.group);
    entry = { scene, camera, studio, sculpture, attached: new Set() };
    routeCache.set(route, entry);
  }
  const { scene, camera, studio, sculpture, attached } = entry;
  scene.background = bg ? new T.Color(bg) : null;
  if (!bg) renderer.setClearColor(0x000000, 0);

  for (const [slot, glbName] of Object.entries(glbMap)) {
    if (attached.has(slot)) continue;
    let gltf = glbCache.get(glbName);
    if (!gltf) {
      gltf = await loader.loadAsync('/world/forma/' + glbName + '.glb');
      glbCache.set(glbName, gltf);
    }
    sculpture.attachModel(slot, gltf.scene.clone(true));
    attached.add(slot);
  }

  sculpture.update(state);
  sculpture.tick?.(1.2);
  sculpture.group.rotation.y = yaw;
  studio.stage(true);
  renderer.shadowMap.needsUpdate = true;

  const framing = detailFraming[route];
  const isBench = route === 'stillform' && state.key === 'bench';
  const z = isBench ? 5.15 : framing.z;
  const level = isBench ? 0.44 : framing.level;
  camera.position.set(framing.x, framing.y, z);
  camera.lookAt(0, level, 0);

  renderer.render(scene, camera);
  return canvas.toDataURL('image/png');
};

window.renderOrbitalPoster = async ({ glbName, yaw = 0.45, pitch = 0.22 }) => {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(34, 1, 0.1, 50);
  const studio = createStudio(T, renderer, scene, 'cipher-grid', false);
  studio.stage(false);

  const key = new T.DirectionalLight('#e0f2fe', 3.4);
  key.position.set(3.5, 4.2, 4.0);
  const rim = new T.DirectionalLight('#38bdf8', 2.4);
  rim.position.set(-4.0, 2.0, -3.2);
  const fill = new T.DirectionalLight('#f59e0b', 0.9);
  fill.position.set(-2.5, -1.8, 3.0);
  scene.add(key, rim, fill);

  const gltf = await loader.loadAsync('/world/forma/' + glbName + '.glb');
  const root = new T.Group();
  const model = gltf.scene.clone(true);
  const box = new T.Box3().setFromObject(model);
  const center = box.getCenter(new T.Vector3());
  const size = box.getSize(new T.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  model.position.sub(center);
  root.add(model);
  root.scale.setScalar(2.35 / maxDim);
  root.rotation.set(pitch, yaw, 0.06);
  scene.add(root);

  scene.background = null;
  renderer.setClearColor(0x000000, 0);
  camera.position.set(0, 0.4, 4.6);
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
  const url = canvas.toDataURL('image/png');
  studio.dispose();
  return url;
};

window.__READY__ = true;
</script>
</body>
</html>`;

async function main() {
  await mkdir(TMP_PNG_DIR, { recursive: true });
  await mkdir(FORMA_OUT_DIR, { recursive: true });

  const server = http.createServer(async (req, res) => {
    const urlPath = req.url.split('?')[0];
    if (urlPath === '/__harness.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(HARNESS_HTML);
      return;
    }
    const filePath = path.join(PUBLIC_DIR, urlPath);
    try {
      const s = await stat(filePath);
      if (!s.isFile()) throw new Error('Not file');
      const ext = path.extname(filePath);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      res.end(await readFile(filePath));
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
  });

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'],
  });

  const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
  page.on('pageerror', err => console.error('PAGE ERROR:', err));
  await page.goto(`http://127.0.0.1:${port}/__harness.html`);
  await page.waitForFunction(() => window.__READY__ === true, null, { timeout: 15000 });

  const conceptJobs = [
    { name: 'aeris-bottle', route: 'aeris', glbMap: { bottle: 'aeris-bottle' }, state: { key: 'light' }, yaw: 0.22 },
    { name: 'aurel-house-maquette', route: 'aurel-house', glbMap: { estate: 'aurel-house-maquette' }, state: { key: 'garden' }, yaw: 0.24 },
    { name: 'cherry-byte-charm', route: 'cherry-byte', glbMap: { charm: 'cherry-byte-charm' }, state: { key: 'charm' }, yaw: 0.20 },
    { name: 'cherry-byte-camera', route: 'cherry-byte', glbMap: { camera: 'cherry-byte-camera' }, state: { key: 'camera' }, yaw: 0.24 },
    { name: 'maison-vela-arc', route: 'maison-vela', glbMap: { arc: 'maison-vela-arc' }, state: { key: 'arc' }, yaw: 0.24 },
    { name: 'maison-vela-orbit', route: 'maison-vela', glbMap: { orbit: 'maison-vela-orbit' }, state: { key: 'orbit' }, yaw: 0.26 },
    { name: 'maison-vela-pendant', route: 'maison-vela', glbMap: { line: 'maison-vela-pendant' }, state: { key: 'line' }, yaw: 0.16 },
    { name: 'northline-relief', route: 'northline', glbMap: { terrain: 'northline-relief' }, state: { key: 'fjord' }, yaw: 0.22 },
    { name: 'quest-mart-console', route: 'quest-mart', glbMap: { 'pocket-player': 'quest-mart-console' }, state: { key: 'pocket-player' }, yaw: 0.22 },
    { name: 'quest-mart-mosswood', route: 'quest-mart', glbMap: { mosswood: 'quest-mart-mosswood' }, state: { key: 'mosswood' }, yaw: 0.24 },
    { name: 'stillform-bench', route: 'stillform', glbMap: { bench: 'stillform-bench' }, state: { key: 'bench', variant: 'oak' }, yaw: 0.26 },
    { name: 'stillform-chair', route: 'stillform', glbMap: { chair: 'stillform-chair' }, state: { key: 'chair', variant: 'oak' }, yaw: 0.34 },
  ];

  const orbitalJobs = [
    { name: 'orbit-transport', glbName: 'orbit-transport', yaw: -0.58, pitch: 0.20 },
    { name: 'orbit-station', glbName: 'orbit-station', yaw: 0.42, pitch: 0.24 },
    { name: 'orbit-asteroids', glbName: 'orbit-asteroids', yaw: 0.32, pitch: 0.22 },
    { name: 'orbital-relay-drone', glbName: 'orbital-relay-drone', yaw: 0.38, pitch: 0.16 },
  ];

  for (const job of conceptJobs) {
    const dataUrl = await page.evaluate(j => window.renderConceptPoster(j), job);
    await writeFile(path.join(TMP_PNG_DIR, `${job.name}.png`), Buffer.from(dataUrl.split(',')[1], 'base64'));
    console.log(`✓ Rendered concept poster: ${job.name}`);
  }

  for (const job of orbitalJobs) {
    const dataUrl = await page.evaluate(j => window.renderOrbitalPoster(j), job);
    await writeFile(path.join(TMP_PNG_DIR, `${job.name}.png`), Buffer.from(dataUrl.split(',')[1], 'base64'));
    console.log(`✓ Rendered orbital poster: ${job.name}`);
  }

  await browser.close();
  server.closeAllConnections?.();
  server.close();

  const allNames = [...conceptJobs.map(j => j.name), ...orbitalJobs.map(j => j.name)];
  execFileSync('python3', [
    '-c',
    `
from pathlib import Path
from PIL import Image

tmp = Path(${JSON.stringify(TMP_PNG_DIR)})
out_dir = Path(${JSON.stringify(FORMA_OUT_DIR)})
names = ${JSON.stringify(allNames)}

for name in names:
    im = Image.open(tmp / f"{name}.png").convert("RGBA")
    for suffix, sz in [(".webp", 900), ("-mobile.webp", 560)]:
        out = out_dir / f"{name}{suffix}"
        resized = im.resize((sz, sz), Image.Resampling.LANCZOS) if sz != 900 else im
        resized.save(out, "WEBP", quality=88, method=6)
print(f"Saved {len(names) * 2} WebP studio posters to {out_dir}")
`,
  ], { stdio: 'inherit' });
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
