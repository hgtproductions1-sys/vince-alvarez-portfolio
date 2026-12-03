'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import * as THREE from 'three';
import type { PortraitInput } from './PortraitStage';
import { PortraitStar, type PortraitStarHandle } from './PortraitStar';
import { advancePortraitStar, createPortraitStar } from '@/lib/portrait-star-motion';
import { PORTRAIT_BURST_SLOTS } from '@/lib/portrait-burst-motion';

type Props = {
  input: RefObject<PortraitInput>;
  wake: RefObject<(() => void) | null>;
  active: boolean;
  onReady: () => void;
  onFailure: () => void;
  onProgress: (value: number | null) => void;
};
type PointData = { positions: Float32Array; normals: Float32Array; seeds: Float32Array; tones: Float32Array; kinds: Float32Array; photoLight: boolean };
const REVEAL_SECONDS = 2.2;

const vertexShader = /* glsl */ `
  attribute vec3 aNormal;
  attribute float aSeed;
  attribute float aTone;
  attribute float aKind;
  uniform vec2 uLook;
  uniform vec2 uLight;
  uniform float uPhotoLight;
  uniform float uReveal;
  uniform float uScroll;
  uniform float uDpr;
  uniform float uTime;
  uniform vec4 uBursts[4];
  varying vec3 vColor;
  varying float vAlpha;
  mat3 turnY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
  mat3 turnX(float a) { float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
  void main() {
    // Only the neck blends. The entire jaw/face/hair uses one rigid rotation,
    // avoiding the rubber-face deformation caused by a mask through the cheeks.
    float head = smoothstep(-1.65, -.9, position.y);
    // GLSL matrices are column-major: positive yaw sends the +Z nose toward
    // screen-right; negative pitch sends it upward. uLook is right/up-positive.
    mat3 rotation = turnY(uLook.x * (.025 + head * .245)) * turnX(-uLook.y * head * .135);
    vec3 pivot = vec3(0., -1.3, 0.);
    vec3 p = rotation * (position - pivot) + pivot;
    vec3 n = normalize(rotation * aNormal);
    float arrival = smoothstep(0., 1., clamp((uReveal - aSeed * .22) / .78, 0., 1.));
    // The stage's SVG loader uses this same radius and orthographic projection.
    float angle = aSeed * 6.28318530718;
    vec3 start = vec3(cos(angle) * 1.32, sin(angle) * 1.32, 0.);
    p = mix(start, p, arrival);
    p.y += uScroll * .22;
    float excitation = 0.;
    // The same bounded, critically damped impulse used by the dot opening:
    // each touch starts at rest, expands in XYZ and returns to the bust.
    for (int i = 0; i < 4; i++) {
      vec4 burst = uBursts[i];
      float age = uTime - burst.w;
      float radius = burst.z;
      float distance = length(p.xy - burst.xy);
      float reach = pow(max(0., 1. - distance / max(radius, .001)), .85);
      float alive = step(0., age) * (1. - smoothstep(2.8, 3.4, age));
      float response = max(age, 0.) * exp(-max(age, 0.) * 2.9) * 8.;
      vec2 away = p.xy - burst.xy;
      vec3 direction = normalize(vec3(away / max(distance, .001) + vec2(cos(angle * 37.17), sin(angle * 37.17)) * .2, (fract(aSeed * 19.19) - .38) * 1.4));
      float strength = reach * response * alive * arrival;
      p += direction * radius * 1.65 * strength;
      excitation += strength;
    }
    // THE SCREEN-SPACE LAMP.
    //
    // A normal-based key can only separate surfaces that face different
    // directions. On a bust whose visible face is turned toward the
    // camera, most visible dots share nearly the same normal, so the key
    // has almost nothing to work with.
    //
    // The scene already tracked a pointer position in uLight and computed
    // a lamp falloff from it, but the lamp contributed .018, which is
    // invisible. Made real, it gives a guaranteed directional read AND
    // makes the portrait answer the visitor's pointer.
    vec3 lamp = vec3(uLight, 3.1);
    vec3 lampVec = normalize(lamp - p);
    float lampDist = length(lamp.xy - p.xy);
    float lampFall = exp(-lampDist * lampDist * .055);
    float lampNdl = max((dot(n, lampVec) + .45) / 1.45, 0.);
    float local = lampFall * (.30 + .70 * lampNdl);
    // A single diagonal pass belongs to the reveal, then becomes exactly zero.
    float sweep = (p.y + p.x * .48) - mix(3.7, -3.7, smoothstep(.22, .98, uReveal));
    float shine = exp(-sweep * sweep * 24.) * step(.2, uReveal) * (1. - step(.999, uReveal));
    float photoTone = pow(.12 + pow(aTone, .8) * .88, 2.2);
    float tone = mix(1., photoTone, uPhotoLight);

    // DIMENSIONAL LIGHTING.
    //
    // The bust was previously lit almost entirely by flat ambient: the key
    // contributed .065 and the rim .035, so the form read as a washed-out
    // silhouette with no material definition. These three terms give the
    // subject actual volume without pushing it into overexposure:
    //
    //  - a hemispheric ambient (sky above, warm bounce below) so no surface
    //    is ever pure black;
    //  - a proper key term with a wrapped diffuse falloff, which is what
    //    makes a cheek or a shoulder read as curved;
    //  - a specular lobe that picks out the wet edges of the form.
    //
    // The result is clamped so the brightest highlight stays below 1.0 and the
    // canvas never blows out.
    float sky = n.y * .5 + .5;
    vec3 ambient = mix(vec3(.17, .18, .22), vec3(.40, .43, .50), sky)
                 + vec3(.16, .17, .20) * keyShape;
    // Wrapped diffuse: light wraps around the form instead of stopping at the
    // terminator, which is what reads as "photographed" rather than "flat".
    vec3 keyDir = normalize(vec3(-.65, .45, .62));
    float ndl = dot(n, keyDir);
    float wrapped = max((ndl + .52) / 1.52, 0.);
    // A gamma below 1 lifts the midtones: the median key rises from 0.12
    // to about 0.38, so the whole bust carries readable light.
    float keyShape = pow(wrapped, .55);
    float keyContrast = smoothstep(.26, .94, keyShape);
    // A second, cooler fill from the opposite side separates the silhouette
    // from the background on the shadow side.
    vec3 fillDir = normalize(vec3(.72, -.22, .65));
    float fill = max((dot(n, fillDir) + .48) / 1.48, 0.);
    fill = fill * fill * (0.35 + 0.65 * fill);
    // A tight lobe along the key direction.
    vec3 halfVec = normalize(keyDir + vec3(0., 0., 1.));
    float spec = pow(max(dot(n, halfVec), 0.), 30.) * .62;
    // The rim term picks out the silhouette edge. It is what separates the
    // bust from the dark canvas behind it.
    float rim = pow(1. - abs(n.z), 2.2) * .34;
    vec3 rimTint = vec3(.46, .62, .88) * rim;

    vec3 lit = ambient
      + vec3(.92, .94, 1.) * keyShape * 1.02         // key
      + vec3(.26, .38, .60) * fill * .46             // cool fill
      + rimTint                                       // silhouette separation
      + vec3(1., .97, .92) * spec;                   // specular highlight

    // The material is a cool silver. Ambient grey carries the bust; the key,
    // fill and specular are real accents that model the form.
    vec3 shadowTint = vec3(.38, .44, .62);
    vec3 highlightTint = vec3(.88, .92, .98);
    vec3 silver = lit * mix(shadowTint, highlightTint, clamp(keyContrast, 0., 1.));
    // The lamp is the PRIMARY light: it carries the form's directional
    // read, and it moves with the visitor's pointer.
    vColor = silver * tone
           + vec3(.92, .95, 1.02) * local * 1.35      // the lamp
           + vec3(.11, .13, .18) * shine               // the reveal sweep
           + vec3(.035, .055, .11) * min(excitation, 1.);
    // Clamp so the highlight never blows out to pure white.
    vColor = min(vColor, vec3(.97, .97, .99));
    // NO CONFETTI. Pure architectural silver, tied to the light.
    vColor += vec3(.055) * aKind;
    float facing = smoothstep(0., .16, n.z);
    float ringPresence = step(.992, fract(aSeed * 113.13));
    // THE ALPHA FOLLOWS THE LIGHT.
    //
    // Every visible dot had nearly the same opacity, so a dot on the
    // shadow side covered its dark background as strongly as a dot on the
    // lit side - and because the dots are small and dense, the browser's
    // downsampling AVERAGED the lit and shadow dots into one flat tone.
    // When the alpha follows the lighting, the shadow side's dots become
    // faint and sparse and the canvas shows through.
    float litAlpha = .30 + .70 * clamp(keyShape * 1.6, 0., 1.);
    vAlpha = mix(.54 * ringPresence, facing * (.40 + .60 * litAlpha) * (.64 + aSeed * .12), arrival);
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    // Approximately 3:1 variation, biased toward fine dots rather than blobs.
    // Dot size FOLLOWS THE LIGHT: lit dots grow (solid form), shadow dots
    // shrink (dissolve into the canvas).
    float sizeMod = mix(.65, 1.45, clamp(keyContrast * .65 + litAlpha * .55, 0., 1.));
    gl_PointSize = clamp((mix(1.1, 2.9, pow(fract(aSeed * 47.17), 1.4)) * sizeMod + min(excitation, 1.) * .75) * uDpr, .8, 6.8);
    gl_Position = projectionMatrix * mv;
  }
`;
const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 uv = gl_PointCoord - .5;
    float r2 = dot(uv, uv);
    float alpha = exp(-r2 * 14.) * (1. - smoothstep(.16, .25, r2)) * vAlpha;
    if (alpha < .003) discard;
    gl_FragColor = vec4(vColor, alpha);
    #include <colorspace_fragment>
  }
