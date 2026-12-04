'use client';

import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { scrollStore } from '@/lib/scrollStore';
import { heroLiquid, LIQUID_WORDMARK_COLORS } from '@/lib/hero-liquid';
import typeface from './hero-wordmark-typeface.json';
import { HERO_WORDMARK_KERNING, WORDMARK_VERTICAL_BOOST } from './heroWordmarkPaths';

type GlyphSpec = {
  ha: number;
  x_min: number;
  x_max: number;
  o: string;
};

const GLYPHS = typeface.glyphs as Record<string, GlyphSpec>;

const flatWordmarkVertex = [
  'attribute float aCharIndex;',
  'attribute vec2 aCharCenter;',
  'uniform float uHalfHeight;',
  'uniform float uTime;',
  'uniform float uEntrance;',
  'uniform float uMotion;',
  'uniform vec2 uPointerWorld;',
  'uniform float uGlowExpand;',
  'varying float vNormY;',
  'varying vec3 vWordmarkWorld;',
  'varying float vHoverProx;',
  'varying float vCharAppear;',
  'void main() {',
  '  float distFromMid = abs(aCharIndex - 5.5);',
  '  float start = distFromMid * 0.048;',
  '  float charAppear = smoothstep(start, start + 0.44, uEntrance);',
  '  float waveY = sin(uTime * 1.45 - aCharIndex * 0.52) * 0.020 * uMotion;',
  '  vec4 charWorld = modelMatrix * vec4(aCharCenter, 0.0, 1.0);',
  '  vec2 ptrDelta = (charWorld.xy - uPointerWorld) * vec2(0.75, 1.15);',
  '  float hoverProx = exp(-dot(ptrDelta, ptrDelta)) * uMotion;',
  '  vec2 localRel = position.xy - aCharCenter;',
  '  float charScale = mix(0.92, 1.0, charAppear) * (1.0 + hoverProx * 0.032 + uGlowExpand);',
  '  vec2 posXY = aCharCenter + localRel * charScale;',
  '  posXY.y += (1.0 - charAppear) * -0.11 + waveY + hoverProx * 0.026;',
  '  vec3 transformed = vec3(posXY, position.z);',
  '  vNormY = clamp(position.y / max(uHalfHeight, 0.001) * 0.5 + 0.5, 0.0, 1.0);',
  '  vec4 worldPos = modelMatrix * vec4(transformed, 1.0);',
  '  vWordmarkWorld = worldPos.xyz;',
  '  vHoverProx = hoverProx;',
  '  vCharAppear = charAppear;',
  '  gl_Position = projectionMatrix * viewMatrix * worldPos;',
  '}',
].join('\n');

const liquidShader = /* glsl */ `
  uniform vec4 uLiquid;
  uniform vec3 uLiquidShape;
  uniform float uLiquidDpr;
  uniform float uLiquidHeight;
  float liquidCoverage() {
    if (uLiquid.w < .005) return 0.;
    vec2 p = gl_FragCoord.xy / uLiquidDpr;
    vec2 delta = vec2(p.x, uLiquidHeight - p.y) - uLiquid.xy;
    float c = cos(uLiquidShape.x), s = sin(uLiquidShape.x);
    vec2 point = vec2(dot(delta,vec2(c,s)), dot(delta,vec2(-s,c)));
    point /= vec2(1. + uLiquidShape.y, 1. - .31 * uLiquidShape.y);
    float theta = atan(point.y, point.x);
    float wave = 1. + .066 * sin(3. * theta + uLiquidShape.z) + .032 * cos(5. * theta - .7 * uLiquidShape.z);
    float edge = uLiquid.z * wave - length(point);
    return smoothstep(-10., 13., edge) * uLiquid.w;
  }
`;

