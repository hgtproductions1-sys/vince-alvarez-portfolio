import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';

const CAP = 1000;
const T = 166;
const HALF = T / 2;

const fmt = (n) => Math.round(n * 100) / 100;

class OutlineBuilder {
  constructor() {
    this.tokens = [];
    this.x = 0;
    this.y = 0;
  }

  moveTo(x, y) {
    this.x = fmt(x);
    this.y = fmt(y);
    this.tokens.push(`m ${this.x} ${this.y}`);
  }

  lineTo(x, y) {
    const nx = fmt(x);
    const ny = fmt(y);
    if (Math.hypot(nx - this.x, ny - this.y) < 0.05) return;
    this.x = nx;
    this.y = ny;
    this.tokens.push(`l ${nx} ${ny}`);
  }

  arcTo(cx, cy, r, startRad, endRad, segments = 6) {
    const step = (endRad - startRad) / segments;
    for (let i = 0; i < segments; i++) {
      const a0 = startRad + step * i;
      const a1 = startRad + step * (i + 1);
      const d = a1 - a0;
      const mid = (a0 + a1) * 0.5;
      const rCtrl = r / Math.cos(d * 0.5);
      const ctrlX = fmt(cx + rCtrl * Math.cos(mid));
      const ctrlY = fmt(cy + rCtrl * Math.sin(mid));
      const endX = fmt(cx + r * Math.cos(a1));
      const endY = fmt(cy + r * Math.sin(a1));
      // Three.js FontLoader format: q endX endY ctrlX ctrlY
      this.tokens.push(`q ${endX} ${endY} ${ctrlX} ${ctrlY}`);
      this.x = endX;
      this.y = endY;
    }
  }

  toString() {
    return this.tokens.join(' ');
  }
}

function buildI() {
  const b = new OutlineBuilder();
  const w = T;
  b.moveTo(0, CAP);
  b.lineTo(w, CAP);
  b.lineTo(w, 0);
  b.lineTo(0, 0);
  return { w, ha: 300, o: b.toString() };
}

function buildL() {
  const b = new OutlineBuilder();
  const w = 780;
  const cx = 300;
  const cy = 300;
  const rOut = 300;
  const rIn = rOut - T;
  b.moveTo(0, CAP);
  b.lineTo(T, CAP);
  b.lineTo(T, cy);
  b.arcTo(cx, cy, rIn, Math.PI, 1.5 * Math.PI, 6);
  b.lineTo(w, T);
  b.lineTo(w, 0);
  b.lineTo(cx, 0);
  b.arcTo(cx, cy, rOut, 1.5 * Math.PI, Math.PI, 6);
  b.lineTo(0, CAP);
  return { w, ha: 915, o: b.toString() };
}

function buildC() {
  const b = new OutlineBuilder();
  const w = 830;
  const cx = 380;
  const topCy = 620;
  const botCy = 380;
  const rOut = 380;
  const rIn = rOut - T;
  b.moveTo(cx, CAP);
  b.lineTo(w, CAP);
  b.lineTo(w, CAP - T);
  b.lineTo(cx, CAP - T);
  b.arcTo(cx, topCy, rIn, 0.5 * Math.PI, Math.PI, 6);
  b.lineTo(T, botCy);
  b.arcTo(cx, botCy, rIn, Math.PI, 1.5 * Math.PI, 6);
  b.lineTo(w, T);
  b.lineTo(w, 0);
  b.lineTo(cx, 0);
  b.arcTo(cx, botCy, rOut, 1.5 * Math.PI, Math.PI, 6);
  b.lineTo(0, topCy);
  b.arcTo(cx, topCy, rOut, Math.PI, 0.5 * Math.PI, 6);
  return { w, ha: 965, o: b.toString() };
}

