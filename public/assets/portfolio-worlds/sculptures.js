import { makeSurface } from './studio.js';

export function createSculpture(T, route, mobile = false) {
  const group = new T.Group();
  const geometry = new Map();
  const materials = new Map();
  const textures = new Map();

  const surface = (material, kind) => {
    if (!textures.has(kind)) textures.set(kind, makeSurface(T, kind, { mobile }));
    const texture = textures.get(kind);
    if (texture) {
      material.bumpMap = texture;
      material.bumpScale =
        kind === 'woven' ? 0.018 : kind === 'wood' ? 0.01 : kind === 'stone' ? 0.009 : 0.005;
      if (!material.roughnessMap && kind !== 'metal') material.roughnessMap = texture;
      material.needsUpdate = true;
    }
    return material;
  };

  const color = (value, metalness = 0, roughness = 0.55, kind = '', extra = null) => {
    const key = [value, metalness, roughness, kind, extra ? JSON.stringify(extra) : ''].join(':');
    if (!materials.has(key)) {
      const material = extra
        ? new T.MeshPhysicalMaterial({ color: value, metalness, roughness, ...extra })
        : new T.MeshStandardMaterial({ color: value, metalness, roughness });
      materials.set(key, kind ? surface(material, kind) : material);
    }
    return materials.get(key);
  };

  const glassMaterial = (value, transmission = 0.92, thickness = 0.4, roughness = 0.05, ior = 1.5) => {
    const material = new T.MeshPhysicalMaterial({
      color: value,
      transmission,
      thickness,
      roughness,
      ior,
      metalness: 0,
      attenuationColor: value,
      attenuationDistance: 1.4,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    });
    materials.set(material, material);
    return material;
  };

  const emissiveMaterial = (baseHex, glowHex, intensity = 1.6, roughness = 0.3) => {
    const mat = new T.MeshStandardMaterial({
      color: baseHex,
      emissive: new T.Color(glowHex),
      emissiveIntensity: intensity,
      roughness,
      metalness: 0.1,
    });
    materials.set(mat, mat);
    return mat;
  };

  const geom = (key, make) => {
    if (!geometry.has(key)) geometry.set(key, make());
    return geometry.get(key);
  };

  const mesh = (shape, material, x = 0, y = 0, z = 0, parent = group) => {
    const item = new T.Mesh(shape, material);
    item.position.set(x, y, z);
    if (material.isMeshStandardMaterial) {
      item.castShadow = !material.transmission || material.transmission < 0.45;
      item.receiveShadow = true;
    }
    parent.add(item);
    return item;
  };

  const box = (x, y, z, w, h, d, material, parent) => {
    const item = mesh(geom('box', () => new T.BoxGeometry()), material, x, y, z, parent);
    item.scale.set(w, h, d);
    return item;
  };

  const cylinder = (x, y, z, radius, height, material, parent, sides = 36) => {
    const item = mesh(
      geom('cylinder:' + sides, () => new T.CylinderGeometry(1, 1, 1, sides)),
      material,
      x,
      y,
      z,
      parent
    );
    item.scale.set(radius, height, radius);
    return item;
  };

  const taperedCylinder = (x, y, z, rTop, rBot, height, material, parent, sides = 36) => {
    const key = ['taperCyl', rTop, rBot, height, sides].join(':');
    return mesh(
      geom(key, () => new T.CylinderGeometry(rTop, rBot, height, sides)),
      material,
      x,
      y,
      z,
      parent
    );
  };

  const roundedCylinder = (x, y, z, radius, height, material, parent) => {
    const bevel = Math.min(0.032, height / 3.5);
    const round = [
      [0, -height / 2],
      [radius - bevel, -height / 2],
      [radius - bevel * 0.293, -height / 2 + bevel * 0.293],
      [radius, -height / 2 + bevel],
      [radius, height / 2 - bevel],
      [radius - bevel * 0.293, height / 2 - bevel * 0.293],
      [radius - bevel, height / 2],
      [0, height / 2],
    ].map(([a, b]) => new T.Vector2(a, b));
    return mesh(
      geom('roundedCylinder:' + radius + ':' + height, () => new T.LatheGeometry(round, mobile ? 48 : 72)),
      material,
      x,
      y,
      z,
      parent
    );
  };

  const sphere = (x, y, z, radius, material, parent, detail = 3) => {
    const item = mesh(
      geom('sphere:' + detail, () => new T.SphereGeometry(1, detail * 12 + 12, detail * 8 + 8)),
      material,
      x,
      y,
      z,
      parent
    );
    item.scale.setScalar(radius);
    return item;
  };

  const ring = (x, y, z, radius, tube, material, parent, arc = Math.PI * 2) =>
    mesh(
      geom('ring:' + radius + ':' + tube + ':' + arc, () => new T.TorusGeometry(radius, tube, 20, 64, arc)),
      material,
      x,
      y,
      z,
      parent
    );

  const panel = (x, y, z, w, h, d, radius, material, parent, bevel = 0.018) => {
    const key = ['round', w, h, d, radius, bevel].join(':');
    const shape = geom(key, () => {
      const path = new T.Shape();
      const a = w / 2;
      const b = h / 2;
      const r = Math.min(radius, a * 0.95, b * 0.95);
      path.moveTo(-a + r, -b);
      path.lineTo(a - r, -b);
      path.quadraticCurveTo(a, -b, a, -b + r);
      path.lineTo(a, b - r);
      path.quadraticCurveTo(a, b, a - r, b);
      path.lineTo(-a + r, b);
      path.quadraticCurveTo(-a, b, -a, b - r);
      path.lineTo(-a, -b + r);
      path.quadraticCurveTo(-a, -b, -a + r, -b);
      return new T.ExtrudeGeometry(path, {
        depth: d,
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel * 0.92,
        bevelSegments: 4,
        curveSegments: 10,
      }).translate(0, 0, -d / 2);
    });
    return mesh(shape, material, x, y, z, parent);
  };

  const line = (points, shade, radius = 0.016, parent = group) => {
    const curve = new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)));
    const shape = new T.TubeGeometry(curve, Math.max(16, points.length * 8), radius, 10, false);
    geometry.set(shape, shape);
    return mesh(shape, shade, 0, 0, 0, parent);
  };

  const platform = (value, size = 2.45, height = 0.14) =>
    roundedCylinder(0, -height / 2, 0, size, height, color(value, 0.03, 0.78, 'stone'), group);

  const createGroup = (parent = group) => {
    const result = new T.Group();
    parent.add(result);
    return result;
  };

  const brass = color('#d2b076', 0.88, 0.22, 'metal');
  const chrome = color('#eef2f7', 1.0, 0.06, '', { clearcoat: 0.4, clearcoatRoughness: 0.05 });
  const ivory = color('#f1e8d6', 0.02, 0.56, 'paper');
  const ink = color('#161c26', 0.16, 0.34);

  const loadedModels = new Map();
  let onModelAttached = () => {};
  let tick = () => {};
  let update = () => {};

  const showModel = (slot, visible) => {
    const model = loadedModels.get(slot);
    if (model) model.visible = visible;
    return Boolean(model && visible);
  };

  /* =========================================================================
     01. AUREL HOUSE — Neoclassical Palladian Villa & Courtyard Pavilion Maquette
     ========================================================================= */
  function buildSuite() {
    const bathStone = color('#e5d8c0', 0.01, 0.78, 'stone');
    const carvedStone = color('#f0e6d2', 0.02, 0.68, 'stone');
    const oakParquet = color('#8c6645', 0.02, 0.48, 'wood');
    const slateRoof = color('#48564e', 0.08, 0.58, 'stone');
    const cypressLeaf = color('#2e4a3b', 0.0, 0.86, 'woven');
    const terracotta = color('#b56e4b', 0.0, 0.74, 'stone');
    const warmWindow = emissiveMaterial('#fff2d2', '#ffcf87', 1.35, 0.2);
    const poolWater = glassMaterial('#5d8882', 0.68, 0.22, 0.06, 1.333);

    // Stepped limestone estate plinth
    platform('#c8bca4', 2.55, 0.14);
    const fallbackEstate = createGroup();
    panel(0, 0.06, 0, 3.85, 2.75, 0.12, 0.14, bathStone, fallbackEstate).rotation.x = -Math.PI / 2;
    panel(0, 0.14, -0.32, 3.25, 1.75, 0.09, 0.08, oakParquet, fallbackEstate).rotation.x = -Math.PI / 2;

    // Main Palladian Portico & Piano Nobile Facade
    const villa = createGroup(fallbackEstate);
    panel(0, 1.08, -0.82, 2.85, 1.76, 0.52, 0.04, bathStone, villa, 0.012);
    // Rusticated ground cornice + upper entablature + classical triangular pediment
    panel(0, 0.88, -0.54, 2.94, 0.08, 0.12, 0.02, carvedStone, villa, 0.008);
    panel(0, 1.98, -0.68, 3.02, 0.14, 0.68, 0.03, carvedStone, villa, 0.01);
    panel(0, 2.12, -0.82, 2.76, 0.16, 0.48, 0.03, slateRoof, villa, 0.01);

    // Classical triangular pediment above central 4 columns
    const pedShape = new T.Shape();
    pedShape.moveTo(-1.08, 0);
    pedShape.lineTo(1.08, 0);
    pedShape.lineTo(0, 0.42);
    pedShape.closePath();
    const pedGeo = geom('aurel-pediment', () =>
      new T.ExtrudeGeometry(pedShape, { depth: 0.44, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015 }).translate(0, 0, -0.22)
    );
    mesh(pedGeo, carvedStone, 0, 2.05, -0.62, villa);

    // 6 Fluted Ionic Columns along the south colonnade
    for (const x of [-1.24, -0.76, -0.26, 0.26, 0.76, 1.24]) {
      const zCol = Math.abs(x) < 0.9 ? -0.44 : -0.52;
      cylinder(x, 0.22, zCol, 0.085, 0.07, carvedStone, villa, 24);
      taperedCylinder(x, 1.08, zCol, 0.056, 0.068, 1.66, carvedStone, villa, 28);
      cylinder(x, 1.93, zCol, 0.088, 0.065, carvedStone, villa, 24);
    }

    // Glowing Arched French Casement Windows (Ground Orangery & Piano Nobile Drawing Room)
    const gardenGlow = emissiveMaterial('#fff3d6', '#ffd28e', 1.8, 0.18);
    const drawingGlow = emissiveMaterial('#fff0cf', '#ffc675', 0.85, 0.18);
    for (const x of [-0.98, -0.49, 0, 0.49, 0.98]) {
      // Ground terrace French doors
      panel(x, 0.52, -0.55, 0.26, 0.58, 0.03, 0.12, gardenGlow, villa, 0.005);
      // Upper Drawing Room tall sash windows
      panel(x, 1.42, -0.55, 0.24, 0.64, 0.03, 0.04, drawingGlow, villa, 0.005);
    }

    // Reflecting Pool & Garden Parterre in foreground (+Z)
    const garden = createGroup(fallbackEstate);
    panel(-0.42, 0.145, 0.68, 1.78, 0.82, 0.06, 0.08, carvedStone, garden).rotation.x = -Math.PI / 2;
    panel(-0.42, 0.165, 0.68, 1.58, 0.62, 0.03, 0.05, poolWater, garden).rotation.x = -Math.PI / 2;

    // Secluded Classical Folly Pavilion on the East Lawn (+X, +Z)
    const folly = createGroup(fallbackEstate);
    folly.position.set(1.12, 0.14, 0.64);
    cylinder(0, 0.05, 0, 0.56, 0.1, carvedStone, folly, 36);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      taperedCylinder(Math.cos(a) * 0.42, 0.48, Math.sin(a) * 0.42, 0.036, 0.044, 0.76, carvedStone, folly, 20);
    }
    cylinder(0, 0.89, 0, 0.5, 0.07, carvedStone, folly, 36);
    const dome = mesh(
      geom('hemi-dome', () => new T.SphereGeometry(1, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.5)),
      slateRoof,
      0,
      0.92,
      0,
      folly
    );
    dome.scale.set(0.46, 0.28, 0.46);
    const follyLantern = sphere(0, 0.48, 0, 0.11, warmWindow, folly, 2);

    // Manicured Cypress Topiaries in Terracotta Urns
    for (const [tx, tz] of [
      [-1.52, 0.18],
      [-1.52, 0.88],
      [0.54, 0.22],
      [1.62, 0.12],
    ]) {
      taperedCylinder(tx, 0.22, tz, 0.085, 0.06, 0.15, terracotta, fallbackEstate, 20);
      const tree = sphere(tx, 0.54, tz, 0.13, cypressLeaf, fallbackEstate, 3);
      tree.scale.set(0.12, 0.34, 0.12);
    }

    const spot = new T.PointLight('#ffd599', 4.5, 5.5, 2);
    spot.position.set(0, 1.35, 0.45);
    group.add(spot);

    update = ({ key }) => {
      const mode = key || 'garden';
      fallbackEstate.visible = !showModel('estate', true);
      gardenGlow.emissiveIntensity = mode === 'garden' ? 2.2 : 0.75;
      drawingGlow.emissiveIntensity = mode === 'drawing' ? 2.3 : 0.75;
      follyLantern.material = mode === 'pavilion' ? gardenGlow : warmWindow;
      spot.position.set(mode === 'pavilion' ? 1.12 : mode === 'drawing' ? 0 : -0.45, mode === 'drawing' ? 1.65 : 0.95, mode === 'pavilion' ? 0.64 : 0.25);
    };
  }

  /* =========================================================================
     02. OPERA SOL — Baroque Crystal Chandelier, Grand Piano & Supper Vignette
     ========================================================================= */
  function buildDining() {
    const velvetMat = color('#5e1626', 0.0, 0.86, 'woven', {
      sheen: 1.0,
      sheenColor: new T.Color('#d96b84'),
      sheenRoughness: 0.42,
    });
    const ebonyLaquer = color('#111015', 0.08, 0.12, '', { clearcoat: 1.0, clearcoatRoughness: 0.04 });
    const soundboardWood = color('#c89658', 0.04, 0.38, 'wood');
    const damaskLinen = color('#ead5b7', 0.0, 0.78, 'woven', { sheen: 0.45, sheenColor: new T.Color('#fff4e0') });
    const crystalMat = glassMaterial('#fffaf0', 0.94, 0.22, 0.03, 1.56);
    const candleGlow = emissiveMaterial('#fff4d2', '#ffbe6b', 2.6, 0.15);

    const warmLight = new T.PointLight('#ffc37d', 11, 8, 1.8);
    warmLight.position.set(0, 2.25, 0.35);
    group.add(warmLight);

    // Dark parquet & burgundy velvet stage plinth
    platform('#2c121b', 2.48, 0.15);
    roundedCylinder(0, 0.08, 0, 2.15, 0.12, color('#3b1c26', 0.05, 0.45, 'wood'), group);

    // Curved Velvet Proscenium Drapes & Gilded Arch
    ring(0, 1.28, -1.18, 1.56, 0.065, brass, group, Math.PI);
    for (let i = 0; i < 14; i++) {
      const a = (i / 13 - 0.5) * 2.4;
      if (Math.abs(a) < 0.38) continue;
      const dx = Math.sin(a) * 1.62;
      const dz = -Math.cos(a) * 0.55 - 0.72;
      taperedCylinder(dx, 1.18, dz, 0.105, 0.135, 2.18, velvetMat, group, 20);
    }

    // Tiered Baroque Brass & Refractive Crystal Chandelier
    const chandelier = createGroup();
    chandelier.position.set(0, 2.22, 0.12);
    cylinder(0, 0.28, 0, 0.018, 0.52, brass, chandelier, 16);
    for (const [tierY, tierR, drops] of [
      [0.08, 0.52, 12],
      [-0.12, 0.34, 8],
    ]) {
      const crown = ring(0, tierY, 0, tierR, 0.022, brass, chandelier);
      crown.rotation.x = Math.PI / 2;
      for (let i = 0; i < drops; i++) {
        const ang = (i / drops) * Math.PI * 2;
        const cx = Math.cos(ang) * tierR;
        const cz = Math.sin(ang) * tierR;
        const prism = sphere(cx, tierY - 0.09, cz, 0.042, crystalMat, chandelier, 2);
        prism.scale.set(0.032, 0.085, 0.032);
        if (tierR > 0.4 && i % 2 === 0) {
          cylinder(cx, tierY + 0.065, cz, 0.016, 0.09, ivory, chandelier, 12);
          const bulb = sphere(cx, tierY + 0.13, cz, 0.026, candleGlow, chandelier, 2);
          bulb.scale.set(0.022, 0.042, 0.022);
        }
      }
    }

    // Sculpted Bent-Rim Ebony Concert Grand Piano (rear-left of stage)
    const piano = createGroup();
    piano.position.set(-0.68, 0.14, -0.22);
    piano.rotation.y = 0.42;
    const pianoShape = new T.Shape();
    pianoShape.moveTo(-0.48, 0.42);
    pianoShape.lineTo(0.48, 0.42);
    pianoShape.lineTo(0.48, -0.05);
    pianoShape.bezierCurveTo(0.48, -0.45, 0.12, -0.38, 0.04, -0.68);
    pianoShape.bezierCurveTo(-0.04, -0.96, -0.48, -0.92, -0.48, -0.46);
    pianoShape.closePath();
    const rimGeo = geom('piano-rim', () =>
      new T.ExtrudeGeometry(pianoShape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02 }).rotateX(-Math.PI / 2)
    );
    mesh(rimGeo, ebonyLaquer, 0, 0.52, 0, piano);
    const boardGeo = geom('piano-board', () =>
      new T.ExtrudeGeometry(pianoShape, { depth: 0.03, bevelEnabled: false }).rotateX(-Math.PI / 2)
    );
    mesh(boardGeo, soundboardWood, 0, 0.68, 0, piano).scale.set(0.92, 1, 0.92);
    // Raised glossy piano lid + brass prop stick
    const lid = mesh(boardGeo, ebonyLaquer, -0.45, 0.75, 0, piano);
    lid.position.set(0, 0.88, -0.14);
    lid.rotation.z = -0.44;
    cylinder(0.32, 0.82, 0.06, 0.01, 0.34, brass, piano, 12).rotation.z = 0.22;
    // Keyboard bed + ivory keys + 3 tapered legs
    panel(0, 0.58, 0.48, 0.92, 0.08, 0.18, 0.02, ebonyLaquer, piano, 0.008);
    panel(0, 0.615, 0.5, 0.84, 0.03, 0.13, 0.006, ivory, piano, 0.003);
    for (const [lx, lz] of [
      [-0.4, 0.36],
      [0.4, 0.36],
      [-0.18, -0.68],
    ]) {
      taperedCylinder(lx, 0.27, lz, 0.032, 0.02, 0.52, ebonyLaquer, piano, 18);
    }

    // Three evening scene variations in foreground (+Z)
    const supper = createGroup();
    roundedCylinder(0.45, 0.62, 0.48, 0.72, 0.06, damaskLinen, supper);
    taperedCylinder(0.45, 0.36, 0.48, 0.06, 0.22, 0.48, brass, supper, 24);
    // Candelabra & porcelain chargers + crystal coupes
    cylinder(0.45, 0.78, 0.48, 0.022, 0.26, brass, supper, 16);
    sphere(0.45, 0.94, 0.48, 0.028, candleGlow, supper, 2).scale.set(0.022, 0.044, 0.022);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const px = 0.45 + Math.cos(a) * 0.46;
      const pz = 0.48 + Math.sin(a) * 0.46;
      roundedCylinder(px, 0.66, pz, 0.14, 0.02, ivory, supper);
      taperedCylinder(px + 0.12, 0.74, pz - 0.08, 0.048, 0.012, 0.12, crystalMat, supper, 20);
    }

    const salon = createGroup();
    for (const [bx, bz] of [
      [0.25, 0.58],
      [0.98, 0.22],
    ]) {
      roundedCylinder(bx, 0.58, bz, 0.34, 0.045, ivory, salon);
      taperedCylinder(bx, 0.35, bz, 0.03, 0.14, 0.44, brass, salon, 20);
      cylinder(bx, 0.66, bz, 0.045, 0.11, candleGlow, salon, 16);
    }

    const celebration = createGroup();
    roundedCylinder(0.52, 0.58, 0.44, 0.62, 0.06, damaskLinen, celebration);
    taperedCylinder(0.52, 0.34, 0.44, 0.06, 0.2, 0.44, brass, celebration, 24);
    // 3-tier crystal champagne coupe pyramid!
    for (const [ty, ringCount, r] of [
      [0.68, 6, 0.2],
      [0.82, 3, 0.11],
      [0.96, 1, 0],
    ]) {
      for (let i = 0; i < ringCount; i++) {
        const a = (i / ringCount) * Math.PI * 2;
        taperedCylinder(0.52 + Math.cos(a) * r, ty, 0.44 + Math.sin(a) * r, 0.065, 0.018, 0.12, crystalMat, celebration, 20);
      }
    }

    update = ({ key }) => {
      const palettes = {
        supper: ['#ead5b7', '#ffc37d', 11],
        salon: ['#d8b4c8', '#e3adff', 13],
        celebration: ['#f3df9e', '#ffd66b', 16],
      };
      const [cloth, tone, intensity] = palettes[key] || palettes.supper;
      damaskLinen.color.set(cloth);
      warmLight.color.set(tone);
      warmLight.intensity = intensity;
      supper.visible = !key || key === 'supper';
      salon.visible = key === 'salon';
      celebration.visible = key === 'celebration';
    };
  }

  /* =========================================================================
     03. NORTHLINE — Ridged Multifractal Arctic Fjord Relief + Glowing Trails
     ========================================================================= */
  function buildTerrain() {
    // Fallback procedural mesh only visible for ~100ms before northline-relief.glb attaches
    const fallbackGroup = createGroup();
    const base = panel(0, 0.05, 0, 4.8, 3.12, 0.1, 0.04, color('#14202c', 0.16, 0.64));
    base.rotation.x = -Math.PI / 2;
    fallbackGroup.add(base);

    // Subtle translucent Aurora Borealis curtain ribbon shimmering high above the northern ridge
    const auroraPts = [];
    for (let i = 0; i <= 32; i++) {
      const t = i / 32;
      const x = -2.1 + t * 4.2;
      const z = -0.85 + Math.sin(t * Math.PI * 2.2) * 0.35;
      auroraPts.push(new T.Vector3(x, 1.48 + Math.sin(t * 5) * 0.08, z));
    }
    const auroraCurve = new T.CatmullRomCurve3(auroraPts);
    const auroraGeo = new T.TubeGeometry(auroraCurve, 72, 0.055, 8, false);
    auroraGeo.scale(1, 3.6, 0.25);
    geometry.set(auroraGeo, auroraGeo);
    const auroraMat = new T.MeshBasicMaterial({
      color: '#5eead4',
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    materials.set(auroraMat, auroraMat);
    const auroraRibbon = mesh(auroraGeo, auroraMat, 0, 0, 0);

    const trails = {};
    const routeConfigs = {
      fjord: {
        color: '#67e8f9',
        waypoints: [
          [-1.75, -0.35],
          [-1.05, -0.05],
          [-0.38, 0.14],
          [0.32, -0.18],
          [1.08, -0.52],
        ],
      },
      fell: {
        color: '#fcd34d',
        waypoints: [
          [-0.65, 1.05],
          [0.05, 0.72],
          [0.68, 0.36],
          [1.28, -0.08],
          [1.82, -0.45],
        ],
      },
      island: {
        color: '#e879f9',
        waypoints: [
          [-2.05, 0.75],
          [-1.68, 0.28],
          [-1.32, -0.18],
          [-0.88, -0.62],
          [-0.35, -0.95],
        ],
      },
    };

    const buildTrailPoints = (waypoints, sampleY) => {
      const ctrl = new T.CatmullRomCurve3(waypoints.map(([x, z]) => new T.Vector3(x, 0, z)));
      return Array.from({ length: 56 }, (_, step) => {
        const pt = ctrl.getPointAt(step / 55);
        return [pt.x, Math.max(0.16, sampleY(pt.x, pt.z)) + 0.042, pt.z];
      });
    };

    for (const [name, cfg] of Object.entries(routeConfigs)) {
      const pathGroup = createGroup();
      const highlight = emissiveMaterial(cfg.color, cfg.color, 1.45, 0.2);
      const pts = buildTrailPoints(cfg.waypoints, () => 0.24);
      const tube = line(pts, highlight, 0.022, pathGroup);
      const beacons = [pts[0], pts[Math.floor(pts.length / 2)], pts.at(-1)].map(p =>
        sphere(p[0], p[1] + 0.02, p[2], 0.052, highlight, pathGroup, 2)
      );
      trails[name] = { pathGroup, tube, beacons, highlight, waypoints: cfg.waypoints, color: cfg.color };
    }

    update = ({ key }) => {
      const active = key && trails[key] ? key : 'fjord';
      for (const [name, trail] of Object.entries(trails)) {
        trail.pathGroup.visible = name === active;
      }
      auroraMat.color.set(trails[active].color);
      fallbackGroup.visible = !showModel('terrain', true);
    };

    onModelAttached = (slot, model) => {
      if (slot !== 'terrain') return;
      const caster = new T.Raycaster();
      const direction = new T.Vector3(0, -1, 0);
      const origin = new T.Vector3();
      group.updateMatrixWorld(true);
      const heightAt = (x, z) => {
        caster.set(group.localToWorld(origin.set(x, 4.0, z)), direction);
        const hits = caster.intersectObject(model, true);
        const hit = hits.find(h => !/plinth/i.test(h.object.name));
        return hit ? group.worldToLocal(hit.point.clone()).y : 0.16;
      };
      for (const trail of Object.values(trails)) {
        trail.tube.removeFromParent();
        geometry.delete(trail.tube.geometry);
        trail.tube.geometry.dispose();
        const pts = buildTrailPoints(trail.waypoints, heightAt);
        trail.tube = line(pts, trail.highlight, 0.022, trail.pathGroup);
        trail.beacons[0].position.set(pts[0][0], pts[0][1] + 0.02, pts[0][2]);
        const mid = pts[Math.floor(pts.length / 2)];
        trail.beacons[1].position.set(mid[0], mid[1] + 0.02, mid[2]);
        const end = pts.at(-1);
        trail.beacons[2].position.set(end[0], end[1] + 0.02, end[2]);
      }
    };

    tick = elapsed => {
      auroraRibbon.position.y = Math.sin(elapsed * 1.1) * 0.035;
      auroraMat.opacity = 0.15 + Math.sin(elapsed * 1.7) * 0.04;
    };
  }

  /* =========================================================================
     04. AERIS — Optical Glass Flacon on Honed Travertine & River Stone Plinth
     ========================================================================= */
  function buildBottle() {
    const travertine = color('#e2ddd0', 0.01, 0.82, 'stone');
    const pebbleTone = color('#98a2b3', 0.02, 0.72, 'stone');
    const sageStone = color('#7f8c84', 0.02, 0.78, 'stone');
    const contents = color('#dfc280', 0.0, 0.05);

    // Honed travertine gallery plinth + smooth river-worn botanical stones (NO spiky icosahedra!)
    const slab = roundedCylinder(0, 0.08, 0, 1.38, 0.16, travertine);
    slab.scale.set(1.12, 1, 0.88);
    const p1 = sphere(0.92, 0.21, -0.42, 0.28, pebbleTone, group, 3);
    p1.scale.set(0.34, 0.15, 0.25);
    p1.rotation.set(0.08, -0.55, -0.12);
    const p2 = sphere(-0.88, 0.19, 0.36, 0.22, sageStone, group, 3);
    p2.scale.set(0.24, 0.11, 0.19);
    p2.rotation.set(-0.05, 0.42, 0.09);

    // Fallback bottle while aeris-bottle.glb streams in
    const fallbackBottle = createGroup();
    const glass = glassMaterial('#f6f9ff', 0.95, 0.5, 0.04, 1.52);
    panel(0, 1.22, 0, 1.36, 1.92, 0.72, 0.24, glass, fallbackBottle);

    // High-resolution dynamic cotton-rag typography label attached to aeris-bottle.glb
    let variantLabel = null;
    let variantContext = null;
    let variantTexture = null;
    let currentLabelKey = '';

    function drawLabel(scentKey) {
      if (!variantContext || !variantTexture) return;
      const meta = {
        light: ['FIRST LIGHT', 'BERGAMOT · WHITE TEA · SOFT MUSK'],
        rain: ['AFTER RAIN', 'VIOLET LEAF · IRIS · VIRGINIA CEDAR'],
        skin: ['QUIET SKIN', 'GREEN PEAR · AMBRETTE · SANDALWOOD'],
      };
      const [title, notes] = meta[scentKey] || meta.light;
      const w = 768;
      const h = 544;
      variantContext.fillStyle = '#f5f1e7';
      variantContext.fillRect(0, 0, w, h);

      // Subtle double hairline atelier border
      variantContext.strokeStyle = 'rgba(72, 85, 110, 0.38)';
      variantContext.lineWidth = 3;
      variantContext.strokeRect(24, 24, w - 48, h - 48);
      variantContext.strokeStyle = 'rgba(72, 85, 110, 0.16)';
      variantContext.lineWidth = 1.5;
      variantContext.strokeRect(34, 34, w - 68, h - 68);

      variantContext.fillStyle = '#243044';
      variantContext.textAlign = 'center';
      variantContext.font = '300 112px "Cormorant Garamond", Georgia, serif';
      variantContext.fillText('aeris˚', w / 2, 210);

      variantContext.fillStyle = '#475569';
      variantContext.font = '600 30px system-ui, -apple-system, sans-serif';
      variantContext.fillText(title, w / 2, 314);

      variantContext.strokeStyle = 'rgba(71, 85, 105, 0.35)';
      variantContext.beginPath();
      variantContext.moveTo(w / 2 - 96, 358);
      variantContext.lineTo(w / 2 + 96, 358);
      variantContext.stroke();

      variantContext.fillStyle = '#64748b';
      variantContext.font = '500 18px system-ui, -apple-system, sans-serif';
      variantContext.fillText(notes, w / 2, 404);
      variantContext.font = '500 16px system-ui, -apple-system, sans-serif';
      variantContext.fillText('EAU DE PARFUM · 50 ML / 1.7 FL. OZ.', w / 2, 468);

      variantTexture.needsUpdate = true;
    }

    update = ({ key }) => {
      const activeKey = key && ['light', 'rain', 'skin'].includes(key) ? key : 'light';
      const tints = {
        light: ['#e2c583', '#cfa455'],
        rain: ['#8cb8ad', '#649488'],
        skin: ['#dba99d', '#c48375'],
      };
      const [tintHex, attenHex] = tints[activeKey];
      contents.color.set(tintHex);
      fallbackBottle.visible = !showModel('bottle', true);

      const model = loadedModels.get('bottle');
      if (model) {
        model.traverse(node => {
          if (node.isMesh && /liquid/i.test(node.name)) {
            const mats = Array.isArray(node.material) ? node.material : [node.material];
            for (const mat of mats) {
              mat.color?.set(tintHex);
              mat.attenuationColor?.set(attenHex);
            }
          }
        });
      }

      if (variantLabel && currentLabelKey !== activeKey) {
        currentLabelKey = activeKey;
        drawLabel(activeKey);
      }
    };

    onModelAttached = (slot, root) => {
      if (slot !== 'bottle') return;
      let labelNode = null;
      const legacyRules = [];
      root.traverse(node => {
        if (/cotton[-_]paper[-_]label/i.test(node.name)) labelNode = node;
        if (/letterpress[-_]rule/i.test(node.name)) legacyRules.push(node);
      });
      if (!labelNode?.geometry) return;
      for (const r of legacyRules) r.visible = false;

      const sheet = document.createElement('canvas');
      sheet.width = 768;
      sheet.height = 544;
      variantContext = sheet.getContext('2d');
      if (!variantContext) return;
      variantTexture = new T.CanvasTexture(sheet);
      variantTexture.colorSpace = T.SRGBColorSpace;
      variantTexture.anisotropy = mobile ? 2 : 4;

      labelNode.geometry.computeBoundingBox();
      const bb = labelNode.geometry.boundingBox;
      const lw = (bb.max.x - bb.min.x) * 0.96;
      const lh = (bb.max.y - bb.min.y) * 0.94;
      const planeGeo = new T.PlaneGeometry(lw, lh, 24, 4);
      // Match the subtle cylindrical curvature of the label plaque
      const pAttr = planeGeo.attributes.position;
      for (let i = 0; i < pAttr.count; i++) {
        const lx = pAttr.getX(i);
        pAttr.setZ(i, -0.042 * lx * lx);
      }
      planeGeo.computeVertexNormals();
      const labelMat = new T.MeshStandardMaterial({
        map: variantTexture,
        roughness: 0.78,
        metalness: 0.0,
      });
      materials.set(labelMat, labelMat);
      variantLabel = new T.Mesh(planeGeo, labelMat);
      variantLabel.position.set((bb.min.x + bb.max.x) * 0.5, (bb.min.y + bb.max.y) * 0.5, bb.max.z + 0.003);
      labelNode.add(variantLabel);
      currentLabelKey = '';
      drawLabel('light');
    };
  }

  /* =========================================================================
     05. BUDDY PANTRY — Kraft Subscription Box, Gusseted Pouches & Ceramic Bowl
     ========================================================================= */
  function buildPantry(sample = false) {
    platform(sample ? '#9caa80' : '#f2dfba', 2.45, 0.14);
    const kraftCarton = color('#c48f60', 0.0, 0.85, 'paper');
    const kraftInner = color('#dfbe96', 0.0, 0.82, 'paper');
    const pouchMat = color('#3b5bdb', 0.04, 0.34, 'paper', { clearcoat: 0.38, clearcoatRoughness: 0.22 });
    const ceramicBlue = color('#2330bb', 0.05, 0.16, '', { clearcoat: 0.92, clearcoatRoughness: 0.06 });
    const kibbleMat = color('#9c5a2e', 0.0, 0.82, 'stone');

    let labelTexture = null;
    let labelContext = null;
    let labelMaterial = null;
    if (!sample) {
      const sheet = document.createElement('canvas');
      sheet.width = 512;
      sheet.height = 512;
      labelContext = sheet.getContext('2d');
      if (labelContext) {
        labelTexture = new T.CanvasTexture(sheet);
        labelTexture.colorSpace = T.SRGBColorSpace;
        labelMaterial = new T.MeshStandardMaterial({ map: labelTexture, roughness: 0.4 });
        materials.set(labelMaterial, labelMaterial);
      }
    }

    // Open Corrugated Kraft Subscription Mailer Box with angled open flaps!
    const boxGroup = createGroup();
    boxGroup.position.set(sample ? 0 : -0.32, 0.02, 0);
    const bw = sample ? 3.8 : 2.55;
    const bd = 1.56;
    const bh = 0.88;
    box(0, 0.05, 0, bw, 0.08, bd, kraftCarton, boxGroup);
    box(-bw / 2, bh / 2 + 0.04, 0, 0.07, bh, bd, kraftCarton, boxGroup);
    box(bw / 2, bh / 2 + 0.04, 0, 0.07, bh, bd, kraftCarton, boxGroup);
    box(0, bh / 2 + 0.04, -bd / 2, bw, bh, 0.07, kraftCarton, boxGroup);
    box(0, bh * 0.36 + 0.04, bd / 2, bw, bh * 0.68, 0.07, kraftCarton, boxGroup);
    // Open side & front cardboard flaps folded outward naturally
    const frontFlap = box(0, bh * 0.68, bd / 2 + 0.22, bw * 0.98, 0.04, 0.46, kraftInner, boxGroup);
    frontFlap.rotation.x = 0.62;
    const backFlap = box(0, bh + 0.24, -bd / 2 - 0.14, bw * 0.98, 0.52, 0.05, kraftInner, boxGroup);
    backFlap.rotation.x = -0.38;

    // Sculpted Stand-Up Gusseted Kibble Pouches (curved pillow-gusset profile!)
    const pouchGeo = geom('gusset-pouch', () => {
      const g = new T.SphereGeometry(0.44, 36, 28);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i);
        const ny = (y + 0.44) / 0.88; // 0 bottom .. 1 top
        // Wide flat-ish top seal, plump belly at bottom!
        const widthScale = 0.92 + 0.16 * ny;
        const depthScale = (1 - Math.pow(ny, 2.2) * 0.72) * 0.48;
        p.setX(i, p.getX(i) * widthScale);
        p.setY(i, ny * 1.28);
        p.setZ(i, p.getZ(i) * depthScale);
      }
      g.computeVertexNormals();
      return g;
    });

    const packs = Array.from({ length: 6 }, (_, index) => {
      const item = createGroup(boxGroup);
      const col = index % 3;
      const row = Math.floor(index / 3);
      item.position.set((col - 1) * 0.74, 0.1, row === 0 ? 0.24 : -0.32);
      item.rotation.y = (col - 1) * -0.08;
      if (sample) {
        if (index % 3 === 0) {
          const avo = sphere(0, 0.48, 0, 0.34, color('#5c7d47', 0, 0.75, 'stone'), item, 3);
          avo.scale.set(0.28, 0.42, 0.26);
        } else if (index % 3 === 1) {
          roundedCylinder(0, 0.56, 0, 0.28, 0.82, ivory, item);
          roundedCylinder(0, 0.98, 0, 0.3, 0.08, color('#5c82c4', 0, 0.35), item);
        } else {
          mesh(pouchGeo, color('#c97a4b', 0, 0.55, 'paper'), 0, 0, 0, item);
        }
      } else {
        mesh(pouchGeo, pouchMat, 0, 0, 0, item);
        // Heat-sealed top zipper strip
        panel(0, 1.24, 0, 0.52, 0.075, 0.032, 0.02, pouchMat, item, 0.006);
        if (labelMaterial) {
          const lbl = mesh(geom('buddy-pouch-lbl', () => new T.PlaneGeometry(0.56, 0.62)), labelMaterial, 0, 0.66, 0.195, item);
          lbl.rotation.x = -0.09;
        }
      }
      return item;
    });

    // Glossy Cobalt Ceramic Dog Bowl heaped with baked kibble bites beside the box!
    if (!sample) {
      const bowl = createGroup();
      bowl.position.set(1.48, 0.0, 0.46);
      taperedCylinder(0, 0.19, 0, 0.44, 0.52, 0.36, ceramicBlue, bowl, 40);
      roundedCylinder(0, 0.34, 0, 0.38, 0.08, ivory, bowl);
      for (let k = 0; k < 18; k++) {
        const a = k * 2.39996;
        const r = Math.sqrt(k / 18) * 0.29;
        const morsel = sphere(Math.cos(a) * r, 0.39 + (1 - r) * 0.12, Math.sin(a) * r, 0.058, kibbleMat, bowl, 2);
        morsel.scale.set(0.062, 0.042, 0.055);
      }
    }

    update = ({ key, amount, size, ingredient }) => {
      const palette = {
        chicken: ['#ff7542', 'CHICKEN', 'Rice & Pumpkin'],
        salmon: ['#f06595', 'SALMON', 'Oats & Sweet Potato'],
        beef: ['#4c6ef5', 'BEEF', 'Barley & Carrots'],
      };
      const [hex, title, sub] = palette[key] || palette.chicken;
      if (!sample) pouchMat.color.set(hex);

      if (labelContext && labelTexture) {
        labelContext.fillStyle = '#fff8dc';
        labelContext.fillRect(0, 0, 512, 512);
        labelContext.strokeStyle = '#2330bb';
        labelContext.lineWidth = 14;
        labelContext.strokeRect(20, 20, 472, 472);
        labelContext.fillStyle = '#2330bb';
        labelContext.textAlign = 'center';
        labelContext.font = '800 68px Georgia, serif';
        labelContext.fillText('buddy', 256, 140);
        labelContext.fillText('pantry®', 256, 208);
        // Happy smile arc
        labelContext.beginPath();
        labelContext.arc(256, 255, 42, 0.15 * Math.PI, 0.85 * Math.PI);
        labelContext.lineWidth = 12;
        labelContext.stroke();
        labelContext.fillStyle = hex;
        labelContext.fillRect(56, 336, 400, 74);
        labelContext.fillStyle = '#ffffff';
        labelContext.font = '800 40px system-ui, sans-serif';
        labelContext.fillText(title, 256, 387);
        labelContext.fillStyle = '#2330bb';
        labelContext.font = '700 24px system-ui, sans-serif';
        labelContext.fillText(sub, 256, 456);
        labelTexture.needsUpdate = true;
      }

      const scaleFactor = size === 'large' ? 1.12 : 0.95;
      const selectedIngredient = ['Avocados', 'Greek yogurt', 'Red lentils'].indexOf(ingredient);
      const visibleCount = Math.max(sample ? 0 : 1, Math.min(packs.length, Number.isFinite(amount) && amount > 0 ? amount : sample ? 6 : 2));
      for (const [index, item] of packs.entries()) {
        item.visible = index === selectedIngredient || index < visibleCount;
        if (!sample) item.scale.setScalar(scaleFactor);
      }
    };
  }

  /* =========================================================================
     06 & 09. QUEST MART & CHERRY BYTE — High-Craft Designer Toys & Y2K Hardware
     ========================================================================= */
  function buildCollectibles() {
    const isCherry = route === 'cherry-byte';

    // Clean Collector's Turntable Plinth (NO boxy dark background shelves!)
    if (isCherry) {
      roundedCylinder(0, 0.06, 0, 1.52, 0.12, color('#f5e6f8', 0.08, 0.22, '', { clearcoat: 0.9, clearcoatRoughness: 0.08 }));
      roundedCylinder(0, 0.14, 0, 1.24, 0.05, chrome);
    } else {
      roundedCylinder(0, 0.06, 0, 1.54, 0.12, color('#1c2d42', 0.14, 0.52, 'stone'));
      ring(0, 0.13, 0, 1.28, 0.022, brass).rotation.x = Math.PI / 2;
      roundedCylinder(0, 0.13, 0, 1.25, 0.04, color('#2c3f57', 0.1, 0.45, 'stone'));
    }

    const displayLight = new T.SpotLight(isCherry ? '#ffc9e8' : '#ffe6b3', 14, 8, Math.PI / 4, 0.85, 1.8);
    displayLight.position.set(0.6, 3.2, 2.2);
    displayLight.target.position.set(0, 0.95, 0);
    group.add(displayLight, displayLight.target);

    const haloMat = new T.MeshBasicMaterial({
      color: isCherry ? '#f472b6' : '#eab308',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    materials.set(haloMat, haloMat);
    const haloRing = ring(0, 0.165, 0, 1.06, 0.014, haloMat);
    haloRing.rotation.x = Math.PI / 2;

    const items = {};

    // --- QUEST MART ITEMS ---
    // 1. Pocket Player (Ergonomic handheld console + backlit pixel screen!)
    {
      const item = createGroup();
      items['pocket-player'] = item;
      const shellPutty = color('#d9d7b6', 0.02, 0.36, '', { clearcoat: 0.35, clearcoatRoughness: 0.2 });
      const berryBtn = color('#cf5c47', 0.05, 0.2, '', { clearcoat: 0.85, clearcoatRoughness: 0.08 });
      const lcdGlow = emissiveMaterial('#8fa876', '#b8d88b', 0.55, 0.25);

      panel(0, 1.08, 0, 1.14, 1.68, 0.3, 0.14, shellPutty, item, 0.032);
      // Recessed dark glass screen lens bezel
      panel(0, 1.42, 0.155, 0.88, 0.68, 0.03, 0.06, color('#222c3c', 0.1, 0.14, '', { clearcoat: 0.95 }), item, 0.008);
      // Backlit pixel LCD display + tiny pixel tree & hero relief
      panel(0, 1.42, 0.172, 0.64, 0.48, 0.015, 0.02, lcdGlow, item, 0.004);
      panel(-0.14, 1.38, 0.182, 0.12, 0.18, 0.01, 0.015, color('#3b5234', 0, 0.6), item, 0.002);
      panel(0.12, 1.34, 0.182, 0.08, 0.11, 0.01, 0.012, color('#243822', 0, 0.6), item, 0.002);
      // Red power indicator LED
      sphere(-0.36, 1.46, 0.174, 0.022, emissiveMaterial('#ef4444', '#ff5555', 2.0), item, 2);
      // Sculpted Cross D-Pad
      panel(-0.27, 0.78, 0.168, 0.31, 0.1, 0.045, 0.018, ink, item, 0.008);
      panel(-0.27, 0.78, 0.168, 0.1, 0.31, 0.045, 0.018, ink, item, 0.008);
      // Convex glossy A / B buttons + pill Select/Start buttons
      for (const [bx, by] of [
        [0.18, 0.74],
        [0.35, 0.83],
      ]) {
        const btn = cylinder(bx, by, 0.172, 0.072, 0.045, berryBtn, item, 28);
        btn.rotation.x = Math.PI / 2;
      }
      for (const sx of [-0.08, 0.08]) {
        const pill = panel(sx, 0.48, 0.165, 0.11, 0.036, 0.025, 0.016, color('#64707d', 0, 0.6), item, 0.004);
        pill.rotation.z = 0.42;
      }
      item.rotation.x = -0.08;
    }

    // 2. Mosswood Tales Cartridge (fallback; replaced immediately by quest-mart-mosswood.glb!)
    {
      const item = createGroup();
      items.mosswood = item;
      panel(0, 1.02, 0, 1.08, 1.24, 0.22, 0.05, color('#84a386', 0.04, 0.42), item);
    }

    // 3. Puddle Cat (Smooth Designer Vinyl Loafing Tabby Cat Figurine on Raindrop Puddle!)
    {
      const item = createGroup();
      items['puddle-cat'] = item;
      const tabbyVinyl = color('#eb964b', 0.02, 0.24, '', { clearcoat: 0.82, clearcoatRoughness: 0.12 });
      const stripeBrown = color('#9c4f23', 0.02, 0.32, '', { clearcoat: 0.6 });
      const creamBelly = color('#fff1d0', 0.0, 0.35, '', { clearcoat: 0.5 });
      const puddleGlass = glassMaterial('#8fd3f4', 0.86, 0.18, 0.05, 1.333);

      // Glossy translucent raindrop puddle base
      const puddle = roundedCylinder(0, 0.18, 0.04, 0.78, 0.045, puddleGlass, item);
      puddle.scale.set(1.08, 1, 0.92);

      // Smooth chubby cat loaf body (high-subdivision spheres, ZERO cubes!)
      const body = sphere(0, 0.58, -0.04, 0.54, tabbyVinyl, item, 4);
      body.scale.set(0.52, 0.4, 0.62);
      // Tucked front paws + cream chest patch
      const chest = sphere(0, 0.54, 0.34, 0.32, creamBelly, item, 3);
      chest.scale.set(0.32, 0.28, 0.22);
      for (const px of [-0.16, 0.16]) {
        const paw = sphere(px, 0.27, 0.42, 0.14, creamBelly, item, 3);
        paw.scale.set(0.13, 0.085, 0.16);
      }
      // Round vinyl cat head
      const head = sphere(0, 0.96, 0.26, 0.42, tabbyVinyl, item, 4);
      head.scale.set(0.45, 0.39, 0.38);
      // Sculpted rounded cat ears + pink inner ear
      for (const sx of [-1, 1]) {
        const ear = taperedCylinder(sx * 0.25, 1.29, 0.24, 0.022, 0.145, 0.26, tabbyVinyl, item, 24);
        ear.scale.z = 0.62;
        ear.rotation.z = -sx * 0.34;
        // Cute glossy bead eyes + blush cheeks
        const eye = sphere(sx * 0.155, 0.98, 0.6, 0.042, ink, item, 2);
        eye.scale.set(0.042, 0.048, 0.025);
        sphere(sx * 0.168, 0.995, 0.622, 0.013, ivory, item, 1);
        const blush = sphere(sx * 0.24, 0.9, 0.57, 0.045, color('#f48fb1', 0, 0.4), item, 2);
        blush.scale.set(0.055, 0.032, 0.02);
      }
      // Tiny pink nose + tabby forehead stripes + curled tail
      sphere(0, 0.92, 0.63, 0.028, color('#e57373', 0, 0.3), item, 2).scale.set(0.034, 0.024, 0.02);
      for (const zOff of [-0.28, -0.1, 0.08]) {
        const stripe = sphere(0, 0.95, zOff, 0.24, stripeBrown, item, 2);
        stripe.scale.set(0.32, 0.045, 0.055);
      }
      line(
        [
          [0.24, 0.42, -0.52],
          [0.54, 0.48, -0.36],
          [0.58, 0.72, -0.12],
          [0.46, 0.84, 0.02],
        ],
        tabbyVinyl,
        0.072,
        item
      );
    }

    // 4. Wayfinder Notes (Leather-bound Explorer Journal + Brass & Glass Pocket Compass!)
    {
      const item = createGroup();
      items.wayfinder = item;
      const leather = color('#7c4a32', 0.02, 0.62, 'stone');
      const pages = color('#f6ecd2', 0.0, 0.82, 'paper');
      const journal = createGroup(item);
      journal.position.set(-0.06, 0.68, 0);
      journal.rotation.set(-0.48, 0.28, -0.08);
      panel(0, 0, 0, 1.08, 1.38, 0.22, 0.06, leather, journal, 0.02);
      panel(0.03, 0, 0, 1.0, 1.3, 0.17, 0.03, pages, journal, 0.008);
      // Wrap-around leather strap + brass snap buckle + crimson ribbon
      panel(0, 0, 0, 1.11, 0.14, 0.24, 0.03, color('#4e2c1d', 0.04, 0.55), journal, 0.008);
      cylinder(0.36, 0, 0.13, 0.055, 0.02, brass, journal, 24).rotation.x = Math.PI / 2;
      panel(0.12, -0.74, 0, 0.08, 0.22, 0.012, 0.01, color('#c94a38', 0, 0.7), journal, 0.003);

      // Gleaming Brass & Glass Pocket Compass perched beside/on the journal
      const compass = createGroup(journal);
      compass.position.set(0.18, 0.26, 0.16);
      roundedCylinder(0, 0, 0, 0.24, 0.07, brass, compass);
      compass.children[0].rotation.x = Math.PI / 2;
      roundedCylinder(0, 0, 0.025, 0.2, 0.03, ivory, compass).rotation.x = Math.PI / 2;
      panel(0, 0.06, 0.045, 0.03, 0.14, 0.01, 0.008, color('#d64535', 0.2, 0.3), compass, 0.002);
      ring(0, 0.28, 0, 0.055, 0.014, brass, compass);
      const lens = sphere(0, 0, 0.03, 0.2, glassMaterial('#ffffff', 0.9, 0.08, 0.03), compass, 2);
      lens.scale.set(0.2, 0.2, 0.06);
    }

    // 5. Little Bolt (Articulated Retro Anodized-Mint & Brass Desk Companion Robot!)
    {
      const item = createGroup();
      items['little-bolt'] = item;
      const mintMetal = color('#84b8ad', 0.35, 0.28, 'metal', { clearcoat: 0.65, clearcoatRoughness: 0.12 });
      const crtEye = emissiveMaterial('#fbbf24', '#f59e0b', 2.2, 0.15);

      // Rounded rubber caterpillar treads + brass bogie wheels
      for (const sx of [-0.3, 0.3]) {
        panel(sx, 0.31, 0, 0.18, 0.24, 0.56, 0.1, ink, item, 0.02).rotation.y = Math.PI / 2;
        for (const zOff of [-0.16, 0.16]) {
          cylinder(sx + Math.sign(sx) * 0.095, 0.31, zOff, 0.075, 0.03, brass, item, 20).rotation.z = Math.PI / 2;
        }
      }
      // Torso with analog chest dial + wind-up key on back
      panel(0, 0.74, 0, 0.72, 0.66, 0.48, 0.12, mintMetal, item, 0.028);
      roundedCylinder(0, 0.74, 0.25, 0.18, 0.04, brass, item).rotation.x = Math.PI / 2;
      roundedCylinder(0, 0.74, 0.265, 0.145, 0.02, ivory, item).rotation.x = Math.PI / 2;
      // Wind-up key on back
      cylinder(0, 0.74, -0.32, 0.025, 0.18, brass, item, 16).rotation.x = Math.PI / 2;
      for (const ky of [0.64, 0.84]) ring(0, ky, -0.42, 0.085, 0.02, brass, item).rotation.y = Math.PI / 2;

      // Articulated arms
      for (const sx of [-0.46, 0.46]) {
        sphere(sx, 0.88, 0, 0.085, brass, item, 2);
        line(
          [
            [sx, 0.88, 0],
            [sx * 1.16, 0.68, 0.08],
            [sx * 1.08, 0.52, 0.2],
          ],
          mintMetal,
          0.048,
          item
        );
      }
      // Rounded CRT Visor Head + Coiled Antenna
      panel(0, 1.32, 0.02, 0.78, 0.48, 0.46, 0.15, mintMetal, item, 0.03);
      panel(0, 1.32, 0.255, 0.6, 0.28, 0.035, 0.09, ink, item, 0.01);
      for (const ex of [-0.15, 0.15]) {
        sphere(ex, 1.33, 0.278, 0.055, crtEye, item, 2).scale.set(0.06, 0.06, 0.02);
      }
      cylinder(0, 1.66, 0.02, 0.018, 0.24, brass, item, 14);
      sphere(0, 1.8, 0.02, 0.058, emissiveMaterial('#ef4444', '#f87171', 1.8), item, 2);
    }

    // 6. Tiny Hero (Forged Polished-Steel Adventurer Sword & Enamel Kite Shield in Mossy Rune Stone!)
    {
      const item = createGroup();
      items['tiny-hero'] = item;
      const forgedSteel = color('#e2e8f0', 0.96, 0.12, 'metal', { clearcoat: 0.35 });
      const runeStone = color('#57636e', 0.04, 0.84, 'stone');
      const royalEnamel = color('#2b4c7e', 0.12, 0.22, '', { clearcoat: 0.9 });

      // Sculpted mossy boulder base
      const rock = sphere(0, 0.34, -0.06, 0.56, runeStone, item, 3);
      rock.scale.set(0.68, 0.36, 0.54);

      // Heroic Sword tilted at dramatic angle
      const sword = createGroup(item);
      sword.position.set(-0.08, 0.98, 0.02);
      sword.rotation.set(0.12, 0.18, -0.24);
      // Tapered diamond-section steel blade
      const bladeShape = new T.Shape();
      bladeShape.moveTo(-0.095, -0.58);
      bladeShape.lineTo(0.095, -0.58);
      bladeShape.lineTo(0.072, 0.34);
      bladeShape.lineTo(0, 0.58);
      bladeShape.lineTo(-0.072, 0.34);
      bladeShape.closePath();
      const bladeGeo = geom('hero-blade', () =>
        new T.ExtrudeGeometry(bladeShape, { depth: 0.028, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.016 }).translate(0, 0, -0.014)
      );
      mesh(bladeGeo, forgedSteel, 0, 0, 0, sword);
      // Sculpted brass crossguard + leather grip + pommel
      panel(0, -0.58, 0, 0.48, 0.075, 0.075, 0.028, brass, sword, 0.012);
      cylinder(0, -0.76, 0, 0.042, 0.28, color('#5c3824', 0, 0.72, 'woven'), sword, 20);
      sphere(0, -0.93, 0, 0.072, brass, sword, 3);
      // Reversed orientation so hilt is UP!
      sword.rotation.z = Math.PI - 0.24;

      // Enameled Adventurer Kite Shield leaning against the stone
      const shield = createGroup(item);
      shield.position.set(0.28, 0.58, 0.28);
      shield.rotation.set(-0.28, 0.38, -0.12);
      panel(0, 0, 0, 0.54, 0.66, 0.045, 0.16, brass, shield, 0.014);
      panel(0, 0, 0.018, 0.45, 0.57, 0.03, 0.13, royalEnamel, shield, 0.008);
      sphere(0, 0.02, 0.048, 0.085, brass, shield, 2).scale.set(0.085, 0.085, 0.035);
    }

    // --- CHERRY BYTE Y2K ITEMS ---
    // 7. Double Cherry Charm (Refractive Ruby-Pink Blown Glass Cherries + Chrome Clasp!)
    {
      const item = createGroup();
      items.charm = item;
      const rubyGlass = new T.MeshPhysicalMaterial({
        color: new T.Color('#ff2e88'),
        metalness: 0.0,
        roughness: 0.03,
        transmission: 0.88,
        ior: 1.52,
        thickness: 0.65,
        attenuationColor: new T.Color('#be125d'),
        attenuationDistance: 0.55,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
      });
      materials.set(rubyGlass, rubyGlass);
      const limeAcrylic = new T.MeshPhysicalMaterial({
        color: new T.Color('#a3e635'),
        roughness: 0.08,
        transmission: 0.68,
        ior: 1.49,
        thickness: 0.22,
        clearcoat: 1.0,
      });
      materials.set(limeAcrylic, limeAcrylic);

      // Liquid-chrome split keyring + swivel clasp at top
      ring(0, 1.68, 0, 0.19, 0.034, chrome, item);
      ring(0, 1.47, 0, 0.068, 0.02, chrome, item).rotation.y = Math.PI / 2;

      // Two plump high-subdivision blown-glass cherries with natural top dimples!
      const cherryGeo = geom('y2k-cherry', () => {
        const g = new T.SphereGeometry(0.36, 48, 36);
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i);
          const y = p.getY(i);
          const z = p.getZ(i);
          const rXZ = Math.hypot(x, z);
          // Heart-like cherry crown dimple at +Y
          if (y > 0) {
            const dimple = Math.exp(-Math.pow(rXZ / 0.16, 2)) * 0.095;
            p.setY(i, y - dimple);
          }
          p.setX(i, x * 1.05);
          p.setZ(i, z * 1.02);
        }
        g.computeVertexNormals();
        return g;
      });

      for (const [cx, cy, cz] of [
        [-0.36, 0.64, 0.06],
        [0.36, 0.69, -0.05],
      ]) {
        mesh(cherryGeo, rubyGlass, cx, cy, cz, item);
        // Glossy curved lime stem meeting at chrome bail
        line(
          [
            [cx, cy + 0.28, cz],
            [cx * 0.58, 1.12, cz * 0.5],
            [0, 1.42, 0],
          ],
          limeAcrylic,
          0.026,
          item
        );
      }

      // Translucent acid-lime acrylic leaf at stem junction
      const leafShape = new T.Shape();
      leafShape.moveTo(0, 0);
      leafShape.quadraticCurveTo(0.24, 0.18, 0.52, 0.04);
      leafShape.quadraticCurveTo(0.24, -0.16, 0, 0);
      const leafGeo = geom('y2k-leaf', () =>
        new T.ExtrudeGeometry(leafShape, { depth: 0.028, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012 })
      );
      const leaf = mesh(leafGeo, limeAcrylic, 0.01, 1.32, 0.02, item);
      leaf.rotation.set(0.25, -0.2, 0.22);
    }

    // 8. Flashback Cam (Translucent Pink Polycarbonate & Liquid-Chrome Y2K Cyber-Shot Digicam!)
    {
      const item = createGroup();
      items.camera = item;
      const pinkPoly = new T.MeshPhysicalMaterial({
        color: new T.Color('#f472b6'),
        roughness: 0.09,
        transmission: 0.62,
        ior: 1.49,
        thickness: 0.45,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
      });
      materials.set(pinkPoly, pinkPoly);
      const coatedLens = new T.MeshPhysicalMaterial({
        color: new T.Color('#1e1b4b'),
        metalness: 0.1,
        roughness: 0.02,
        transmission: 0.45,
        ior: 1.62,
        clearcoat: 1.0,
        iridescence: 0.92,
        iridescenceIOR: 1.42,
      });
      materials.set(coatedLens, coatedLens);

      // Compact rounded Y2K camera body + brushed chrome sliding faceplate
      panel(0, 0.92, 0, 1.48, 0.94, 0.42, 0.16, pinkPoly, item, 0.036);
      panel(-0.22, 0.92, 0.215, 0.92, 0.86, 0.04, 0.12, chrome, item, 0.016);
      // 3-step telescoping chrome zoom barrel + multi-coated optical glass lens!
      for (const [r, z, len, mat] of [
        [0.36, 0.24, 0.1, chrome],
        [0.3, 0.31, 0.1, color('#cbd5e1', 0.95, 0.15, 'metal')],
        [0.24, 0.37, 0.08, ink],
      ]) {
        cylinder(0.22, 0.89, z, r, len, mat, item, 48).rotation.x = Math.PI / 2;
      }
      const frontElement = sphere(0.22, 0.89, 0.39, 0.2, coatedLens, item, 3);
      frontElement.scale.set(0.2, 0.2, 0.06);
      // Xenon flash window + optical viewfinder + chrome shutter button
      panel(-0.44, 1.18, 0.245, 0.28, 0.13, 0.025, 0.03, glassMaterial('#fef9c3', 0.85, 0.1, 0.06), item, 0.005);
      cylinder(-0.14, 1.18, 0.245, 0.055, 0.025, coatedLens, item, 24).rotation.x = Math.PI / 2;
      cylinder(0.46, 1.43, 0, 0.11, 0.06, chrome, item, 28);
      ring(-0.78, 1.16, 0, 0.065, 0.016, chrome, item);
    }

    // 9. Daydream Phones (Spun-Chrome & Pastel-Pink Velvet Y2K On-Ear Headphones!)
    {
      const item = createGroup();
      items.headphones = item;
      const pinkCushion = color('#f9a8d4', 0.0, 0.84, 'woven', { sheen: 1.0, sheenColor: new T.Color('#ffe4f2') });
      const limeRing = color('#bef264', 0.1, 0.18, '', { clearcoat: 0.9 });

      // Spring-chrome headband + padded top band
      const band = ring(0, 1.06, 0, 0.64, 0.032, chrome, item, Math.PI * 1.06);
      band.rotation.z = -0.03 * Math.PI;
      const topPad = ring(0, 1.06, 0, 0.64, 0.052, pinkCushion, item, Math.PI * 0.56);
      topPad.rotation.z = Math.PI * 0.22;

      for (const sx of [-1, 1]) {
        const cup = createGroup(item);
        cup.position.set(sx * 0.61, 0.82, 0);
        cup.rotation.z = sx * 0.16;
        // Plush earpad cushion
        ring(0, 0, 0, 0.24, 0.095, pinkCushion, cup).rotation.y = Math.PI / 2;
        // Lime accent ring + spun-chrome outer shell + gimbal yoke
        roundedCylinder(sx * 0.06, 0, 0, 0.29, 0.05, limeRing, cup).rotation.z = Math.PI / 2;
        roundedCylinder(sx * 0.11, 0, 0, 0.27, 0.07, chrome, cup).rotation.z = Math.PI / 2;
        cylinder(sx * 0.15, 0.16, 0, 0.022, 0.28, chrome, cup, 16);
      }
    }

    // 10. Star Pal (Puffy Liquid-Chrome 5-Point Y2K Star Keychain with Glowing Lime Core!)
    {
      const item = createGroup();
      items.star = item;
      const limeGlow = new T.MeshPhysicalMaterial({
        color: new T.Color('#d9f99d'),
        emissive: new T.Color('#84cc16'),
        emissiveIntensity: 0.35,
        roughness: 0.12,
        transmission: 0.55,
        thickness: 0.3,
        clearcoat: 1.0,
      });
      materials.set(limeGlow, limeGlow);

      const makeStarShape = (outerR, innerR) => {
        const s = new T.Shape();
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
          const r = i % 2 === 0 ? outerR : innerR;
          if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        s.closePath();
        return s;
      };

      const outerStarGeo = geom('y2k-chrome-star', () =>
        new T.ExtrudeGeometry(makeStarShape(0.62, 0.29), {
          depth: 0.14,
          bevelEnabled: true,
          bevelThickness: 0.075,
          bevelSize: 0.065,
          bevelSegments: 8,
        }).translate(0, 0, -0.07)
      );
      const innerStarGeo = geom('y2k-lime-star', () =>
        new T.ExtrudeGeometry(makeStarShape(0.36, 0.17), {
          depth: 0.19,
          bevelEnabled: true,
          bevelThickness: 0.055,
          bevelSize: 0.045,
          bevelSegments: 6,
        }).translate(0, 0, -0.095)
      );

      mesh(outerStarGeo, chrome, 0, 0.92, 0, item);
      mesh(innerStarGeo, limeGlow, 0, 0.92, 0, item);
      // Cute Y2K smile & eyes on the star core!
      for (const ex of [-0.08, 0.08]) sphere(ex, 0.96, 0.155, 0.024, ink, item, 2);
      const smile = ring(0, 0.89, 0.15, 0.055, 0.012, ink, item, Math.PI * 0.8);
      smile.rotation.z = Math.PI * 1.1;
      // Top jump ring & chrome keyring
      ring(0, 1.62, 0, 0.065, 0.018, chrome, item).rotation.y = Math.PI / 2;
      ring(0, 1.79, 0, 0.17, 0.03, chrome, item);
    }

    update = ({ key }) => {
      const defaultKey = isCherry ? 'charm' : 'pocket-player';
      const active = key && items[key] ? key : defaultKey;
      for (const [name, item] of Object.entries(items)) item.visible = name === active;
      for (const formaSlot of ['pocket-player', 'mosswood', 'charm', 'camera']) {
        if (showModel(formaSlot, active === formaSlot) && items[formaSlot]) {
          items[formaSlot].visible = false;
        }
      }

      if (isCherry) {
        const idx = ['charm', 'camera', 'headphones', 'star'].indexOf(active);
        const hue = ['#f472b6', '#818cf8', '#34d399', '#a3e635'][idx] || '#f472b6';
        displayLight.color.set(hue);
        haloMat.color.set(hue);
      } else {
        const hue = {
          'pocket-player': '#a3e635',
          mosswood: '#34d399',
          'puddle-cat': '#fb923c',
          wayfinder: '#fbbf24',
          'little-bolt': '#38bdf8',
          'tiny-hero': '#f472b6',
        }[active] || '#eab308';
        haloMat.color.set(hue);
      }
    };
  }

  /* =========================================================================
     07. MAISON VELA — Sculptural 925 Silver, 18k Gold & Baroque Pearl Trio
     ========================================================================= */
  function buildJewelry() {
    // Dark honed volcanic basalt museum plinth with brushed champagne-brass inlay
    roundedCylinder(0, 0.05, 0, 1.56, 0.1, color('#141418', 0.08, 0.68, 'stone'));
    ring(0, 0.105, 0, 1.18, 0.012, brass).rotation.x = Math.PI / 2;
    roundedCylinder(0, 0.2, 0, 1.16, 0.2, color('#1e1e24', 0.06, 0.54, 'stone'));

    // Smooth fallback forms only shown for ~80ms while GLBs load
    const polishedSilver = color('#efeee9', 1.0, 0.07, '', { clearcoat: 0.3 });
    const brushedSilver = color('#e7e6e0', 1.0, 0.16, 'metal');
    const gold18k = color('#ebd094', 1.0, 0.13);
    const pearlMat = color('#faf5ec', 0.03, 0.13, '', {
      clearcoat: 0.94,
      iridescence: 0.85,
      iridescenceIOR: 1.36,
    });

    const pieces = {};
    for (const key of ['orbit', 'arc', 'line']) {
      const item = createGroup();
      pieces[key] = item;
      if (key === 'orbit') {
        const b = ring(0, 1.05, 0, 0.56, 0.13, polishedSilver, item);
        b.rotation.set(-0.34, 0.42, -0.22);
      } else if (key === 'arc') {
        const b = ring(0, 1.02, 0, 0.64, 0.095, brushedSilver, item, Math.PI * 1.62);
        b.rotation.set(0.44, -0.36, 0.18);
      } else {
        const p = sphere(0, 0.88, 0, 0.34, pearlMat, item, 3);
        p.scale.set(0.32, 0.43, 0.3);
        ring(0, 1.42, 0, 0.06, 0.015, gold18k, item);
      }
    }

    update = ({ key }) => {
      const active = key && pieces[key] ? key : 'orbit';
      for (const slot of ['orbit', 'arc', 'line']) {
        const isActive = slot === active;
        const modelShown = showModel(slot, isActive);
        pieces[slot].visible = isActive && !modelShown;
      }
    };
  }

  /* =========================================================================
     08. STILLFORM — Solid Oak, Walnut & Black Ash Danish-Japandi Seating
     ========================================================================= */
  function buildFurniture() {
    const frame = color('#c49b6c', 0.02, 0.46, 'wood');
    const weave = color('#d2b78e', 0.0, 0.84, 'woven');
    const limestone = color('#dcd8ce', 0.01, 0.84, 'stone');

    // Subtle honed architectural travertine floor plinth
    roundedCylinder(0, -0.055, 0, 1.95, 0.11, limestone).scale.set(1.18, 1, 0.92);

    // Fallback silhouettes while stillform-chair.glb / stillform-bench.glb attach
    const pieces = {
      chair: createGroup(),
      bench: createGroup(),
    };
    panel(0, 0.88, 0, 1.05, 0.08, 1.02, 0.05, weave, pieces.chair).rotation.x = -Math.PI / 2;
    panel(0, 0.88, 0, 2.35, 0.08, 0.85, 0.05, weave, pieces.bench).rotation.x = -Math.PI / 2;

    update = ({ key, variant }) => {
      const activeSlot = key === 'bench' ? 'bench' : 'chair';
      pieces.chair.visible = activeSlot === 'chair';
      pieces.bench.visible = activeSlot === 'bench';

      const finishColors = {
        oak: ['#b98c58', '#dfd0b2', 0.44],
        walnut: ['#633a26', '#cbb28c', 0.36],
        ash: ['#232726', '#8d948d', 0.5],
      };
      const [woodHex, cordHex, woodRough] = finishColors[variant] || finishColors.oak;
      frame.color.set(woodHex);
      frame.roughness = woodRough;
      weave.color.set(cordHex);

      for (const slot of ['chair', 'bench']) {
        const shouldShow = slot === activeSlot;
        if (!showModel(slot, shouldShow)) continue;
        pieces[slot].visible = false;
        loadedModels.get(slot).traverse(node => {
          if (!node.isMesh) return;
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          for (const material of mats) {
            const label = (material.name + ' ' + node.name).toLowerCase();
            if (/wood|frame|leg|oak|splat|backrest|stretcher|divider|rail/.test(label)) {
              material.color?.set(woodHex);
              material.roughness = woodRough;
            } else if (/weave|cord|seat/.test(label)) {
              material.color?.set(cordHex);
            }
          }
        });
      }
    };
  }

  /* =========================================================================
     10. RAW INDEX — Brutalist Concrete Plinth, Risograph Monographs & Chair Study
     ========================================================================= */
  function buildArchive() {
    const rawConcrete = color('#9e9b93', 0.02, 0.88, 'stone');
    const darkConcrete = color('#3a3936', 0.04, 0.82, 'stone');
    const vermilion = color('#ff3c22', 0.02, 0.52, 'paper');
    const newsprint = color('#ebe7dc', 0.0, 0.84, 'paper');
    const birchPly = color('#cfa672', 0.02, 0.46, 'wood');

    // Cast board-formed brutalist concrete plinth
    panel(0, 0.08, 0, 3.85, 2.35, 0.16, 0.02, rawConcrete, group, 0.006).rotation.x = -Math.PI / 2;

    // Specimen 0 (All / Editorial): Stacked Swiss-bound Risograph Monographs + Optical Press Loupe
    const printStack = createGroup();
    printStack.position.set(-1.05, 0.16, 0.18);
    for (const [idx, [rotY, col, thick]] of [
      [0.08, darkConcrete, 0.11],
      [-0.06, newsprint, 0.13],
      [0.14, vermilion, 0.1],
    ].entries()) {
      const book = createGroup(printStack);
      book.position.y = idx * 0.12 + 0.06;
      book.rotation.y = rotY;
      panel(0, 0, 0, 1.12, thick, 1.46, 0.015, col, book, 0.005);
      panel(0.03, 0, 0, 1.06, thick * 0.82, 1.4, 0.008, newsprint, book, 0.002);
      // Belly-band
      if (idx === 1) panel(0, 0, 0, 1.13, thick * 1.03, 0.34, 0.01, vermilion, book, 0.003);
    }
    // Anodized aluminum press loupe resting on top monograph
    taperedCylinder(-0.88, 0.64, 0.32, 0.135, 0.18, 0.22, ink, group, 32);
    sphere(-0.88, 0.745, 0.32, 0.128, glassMaterial('#ffffff', 0.9, 0.1, 0.03), group, 2).scale.set(0.128, 0.032, 0.128);

    // Specimen 1 (Places): Cantilevered Brutalist Concrete Stairwell Monolith + Vermilion Light Slab
    const stairStudy = createGroup();
    stairStudy.position.set(0.12, 0.16, -0.24);
    box(-0.28, 0.88, -0.18, 0.18, 1.76, 1.18, rawConcrete, stairStudy);
    for (let step = 0; step < 7; step++) {
      box(0.06 + step * 0.11, 0.22 + step * 0.18, -0.24 + step * 0.1, 0.56, 0.08, 0.26, rawConcrete, stairStudy);
    }
    const redBeam = box(0.18, 0.94, 0.12, 0.035, 1.56, 0.64, vermilion, stairStudy);
    redBeam.rotation.z = -0.36;

    // Specimen 2 (Objects): Molded Plywood & Tubular Chrome Atelier Chair Study
    const chairStudy = createGroup();
    chairStudy.position.set(1.18, 0.185, 0.22);
    chairStudy.rotation.y = -0.44;
    // Tubular chrome cantilevered sled base
    line(
      [
        [-0.32, 0.02, 0.32],
        [-0.32, 0.02, -0.32],
        [-0.32, 0.52, -0.28],
        [0.32, 0.52, -0.28],
        [0.32, 0.02, -0.32],
        [0.32, 0.02, 0.32],
      ],
      chrome,
      0.022,
      chairStudy
    );
    for (const sx of [-0.28, 0.28]) {
      line(
        [
          [sx, 0.52, -0.26],
          [sx, 0.98, -0.34],
        ],
        chrome,
        0.02,
        chairStudy
      );
    }
    // Curved molded plywood seat & backrest
    const seatPly = panel(0, 0.55, 0.02, 0.72, 0.045, 0.68, 0.08, birchPly, chairStudy, 0.01);
    seatPly.rotation.x = 0.06;
    const backPly = panel(0, 0.98, -0.34, 0.68, 0.36, 0.045, 0.08, vermilion, chairStudy, 0.01);
    backPly.rotation.x = -0.14;

    const groups = [printStack, stairStudy, chairStudy];
    update = ({ key, discipline }) => {
      const activeIdx =
        route === 'index-sample'
          ? { Design: 0, Engineering: 1, Content: 0, Systems: 2 }[discipline] ?? -1
          : { art: 0, places: 1, objects: 2 }[key] ?? -1;

      for (const [idx, g] of groups.entries()) {
        const focus = activeIdx < 0 || activeIdx === idx;
        g.position.y = 0.16 + (activeIdx === idx ? 0.12 : 0);
        g.scale.setScalar(activeIdx === idx ? 1.08 : focus ? 1.0 : 0.92);
      }
    };
  }

  /* =========================================================================
     11. CIPHER GRID — Zero-Trust Hardware & Fiber-Optic Topology Diorama
     ========================================================================= */
  function buildNetwork() {
    const obsidian = color('#0c1821', 0.35, 0.32, 'metal', { clearcoat: 0.5, clearcoatRoughness: 0.18 });
    const anodizedAlum = color('#1e3340', 0.78, 0.26, 'metal');
    const cyanIdle = emissiveMaterial('#0e3a47', '#38bdf8', 0.95, 0.22);
    const cyanActive = emissiveMaterial('#164e63', '#67e8f9', 2.6, 0.15);
    const emeraldSafe = emissiveMaterial('#064e3b', '#34d399', 2.2, 0.18);
    const smokedEnclosure = glassMaterial('#38bdf8', 0.76, 0.25, 0.08, 1.49);

    // Machined Obsidian Tactical Topology Baseplate + Concentric Radar Grid Rings
    roundedCylinder(0, 0.06, 0, 2.38, 0.12, obsidian);
    for (const r of [0.85, 1.55, 2.18]) {
      ring(0, 0.125, 0, r, 0.008, color('#1e4454', 0.4, 0.3)).rotation.x = Math.PI / 2;
    }

    const coords = [
      [-1.42, 0.12, 0.38], // A.01 Edge Gateway
      [0.0, 0.12, -0.28], // A.02 Core Compute Tower
      [1.42, 0.12, 0.34], // A.03 HSM Key Vault
    ];
    const nodeRings = new Map();
    const nodeBeacons = new Map();

    // Node A.01: Edge Gateway (Finned Anodized Firewall Blade Cluster)
    {
      const [x, y, z] = coords[0];
      const gw = createGroup();
      gw.position.set(x, y, z);
      roundedCylinder(0, 0.04, 0, 0.52, 0.08, anodizedAlum, gw);
      for (let b = -2; b <= 2; b++) {
        panel(b * 0.12, 0.48, 0, 0.068, 0.76, 0.54, 0.03, obsidian, gw, 0.008);
        box(b * 0.12, 0.56, 0.278, 0.022, 0.42, 0.015, cyanIdle, gw);
      }
      const shield = ring(0, 0.48, 0, 0.54, 0.016, cyanIdle, gw);
      shield.rotation.y = 0.55;
      const baseHalo = ring(0, 0.02, 0, 0.58, 0.018, cyanIdle, gw);
      baseHalo.rotation.x = Math.PI / 2;
      nodeRings.set('gateway', baseHalo);
      nodeBeacons.set('gateway', shield);
    }

    // Node A.02: Core Layer (Central Multi-Tier Cylindrical Compute Stack)
    {
      const [x, y, z] = coords[1];
      const core = createGroup();
      core.position.set(x, y, z);
      roundedCylinder(0, 0.05, 0, 0.64, 0.1, anodizedAlum, core);
      for (let tier = 0; tier < 5; tier++) {
        const ty = 0.24 + tier * 0.24;
        roundedCylinder(0, ty, 0, 0.46 - tier * 0.015, 0.15, obsidian, core);
        ring(0, ty, 0, 0.47 - tier * 0.015, 0.012, cyanIdle, core).rotation.x = Math.PI / 2;
      }
      // 4 vertical titanium support columns
      for (let c = 0; c < 4; c++) {
        const a = (c / 4) * Math.PI * 2 + Math.PI / 4;
        cylinder(Math.cos(a) * 0.49, 0.72, Math.sin(a) * 0.49, 0.026, 1.24, chrome, core, 16);
      }
      const orbitRing = ring(0, 0.86, 0, 0.66, 0.016, cyanActive, core);
      orbitRing.rotation.x = 1.15;
      const baseHalo = ring(0, 0.02, 0, 0.72, 0.02, cyanActive, core);
      baseHalo.rotation.x = Math.PI / 2;
      nodeRings.set('core', baseHalo);
      nodeBeacons.set('core', orbitRing);
    }

    // Node A.03: Air-Gapped HSM Key Vault (Armored Hex Core inside Smoked-Glass Faraday Dome!)
    {
      const [x, y, z] = coords[2];
      const vault = createGroup();
      vault.position.set(x, y, z);
      roundedCylinder(0, 0.05, 0, 0.56, 0.1, anodizedAlum, vault);
      // Hexagonal HSM cryptographic module
      cylinder(0, 0.46, 0, 0.28, 0.66, anodizedAlum, vault, 6);
      ring(0, 0.42, 0, 0.31, 0.018, cyanIdle, vault).rotation.x = Math.PI / 2;
      ring(0, 0.58, 0, 0.31, 0.018, cyanIdle, vault).rotation.x = Math.PI / 2;
      // Translucent Faraday glass containment cylinder + cap
      cylinder(0, 0.52, 0, 0.44, 0.88, smokedEnclosure, vault, 36);
      roundedCylinder(0, 0.97, 0, 0.46, 0.06, obsidian, vault);
      const quorumRing = ring(0, 0.52, 0, 0.52, 0.015, cyanIdle, vault);
      quorumRing.rotation.x = -0.65;
      const baseHalo = ring(0, 0.02, 0, 0.62, 0.018, cyanIdle, vault);
      baseHalo.rotation.x = Math.PI / 2;
      nodeRings.set('vault', baseHalo);
      nodeBeacons.set('vault', quorumRing);
    }

    // Curved Fiber-Optic Conduits & Animated Packet Pulses
    const linkCurves = [];
    const links = [];
    for (const [first, last] of [
      [0, 1],
      [1, 2],
      [0, 2],
    ]) {
      const a = coords[first];
      const b = coords[last];
      const pts = [
        [a[0], 0.38, a[2]],
        [(a[0] + b[0]) * 0.5, first === 0 && last === 2 ? 0.22 : 0.72, (a[2] + b[2]) * 0.5],
        [b[0], 0.38, b[2]],
      ];
      const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)));
      linkCurves.push(c);
      links.push(line(pts, cyanIdle, 0.018));
    }

    const packets = linkCurves.map(() => sphere(0, 0.4, 0, 0.048, cyanActive, group, 2));

    update = ({ key, stage }) => {
      const sceneStage = Math.floor(Math.max(0, Math.min(3, stage || 0)));
      const activeNode =
        sceneStage > 0 ? ['', 'gateway', 'core', 'vault'][sceneStage] : key || 'core';
      const activeMat = sceneStage === 3 ? emeraldSafe : cyanActive;

      for (const name of ['gateway', 'core', 'vault']) {
        const isSelected = name === activeNode;
        nodeRings.get(name).material = isSelected ? activeMat : cyanIdle;
        nodeBeacons.get(name).material = isSelected ? activeMat : cyanIdle;
      }
      for (const [idx, link] of links.entries()) {
        link.material = idx === sceneStage - 1 || (sceneStage === 0 && idx < 2) ? activeMat : cyanIdle;
      }
    };

    tick = elapsed => {
      nodeBeacons.get('core').rotation.z = elapsed * 0.55;
      nodeBeacons.get('gateway').rotation.y = 0.55 + Math.sin(elapsed * 0.9) * 0.25;
      nodeBeacons.get('vault').rotation.y = -elapsed * 0.42;
      for (let i = 0; i < linkCurves.length; i++) {
        const u = (elapsed * 0.38 + i * 0.33) % 1;
        const pt = linkCurves[i].getPointAt(u);
        packets[i].position.copy(pt);
      }
    };
  }

  /* =========================================================================
     12. AFTERHOURS — Open-Air Desert Horizon Arch & Modular Synth Concert Stage
     ========================================================================= */
  function buildStage() {
    const wetAsphalt = color('#121024', 0.22, 0.16, 'stone', { clearcoat: 0.72, clearcoatRoughness: 0.14 });
    const trussMetal = color('#23203b', 0.82, 0.28, 'metal');
    const desertRock = color('#1e1638', 0.04, 0.88, 'stone');
    const neonBeam = emissiveMaterial('#ff3b9a', '#ff68bc', 2.4, 0.15);
    const secondaryBeam = emissiveMaterial('#38bdf8', '#60a5fa', 1.9, 0.18);

    const stageLight = new T.PointLight('#ff68bc', 16, 10, 1.7);
    stageLight.position.set(0, 2.35, 0.45);
    group.add(stageLight);

    // Reflective obsidian festival deck + desert mountain ridge silhouettes in background
    roundedCylinder(0, 0.06, 0, 2.55, 0.12, wetAsphalt);
    panel(0, 0.2, 0.05, 3.65, 1.65, 0.24, 0.08, trussMetal, group, 0.012).rotation.x = -Math.PI / 2;
    for (const [mx, mz, sc] of [
      [-1.55, -1.28, 0.85],
      [-0.45, -1.42, 1.15],
      [0.82, -1.36, 0.95],
      [1.68, -1.22, 0.75],
    ]) {
      taperedCylinder(mx, 0.42 * sc, mz, 0.04, 0.72 * sc, 0.84 * sc, desertRock, group, 5);
    }

    // Iconic Glowing Parabolic Horizon Arch framing the stage!
    const arch = ring(0, 0.32, -0.58, 1.72, 0.055, neonBeam, group, Math.PI);
    const innerArch = ring(0, 0.32, -0.52, 1.48, 0.022, secondaryBeam, group, Math.PI);

    // Hanging Quadraphonic Line-Array Speaker Stacks (Left & Right)
    for (const sx of [-1.42, 1.42]) {
      cylinder(sx, 1.12, -0.35, 0.032, 1.92, trussMetal, group, 16);
      for (let boxIdx = 0; boxIdx < 4; boxIdx++) {
        const spk = panel(sx * 0.88, 1.65 - boxIdx * 0.16, -0.22, 0.34, 0.12, 0.24, 0.02, obsidianMat(), group, 0.005);
        spk.rotation.x = boxIdx * 0.08;
      }
      // Sub-bass floor stack
      panel(sx * 0.92, 0.48, 0.22, 0.46, 0.44, 0.42, 0.03, trussMetal, group, 0.008);
    }

    function obsidianMat() {
      return color('#16142b', 0.4, 0.3);
    }

    // Central Analog Modular Synthesizer & DJ Booth Console
    const booth = createGroup();
    booth.position.set(0, 0.32, 0.36);
    panel(0, 0.28, 0, 1.24, 0.54, 0.46, 0.05, trussMetal, booth, 0.01);
    panel(0, 0.32, 0.238, 1.04, 0.06, 0.02, 0.01, neonBeam, booth, 0.003);
    // Slanted Eurorack modular synth skiff + turntables
    const skiff = panel(0, 0.64, -0.04, 0.68, 0.24, 0.22, 0.02, color('#2d284d', 0.6, 0.3), booth, 0.006);
    skiff.rotation.x = -0.45;
    for (const tx of [-0.42, 0.42]) {
      roundedCylinder(tx, 0.57, 0.04, 0.14, 0.03, chrome, booth);
    }

    // Dynamic Set Light-Rig Choreography (Nova Sol, Velvet Static, Midnight FM, Echo Drive)
    const looks = {};
    {
      const cue = createGroup();
      looks.nova = cue;
      const sun = sphere(0, 1.22, -0.78, 0.52, neonBeam, cue, 3);
      sun.scale.set(0.52, 0.52, 0.06);
      ring(0, 1.22, -0.68, 0.76, 0.018, secondaryBeam, cue);
    }
    {
      const cue = createGroup();
      looks.velvet = cue;
      for (let i = -3; i <= 3; i++) {
        cylinder(i * 0.32, 1.15, -0.62 - Math.abs(i) * 0.06, 0.024, 1.38 - Math.abs(i) * 0.14, neonBeam, cue, 16);
      }
    }
    {
      const cue = createGroup();
      looks.midnight = cue;
      for (let i = -4; i <= 4; i++) {
        if (i === 0) continue;
        const laser = cylinder(0, 0.62, -0.45, 0.012, 2.25, i % 2 ? neonBeam : secondaryBeam, cue, 12);
        laser.position.set(i * 0.24, 1.28, -0.58);
        laser.rotation.z = -i * 0.22;
      }
    }
    {
      const cue = createGroup();
      looks.echo = cue;
      for (const [ry, rad] of [
        [0.92, 0.96],
        [1.24, 0.68],
        [1.54, 0.42],
      ]) {
        const halo = ring(0, ry, -0.52, rad, 0.02, secondaryBeam, cue);
        halo.rotation.x = Math.PI / 2.3;
      }
    }

    update = ({ key }) => {
      const palettes = {
        nova: ['#ff68bc', '#f59e0b'],
        velvet: ['#c084fc', '#f472b6'],
        midnight: ['#38bdf8', '#ff3b9a'],
        echo: ['#fbbf24', '#818cf8'],
      };
      const active = key && looks[key] ? key : 'nova';
      const [primary, secondary] = palettes[active];
      neonBeam.color.set(primary);
      neonBeam.emissive.set(primary);
      secondaryBeam.color.set(secondary);
      secondaryBeam.emissive.set(secondary);
      stageLight.color.set(primary);
      for (const [name, cue] of Object.entries(looks)) cue.visible = name === active;
    };

    tick = elapsed => {
      innerArch.scale.setScalar(1 + Math.sin(elapsed * 2.2) * 0.018);
    };
  }

  /* =========================================================================
     CASE STUDY OPS BACKDROPS (/work/fitness-vault & /work/the-faceless-prompts)
     ========================================================================= */
  function buildOps() {
    const fitness = route === 'fitness-vault';
    const accent = color(fitness ? '#8ab881' : '#9c8fd4', 0.28, 0.38, 'metal');
    const selectedPanel = emissiveMaterial(fitness ? '#365314' : '#3b0764', fitness ? '#bef264' : '#d8b4fe', 1.4, 0.22);
    const key = new T.PointLight(accent.color, 8, 8, 2);
    group.add(key);
    platform('#242c3a', 2.45);
    panel(0, 0.52, 0, 3.65, 1.02, 0.78, 0.08, ink);
    const panels = [];
    for (const x of [-1.12, 0, 1.12]) {
      panels.push(panel(x, 1.37, -0.14, 0.98, 0.65, 0.11, 0.06, accent));
      panel(x, 1.37, -0.06, 0.84, 0.51, 0.02, 0.04, color('#1e2f3b', 0.1, 0.25));
    }
    update = ({ chapter }) => {
      const active = (fitness ? ['membership', 'attendance', 'closing'] : ['discovery', 'library', 'studio']).indexOf(chapter);
      for (const [index, screen] of panels.entries()) {
        screen.material = index === active ? selectedPanel : accent;
        screen.position.z = index === active ? -0.09 : -0.14;
      }
      key.position.set(active < 0 ? 0 : (active - 1) * 1.12, 2.3, 0.74);
    };
  }

  const builders = {
    'aurel-house': buildSuite,
    'opera-sol': buildDining,
    northline: buildTerrain,
    aeris: buildBottle,
    'buddy-pantry': buildPantry,
    'pantry-sample': () => buildPantry(true),
    'quest-mart': buildCollectibles,
    'maison-vela': buildJewelry,
    stillform: buildFurniture,
    'cherry-byte': buildCollectibles,
    'raw-index': buildArchive,
    'index-sample': buildArchive,
    'cipher-grid': buildNetwork,
    afterhours: buildStage,
    'fitness-vault': buildOps,
    'the-faceless-prompts': buildOps,
  };

  builders[route]();

  return {
    group,
    update,
    tick,
    hasVisibleModel: () => [...loadedModels.values()].some(model => model.visible),
    attachModel(slot, model) {
      const outer = createGroup();
      outer.add(model);
      model.traverse(node => {
        if (!node.isMesh) return;
        node.receiveShadow = true;
        if (slot === 'line' && /pearl|nacre/i.test((node.material?.name || '') + ' ' + node.name)) {
          const nacre = new T.MeshPhysicalMaterial({
            color: '#faf5ec',
            metalness: 0.03,
            roughness: 0.12,
            clearcoat: 0.94,
            clearcoatRoughness: 0.06,
            iridescence: 0.88,
            iridescenceIOR: 1.36,
          });
          materials.set(nacre, nacre);
          node.material = nacre;
        }
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        node.castShadow = mats.some(material => !material.transmission || material.transmission < 0.45);
        for (const material of mats) {
          const name = (material.name + ' ' + node.name).toLowerCase();
          if (material.bumpMap) continue;
          if (slot === 'chair' || slot === 'bench') {
            if (/weave|cord|seat/.test(name)) surface(material, 'woven');
            else if (/wood|frame|leg|oak|ash|splat|backrest|rail|stretcher|divider/.test(name)) surface(material, 'wood');
          } else if (slot === 'bottle') {
            if (/collar|brass/.test(name)) surface(material, 'metal');
            else if (/label|paper/.test(name)) surface(material, 'paper');
          } else if (slot === 'arc') {
            surface(material, 'metal');
          } else if (slot === 'terrain' && /terrain|topography|gneiss/.test(name)) {
            surface(material, 'stone');
          } else if (slot === 'estate' && /terrace|limestone|slate/.test(name)) {
            surface(material, 'stone');
          }
        }
      });

      const bounds = new T.Box3().setFromObject(outer);
      const center = bounds.getCenter(new T.Vector3());
      const height = bounds.max.y - bounds.min.y;
      if (!Number.isFinite(height) || height <= 0) {
        disposeModel(model);
        outer.removeFromParent();
        return;
      }

      model.position.sub(new T.Vector3(center.x, bounds.min.y, center.z));
      if (slot === 'terrain') {
        const width = bounds.max.x - bounds.min.x;
        const length = bounds.max.z - bounds.min.z;
        outer.scale.set(4.82 / width, 1.12 / height, 3.14 / length);
        outer.position.y = 0.02;
      } else if (slot === 'estate') {
        const width = bounds.max.x - bounds.min.x;
        outer.scale.setScalar(3.76 / width);
        outer.position.y = 0.01;
      } else {
        const targetHeights = {
          bottle: 2.52,
          chair: 2.04,
          bench: 0.82,
          'pocket-player': 1.56,
          mosswood: 1.48,
          charm: 1.56,
          camera: 1.02,
          line: 1.42,
          orbit: 1.18,
          arc: 1.12,
        };
        const scale = targetHeights[slot] || 1.4;
        outer.scale.setScalar(scale / height);
        const yOffsets = {
          bottle: 0.16,
          chair: 0.0,
          bench: 0.0,
          'pocket-player': 0.24,
          mosswood: 0.24,
          charm: 0.24,
          camera: 0.42,
          line: 0.34,
          orbit: 0.38,
          arc: 0.38,
        };
        outer.position.set(0, yOffsets[slot] ?? 0, 0);
      }

      loadedModels.set(slot, outer);
      onModelAttached(slot, outer);
    },
    dispose() {
      for (const shape of geometry.values()) shape.dispose();
      for (const material of materials.values()) {
        material.map?.dispose();
        material.dispose();
      }
      for (const model of loadedModels.values()) disposeModel(model);
      for (const texture of textures.values()) texture?.dispose();
    },
  };
}

export function disposeModel(root) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  root.traverse(node => {
    if (!node.isMesh) return;
    geometries.add(node.geometry);
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      materials.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    }
  });
  for (const geo of geometries) geo.dispose();
  for (const mat of materials) mat.dispose();
  for (const tex of textures) tex.dispose();
}
