'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { ACT_STOPS, scrollStore, subscribeScrollStore, type BackdropKey } from '@/lib/scrollStore';
import { stationFor, stations, type Station } from '@/lib/orbital-stations';
import { reportPortraitPrepared } from '@/lib/homepage-readiness';
import { failHeroPreparation, markHeroStage } from '@/lib/useHeroReadinessStore';
import { useSceneEffectsStore } from '@/lib/useSceneEffectsStore';
import { HeroPortrait } from './HeroPortrait';
import { HeroWordmark } from './HeroWordmark';
import { makeOrbitalEnvironment } from './orbitalEnvironments';
import { OrbitalTextureLoaderContext } from './orbitalTextureLoader';
import { createDeepSpaceField } from './orbitalDeepSpace';
import { makeOrbitalStationAssets } from './orbitalStationAssets';

class SceneBoundary extends Component<{ children: ReactNode; onFailure: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFailure(); }
  render() { return this.state.failed ? null : this.props.children; }
}

class PostEffectsBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { /* Degrade cleanly to direct WebGL rendering if composer unsupported. */ }
  render() { return this.state.failed ? null : this.props.children; }
}

const spacing = 26;
const cameraPath = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, .15, 0), new THREE.Vector3(-.46, -.16, -.12),
  new THREE.Vector3(-.18, -.39, -.34), new THREE.Vector3(.52, -.52, .12),
  new THREE.Vector3(0, -.66, .31),
], false, 'catmullrom', .5);
const cameraAim = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, .15, -10), new THREE.Vector3(-.36, -.05, -10),
  new THREE.Vector3(-.04, -.39, -10), new THREE.Vector3(.38, -.49, -10),
  new THREE.Vector3(.05, -.60, -10),
], false, 'catmullrom', .5);
const environmentIntensity = [.72, .96, .92, .94, 1.02];
const chapterKeyColor = {
  hero: new THREE.Color('#9cd4f7'),
  architecture: new THREE.Color('#67e8f9'),
  work: new THREE.Color('#a5b4fc'),
  arsenal: new THREE.Color('#fcd34d'),
  contact: new THREE.Color('#6ee7b7'),
} as const;
const chapterRimColor = {
  hero: new THREE.Color('#5294d8'),
  architecture: new THREE.Color('#38bdf8'),
  work: new THREE.Color('#818cf8'),
  arsenal: new THREE.Color('#f59e0b'),
  contact: new THREE.Color('#34d399'),
} as const;
type View = 'home' | 'case' | 'idle';
type Quality = 'software' | 'balanced' | 'high' | 'ultra';
type World = ReturnType<typeof makeOrbitalEnvironment>;

function rendererQuality(gl: THREE.WebGLRenderer): Quality {
  const context = gl.getContext();
  const debug = context.getExtension('WEBGL_debug_renderer_info');
  const renderer = `${debug ? String(context.getParameter(debug.UNMASKED_RENDERER_WEBGL)) : ''} ${String(context.getParameter(context.RENDERER) ?? '')}`;
  if (/SwiftShader|llvmpipe|Microsoft Basic|Subzero/i.test(renderer)) return 'software';
  if (gl.capabilities.maxTextureSize < 4096) return 'balanced';
  if (/RTX|Radeon RX [67-9]|Apple M[3-9]/i.test(renderer)) return 'ultra';
  return 'high';
}

type OrbitProps = {
  active: boolean;
  compact: boolean;
  software: boolean;
  highMaps: boolean;
  view: View;
  onReady: () => void;
  onSuspend: () => void;
  onFailure: () => void;
};