function buildE() {
  const b = new OutlineBuilder();
  const w = 835;
  const cx = 287.5;
  const topCy = 712.5;
  const botCy = 287.5;
  const rOut = 287.5;
  const rIn = 132.5; // Top bar [845..1000], mid bar [420..580], bot bar [0..155]
  const pinchDx = -Math.sqrt(rOut * rOut - (500 - botCy) * (500 - botCy));
  const pinchX = cx + pinchDx;
  const thetaLowerPinch = Math.atan2(500 - botCy, pinchX - cx); // in (pi/2, pi)
  const thetaUpperPinch = 2 * Math.PI + Math.atan2(500 - topCy, pinchX - cx); // in (pi, 1.5*pi)

  b.moveTo(cx, CAP);
  b.lineTo(w, CAP);
  b.lineTo(w, 845);
  b.lineTo(cx, 845);
  b.arcTo(cx, topCy, rIn, 0.5 * Math.PI, 1.5 * Math.PI, 8);
  b.lineTo(780, 580);
  b.lineTo(780, 420);
  b.lineTo(cx, 420);
  b.arcTo(cx, botCy, rIn, 0.5 * Math.PI, 1.5 * Math.PI, 8);
  b.lineTo(w, 155);
  b.lineTo(w, 0);
  b.lineTo(cx, 0);
  b.arcTo(cx, botCy, rOut, 1.5 * Math.PI, thetaLowerPinch, 8);
  b.arcTo(cx, topCy, rOut, thetaUpperPinch, 0.5 * Math.PI, 8);
  return { w, ha: 970, o: b.toString() };
}

function buildV() {
  const b = new OutlineBuilder();
  const w = 940;
  const cx = w * 0.5;
  const cy = 210;
  const rOut = 210;
  const rIn = rOut - T;
  const dx = 0 - cx;
  const dy = CAP - cy;
  const dist = Math.hypot(dx, dy);
  const beta = Math.atan2(dy, dx);
  const thetaL = beta + Math.acos(rOut / dist);
  const thetaR = 3 * Math.PI - thetaL;

  const pInLx = cx + rIn * Math.cos(thetaL);
  const pInLy = cy + rIn * Math.sin(thetaL);
  const dirLx = Math.sin(thetaL);
  const dirLy = -Math.cos(thetaL); // positive Y
  const xInL = pInLx + ((CAP - pInLy) * dirLx) / dirLy;
  const xInR = w - xInL;

  b.moveTo(0, CAP);
  b.lineTo(xInL, CAP);
  b.lineTo(pInLx, pInLy);
  b.arcTo(cx, cy, rIn, thetaL, thetaR, 8);
  b.lineTo(xInR, CAP);
  b.lineTo(w, CAP);
  b.lineTo(cx + rOut * Math.cos(thetaR), cy + rOut * Math.sin(thetaR));
  b.arcTo(cx, cy, rOut, thetaR, thetaL, 8);
  b.lineTo(0, CAP);
  return { w, ha: 1070, o: b.toString() };
}

function buildA() {
  const b = new OutlineBuilder();
  const w = 940;
  const cx = w * 0.5;
  const cy = CAP - 210;
  const rOut = 210;
  const rIn = rOut - T;
  const dx = 0 - cx;
  const dy = 0 - cy;
  const dist = Math.hypot(dx, dy);
  const beta = Math.atan2(dy, dx); // negative angle in (-pi, -pi/2)
  const thetaL = beta - Math.acos(rOut / dist); // Wait: mirror of V thetaL -> -thetaL shifted
  // Compute directly by mirroring V vertices vertically and traversing clockwise!
  const vCy = 210;
  const vDx = -cx;
  const vDy = CAP - vCy;
  const vThetaL = Math.atan2(vDy, vDx) + Math.acos(rOut / Math.hypot(vDx, vDy));
  const vThetaR = 3 * Math.PI - vThetaL;

  const pInLx = cx + rIn * Math.cos(vThetaL);
  const pInLy = vCy + rIn * Math.sin(vThetaL);
  const xInL = pInLx + ((CAP - pInLy) * Math.sin(vThetaL)) / -Math.cos(vThetaL);
  const xInR = w - xInL;

  // Vertical mirror maps angle `a` around V's center to `-a` (mod 2*pi) around A's center.
  const aL = 2 * Math.PI - vThetaL; // in (0, pi)
  const aR = 2 * Math.PI - vThetaR; // in (0, pi), aR < aL!
  // Check: cos(aL) < 0 (left), sin(aL) > 0; cos(aR) > 0 (right), sin(aR) > 0.
  void thetaL;

  b.moveTo(0, 0);
  b.lineTo(cx + rOut * Math.cos(aL), cy + rOut * Math.sin(aL));
  b.arcTo(cx, cy, rOut, aL, aR, 8);
  b.lineTo(w, 0);
  b.lineTo(xInR, 0);
  b.lineTo(cx + rIn * Math.cos(aR), cy + rIn * Math.sin(aR));
  b.arcTo(cx, cy, rIn, aR, aL, 8);
  b.lineTo(xInL, 0);
  b.lineTo(0, 0);
  return { w, ha: 1070, o: b.toString() };
}

