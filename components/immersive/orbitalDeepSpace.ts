import * as THREE from 'three';

const skyVertex = /* glsl */ `
  varying vec3 direction;
  void main() {
    direction = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;

const skyFragment = /* glsl */ `
  varying vec3 direction;
  uniform float uTime;
  uniform float uAct;
  float hash(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
  void main() {
    vec3 d = normalize(direction);
    float heroLift = 1. - smoothstep(0., .24, uAct);
    float horizonGlow = exp(-pow(abs(d.y + .18) * 2.8, 1.8)) * smoothstep(-.35, .65, d.x);
    float upper = smoothstep(-.12, .34, d.y) * (1. - smoothstep(-.62, .22, d.x));
    vec2 stageDelta = (d.xy - vec2(0., .11)) * vec2(1.18, 1.68);
    float stagePocket = exp(-dot(stageDelta, stageDelta));
    vec3 color = mix(vec3(.011, .021, .040), vec3(.006, .013, .028), heroLift);
    color += mix(vec3(.020, .058, .118), vec3(.012, .038, .084), heroLift) * horizonGlow;
    color += mix(vec3(.020, .024, .064), vec3(.008, .017, .042), heroLift) * upper;
    color += vec3(.008, .023, .028) * uAct * pow(max(0., dot(d, vec3(.35, -.35, -.68))), 6.);
    color *= mix(1., .56 - .16 * stagePocket, heroLift);
    color += (hash(gl_FragCoord.xy) - hash(gl_FragCoord.yx + 19.5)) * .00196;
    gl_FragColor = vec4(color, 1.);
  }
`;

const particleVertex = /* glsl */ `
  attribute float sizePx;
  attribute float phase;
  attribute float layer;
  attribute vec3 tint;
  uniform float uTime;
  uniform float uVelocity;
  uniform float uDust;
  uniform float uDpr;
  varying vec4 particle;
  varying vec2 shape;
  void main() {
    float drift = uTime * (.038 + layer * .065) + phase * 6.2831853;
    vec3 point = position + vec3(sin(drift) * (.05 + .75 * uDust),
      cos(drift * .76) * (.04 + .30 * uDust) - uVelocity * (.045 + .68 * layer), 0.);
    vec4 view = modelViewMatrix * vec4(point, 1.);
    gl_Position = projectionMatrix * view;
    float streak = 1. + abs(uVelocity) * (.22 + .75 * uDust);
    gl_PointSize = sizePx * uDpr * streak;
    float scintillation = .80 + .20 * sin(uTime * (1.05 + phase * 1.4) + phase * 43.);
    particle = vec4(tint, mix(.28 + .48 * layer, .22 + .16 * abs(uVelocity), uDust) * scintillation);
    shape = vec2(streak, layer);
  }
`;

const particleFragment = /* glsl */ `
  varying vec4 particle;
  varying vec2 shape;
  void main() {
    vec2 p = gl_PointCoord - .5;
    p.x *= shape.x;
    float radial = length(p);
    float falloff = exp(-radial * radial * mix(24., 12., shape.y)) * (1. - smoothstep(.25, .5, radial));
    gl_FragColor = vec4(particle.rgb, particle.a * falloff);
  }
`;

const ribbonVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;

const ribbonFragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uFade;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 t = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1., 0.)), t.x),
      mix(hash(i + vec2(0., 1.)), hash(i + 1.), t.x), t.y);
  }
  void main() {
    float curve = .5 + .105 * sin(vUv.x * 4.9 + uTime * .021);
    vec2 p = vUv * vec2(5.3, 3.7) + vec2(uTime * .018, -uTime * .006);
    float fbm = .51 * noise(p) + .26 * noise(p * 2.03) + .15 * noise(p * 4.06) + .08 * noise(p * 8.19);
    float width = mix(.08, .20, fbm);
    float volume = exp(-pow(abs(vUv.y - curve) / width, 1.65));
    float ends = smoothstep(0., .19, vUv.x) * (1. - smoothstep(.80, 1., vUv.x));
    gl_FragColor = vec4(uColor, volume * ends * (.038 + .13 * fbm) * uFade);
  }
`;

function createStarRng(seedInit: number) {
  let state = seedInit >>> 0;
  return () => {
    state = (Math.imul(state, 747796405) + 2891336453) >>> 0;
    let word = ((state >>> ((state >>> 28) + 4)) ^ state) >>> 0;
    word = Math.imul(word, 277803737) >>> 0;
    return ((word ^ (word >>> 22)) >>> 0) / 4294967296;
  };
}

function scatter(count: number, dust: boolean, time: { value: number }, velocity: { value: number }, dpr: { value: number }) {
  const positions = new Float32Array(3 * count);
  const colors = new Float32Array(3 * count);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const layers = new Float32Array(count);
  const tones = ['#bae6fd', '#f8fafc', '#fde6a8', '#8ec8f7', '#dbeafe'].map(value => new THREE.Color(value).convertLinearToSRGB());
  const rand = createStarRng(dust ? 0x9e3779b9 : 0x85ebca6b);
  for (let i = 0; i < count; i++) {
    const rTier = rand();
    const depth = dust ? .7 : rTier < .66 ? .24 : rTier < .91 ? .56 : .92;
    const z = dust ? 2 - rand() * 40 : -22 - (1 - depth) * 122 - rand() * 18;
    const width = (15 - z) * (dust ? 1.75 : 1.92);
    // Genuine uncorrelated 2D coordinates eliminate Kronecker diagonal lattice lines.
    const rx = rand() - .5;
    const ry = rand() - .5;
    positions[3 * i] = rx * width;
    positions[3 * i + 1] = ry * width * .58;
    positions[3 * i + 2] = z;
    layers[i] = depth;
    const ph = rand();
    phases[i] = ph;
    sizes[i] = (dust ? 1.05 : .92) + depth * (dust ? .78 : 2.15) * (.28 + .72 * rand());
    tones[Math.floor(rand() * tones.length)].toArray(colors, 3 * i);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('tint', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('sizePx', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('phase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('layer', new THREE.BufferAttribute(layers, 1));
  return new THREE.Points(geometry, new THREE.ShaderMaterial({
    vertexShader: particleVertex, fragmentShader: particleFragment,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { uTime: time, uVelocity: velocity, uDust: { value: Number(dust) }, uDpr: dpr },
  }));
}

function ringAssembly(index: number, compact: boolean) {
  const ring = new THREE.Group();
  const radius = index ? 16 : 13.7;
  const sweep = Math.PI * (index ? 1.5 : 1.64);
  const titanium = new THREE.MeshPhysicalMaterial({
    color: '#304761', metalness: .94, roughness: .26, clearcoat: .3, envMapIntensity: 1.25,
    emissive: '#315b85', emissiveIntensity: .19,
  });
  ring.add(new THREE.Mesh(new THREE.TorusGeometry(radius, index ? .021 : .029, 5, compact ? 92 : 128, sweep), titanium));
  const marks = new THREE.InstancedMesh(new THREE.BoxGeometry(.032, .15, .035),
    new THREE.MeshBasicMaterial({ color: '#34536e', transparent: true, opacity: .54 }), compact ? 22 : 44);
  const pose = new THREE.Object3D();
  for (let i = 0; i < marks.count; i++) {
    const angle = ((i + .5) / marks.count) * sweep;
    pose.position.set(Math.cos(angle) * (radius + .12), Math.sin(angle) * (radius + .12), 0);
    pose.rotation.z = angle - Math.PI / 2;
    pose.scale.y = i % 7 === 0 ? 1.35 : .48;
    pose.updateMatrix();
    marks.setMatrixAt(i, pose.matrix);
  }
  ring.add(marks);
  return ring;
}

const cometVertex = [
  'varying vec2 vUv;',
  'void main() {',
  '  vUv = uv;',
  '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);',
  '}',
].join('\n');

const cometFragment = [
  'uniform float uAlpha;',
  'uniform vec3 uTint;',
  'varying vec2 vUv;',
  'void main() {',
  '  float across = abs(vUv.y - .5) * 2.;',
  '  float tailWidth = mix(.28, .06, vUv.x);',
  '  float tail = exp(-pow(across / tailWidth, 2.)) * pow(vUv.x, 2.35) * smoothstep(0., .14, vUv.x) * (1. - smoothstep(.95, 1., vUv.x));',
  '  vec2 headDelta = vec2((vUv.x - .94) * 7.5, across * 1.35);',
  '  float head = exp(-dot(headDelta, headDelta) * 5.5);',
  '  vec3 col = uTint * (tail * .78) + vec3(.94, .99, 1.) * (head * 1.25);',
  '  float alpha = clamp((tail * .72 + head) * uAlpha, 0., 1.);',
  '  if (alpha < .002) discard;',
  '  gl_FragColor = vec4(col * alpha, alpha);',
  '}',
].join('\n');

const COMET_SLOTS = [
  { period: 9.8, duration: 1.10, offset: 5.5, start: [11.5, 5.6, -30] as const, dir: [-13.5, -3.8] as const, scale: [5.4, .16] as const, tint: '#7dd3fc' },
  { period: 14.4, duration: 1.20, offset: 6.2, start: [-13.2, 6.2, -35] as const, dir: [14.8, -4.4] as const, scale: [5.8, .18] as const, tint: '#bae6fd' },
];

function createShootingStars(compact: boolean) {
  const holder = new THREE.Group();
  const geometry = new THREE.PlaneGeometry(1, 1);
  const count = compact ? 1 : COMET_SLOTS.length;
  const items = COMET_SLOTS.slice(0, count).map(slot => {
    const material = new THREE.ShaderMaterial({
      vertexShader: cometVertex,
      fragmentShader: cometFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      uniforms: {
        uAlpha: { value: 0 },
        uTint: { value: new THREE.Color(slot.tint).convertLinearToSRGB() },
      },
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.scale.set(slot.scale[0], slot.scale[1], 1);
    mesh.rotation.z = Math.atan2(slot.dir[1], slot.dir[0]);
    mesh.renderOrder = -22;
    mesh.frustumCulled = false;
    mesh.visible = false;
    holder.add(mesh);
    return { slot, material, mesh };
  });

  return {
    group: holder,
    update(now: number, chapter: number, caseStudy: boolean) {
      // Keep Act 1 (Hero) free of straight slanted shooting-star streaks so only the curved orbiting portrait star leads.
      const enabled = !caseStudy && chapter >= 2 && chapter <= 5 && now > .05;
      for (let i = 0; i < items.length; i++) {
        const { slot, material, mesh } = items[i];
        if (!enabled) {
          mesh.visible = false;
          continue;
        }
        const shifted = now + slot.offset;
        const local = shifted % slot.period;
        if (local >= slot.duration) {
          mesh.visible = false;
          continue;
        }
        const cycle = Math.floor(shifted / slot.period);
        const p = local / slot.duration;
        const shiftX = Math.cos(cycle * 1.732 + i) * 1.6;
        const shiftY = Math.sin(cycle * 2.399 + i) * 1.15;
        mesh.position.set(slot.start[0] + shiftX + slot.dir[0] * p, slot.start[1] + shiftY + slot.dir[1] * p, slot.start[2]);
        material.uniforms.uAlpha.value = Math.sin(p * Math.PI) * .32;
        mesh.visible = true;
      }
    },
  };
}

export function createDeepSpaceField(compact: boolean) {
  const group = new THREE.Group();
  const time = { value: 0 };
  const velocity = { value: 0 };
  const act = { value: 0 };
  const ribbonFade = { value: 0 };
  const dpr = { value: 1 };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, toneMapped: false,
    vertexShader: skyVertex, fragmentShader: skyFragment,
    uniforms: { uTime: time, uAct: act },
  }));
  sky.renderOrder = -40;
  sky.frustumCulled = false;
  const stars = scatter(compact ? 1600 : 3800, false, time, velocity, dpr);
  const dust = scatter(compact ? 180 : 480, true, time, velocity, dpr);
  const shootingStars = createShootingStars(compact);
  stars.renderOrder = -24;
  dust.renderOrder = -15;
  group.add(sky, stars, dust, shootingStars.group);

  for (let i = 0; i < 2; i++) {
    const color = new THREE.Color(i ? '#192d47' : '#174d79').convertLinearToSRGB();
    const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(i ? 88 : 70, i ? 21 : 17), new THREE.ShaderMaterial({
      vertexShader: ribbonVertex, fragmentShader: ribbonFragment, transparent: true,
      depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      uniforms: { uTime: time, uColor: { value: color }, uFade: ribbonFade },
    }));
    ribbon.rotation.z = i ? -.26 : .34;
    ribbon.position.set(i ? -10 : 12, i ? 6 : -4, i ? -53 : -35);
    ribbon.renderOrder = -29;
    group.add(ribbon);
  }

  const rings = [ringAssembly(0, compact), ringAssembly(1, compact)];
  group.add(...rings);
  const materials = new Set<THREE.Material>();
  group.traverse(object => {
    if (object instanceof THREE.Mesh || object instanceof THREE.Points) materials.add(object.material as THREE.Material);
  });

  return {
    group,
    update(camera: THREE.PerspectiveCamera, delta: number, scrollVelocity: number, progress: number,
      chapter: number, reducedDetail: boolean, pixelRatio: number, caseStudy: boolean) {
      time.value += delta;
      velocity.value = THREE.MathUtils.damp(velocity.value, THREE.MathUtils.clamp(scrollVelocity / 3000, -1, 1), 5.2, delta);
      act.value = progress;
      ribbonFade.value = THREE.MathUtils.smoothstep(progress, .12, .30);
      dpr.value = pixelRatio;
      dust.geometry.setDrawRange(0, Math.ceil((compact ? 180 : 480) * (reducedDetail ? .65 : 1)));
      group.position.set(camera.position.x * .12, camera.position.y * .13, camera.position.z - 11.5);
      shootingStars.update(time.value, chapter, caseStudy);
      rings[0].visible = !caseStudy && (chapter === 2 || chapter === 4);
      rings[1].visible = !compact && !caseStudy && chapter === 2;
      rings[0].position.set(-2.9 - progress * 6.0, 1.4 + progress * 3.3, -18);
      rings[0].rotation.set(.59 + progress * .58, -.43, .24 + time.value * .007);
      rings[1].position.set(9.3 + progress * 5, -4.9, -29);
      rings[1].rotation.set(.84, .46 + progress * .52, -.31 - time.value * .0045);
    },
    dispose() {
      group.removeFromParent();
      group.traverse(object => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Points) object.geometry.dispose();
      });
      materials.forEach(material => material.dispose());
    },
  };
}
