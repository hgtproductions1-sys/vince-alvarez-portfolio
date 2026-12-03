const daylight = { key: '#fff2dc', fill: '#d9e8f5', floor: '#958574', light: '#b6aea0', shade: '#4d4947', strength: 2.25 };
const lighting = {
  'aurel-house': { floor: '#a2957d', light: '#c9bba1', shade: '#706950' },
  'opera-sol': { key: '#ffd2a0', fill: '#c6abdc', floor: '#301e25', light: '#65514c', shade: '#231620', strength: 1.85 },
  northline: { key: '#e5f1ff', fill: '#bdc8ec', floor: '#536469', light: '#8b9999', shade: '#314550' },
  aeris: { key: '#fff0cf', fill: '#d2dcd6', floor: '#8f9078', light: '#b5b2a0', shade: '#535c55', strength: 2.6 },
  'buddy-pantry': { floor: '#a08c7b', light: '#dfc5a8', shade: '#826b72' },
  'quest-mart': { key: '#ffe6d3', fill: '#c2ceff', floor: '#66647a', light: '#a3a0ae', shade: '#3a3e58', strength: 2.1 },
  'maison-vela': { key: '#ffe3b6', fill: '#d7d6e6', floor: '#34241f', light: '#745b4a', shade: '#211917', strength: 2.15 },
  stillform: { floor: '#a49682', light: '#c2b7a9', shade: '#65584a', strength: 2.6 },
  'cherry-byte': { floor: '#917f95', light: '#bdafbe', shade: '#5f526b' },
  'raw-index': { floor: '#8b7964', light: '#b9ac95', shade: '#504948' },
  'cipher-grid': { key: '#dbf8eb', fill: '#a6ccd8', floor: '#293d39', light: '#60766e', shade: '#172826', strength: 1.95 },
  afterhours: { key: '#ffd8db', fill: '#9facdf', floor: '#232535', light: '#5d546b', shade: '#191c2e', strength: 1.55 },
};

function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function makeSurface(T, kind, { mobile = false } = {}) {
  const canvas = document.createElement('canvas');
  const size = mobile ? 128 : 256;
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) return null;
  const pixels = context.createImageData(size, size);
  const r = random(109);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const grain = r();
      let sample;
      if (kind === 'wood') {
        const wave = y * .028 + Math.sin(x * .011) * .92 + Math.sin(x * .056 + y * .013) * .19;
        const stripe = Math.sin(wave * 15.8) * 9 + Math.sin(wave * 51.3 + x * .057) * 4;
        sample = 220 + stripe - Math.pow(Math.max(0, Math.cos(wave * 8.3)), 18) * 29 + grain * 15;
      } else if (kind === 'woven') {
        sample = 193 + (Math.sin(x * .89) * Math.sin(y * .87) * 23)
          + Math.cos(y * 1.75) * 9 + Math.sin(x * 1.78) * 11 + grain * 23;
      } else if (kind === 'metal') {
        sample = 206 + Math.sin(y * 2.9) * 12 + Math.sin(y * .47) * 9 + grain * 12;
      } else if (kind === 'paper') {
        sample = 225 + Math.sin(x * .97 + y * 1.63) * 3 + grain * 19;
      } else {
        const mottled = Math.sin(x * .034 + Math.sin(y * .07)) * 7 + Math.sin((x - y) * .12 + Math.sin(x * .027)) * 4;
        sample = 209 + mottled + grain * 22 - (grain < .023 ? 25 : 0);
      }
      const index = (y * size + x) * 4;
      pixels.data[index] = pixels.data[index + 1] = pixels.data[index + 2] = sample;
      pixels.data[index + 3] = 255;
    }
  }
  context.putImageData(pixels, 0, 0);
  const texture = new T.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.anisotropy = mobile ? 2 : 4;
  return texture;
}

function environment(T, renderer, profile, mobile) {
  const room = new T.Scene();
  room.background = new T.Color('#42464a');
  const geometry = new T.PlaneGeometry();
  const boxes = [
    [[-4.3, 3.2, 3.6], [3.1, 5.2], profile.key, 3.7],
    [[3.6, 2.2, 1.6], [1.3, 4.8], profile.fill, 2.2],
    [[-1.1, 4.2, -.9], [5.1, 4.1], '#fbf7ee', 2.7],
    [[2.5, 2.5, -3.8], [2.1, 3.5], '#f5e3ca', 1.65],
    [[-.2, -.9, 1.5], [3.4, 2.9], '#b9ae9e', .40],
  ].map(([position, scale, hue, gain]) => {
    const surface = new T.MeshBasicMaterial({ color: new T.Color(hue).multiplyScalar(gain), side: T.DoubleSide });
    const card = new T.Mesh(geometry, surface);
    card.position.set(...position);
    card.scale.set(...scale, 1);
    card.lookAt(0, .45, 0);
    room.add(card);
    return surface;
  });
  const generator = new T.PMREMGenerator(renderer);
  try {
    return generator.fromScene(room, .065, .1, 25, { size: mobile ? 64 : 128 });
  } finally {
    generator.dispose();
    geometry.dispose();
    for (const material of boxes) material.dispose();
  }
}

