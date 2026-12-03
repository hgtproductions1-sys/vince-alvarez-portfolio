#!/usr/bin/env node
/**
 * Guard: no BACKTICK may appear inside a GLSL shader string.
 *
 * The shaders live in JS template literals, so a backtick inside one - even
 * in a comment - terminates the string and the file stops parsing. It is a
 * confusing failure: the reported line is nowhere near the backtick.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIRS = ['components', 'app', 'lib'];

const files = [];
const walk = dir => {
  for (const entry of readdirSync(join(ROOT, dir))) {
    const full = join(ROOT, dir, entry);
    if (statSync(full).isDirectory()) walk(join(dir, entry));
    else if (/\.(ts|tsx)$/.test(entry)) files.push(full);
  }
};
for (const dir of DIRS) { try { walk(dir); } catch { /* optional dir */ } }

let failed = 0;
for (const file of files) {
  const src = readFileSync(file, 'utf8');
  // Every `const X = / * glsl * / ` ... `;` block.
  const pattern = /const\s+\w+\s*=\s*(?:\/\*\s*glsl\s*\*\/\s*)?`([\s\S]*?)\n`;/g;
  let match;
  while ((match = pattern.exec(src)) !== null) {
    const body = match[1];
    if (!body.includes('`')) continue;
    const line = src.slice(0, match.index).split('\n').length;
    const offending = body.split('\n').findIndex(l => l.includes('`')) + 1;
    console.error(`${file.replace(ROOT, '')}:${line + offending}  a BACKTICK inside a shader string breaks the build`);
    failed++;
  }
}

if (failed) {
  console.error(`\nshader-check: ${failed} shader string(s) contain a backtick`);
  process.exit(1);
}
console.log(`shader-check: ${files.length} files scanned, no backticks in any shader string`);