function SharedOrbit(props: OrbitProps) {
  const { gl, scene, invalidate } = useThree();
  const [loader, setLoader] = useState<KTX2Loader | null>(null);
  const [postReady, setPostReady] = useState(false);
  const { highMaps, software, compact } = props;
  const markPostReady = useCallback(() => setPostReady(true), []);
  useEffect(() => {
    const workerLimit = highMaps && navigator.hardwareConcurrency >= 8 ? 3 : 2;
    const textures = new KTX2Loader().detectSupport(gl).setWorkerLimit(workerLimit);
    const initialized = textures.init().catch(() => { /* Asset callers handle decoding failures. */ });
    setLoader(textures);
    return () => { void initialized.then(() => textures.dispose()); };
  }, [gl, highMaps]);
  useEffect(() => {
    let stopped = false;
    let source: THREE.DataTexture | null = null;
    let target: THREE.WebGLRenderTarget | null = null;
    const bind = () => {
      if (!source || stopped) return;
      const prefilter = new THREE.PMREMGenerator(gl);
      target?.dispose();
      target = prefilter.fromEquirectangular(source);
      scene.environment = target.texture;
      prefilter.dispose();
      markHeroStage('environment');
      invalidate();
    };
    new EXRLoader().load('/3d/scifi/scifi-orbital-reflections.exr', texture => {
      if (stopped) { texture.dispose(); return; }
      source = texture;
      source.mapping = THREE.EquirectangularReflectionMapping;
      bind();
    }, undefined, failHeroPreparation);
    gl.domElement.addEventListener('webglcontextrestored', bind);
    return () => {
      stopped = true;
      gl.domElement.removeEventListener('webglcontextrestored', bind);
      if (scene.environment === target?.texture) scene.environment = null;
      target?.dispose();
      source?.dispose();
    };
  }, [gl, scene, invalidate]);

  return loader && (
    <OrbitalTextureLoaderContext.Provider value={loader}>
      <Orbit {...props} loader={loader} onHeroWarmReady={markPostReady} />
      {highMaps && !software && !compact && postReady && (
        <PostEffectsBoundary>
          <EffectComposer multisampling={0} frameBufferType={THREE.HalfFloatType}>
            <Bloom mipmapBlur luminanceThreshold={1.02} intensity={0.38} />
            <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          </EffectComposer>
        </PostEffectsBoundary>
      )}
    </OrbitalTextureLoaderContext.Provider>
  );
}

