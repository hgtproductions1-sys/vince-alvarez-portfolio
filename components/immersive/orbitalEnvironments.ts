import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { createOrbitalEarth } from './orbitalEarth';
import type { Station } from '@/lib/orbital-stations';
import type { makeOrbitalStationAssets } from './orbitalStationAssets';

type XYZ = [number, number, number];
type SceneControls = { camera: THREE.PerspectiveCamera };
type World = {
  group: THREE.Group;
  update: (progress: number, selection: number, delta: number, controls: SceneControls) => void;
  resources: () => { station: 'loading' | 'ready' | 'failed'; earth?: 'loading' | 'ready' | 'failed' };
  status: () => 'loading' | 'ready' | 'failed';
  dispose: () => void;
};

const material = (color: string, metalness = .35, roughness = .66) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness });
const light = (color: string) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
const activeWorlds = new WeakSet<THREE.Group>();
const TEXTURE_SLOTS = ['map', 'aoMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'normalMap', 'clearcoatNormalMap'] as const;

const shaftVertexShader = [
  'varying vec2 vUv;',
  'varying vec3 vNormalView;',
  'varying vec3 vViewDir;',
  'void main() {',
  '  vUv = uv;',
  '  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);',
  '  vNormalView = normalize(normalMatrix * normal);',
  '  vViewDir = normalize(-mvPosition.xyz);',
  '  gl_Position = projectionMatrix * mvPosition;',
  '}',
].join('\n');

const shaftFragmentShader = [
  'uniform vec3 uColor;',
  'uniform float uIntensity;',
  'uniform float uTime;',
  'varying vec2 vUv;',
  'varying vec3 vNormalView;',
  'varying vec3 vViewDir;',
  'void main() {',
  '  float across = 1.0 - smoothstep(0.0, 0.5, abs(vUv.x - 0.5));',
  '  across = pow(across, 1.75);',
  '  float along = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.32, 1.0, vUv.y));',
  '  float facing = smoothstep(0.08, 0.55, abs(dot(normalize(vNormalView), normalize(vViewDir))));',
  '  float caustic = 0.82 + 0.18 * sin(uTime * 1.15 + vUv.y * 9.0 + vUv.x * 6.0);',
  '  float dustBands = 0.86 + 0.14 * cos(uTime * 0.65 - vUv.y * 14.0);',
  '  float alpha = across * along * facing * uIntensity * caustic * dustBands;',
  '  if (alpha < 0.002) discard;',
  '  gl_FragColor = vec4(uColor * alpha, alpha);',
  '}',
].join('\n');

const beaconVertexShader = [
  'varying vec2 vUv;',
  'void main() {',
  '  vUv = uv;',
  '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
  '}',
].join('\n');

const beaconFragmentShader = [
  'uniform vec3 uColor;',
  'uniform float uTime;',
  'uniform float uPhase;',
  'varying vec2 vUv;',
  'void main() {',
  '  vec2 d = (vUv - 0.5) * 2.0;',
  '  float core = exp(-dot(d * vec2(1.4, 2.2), d * vec2(1.4, 2.2)) * 11.0);',
  '  float streak = exp(-abs(d.y) * 9.5) * (1.0 - smoothstep(0.1, 1.0, abs(d.x)));',
  '  float pulse = 0.62 + 0.38 * sin(uTime * 2.2 + uPhase);',
  '  float alpha = clamp((core * 0.9 + streak * 0.42) * pulse, 0.0, 1.0);',
  '  if (alpha < 0.003) discard;',
  '  gl_FragColor = vec4((uColor * streak * 0.9 + vec3(0.92, 0.98, 1.0) * core) * alpha, alpha);',
  '}',
].join('\n');

function disposeGeometry(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse(object => {
    if (!('geometry' in object)) return;
    const renderable = object as THREE.Mesh;
    if (renderable.geometry) geometries.add(renderable.geometry);
    for (const item of Array.isArray(renderable.material) ? renderable.material : [renderable.material]) {
      if (!item) continue;
      materials.add(item);
      const record = item as unknown as Record<string, unknown>;
      for (const slot of TEXTURE_SLOTS) {
        const tex = record[slot];
        if (tex instanceof THREE.Texture) textures.add(tex);
      }
    }
  });
  geometries.forEach(item => item.dispose());
  materials.forEach(item => item.dispose());
  textures.forEach(item => item.dispose());
}

function stationAccentColor(station: Station) {
  if (station === '03_orbital_gallery_chamber') return '#818cf8';
  if (station === '04_telemetry_bridge_bay') return '#f59e0b';
  if (station === '05_uplink_observation_deck') return '#34d399';
  return '#38bdf8';
}

function createStationLightShafts(station: Station, compact: boolean) {
  const holder = new THREE.Group();
  holder.name = 'Volumetric light shafts';
  const warm = station === '04_telemetry_bridge_bay';
  const heroStation = station === '01_orbital_horizon_bay';
  const color = new THREE.Color(stationAccentColor(station));
  const baseIntensity = heroStation ? 0 : compact ? .068 : warm ? .122 : .134;
  const uniforms = {
    uColor: { value: color },
    uIntensity: { value: baseIntensity },
    uTime: { value: 0 },
  };
  const shader = new THREE.ShaderMaterial({
    vertexShader: shaftVertexShader,
    fragmentShader: shaftFragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const planeGeo = new THREE.PlaneGeometry(3.4, 11.5);
  const placements: { pos: XYZ; rot: XYZ; scale: number }[] = compact
    ? [{ pos: [-1.8, 2.6, -7.2], rot: [.16, .34, -.28], scale: 1 }]
    : [
        { pos: [-2.1, 2.8, -6.4], rot: [.18, .38, -.28], scale: 1 },
        { pos: [-2.1, 2.8, -6.4], rot: [.18, -.42, -.28], scale: .92 },
        { pos: [2.35, 2.5, -11.8], rot: [.14, -.32, .24], scale: .88 },
      ];
  for (const spec of placements) {
    const beam = new THREE.Mesh(planeGeo, shader);
    beam.position.set(...spec.pos);
    beam.rotation.set(...spec.rot);
    beam.scale.setScalar(spec.scale);
    beam.renderOrder = -2;
    holder.add(beam);
  }
  let clock = 0;
  return {
    group: holder,
    update(progress: number, delta: number) {
      clock += delta;
      uniforms.uTime.value = clock;
      uniforms.uIntensity.value = baseIntensity * (.88 + .12 * Math.sin(progress * Math.PI));
    },
    dispose() {
      holder.removeFromParent();
      planeGeo.dispose();
      shader.dispose();
    },
  };
}

function createAnamorphicBeacons(station: Station, compact: boolean) {
  const holder = new THREE.Group();
  holder.name = 'Anamorphic docking beacons';
  const color = new THREE.Color(stationAccentColor(station));
  const geo = new THREE.PlaneGeometry(1.55, .28);
  const specs: { pos: XYZ; phase: number; scale: number }[] = compact
    ? [{ pos: [2.1, 1.25, -8.5], phase: 0, scale: .75 }]
    : [
        { pos: [-2.85, 1.48, -7.6], phase: .2, scale: .86 },
        { pos: [2.95, 1.32, -9.8], phase: 2.1, scale: 1.02 },
        { pos: [0.65, -1.18, -11.4], phase: 4.0, scale: .82 },
      ];
  const entries = specs.map(spec => {
    const uniforms = {
      uColor: { value: color },
      uTime: { value: 0 },
      uPhase: { value: spec.phase },
    };
    const mat = new THREE.ShaderMaterial({
      vertexShader: beaconVertexShader,
      fragmentShader: beaconFragmentShader,
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...spec.pos);
    mesh.scale.setScalar(spec.scale);
    mesh.renderOrder = -1;
    holder.add(mesh);
    return { uniforms, mat };
  });
  let clock = 0;
  return {
    group: holder,
    update(delta: number) {
      clock += delta;
      for (const entry of entries) entry.uniforms.uTime.value = clock;
    },
    dispose() {
      holder.removeFromParent();
      geo.dispose();
      for (const entry of entries) entry.mat.dispose();
    },
  };
}

function installModel(world: THREE.Group, placeholder: THREE.Group, name: string, invalidate: () => void) {
  new GLTFLoader().load('/world/forma/' + name + '.glb', ({ scene }) => {
    if (!activeWorlds.has(world)) {
      disposeGeometry(scene);
      return;
    }
    for (const child of placeholder.children) child.visible = false;
    placeholder.add(scene);
    invalidate();
  }, undefined, () => {});
}

function mesh(group: THREE.Object3D, geometry: THREE.BufferGeometry, surface: THREE.Material, position: XYZ) {
  const object = new THREE.Mesh(geometry, surface);
  object.position.set(...position);
  group.add(object);
  return object;
}

function box(group: THREE.Object3D, surface: THREE.Material, size: XYZ, position: XYZ) {
  return mesh(group, new THREE.BoxGeometry(...size), surface, position);
}

function body(group: THREE.Object3D, name: string, position: XYZ) {
  const child = new THREE.Group();
  child.name = name;
  child.position.set(...position);
  group.add(child);
  return child;
}

function ship(root: THREE.Object3D, position: XYZ) {
  const craft = body(root, 'Survey transport', position);
  const hull = material('#263d4d', .68, .4);
  const edge = material('#0b1924', .46);
  const glow = light('#369dc5');
  const top = mesh(craft, new THREE.ConeGeometry(.63, 2.55, 4), hull, [0, 0, -.2]);
  top.rotation.x = -Math.PI / 2;
  top.scale.set(1, 1, .37);
  for (const side of [-1, 1]) {
    const pod = box(craft, edge, [.23, .18, 1.48], [side * .51, -.11, .33]);
    pod.rotation.y = side * .11;
    mesh(craft, new THREE.CircleGeometry(.085, 12), glow, [side * .51, -.105, 1.08]);
    box(craft, hull, [.6, .055, .72], [side * .45, -.1, .33]).rotation.y = side * .22;
  }
  box(craft, light('#86bac9'), [.15, .035, .22], [0, .14, -.55]);
  craft.rotation.set(.13, -.65, .12);
  return craft;
}

function orbital(group: THREE.Group, compact: boolean, highMaps: boolean, loader: KTX2Loader, invalidate: () => void) {
  const earth = createOrbitalEarth(group, loader, compact, highMaps, invalidate);

  const asteroids = body(group, 'Peripheral asteroids', [0, 0, 0]);
  const stone = material('#2b3542', .08, .94);
  const rocks: THREE.Mesh[] = [];
  const positionsOfRocks: XYZ[] = compact
    ? [[4.25, 3.8, -11], [-4.7, 1.1, -14]]
    : [[12, 2.9, -18], [13.4, 1.9, -23], [-14.3, 4.4, -22], [9, 5.4, -25], [-15, -.8, -20], [14.6, 4.5, -28]];
  positionsOfRocks.forEach((position, index) => {
    const rock = mesh(asteroids, new THREE.DodecahedronGeometry(.075 + index * .025, index % 2), stone, position);
    rock.rotation.set(index * .69, index * .35, index * -1.8);
    rock.scale.set(1.55, .73, 1);
    rocks.push(rock);
  });
  if (!compact) {
    new GLTFLoader().load('/world/forma/orbit-asteroids.glb', ({ scene }) => {
      if (activeWorlds.has(group)) {
        const variants: THREE.BufferGeometry[] = [];
        scene.traverse(object => {
          if (object instanceof THREE.Mesh) variants.push(object.geometry);
        });
        if (variants.length > 0) {
          rocks.forEach((rock, index) => {
            rock.geometry.dispose();
            const g = variants[index % variants.length].clone();
            g.center();
            rock.geometry = g;
            rock.scale.multiplyScalar((.075 + index * .025) / .55);
          });
          invalidate();
        }
      }
      disposeGeometry(scene);
    }, undefined, () => {});
  }
  const transport = compact ? null : ship(group, [10.5, 2.75, -13]);
  if (transport) {
    transport.scale.setScalar(.46);
    installModel(group, transport, 'orbit-transport', invalidate);
  }
  const relayDrone = compact ? null : body(group, 'Orbital relay drone', [-9.8, 3.8, -16]);
  let droneClock = 0;
  if (relayDrone) {
    relayDrone.scale.setScalar(.54);
    relayDrone.rotation.set(.18, .54, -.12);
    new GLTFLoader().load('/world/forma/orbital-relay-drone.glb', ({ scene }) => {
      if (!activeWorlds.has(group)) {
        disposeGeometry(scene);
        return;
      }
      scene.traverse(object => {
        if (!(object instanceof THREE.Mesh)) return;
        for (const mat of Array.isArray(object.material) ? object.material : [object.material]) {
          if (mat instanceof THREE.MeshStandardMaterial) {
            mat.emissiveIntensity = 1.45;
            mat.envMapIntensity = .95;
          }
        }
      });
      relayDrone.add(scene);
      invalidate();
    }, undefined, () => {});
  }
  const update = (progress: number, _selection: number, delta: number, controls: SceneControls) => {
    earth.update(progress, delta, controls.camera);
    rocks.forEach((rock, index) => { rock.rotation.z = index * -1.8 + progress * .36; });
    if (transport) {
      transport.visible = progress > .08;
      transport.position.x = 10.5 - progress * 5.7;
      transport.position.y = 2.75 + progress * .75;
    }
    if (relayDrone) {
      droneClock += delta;
      relayDrone.position.x = -9.8 + progress * 2.6;
      relayDrone.position.y = 3.8 - progress * .45 + Math.sin(droneClock * .75) * .14;
      relayDrone.rotation.y = .54 + droneClock * .22 + progress * .45;
      relayDrone.rotation.z = -.12 + Math.cos(droneClock * .52) * .06;
    }
  };
  return { update, status: earth.status, disposeAssets: earth.dispose };
}

function createStationHoloRings(station: Station, compact: boolean) {
  if (compact) return null;
  const holder = new THREE.Group();
  holder.name = 'Station holographic gyro';
  const offsetX = station === '02_systems_bulkhead_corridor'
    ? 1.15
    : station === '03_orbital_gallery_chamber'
      ? -.95
      : station === '04_telemetry_bridge_bay'
        ? 1.15
        : -.8;
  holder.position.set(offsetX, .52, -8.8);
  const accent = stationAccentColor(station);
  const outerGeo = new THREE.TorusGeometry(2.4, .016, 6, 72);
  const midGeo = new THREE.TorusGeometry(1.95, .011, 6, 64);
  const innerGeo = new THREE.TorusGeometry(1.5, .012, 6, 56);
  const tickGeo = new THREE.BoxGeometry(.025, .12, .02);
  const outerMat = new THREE.MeshBasicMaterial({
    color: accent,
    transparent: true,
    opacity: .24,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const midMat = new THREE.MeshBasicMaterial({
    color: '#bae6fd',
    transparent: true,
    opacity: .18,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const innerMat = new THREE.MeshBasicMaterial({
    color: '#7dd3fc',
    transparent: true,
    opacity: .28,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const outer = new THREE.Mesh(outerGeo, outerMat);
  outer.rotation.set(.92, -.35, 0);
  const mid = new THREE.Mesh(midGeo, midMat);
  mid.rotation.set(.38, .62, .22);
  const inner = new THREE.Mesh(innerGeo, innerMat);
  inner.rotation.set(-.64, .48, 0);
  const tickMarks = new THREE.InstancedMesh(tickGeo, midMat, 24);
  const pose = new THREE.Object3D();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    pose.position.set(Math.cos(a) * 2.48, Math.sin(a) * 2.48, 0);
    pose.rotation.z = a - Math.PI / 2;
    pose.scale.y = i % 6 === 0 ? 1.5 : .65;
    pose.updateMatrix();
    tickMarks.setMatrixAt(i, pose.matrix);
  }
  outer.add(tickMarks);
  holder.add(outer, mid, inner);
  let clock = 0;
  return {
    group: holder,
    update(progress: number, delta: number) {
      clock += delta;
      outer.rotation.z = clock * .16 + progress * Math.PI * .75;
      mid.rotation.y = .62 + clock * .21 - progress * Math.PI * .5;
      inner.rotation.z = -clock * .24 - progress * Math.PI;
      inner.rotation.x = -.64 + Math.sin(clock * .45) * .12;
    },
    dispose() {
      holder.removeFromParent();
      outerGeo.dispose();
      midGeo.dispose();
      innerGeo.dispose();
      tickGeo.dispose();
      outerMat.dispose();
      midMat.dispose();
      innerMat.dispose();
    },
  };
}

function createStationTraffic(world: THREE.Group, station: Station, compact: boolean, invalidate: () => void) {
  if (compact || station === '04_telemetry_bridge_bay') return null;
  const craft = body(world, 'Exterior bay orbital silhouette', [3.6, .65, -18.5]);
  craft.scale.setScalar(.36);
  craft.rotation.set(.12, -.48, .08);
  const modelUrl = station === '03_orbital_gallery_chamber' ? '/world/forma/orbit-station.glb' : '/world/forma/orbital-relay-drone.glb';
  new GLTFLoader().load(modelUrl, ({ scene }) => {
    if (!activeWorlds.has(world)) {
      disposeGeometry(scene);
      return;
    }
    scene.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      for (const mat of Array.isArray(object.material) ? object.material : [object.material]) {
        if (mat instanceof THREE.MeshStandardMaterial) {
          mat.emissiveIntensity = 1.4;
          mat.envMapIntensity = .95;
        }
      }
    });
    craft.add(scene);
    invalidate();
  }, undefined, () => {});
  let clock = 0;
  return {
    update(progress: number, delta: number) {
      clock += delta;
      craft.position.x = 3.8 - progress * 4.4 + Math.sin(clock * .32) * .25;
      craft.position.y = .62 + Math.cos(clock * .48) * .16;
      craft.rotation.y = -.48 + clock * .18 + progress * .35;
    },
    dispose() {
      craft.removeFromParent();
      disposeGeometry(craft);
    },
  };
}

export function makeOrbitalEnvironment(station: Station, hero: boolean, compact: boolean, highMaps: boolean, loader: KTX2Loader, assets: ReturnType<typeof makeOrbitalStationAssets>, invalidate: () => void): World {
  const group = new THREE.Group();
  group.name = 'Orbital studio / ' + station;
  if (hero) {
    activeWorlds.add(group);
    const orbit = orbital(group, compact, highMaps, loader, invalidate);
    return {
      group,
      update: orbit.update,
      resources: () => ({ station: 'ready', earth: orbit.status() }),
      status: () => orbit.status(),
      dispose() {
        activeWorlds.delete(group);
        orbit.disposeAssets();
        disposeGeometry(group);
        group.removeFromParent();
      },
    };
  }
  activeWorlds.add(group);
  const module = assets.get(station);
  group.add(module.group);
  const lightShafts = createStationLightShafts(station, compact);
  group.add(lightShafts.group);
  const beacons = createAnamorphicBeacons(station, compact);
  group.add(beacons.group);
  const holoRings = createStationHoloRings(station, compact);
  if (holoRings) group.add(holoRings.group);
  const traffic = createStationTraffic(group, station, compact, invalidate);
  return {
    group,
    update: (progress, _selection, delta) => {
      lightShafts.update(progress, delta);
      beacons.update(delta);
      holoRings?.update(progress, delta);
      traffic?.update(progress, delta);
    },
    resources: () => ({ station: module.state }),
    status: () => module.state,
    dispose() {
      activeWorlds.delete(group);
      module.group.removeFromParent();
      lightShafts.dispose();
      beacons.dispose();
      holoRings?.dispose();
      traffic?.dispose();
      group.removeFromParent();
    },
  };
}
