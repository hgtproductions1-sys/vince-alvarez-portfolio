#!/usr/bin/env node
/**
 * Build & verify all portfolio 3D assets from declarative Forma-Pipe (.forma) files
 * using forma-3d (wrong-nebula/forma — pure-Rust/WASM headless 3D modeling engine).
 *
 * Replaces legacy headless Blender (`bpy`) scripts with deterministic, strictly
 * watertight (`WT=ok NM=0`) `.glb` exports and studio `.webp` posters in `public/world/forma/`.
 */

import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadForma } from 'forma-3d';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const FORMA_SRC_DIR = path.join(ROOT, 'forma');
const OUT_DIR = path.join(ROOT, 'public', 'world', 'forma');

const args = new Set(process.argv.slice(2));
const verifyOnly = args.has('--verify');
const previewDirIdx = process.argv.indexOf('--preview-dir');
const previewDir = previewDirIdx >= 0 ? process.argv[previewDirIdx + 1] : null;

const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');

async function main() {
  const startMs = performance.now();
  const engine = await loadForma();
  const entries = (await fs.readdir(FORMA_SRC_DIR))
    .filter(f => f.endsWith('.forma'))
    .sort();

  if (entries.length === 0) {
    throw new Error(`No .forma files found in ${FORMA_SRC_DIR}`);
  }

  if (!verifyOnly) {
    await fs.mkdir(OUT_DIR, { recursive: true });
  }
  if (previewDir) {
    await fs.mkdir(previewDir, { recursive: true });
  }

  const modelStats = {};
  let totalGlbBytes = 0;

  for (const filename of entries) {
    const slug = filename.replace(/\.forma$/, '');
    const srcPath = path.join(FORMA_SRC_DIR, filename);
    const code = await fs.readFile(srcPath, 'utf8');

    const session = engine.createSession();
    try {
      const obs = session.eval(code, { strict: true });
      if (!obs.ok) {
        throw new Error(`Forma strict evaluation failed for ${filename}:\n${obs.text}`);
      }

      const partNames = Object.keys(obs.parts);
      let tris = 0;
      let verts = 0;
      for (const [partName, inv] of Object.entries(obs.parts)) {
        if (!inv.watertight || inv.non_manifold_edges !== 0 || inv.boundary_edges !== 0 || inv.nan_verts !== 0) {
          throw new Error(
            `${filename} part "${partName}" failed strict manifold invariants: ` +
              `WT=${inv.watertight} NM=${inv.non_manifold_edges} B=${inv.boundary_edges} NaN=${inv.nan_verts}`
          );
        }
        tris += inv.tris;
        verts += inv.verts;
      }

      const glbBytes = session.exportSceneBytes('glb');
      totalGlbBytes += glbBytes.byteLength;

      if (!verifyOnly) {
        await fs.writeFile(path.join(OUT_DIR, `${slug}.glb`), glbBytes);
      }

      if (previewDir) {
        const quadPng = session.exportViewPngBytes({ scene: true, view: 'quad', size: 768 });
        await fs.writeFile(path.join(previewDir, `${slug}-quad.png`), quadPng);
      }

      modelStats[slug] = {
        source: `forma/${filename}`,
        parts: partNames.length,
        verts,
        tris,
        watertight: true,
        evalMs: Number(obs.elapsed_ms.toFixed(2)),
        glbBytes: glbBytes.byteLength,
      };

      console.log(
        `✓ ${slug.padEnd(24)} parts=${String(partNames.length).padStart(2)} ` +
          `tris=${String(tris).padStart(6)} WT=ok NM=0 ` +
          `glb=${(glbBytes.byteLength / 1024).toFixed(1).padStart(6)} KB ` +
          `(${obs.elapsed_ms.toFixed(1)} ms)`
      );
    } finally {
      session.free();
    }
  }

  if (!verifyOnly) {
    const outFiles = (await fs.readdir(OUT_DIR))
      .filter(f => /\.(glb|webp)$/.test(f))
      .sort();
    const filesManifest = {};
    for (const f of outFiles) {
      const buf = await fs.readFile(path.join(OUT_DIR, f));
      filesManifest[f] = {
        bytes: buf.byteLength,
        sha256: sha256(buf),
      };
    }

    const pkgJson = JSON.parse(
      await fs.readFile(path.join(ROOT, 'node_modules', 'forma-3d', 'package.json'), 'utf8')
    );

    const manifest = {
      engine: 'forma-3d',
      version: pkgJson.version,
      repository: 'https://github.com/wrong-nebula/forma',
      strictWatertight: true,
      models: modelStats,
      files: filesManifest,
    };

    await fs.writeFile(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  }

  const elapsed = (performance.now() - startMs).toFixed(1);
  console.log(
    `\nForma 3D build complete: ${entries.length} watertight models (${(totalGlbBytes / 1024).toFixed(1)} KB total GLB) in ${elapsed} ms.`
  );
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