function Orbit({ active, compact, software, highMaps, loader, view, onReady, onSuspend, onFailure, onHeroWarmReady }: OrbitProps & { loader: KTX2Loader; onHeroWarmReady: () => void }) {
  const { camera, gl, scene, invalidate, setDpr } = useThree();
  const worlds = useRef(new Map<Station, World>());
  const assets = useRef<ReturnType<typeof makeOrbitalStationAssets> | null>(null);
  const root = useRef<THREE.Group>(null);
  const keyLight = useRef<THREE.DirectionalLight>(null);
  const rimLight = useRef<THREE.DirectionalLight>(null);
  const nearLight = useRef<THREE.PointLight>(null);
  const ambient = useRef<THREE.HemisphereLight>(null);
  const key = useRef<BackdropKey | null>(null);
  const ready = useRef(false);
  const atlasAnnounced = useRef(false);
  const suspended = useRef(false);
  const samples = useRef({ warmup: 90, slow: 0, limited: false, telemetry: 0 });
  const brief = useRef({ step: 1, ready: false });
  const field = useRef<ReturnType<typeof createDeepSpaceField> | null>(null);
  const pathOffset = useRef(new THREE.Vector3());
  const aim = useRef(new THREE.Vector3());
  const pathAim = useRef(new THREE.Vector3());
  const worldInput = useRef({ camera: camera as THREE.PerspectiveCamera });
  const roll = useRef(0);
  const optics = useRef<'idle' | 'compiling' | 'warming' | 'ready'>('idle');
  const starWorld = useRef(new THREE.Vector3());
  const revealDolly = useRef(0);
  const sceneClock = useRef(0);
  const lastWake = useRef(0);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const warmCallbackRef = useRef(onHeroWarmReady);
  warmCallbackRef.current = onHeroWarmReady;
  useEffect(() => {
    const sky = createDeepSpaceField(compact);
    const stationAssets = makeOrbitalStationAssets(loader, invalidate);
    assets.current = stationAssets;
    const preload = () => {
      for (const station of stations.slice(1)) stationAssets.get(station);
    };
    const html = document.documentElement;
    const waitForHero = html.dataset.opening === 'pending' || html.dataset.heroRelease === 'timeout';
    let idle: number | undefined;
    let preloadScheduled = false;
    const preloadLater = () => {
      if (preloadScheduled || (waitForHero && (html.dataset.opening === 'pending' || optics.current !== 'ready'))) return;
      preloadScheduled = true;
      clearTimeout(timer);
      window.removeEventListener('vince:opening-release', preloadLater);
      if (typeof window.requestIdleCallback === 'function') idle = window.requestIdleCallback(preload, { timeout: 1400 });
      else preload();
    };
    const timer = setTimeout(preloadLater, waitForHero ? 5650 : 900);
    window.addEventListener('vince:opening-release', preloadLater, { once: true });
    scene.add(sky.group);
    field.current = sky;
    let restoreDeadline: ReturnType<typeof setTimeout> | undefined;
    let warmFrames = 0;
    const afterRender = scene.onAfterRender;
    scene.onAfterRender = (...args) => {
      afterRender.apply(scene, args);
      if (optics.current !== 'warming' || key.current !== 'hero' || gl.getRenderTarget()) return;
      document.documentElement.dataset.heroWarmupFrames = String(++warmFrames);
      if (warmFrames >= 2) {
        optics.current = 'ready';
        document.documentElement.dataset.heroLiveReady = 'true';
        try { sessionStorage.setItem('va_hero_warm', '1'); } catch { /* Storage is optional. */ }
        warmCallbackRef.current();
        invalidate();
        requestAnimationFrame(() => {
          invalidate();
          requestAnimationFrame(() => {
            invalidate();
            requestAnimationFrame(() => {
              markHeroStage('warmup');
              preloadLater();
            });
          });
        });
      } else queueMicrotask(invalidate);
    };
    const lost = (event: Event) => {
      event.preventDefault();
      suspended.current = true;
      optics.current = 'idle';
      warmFrames = 0;
      delete document.documentElement.dataset.heroLiveReady;
      onSuspend();
      clearTimeout(restoreDeadline);
      restoreDeadline = setTimeout(onFailure, 3500);
    };
    const restored = () => {
      clearTimeout(restoreDeadline);
      suspended.current = false;
      ready.current = false;
      invalidate();
    };
    gl.domElement.addEventListener('webglcontextlost', lost);
    gl.domElement.addEventListener('webglcontextrestored', restored);
    const unsubscribe = subscribeScrollStore(() => {
      if (!scrollStore.visible) return;
      lastWake.current = performance.now();
      invalidate();
    });
    const observeBrief = () => {
      const form = document.querySelector('#contact-form');
      brief.current = {
        step: Number(form?.getAttribute('data-survey-step') || 1),
        ready: Boolean(form?.hasAttribute('data-brief-ready')),
      };
      lastWake.current = performance.now();
      invalidate();
    };
    const observer = new MutationObserver(observeBrief);
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-brief-ready', 'data-survey-step'] });
    const htmlObserver = new MutationObserver(() => {
      lastWake.current = performance.now();
      invalidate();
    });
    htmlObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-immersive-portrait', 'data-webgl-wordmark', 'data-opening', 'data-motion'],
    });
    observeBrief();
    return () => {
      unsubscribe();
      observer.disconnect();
      htmlObserver.disconnect();
      clearTimeout(idleTimer.current);
      scene.onAfterRender = afterRender;
      window.removeEventListener('vince:opening-release', preloadLater);
      if (idle !== undefined) window.cancelIdleCallback(idle);
      clearTimeout(timer);
      clearTimeout(restoreDeadline);
      gl.domElement.removeEventListener('webglcontextlost', lost);
      gl.domElement.removeEventListener('webglcontextrestored', restored);
      sky.dispose();
      field.current = null;
      worlds.current.forEach(world => world.dispose());
      worlds.current.clear();
      stationAssets.dispose();
      assets.current = null;
      key.current = null;
      ready.current = false;
      atlasAnnounced.current = false;
      suspended.current = false;
      optics.current = 'idle';
      delete document.documentElement.dataset.heroLiveReady;
    };
  }, [compact, software, gl, invalidate, loader, onFailure, onSuspend, scene]);

  useEffect(() => { invalidate(); }, [invalidate, view]);

  useFrame((_, elapsed) => {
    if (!root.current || !assets.current || suspended.current || view === 'idle' || !(camera instanceof THREE.PerspectiveCamera)) return;
    const state = scrollStore;
    const caseStudy = view === 'case';
    const act = caseStudy ? 3 : state.activeAct;
    const chapter = caseStudy ? 'work' : act === 1 ? 'hero' : state.backdrop === 'hero' ? 'architecture' : state.backdrop;
    const station = stationFor[chapter];
    const index = stations.indexOf(station);
    const previous = key.current;
    const changed = previous !== chapter;
    const direct = previous === null || Math.abs(stations.indexOf(stationFor[previous]) - index) > 1;
    const heroProgress = THREE.MathUtils.smoothstep(state.actProgress, .09, .96);
    const progress = caseStudy ? .25 : chapter === 'hero' ? heroProgress : chapter === 'architecture'
      ? state.architectureProgress ?? state.backdropProgress : chapter === 'work'
        ? state.workProgress ?? state.backdropProgress : (chapter === 'arsenal' || chapter === 'services' || chapter === 'about' || chapter === 'faq')
          ? state.dossierProgress ?? state.backdropProgress : state.backdropProgress;
    const running = active && (caseStudy || state.visible && !state.paused && !state.reduced);

    if (changed) {
      key.current = chapter;
      const lastNearby = index === 0 ? 0 : Math.min(stations.length - 1, index + 1);
      for (let nearby = Math.max(0, index - 1); nearby <= lastNearby; nearby++) {
        const name = stations[nearby];
        if (worlds.current.has(name)) continue;
        const world = makeOrbitalEnvironment(name, nearby === 0, compact, highMaps, loader, assets.current, invalidate);
        world.group.position.z = -spacing * nearby;
        world.group.visible = false;
        root.current.add(world.group);
        worlds.current.set(name, world);
      }
      samples.current.slow = 0;
      if (previous === null || stationFor[previous] !== station) delete document.documentElement.dataset.liveStation;
    }
    const selectedWorld = worlds.current.get(station);
    if (!selectedWorld) return;
    const html = document.documentElement;
    if (chapter === 'hero' && optics.current !== 'ready') {
      const resources = selectedWorld.resources();
      if (resources.station === 'ready') markHeroStage('station');
      if (resources.earth === 'ready') markHeroStage('earth');
      if (optics.current === 'idle' && scene.environment && selectedWorld.status() === 'ready' &&
        html.dataset.immersivePortrait === 'ready' && html.dataset.webglWordmark === 'ready') {
        optics.current = 'compiling';
        const compiled = () => {
          if (optics.current !== 'compiling') return;
          optics.current = 'warming';
          invalidate();
        };
        const compileSync = () => {
          if (optics.current !== 'compiling') return;
          try { gl.compile(scene, camera); compiled(); }
          catch { optics.current = 'idle'; failHeroPreparation(); }
        };
        if (typeof gl.compileAsync === 'function') {
          try { void gl.compileAsync(scene, camera).then(compiled, compileSync); }
          catch { compileSync(); }
        } else compileSync();
      }
    }
    if (selectedWorld.status() === 'failed') {
      if (chapter === 'hero') queueMicrotask(onFailure);
      else {
        delete document.documentElement.dataset.liveBackdrop;
        delete document.documentElement.dataset.liveStation;
      }
      return;
    }
    if (!ready.current && selectedWorld.status() === 'ready') {
      ready.current = true;
      queueMicrotask(() => {
        onReady();
        if (chapter !== 'hero') warmCallbackRef.current();
      });
    }
    for (const [name, world] of worlds.current) {
      const nearby = stations.indexOf(name);
      world.group.visible =
        name === station ||
        (index > 0 && nearby === index - 1 && nearby > 0 && camera.position.z > -spacing * index + 12) ||
        (nearby === index + 1 && camera.position.z < -spacing * index - 2);
    }

    const delta = Math.min(elapsed, .1);
    const sceneProgress = caseStudy ? .48 : state.sceneProgress;
    const path = cameraPath.getPoint(sceneProgress, pathOffset.current);
    const targetAim = cameraAim.getPoint(sceneProgress, pathAim.current);
    const hero = chapter === 'hero';
    const flight = THREE.MathUtils.clamp((sceneProgress - ACT_STOPS[index]) /
      (ACT_STOPS[index + 1] - ACT_STOPS[index]), 0, 1);
    const targetZ = -spacing * index + 11.5 - (hero ? progress * 3.1 : flight * 8.2) + path.z;
    const dolly = hero && html.dataset.opening === 'pending' && html.dataset.openingMode !== 'reveal' ? .30 : 0;
    revealDolly.current = THREE.MathUtils.damp(revealDolly.current, dolly, 6.2, delta);
    const horizontal = compact ? .12 : .48;
    const pointerX = caseStudy ? 0 : state.pointer.x;
    const pointerY = caseStudy ? 0 : state.pointer.y;
    const targetX = (hero ? 0 : horizontal + progress * horizontal) + path.x + pointerX * (compact ? .16 : .46);
    const y = path.y + (hero ? 0 : .13 * Math.sin(progress * Math.PI)) + pointerY * (compact ? .09 : .26);
    const targetRoll = hero || compact ? 0 : Math.sin(Math.PI * state.actProgress) * (chapter === 'architecture' ? .14 : chapter === 'work' ? .07 : .06);
    const focus = document.activeElement;
    const hold = chapter === 'contact' && focus instanceof HTMLElement
      && Boolean(focus.closest('#convergence')) && focus.matches('input, select, textarea, button');
    if (direct) {
      camera.position.set(targetX, y, targetZ + revealDolly.current);
      roll.current = targetRoll;
    }
    else if (running && !hold) {
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetX, 3.8, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, y, 3.8, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetZ + revealDolly.current, 5.2, delta);
      roll.current = THREE.MathUtils.damp(roll.current, targetRoll, 3.8, delta);
    }
    // Smooth scroll-velocity FOV warp for deep orbital hyperspeed feel on hardware GPUs.
    if (!compact && !software && running && !hold) {
      const targetFov = 38 + THREE.MathUtils.clamp(Math.abs(state.scrollVelocity) / 2600, 0, 1) * 2.4;
      const nextFov = THREE.MathUtils.damp(camera.fov, targetFov, 4.6, delta);
      if (Math.abs(nextFov - camera.fov) > .015) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }
    }
    // The hero's DOM-anchored projection relies on a straight sight line.
    aim.current.set(
      hero ? camera.position.x : targetAim.x,
      hero ? camera.position.y : targetAim.y,
      camera.position.z + targetAim.z,
    );
    camera.lookAt(aim.current);
    camera.rotateZ(roll.current);
    const paletteKey = chapter === 'hero'
      ? chapterKeyColor.hero
      : chapter === 'architecture'
        ? chapterKeyColor.architecture
        : chapter === 'work'
          ? chapterKeyColor.work
          : chapter === 'contact'
            ? chapterKeyColor.contact
            : chapterKeyColor.arsenal;
    const paletteRim = chapter === 'hero'
      ? chapterRimColor.hero
      : chapter === 'architecture'
        ? chapterRimColor.architecture
        : chapter === 'work'
          ? chapterRimColor.work
          : chapter === 'contact'
            ? chapterRimColor.contact
            : chapterRimColor.arsenal;
    const colorBlend = direct || software ? 1 : Math.min(1, delta * 4.5);
    if (keyLight.current) {
      keyLight.current.position.set(camera.position.x - 6, 7, camera.position.z - 2);
      keyLight.current.target.position.set(camera.position.x, 0, camera.position.z - 10);
      keyLight.current.target.updateMatrixWorld();
      keyLight.current.color.lerp(paletteKey, colorBlend);
      const contactBoost = brief.current.ready ? 1.62 : [1.44, 1.48, 1.54, 1.62][brief.current.step] ?? 1.48;
      keyLight.current.intensity = chapter === 'hero' ? 1.32 : chapter === 'architecture' ? 1.56 : chapter === 'work' ? 1.48 : chapter === 'contact' ? contactBoost : 1.52;
    }
    if (rimLight.current) {
      rimLight.current.position.set(camera.position.x + 8, 4, camera.position.z - 15);
      rimLight.current.color.lerp(paletteRim, colorBlend);
      rimLight.current.intensity = chapter === 'hero' ? .76 : .88;
    }
    if (nearLight.current) {
      nearLight.current.position.set(camera.position.x + 1.5, camera.position.y + .6, camera.position.z - 5.5);
      nearLight.current.color.lerp(paletteKey, colorBlend);
      nearLight.current.intensity = compact || software || hero ? 0 : .85;
    }
    if (ambient.current) ambient.current.intensity = chapter === 'hero' ? .84 : 1.12;

    const controls = worldInput.current;
    controls.camera = camera;
    const activeDelta = running && !hold ? delta : 0;
    sceneClock.current += activeDelta;
    assets.current.tick(sceneClock.current);
    selectedWorld.update(progress, 0, activeDelta, controls);
    const sample = samples.current;
    if (software) scene.environmentIntensity = environmentIntensity[act - 1];
    if (running && !hold && !software) {
      scene.environmentIntensity = THREE.MathUtils.damp(scene.environmentIntensity, environmentIntensity[act - 1], 5.2, delta);
      if (sample.warmup > 0) sample.warmup--;
      else if (!sample.limited && elapsed < .26) {
        sample.slow = elapsed > .0195 ? sample.slow + 1 : 0;
        if (sample.slow >= 30) {
          sample.limited = true;
          queueMicrotask(() => setDpr([1, 1.25]));
        }
      }
    }
    field.current?.update(camera, activeDelta, caseStudy ? 0 : state.scrollVelocity, sceneProgress, act, sample.limited, gl.getPixelRatio(), caseStudy);
    if ((document.documentElement.dataset.liveStation !== station || document.documentElement.dataset.liveBackdrop !== chapter)
      && selectedWorld.status() === 'ready') {
      document.documentElement.dataset.liveBackdrop = chapter;
      document.documentElement.dataset.liveStation = station;
      if (hero && !atlasAnnounced.current) {
        atlasAnnounced.current = true;
        queueMicrotask(() => window.dispatchEvent(new Event('vince:orbital-atlas-ready')));
      }
    }
    if (sample.telemetry++ % 90 === 0) {
      const host = gl.domElement.closest<HTMLElement>('[data-immersive-canvas]');
      if (host) host.dataset.drawCalls = String(gl.info.render.calls);
    }
    const heroPreparing = chapter === 'hero' && optics.current !== 'ready' && optics.current !== 'compiling';
    if (running && !hold) {
      if (software) {
        const activeInput = Math.abs(state.scrollVelocity) > .5 || performance.now() - lastWake.current < 260;
        const delay = heroPreparing ? 28 : activeInput ? 45 : 95;
        if (!idleTimer.current) {
          idleTimer.current = setTimeout(() => { idleTimer.current = undefined; invalidate(); }, delay);
        }
      } else {
        clearTimeout(idleTimer.current);
        idleTimer.current = undefined;
        invalidate();
      }
    } else if (heroPreparing && !idleTimer.current) {
      idleTimer.current = setTimeout(() => { idleTimer.current = undefined; invalidate(); }, 40);
    }
  });

  return <>
    <hemisphereLight ref={ambient} args={['#b0c8e2', '#0b1823', 1.54]} />
    <directionalLight ref={keyLight} position={[-6, 7, 7]} color="#afdcf9" intensity={1.38} />
    <directionalLight ref={rimLight} position={[8, 4, -15]} color="#677fbd" intensity={.62} />
    <pointLight ref={nearLight} color="#7dd3fc" intensity={0} distance={22} decay={2} />
    <group ref={root} />
    {view === 'home' && <>
      <HeroWordmark starWorld={starWorld} software={software} />
      <HeroPortrait anchorSelector="[data-immersive-portrait-anchor]" active={active} software={software} onReady={invalidate} starWorld={starWorld} />
    </>}
  </>;
}