function sweepGeometry(T, tone, light, floor, hasWindow) {
  const width = 42, radius = 4.7, startZ = -3.25;
  const stops = [[floor, 14], [floor, 3], [floor, 0], [floor, startZ]];
  for (let index = 1; index <= 12; index++) {
    const angle = index * Math.PI / 24;
    stops.push([floor + radius * (1 - Math.cos(angle)), startZ - radius * Math.sin(angle)]);
  }
  stops.push([8.9, startZ - radius], [14, startZ - radius]);
  const divisions = 35;
  const positions = [], shades = [], uvs = [], faces = [];
  for (const [row, [y, z]] of stops.entries()) {
    const lift = Math.min(1, (y - floor) / radius);
    for (let col = 0; col <= divisions; col++) {
      const x = width * (col / divisions - .5);
      const window = Math.max(0, 1 - Math.abs((x + y * .6 + z * .16) / 6.2));
      const pane = Math.sin((x + y * .74 + z * .19) * 1.8);
      const cast = hasWindow ? window * (.23 + .12 * ((pane + 1) / 2)) : 0;
      const shade = tone.clone().lerp(light, Math.min(.91, .05 + lift * .27 + cast));
      positions.push(x, y, z);
      shades.push(shade.r, shade.g, shade.b);
      uvs.push(x / 3.9, (row < 4 ? 14 - z : 17.25 + radius * (row - 3) * Math.PI / 24) / 5);
      if (row === 0 || col === 0) continue;
      const top = row * (divisions + 1) + col;
      const above = top - divisions - 1;
      faces.push(above - 1, above, top, above - 1, top, top - 1);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(shades, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

export function createStudio(T, renderer, scene, route, mobile) {
  const profile = { ...daylight, ...lighting[route] };
  const set = new T.Group();
  const texture = makeSurface(T, 'stone', { mobile });
  const key = new T.DirectionalLight(profile.key, profile.strength);
  key.position.set(-3.65, 5.15, 3.8);
  key.castShadow = true;
  key.shadow.mapSize.set(mobile ? 384 : 768, mobile ? 384 : 768);
  key.shadow.camera.left = key.shadow.camera.bottom = -3.3;
  key.shadow.camera.right = key.shadow.camera.top = 3.3;
  key.shadow.camera.near = .25;
  key.shadow.camera.far = 13;
  key.shadow.normalBias = .028;
  key.shadow.bias = -.00030;
  key.shadow.radius = mobile ? 2 : 3.25;
  const bounce = new T.HemisphereLight(profile.fill, profile.floor, .63);
  const rim = new T.DirectionalLight(profile.fill, .60);
  rim.position.set(3.7, 2.5, -4.9);
  scene.add(set, key, bounce, rim);

  const env = environment(T, renderer, profile, mobile);
  scene.environment = env.texture;
  scene.environmentIntensity = route === 'maison-vela' ? .94 : .72;

  const studioDepth = route === 'aeris' ? -.1155 : -.1605;
  const hasWindow = ['aeris', 'stillform', 'maison-vela', 'aurel-house'].includes(route);
  const floorGeometry = sweepGeometry(T, new T.Color(profile.floor), new T.Color(profile.light), studioDepth, hasWindow);
  const floorMaterial = new T.MeshStandardMaterial({
    vertexColors: true, bumpMap: texture, bumpScale: .008, roughness: .87,
  });
  const ground = new T.Mesh(floorGeometry, floorMaterial);
  ground.receiveShadow = true;
  set.add(ground);

  const backdrops = new T.Group();
  for (const x of [-5, 4.2, 7.1]) {
    const geometry = new T.BoxGeometry(x === -5 ? 2.7 : 1.7, 7, .18);
    const material = new T.MeshStandardMaterial({ color: x === 4.2 ? profile.light : profile.shade, roughness: .82 });
    const partition = new T.Mesh(geometry, material);
    partition.position.set(x, 2, x === 4.2 ? -1.2 : -4.7);
    partition.rotation.y = x === 4.2 ? -.19 : .12;
    backdrops.add(partition);
  }
  scene.add(backdrops);

  return {
    stage(detail) {
      set.visible = detail;
      backdrops.visible = !detail;
    },
    dispose() {
      env.dispose();
      key.shadow.dispose();
      floorGeometry.dispose();
      floorMaterial.dispose();
      texture?.dispose();
      for (const partition of backdrops.children) {
        partition.geometry.dispose();
        partition.material.dispose();
      }
    },
  };
}
