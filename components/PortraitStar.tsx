'use client';

import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { PortraitStarState } from '@/lib/portrait-star-motion';

export const STAR_TRAIL_SEGMENTS = 48;
const samples = STAR_TRAIL_SEGMENTS + 1;
const embers = 90;
export type PortraitStarHandle = { update: (state: PortraitStarState, opacity: number, dpr: number) => void };

function trailIndex(head: number, index: number) {
  return ((head - index + samples) % samples) * 3;
}

function makeUniforms() {
  return { uOpacity: { value: 0 }, uClock: { value: 0 }, uDpr: { value: 1 } };
}

function updateShader(shader: THREE.ShaderMaterial | null, opacity: number, clock: number, dpr: number) {
  if (!shader) return;
  shader.uniforms.uOpacity.value = opacity;
  shader.uniforms.uClock.value = clock;
  shader.uniforms.uDpr.value = dpr;
  shader.uniformsNeedUpdate = true;
}

const starVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;
const starFragment = /* glsl */ `
  uniform float uOpacity;
  uniform float uClock;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2. - 1.;
    float r2 = dot(p, p);
    float core = exp(-r2 * 920.) * 4.6 + exp(-r2 * 190.) * 2.35;
    float corona = exp(-r2 * 37.) * .9;
    float halo = exp(-r2 * 9.) * .19;
    float horizontal = exp(-abs(p.y) * 83.) * exp(-abs(p.x) * 3.3) * 1.28;
    float vertical = exp(-abs(p.x) * 84.) * exp(-abs(p.y) * 4.1) * 1.16;
    vec2 fringe = vec2(p.x + p.y, p.x - p.y) * .7071;
    float diagonal = (exp(-abs(fringe.x) * 88.) * exp(-abs(fringe.y) * 9.)
      + exp(-abs(fringe.y) * 88.) * exp(-abs(fringe.x) * 9.)) * .21;
    float rays = horizontal + vertical + diagonal;
    float energy = core + corona + halo + rays;
    float edge = 1. - smoothstep(.78, 1., length(p));
    float shimmer = .95 + .05 * sin(uClock * 3.2);
    vec3 light = vec3(1., .98, .94) * core + vec3(.54, .82, 1.) * rays
      + vec3(.16, .56, .93) * corona + vec3(.07, .27, .72) * halo;
    gl_FragColor = vec4(light / max(energy, .0001), (1. - exp(-energy)) * edge * uOpacity * shimmer);
    #include <colorspace_fragment>
  }
`;
const ribbonVertex = /* glsl */ `
  attribute vec3 aDirection;
  attribute vec2 aTrail;
  varying vec2 vTrail;
  varying float vDepth;
  void main() {
    vec4 point = modelViewMatrix * vec4(position, 1.);
    vec2 tangent = (mat3(modelViewMatrix) * aDirection).xy;
    vec2 side = vec2(-tangent.y, tangent.x) / max(length(tangent), .00001);
    float taper = pow(max(0., 1. - aTrail.x), 1.25);
    point.xy += side * aTrail.y * .062 * taper * length(modelViewMatrix[0].xyz);
    vTrail = aTrail;
    vDepth = position.z;
    gl_Position = projectionMatrix * point;
  }
`;
const ribbonFragment = /* glsl */ `
  uniform float uOpacity;
  uniform float uClock;
  varying vec2 vTrail;
  varying float vDepth;
  void main() {
    float along = vTrail.x;
    float edge = exp(-abs(vTrail.y) * 2.7) * (1. - smoothstep(.46, 1., abs(vTrail.y)));
    float diffusion = (sin(along * 92. - uClock * 4.3) * .14 + sin(along * 39. + uClock * 1.7) * .17 + .68);
    float visibility = .48 + .52 * smoothstep(-2.2, 1.35, vDepth);
    float alpha = pow(max(1. - along, 0.), 2.1) * edge * diffusion * .86 * visibility * uOpacity;
    vec3 color = mix(vec3(.65, .91, 1.), vec3(.065, .29, .71), along);
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }
`;
const emberVertex = /* glsl */ `
  attribute vec2 aEmber;
  uniform float uDpr;
  varying vec2 vEmber;
  varying float vDepth;
  void main() {
    vEmber = aEmber;
    vDepth = position.z;
    gl_PointSize = (.84 + aEmber.y * 1.8) * uDpr;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;
const emberFragment = /* glsl */ `
  uniform float uOpacity;
  uniform float uClock;
  varying vec2 vEmber;
  varying float vDepth;
  void main() {
    vec2 uv = gl_PointCoord - .5;
    float r2 = dot(uv, uv);
    float flicker = .59 + .38 * sin(vEmber.y * 45. + uClock * 4.);
    float visibility = .48 + .52 * smoothstep(-2.2, 1.35, vDepth);
    float alpha = exp(-r2 * 14.) * pow(1. - vEmber.x, 1.6) * flicker * .60 * visibility * uOpacity;
    gl_FragColor = vec4(.36, .69, 1., alpha);
    #include <colorspace_fragment>
  }