export function SceneCanvas({ view }: { view: View }) {
  const { motionEnabled, reduced, galleryOpen } = useSceneEffectsStore();
  const [visible, setVisible] = useState(true);
  const [failed, setFailed] = useState(false);
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && matchMedia('(max-width: 850px), (pointer: coarse)').matches);
  const [hardware, setHardware] = useState<Quality | null>(null);
  const isSoftware = hardware === 'software';
  const quality: Quality = isSoftware ? 'software' : compact ? 'balanced' : hardware ?? 'balanced';
  useEffect(() => {
    const narrow = matchMedia('(max-width: 850px), (pointer: coarse)');
    const visibility = () => setVisible(!document.hidden);
    setCompact(narrow.matches);
    const quality = () => setCompact(narrow.matches);
    visibility();
    narrow.addEventListener('change', quality);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      narrow.removeEventListener('change', quality);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);
  useEffect(() => () => {
    delete document.documentElement.dataset.immersiveScene;
    delete document.documentElement.dataset.immersivePortrait;
    delete document.documentElement.dataset.liveBackdrop;
    delete document.documentElement.dataset.liveStation;
    delete document.documentElement.dataset.heroLiveReady;
  }, []);
  const onReady = useCallback(() => {
    document.documentElement.dataset.immersiveScene = 'ready';
  }, []);
  const onSuspend = useCallback(() => {
    document.documentElement.dataset.immersiveScene = 'fallback';
    delete document.documentElement.dataset.liveBackdrop;
    delete document.documentElement.dataset.liveStation;
  }, []);
  const onFailure = useCallback(() => {
    setFailed(true);
    onSuspend();
    failHeroPreparation();
    document.documentElement.dataset.immersivePortrait = 'fallback';
    reportPortraitPrepared();
  }, [onSuspend]);
  if (failed || reduced) return null;
  const running = visible && !galleryOpen && motionEnabled && view !== 'idle';
  return <div className="immersive-scene-canvas" data-immersive-canvas data-3d-quality={quality} aria-hidden="true" style={{ position: 'fixed', inset: 0, zIndex: 2, pointerEvents: 'none' }}>
    <SceneBoundary onFailure={onFailure}><Canvas
      dpr={isSoftware ? [0.7, 0.8] : [1, compact ? 1.5 : 2]}
      camera={{ position: [0, .15, 11.5], fov: 38, near: .1, far: 260 }}
      frameloop={running ? 'demand' : 'never'}
      gl={{ alpha: false, antialias: !compact && !isSoftware, powerPreference: 'high-performance', stencil: false }}
      fallback={null}
      onCreated={({ gl }) => {
        gl.setClearColor('#04060b');
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.14;
        gl.outputColorSpace = THREE.SRGBColorSpace;
        setHardware(rendererQuality(gl));
      }}
    >
      {hardware && <SharedOrbit key={quality} active={running} software={isSoftware} compact={quality === 'balanced' || isSoftware}
        highMaps={quality === 'high' || quality === 'ultra'} view={view} onReady={onReady} onSuspend={onSuspend} onFailure={onFailure} />}
    </Canvas></SceneBoundary>
  </div>;
}

