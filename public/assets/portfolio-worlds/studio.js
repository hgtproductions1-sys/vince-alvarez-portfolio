const daylight = {
  key: '#fff5e4',
  fill: '#dce9f7',
  rim: '#ffffff',
  floor: '#8b8072',
  light: '#dcd5c9',
  shade: '#1c2026',
  strength: 2.35,
  envIntensity: 1.05,
  shadowOpacity: 0.22,
};

const lighting = {
  'aurel-house': {
    key: '#fff0d6',
    fill: '#dde6dc',
    rim: '#f7ebd2',
    floor: '#8d816b',
    light: '#dfd4be',
    shade: '#2b352e',
    strength: 2.4,
    envIntensity: 1.0,
    shadowOpacity: 0.2,
  },
  'opera-sol': {
    key: '#ffd4a3',
    fill: '#cfaee0',
    rim: '#ffe6bd',
    floor: '#2b1620',
    light: '#8b6b58',
    shade: '#12090e',
    strength: 2.25,
    envIntensity: 1.15,
    shadowOpacity: 0.34,
  },
  northline: {
    key: '#e6f3ff',
    fill: '#8fd8d2',
    rim: '#bae6fd',
    floor: '#1a2f3d',
    light: '#9cc2d4',
    shade: '#0b1622',
    strength: 2.3,
    envIntensity: 1.05,
    shadowOpacity: 0.28,
  },
  aeris: {
    key: '#fff8ec',
    fill: '#dce6f7',
    rim: '#eef4ff',
    floor: '#7a8499',
    light: '#eef2fa',
    shade: '#273246',
    strength: 2.55,
    envIntensity: 1.28,
    shadowOpacity: 0.16,
  },
  'buddy-pantry': {
    key: '#fff4da',
    fill: '#dce4ff',
    rim: '#ffe2b8',
    floor: '#7d6b5d',
    light: '#f5e4c8',
    shade: '#262d5c',
    strength: 2.35,
    envIntensity: 0.98,
    shadowOpacity: 0.2,
  },
  'quest-mart': {
    key: '#fff0d8',
    fill: '#cad8ff',
    rim: '#ffe7ba',
    floor: '#3d485c',
    light: '#c9d4c5',
    shade: '#162234',
    strength: 2.3,
    envIntensity: 1.06,
    shadowOpacity: 0.24,
  },
  'maison-vela': {
    key: '#fff2da',
    fill: '#d8dce8',
    rim: '#ffffff',
    floor: '#1a1a1e',
    light: '#b8b2a6',
    shade: '#09090c',
    strength: 2.45,
    envIntensity: 1.42,
    shadowOpacity: 0.36,
  },
  stillform: {
    key: '#fff6e6',
    fill: '#e3eadc',
    rim: '#faf6ed',
    floor: '#7a7262',
    light: '#e8e4da',
    shade: '#2f3629',
    strength: 2.5,
    envIntensity: 1.04,
    shadowOpacity: 0.2,
  },
  'cherry-byte': {
    key: '#fff2f9',
    fill: '#d8e2ff',
    rim: '#eaffb0',
    floor: '#5c4b68',
    light: '#ffdbf0',
    shade: '#1e1928',
    strength: 2.4,
    envIntensity: 1.38,
    shadowOpacity: 0.22,
  },
  'raw-index': {
    key: '#fff4e4',
    fill: '#dedbd2',
    rim: '#ffd5cc',
    floor: '#45423d',
    light: '#dfdcd2',
    shade: '#141414',
    strength: 2.35,
    envIntensity: 0.96,
    shadowOpacity: 0.26,
  },
  'cipher-grid': {
    key: '#def7ff',
    fill: '#7dd3fc',
    rim: '#6ee7b7',
    floor: '#0d2229',
    light: '#5ea8be',
    shade: '#061015',
    strength: 2.2,
    envIntensity: 1.22,
    shadowOpacity: 0.34,
  },
  afterhours: {
    key: '#ffcce8',
    fill: '#818cf8',
    rim: '#38bdf8',
    floor: '#181230',
    light: '#a855f7',
    shade: '#090616',
    strength: 1.95,
    envIntensity: 1.24,
    shadowOpacity: 0.34,
  },
};

