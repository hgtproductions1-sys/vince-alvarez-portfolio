import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { stationFiles, type Station } from '@/lib/orbital-stations';

export function makeOrbitalStationAssets(textures: KTX2Loader, invalidate: () => void) {
  const draco = new DRACOLoader().setWorkerLimit(1);
  const models = new GLTFLoader().setDRACOLoader(draco);
  const assets = new Map<Station, { group: THREE.Group; state: 'loading' | 'ready' | 'failed' }>();
  const resources: { dispose(): void }[] = [];
  let hullNormalPromise: Promise<THREE.Texture | null> | null = null;
  let stopped = false;

  const loadHullNormal = () => {
    if (hullNormalPromise) return hullNormalPromise;
    hullNormalPromise = fetch(stationFiles + 'machined-hull-detail.json')
      .then(response => (response.ok ? response.json() : null))
      .then((pack: { normalDataUri?: string } | null) => {
        if (!pack?.normalDataUri || stopped) return null;
        return new Promise<THREE.Texture | null>(resolve => {
          new THREE.TextureLoader().load(
            pack.normalDataUri!,
            texture => {
              if (stopped) {
                texture.dispose();
                resolve(null);
                return;
              }
              texture.colorSpace = THREE.NoColorSpace;
              texture.wrapS = THREE.RepeatWrapping;
              texture.wrapT = THREE.RepeatWrapping;
              texture.repeat.set(14, 14);
              texture.anisotropy = 4;
              resources.push(texture);
              resolve(texture);
            },
            undefined,
            () => resolve(null),
          );
        });
      })
      .catch(() => null);
    return hullNormalPromise;
  };

  function get(station: Station) {
    const previous = assets.get(station);
    if (previous) return previous;
    const group = new THREE.Group();
    group.name = station;
    const asset: NonNullable<ReturnType<typeof assets.get>> = { group, state: 'loading' };
    assets.set(station, asset);
    const base = stationFiles + station;
    Promise.allSettled([
      models.loadAsync(base + '.glb'),
      textures.loadAsync(base + '-light.ktx2'),
      textures.loadAsync(base + '-ao.ktx2'),
      textures.loadAsync(base + '-rough.ktx2'),
      loadHullNormal(),
    ]).then(([model, baked, ao, roughness, detailNormal]) => {
      if (model.status === 'fulfilled') {
        model.value.scene.traverse(object => {
          if (!(object instanceof THREE.Mesh)) return;
          resources.push(object.geometry);
          for (const material of Array.isArray(object.material) ? object.material : [object.material]) resources.push(material);
        });
      }
      for (const map of [baked, ao, roughness]) if (map.status === 'fulfilled') resources.push(map.value);
      if (stopped) {
        resources.splice(0).forEach(resource => resource.dispose());
        return;
      }
      if (model.status !== 'fulfilled' || baked.status !== 'fulfilled') {
        asset.state = 'failed';
        invalidate();
        return;
      }
      baked.value.colorSpace = THREE.SRGBColorSpace;
      baked.value.channel = 0;
      baked.value.anisotropy = 4;
      const aoTexture = ao.status === 'fulfilled' ? ao.value : null;
      if (aoTexture) {
        aoTexture.channel = 0;
        aoTexture.anisotropy = 4;
      }
      const roughnessTexture = roughness.status === 'fulfilled' ? roughness.value : null;
      if (roughnessTexture) {
        roughnessTexture.channel = 0;
        roughnessTexture.anisotropy = 4;
      }
      const normalTexture = detailNormal.status === 'fulfilled' ? detailNormal.value : null;

      const material = new THREE.MeshPhysicalMaterial({
        color: '#cddcf0',
        map: baked.value,
        metalness: .86,
        roughness: .36,
        envMapIntensity: .62,
        clearcoat: .22,
        clearcoatRoughness: .28,
        emissive: '#ffffff',
        emissiveMap: baked.value,
        emissiveIntensity: .56,
        roughnessMap: roughnessTexture,
        aoMap: aoTexture,
        aoMapIntensity: .92,
        normalMap: normalTexture,
        normalScale: new THREE.Vector2(.18, .18),
      });
      material.customProgramCacheKey = () => 'orbital-station-aerial-v2';
      material.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <tonemapping_fragment>',
          [
            'float stationAerial = smoothstep(16.0, 45.0, vViewPosition.z) * 0.42;',
            'gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.004, 0.010, 0.024), stationAerial);',
            '#include <tonemapping_fragment>',
          ].join('\n'),
        );
      };
      resources.push(material);
      const geometry = model.value.scene;
      geometry.traverse(object => {
        if (object instanceof THREE.Mesh) object.material = material;
      });
      group.add(geometry);
      asset.state = 'ready';
      invalidate();
    });
    return asset;
  }

  return {
    get,
    dispose() {
      stopped = true;
      hullNormalPromise = null;
      draco.dispose();
      assets.forEach(asset => asset.group.removeFromParent());
      assets.clear();
      resources.splice(0).forEach(resource => resource.dispose());
    },
  };
}
