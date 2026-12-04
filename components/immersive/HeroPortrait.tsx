'use client';

import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { PortraitStar, STAR_TRAIL_SEGMENTS, type PortraitStarHandle } from '../PortraitStar';
import { advancePortraitStar, createPortraitStar, type PortraitStarPointer } from '@/lib/portrait-star-motion';
import { createPortraitBursts, registerPortraitBurst } from '@/lib/portrait-burst-motion';
import { heroLiquid } from '@/lib/hero-liquid';
import { reportPortraitPrepared } from '@/lib/homepage-readiness';
import { scrollStore, subscribeScrollStore } from '@/lib/scrollStore';
import { createBustMaterials, readBustGeometry } from '@/lib/shoulder-bust';
import { failHeroPreparation, markHeroStage } from '@/lib/useHeroReadinessStore';

type Props = { anchorSelector: string; active: boolean; software?: boolean; onReady: () => void; starWorld: RefObject<THREE.Vector3> };
type StageInput = PortraitStarPointer & { movedAt: number; bursts: ReturnType<typeof createPortraitBursts>; burstIndex: number };

const haloVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;

const haloFragment = /* glsl */ `
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    vec2 core = (vUv - vec2(.50, .47)) * vec2(2.35, 1.95);
    vec2 aura = (vUv - vec2(.49, .53)) * 2.;
    float radial = length(aura);
    float fade = 1. - smoothstep(.58, .99, radial);
    float occlusion = exp(-3.4 * dot(core, core)) * fade * .32 * uOpacity;
    float rimGlow = exp(-2.9 * dot(aura, aura)) * (1. - .44 * exp(-5.2 * dot(core, core))) * fade * .14 * uOpacity;
    vec3 premul = vec3(.006, .016, .036) * occlusion + vec3(.18, .52, .84) * rimGlow;
    gl_FragColor = sRGBTransferEOTF(vec4(premul, occlusion));
    #include <colorspace_fragment>
  }
`;

function portraitZoom(width: number, height: number, bounds: THREE.Box3) {
  return Math.min(height / (bounds.max.y - bounds.min.y), width / (bounds.max.x - bounds.min.x));
}

