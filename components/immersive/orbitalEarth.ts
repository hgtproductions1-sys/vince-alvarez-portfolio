import * as THREE from 'three';
import type { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

type EarthStatus = 'loading' | 'ready' | 'failed';
const atlasNames = ['day', 'night', 'clouds', 'normal', 'roughness'] as const;
const longitude = THREE.MathUtils.degToRad(123.1948);
const latitude = THREE.MathUtils.degToRad(13.6218);

const surfaceVertex = /* glsl */ `
  varying vec2 atlasUv;
  varying vec3 radialNormal;
  varying vec3 tangent;
  varying vec3 eye;
  void main() {
    atlasUv = uv;
    radialNormal = normalize(normalMatrix * normal);
    float angle = uv.x * 6.2831853;
    tangent = normalize(normalMatrix * vec3(sin(angle), 0., cos(angle)));
    vec4 view = modelViewMatrix * vec4(position, 1.);
    eye = -view.xyz;
    gl_Position = projectionMatrix * view;
  }
`;

const surfaceFragment = /* glsl */ `
  uniform sampler2D uDay;
  uniform sampler2D uNight;
  uniform sampler2D uClouds;
  uniform sampler2D uNormal;
  uniform sampler2D uRoughness;
  uniform bool uFullAtlas;
  uniform float uHandset;
  uniform vec3 uSun;
  uniform float uCloudShift;
  varying vec2 atlasUv;
  varying vec3 radialNormal;
  varying vec3 tangent;
  varying vec3 eye;
  void main() {
    vec3 radial = normalize(radialNormal);
    vec3 east = normalize(tangent - radial * dot(radial, tangent));
    vec3 north = normalize(cross(radial, east));
    vec3 n = radial;
    vec3 albedo = texture2D(uDay, atlasUv).rgb;
    float water = smoothstep(.001, .052, albedo.b - albedo.r);
    float roughness = mix(.82, .16, water);
    if (uFullAtlas) {
      vec3 detail = texture2D(uNormal, atlasUv).xyz * 2. - 1.;
      n = normalize(radial * max(.35, detail.z) + .34 * (east * detail.x + north * detail.y));
      roughness = clamp(texture2D(uRoughness, atlasUv).r, .16, .82);
      water = 1. - smoothstep(.22, .63, roughness);
    }
    vec3 view = normalize(eye);
    float facing = max(0., dot(radial, view));
    float incidence = dot(radial, uSun);
    float daylight = smoothstep(-.08, .2, incidence);
    vec2 shadowOffset = vec2(dot(east, uSun) * .5, dot(north, uSun)) * .0027;
    float clouds = smoothstep(.18, .77, texture2D(uClouds, atlasUv + shadowOffset + vec2(uCloudShift, 0.)).r);
    float diffuse = (.044 * daylight + .82 * max(0., dot(n, uSun))) * (1. - clouds * .36);
    vec3 darkness = vec3(.00014, .00034, .00072);
    vec3 color = darkness + albedo * diffuse * vec3(.74, .85, 1.03) * (1. + .16 * uHandset);
    vec3 night = texture2D(uNight, atlasUv).rgb;
    float cities = max(max(night.r, night.g), night.b);
    float cityMask = smoothstep(.005, .058, cities);
    color += vec3(1., .52, .21) * pow(cities, .83) * cityMask * (1.92 + .18 * uHandset)
      * (1. - smoothstep(-.14, .06, incidence));
    float glint = pow(max(dot(n, normalize(uSun + view)), 0.), 6.2 / (roughness * roughness));
    color += vec3(.42, .66, .92) * glint * water * (1. - clouds) * diffuse * .36;
    float limb = pow(1. - facing, 4.6);
    float twilight = exp(-88. * pow(incidence - .02, 2.));
    color += limb * (vec3(.038, .27, .76) * daylight + vec3(.26, .084, .018) * twilight * .50) * (1. + .30 * uHandset);
    gl_FragColor = vec4(color, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const cloudFragment = /* glsl */ `
  uniform sampler2D uClouds;
  uniform vec3 uSun;
  uniform float uCloudShift;
  varying vec2 atlasUv;
  varying vec3 radialNormal;
  varying vec3 eye;
  void main() {
    vec3 n = normalize(radialNormal);
    float incidence = dot(n, uSun);
    float facing = max(0., dot(n, normalize(eye)));
    float cloud = texture2D(uClouds, atlasUv + vec2(uCloudShift, 0.)).r;
    float density = pow(max(0., cloud - .1), 1.08);
    float sunlit = smoothstep(-.22, .57, incidence);
    float twilight = exp(-75. * pow(incidence + .025, 2.));
    vec3 cloudLight = mix(vec3(.003, .008, .019), vec3(.56, .68, .86), sunlit);
    cloudLight += vec3(.12, .055, .025) * twilight * density;
    cloudLight += vec3(.012, .052, .15) * pow(1. - facing, 4.) * sunlit;
    gl_FragColor = vec4(cloudLight, density * (.24 + .58 * sunlit));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const atmosphereVertex = /* glsl */ `
  varying vec3 eyeRay;
  varying vec3 planetCenter;
  void main() {
    vec4 point = modelViewMatrix * vec4(position, 1.);
    eyeRay = point.xyz;
    planetCenter = (modelViewMatrix * vec4(0., 0., 0., 1.)).xyz;
    gl_Position = projectionMatrix * point;
  }
`;

const atmosphereFragment = /* glsl */ `
  uniform vec3 uSun;
  uniform float uRadius;
  uniform float uOuter;
  uniform float uHandset;
  varying vec3 eyeRay;
  varying vec3 planetCenter;
  void main() {
    vec3 ray = normalize(eyeRay);
    vec3 tangent = ray * dot(ray, planetCenter) - planetCenter;
    float height = length(tangent) / uRadius - 1.;
    float sunAlignment = dot(normalize(tangent), uSun);
    float light = smoothstep(-.22, .45, sunAlignment);
    float angle = dot(ray, uSun);
    float rayleigh = .75 * (1. + angle * angle);
    float g = .74;
    float mie = (1. - g * g) / (12.5664 * pow(max(.045, 1. + g * g - 2. * g * angle), 1.5));
    float altitude = max(0., height);
    float aboveHorizon = smoothstep(-.0007, .0001, height);
    float dayGate = .032 + .968 * light;
    if (uOuter > .5) {
      float tail = exp(-altitude * 84.) * (1. - smoothstep(.050, .068, altitude));
      float twilight = exp(-pow((sunAlignment - .02) / .19, 2.));
      vec3 haze = mix(vec3(.26, .68, .96), vec3(.90, .46, .18), twilight * .42);
      float strength = (.112 + min(.095, mie * .09)) * dayGate;
      gl_FragColor = vec4(haze, aboveHorizon * tail * strength * (1. + .28 * uHandset));
    } else {
      float column = .58 * exp(-altitude * 330.) + .11 * exp(-altitude * 136.);
      float outerEdge = 1. - smoothstep(.023, .0325, altitude);
      vec3 sky = mix(vec3(.046, .31, .80), vec3(.13, .49, .94), light) * rayleigh;
      gl_FragColor = vec4(sky, aboveHorizon * outerEdge * column * dayGate * (1. + .26 * uHandset));
    }
  }
`;

function fitOrbit(aspect: number, fov: number) {
  const handset = aspect < .75;
  const portrait = aspect < 1;
  const points = handset ? [[.22, .985], [.61, .72], [.99, .59]]
    : portrait ? [[.15, .96], [.55, .805], [.99, .73]] : [[.58, .99], [.77, .755], [.998, .605]];
  const lens = Math.tan(THREE.MathUtils.degToRad(fov) * .5);
  const ray = ([x, y]: number[]) => new THREE.Vector3((2 * x - 1) * lens * aspect, (1 - 2 * y) * lens, -1).normalize();
  const [first, second, third] = points.map(ray);
  const axis = second.sub(first).cross(third.sub(first)).normalize();
  if (axis.z > 0) axis.negate();
  const distance = 67;
  const radius = distance * Math.sqrt(Math.max(0, 1 - axis.dot(first) ** 2));
  const center = axis.multiplyScalar(distance);
  const target = ray(handset ? [.86, .78] : portrait ? [.87, .87] : [.90, .84]);
  const reach = target.dot(center);
  const hit = target.multiplyScalar(reach - Math.sqrt(Math.max(0, reach ** 2 - distance ** 2 + radius ** 2)));
  const normal = hit.sub(center).normalize();
  const meridian = Math.asin(THREE.MathUtils.clamp(normal.x / Math.cos(latitude), -1, 1));
  const lon = longitude - meridian;
  const lat = Math.atan2(normal.z, normal.y) - Math.atan2(Math.cos(latitude) * Math.cos(meridian), Math.sin(latitude));
  const sun = new THREE.Vector3(.63, .59, -.51);
  sun.addScaledVector(normal, -(normal.dot(sun) + .035)).normalize();
  return { center, radius, lon, lat, sun, handset };
}

export function createOrbitalEarth(group: THREE.Group, loader: KTX2Loader, compact: boolean, highMaps: boolean, invalidate: () => void) {
  const planet = new THREE.Group();
  planet.name = 'Earth';
  group.add(planet);
  const textures = new Set<THREE.Texture>();
  let disposed = false;
  let status: EarthStatus = 'loading';
  const sun = { value: new THREE.Vector3() };
  const shift = { value: 0 };
  const handset = { value: 0 };
  const uniforms = {
    uDay: { value: null as THREE.Texture | null },
    uNight: { value: null as THREE.Texture | null },
    uClouds: { value: null as THREE.Texture | null },
    uNormal: { value: null as THREE.Texture | null },
    uRoughness: { value: null as THREE.Texture | null },
    uFullAtlas: { value: false },
    uHandset: handset,
    uCloudShift: shift,
    uSun: sun,
  };
  const surface = new THREE.Mesh(new THREE.SphereGeometry(1, compact ? 64 : 128, compact ? 64 : 128), new THREE.ShaderMaterial({
    vertexShader: surfaceVertex, fragmentShader: surfaceFragment, uniforms,
  }));
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.0085, compact ? 64 : 128, compact ? 64 : 128), new THREE.ShaderMaterial({
    vertexShader: surfaceVertex, fragmentShader: cloudFragment, uniforms,
    transparent: true, depthWrite: false,
  }));
  clouds.renderOrder = -7;
  const radius = { value: 1 };
  const createAtmosphere = (shell: number, outer: boolean) => {
    const segments = compact ? 48 : 80;
    const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(shell, segments, segments), new THREE.ShaderMaterial({
      vertexShader: atmosphereVertex, fragmentShader: atmosphereFragment,
      uniforms: { uSun: sun, uRadius: radius, uHandset: handset, uOuter: { value: outer ? 1 : 0 } },
      side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    atmosphere.renderOrder = outer ? -6 : -5;
    return atmosphere;
  };
  planet.add(surface, clouds, createAtmosphere(1.068, true), createAtmosphere(1.032, false));
  planet.visible = false;

  const prepare = (texture: THREE.Texture, index: number) => {
    texture.colorSpace = index < 2 ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.anisotropy = compact ? 2 : 4;
    textures.add(texture);
  };

  const legacyAtlas = () => {
    const imageLoader = new THREE.TextureLoader();
    return Promise.allSettled(atlasNames.slice(0, 3).map(name => imageLoader.loadAsync(`/world/earth-${name}-${compact ? 1024 : 2048}.webp`)));
  };

  void (async () => {
    const resolution = highMaps ? '4k' : '2k';
    let maps: PromiseSettledResult<THREE.Texture>[] = await Promise.allSettled(atlasNames.map(name => loader.loadAsync(`/3d/earth/earth-${name}-${resolution}.ktx2`)));
    if (disposed || maps.some(map => map.status === 'rejected')) {
      for (const map of maps) if (map.status === 'fulfilled') map.value.dispose();
      if (disposed) return;
      maps = await legacyAtlas();
    }
    if (disposed || maps.some(map => map.status === 'rejected')) {
      for (const map of maps) if (map.status === 'fulfilled') map.value.dispose();
      if (!disposed) { status = 'failed'; invalidate(); }
      return;
    }
    const values = maps.flatMap(map => map.status === 'fulfilled' ? [map.value] : []);
    values.forEach(prepare);
    const [day, night, cloud, normal, roughness] = values;
    uniforms.uDay.value = day;
    uniforms.uNight.value = night;
    uniforms.uClouds.value = cloud;
    uniforms.uNormal.value = normal ?? cloud;
    uniforms.uRoughness.value = roughness ?? cloud;
    uniforms.uFullAtlas.value = Boolean(normal && roughness);
    planet.visible = true;
    status = 'ready';
    invalidate();
  })();

  const xAxis = new THREE.Vector3(1, 0, 0);
  const yAxis = new THREE.Vector3(0, 1, 0);
  const tilt = new THREE.Quaternion();
  const rotation = new THREE.Quaternion();
  let aspect = 0;
  let fov = 0;
  let time = 0;
  let alignment = fitOrbit(16 / 9, 38);

  return {
    update(progress: number, delta: number, camera: THREE.PerspectiveCamera) {
      if (camera.aspect !== aspect || camera.fov !== fov) {
        aspect = camera.aspect;
        fov = camera.fov;
        alignment = fitOrbit(aspect, fov);
        planet.scale.setScalar(alignment.radius);
        sun.value.copy(alignment.sun);
        radius.value = alignment.radius;
        handset.value = alignment.handset ? 1 : 0;
        tilt.setFromAxisAngle(xAxis, alignment.lat);
      }
      time += delta;
      planet.position.copy(alignment.center);
      planet.position.x += progress * 3.25;
      planet.position.y -= progress * 6.4;
      planet.position.z += 11.5;
      rotation.setFromAxisAngle(yAxis, -alignment.lon - Math.PI / 2 - time * .012 - progress * .15);
      surface.quaternion.copy(tilt).multiply(rotation);
      clouds.quaternion.copy(surface.quaternion);
      shift.value = (time * .012 * .18) / (2 * Math.PI);
    },
    status: () => status,
    dispose() {
      disposed = true;
      for (const texture of textures) texture.dispose();
      textures.clear();
    },
  };
}
