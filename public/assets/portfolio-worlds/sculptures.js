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
      material.bumpScale = kind === 'woven' ? .022 : kind === 'wood' ? .012 : .007;
      if (!material.roughnessMap) material.roughnessMap = texture;
      material.needsUpdate = true;
    }
    return material;
  };
  const color = (value, metalness = 0, roughness = .55, kind = '') => {
    const key = [value, metalness, roughness, kind].join(':');
    if (!materials.has(key)) {
      const material = new T.MeshStandardMaterial({ color: value, metalness, roughness });
      materials.set(key, kind ? surface(material, kind) : material);
    }
    return materials.get(key);
  };
  const glassMaterial = (value, transmission, thickness, roughness) => {
    const material = new T.MeshPhysicalMaterial({
      color: value, transmission, thickness, roughness, ior: 1.48, metalness: 0,
      attenuationColor: value, attenuationDistance: 1.55, clearcoat: .2, clearcoatRoughness: .067,
    });
    materials.set(material, material);
    return material;
  };
  const geom = (key, make) => {
    if (!geometry.has(key)) geometry.set(key, make());
    return geometry.get(key);
  };
  const mesh = (shape, material, x, y, z, parent = group) => {
    const item = new T.Mesh(shape, material);
    item.position.set(x, y, z);
    if (material.isMeshStandardMaterial) {
      item.castShadow = material.transmission < .4 || !material.transmission;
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
  const cylinder = (x, y, z, radius, height, material, parent, sides = 24) => {
    const item = mesh(geom('cylinder' + sides, () => new T.CylinderGeometry(1, 1, 1, sides)),
      material, x, y, z, parent);
    item.scale.set(radius, height, radius);
    return item;
  };
  const roundedCylinder = (x, y, z, radius, height, material, parent) => {
    const bevel = Math.min(.027, height / 4);
    const round = [
      [0, -height / 2],
      [radius - bevel, -height / 2],
      [radius - bevel * .293, -height / 2 + bevel * .293],
      [radius, -height / 2 + bevel],
      [radius, height / 2 - bevel],
      [radius - bevel * .293, height / 2 - bevel * .293],
      [radius - bevel, height / 2],
      [0, height / 2],
    ].map(([a, b]) => new T.Vector2(a, b));
    return mesh(geom('roundedCylinder:' + radius + ':' + height,
      () => new T.LatheGeometry(round, mobile ? 40 : 64)), material, x, y, z, parent);
  };
  const sphere = (x, y, z, radius, material, parent, detail = 1) => {
    const item = mesh(geom('ico' + detail, () => new T.IcosahedronGeometry(1, detail)),
      material, x, y, z, parent);
    item.scale.setScalar(radius);
    return item;
  };
  const ring = (x, y, z, radius, tube, material, parent, arc = Math.PI * 2) => mesh(
    geom('ring:' + radius + ':' + tube + ':' + arc, () => new T.TorusGeometry(radius, tube, 10, 48, arc)),
    material, x, y, z, parent,
  );
  const panel = (x, y, z, w, h, d, radius, material, parent) => {
    const key = ['round', w, h, d, radius].join(':');
    const shape = geom(key, () => {
      const path = new T.Shape();
      const a = w / 2;
      const b = h / 2;
      path.moveTo(-a + radius, -b);
      path.lineTo(a - radius, -b);
      path.quadraticCurveTo(a, -b, a, -b + radius);
      path.lineTo(a, b - radius);
      path.quadraticCurveTo(a, b, a - radius, b);
      path.lineTo(-a + radius, b);
      path.quadraticCurveTo(-a, b, -a, b - radius);
      path.lineTo(-a, -b + radius);
      path.quadraticCurveTo(-a, -b, -a + radius, -b);
      return new T.ExtrudeGeometry(path, { depth: d, bevelEnabled: true, bevelThickness: .018,
        bevelSize: .017, bevelSegments: 2, curveSegments: 5 }).translate(0, 0, -d / 2);
    });
    return mesh(shape, material, x, y, z, parent);
  };
  const line = (points, shade, radius = .015, parent = group) => {
    const curve = new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)));
    const shape = new T.TubeGeometry(curve, Math.max(8, points.length * 5), radius, 5, false);
    geometry.set(shape, shape);
    return mesh(shape, shade, 0, 0, 0, parent);
  };
  const platform = (value, size = 2.6, height = .16) =>
    roundedCylinder(0, -height / 2, 0, size, height, color(value, 0, .80, 'stone'), group);
  const createGroup = (parent = group) => {
    const result = new T.Group();
    parent.add(result);
    return result;
  };
  const brass = color('#c09f69', .63, .35);
  const ivory = color('#e9ddc5', .04, .58);
  const ink = color('#141820', .19, .32);
  const loadedModels = new Map();
  let onModelAttached = () => {};
  const showModel = (slot, visible) => {
    const model = loadedModels.get(slot);
    if (model) model.visible = visible;
    return Boolean(model && visible);
  };
  let update = () => {};

  function buildSuite() {
    const limestone = color('#d9c4a0', 0, .88, 'stone');
    const walnut = color('#6b4b39', 0, .57, 'wood');
    const wall = color('#ead7bf', 0, .86, 'stone');
    const upholstery = color('#aea38a', 0, .85, 'woven');
    platform('#aca085');
    box(0, .1, 0, 3.7, .2, 2.8, walnut);
    box(-1.78, 1.09, -.25, .17, 1.83, 2.3, limestone);
    box(0, .59, -1.35, 3.6, .84, .2, wall);
    for (const x of [-1.62, -.88, -.15, .58, 1.31]) cylinder(x, 1.37, -1.32, .065, 1.28, ivory);
    box(0, 2.07, -1.33, 3.64, .15, .3, limestone);
    for (let x = -1.5; x <= 1.5; x += .35) box(x, .215, 0, .025, .013, 2.65, limestone);
    const furnishings = createGroup();
    box(.42, .36, .08, 1.46, .3, 1.71, walnut, furnishings);
    panel(.42, .63, -.75, 1.56, .69, .13, .12, upholstery, furnishings);
    panel(.42, .56, .08, 1.43, .28, 1.62, .09, ivory, furnishings);
    for (const x of [.07, .79]) panel(x, .78, -.46, .59, .16, .44, .07, ivory, furnishings);
    box(-.81, .39, .35, .57, .37, .62, walnut);
    cylinder(-.81, .72, .35, .18, .27, brass);
    const drawing = createGroup();
    panel(-.72, .68, -.15, 1.15, .58, .79, .12, upholstery, drawing).rotation.y = Math.PI / 2;
    panel(-.72, .46, .26, 1.28, .25, .64, .10, ivory, drawing).rotation.y = Math.PI / 2;
    for (const x of [.29, .93]) panel(x, .56, -.43, .57, .5, .42, .13, limestone, drawing);
    cylinder(.43, .44, .43, .47, .14, walnut, drawing);
    cylinder(.43, .23, .43, .14, .41, brass, drawing);
    const pavilion = createGroup();
    for (const x of [-.6, .62]) {
      panel(x, .38, .09, .68, .19, 1.63, .10, walnut, pavilion);
      panel(x, .53, .09, .63, .20, 1.58, .10, upholstery, pavilion);
      panel(x, .79, -.58, .62, .50, .13, .10, ivory, pavilion).rotation.x = -.35;
    }
    cylinder(.08, .45, -.04, .14, .43, brass, pavilion);
    update = ({ key }) => {
      const variants = { garden: '#a2a582', drawing: '#b58977', pavilion: '#8897a0' };
      upholstery.color.set(variants[key] || variants.garden);
      furnishings.visible = !key || key === 'garden';
      drawing.visible = key === 'drawing';
      pavilion.visible = key === 'pavilion';
    };
  }

  function buildDining() {
    const burgundy = color('#571923', 0, .85, 'woven');
    const linen = color('#deb994', 0, .83, 'woven');
    const flame = color('#ffe0a3', .12, .21);
    const light = new T.PointLight('#ffc48b', 13, 7, 2);
    light.position.set(0, 2.15, 1);
    group.add(light);
    platform('#431a25', 2.45);
    box(0, .22, -.43, 3.5, .35, 1.35, burgundy);
    ring(0, 1.12, -1.25, 1.45, .085, brass, group, Math.PI);
    for (const x of [-1.46, 1.46]) box(x, .77, -1.25, .14, 1.42, .23, brass);
    for (let index = 0; index < 18; index += 1) {
      const x = (index - 8.5) * .18;
      cylinder(x, 1.22, -1.46, .13, 2.25, burgundy);
    }
    const supper = createGroup();
    box(0, .61, .62, 2.75, .12, .93, linen, supper);
    for (const x of [-1.03, -.35, .35, 1.03]) {
      cylinder(x, .695, .86, .17, .035, ivory, supper);
      cylinder(x + .18, .76, .48, .055, .16, brass, supper);
      cylinder(x, .825, .55, .036, .27, ivory, supper);
      sphere(x, .991, .55, .039, flame, supper, 0);
    }
    const salon = createGroup();
    const celebration = createGroup();
    for (const [index, x] of [-1.15, 0, 1.15].entries()) {
      cylinder(x, .56, -.04 + index * .36, .40, .08, linen, salon);
      cylinder(x, .29, -.04 + index * .36, .075, .54, brass, salon);
      for (const offset of [-.15, .14]) cylinder(x + offset, .69, .07 + index * .36, .058, .18, ivory, salon);
      const table = cylinder(x, .54, .6, .49, .105, linen, celebration, 18);
      table.rotation.y = index * .65;
      for (const offset of [-.19, .19]) cylinder(x + offset, .61, .64, .12, .035, ivory, celebration);
      cylinder(x, .81, .58, .09, .48, brass, celebration);
      sphere(x, 1.07, .58, .15, flame, celebration);
    }
    const pendant = ring(0, 2.25, .35, .43, .04, brass);
    pendant.rotation.x = Math.PI / 2;
    for (let index = 0; index < 8; index += 1) {
      const angle = index * Math.PI / 4;
      sphere(Math.cos(angle) * .40, 2.22, Math.sin(angle) * .40 + .35, .058, flame);
    }
    update = ({ key }) => {
      const palettes = { supper: ['#deb994', '#ffc48b', 13], salon: ['#ba89a1', '#db9dff', 16],
        celebration: ['#e7cc83', '#ffd251', 21] };
      const [cloth, tone, intensity] = palettes[key] || palettes.supper;
      linen.color.set(cloth);
      light.color.set(tone);
      light.intensity = intensity;
      supper.visible = !key || key === 'supper';
      salon.visible = key === 'salon';
      celebration.visible = key === 'celebration';
    };
  }

  function buildTerrain() {
    const sea = color('#244650', .34, .3);
    platform('#142433', 2.72);
    box(0, .06, 0, 4.9, .11, 3.2, sea);
    const material = surface(new T.MeshStandardMaterial({ vertexColors: true, roughness: .86 }), 'stone');
    materials.set(material, material);
    const altitude = (x, z) => {
      const shelf = .72 + Math.sin(x * 1.85 + z * 1.9) * .25 + Math.cos(x * 2.75 - z * 2.0) * .26;
      return Math.max(.01, shelf * (1.2 - Math.pow((z - .07) / 1.65, 2)) - .25);
    };
    const surface = new T.PlaneGeometry(4.85, 3.15, 50, 38);
    surface.rotateX(-Math.PI / 2);
    const position = surface.attributes.position;
    const shades = [];
    const shade = new T.Color();
    for (let index = 0; index < position.count; index += 1) {
      const height = altitude(position.getX(index), position.getZ(index));
      position.setY(index, height * .97 + .10);
      shade.set(height < .18 ? '#30465d' : height < .39 ? '#52667d' : height < .65 ? '#859eab' : '#ddedf0');
      shades.push(shade.r, shade.g, shade.b);
    }
    surface.setAttribute('color', new T.Float32BufferAttribute(shades, 3));
    surface.computeVertexNormals();
    geometry.set(surface, surface);
    const relief = mesh(surface, material, 0, 0, 0);
    const trails = {};
    const trailPoints = (index, sample) => Array.from({ length: 43 }, (_, step) => {
      const along = step / 42 * 11;
      const x = -2.05 + along * .36;
      const z = -.69 + index * .66 + Math.sin(along * .63 + index) * .32;
      return [x, sample(x, z) + .065, z];
    });
    for (const [index, name] of ['fjord', 'fell', 'island'].entries()) {
      const path = createGroup();
      const points = trailPoints(index, (x, z) => altitude(x, z) * .97 + .10);
      const highlight = color(['#a0eced', '#fbd18c', '#edc1ff'][index]);
      const tube = line(points, highlight, .023, path);
      const ends = [points[0], points.at(-1)].map(point => sphere(...point, .073, highlight, path));
      trails[name] = { path, tube, ends, highlight, index };
    }
    update = ({ key }) => {
      for (const [name, trail] of Object.entries(trails)) trail.path.visible = name === (key || 'fjord');
      relief.visible = !showModel('terrain', true);
    };
    onModelAttached = (slot, model) => {
      if (slot !== 'terrain') return;
      const caster = new T.Raycaster();
      const direction = new T.Vector3(0, -1, 0);
      const origin = new T.Vector3();
      const heightAt = (x, z) => {
        caster.set(group.localToWorld(origin.set(x, 3.5, z)), direction);
        const [hit] = caster.intersectObject(model, true);
        return hit ? group.worldToLocal(hit.point).y : .11;
      };
      group.updateMatrixWorld(true);
      for (const trail of Object.values(trails)) {
        trail.tube.removeFromParent();
        geometry.delete(trail.tube.geometry);
        trail.tube.geometry.dispose();
        const points = trailPoints(trail.index, heightAt);
        trail.tube = line(points, trail.highlight, .023, trail.path);
        trail.ends[0].position.set(...points[0]);
        trail.ends[1].position.set(...points.at(-1));
      }
    };
  }

  function buildBottle() {
    const metal = color('#b39b77', .78, .19);
    const contents = color('#bd9451', .05, .24);
    const glass = glassMaterial('#fcf6dc', 1, .26, .08);
    const label = color('#eee5cf', 0, .82, 'paper');
    const rock = color('#747163', .02, .89, 'stone');
    const limestone = color('#a09a81', 0, .86, 'stone');
    const slab = panel(0, .10, 0, 2.67, 1.84, .23, .21, limestone);
    slab.rotation.x = -Math.PI / 2;
    const shale = sphere(1.16, .08, -.68, .57, rock, group, 1);
    shale.scale.set(.58, .34, .45);
    shale.rotation.set(.11, -.72, -.23);
    const moss = color('#535b35', 0, .96, 'woven');
    for (let index = 0; index < 10; index++) {
      const offset = (index + 1) * 2.39996;
      const tuft = sphere(1.02 + Math.cos(offset) * .28, .26 + (index % 3) * .028,
        -.75 + Math.sin(offset) * .17, .10, moss, group, 1);
      tuft.scale.y *= .39;
    }
    const bottle = createGroup();
    panel(0, 1.23, 0, 1.60, 2.11, .76, .23, glass, bottle);
    panel(0, 1.04, -.02, 1.42, 1.66, .57, .16, contents, bottle);
    panel(0, .31, 0, 1.60, .22, .76, .075, glass, bottle);
    cylinder(0, 2.403, 0, .29, .34, metal, bottle);
    cylinder(0, 2.688, 0, .38, .48, ink, bottle, 32);
    cylinder(0, 2.468, 0, .306, .069, brass, bottle);
    const plaque = panel(0, 1.26, .391, 1.06, .78, .024, .054, label, bottle);
    plaque.renderOrder = 3;
    const sheet = document.createElement('canvas');
    sheet.width = 384;
    sheet.height = 256;
    const context = sheet.getContext('2d');
    const texture = context ? new T.CanvasTexture(sheet) : null;
    let variantLabel = null;
    let variantContext = null;
    let variantType = [];
    if (texture) {
      texture.colorSpace = T.SRGBColorSpace;
      const map = new T.MeshBasicMaterial({ map: texture });
      materials.set(map, map);
      const graphic = mesh(geom('bottle-label', () => new T.PlaneGeometry(.92, .61)),
        map, 0, 1.26, .429, bottle);
      graphic.renderOrder = 4;
    }
    update = ({ key }) => {
      const names = { light: ['First Light', '#bd9451'], rain: ['After Rain', '#819d90'], skin: ['Quiet Skin', '#c28d83'] };
      const [name, tint] = names[key] || names.light;
      contents.color.set(tint);
      bottle.visible = !showModel('bottle', true);
      const model = loadedModels.get('bottle');
      if (model) {
        model.traverse(node => {
          if (node.isMesh && /liquid/i.test(node.name)) {
            const materials = Array.isArray(node.material) ? node.material : [node.material];
            for (const material of materials) {
              material.color?.copy(contents.color);
              material.attenuationColor?.copy(contents.color);
            }
          }
        });
      }
      if (variantLabel && variantContext) {
        const custom = !!key && key !== 'light';
        variantLabel.visible = custom;
        for (const node of variantType) node.visible = !custom;
        if (custom) {
          variantContext.fillStyle = '#d6c9ae';
          variantContext.fillRect(0, 0, 384, 230);
          variantContext.strokeStyle = '#877c63';
          variantContext.strokeRect(9, 9, 366, 212);
          variantContext.fillStyle = '#29281f';
          variantContext.textAlign = 'center';
          variantContext.font = '47px system-ui, sans-serif';
          variantContext.fillText('A E R I S', 192, 99);
          variantContext.font = '21px Georgia, serif';
          variantContext.fillText(name.toUpperCase(), 192, 164);
          variantLabel.material.map.needsUpdate = true;
        }
      }
      if (!context || !texture) return;
      context.fillStyle = '#f0e9d8';
      context.fillRect(0, 0, sheet.width, sheet.height);
      context.strokeStyle = '#9a8b6e';
      context.strokeRect(12, 12, 360, 232);
      context.fillStyle = '#332d25';
      context.textAlign = 'center';
      context.font = '47px Georgia';
      context.fillText('A E R I S', 192, 117);
      context.font = '25px Georgia';
      context.fillText(name, 192, 159);
      texture.needsUpdate = true;
    };
    onModelAttached = (slot, root) => {
      if (slot !== 'bottle') return;
      const model = root.children[0];
      const nodes = [];
      model.traverse(node => nodes.push(node));
      const label = nodes.find(node => /inset.label|cotton.paper.label/i.test(node.name));
      if (!label?.geometry) return;
      variantType = nodes.filter(node => /aeris.wordmark|aeris.letterpress|fragrance.descriptor|bottle.volume|product.volume/i.test(node.name));
      const surface = document.createElement('canvas');
      surface.width = 384;
      surface.height = 230;
      variantContext = surface.getContext('2d');
      if (!variantContext) return;
      const texture = new T.CanvasTexture(surface);
      texture.colorSpace = T.SRGBColorSpace;
      label.geometry.computeBoundingBox();
      const frame = label.geometry.boundingBox;
      const width = frame.max.x - frame.min.x;
      const height = frame.max.y - frame.min.y;
      variantLabel = new T.Mesh(new T.PlaneGeometry(width * .942, height * .925), new T.MeshBasicMaterial({ map: texture }));
      variantLabel.position.set((frame.min.x + frame.max.x) / 2, (frame.min.y + frame.max.y) / 2, frame.max.z + .004);
      variantLabel.visible = false;
      label.add(variantLabel);
    };
  }

  function buildPantry(sample = false) {
    platform(sample ? '#9caa80' : '#e4b980', 2.44);
    const carton = color(sample ? '#b9a58b' : '#af744c', 0, .88, 'paper');
    const packet = color(sample ? '#dba05c' : '#6888dc', 0, .52, 'paper');
    let labelTexture = null;
    let labelContext = null;
    let labelMaterial = null;
    if (!sample) {
      const sheet = document.createElement('canvas');
      sheet.width = 256;
      sheet.height = 256;
      labelContext = sheet.getContext('2d');
      if (labelContext) {
        labelTexture = new T.CanvasTexture(sheet);
        labelTexture.colorSpace = T.SRGBColorSpace;
        labelMaterial = new T.MeshBasicMaterial({ map: labelTexture });
        materials.set(labelMaterial, labelMaterial);
      }
    }
    const width = sample ? 4.6 : 3.8;
    for (const x of [-width / 2, width / 2]) box(x, .73, 0, .12, 1.48, 1.63, carton);
    box(0, .69, -.82, width, 1.38, .14, carton);
    box(0, .1, 0, width, .2, 1.63, carton);
    if (!sample) box(0, .32, .76, width, .63, .12, carton);
    const packs = Array.from({ length: 6 }, (_, index) => {
      const item = createGroup();
      item.position.set((index % 3 - 1) * 1.02, 0, index >= 3 ? -.36 : .44);
      if (sample) {
        if (index % 3 === 0) {
          const produce = sphere(0, .67, 0, .43, color('#7c9866'), item, 2);
          produce.scale.set(.34, .52, .32);
          cylinder(0, 1.12, 0, .062, .19, brass, item, 10).rotation.z = .3;
        } else if (index % 3 === 1) {
          cylinder(0, .69, 0, .32, .93, color('#c6b896'), item, 16);
          cylinder(0, 1.15, 0, .345, .12, ivory, item);
        } else {
          panel(0, .70, 0, .72, .96, .36, .09, color('#bd7952'), item);
          box(0, .63, .20, .46, .33, .009, ivory, item);
        }
      } else {
        panel(0, .83, 0, .78, 1.37, .32, .085, packet, item);
        panel(0, .858, .174, .50, .62, .022, .045, ivory, item);
        if (labelMaterial) mesh(geom('pantry-label', () => new T.PlaneGeometry(.445, .47)), labelMaterial, 0, .858, .202, item);
        box(0, 1.46, 0, .77, .065, .29, carton, item);
      }
      return item;
    });
    update = ({ key, amount, ingredient }) => {
      const bagColors = { chicken: '#6783d9', salmon: '#cd7e87', beef: '#a27768' };
      if (!sample) packet.color.set(bagColors[key] || bagColors.chicken);
      if (labelContext && labelTexture) {
        labelContext.fillStyle = '#fff0c0';
        labelContext.fillRect(0, 0, 256, 256);
        labelContext.fillStyle = '#252752';
        labelContext.textAlign = 'center';
        labelContext.font = 'bold 37px Georgia';
        labelContext.fillText('Buddy', 128, 88);
        labelContext.fillText('Pantry', 128, 128);
        labelContext.font = 'bold 24px sans-serif';
        labelContext.fillText((key || 'chicken').toUpperCase(), 128, 193);
        labelTexture.needsUpdate = true;
      }
      const selectedIngredient = ['Avocados', 'Greek yogurt', 'Red lentils'].indexOf(ingredient);
      for (const [index, item] of packs.entries()) {
        item.visible = index === selectedIngredient || index < Math.max(sample ? 0 : 1, Math.min(packs.length,
          Number.isFinite(amount) ? amount : sample ? 6 : 2));
        item.position.y = index === selectedIngredient ? .16 : key === 'checked' && index === 0 ? -.22 : 0;
        item.position.z = index === selectedIngredient ? .69 : index >= 3 ? -.36 : .44;
      }
    };
  }

  function buildCollectibles() {
    const purple = color('#907fd5');
    const teal = color('#9acbbe');
    const gold = color('#dfa55b');
    const bronze = color('#9a725b');
    platform('#414368', 2.52);
    for (const x of [-1.83, 1.83]) box(x, 1.02, -.68, .13, 2.02, 1.39, purple);
    for (const y of [.17, .94, 1.74]) box(0, y, -.73, 3.7, .11, 1.34, ink);
    box(0, .14, .62, 2.18, .27, 1.51, teal);
    const items = {};
    const displayLight = new T.SpotLight('#ffc9e5', 19, 8, Math.PI / 5, .9, 2);
    displayLight.position.set(0, 3.3, 2.2);
    displayLight.target.position.set(0, .65, .76);
    if (route === 'cherry-byte') group.add(displayLight, displayLight.target);
    const flash = new T.MeshBasicMaterial({ color: '#f1a7cc', transparent: true, opacity: .34, depthWrite: false });
    materials.set(flash, flash);
    const outline = route === 'cherry-byte' ? ring(0, .28, .64, .85, .016, flash) : null;
    if (outline) outline.rotation.x = Math.PI / 2;
    for (const [index, key] of ['pocket-player', 'mosswood', 'puddle-cat', 'wayfinder', 'little-bolt', 'tiny-hero',
      'charm', 'camera', 'headphones', 'star'].entries()) {
      const item = createGroup();
      item.position.z = .76;
      items[key] = item;
      if (key === 'pocket-player') {
        panel(0, .96, 0, 1.01, 1.40, .38, .085, purple, item);
        box(0, 1.24, .207, .70, .52, .05, ink, item);
        box(0, 1.24, .238, .49, .35, .02, teal, item);
        box(-.22, .65, .23, .29, .09, .06, ink, item);
        box(-.22, .65, .23, .09, .29, .06, ink, item);
        for (const x of [.17, .32]) cylinder(x, .69, .24, .084, .06, gold, item, 12).rotation.x = Math.PI / 2;
      } else if (key === 'mosswood' || key === 'wayfinder') {
        panel(0, .94, 0, 1.11, 1.34, .25, .065, index % 2 ? teal : bronze, item);
        box(-.43, .94, .158, .13, 1.22, .035, gold, item);
        box(.10, 1.19, .17, .52, .31, .035, ivory, item);
        box(.10, .86, .17, .51, .044, .035, ink, item);
      } else if (key === 'camera') {
        panel(0, .91, 0, 1.29, .87, .47, .12, purple, item);
        for (const [radius, z, material] of [[.37, .335, ink], [.261, .416, bronze], [.19, .46, teal]]) {
          cylinder(.08, .90, z, radius, .12, material, item).rotation.x = Math.PI / 2;
        }
        box(-.39, 1.38, 0, .22, .09, .22, ivory, item);
      } else if (key === 'headphones') {
        ring(0, .88, 0, .61, .075, purple, item, Math.PI);
        for (const x of [-.53, .53]) panel(x, .71, .10, .29, .57, .45, .10, ink, item);
      } else if (key === 'charm' || key === 'star') {
        ring(0, 1.46, 0, .17, .038, brass, item);
        const side = key === 'charm' ? 2 : 1;
        for (let count = 0; count < side; count += 1) {
          const x = side > 1 ? (count - .5) * .54 : 0;
          sphere(x, .79, 0, .37, key === 'charm' ? color('#cb576f') : gold, item, 0);
          line([[x, .84, 0], [x, 1.09, 0], [0, 1.35, 0]], teal, .023, item);
        }
      } else if (key === 'puddle-cat') {
        const body = sphere(0, .66, 0, .47, purple, item, 0);
        body.scale.set(.49, .35, .35);
        box(0, 1.07, .16, .60, .50, .54, purple, item);
        for (const x of [-.20, .20]) {
          const ear = box(x, 1.36, .13, .21, .21, .25, purple, item);
          ear.rotation.z = x * .75;
          box(x * .68, 1.10, .445, .062, .092, .019, ink, item);
        }
        line([[.32, .63, -.08], [.60, .78, -.02], [.63, 1.01, -.09]], purple, .085, item);
      } else if (key === 'little-bolt') {
        for (const x of [-.28, .28]) cylinder(x, .54, 0, .21, .19, ink, item, 10).rotation.x = Math.PI / 2;
        panel(0, .88, 0, .79, .61, .61, .095, teal, item);
        box(0, .98, .349, .52, .21, .059, ink, item);
        box(0, 1.0, .384, .31, .036, .02, gold, item);
        line([[0, 1.12, 0], [.14, 1.37, 0], [.16, 1.51, 0]], purple, .027, item);
        sphere(.16, 1.52, 0, .068, gold, item, 0);
      } else {
        for (const x of [-.25, .25]) box(x, .48, 0, .28, .39, .42, ink, item);
        panel(0, .87, 0, .92, .49, .55, .08, gold, item);
        box(0, 1.26, .05, .77, .55, .61, index % 2 ? purple : teal, item);
        for (const x of [-.16, .16]) {
          box(x, 1.30, .37, .08, .12, .038, ink, item);
          box(x * 1.86, 1.58, .05, .15, .19, .24, gold, item);
        }
      }
    }
    update = ({ key }) => {
      const active = key && items[key] ? key : route === 'cherry-byte' ? 'charm' : 'pocket-player';
      for (const [name, item] of Object.entries(items)) item.visible = name === active;
      if (showModel('mosswood', active === 'mosswood')) items.mosswood.visible = false;
      if (outline) {
        const index = ['charm', 'camera', 'headphones', 'star'].indexOf(active);
        const hue = ['#ffc9e5', '#d5dcff', '#d4f9e8', '#ffe6a7'][index] || '#ffc9e5';
        displayLight.color.set(hue);
        displayLight.position.x = (index - 1.5) * .71;
        outline.material.color.set(hue);
      }
    };
  }

  function buildJewelry() {
    platform('#252528');
    cylinder(0, .23, 0, 1.30, .46, color('#514b51'), undefined, 48);
    const polished = color('#eee0c6', .94, .20);
    const gem = color('#f8dbb4', .54, .10);
    const pieces = {};
    for (const key of ['orbit', 'arc', 'line']) {
      const item = createGroup();
      pieces[key] = item;
      const band = ring(0, key === 'arc' ? 1.32 : 1.24, 0, key === 'line' ? .80 : .66,
        key === 'orbit' ? .17 : .098, polished, item, key === 'arc' ? Math.PI * 1.6 : Math.PI * 2);
      band.rotation.z = key === 'arc' ? .28 : -.25;
      band.rotation.x = key === 'line' ? 1.06 : -.25;
      band.rotation.y = .37;
      if (key === 'orbit') {
        for (let index = 0; index < 7; index += 1) {
          const step = (index - 3) * .13;
          sphere(Math.sin(step) * .74, 1.24 + Math.cos(step) * .72, .23, .066, gem, item, 0);
        }
      } else if (key === 'line') {
        sphere(0, 1.24, .80, .15, gem, item, 0);
      } else {
        sphere(-.17, 1.95, .19, .13, polished, item);
      }
    }
    update = ({ key }) => {
      for (const [name, item] of Object.entries(pieces)) item.visible = name === (key || 'orbit');
      if (showModel('line', key === 'line')) pieces.line.visible = false;
    };
  }

  function buildFurniture() {
    const frame = color('#ba9166', .03, .48, 'wood');
    const weave = color('#c7a782', 0, .85, 'woven');
    const limestone = color('#a99b88', 0, .91, 'stone');
    panel(0, -.085, 0, 3.51, 2.48, .14, .14, limestone).rotation.x = -Math.PI / 2;
    const room = createGroup();
    for (let index = -4; index <= 4; index += 1) {
      box(index * .45, .014, 0, .018, .025, 3.5, ivory, room);
      box(0, .014, index * .45, 3.5, .025, .018, ivory, room);
    }
    const pieces = {};
    for (const type of ['chair', 'bench']) {
      const item = createGroup();
      const width = type === 'chair' ? 1.23 : 2.65;
      pieces[type] = item;
      for (const x of [-.42, .42]) {
        for (const z of [-.43, .43]) {
          const foot = cylinder(x * width, .44, z, .075, .88, frame, item, 12);
          foot.rotation.z = -x * .18;
          foot.rotation.x = z * .16;
        }
      }
      const seat = panel(0, .93, 0, width, 1.19, .11, .07, frame, item);
      seat.rotation.x = -Math.PI / 2;
      for (let index = 0; index < 20; index += 1) {
        const cord = cylinder((index / 19 - .5) * (width - .18), 1.004, 0, .025, .965, weave, item, 8);
        cord.rotation.x = Math.PI / 2;
      }
      if (type === 'chair') {
        for (const x of [-.53, .53]) {
          cylinder(x, 1.45, -.49, .067, 1.14, frame, item, 12).rotation.x = -.17;
        }
        panel(0, 1.84, -.61, 1.12, .40, .11, .08, frame, item).rotation.x = -.17;
        for (const y of [1.40, 1.57]) box(0, y, -.57, .99, .09, .075, weave, item);
      }
    }
    update = ({ key, variant, room: planned, roomWidth }) => {
      pieces.chair.visible = key !== 'bench';
      pieces.bench.visible = key === 'bench';
      room.visible = planned;
      room.scale.x = planned && Number.isFinite(roomWidth) && roomWidth > 0 ?
        Math.max(.65, Math.min(1.55, roomWidth / 2.6)) : 1;
      frame.color.set({ oak: '#ba9166', walnut: '#6e422e', ash: '#333837' }[variant] || '#ba9166');
      weave.color.set(variant === 'ash' ? '#8e9691' : '#c7a782');
      for (const slot of ['chair', 'bench']) {
        if (!showModel(slot, pieces[slot].visible)) continue;
        pieces[slot].visible = false;
        loadedModels.get(slot).traverse(node => {
          if (!node.isMesh) return;
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          for (const material of mats) {
            const name = (material.name + ' ' + node.name).toLowerCase();
            if (/wood|frame|leg|oak/.test(name)) material.color?.copy(frame.color);
            if (/weave|cord|upholstery|seat/.test(name)) material.color?.copy(weave.color);
          }
        });
      }
    };
  }

  function buildArchive() {
    const cabinet = color('#544441', 0, .61, 'wood');
    const papers = ['#cf6346', '#84837b', '#f0d9bb', '#599080'].map(value => color(value, 0, .80, 'paper'));
    platform('#796f60', 2.54);
    const columns = [];
    const recordSlots = new Map();
    const spineMarks = [];
    for (const x of [-2.15, 2.15]) box(x, 1.14, -.35, .11, 2.26, 1.40, cabinet);
    for (const y of [.14, .84, 1.56, 2.25]) box(0, y, -.35, 4.35, .09, 1.42, cabinet);
    for (let column = 0; column < 4; column += 1) {
      const shelf = createGroup();
      columns.push(shelf);
      shelf.position.x = column * 1.03 - 1.545;
      for (let row = 0; row < 3; row += 1) {
        for (let book = 0; book < 5; book += 1) {
          const x = book * .16 - .32;
          const y = row * .698 + .40 + .04 * (book % 2);
          box(x, y, -.18, .14, .48 + .08 * (book % 2), .73, papers[(row + column + book) % papers.length], shelf);
          box(x, y - .08, .197, .09, .043, .025, ivory, shelf);
          if (row === 1 && book === 2) {
            spineMarks.push(box(x, y + .13, .221, .11, .09, .026, papers[column], shelf));
          }
        }
      }
    }
    if (route === 'index-sample') {
      for (const [index, column] of [0, 1, 2, 3, 0].entries()) {
        const slot = createGroup(columns[column]);
        slot.position.set((index === 4 ? .18 : 0) - .12, index === 4 ? .54 : 1.21, .27);
        panel(0, 0, 0, .14, .51, .16, .029, papers[column], slot);
        box(0, .10, .105, .086, .072, .014, ivory, slot);
        recordSlots.set(String(index + 1).padStart(3, '0'), slot);
      }
    }
    update = ({ key, record, discipline, recordCount }) => {
      const filter = route === 'index-sample' ? { Design: 0, Engineering: 1, Content: 2, Systems: 3 }[discipline] :
        { art: 0, places: 1, objects: 2 }[key];
      for (const [index, shelf] of columns.entries()) {
        shelf.position.z = index === filter ? .21 : 0;
        spineMarks[index].scale.x = index === filter ? .22 : .11;
      }
      for (const [id, slot] of recordSlots) {
        slot.visible = recordCount !== 0;
        slot.position.z = id === record ? .56 : .27;
      }
    };
  }

  function buildNetwork() {
    const trace = color('#519781', .33, .42);
    const selected = color('#a4efc8', .18, .30);
    platform('#173a39', 2.35);
    const nodes = new Map();
    const links = [];
    const coords = [[-1.46, .83, .36], [0, 1.33, -.35], [1.40, .93, .30]];
    for (const [index, name] of ['gateway', 'core', 'vault'].entries()) {
      const [x, y, z] = coords[index];
      const node = box(x, y, z, .53, .53, .53, trace);
      node.rotation.set(.27, .32, .20);
      nodes.set(name, node);
      cylinder(x, y / 2, z, .036, y, brass);
      const halo = ring(x, .065, z, .44, .024, trace);
      halo.rotation.x = -Math.PI / 2;
    }
    for (const [first, last] of [[0, 1], [1, 2], [0, 2]]) {
      const a = coords[first];
      const b = coords[last];
      links.push(line([a, [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + .22, (a[2] + b[2]) / 2], b], trace, .019));
    }
    const relay = sphere(0, 0, 0, .109, selected);
    update = ({ key, stage }) => {
      const sceneStage = Math.floor(Math.max(0, Math.min(3, stage || 0)));
      for (const [name, node] of nodes) {
        node.material = name === (key || 'core') || name === ['','gateway','core','vault'][sceneStage] ? selected : trace;
      }
      for (const [index, link] of links.entries()) {
        link.material = index === sceneStage - 1 ? selected : trace;
      }
      relay.visible = sceneStage > 0;
      if (sceneStage > 0) {
        const from = coords[sceneStage - 1];
        const to = coords[sceneStage % 3];
        relay.position.set((from[0] + to[0]) / 2, Math.max(from[1], to[1]) + .22, (from[2] + to[2]) / 2);
      }
    };
  }

  function buildStage() {
    const rig = color('#24243d');
    const beam = color('#ed6980', .46, .28);
    const light = new T.PointLight('#ed6980', 17, 9);
    light.position.set(0, 2.6, .65);
    group.add(light);
    platform('#2e3145', 2.50);
    box(0, .19, -.05, 3.9, .31, 1.80, rig);
    for (const x of [-1.62, 1.62]) {
      box(x, 1.28, -.65, .12, 2.22, .16, rig);
      for (let row = 0; row < 4; row += 1) {
        const brace = box(x, .7 + row * .40, -.56, .32, .055, .10, beam);
        brace.rotation.z = (row % 2 ? 1 : -1) * .68;
      }
      box(x * .86, .66, .20, .43, .67, .49, rig);
    }
    box(0, 2.36, -.65, 3.64, .19, .22, rig);
    for (const x of [-1.24, -.62, 0, .62, 1.24]) sphere(x, 2.19, -.55, .093, beam);
    box(0, .62, .22, 1.21, .55, .43, rig);
    box(0, .63, .449, .92, .065, .03, beam);
    const looks = {};
    for (const [index, key] of ['nova', 'velvet', 'midnight', 'echo'].entries()) {
      const cue = createGroup();
      looks[key] = cue;
      if (key === 'nova') {
        const iris = ring(0, 1.45, -.50, .57, .045, beam, cue);
        iris.rotation.y = .35;
      } else if (key === 'velvet') {
        for (const x of [-.64, -.37, -.11, .11, .37, .64]) box(x, 1.42, -.50, .075, .77, .12, beam, cue);
      } else if (key === 'midnight') {
        for (const x of [-.66, 0, .66]) {
          const line = box(x, 1.47, -.50, .05, .93, .12, beam, cue);
          line.rotation.z = x * .51;
        }
      } else {
        for (const y of [1.12, 1.40, 1.68]) box(0, y, -.55, 1.40, .06, .09, beam, cue);
      }
      cue.visible = index === 0;
    }
    update = ({ key }) => {
      const hue = { nova: '#ed6980', velvet: '#af79ee', midnight: '#53accf', echo: '#f0ab76' }[key];
      beam.color.set(hue || '#ed6980');
      light.color.copy(beam.color);
      for (const [name, cue] of Object.entries(looks)) cue.visible = name === (key || 'nova');
      light.position.x = { nova: 0, velvet: -.63, midnight: .63, echo: .27 }[key] || 0;
    };
  }

  function buildOps() {
    const fitness = route === 'fitness-vault';
    const accent = color(fitness ? '#93b48a' : '#a196c9', .24, .45);
    const selectedPanel = color(fitness ? '#cfff97' : '#e4d7fb', .16, .23);
    const key = new T.PointLight(accent.color, 8, 8, 2);
    group.add(key);
    platform('#2c3443', 2.47);
    box(0, .53, 0, 3.7, 1.04, .79, ink);
    const panels = [];
    for (const x of [-1.12, 0, 1.12]) {
      panels.push(panel(x, 1.37, -.14, .98, .65, .13, .06, accent));
      panel(x, 1.37, -.057, .83, .50, .018, .041, color('#2c414e'));
      for (let lineNumber = 0; lineNumber < 3; lineNumber += 1) {
        box(x - .10, 1.49 - lineNumber * .13, -.036, .47 - lineNumber * .13, .019, .01, accent);
      }
    }
    if (fitness) {
      for (const x of [-.82, .82]) {
        box(x, .61, 1.09, .50, 1.18, .30, ink);
        cylinder(x, .19, 1.09, .34, .19, accent);
        box(x, 1.236, 1.09, .24, .052, .12, accent);
      }
    } else {
      for (const [index, x] of [-.91, 0, .89].entries()) {
        const card = panel(x, .65 + index * .17, .94, .60, .47, .04, .04, accent);
        card.rotation.y = (index - 1) * .19;
        box(x, .61 + index * .17, .977, .34, .038, .022, ink);
      }
    }
    update = ({ chapter }) => {
      const active = (fitness ? ['membership', 'attendance', 'closing'] :
        ['discovery', 'library', 'studio']).indexOf(chapter);
      for (const [index, screen] of panels.entries()) {
        screen.material = index === active ? selectedPanel : accent;
        screen.position.z = index === active ? -.10 : -.14;
      }
      key.position.set(active < 0 ? 0 : (active - 1) * 1.12, 2.3, .74);
      key.intensity = active < 0 ? 3 : 9;
    };
  }

  const builders = {
    'aurel-house': buildSuite, 'opera-sol': buildDining, northline: buildTerrain, aeris: buildBottle,
    'buddy-pantry': buildPantry, 'pantry-sample': () => buildPantry(true), 'quest-mart': buildCollectibles,
    'maison-vela': buildJewelry, stillform: buildFurniture, 'cherry-byte': buildCollectibles,
    'raw-index': buildArchive, 'index-sample': buildArchive, 'cipher-grid': buildNetwork,
    afterhours: buildStage, 'fitness-vault': buildOps, 'the-faceless-prompts': buildOps,
  };
  builders[route]();
  return {
    group,
    update,
    hasVisibleModel: () => [...loadedModels.values()].some(model => model.visible),
    attachModel(slot, model) {
      const outer = createGroup();
      outer.add(model);
      model.traverse(node => {
        if (!node.isMesh) return;
        node.receiveShadow = true;
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        node.castShadow = mats.some(material => !material.transmission || material.transmission < .4);
        for (const material of mats) {
          const name = (material.name + ' ' + node.name).toLowerCase();
          if (material.bumpMap) continue;
          if (slot === 'chair' || slot === 'bench') {
            if (/weave|cord|upholstery/.test(name)) surface(material, 'woven');
            else if (/wood|frame|leg|oak|ash/.test(name)) surface(material, 'wood');
          } else if (slot === 'bottle') {
            if (/cap|brass/.test(name)) surface(material, 'metal');
            else if (/inset.label|paper/.test(name)) surface(material, 'paper');
          } else if (slot === 'terrain') {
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
        outer.scale.set(4.81 / width, 1.06 / height, 3.12 / length);
        outer.position.y = .08;
      } else {
        const scale = { bottle: 2.70, chair: 2.02, bench: 1.01, mosswood: 1.56, line: 1.23 }[slot];
        outer.scale.setScalar(scale / height);
        outer.position.set(0, { bottle: .29, mosswood: .29, line: .44 }[slot] || 0, slot === 'mosswood' ? .76 : 0);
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
    for (const material of (Array.isArray(node.material) ? node.material : [node.material])) {
      materials.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    }
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  for (const texture of textures) texture.dispose();
}