function PortraitAsset({ geometry, anchorSelector, active, software = false, onReady, starWorld }: Props & { geometry: THREE.BufferGeometry }) {
  const { camera, size, gl, invalidate } = useThree();
  const group = useRef<THREE.Group>(null);
  const starVisual = useRef<PortraitStarHandle>(null);
  const star = useRef(createPortraitStar());
  const ready = useRef(false);
  const lastReport = useRef(0);
  const anchor = useRef<HTMLElement | null>(null);
  const rect = useRef({ left: 0, pageTop: 0, width: 1, height: 1 });
  const input = useRef<StageInput>({ pointerX: 0, pointerY: 0, pointerActive: false, pointerDown: false, zoom: 100, minX: -2.3, maxX: 2.3, manualUntil: 0, movedAt: -Infinity, bursts: createPortraitBursts(), burstIndex: 0 });
  const eased = useRef({ pitch: 0, yaw: -.06, roll: 0 });
  const cursorLocal = useRef({ targetX: 0, targetY: 0, x: 0, y: 0, overBust: false, active: 0 });
  const {ground, dots, uniforms} = useMemo(createBustMaterials, []);
  const haloUniforms = useMemo(() => ({ uOpacity: { value: 0 } }), []);
  const bounds = geometry.boundingBox!;

  useEffect(() => () => {
    ground.dispose();
    dots.dispose();
  }, [ground, dots]);

  useEffect(() => {
    const element = document.querySelector<HTMLElement>(anchorSelector);
    anchor.current = element;
    if (!element) return;
    let pointer: { x: number; y: number } | null = null;
    const measure = () => {
      const box = element.getBoundingClientRect();
      rect.current = { left: box.left, pageTop: box.top + window.scrollY, width: Math.max(1, box.width), height: Math.max(1, box.height) };
      const zoom = Math.max(1, portraitZoom(box.width, box.height, bounds));
      input.current.zoom = zoom;
      input.current.minX = -box.width / 2 / zoom;
      input.current.maxX = box.width / 2 / zoom;
      if (pointer) aim(pointer.x, pointer.y);
      invalidate();
    };
    const aim = (clientX: number, clientY: number) => {
      const box = rect.current, target = input.current;
      const liveTop = box.pageTop - window.scrollY;
      target.pointerX = (clientX - box.left - box.width / 2) / target.zoom;
      target.pointerY = (liveTop + box.height - clientY) / target.zoom + bounds.min.y;
      target.pointerActive = target.pointerDown || (clientY >= 0 && clientY <= liveTop + box.height + 80 && clientX >= 0 && clientX <= window.innerWidth);
      const frontScale = 0.978;
      const centerY = (bounds.min.y + bounds.max.y) * 0.5;
      cursorLocal.current.targetX = target.pointerX * frontScale;
      cursorLocal.current.targetY = (target.pointerY - centerY) * frontScale + centerY;
      cursorLocal.current.overBust = target.pointerDown || (
        clientX >= box.left + box.width * 0.06 &&
        clientX <= box.left + box.width * 0.94 &&
        clientY >= liveTop + box.height * 0.02 &&
        clientY <= liveTop + box.height
      );
      invalidate();
    };
    const move = (event: PointerEvent) => {
      if (!active || scrollStore.paused || scrollStore.reduced || scrollStore.activeAct !== 1) return;
      if (event.pointerType !== 'mouse' && !input.current.pointerDown) return;
      input.current.movedAt = performance.now();
      pointer = { x: event.clientX, y: event.clientY }; aim(event.clientX, event.clientY);
    };
    const down = (event: PointerEvent) => {
      if (!active || scrollStore.paused || scrollStore.reduced || scrollStore.activeAct !== 1 || !event.isPrimary || event.button !== 0) return;
      input.current.pointerDown = true;
      input.current.movedAt = performance.now();
      measure(); aim(event.clientX, event.clientY);
      const box = rect.current, target = input.current;
      const radius = THREE.MathUtils.clamp(Math.min(box.width, box.height) / target.zoom * .50, 1.35, 2.25);
      target.burstIndex = registerPortraitBurst(target.bursts, target.burstIndex, target.pointerX, target.pointerY, radius, performance.now() / 1000);
      document.documentElement.dataset.portraitBurstFired = 'true';
      window.dispatchEvent(new CustomEvent('vince:audio-cue', { detail: 'burst' }));
      invalidate();
    };
    const up = (event: PointerEvent) => { input.current.pointerDown = false; if (event.pointerType !== 'mouse') input.current.pointerActive = false; invalidate(); };
    const leave = () => { pointer = null; input.current.pointerActive = input.current.pointerDown = false; cursorLocal.current.overBust = false; invalidate(); };
    let frame = 0;
    const trackAnchor = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => { frame = 0; measure(); });
    };
    const observer = new ResizeObserver(measure); observer.observe(element);
    measure(); window.addEventListener('scroll', trackAnchor, { passive: true }); window.addEventListener('resize', measure);
    window.addEventListener('pointermove', move, { passive: true }); element.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', leave); window.addEventListener('blur', leave);
    return () => {
      cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener('scroll', trackAnchor); window.removeEventListener('resize', measure);
      window.removeEventListener('pointermove', move); element.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', leave); window.removeEventListener('blur', leave);
      input.current.pointerActive = input.current.pointerDown = false;
      cursorLocal.current.overBust = false;
      delete document.documentElement.dataset.starTracking;
      delete document.documentElement.dataset.starYaw;
      delete document.documentElement.dataset.starPitch;
      delete document.documentElement.dataset.starRoll;
      delete document.documentElement.dataset.starX;
      delete document.documentElement.dataset.starY;
      delete document.documentElement.dataset.starZ;
      delete document.documentElement.dataset.portraitShine;
      delete document.documentElement.dataset.portraitBurstFired;
      delete document.documentElement.dataset.portraitMeshCount;
    };
  }, [anchorSelector, active, bounds, invalidate]);

  useFrame((_, rawDelta) => {
    if (!group.current || !anchor.current || !(camera instanceof THREE.PerspectiveCamera)) return;
    const delta = Math.min(rawDelta, software ? .14 : .05), moving = active && !scrollStore.paused && !scrollStore.reduced;
    const box = rect.current;
    const liveTop = box.pageTop - window.scrollY;
    const inView = liveTop + box.height > 0 && liveTop < size.height;
    const opacity = inView && scrollStore.activeAct === 1 ? 1 - THREE.MathUtils.smoothstep(scrollStore.actProgress, .1, .75) : 0;
    group.current.visible = opacity > .002;
    if (!group.current.visible) {
      delete document.documentElement.dataset.starTracking;
      return;
    }
    const worldHeight = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * Math.abs(camera.position.z);
    const worldWidth = worldHeight * size.width / size.height;
    const zoom = portraitZoom(box.width, box.height, bounds);
    const scale = zoom / size.height * worldHeight;
    const stageBottom = liveTop + box.height;
    group.current.position.set(
      ((box.left + box.width / 2) / size.width - .5) * worldWidth,
      (.5 - stageBottom / size.height) * worldHeight - bounds.min.y * scale,
      -Math.abs(camera.position.z),
    );
    camera.localToWorld(group.current.position);
    group.current.quaternion.copy(camera.quaternion);
    group.current.scale.setScalar(scale);

    const now = performance.now(), target = input.current, value = eased.current, shine = cursorLocal.current;
    if (!shine.overBust && !target.pointerDown && now - target.movedAt > 2200) target.pointerActive = false;
    shine.x = THREE.MathUtils.damp(shine.x, shine.targetX, 22, delta);
    shine.y = THREE.MathUtils.damp(shine.y, shine.targetY, 22, delta);
    shine.active = THREE.MathUtils.damp(shine.active, moving && shine.overBust ? 1 : 0, 12, delta);

    const guide = advancePortraitStar(star.current, target, moving ? delta : 0, now);
    starWorld.current.set(guide.x, guide.y, guide.z);
    group.current.localToWorld(starWorld.current);

    // Articulated head-look following the revolving star around neck pivot.
    const dx = guide.x;
    const dy = guide.y - 0.36;
    const dz = guide.z;
    const frontVisibility = THREE.MathUtils.smoothstep(dz, -1.45, 0.20);
    const effectiveWeight = 0.18 + 0.82 * frontVisibility;
    const pointerNudgeX = moving ? scrollStore.pointer.x * 0.10 : 0;
    const pointerNudgeY = moving ? -scrollStore.pointer.y * 0.06 : 0;
    const rawYaw = Math.atan2(dx, Math.max(dz + 1.35, 0.75)) * 0.72 * effectiveWeight;
    const rawPitch = -Math.atan2(dy, Math.hypot(dx, Math.max(dz + 0.85, 0.45)) + 1.05) * 0.56 * effectiveWeight;
    const targetYaw = THREE.MathUtils.clamp(rawYaw * .47 + pointerNudgeX, -.24, .24);
    const targetPitch = THREE.MathUtils.clamp(rawPitch * .53 + pointerNudgeY, -.13, .13);
    const targetRoll = THREE.MathUtils.clamp(-targetYaw * 0.16, -0.07, 0.07);
    value.yaw = THREE.MathUtils.damp(value.yaw, moving ? targetYaw : -.06, 4.5, delta);
    value.pitch = THREE.MathUtils.damp(value.pitch, moving ? targetPitch : 0, 4.5, delta);
    value.roll = THREE.MathUtils.damp(value.roll, moving ? targetRoll : 0, 4.5, delta);

    if (moving && (now - lastReport.current > 80 || (target.pointerActive && now - lastReport.current > 50))) {
      lastReport.current = now;
      const status = document.documentElement.dataset;
      status.starTracking = 'active';
      status.starYaw = value.yaw.toFixed(4);
      status.starPitch = value.pitch.toFixed(4);
      status.starRoll = value.roll.toFixed(4);
      status.starX = guide.x.toFixed(3);
      status.starY = guide.y.toFixed(3);
      status.starZ = guide.z.toFixed(3);
      status.starAttraction = guide.attraction.toFixed(3);
      status.portraitShine = shine.active.toFixed(3);
      status.starTrailSegments = String(STAR_TRAIL_SEGMENTS);
    }
    const bursts = uniforms.uBursts.value;
    for (let index = 0; index < bursts.length; index++) {
      const burst = target.bursts[index];
      bursts[index].set(burst.x, burst.y, burst.radius, burst.startedAt);
    }
    uniforms.uHeadRot.value.set(value.pitch, value.yaw, value.roll);
    uniforms.uLight.value.set(guide.x, guide.y, guide.z);
    uniforms.uCursor.value.set(shine.x, shine.y);
    uniforms.uCursorActive.value = shine.active;
    const lens = heroLiquid;
    uniforms.uLens.value.set(
      (lens.x - box.left - box.width / 2) / zoom,
      (stageBottom - lens.y) / zoom + bounds.min.y,
      lens.radius / zoom,
      moving ? lens.strength : 0,
    );
    uniforms.uLensShape.value.set(Math.cos(lens.angle), -Math.sin(lens.angle), lens.stretch);
    uniforms.uMotion.value = moving ? 1 : 0;
    uniforms.uPixelsPerUnit.value = zoom;
    uniforms.uDpr.value = gl.getPixelRatio();
    uniforms.uTime.value = now / 1000;
    uniforms.uOpacity.value = opacity;
    haloUniforms.uOpacity.value = opacity;
    uniforms.uFrameBottom.value = Math.max(0, size.height - stageBottom) * gl.getPixelRatio();
    starVisual.current?.update(guide, opacity, gl.getPixelRatio());
    if (!software && moving && scrollStore.visible) invalidate();
  });

  return <group ref={group}>
    <mesh position={[0, .22, -2.2]} renderOrder={3}>
      <planeGeometry args={[7.2, 6.0]} />
      <shaderMaterial uniforms={haloUniforms} vertexShader={haloVertex} fragmentShader={haloFragment}
        transparent depthWrite={false} toneMapped={false}
        blending={THREE.CustomBlending} blendSrc={THREE.OneFactor} blendDst={THREE.OneMinusSrcAlphaFactor}
        blendSrcAlpha={THREE.OneFactor} blendDstAlpha={THREE.OneMinusSrcAlphaFactor} />
    </mesh>
    <points geometry={geometry} material={ground} frustumCulled={false} renderOrder={4} />
    <points geometry={geometry} material={dots} frustumCulled={false} renderOrder={5} onAfterRender={() => {
      if (ready.current || !anchor.current) return;
      ready.current = true;
      queueMicrotask(() => {
        document.documentElement.dataset.immersivePortrait = 'ready';
        document.documentElement.dataset.portraitPointCount = String(geometry.getAttribute('position').count);
        document.documentElement.dataset.portraitMeshCount = '0';
        markHeroStage('portrait');
        reportPortraitPrepared();
        onReady();
      });
    }} />
    <PortraitStar ref={starVisual} />
  </group>;
}

