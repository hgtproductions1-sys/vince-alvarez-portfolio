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
    vec3 scatter = vec3(0.);
    float excitation = 0.;
    for (int i = 0; i < 4; i++) {
      vec4 burst = uBursts[i];
      float age = uTime - burst.w;
      if (age < 0. || age > 2.65 || uMotion < .5) continue;
      vec2 away = p.xy - burst.xy;
      float distance = length(away) / burst.z;
      if (distance >= 1.) continue;
      float time = age - distance * .16;
      if (time <= 0.) continue;
      float reach = 1. - smoothstep(.08, 1., distance);
      float pulse = reach * time * exp(-time * 4.2) * 11.42 * (1. - smoothstep(1.8, 2.45, time));
      vec2 outward = away * inversesqrt(dot(away, away) + .0144);
      vec2 tangent = vec2(-outward.y, outward.x);
      float speedSeed = fract(aSeed * 37.21);
      float driftSeed = fract(aSeed * 139.73) - .5;
      float depthSeed = fract(aSeed * 237.61) - .5;
      float speed = mix(.16, 1.30, pow(speedSeed, .72));
      float direction = dot(outward, vec2(.78, .62));
      float spread = 1. + .12 * direction + .08 * (2. * direction * direction - 1.);
      float curl = .32 * smoothstep(0., .52, time) * (1. - smoothstep(.65, 1.45, time));
      vec2 lateral = outward * (speed * spread) + tangent * (curl * speed + .40 * driftSeed);
      vec3 plume = vec3(lateral + n.xy * .16, .20 + .28 * n.z + .96 * depthSeed);
      scatter += plume * burst.z * 1.13 * pulse;
      excitation += pulse;
    }
    p += scatter * inversesqrt(1. + .15 * dot(scatter, scatter));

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

    // Sculpted 3-point orbital lighting: platinum key, dual cyan + Earthlight rims, and warm comet starlight.
    vec3 keyDirection = normalize(vec3(-.42, .63, .96));
    float key = smoothstep(-.14, 1., dot(n, keyDirection));
    float fill = max(0., dot(n, normalize(vec3(.59, .06, .84))));
    float edgeRim = pow(1. - clamp(n.z, 0., 1.), 1.95);
    float coolRim = edgeRim * smoothstep(-.75, .48, -n.x + n.y * .42);
    float azureRim = edgeRim * smoothstep(-.22, .80, n.x);
    float sky = mix(.58, 1., aSky);
    float star = exp(-.62 * dot(uLight - p, uLight - p)) * .27;

    vec4 mv = modelViewMatrix * vec4(p,1.);
    float shoulderRise = .11 * smoothstep(.76, 2.35, abs(position.x));
    float shoulderFade = smoothstep(-2.23, -1.66, position.y - shoulderRise);
    #ifdef INK_GROUND
      // An invisible depth pass keeps rear points from bleeding through the face.
      vInk = vec3(0.);
      float diameter = .044 * uPixelsPerUnit;
      vCoverage = shoulderFade * smoothstep(-.14,.025,n.z);
      mv.z -= .040 * length(modelViewMatrix[0].xyz);
    #else
      // Stellar color and magnitude vary per point, balancing cool sapphire-ice with warm alabaster-champagne highlights.
      float temperature = fract(aSeed * 97.7);
      vec3 tint = mix(vec3(.70,.86,1.), vec3(1.,.97,.90), smoothstep(.26,.86,temperature));
      float twinkle = 1. + .09 * uMotion * sin(uTime * (1.4 + aSeed * 2.) + 517.3 * aSeed);
      float brightness = (.35 + .94 * key * sky + .18 * fill + .22 * edgeRim) * mix(.68,1.22,aSeed) * twinkle;
      vec3 rimLight = vec3(.46, .86, 1.) * (.30 * coolRim) + vec3(.28, .66, 1.) * (.26 * azureRim);
      vec3 starLight = vec3(1., .96, .88) * star;
      vInk = tint * (brightness + .25 * shine + .20 * lift + .18 * min(excitation,1.)) + rimLight + starLight;
      float diameter = min(1.42, mix(.0065,.0126,sqrt(aSeed)) * uPixelsPerUnit);
      vCoverage = smoothstep(.18, .88, diameter) * shoulderFade * smoothstep(-.16,.13,n.z)
        * clamp(.73 + .32 * key + .24 * fill + .24 * edgeRim, 0., 1.);
    #endif
    gl_PointSize = max(1., diameter * uDpr);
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