const flatWordmarkFragment = [
  'uniform float uHalfSpanX;',
  'uniform float uOpacity;',
  'uniform float uTime;',
  'uniform vec3 uStarSheen;',
  'uniform vec3 uLiquidBlueTop;',
  'uniform vec3 uLiquidBlueMiddle;',
  'uniform vec3 uLiquidBlueBottom;',
  'varying float vNormY;',
  'varying vec3 vWordmarkWorld;',
  'varying float vHoverProx;',
  'varying float vCharAppear;',
  liquidShader,
  'void main() {',
  '  vec3 lowTone = vec3(0.68, 0.85, 0.98);',
  '  vec3 midTone = vec3(0.93, 0.96, 0.99);',
  '  vec3 topTone = vec3(0.98, 0.99, 1.0);',
  '  vec3 baseCol = mix(lowTone, midTone, smoothstep(0.0, 0.50, vNormY));',
  '  baseCol = mix(baseCol, topTone, smoothstep(0.46, 1.0, vNormY));',
  '  float crest = smoothstep(0.66, 1.0, vNormY) * 0.06;',
  '  float normX = vWordmarkWorld.x / max(uHalfSpanX, 0.5);',
  '  float sweepPhase = mod(uTime * 0.42, 3.4) - 1.7;',
  '  float sweepDist = (normX * 0.85 + (vNormY - 0.5) * 0.30) - sweepPhase;',
  '  float sweepCore = exp(-sweepDist * sweepDist * 26.0);',
  '  float sweepHalo = exp(-sweepDist * sweepDist * 4.8) * 0.28;',
  '  float scanCoord = vNormY * 54.0 - uTime * 1.45;',
  '  float scanline = sin(scanCoord) * 0.008 * (1.0 - smoothstep(0.4, 0.9, fwidth(scanCoord)));',
  '  vec2 cometDelta = (vWordmarkWorld.xy - uStarSheen.xy) * vec2(0.36, 0.70);',
  '  float starFocus = exp(-dot(cometDelta, cometDelta));',
  '  vec3 col = mix(baseCol, vec3(0.99, 0.995, 1.0), clamp(max(starFocus * 0.80, vHoverProx * 0.62), 0.0, 1.0))',
  '    + vec3(crest + scanline)',
  '    + vec3(0.20, 0.44, 0.66) * (sweepCore + sweepHalo)',
  '    + vec3(0.22, 0.48, 0.72) * vHoverProx',
  '    + vec3(0.94, 0.92, 0.86) * (starFocus * 0.18);',
  '  vec3 blue = mix(uLiquidBlueBottom, uLiquidBlueMiddle, smoothstep(0.0, 0.52, vNormY));',
  '  blue = mix(blue, uLiquidBlueTop, smoothstep(0.48, 1.0, vNormY));',
  '  col = mix(col, blue, liquidCoverage());',
  '  gl_FragColor = vec4(min(col, vec3(0.985)), clamp(uOpacity * vCharAppear, 0.0, 1.0));',
  '  #include <colorspace_fragment>',
  '}',
].join('\n');

const glowWordmarkFragment = [
  'uniform float uHalfSpanX;',
  'uniform float uOpacity;',
  'uniform float uTime;',
  'uniform vec3 uStarSheen;',
  'varying float vNormY;',
  'varying vec3 vWordmarkWorld;',
  'varying float vHoverProx;',
  'varying float vCharAppear;',
  liquidShader,
  'void main() {',
  '  float normX = vWordmarkWorld.x / max(uHalfSpanX, 0.5);',
  '  float sweepPhase = mod(uTime * 0.42, 3.4) - 1.7;',
  '  float sweepDist = (normX * 0.85 + (vNormY - 0.5) * 0.30) - sweepPhase;',
  '  float sweepCore = exp(-sweepDist * sweepDist * 16.0);',
  '  vec2 cometDelta = (vWordmarkWorld.xy - uStarSheen.xy) * vec2(0.36, 0.70);',
  '  float starFocus = exp(-dot(cometDelta, cometDelta));',
  '  float visibility = clamp(uOpacity * vCharAppear, 0.0, 1.0);',
  '  float liquidFade = mix(1.0, 0.36, liquidCoverage());',
  '  float shadowAlpha = 0.42 * visibility * liquidFade;',
  '  float rimStrength = (0.14 + 0.18 * sweepCore + 0.30 * max(vHoverProx, starFocus * 0.88)) * visibility * liquidFade;',
  '  vec3 rimTint = mix(vec3(0.30, 0.74, 0.98), vec3(0.98, 0.94, 0.86), starFocus * 0.40);',
  '  vec3 premulSrgb = vec3(0.010, 0.024, 0.054) * shadowAlpha + rimTint * rimStrength;',
  '  gl_FragColor = sRGBTransferEOTF(vec4(premulSrgb, shadowAlpha));',
  '  #include <colorspace_fragment>',
  '}',
].join('\n');