`;
const depthFragmentShader = /* glsl */ `
  varying float vAlpha;
  void main() {
    // Only the small inner core writes depth. The visible pass retains its
    // Gaussian fringe, while front dots can occlude deeper parts of the bust.
    vec2 uv = gl_PointCoord - .5;
    if (dot(uv, uv) > .065 || vAlpha < .1) discard;
    gl_FragColor = vec4(0.);
  }
`;

function decode(buffer: ArrayBuffer): PointData {
  const view = new DataView(buffer);
  if (buffer.byteLength < 16 || view.getUint32(0, true) !== 0x31545056) throw new Error('Invalid portrait data');
  const count = view.getUint32(4, true), scale = view.getFloat32(8, true), flags = view.getUint32(12, true);
  if (!count || count > 120000 || buffer.byteLength !== 16 + count * 10 || !Number.isFinite(scale) || scale <= 0 || flags > 2) throw new Error('Invalid portrait size');
  const positions = new Float32Array(count * 3), normals = new Float32Array(count * 3), seeds = new Float32Array(count), tones = new Float32Array(count), kinds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const offset = 16 + i * 10;
    for (let axis = 0; axis < 3; axis++) { positions[i * 3 + axis] = view.getInt16(offset + axis * 2, true) * scale; normals[i * 3 + axis] = view.getInt8(offset + 6 + axis) / 127; }
    const value = view.getUint8(offset + 9) / 255;
    seeds[i] = flags === 0 ? value : ((i + 1) * .61803398875) % 1;
    tones[i] = flags === 1 ? value : 1;
    kinds[i] = flags === 2 && view.getUint8(offset + 9) === 1 ? 1 : 0;
  }
  return { positions, normals, seeds, tones, kinds, photoLight: flags === 1 };
}

function PortraitPoints({ data, ...props }: Props & { data: PointData }) {
  const { invalidate, gl } = useThree();
  const clock = useRef(0);
  const signalled = useRef(false);
  const material = useRef<THREE.ShaderMaterial>(null);
  const depthMaterial = useRef<THREE.ShaderMaterial>(null);
  const starVisual = useRef<PortraitStarHandle>(null);
  const star = useRef(createPortraitStar());
  const state = useRef({ x: 0, y: 0, scroll: 0, pointerX: 0, pointerY: 0 });
  const burstVectors = useMemo(() => Array.from({ length: PORTRAIT_BURST_SLOTS }, () => new THREE.Vector4(0, 0, 1, -100)), []);
  const uniforms = useMemo(() => ({ uLook: { value: new THREE.Vector2() }, uLight: { value: new THREE.Vector2() }, uPhotoLight: { value: data.photoLight ? 1 : 0 }, uReveal: { value: 0 }, uScroll: { value: 0 }, uDpr: { value: gl.getPixelRatio() }, uTime: { value: 0 }, uBursts: { value: burstVectors } }), [gl, data.photoLight, burstVectors]);
  const geometry = useMemo(() => {
    const value = new THREE.BufferGeometry();
    value.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    value.setAttribute('aNormal', new THREE.BufferAttribute(data.normals, 3));
    value.setAttribute('aSeed', new THREE.BufferAttribute(data.seeds, 1));
    value.setAttribute('aTone', new THREE.BufferAttribute(data.tones, 1));
    value.setAttribute('aKind', new THREE.BufferAttribute(data.kinds, 1));
    return value;
  }, [data]);
  // Geometry is a shared prop, not a reconciler child: dispose it once here.
  // Materials remain JSX children and use R3F's normal unmount disposal.
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => {
    props.wake.current = () => { if (props.active) invalidate(); };
    if (props.active) invalidate();
    return () => { props.wake.current = null; };
  }, [props.active, props.wake, invalidate]);
  useFrame((_, delta) => {
    if (!props.active) return;
    if (!signalled.current) { signalled.current = true; props.onReady(); }
    clock.current = Math.min(REVEAL_SECONDS, clock.current + Math.min(delta, .05));
    const a = 1 - Math.exp(-Math.min(delta, .05) * 7.5), target = props.input.current, value = state.current;
    const now = performance.now();
    const guide = advancePortraitStar(star.current, target, delta, now);
    const manual = now < target.manualUntil;
    const lookX = manual ? target.x : Math.tanh(guide.x / 1.65);
    const lookY = manual ? target.y : Math.tanh((guide.y - .65) / 1.4);
    value.x = THREE.MathUtils.lerp(value.x, lookX, a);
    value.y = THREE.MathUtils.lerp(value.y, lookY, a);
    value.scroll = THREE.MathUtils.lerp(value.scroll, target.scroll, a);
    value.pointerX = THREE.MathUtils.lerp(value.pointerX, guide.x, a);
    value.pointerY = THREE.MathUtils.lerp(value.pointerY, guide.y, a);
    const shader = material.current;
    for (let index = 0; index < PORTRAIT_BURST_SLOTS; index++) {
      const burst = target.bursts[index];
      burstVectors[index].set(burst.x, burst.y, burst.radius, burst.startedAt);
    }
    for (const shader of [depthMaterial.current, material.current]) if (shader) {
      shader.uniforms.uLook.value.set(value.x, value.y);
      shader.uniforms.uLight.value.set(value.pointerX, value.pointerY);
      shader.uniforms.uScroll.value = value.scroll;
      shader.uniforms.uReveal.value = Math.min(1, clock.current / REVEAL_SECONDS);
      shader.uniforms.uDpr.value = gl.getPixelRatio();
      shader.uniforms.uTime.value = now / 1000;
      shader.uniforms.uBursts.value = burstVectors;
      shader.uniformsNeedUpdate = true;
    }
    starVisual.current?.update(guide, clock.current / REVEAL_SECONDS, gl.getPixelRatio());
    // The requested orbit is the only continuous WebGL motion here. The Canvas
    // switches to frameloop="never" while hidden/offscreen and unmounts on pause.
    invalidate();
  });
  return <>
    <points geometry={geometry} frustumCulled={false} renderOrder={0}>
      <shaderMaterial ref={depthMaterial} vertexShader={vertexShader} fragmentShader={depthFragmentShader} uniforms={uniforms} colorWrite={false} depthWrite blending={THREE.NoBlending} />
    </points>
    <points geometry={geometry} frustumCulled={false} renderOrder={1}>
      <shaderMaterial ref={material} key={vertexShader + fragmentShader} vertexShader={vertexShader} fragmentShader={fragmentShader} uniforms={uniforms} transparent depthWrite={false} blending={THREE.NormalBlending} />
    </points>
    <PortraitStar ref={starVisual} />
  </>;
}

// A quiet galaxy around the sculpture shares the orbit's existing render loop.
// onBeforeRender updates time only when the parent already requests a frame;
// hidden/offscreen views make no requests and resume without a time jump.
function QuietDust() {
  const { gl, size } = useThree();
  const material = useRef<THREE.ShaderMaterial>(null);
  const clock = useRef({ last: 0, elapsed: 0 });
  const positions = useMemo(() => {
    const zoom = Math.max(1, Math.min(size.height / 5.4, size.width / 3.1));
    const spanX = Math.min(10, size.width / zoom);
    const values: number[] = [];
    for (let index = 1; values.length < 420 * 3; index++) {
      const x = (((index * .754877666) % 1) - .5) * spanX;
      const y = (((index * .569840291) % 1) - .5) * 5.3;
      // Keep the face and shoulders clear, including the maximum head turn.
      if ((x / 1.85) ** 2 + (y / 2.6) ** 2 < 1.06) continue;
      const depth = (index * .438579) % 1;
      const z = depth > .94 ? 2.5 + depth : -2.4 - depth * 2.7;
      values.push(x, y, z);
    }
    return new Float32Array(values);
  }, [size.width, size.height]);
  const uniforms = useMemo(() => ({ uDpr: { value: gl.getPixelRatio() }, uTime: { value: 0 } }), [gl]);
  return <points frustumCulled={false} renderOrder={-1} onBeforeRender={() => {
    const now = performance.now();
    if (clock.current.last) clock.current.elapsed += Math.min(.05, Math.max(0, (now - clock.current.last) / 1000));
    clock.current.last = now;
    if (material.current) {
      material.current.uniforms.uTime.value = clock.current.elapsed;
      material.current.uniforms.uDpr.value = gl.getPixelRatio();
      material.current.uniformsNeedUpdate = true;
    }
  }}>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
    <shaderMaterial ref={material} transparent depthWrite={false} blending={THREE.NormalBlending} uniforms={uniforms} fragmentShader={fragmentShader} vertexShader={/* glsl */ `
      uniform float uDpr;
      uniform float uTime;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float seed = fract(sin(dot(position.xy, vec2(12.9898, 78.233))) * 43758.5453);
        float other = fract(seed * 17.17);
        vec3 p = position;
        p.x += sin(uTime * .038 + seed * 6.2831853) * .045;
        p.y += cos(uTime * .029 + other * 6.2831853) * .05;
        float twinkle = .90 + .10 * sin(uTime * (.35 + other * .18) + seed * 6.2831853);
        vColor = mix(vec3(.35, .48, .75), vec3(.82, .86, .95), seed);
        vAlpha = (.16 + pow(seed, 2.) * .30) * twinkle;
        float size = .8 + pow(other, 3.) * 1.35;
        gl_PointSize = size * uDpr;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }
    `} />
  </points>;
}

function Scene(props: Props & { data: PointData }) {
  const { gl, camera, size, invalidate } = useThree();
  useLayoutEffect(() => {
    if (!(camera instanceof THREE.OrthographicCamera)) return;
    camera.zoom = Math.min(size.height / 5.4, size.width / 3.1);
    camera.updateProjectionMatrix();
    if (props.active) invalidate();
  }, [camera, size.height, size.width, props.active, invalidate]);
  useEffect(() => {
    const lost = (event: Event) => { event.preventDefault(); props.onFailure(); };
    gl.domElement.addEventListener('webglcontextlost', lost);
    return () => gl.domElement.removeEventListener('webglcontextlost', lost);
  }, [gl, props.onFailure]);
  return <><QuietDust /><PortraitPoints {...props} /></>;
}

export default function PortraitCanvas(props: Props) {
  const [data, setData] = useState<PointData | null>(null);
  const { onProgress, onFailure } = props;
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const response = await fetch('/portrait/vince-points.bin', { signal: controller.signal });
      if (!response.ok) throw new Error('Portrait unavailable');
      const total = Number(response.headers.get('Content-Length'));
      if (!response.body) { const buffer = await response.arrayBuffer(); if (!controller.signal.aborted) { const decoded = decode(buffer); onProgress(100); setData(decoded); } return; }
      const reader = response.body.getReader(), chunks: Uint8Array[] = [];
      let received = 0, previous = -1;
      for (;;) {
        const { done, value } = await reader.read(); if (done) break;
        received += value.byteLength; if (received > 1200016) throw new Error('Portrait too large');
        chunks.push(value);
        const progress = total > 0 ? Math.min(100, Math.floor(received / total * 100)) : null;
        if (!controller.signal.aborted && progress !== previous) { onProgress(progress); previous = progress ?? -1; }
      }
      const bytes = new Uint8Array(received); let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
      if (!controller.signal.aborted) { const decoded = decode(bytes.buffer); onProgress(100); setData(decoded); }
    }
    load().catch(() => { if (!controller.signal.aborted) onFailure(); });
    return () => controller.abort();
  }, [onFailure, onProgress]);
  if (!data) return null;
  return <div className="portrait-canvas" aria-hidden="true"><Canvas orthographic camera={{ position: [0, 0, 9], zoom: 100, near: .1, far: 25 }} dpr={[1, 1.5]} frameloop={props.active ? 'demand' : 'never'} gl={{ antialias: false, alpha: true, powerPreference: 'low-power' }}><Scene {...props} data={data} /></Canvas></div>;
}