function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function makeSurface(T, kind, { mobile = false } = {}) {
  const canvas = document.createElement('canvas');
  const size = mobile ? 192 : 384;
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) return null;

  if (kind === 'ao-disc') {
    const grad = context.createRadialGradient(size / 2, size / 2, size * 0.04, size / 2, size / 2, size * 0.48);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
    grad.addColorStop(0.38, 'rgba(0, 0, 0, 0.26)');
    grad.addColorStop(0.72, 'rgba(0, 0, 0, 0.07)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    context.fillStyle = grad;
    context.fillRect(0, 0, size, size);
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }

  const pixels = context.createImageData(size, size);
  const r = random(109);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const grain = r();
      let sample;
      if (kind === 'wood') {
        // Quarter-sawn white oak cathedral + fine vessel pore grain
        const wave = y * 0.022 + Math.sin(x * 0.009) * 0.85 + Math.sin(x * 0.048 + y * 0.011) * 0.16;
        const stripe = Math.sin(wave * 16.4) * 11 + Math.sin(wave * 54.0 + x * 0.05) * 4.5;
        const pore = grain < 0.06 ? -18 : 0;
        sample = 216 + stripe - Math.pow(Math.max(0, Math.cos(wave * 8.1)), 16) * 26 + grain * 11 + pore;
      } else if (kind === 'woven') {
        // Crisp Danish twisted 3-ply paper-cord basket weave
        const wx = Math.sin(x * 0.52);
        const wy = Math.sin(y * 0.52);
        const overUnder = wx * wy * 26 + Math.cos(y * 1.04) * 10 + Math.sin(x * 1.04) * 10;
        sample = 196 + overUnder + grain * 14;
      } else if (kind === 'metal') {
        // Fine linear satin-brushed jewellery / anodized aluminum grain
        sample = 212 + Math.sin(y * 3.4) * 9 + Math.sin(y * 0.62 + x * 0.04) * 6 + grain * 9;
      } else if (kind === 'paper') {
        // Uncoated cotton-rag & risograph newsprint fiber tooth
        sample = 228 + Math.sin(x * 0.85 + y * 1.45) * 3.5 + grain * 16 - (grain < 0.03 ? 12 : 0);
      } else {
        // Honed travertine / architectural limestone micro-pitting
        const mottled =
          Math.sin(x * 0.031 + Math.sin(y * 0.065)) * 8 +
          Math.sin((x - y) * 0.11 + Math.sin(x * 0.024)) * 4.5;
        sample = 212 + mottled + grain * 18 - (grain < 0.02 ? 22 : 0);
      }
      const clamped = Math.max(0, Math.min(255, Math.round(sample)));
      const index = (y * size + x) * 4;
      pixels.data[index] = pixels.data[index + 1] = pixels.data[index + 2] = clamped;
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
  room.background = new T.Color(profile.shade);

  // Smooth studio cyclorama sky-to-ground bounce dome with negative-fill contrast
  const domeGeo = new T.SphereGeometry(18, 32, 20);
  const pos = domeGeo.attributes.position;
  const domeColors = [];
  const topCol = new T.Color(profile.light).multiplyScalar(0.85);
  const midCol = new T.Color(profile.shade).multiplyScalar(0.55);
  const botCol = new T.Color(profile.floor).multiplyScalar(0.42);
  const tmp = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    const ny = pos.getY(i) / 18;
    if (ny >= 0) tmp.copy(midCol).lerp(topCol, Math.pow(ny, 0.75));
    else tmp.copy(midCol).lerp(botCol, Math.min(1, -ny * 1.35));
    domeColors.push(tmp.r, tmp.g, tmp.b);
  }
  domeGeo.setAttribute('color', new T.Float32BufferAttribute(domeColors, 3));
  const domeMat = new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide });
  room.add(new T.Mesh(domeGeo, domeMat));

  // Studio softboxes, overhead butterfly silk, crisp specular rim strip & negative fill flags
  const geometry = new T.PlaneGeometry();
  const softboxes = [
    [[-4.4, 3.5, 3.8], [3.6, 5.6], profile.key, 4.2],
    [[4.1, 2.4, 2.1], [2.0, 5.2], profile.fill, 2.5],
    [[-0.6, 5.4, -0.4], [6.2, 4.8], '#fffdf8', 3.1],
    [[2.8, 3.1, -4.2], [2.4, 4.2], profile.rim, 3.4],
    [[-3.6, 1.8, -3.4], [1.8, 3.8], profile.fill, 1.9],
    [[0.0, -1.3, 1.4], [4.8, 4.2], profile.light, 0.55],
    // Dark negative-fill flags for crisp luxury metal & glass edge definition
    [[-2.4, 1.4, 0.2], [1.2, 3.4], '#050608', 0.08],
    [[2.5, 1.4, -0.4], [1.2, 3.4], '#050608', 0.08],
  ].map(([position, scale, hue, gain]) => {
    const surface = new T.MeshBasicMaterial({
      color: new T.Color(hue).multiplyScalar(gain),
      side: T.DoubleSide,
    });
    const card = new T.Mesh(geometry, surface);
    card.position.set(...position);
    card.scale.set(...scale, 1);
    card.lookAt(0, 0.65, 0);
    room.add(card);
    return surface;
  });

  const generator = new T.PMREMGenerator(renderer);
  try {
    return generator.fromScene(room, 0.038, 0.1, 32, { size: mobile ? 64 : 128 });
  } finally {
    generator.dispose();
    domeGeo.dispose();
    domeMat.dispose();
    geometry.dispose();
    for (const material of softboxes) material.dispose();
  }
}

