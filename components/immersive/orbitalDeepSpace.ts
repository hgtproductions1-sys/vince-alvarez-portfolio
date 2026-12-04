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
    float ecliptic = .27 * d.x - .035 + .06 * sin(d.x * 5. + uTime * .024);
    float band = exp(-pow(abs(d.y - ecliptic) * 3.55, 1.75));
    float spill = smoothstep(-.15, .46, d.x) * (1. - smoothstep(-.41, .22, d.y));
    float upper = smoothstep(-.1, .3, d.y) * (1. - smoothstep(-.61, .2, d.x));
    vec2 stageDelta = (d.xy - vec2(0., .11)) * vec2(1.18, 1.68);
    float stagePocket = exp(-dot(stageDelta, stageDelta));
    vec3 color = mix(vec3(.012, .023, .043), vec3(.007, .015, .032), heroLift);
    color += mix(vec3(.021, .062, .125), vec3(.015, .045, .098), heroLift) * band;
    color += vec3(.010, .036, .076) * spill * (1. - uAct * .53);
    color += mix(vec3(.021, .025, .068), vec3(.010, .020, .048), heroLift) * upper;
    color += vec3(.008, .023, .028) * uAct * pow(max(0., dot(d, vec3(.35, -.35, -.68))), 6.);
    color *= mix(1., .58 - .16 * stagePocket, heroLift);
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
    float drift = uTime * (.045 + layer * .08) + phase * 6.2831853;
    vec3 point = position + vec3(sin(drift) * (.06 + .85 * uDust),
      cos(drift * .76) * (.04 + .32 * uDust) - uVelocity * (.045 + .68 * layer), 0.);
    vec4 view = modelViewMatrix * vec4(point, 1.);
    gl_Position = projectionMatrix * view;
    float streak = 1. + abs(uVelocity) * (.25 + .85 * uDust);
    gl_PointSize = sizePx * uDpr * streak;
    float scintillation = .82 + .18 * sin(uTime * (1.1 + phase) + phase * 37.);
    particle = vec4(tint, mix(.32 + .49 * layer, .26 + .18 * abs(uVelocity), uDust) * scintillation);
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
    float falloff = exp(-radial * radial * mix(23., 11., shape.y)) * (1. - smoothstep(.26, .5, radial));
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
    gl_FragColor = vec4(uColor, volume * ends * (.038 + .13 * fbm));
  }
`;

function scatter(count: number, dust: boolean, time: { value: number }, velocity: { value: number }, dpr: { value: number }) {
  const positions = new Float32Array(3 * count);
  const colors = new Float32Array(3 * count);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const layers = new Float32Array(count);
  const tones = ['#bae6fd', '#f8fafc', '#fde6a8', '#8ec8f7'].map(value => new THREE.Color(value).convertLinearToSRGB());
  for (let i = 0; i < count; i++) {
    const seed = i + 1;
    const tier = seed % 20;
    const depth = dust ? .7 : tier < 13 ? .24 : tier < 18 ? .57 : .94;
    const z = dust ? 2 - (seed * .527803 % 1) * 40 : -22 - (1 - depth) * 122 - (seed * .527803 % 1) * 16;
    const width = (15 - z) * (dust ? 1.75 : 1.9);
    positions[3 * i] = ((seed * .618033989) % 1 - .5) * width;
    positions[3 * i + 1] = ((seed * .41421356) % 1 - .5) * width * .57;
    positions[3 * i + 2] = z;
    layers[i] = depth;
    phases[i] = (seed * .469209) % 1;
    sizes[i] = (dust ? 1.2 : 1.05) + depth * (dust ? .9 : 2.45) * (.32 + .68 * phases[i]);
    tones[i % tones.length].toArray(colors, 3 * i);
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
  { period: 6.8, duration: 1.15, offset: 5.5, start: [11.5, 5.6, -30] as const, dir: [-13.5, -3.8] as const, scale: [6.8, .20] as const, tint: '#7dd3fc' },
  { period: 10.4, duration: 1.30, offset: 6.2, start: [-13.2, 6.2, -35] as const, dir: [14.8, -4.4] as const, scale: [7.6, .23] as const, tint: '#bae6fd' },
  { period: 14.6, duration: 1.05, offset: 6.8, start: [14.6, 3.8, -33] as const, dir: [-15.2, -4.9] as const, scale: [6.2, .18] as const, tint: '#93c5fd' },
];

function createShootingStars(compact: boolean) {
  const holder = new THREE.Group();
  const geometry = new THREE.PlaneGeometry(1, 1);
  const count = compact ? 2 : COMET_SLOTS.length;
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
      const enabled = !caseStudy && chapter <= 5 && now > .05;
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
        material.uniforms.uAlpha.value = Math.sin(p * Math.PI) * (chapter === 1 ? .88 : .36);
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
      uniforms: { uTime: time, uColor: { value: color } },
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