function buildN() {
  const b = new OutlineBuilder();
  const w = 920;
  const c1x = 200;
  const c1y = 800;
  const c2x = w - 200;
  const c2y = 200;
  const rOut = 200;
  const rIn = rOut - T;
  const rMid = rOut - HALF;
  const dx = c2x - c1x;
  const dy = c2y - c1y;
  const dist = Math.hypot(dx, dy);
  const thetaTan = Math.atan2(dy, dx) + Math.acos((2 * rMid) / dist);
  const thetaTan2 = thetaTan + Math.PI;

  b.moveTo(0, 0);
  b.lineTo(0, c1y);
  b.arcTo(c1x, c1y, rOut, Math.PI, thetaTan, 6);
  b.lineTo(c2x + rIn * Math.cos(thetaTan2), c2y + rIn * Math.sin(thetaTan2));
  b.arcTo(c2x, c2y, rIn, thetaTan2, 2 * Math.PI, 6);
  b.lineTo(w - T, CAP);
  b.lineTo(w, CAP);
  b.lineTo(w, c2y);
  b.arcTo(c2x, c2y, rOut, 2 * Math.PI, thetaTan2, 6);
  b.lineTo(c1x + rIn * Math.cos(thetaTan), c1y + rIn * Math.sin(thetaTan));
  b.arcTo(c1x, c1y, rIn, thetaTan, Math.PI, 6);
  b.lineTo(T, 0);
  b.lineTo(0, 0);
  return { w, ha: 1055, o: b.toString() };
}

function buildZ() {
  const b = new OutlineBuilder();
  const w = 860;
  const c1x = w - 185;
  const c1y = 815;
  const c2x = 185;
  const c2y = 185;
  const rOut = 185;
  const rIn = rOut - T;
  const rMid = rOut - HALF;
  const dx = c2x - c1x;
  const dy = c2y - c1y;
  const dist = Math.hypot(dx, dy);
  const thetaTan = Math.atan2(dy, dx) + Math.acos((2 * rMid) / dist);
  const thetaTan2 = thetaTan + Math.PI;

  b.moveTo(20, CAP);
  b.lineTo(c1x, CAP);
  b.arcTo(c1x, c1y, rOut, 0.5 * Math.PI, thetaTan, 6);
  b.lineTo(c2x + rIn * Math.cos(thetaTan2), c2y + rIn * Math.sin(thetaTan2));
  b.arcTo(c2x, c2y, rIn, thetaTan2, 1.5 * Math.PI, 6);
  b.lineTo(w, T);
  b.lineTo(w, 0);
  b.lineTo(c2x, 0);
  b.arcTo(c2x, c2y, rOut, 1.5 * Math.PI, thetaTan2, 6);
  b.lineTo(c1x + rIn * Math.cos(thetaTan), c1y + rIn * Math.sin(thetaTan));
  b.arcTo(c1x, c1y, rIn, thetaTan, 0.5 * Math.PI, 6);
  b.lineTo(20, CAP - T);
  b.lineTo(20, CAP);
  return { w, ha: 995, o: b.toString() };
}

function buildR() {
  const b = new OutlineBuilder();
  const cTlX = 200;
  const cTlY = 800;
  const rTlOut = 200;
  const rTlIn = rTlOut - T;

  const bowlCx = 585;
  const bowlCy = 705;
  const bowlROut = 295; // rightmost x = 880, top y = 1000, bot y = 410
  const bowlRIn = bowlROut - T; // 129 -> inner ceiling = 834, inner floor = 576

  const waistCx = 420;
  const waistCy = 395;
  const waistROut = 181; // top = 576, leftmost = 239 (73u open gap after stem x=166)
  const waistRIn = 15; // top = 410
  const thetaLeg = 1.25 * Math.PI; // -45 deg down-right leg centerline

  const pInLegX = waistCx + waistRIn * Math.cos(thetaLeg);
  const pInLegY = waistCy + waistRIn * Math.sin(thetaLeg);
  const footRightX = pInLegX + pInLegY; // slope -1 intersects y=0 at x + y

  const pOutLegX = waistCx + waistROut * Math.cos(thetaLeg);
  const pOutLegY = waistCy + waistROut * Math.sin(thetaLeg);
  const footLeftX = pOutLegX + pOutLegY;

  b.moveTo(0, 0);
  b.lineTo(0, cTlY);
  b.arcTo(cTlX, cTlY, rTlOut, Math.PI, 0.5 * Math.PI, 6);
  b.lineTo(bowlCx, CAP);
  b.arcTo(bowlCx, bowlCy, bowlROut, 0.5 * Math.PI, -0.5 * Math.PI, 10);
  b.lineTo(waistCx, waistCy + waistRIn);
  b.arcTo(waistCx, waistCy, waistRIn, 0.5 * Math.PI, thetaLeg, 6);
  b.lineTo(footRightX, 0);
  b.lineTo(footLeftX, 0);
  b.lineTo(pOutLegX, pOutLegY);
  b.arcTo(waistCx, waistCy, waistROut, thetaLeg, 0.5 * Math.PI, 6);
  b.lineTo(bowlCx, bowlCy - bowlRIn);
  b.arcTo(bowlCx, bowlCy, bowlRIn, -0.5 * Math.PI, 0.5 * Math.PI, 10);
  b.lineTo(cTlX, CAP - T);
  b.arcTo(cTlX, cTlY, rTlIn, 0.5 * Math.PI, Math.PI, 6);
  b.lineTo(T, 0);
  b.lineTo(0, 0);
  return { w: Math.max(bowlCx + bowlROut, Math.ceil(footRightX)), ha: 1015, o: b.toString() };
}

