import * as THREE from 'three';

export function readBustGeometry(buffer: ArrayBuffer) {
  const view = new DataView(buffer);
  if (buffer.byteLength < 16 || view.getUint32(0, true) !== 0x31545056 || view.getUint32(12, true) !== 3) {
    throw new Error('Invalid shoulder portrait');
  }
  const count = view.getUint32(4, true), scale = view.getFloat32(8, true);
  if (!count || buffer.byteLength !== 16 + count * 10 || scale !== Math.fround(1 / 6000)) {
    throw new Error('Incomplete shoulder portrait');
  }
  const positions = new Float32Array(count * 3);
  const normals = new Int8Array(count * 3);
  const exposure = new Uint8Array(count);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const offset = 16 + i * 10;
    for (let axis = 0; axis < 3; axis++) {
      positions[3 * i + axis] = view.getInt16(offset + 2 * axis, true) * scale;
      normals[3 * i + axis] = view.getInt8(offset + 6 + axis);
    }
    exposure[i] = view.getUint8(offset + 9);
    seeds[i] = ((i + 1) * .61803398875) % 1;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aNormal', new THREE.BufferAttribute(normals, 3, true));
  geometry.setAttribute('aSky', new THREE.BufferAttribute(exposure, 1, true));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geometry.computeBoundingBox();
  return geometry;
}