export function createStudio(T, renderer, scene, route, mobile) {
  const profile = { ...daylight, ...lighting[route] };
  const set = new T.Group();

  // Primary studio key light with soft PCF shadows
  const key = new T.DirectionalLight(profile.key, profile.strength);
  key.position.set(-3.45, 5.35, 3.95);
  key.castShadow = true;
  key.shadow.mapSize.set(mobile ? 512 : 1024, mobile ? 512 : 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -3.4;
  key.shadow.camera.right = key.shadow.camera.top = 3.4;
  key.shadow.camera.near = 0.25;
  key.shadow.camera.far = 14;
  key.shadow.normalBias = 0.022;
  key.shadow.bias = -0.00025;
  key.shadow.radius = mobile ? 2.5 : 4.0;

  // Natural sky/ground hemisphere bounce + crisp separation rim light
  const bounce = new T.HemisphereLight(profile.fill, profile.floor, 0.72);
  const rim = new T.DirectionalLight(profile.rim, 0.92);
  rim.position.set(3.8, 3.1, -4.6);

  // Subtle front-right fill so dark materials never crush into flat black
  const fillLight = new T.DirectionalLight(profile.fill, 0.48);
  fillLight.position.set(2.9, 1.8, 3.6);

  scene.add(set, key, bounce, rim, fillLight);

  const env = environment(T, renderer, profile, mobile);
  scene.environment = env.texture;
  scene.environmentIntensity = profile.envIntensity;

  // Natural transparent shadow-catcher plane + feathered radial contact AO disc
  // (Blends seamlessly into every concept's native atmosphere — zero opaque mud walls!)
  const studioDepth = route === 'aeris' ? -0.01 : route === 'stillform' ? -0.01 : -0.14;
  const shadowGeo = new T.PlaneGeometry(12, 12);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new T.ShadowMaterial({
    color: new T.Color(profile.shade),
    opacity: profile.shadowOpacity,
    transparent: true,
    depthWrite: false,
  });
  const shadowCatcher = new T.Mesh(shadowGeo, shadowMat);
  shadowCatcher.position.y = studioDepth;
  shadowCatcher.receiveShadow = true;
  set.add(shadowCatcher);

  const aoTex = makeSurface(T, 'ao-disc', { mobile });
  const aoGeo = new T.PlaneGeometry(4.6, 4.6);
  aoGeo.rotateX(-Math.PI / 2);
  const aoMat = new T.MeshBasicMaterial({
    map: aoTex,
    transparent: true,
    opacity: profile.shadowOpacity * 0.95,
    depthWrite: false,
  });
  const aoDisc = new T.Mesh(aoGeo, aoMat);
  aoDisc.position.y = studioDepth + 0.002;
  set.add(aoDisc);

  return {
    stage(detail) {
      set.visible = detail;
    },
    dispose() {
      env.dispose();
      key.shadow.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      aoGeo.dispose();
      aoMat.dispose();
      aoTex?.dispose();
    },
  };
}
