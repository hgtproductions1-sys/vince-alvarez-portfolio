// Render the actual point materials on transparency, so the lightweight WebP fallback
// has the same sculpt, lighting and composition as the interactive portrait.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import ts from 'typescript';
import sharp from 'sharp';

const file = path => fileURLToPath(new URL(path, import.meta.url));
const folder = file('../public/portrait/');
const three = file('../node_modules/three/build/');
const source = await readFile(file('../lib/shoulder-bust.ts'), 'utf8');
const model = ts.transpile(source, { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 });
const render = `
  import * as THREE from 'three';
  import {readBustGeometry, createBustMaterials} from '/model.js';
  window.renderPortrait = async size => {
    const gl = new THREE.WebGLRenderer({alpha:true, antialias:true, preserveDrawingBuffer:true});
    gl.setSize(size,size);
    gl.setClearColor(0,0);
    const scene = new THREE.Scene();
    const data = await (await fetch('/points')).arrayBuffer();
    const geometry = readBustGeometry(data);
    const {ground, dots, uniforms} = createBustMaterials();
    const bounds = geometry.boundingBox;
    const extent = Math.max(bounds.max.y - bounds.min.y, bounds.max.x - bounds.min.x);
    const camera = new THREE.OrthographicCamera(-extent/2,extent/2,bounds.min.y+extent,bounds.min.y,.1,30);
    camera.position.z = 12;
    uniforms.uPixelsPerUnit.value = size / extent;
    uniforms.uMotion.value = 0;
    const base = new THREE.Points(geometry,ground), stipple = new THREE.Points(geometry,dots);
    base.renderOrder = 4;
    stipple.renderOrder = 5;
    scene.add(base,stipple);
    gl.render(scene,camera);
    const output = gl.domElement.toDataURL('image/png').split(',')[1];
    geometry.dispose();
    ground.dispose();
    dots.dispose();
    gl.dispose();
    gl.forceContextLoss();
    return output;
  };
`;
const html = '<script type="importmap">' + JSON.stringify({imports:{three:'/three.module.js'}}) + '</script><script type="module" src="/render.js"></script>';
const files = new Map([
  ['/', ['text/html', html]], ['/model.js', ['text/javascript', model]],
  ['/render.js', ['text/javascript',render]],
  ['/three.module.js', ['text/javascript', await readFile(three + 'three.module.js')]],
  ['/three.core.js', ['text/javascript', await readFile(three + 'three.core.js')]],
  ['/points', ['application/octet-stream', await readFile(folder + 'vince-shoulder-bust.bin')]],
]);
const server = createServer((req,res) => {
  if (req.url === '/favicon.ico') { res.writeHead(204).end(); return; }
  const entry = files.get(req.url);
  if (!entry) { res.writeHead(404).end(); return; }
  res.writeHead(200,{'Content-Type':entry[0]}).end(entry[1]);
});
await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
let browser;
try {
  browser = await chromium.launch({channel: process.env.PORTRAIT_BROWSER_CHANNEL, args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {if (m.type() === 'error') errors.push(m.text());});
  await page.goto('http://127.0.0.1:' + server.address().port);
  await page.waitForFunction(() => typeof window.renderPortrait === 'function');
  for (const [size, name] of [[900, 'vince-shoulder-bust.webp'],[480, 'vince-shoulder-bust-mobile.webp']]) {
    const png = await page.evaluate(size => window.renderPortrait(size), size);
    if (errors.length) throw new Error(errors.join('\n'));
    await sharp(Buffer.from(png,'base64')).webp({ quality:91, alphaQuality:94, effort:6 }).toFile(folder + name);
  }
} finally {
  await browser?.close();
  server.close();
}