export function HeroPortrait(props: Props) {
  const [geometry, setGeometry] = useState<THREE.BufferGeometry | null>(null);
  useEffect(() => () => geometry?.dispose(), [geometry]);
  const { anchorSelector } = props;
  useEffect(() => {
    const controller = new AbortController();
    const root = document.documentElement;
    let requested = false;
    const prepare = () => {
      if (requested || scrollStore.activeAct !== 1) return;
      const bounds = document.querySelector(anchorSelector)?.getBoundingClientRect();
      if (!bounds || bounds.bottom < -120 || bounds.top > window.innerHeight + 120) return;
      requested = true;
      root.dataset.immersivePortrait = 'preparing';
      fetch('/portrait/vince-shoulder-bust.bin', { signal: controller.signal }).then(async response => {
        if (!response.ok) throw new Error('Portrait unavailable');
        const buffer = await response.arrayBuffer();
        if (!controller.signal.aborted) setGeometry(readBustGeometry(buffer));
      }).catch(() => {
        if (controller.signal.aborted) return;
        root.dataset.immersivePortrait = 'fallback';
        failHeroPreparation();
        reportPortraitPrepared();
      });
    };
    const unsubscribe = subscribeScrollStore(prepare);
    prepare();
    return () => {
      unsubscribe();
      controller.abort();
    };
  }, [anchorSelector]);
  return geometry ? <PortraitAsset {...props} geometry={geometry} /> : null;
}