function appendOutlineToShapePath(shapePath, outline) {
  const tokens = outline.trim().split(/\s+/);
  for (let i = 0; i < tokens.length; ) {
    const cmd = tokens[i++];
    if (cmd === 'm') {
      shapePath.moveTo(Number(tokens[i++]), Number(tokens[i++]));
    } else if (cmd === 'l') {
      shapePath.lineTo(Number(tokens[i++]), Number(tokens[i++]));
    } else if (cmd === 'q') {
      const endX = Number(tokens[i++]);
      const endY = Number(tokens[i++]);
      const ctrlX = Number(tokens[i++]);
      const ctrlY = Number(tokens[i++]);
      shapePath.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    }
  }
}

function signedArea(pts) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a.x * b.y - b.x * a.y;
  }
  return area * 0.5;
}

const builders = {
  V: buildV,
  I: buildI,
  N: buildN,
  C: buildC,
  E: buildE,
  A: buildA,
  L: buildL,
  R: buildR,
  Z: buildZ,
};

const glyphs = {
  ' ': { ha: 580, x_min: 0, x_max: 0, o: '' },
};

const diagnostics = [];

for (const [ch, fn] of Object.entries(builders)) {
  const { w, ha, o } = fn();
  const sp = new THREE.ShapePath();
  appendOutlineToShapePath(sp, o);
  const shapes = sp.toShapes(false);
  if (shapes.length !== 1) {
    throw new Error(`Glyph ${ch} produced ${shapes.length} shapes (expected 1)`);
  }
  if (shapes[0].holes.length !== 0) {
    throw new Error(`Glyph ${ch} produced ${shapes[0].holes.length} holes (expected 0)`);
  }
  const pts = shapes[0].getPoints(28);
  const area = signedArea(pts);
  if (area >= 0) {
    throw new Error(`Glyph ${ch} signedArea=${area} (expected < 0 CW)`);
  }
  const geo = new THREE.ShapeGeometry(shapes, 28);
  geo.computeBoundingBox();
  const box = geo.boundingBox;
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count * 3; i++) {
    if (!Number.isFinite(pos.array[i])) {
      throw new Error(`Glyph ${ch} has non-finite vertex`);
    }
  }
  if (Math.abs(box.min.y - 0) > 1 || Math.abs(box.max.y - CAP) > 1) {
    throw new Error(`Glyph ${ch} Y bounds [${box.min.y}, ${box.max.y}] out of [0, ${CAP}]`);
  }
  geo.dispose();

  glyphs[ch] = {
    ha,
    x_min: fmt(box.min.x),
    x_max: fmt(box.max.x),
    o,
  };
  diagnostics.push({
    ch,
    width: fmt(box.max.x - box.min.x),
    yMin: fmt(box.min.y),
    yMax: fmt(box.max.y),
    ha,
    area: Math.round(area),
  });
}

const output = {
  familyName: 'Vince Tubular Space Sans',
  resolution: CAP,
  ascender: CAP,
  descender: 0,
  glyphs,
};

const targetPath = path.resolve(
  'd:/Desktop/CHATGPT/CHATGPT/vince-portfolio-shortened/components/immersive/hero-wordmark-typeface.json',
);
fs.writeFileSync(targetPath, JSON.stringify(output, null, 2));
console.log(JSON.stringify({ written: targetPath, glyphs: diagnostics }, null, 2));