const vertexShader = /* glsl */ `
  attribute vec3 aNormal;
  attribute float aSky;
  attribute float aSeed;
  uniform vec3 uHeadRot;
  uniform vec3 uLight;
  uniform vec2 uCursor;
  uniform float uCursorActive;
  uniform vec4 uLens;
  uniform vec3 uLensShape;
  uniform float uPixelsPerUnit;
  uniform float uDpr;
  uniform float uTime;
  uniform float uMotion;
  uniform vec4 uBursts[4];
  varying vec3 vInk;
  varying float vCoverage;

  mat3 turnY(float a) { float c = cos(a), s = sin(a); return mat3(c,0.,-s,0.,1.,0.,s,0.,c); }
  mat3 turnX(float a) { float c = cos(a), s = sin(a); return mat3(1.,0.,0.,0.,c,s,0.,-s,c); }
  mat3 turnZ(float a) { float c = cos(a), s = sin(a); return mat3(c,s,0.,-s,c,0.,0.,0.,1.); }

  void main() {
    float head = smoothstep(-1.56, -.84, position.y);
    mat3 rotation = turnY(uHeadRot.y * mix(.08, 1., head)) * turnX(uHeadRot.x * head) * turnZ(uHeadRot.z * head);
    vec3 pivot = vec3(0., -1.18, .18);
    vec3 p = rotation * (position - pivot) + pivot;
    vec3 n = normalize(rotation * aNormal);
    // Uncorrelated 3-channel spatial hash prevents neighboring points from clumping into bundles/sheets.
    vec3 h = fract(sin(vec3(
      dot(position, vec3(127.1, 311.7, 74.7)) + aSeed * 53.1,
      dot(position, vec3(269.5, 183.3, 246.1)) + aSeed * 137.9,
      dot(position, vec3(419.2, 371.9, 128.5)) + aSeed * 281.7
    )) * 43758.5453);
    vec3 scatter = vec3(0.);
    float excitation = 0.;
    for (int i = 0; i < 4; i++) {
      vec4 burst = uBursts[i];
      float age = uTime - burst.w;
      if (age < 0. || age > 2.55 || uMotion < .5) continue;
      vec2 away = p.xy - burst.xy;
      float distance = length(away) / burst.z;
      if (distance >= 1.) continue;
      // Slight per-particle jitter on arrival time breaks concentric shockwave rings into fine mist.
      float time = age - distance * (.11 + .09 * h.x);
      if (time <= 0.) continue;
      float reach = 1. - smoothstep(.04, 1., distance);
      float pulse = reach * time * exp(-time * 4.35) * 11.2 * (1. - smoothstep(1.75, 2.40, time));
      vec2 radialDir = away * inversesqrt(dot(away, away) + .0036);
      float theta = fract(h.x + float(i) * .381966) * 6.2831853;
      float zLift = fract(h.y + float(i) * .618034) * 2. - 1.;
      float xyRing = sqrt(max(.08, 1. - zLift * zLift * .72));
      vec2 randomDir = vec2(cos(theta), sin(theta)) * xyRing;
      vec2 sprayDir = normalize(mix(radialDir, randomDir, .66) + vec2(1e-4, -1e-4));
      float speed = mix(.20, 1.46, pow(fract(h.z + float(i) * .27), .82));
      vec3 microTurbulence = vec3(
        sin(time * 7.5 + theta) * .12,
        cos(time * 6.8 - theta * 1.3) * .12,
        sin(time * 5.4 + h.z * 6.28) * .10
      );
      vec3 plume = vec3(sprayDir * speed, zLift * (.65 * speed) + .14 * n.z) + microTurbulence;
      scatter += plume * burst.z * 1.08 * pulse;
      excitation += pulse;
    }
    p += scatter * inversesqrt(1. + .16 * dot(scatter, scatter));

    float lift = 0.;
    if (uLens.w > .005 && uLens.z > .001) {
      vec2 offset = (p.xy - uLens.xy) / uLens.z;
      vec2 axis = uLensShape.xy;
      vec2 crossAxis = vec2(-axis.y, axis.x);
      vec2 elliptical = vec2(dot(offset, axis), dot(offset, crossAxis));
      elliptical /= vec2(1. + uLensShape.z, 1. - .31 * uLensShape.z);
      float radius = length(elliptical);
      if (radius < 1.12) {
        float influence = (1. - smoothstep(.19, 1.12, radius)) * uLens.w;
        float ripple = sin(10. * radius - 7. * uTime + 2. * aSeed);
        lift = influence * (.84 + .16 * ripple);
        vec2 displaced = .17 * offset + axis * (.24 * uLensShape.z) + n.xy * .07;
        p.xy += uLens.z * lift * displaced;
        p.z += uLens.z * lift * (.20 + .07 * n.z);
      }
      if (radius > .62 && radius < 1.46) {
        // The damped lens stretch drives the flow and lets it settle when the pointer stops.
        float speed = smoothstep(.012, .17, uLensShape.z);
        vec2 radial = elliptical / radius;
        float trailing = smoothstep(.12, .93, -radial.x);
        float reach = mix(1.32, 1.46, trailing);
        float edge = smoothstep(.62, .94, radius) * (1. - smoothstep(1.02, reach, radius));
        float grain = mix(.78, 1., aSeed);
        vec2 flow = axis * mix(.89, .68, trailing) + crossAxis * (.52 * radial.y);
        float travel = min(.16 * uLens.z, 8.2 / uPixelsPerUnit);
        p.xy += flow * (travel * edge * speed * grain * uLens.w);
      }
    }
    vec2 cursor = p.xy - uCursor;
    float shine = exp(-dot(cursor, cursor) * 4.9) * uCursorActive;
    p += n * (.014 * shine);

    // Balanced studio 3-point lighting: sculpted key with soft highlight roll-off, subtle dual rims, and gentle starlight.
    vec3 keyDirection = normalize(vec3(-.42, .63, .96));
    float key = pow(smoothstep(-.15, .96, dot(n, keyDirection)), 1.12);
    float fill = max(0., dot(n, normalize(vec3(.59, .06, .84))));
    float edgeRim = pow(1. - clamp(n.z, 0., 1.), 2.05);
    float coolRim = edgeRim * smoothstep(-.75, .48, -n.x + n.y * .42);
    float azureRim = edgeRim * smoothstep(-.22, .80, n.x);
    float sky = mix(.56, 1., aSky);
    float star = exp(-.64 * dot(uLight - p, uLight - p)) * .21;
    float scatterMix = clamp(excitation * 1.45, 0., 1.);

    vec4 mv = modelViewMatrix * vec4(p,1.);
    float shoulderRise = .11 * smoothstep(.76, 2.35, abs(position.x));
    float shoulderFade = smoothstep(-2.23, -1.66, position.y - shoulderRise);
    #ifdef INK_GROUND
      // Turn off broad depth-occluder discs on scattered particles so fine burst dots never clump or punch holes.
      vInk = vec3(0.);
      float diameter = .042 * uPixelsPerUnit;
      vCoverage = shoulderFade * smoothstep(-.14,.025,n.z) * (1. - clamp(excitation * 2.2, 0., 1.));
      mv.z -= .040 * length(modelViewMatrix[0].xyz);
      gl_PointSize = max(1., diameter * uDpr);
    #else
      float temperature = h.y;
      vec3 tint = mix(vec3(.68,.84,1.), vec3(.99,.96,.89), smoothstep(.28,.86,temperature));
      float twinkle = 1. + .08 * uMotion * sin(uTime * (1.4 + aSeed * 2.) + 517.3 * aSeed);
      float brightness = (.29 + .82 * key * sky + .14 * fill + .18 * edgeRim) * mix(.65,1.14,h.z) * twinkle;
      vec3 rimLight = vec3(.42, .83, 1.) * (.20 * coolRim) + vec3(.26, .64, 1.) * (.16 * azureRim);
      vec3 starLight = vec3(1., .95, .87) * star;
      vec3 rawInk = tint * (brightness + .20 * shine + .17 * lift + .22 * scatterMix) + rimLight + starLight;
      vInk = rawInk / (1. + .16 * rawInk);
      float baseDiameter = min(1.12, mix(.0048,.0096,sqrt(h.x)) * uPixelsPerUnit);
      float diameter = baseDiameter * mix(1., .66, scatterMix);
      vCoverage = smoothstep(.15, .82, baseDiameter) * shoulderFade * mix(smoothstep(-.16,.13,n.z), .95, scatterMix)
        * clamp(.70 + .30 * key + .22 * fill + .20 * edgeRim + .22 * scatterMix, 0., 1.);
      gl_PointSize = clamp(diameter * uDpr, 1., mix(2.15, 1.50, scatterMix));
    #endif
    gl_Position = projectionMatrix * mv;
    // Keep framing in the DOM anchor's image plane; rotation still reveals real XYZ depth.
    if (projectionMatrix[2][3] == -1.) gl_Position.xy *= gl_Position.w / -modelViewMatrix[3].z;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uOpacity;
  uniform float uFrameBottom;
  varying vec3 vInk;
  varying float vCoverage;
  void main() {
    if (gl_FragCoord.y < uFrameBottom) discard;
    float radius = length(gl_PointCoord - .5) * 2.;
    float edge = clamp(fwidth(radius) * .62, .08, .60);
    float alpha = (1. - smoothstep(1. - edge, 1. + edge, radius)) * vCoverage * uOpacity;
    if (alpha < .025) discard;
    gl_FragColor = sRGBTransferEOTF(vec4(clamp(vInk,0.,1.),alpha));
    #include <colorspace_fragment>
  }
`;

export function createBustMaterials() {
  const uniforms = {
    uHeadRot: { value: new THREE.Vector3(0, -.06, 0) },
    uLight: { value: new THREE.Vector3(2, -1, .3) },
    uCursor: { value: new THREE.Vector2() }, uCursorActive: { value: 0 },
    uLens: { value: new THREE.Vector4() }, uLensShape: { value: new THREE.Vector3(1, 0, 0) },
    uMotion: { value: 1 },
    uTime: { value: 0 }, uOpacity: { value: 1 }, uFrameBottom: { value: 0 },
    uDpr: { value: 1 }, uPixelsPerUnit: { value: 120 },
    uBursts: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0,0,1,-100)) },
  };
  const settings = { vertexShader, fragmentShader, uniforms, transparent: true, toneMapped: false };
  const ground = new THREE.ShaderMaterial({ ...settings, defines: { INK_GROUND: 1 }, depthWrite: true, colorWrite: false });
  const dots = new THREE.ShaderMaterial({ ...settings, depthWrite: false });
  return { ground, dots, uniforms };
}
