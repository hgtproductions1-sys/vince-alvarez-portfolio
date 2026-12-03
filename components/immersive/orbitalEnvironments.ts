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
  '  across = pow(across, 1.85);',
  '  float along = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.32, 1.0, vUv.y));',
  '  float facing = smoothstep(0.08, 0.55, abs(dot(normalize(vNormalView), normalize(vViewDir))));',
  '  float shimmer = 0.92 + 0.08 * sin(uTime * 0.9 + vUv.y * 5.0);',
  '  float alpha = across * along * facing * uIntensity * shimmer;',
  '  if (alpha < 0.002) discard;',
  '  gl_FragColor = vec4(uColor * alpha, alpha);',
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

function createStationLightShafts(station: Station, compact: boolean) {
  const holder = new THREE.Group();
  holder.name = 'Volumetric light shafts';
  const warm = station === '04_telemetry_bridge_bay';
  const color = new THREE.Color(warm ? '#f59e0b' : '#38bdf8');
  const baseIntensity = compact ? .052 : warm ? .086 : .094;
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
        { pos: [2.35, 2.5, -11.8], rot: [.14, -.32, .24], scale: .86 },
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

function installModel(world: THREE.Group, placeholder: THREE.Group, name: string, invalidate: () => void) {
  new GLTFLoader().load('/world/blender/' + name + '.glb', ({ scene }) => {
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
    new GLTFLoader().load('/world/blender/orbit-asteroids.glb', ({ scene }) => {
      if (activeWorlds.has(group)) {
        const variants: THREE.BufferGeometry[] = [];
        scene.traverse(object => {
          if (object instanceof THREE.Mesh) variants.push(object.geometry);
        });
        if (variants.length > 0) {
          rocks.forEach((rock, index) => {
            rock.geometry.dispose();
            rock.geometry = variants[index % variants.length].clone();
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
  const relayDrone = compact ? null : body(group, 'Orbital relay drone', [-8.6, 2.35, -14.5]);
  let droneClock = 0;
  if (relayDrone) {
    relayDrone.scale.setScalar(.58);
    relayDrone.rotation.set(.18, .54, -.12);
    new GLTFLoader().load('/3d/scifi/orbital-relay-drone.gltf', ({ scene }) => {
      if (!activeWorlds.has(group)) {
        disposeGeometry(scene);
        return;
      }
      scene.traverse(object => {
        if (!(object instanceof THREE.Mesh)) return;
        for (const mat of Array.isArray(object.material) ? object.material : [object.material]) {
          if (mat instanceof THREE.MeshStandardMaterial) {
            mat.emissiveIntensity = 1.35;
            mat.envMapIntensity = .85;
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
      transport.visible = progress > .12;
      transport.position.x = 10.5 - progress * 5.7;
      transport.position.y = 2.75 + progress * .75;
    }
    if (relayDrone) {
      droneClock += delta;
      relayDrone.position.x = -8.6 + progress * 2.4;
      relayDrone.position.y = 2.35 - progress * .35 + Math.sin(droneClock * .75) * .14;
      relayDrone.rotation.y = .54 + droneClock * .22 + progress * .45;
      relayDrone.rotation.z = -.12 + Math.cos(droneClock * .52) * .06;
    }
  };
  return { update, status: earth.status, disposeAssets: earth.dispose };
}

function createStationHoloRings(station: Station, compact: boolean) {
  if (compact || (station !== '04_telemetry_bridge_bay' && station !== '05_uplink_observation_deck')) {
    return null;
  }
  const holder = new THREE.Group();
  holder.name = 'Station holographic gyro';
  holder.position.set(station === '05_uplink_observation_deck' ? -.8 : 1.15, .55, -8.5);
  const outerGeo = new THREE.TorusGeometry(2.35, .016, 6, 72);
  const innerGeo = new THREE.TorusGeometry(1.55, .012, 6, 56);
  const outerMat = new THREE.MeshBasicMaterial({
    color: station === '05_uplink_observation_deck' ? '#38bdf8' : '#f59e0b',
    transparent: true,
    opacity: .22,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const innerMat = new THREE.MeshBasicMaterial({
    color: '#7dd3fc',
    transparent: true,
    opacity: .26,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const outer = new THREE.Mesh(outerGeo, outerMat);
  outer.rotation.set(.92, -.35, 0);
  const inner = new THREE.Mesh(innerGeo, innerMat);
  inner.rotation.set(-.64, .48, 0);
  holder.add(outer, inner);
  let clock = 0;
  return {
    group: holder,
    update(progress: number, delta: number) {
      clock += delta;
      outer.rotation.z = clock * .16 + progress * Math.PI * .75;
      inner.rotation.z = -clock * .24 - progress * Math.PI;
      inner.rotation.x = -.64 + Math.sin(clock * .45) * .12;
    },
    dispose() {
      holder.removeFromParent();
      outerGeo.dispose();
      innerGeo.dispose();
      outerMat.dispose();
      innerMat.dispose();
    },
  };
}

export function makeOrbitalEnvironment(station: Station, hero: boolean, compact: boolean, highMaps: boolean, loader: KTX2Loader, assets: ReturnType<typeof makeOrbitalStationAssets>, invalidate: () => void): World {
  const group = new THREE.Group();
  group.name = 'Orbital studio / ' + station;
  if (hero) {
    activeWorlds.add(group);
    const earth = createOrbitalEarth(group, loader, compact, highMaps, invalidate);
    return {
      group,
      update: (progress, _selection, delta, controls) => {
        earth.update(progress, delta, controls.camera);
      },
      resources: () => ({ station: 'ready', earth: earth.status() }),
      status: () => earth.status(),
      dispose() {
        activeWorlds.delete(group);
        earth.dispose();
        group.removeFromParent();
      },
    };
  }
  activeWorlds.add(group);
  const module = assets.get(station);
  group.add(module.group);
  const lightShafts = createStationLightShafts(station, compact);
  group.add(lightShafts.group);
  const holoRings = createStationHoloRings(station, compact);
  if (holoRings) group.add(holoRings.group);
  return {
    group,
    update: (progress, _selection, delta) => {
      lightShafts.update(progress, delta);
      holoRings?.update(progress, delta);
    },
    resources: () => ({ station: module.state }),
    status: () => module.state,
    dispose() {
      activeWorlds.delete(group);
      module.group.removeFromParent();
      lightShafts.dispose();
      holoRings?.dispose();
      group.removeFromParent();
    },
  };
}