function appendGlyphOutline(path: THREE.ShapePath, outline: string, offsetX: number, scale: number) {
  const yScale = scale * WORDMARK_VERTICAL_BOOST;
  const tokens = outline.trim().split(/\s+/);
  for (let i = 0; i < tokens.length; ) {
    const cmd = tokens[i++];
    if (cmd === 'm') {
      const x = (Number(tokens[i++]) + offsetX) * scale;
      const y = Number(tokens[i++]) * yScale;
      path.moveTo(x, y);
    } else if (cmd === 'l') {
      const x = (Number(tokens[i++]) + offsetX) * scale;
      const y = Number(tokens[i++]) * yScale;
      path.lineTo(x, y);
    } else if (cmd === 'q') {
      // Three.js FontLoader order: q endX endY ctrlX ctrlY
      const endX = (Number(tokens[i++]) + offsetX) * scale;
      const endY = Number(tokens[i++]) * yScale;
      const ctrlX = (Number(tokens[i++]) + offsetX) * scale;
      const ctrlY = Number(tokens[i++]) * yScale;
      path.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    }
  }
}

function buildFlatWordGeometry(word: string, startCharIndex: number) {
  const scale = 1 / typeface.resolution;
  const chars = Array.from(word);
  const chunks: { pos: Float32Array; vertCount: number; charIndex: number; cx: number; cy: number }[] = [];
  let cursorX = 0;
  let totalVerts = 0;

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const nextCh = chars[i + 1] ?? '';
    const glyph = GLYPHS[ch] ?? GLYPHS['?'];
    if (glyph.o) {
      const shapePath = new THREE.ShapePath();
      appendGlyphOutline(shapePath, glyph.o, cursorX, scale);
      const rawGeo = new THREE.ShapeGeometry(shapePath.toShapes(false), 28);
      const geo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo;
      if (geo !== rawGeo) rawGeo.dispose();
      geo.computeBoundingBox();
      const box = geo.boundingBox!;
      const cx = (box.min.x + box.max.x) * 0.5;
      const cy = (box.min.y + box.max.y) * 0.5;
      const posAttr = geo.getAttribute('position');
      const posCopy = new Float32Array(posAttr.array as Float32Array);
      chunks.push({ pos: posCopy, vertCount: posAttr.count, charIndex: startCharIndex + i, cx, cy });
      totalVerts += posAttr.count;
      geo.dispose();
    }
    cursorX += glyph.ha + (HERO_WORDMARK_KERNING[ch + nextCh] ?? 0);
  }

  const positions = new Float32Array(totalVerts * 3);
  const charIndices = new Float32Array(totalVerts);
  const charCenters = new Float32Array(totalVerts * 2);
  let vertOffset = 0;
  for (const chunk of chunks) {
    positions.set(chunk.pos, vertOffset * 3);
    for (let v = 0; v < chunk.vertCount; v++) {
      charIndices[vertOffset + v] = chunk.charIndex;
      charCenters[(vertOffset + v) * 2] = chunk.cx;
      charCenters[(vertOffset + v) * 2 + 1] = chunk.cy;
    }
    vertOffset += chunk.vertCount;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aCharIndex', new THREE.BufferAttribute(charIndices, 1));
  geometry.setAttribute('aCharCenter', new THREE.BufferAttribute(charCenters, 2));
  geometry.computeBoundingBox();
  const center = geometry.boundingBox!.getCenter(new THREE.Vector3());
  for (let i = 0; i < totalVerts; i++) {
    positions[i * 3] -= center.x;
    positions[i * 3 + 1] -= center.y;
    charCenters[i * 2] -= center.x;
    charCenters[i * 2 + 1] -= center.y;
  }
  geometry.attributes.position.needsUpdate = true;
  geometry.attributes.aCharCenter.needsUpdate = true;
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const extent = geometry.boundingBox!.getSize(new THREE.Vector3());
  return { geometry, extent };
}