`;

function makeTrail() {
  const curve = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array(samples * 6), 3).setUsage(THREE.DynamicDrawUsage);
  const directions = new THREE.BufferAttribute(new Float32Array(samples * 6), 3).setUsage(THREE.DynamicDrawUsage);
  const uv = new Float32Array(samples * 4);
  const indices = new Uint16Array(STAR_TRAIL_SEGMENTS * 6);
  for (let i = 0; i < samples; i++) {
    uv.set([i / STAR_TRAIL_SEGMENTS, -1, i / STAR_TRAIL_SEGMENTS, 1], i * 4);
    if (i < STAR_TRAIL_SEGMENTS) indices.set([2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2], i * 6);
  }
  curve.setAttribute('position', positions);
  curve.setAttribute('aDirection', directions);
  curve.setAttribute('aTrail', new THREE.BufferAttribute(uv, 2));
  curve.setIndex(new THREE.BufferAttribute(indices, 1));
  return { curve, positions, directions };
}

export const PortraitStar = forwardRef<PortraitStarHandle>(function PortraitStar(_, ref) {
  const source = useRef<THREE.Mesh>(null);
  const material = useRef<THREE.ShaderMaterial>(null);
  const trailMaterial = useRef<THREE.ShaderMaterial>(null);
  const dustMaterial = useRef<THREE.ShaderMaterial>(null);
  const history = useRef({ positions: new Float32Array(samples * 3), head: 0, sampledAt: -Infinity });
  const geometry = useMemo(() => new THREE.PlaneGeometry(1.16, 1.30), []);
  const { curve, positions, directions } = useMemo(makeTrail, []);
  const dust = useMemo(() => {
    const points = new THREE.BufferGeometry();
    const vertices = new THREE.BufferAttribute(new Float32Array(embers * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const attributes = new Float32Array(embers * 2);
    for (let i = 0; i < embers; i++) {
      attributes[i * 2] = .04 + ((i + 1) * .61803398875 % 1) * .94;
      attributes[i * 2 + 1] = (i + 1) * .75487766624 % 1;
    }
    points.setAttribute('position', vertices);
    points.setAttribute('aEmber', new THREE.BufferAttribute(attributes, 2));
    return { points, vertices, attributes };
  }, []);
  const uniforms = useMemo(() => ({ star: makeUniforms(), trail: makeUniforms(), dust: makeUniforms() }), []);
  useEffect(() => () => { geometry.dispose(); curve.dispose(); dust.points.dispose(); }, [geometry, curve, dust]);

  useImperativeHandle(ref, () => ({ update(state, opacity, dpr) {
    const clock = state.elapsed;
    const track = history.current;
    if (!Number.isFinite(track.sampledAt)) {
      for (let i = 0; i < samples; i++) track.positions.set([state.x, state.y, state.z], i * 3);
      track.sampledAt = clock;
    } else if (clock - track.sampledAt >= .022) {
      track.head = (track.head + 1) % samples;
      track.sampledAt = clock;
    }
    track.positions[track.head * 3] = state.x;
    track.positions[track.head * 3 + 1] = state.y;
    track.positions[track.head * 3 + 2] = state.z;
    for (let i = 0; i < samples; i++) {
      const at = trailIndex(track.head, i);
      const prior = trailIndex(track.head, Math.min(samples - 1, i + 1));
      const next = trailIndex(track.head, Math.max(0, i - 1));
      const x = track.positions[at], y = track.positions[at + 1], z = track.positions[at + 2];
      const dx = track.positions[next] - track.positions[prior];
      const dy = track.positions[next + 1] - track.positions[prior + 1];
      const dz = track.positions[next + 2] - track.positions[prior + 2];
      positions.setXYZ(i * 2, x, y, z);
      positions.setXYZ(i * 2 + 1, x, y, z);
      directions.setXYZ(i * 2, dx, dy, dz);
      directions.setXYZ(i * 2 + 1, dx, dy, dz);
    }
    positions.needsUpdate = directions.needsUpdate = true;

    for (let i = 0; i < embers; i++) {
      const along = dust.attributes[i * 2], seed = dust.attributes[i * 2 + 1];
      const at = trailIndex(track.head, Math.floor(along * STAR_TRAIL_SEGMENTS));
      const distance = along * (.15 + seed * .12);
      const angle = seed * Math.PI * 13 + clock * .7;
      dust.vertices.setXYZ(i, track.positions[at] + Math.cos(angle) * distance,
        track.positions[at + 1] + Math.sin(angle) * distance - along * .12,
        track.positions[at + 2] + Math.sin(angle * 1.7) * distance);
    }
    dust.vertices.needsUpdate = true;
    if (source.current) {
      source.current.position.set(state.x, state.y, state.z);
      source.current.visible = opacity > .002;
      source.current.scale.setScalar(.96 + state.attraction * .22);
    }
    updateShader(material.current, opacity * (.48 + .52 * THREE.MathUtils.smoothstep(state.z, -2.2, 1.35)), clock, dpr);
    updateShader(trailMaterial.current, opacity, clock, dpr);
    updateShader(dustMaterial.current, opacity, clock, dpr);
  } }), [directions, dust, positions]);

  return <>
    <mesh ref={source} geometry={geometry} visible={false} renderOrder={8} frustumCulled={false}>
      <shaderMaterial ref={material} vertexShader={starVertex} fragmentShader={starFragment} uniforms={uniforms.star} transparent depthTest depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </mesh>
    <mesh geometry={curve} renderOrder={7} frustumCulled={false}>
      <shaderMaterial ref={trailMaterial} vertexShader={ribbonVertex} fragmentShader={ribbonFragment} uniforms={uniforms.trail} side={THREE.DoubleSide} transparent forceSinglePass depthTest depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </mesh>
    <points geometry={dust.points} frustumCulled={false} renderOrder={7}>
      <shaderMaterial ref={dustMaterial} vertexShader={emberVertex} fragmentShader={emberFragment} uniforms={uniforms.dust} transparent depthTest depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
  </>;
});