export function HeroWordmark({ starWorld, software = false }: { starWorld: RefObject<THREE.Vector3>; software?: boolean }) {
  const { camera, size, gl, invalidate } = useThree();
  const meshes = useRef<[THREE.Mesh | null, THREE.Mesh | null]>([null, null]);
  const glowMeshes = useRef<[THREE.Mesh | null, THREE.Mesh | null]>([null, null]);
  const clock = useRef(0);
  const motion = useRef({ entrance: 0, parallaxX: 0, parallaxY: 0 });
  const starNdc = useRef(new THREE.Vector3());
  const wordmarkHost = useRef<HTMLElement | null>(null);
  const layout = useRef<{
    words: { left: number; pageTop: number; width: number; height: number }[];
    portrait: { left: number; pageTop: number; width: number; height: number };
  } | null>(null);
  const ready = useRef(false);

  const { words, wordMaterial, glowMaterial } = useMemo(() => {
    const builtWords = [
      buildFlatWordGeometry('VINCE', 0),
      buildFlatWordGeometry('ALVAREZ', 5),
    ];
    const maxExtentY = Math.max(...builtWords.map(w => w.extent.y));
    const liquidUniforms = {
      uLiquid: { value: new THREE.Vector4() },
      uLiquidShape: { value: new THREE.Vector3() },
      uLiquidDpr: { value: 1 },
      uLiquidHeight: { value: 1 },
    };

    const coreMat = new THREE.ShaderMaterial({
      vertexShader: flatWordmarkVertex,
      fragmentShader: flatWordmarkFragment,
      uniforms: {
        ...liquidUniforms,
        uLiquidBlueTop: { value: new THREE.Color(LIQUID_WORDMARK_COLORS.top) },
        uLiquidBlueMiddle: { value: new THREE.Color(LIQUID_WORDMARK_COLORS.middle) },
        uLiquidBlueBottom: { value: new THREE.Color(LIQUID_WORDMARK_COLORS.bottom) },
        uHalfHeight: { value: maxExtentY * 0.5 },
        uHalfSpanX: { value: 4.5 },
        uOpacity: { value: 0 },
        uTime: { value: 0 },
        uEntrance: { value: 0 },
        uMotion: { value: 1 },
        uStarSheen: { value: starWorld.current },
        uPointerWorld: { value: new THREE.Vector2() },
        uGlowExpand: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      toneMapped: false,
    });

    const haloMat = new THREE.ShaderMaterial({
      vertexShader: flatWordmarkVertex,
      fragmentShader: glowWordmarkFragment,
      uniforms: {
        ...liquidUniforms,
        uHalfHeight: { value: maxExtentY * 0.5 },
        uHalfSpanX: { value: 4.5 },
        uOpacity: { value: 0 },
        uTime: { value: 0 },
        uEntrance: { value: 0 },
        uMotion: { value: 1 },
        uStarSheen: { value: starWorld.current },
        uPointerWorld: { value: new THREE.Vector2() },
        uGlowExpand: { value: 0.042 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      toneMapped: false,
    });

    return {
      words: builtWords,
      wordMaterial: coreMat,
      glowMaterial: haloMat,
    };
  }, [starWorld]);

  useEffect(() => {
    wordmarkHost.current = document.querySelector<HTMLElement>('.hero-orbital [data-hero-wordmark]');
    const lines = document.querySelectorAll<HTMLElement>('.hero-orbital [data-hero-wordmark] [data-wordmark-line]');
    const portrait = document.querySelector<HTMLElement>('[data-immersive-portrait-anchor]');
    if (lines.length !== 2 || !portrait) return;
    let frame = 0;
    const toBox = (node: HTMLElement) => {
      const r = node.getBoundingClientRect();
      return { left: r.left, pageTop: r.top + window.scrollY, width: r.width, height: r.height };
    };
    const measure = () => {
      frame = 0;
      layout.current = {
        words: [toBox(lines[0]), toBox(lines[1])],
        portrait: toBox(portrait),
      };
      invalidate();
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(lines[0]);
    observer.observe(lines[1]);
    observer.observe(portrait);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(frame);
      ready.current = false;
      layout.current = null;
      delete document.documentElement.dataset.webglWordmark;
    };
  }, [invalidate]);

  useEffect(() => () => {
    for (const word of words) word.geometry.dispose();
    wordMaterial.dispose();
    glowMaterial.dispose();
  }, [words, wordMaterial, glowMaterial]);

  useFrame((_, rawDelta) => {
    const frame = layout.current;
    if (!frame || !(camera instanceof THREE.PerspectiveCamera)) return;

    const moving = !scrollStore.paused && !scrollStore.reduced;
    const delta = Math.min(rawDelta, software ? 0.14 : 0.05);
    if (moving) clock.current += delta;

    const portraitReady = document.documentElement.dataset.immersivePortrait === 'ready';
    const box = frame.portrait;
    const livePortraitTop = box.pageTop - window.scrollY;
    const portraitInView = livePortraitTop + box.height > 0 && livePortraitTop < size.height;
    const opacity = scrollStore.activeAct === 1 && portraitReady && portraitInView
      ? 1 - THREE.MathUtils.smoothstep(scrollStore.actProgress, 0.14, 0.7)
      : 0;

    if (portraitReady) {
      motion.current.entrance = moving
        ? Math.min(1, motion.current.entrance + delta * 1.45)
        : 1;
    }

    const mobile = size.width < 768;
    const z = -1.35;
    const glowZ = -1.38;
    const visibleHeight = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * (camera.position.z - z);
    const visibleWidth = visibleHeight * (size.width / Math.max(1, size.height));
    const unitsPerPixel = visibleHeight / size.height;

    const targetParallaxX = moving && !mobile ? scrollStore.pointer.x * -14 * unitsPerPixel : 0;
    const targetParallaxY = moving && !mobile
      ? scrollStore.pointer.y * -8 * unitsPerPixel + Math.sin(clock.current * 0.85) * 3.5 * unitsPerPixel
      : 0;
    motion.current.parallaxX = THREE.MathUtils.damp(motion.current.parallaxX, targetParallaxX, 5.2, delta);
    motion.current.parallaxY = THREE.MathUtils.damp(motion.current.parallaxY, targetParallaxY, 5.2, delta);

    const candidates = frame.words.map((wordBox, index) => {
      const extent = words[index].extent;
      const heightScale = wordBox.height * unitsPerPixel / extent.y;
      const maxWidthScale = Math.max(1, wordBox.width) * unitsPerPixel / extent.x;
      return Math.min(heightScale, maxWidthScale);
    });
    const sharedDesktopScale = Math.min(candidates[0] ?? 1, candidates[1] ?? 1);

    const minLeftPx = Math.min(frame.words[0].left, frame.words[1].left);
    const maxRightPx = Math.max(
      frame.words[0].left + frame.words[0].width,
      frame.words[1].left + frame.words[1].width,
    );
    const halfSpanWorld = Math.max(0.5, (maxRightPx - minLeftPx) * 0.5 * unitsPerPixel);
    const pointerX = camera.position.x + scrollStore.pointer.x * visibleWidth * 0.5;
    const pointerY = camera.position.y + scrollStore.pointer.y * visibleHeight * 0.5;
    if (wordmarkHost.current && moving) {
      starNdc.current.copy(starWorld.current).project(camera);
      const lx = THREE.MathUtils.clamp((starNdc.current.x * 0.5 + 0.5) * 100, 0, 100);
      const ly = THREE.MathUtils.clamp((-starNdc.current.y * 0.5 + 0.5) * 100, 0, 100);
      wordmarkHost.current.style.setProperty('--light-x', `${lx.toFixed(1)}%`);
      wordmarkHost.current.style.setProperty('--light-y', `${ly.toFixed(1)}%`);
    }

    for (const mat of [wordMaterial, glowMaterial]) {
      mat.uniforms.uHalfSpanX.value = halfSpanWorld;
      mat.uniforms.uOpacity.value = opacity;
      mat.uniforms.uTime.value = clock.current;
      mat.uniforms.uEntrance.value = motion.current.entrance;
      mat.uniforms.uMotion.value = moving ? 1 : 0;
      mat.uniforms.uStarSheen.value.copy(starWorld.current);
      mat.uniforms.uPointerWorld.value.set(pointerX, pointerY);
      mat.uniforms.uLiquid.value.set(heroLiquid.x, heroLiquid.y, heroLiquid.radius, moving ? heroLiquid.wordmarkStrength : 0);
      mat.uniforms.uLiquidShape.value.set(heroLiquid.angle, heroLiquid.stretch, heroLiquid.phase);
      mat.uniforms.uLiquidDpr.value = gl.getPixelRatio();
      mat.uniforms.uLiquidHeight.value = size.height;
    }

    const entranceOffset = (1 - motion.current.entrance) * 0.14;

    for (let index = 0; index < meshes.current.length; index++) {
      const mesh = meshes.current[index];
      const glowMesh = glowMeshes.current[index];
      const wordBox = frame.words[index];
      const liveWordTop = wordBox.pageTop - window.scrollY;
      const splitSlide = index === 0 ? -entranceOffset : entranceOffset;
      const posX = camera.position.x
        + (wordBox.left + wordBox.width / 2 - size.width / 2) * unitsPerPixel
        + motion.current.parallaxX
        + splitSlide;
      const posY = camera.position.y
        + (size.height / 2 - liveWordTop - wordBox.height / 2) * unitsPerPixel
        + motion.current.parallaxY;
      const scale = mobile ? candidates[index] : sharedDesktopScale;
      const isVisible = opacity > 0.002;

      if (mesh) {
        mesh.visible = isVisible;
        if (isVisible) {
          mesh.position.set(posX, posY, z);
          mesh.scale.set(scale, scale, 1);
          mesh.rotation.set(0, 0, 0);
        }
      }
      if (glowMesh) {
        glowMesh.visible = isVisible;
        if (isVisible) {
          glowMesh.position.set(posX, posY, glowZ);
          glowMesh.scale.set(scale, scale, 1);
          glowMesh.rotation.set(0, 0, 0);
        }
      }
    }

    if (!software && moving && opacity > 0.002 && scrollStore.visible) invalidate();
  });

  return <>
    {words.map(({ geometry }, index) => (
      <mesh
        key={`glow-${index}`}
        ref={node => { glowMeshes.current[index] = node; }}
        geometry={geometry}
        material={glowMaterial}
        visible={false}
        frustumCulled={false}
        renderOrder={0}
      />
    ))}
    {words.map(({ geometry }, index) => (
      <mesh
        key={index}
        ref={node => { meshes.current[index] = node; }}
        geometry={geometry}
        material={wordMaterial}
        visible={false}
        frustumCulled={false}
        renderOrder={1}
        onAfterRender={index === 0 ? () => {
          if (ready.current) return;
          ready.current = true;
          document.documentElement.dataset.webglWordmark = 'ready';
        } : undefined}
      />
    ))}
  </>;
}
