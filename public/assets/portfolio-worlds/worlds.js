import { createStudio } from './studio.js';

const venues = {
  'aurel-house': {
    colors: ['#725a43', '#eadbc4', '#6c7b63'],
    places: [['.hero-portico figure', 'img'], ['.suite-presentation figure', 'img']],
    keys: '[data-suite]',
  },
  'opera-sol': {
    colors: ['#2e111c', '#db986a', '#6a3873'],
    places: [['.theatre-arch', '.stage-scene'], ['.programme-border', null]],
    keys: '[data-evening]',
  },
  northline: {
    colors: ['#102539', '#b7daeb', '#556fa4'],
    places: [['.polar-landscape', 'svg'], ['.route-map', 'svg']],
    keys: '[data-route]',
    models: { terrain: 'northline-relief' },
  },
  aeris: {
    colors: ['#504637', '#f0dab5', '#aba77e'],
    places: [['.bottle-world', '.hero-bottle'], ['.scent-landscape', '.scent-orb']],
    keys: '[data-scent-choice]',
    rotate: true,
    models: { bottle: 'aeris-bottle' },
    poster: 'aeris-bottle',
  },
  'buddy-pantry': {
    colors: ['#433c63', '#ffdca7', '#9284bd'],
    places: [['.hero-art', null], ['#box-builder .box-summary', null]],
    keys: '[data-flavour]',
  },
  'quest-mart': {
    colors: ['#25263e', '#b9d9bf', '#a78ad4'],
    places: [['.pixel-world', 'svg'], ['#item-dialog .dialog-art', 'svg']],
    keys: '[data-inspect]',
    rotate: true,
    models: { mosswood: 'quest-mart-mosswood' },
  },
  'maison-vela': {
    colors: ['#17171d', '#f0d1af', '#aaa6d6'],
    places: [['.hero-object', 'img'], ['.collection-stage', '#collection-object'],
      ['#piece-dialog .piece-dialog-layout figure', '#piece-dialog-object']],
    keys: '[data-piece]',
    rotate: true,
    models: { line: 'maison-vela-pendant' },
  },
  stillform: {
    colors: ['#665648', '#f6debe', '#999080'],
    places: [['.hero-object', 'svg'], ['.object-display', '#configured-object'], ['.floor-study', 'svg']],
    keys: '[data-piece]',
    rotate: true,
    models: { chair: 'stillform-chair', bench: 'stillform-bench' },
    poster: 'stillform-chair',
  },
  'cherry-byte': {
    colors: ['#4d3565', '#ffc7d6', '#b899df'],
    places: [['.window-content', 'svg'], ['#product-dialog .detail-art', 'svg']],
    keys: '[data-inspect]',
  },
  'raw-index': {
    colors: ['#3f352f', '#e8d4b2', '#da8e72'],
    places: [['.lead-visual', 'figure'], ['.index-heading', null]],
    keys: '[data-topic]',
  },
  'cipher-grid': {
    colors: ['#102524', '#b5e8ca', '#5cb59b'],
    places: [['.network-scene', '.network-drawing'], ['.response-console', null]],
    keys: '[data-node]',
  },
  afterhours: {
    colors: ['#23233d', '#e2a6b8', '#6d76c8'],
    places: [['.hero-drive', null], ['.frequency-art', null]],
    keys: '[data-set]',
  },
  'fitness-vault': { colors: ['#15241b', '#dceacc', '#7da980'] },
  'the-faceless-prompts': { colors: ['#14182b', '#d9d6ef', '#8d83bf'] },
  'pantry-sample': {
    colors: ['#263b28', '#efdfad', '#e7bc81'],
    places: [['.pantry-greeting', null], ['.pantry-stock', null]],
  },
  'index-sample': {
    colors: ['#26222c', '#edd9b5', '#a9aaa8'],
    places: [['.raw-top', null], ['.raw-record', null]],
  },
};

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const asset = new URL(import.meta.url);
const local = name => new URL(name, asset).href;
const blender = name => '/world/blender/' + name;
const rigPosition = {
  garden: [-.3, .07, 0], drawing: [.35, .00, .25], pavilion: [-.14, .14, .36],
  fjord: [-.47, .10, -.58], fell: [.15, .33, .07], island: [.59, -.18, .48],
  membership: [-.35, .03, -.14], attendance: [0, -.13, .29], closing: [.37, .09, -.09],
  discovery: [-.34, -.13, .19], library: [0, .10, .12], studio: [.33, 0, -.22],
};
const detailFraming = {
  aeris: { x: 1.4, y: 1.7, z: 5.8, level: 1.30 },
  stillform: { x: 2.85, y: 2.05, z: 5.7, level: .87 },
  'maison-vela': { x: 1.16, y: 1.81, z: 5.4, level: .95 },
  northline: { x: 2.40, y: 3.17, z: 6.45, level: .56 },
  'aurel-house': { x: 2.75, y: 3.27, z: 6.7, level: 1.03 },
  'opera-sol': { x: 1.36, y: 2.90, z: 7.0, level: 1.16 },
};
const defaultFraming = { x: 2.25, y: 2.60, z: 6.45, level: 1.0 };
const running = new Map();
let scanFrame = 0;

function createWorld(route, marker) {
  const config = venues[route];
  const scope = marker?.parentElement || document;
  const viewport = marker || document.body;
  const background = marker?.firstElementChild || document.createElement('div');
  if (!marker) {
    background.className = 'portfolio-world-backdrop';
    background.setAttribute('aria-hidden', 'true');
    viewport.prepend(background);
    viewport.classList.add('portfolio-concept-world');
  }
  const placements = [];
  const removals = [];
  let frame = 0;
  let loading = false;
  let failed = false;
  let stopped = false;
  let rendering = null;
  let current = null;
  let pointer = '';
  let heading = .28;
  let lastSelection = '';
  let lastSize = '';
  const requested = new Set();
  let hasInteracted = false;
  let moveFrames = 0;
  let aim = [0, 0, 0];

  const listen = (target, event, handler, options) => {
    target.addEventListener(event, handler, options);
    removals.push(() => target.removeEventListener(event, handler, options));
  };
  const search = config.places || [];
  for (const [selector, fallbackSelector] of search) {
    const target = scope.querySelector(selector);
    if (!target) continue;
    const fallback = fallbackSelector && target.querySelector(fallbackSelector);
    const area = document.createElement('div');
    area.className = 'portfolio-world-layer';
    area.setAttribute('aria-hidden', 'true');
    target.prepend(area);
    target.dataset.worldPlacement = route;
    if (getComputedStyle(target).position === 'static') target.classList.add('portfolio-world-position');
    if (fallback) fallback.dataset.worldFallback = '';
    const place = { target, area, fallback, poster: null };
    if ((config.poster && !placements.length) || (config.models && placements.length > 0)) {
      const poster = document.createElement('img');
      poster.className = 'portfolio-world-poster';
      poster.alt = '';
      poster.decoding = 'async';
      poster.onload = () => { if (!stopped) target.dataset.worldPosterReady = ''; };
      poster.onerror = () => { delete target.dataset.worldPosterReady; };
      area.before(poster);
      place.poster = poster;
    }
    placements.push(place);
  }
  const widePlace = { target: marker || viewport, area: background, fallback: null, viewport: true };

  function setReady(placement, value) {
    if (!placement) return;
    if (value) {
      placement.target.dataset.worldEnhanced = 'ready';
      placement.area.dataset.worldActive = '';
    } else {
      delete placement.target.dataset.worldEnhanced;
      delete placement.target.dataset.worldModel;
      delete placement.area.dataset.worldActive;
    }
  }

  function reset() {
    setReady(current, false);
    delete viewport.dataset.worldBackdrop;
    if (rotations) rotations.hidden = true;
    current = null;
    if (rendering) {
      const { renderer, sculpture, detail, studio } = rendering;
      rendering = null;
      detail.remove();
      renderer.domElement.remove();
      sculpture.dispose();
      studio.dispose();
      renderer.dispose();
      if (stopped) renderer.forceContextLoss();
    }
  }

  const rotations = config.rotate ? document.createElement('div') : null;
  if (rotations) {
    rotations.className = 'portfolio-world-rotate';
    rotations.hidden = true;
    rotations.setAttribute('role', 'group');
    rotations.setAttribute('aria-label', '3D model view');
    for (const [word, sign] of [['Rotate left', -1], ['Reset view', 0], ['Rotate right', 1]]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = sign < 0 ? '←' : sign > 0 ? '→' : '↺';
      button.setAttribute('aria-label', word);
      button.addEventListener('click', () => {
        heading = sign ? Math.max(-1.2, Math.min(1.2, heading + sign * .37)) : .28;
        hasInteracted = true;
        moveFrames = 35;
        request();
      });
      rotations.append(button);
    }
  }

  function choosePlacement() {
    const midpoint = innerHeight / 2;
    let best = null;
    let score = -Infinity;
    for (const place of placements) {
      const rect = place.area.getBoundingClientRect();
      if (rect.width < 56 || rect.height < 45 || rect.top >= innerHeight || rect.bottom <= 0) continue;
      const dialog = place.target.closest('dialog');
      if (dialog && !dialog.open) continue;
      const next = (dialog ? 4000 : 0) - Math.abs(midpoint - (rect.top + rect.height / 2));
      if (next <= score) continue;
      score = next;
      best = { place, rect };
    }
    return best;
  }

  function state(place) {
    const active = config.keys && scope.querySelector(config.keys + '[aria-pressed="true"]');
    let key = active ? active.dataset[Object.keys(active.dataset).find(name => ['suite', 'evening', 'route',
      'scentChoice', 'flavour', 'inspect', 'piece', 'topic', 'node', 'set'].includes(name))] : pointer;
    if (route === 'buddy-pantry') key = scope.querySelector('[name="flavour"]:checked')?.value || key;
    if (route === 'pantry-sample') key = scope.querySelector('.pantry-grocery button[aria-pressed="true"]') ? 'checked' : '';
    const amount = route === 'pantry-sample' ? Math.max(0, Math.ceil(Number(scope.querySelector('meter')?.value) * .06)) :
      Number(scope.querySelector('#bag-quantity')?.value);
    const room = route === 'stillform' && place.target.matches('.floor-study');
    if (room) key = scope.querySelector('#room-piece')?.value || key;
    const variant = room ? scope.querySelector('#room-finish')?.value :
      scope.querySelector('[name="finish"]:checked')?.value;
    const chapter = [...scope.querySelectorAll('[data-case-world-chapter]')].findLast(element =>
      element.getBoundingClientRect().top < innerHeight * .58)?.dataset.caseWorldChapter;
    const raw = scope.querySelector('.raw-demo');
    const stage = Number(scope.querySelector('[data-network-stage]')?.dataset.networkStage);
    const ingredient = scope.querySelector('.pantry-demo')?.dataset.worldIngredient;
    const record = raw?.dataset.worldRecord;
    const discipline = raw?.dataset.worldDiscipline;
    const recordCount = Number(raw?.dataset.worldRecordCount);
    const roomWidth = room ? Number(scope.querySelector('#room-width')?.value) : 0;
    return { key, amount, variant, room, roomWidth, stage, chapter, ingredient, record, discipline, recordCount };
  }

  function disabled() {
    return reducedMotion.matches || document.documentElement.dataset.motion === 'paused';
  }

  function modelSlot(stateNow) {
    if (route === 'aeris') return 'bottle';
    if (route === 'northline') return 'terrain';
    if (route === 'stillform') return stateNow.key === 'bench' ? 'bench' : 'chair';
    return stateNow.key;
  }

  function showPoster(place, selection) {
    if (!place.poster) return;
    const slot = modelSlot(selection);
    const name = config.models?.[slot];
    const primary = place === placements[0];
    const relevant = primary ? config.poster : name;
    if (place.poster.dataset.asset === relevant) return;
    delete place.target.dataset.worldPosterReady;
    place.poster.dataset.asset = relevant || '';
    if (!relevant) {
      place.poster.removeAttribute('srcset');
      place.poster.removeAttribute('src');
      return;
    }
    if (relevant === 'northline-relief' || relevant === 'stillform-bench') {
      place.poster.sizes = '(min-width: 850px) 900px, 560px';
      place.poster.srcset = blender(relevant + '-mobile.webp') + ' 560w, ' + blender(relevant + '.webp') + ' 900w';
    } else {
      place.poster.removeAttribute('srcset');
    }
    place.poster.src = blender(relevant + '-mobile.webp');
  }

  function loadModel(slot) {
    const name = config.models?.[slot];
    if (!name || requested.has(slot)) return;
    requested.add(slot);
    const { sculpture, disposeModel } = rendering;
    void import(local('GLTFLoader.js')).then(({ GLTFLoader }) => new GLTFLoader().loadAsync(blender(name + '.glb')))
      .then(({ scene: model }) => {
        if (rendering?.sculpture !== sculpture || stopped || failed) {
          disposeModel(model);
          return;
        }
        sculpture.attachModel(slot, model);
        lastSelection = '';
        request();
      }).catch(() => {});
  }

  async function start() {
    if (loading || failed || stopped) return;
    loading = true;
    try {
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('webgl2', { alpha: true, antialias: true, failIfMajorPerformanceCaveat: true });
      if (!context) throw new Error('WebGL2 unavailable');
      const [T, { createSculpture, disposeModel }] = await Promise.all([
        import(local('three.module.js')), import(local('sculptures.js')),
      ]);
      if (stopped || document.hidden || disabled()) {
        context.getExtension('WEBGL_lose_context')?.loseContext();
        return;
      }
      const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
      const mobile = matchMedia('(max-width: 700px), (pointer: coarse)').matches;
      renderer.setPixelRatio(Math.min(mobile ? 1 : 1.4, devicePixelRatio));
      renderer.setClearColor(0x000000, 0);
      renderer.toneMapping = T.AgXToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.transmissionResolutionScale = mobile ? .50 : .72;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFShadowMap;
      renderer.shadowMap.autoUpdate = false;
      const scene = new T.Scene();
      const camera = new T.PerspectiveCamera(37, 1, .1, 50);
      const studio = createStudio(T, renderer, scene, route, mobile);
      const sculpture = createSculpture(T, route, mobile);
      scene.add(sculpture.group);
      const detail = document.createElement('canvas');
      detail.className = 'portfolio-world-detail';
      const transfer = detail.getContext('2d');
      background.append(canvas);
      rendering = { renderer, scene, camera, sculpture, detail, transfer, disposeModel, studio };
      lastSize = '';
      lastSelection = '';
      canvas.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        if (rendering?.renderer !== renderer) return;
        failed = true;
        reset();
      });
      request();
    } catch {
      failed = true;
      reset();
    } finally {
      loading = false;
    }
  }

  function render() {
    frame = 0;
    if (stopped || document.hidden) return;
    const { place, rect } = choosePlacement() || { place: widePlace, rect: background.getBoundingClientRect() };
    const stateNow = state(place);
    showPoster(place, stateNow);
    if (disabled() || failed) {
      setReady(current, false);
      delete viewport.dataset.worldBackdrop;
      if (rotations) rotations.hidden = true;
      return;
    }
    if (!rendering) {
      void start();
      return;
    }
    loadModel(modelSlot(stateNow));
    const { renderer, scene, camera, sculpture, detail, transfer, studio } = rendering;
    if (place !== current) {
      setReady(current, false);
      if (!place.viewport) {
        place.area.append(detail);
        if (rotations) place.target.append(rotations);
      }
      current = place;
      lastSize = '';
      lastSelection = '';
    }
    const signature = JSON.stringify(stateNow);
    if (signature !== lastSelection) {
      sculpture.update(stateNow);
      lastSelection = signature;
      place.target.dataset.worldChoice = stateNow.key || 'default';
      place.target.dataset.worldChapter = stateNow.chapter || '';
      place.target.dataset.worldSubject = stateNow.record || stateNow.ingredient || '';
      place.target.dataset.worldScenario = Number.isFinite(stateNow.stage) ? String(stateNow.stage) : '';
      moveFrames = Math.max(moveFrames, 24);
    }
    const width = Math.max(1, Math.round(background.clientWidth));
    const height = Math.max(1, Math.round(background.clientHeight));
    const size = width + 'x' + height;
    if (size !== lastSize) {
      renderer.setSize(width, height, false);
      lastSize = size;
    }
    const routeProgress = Math.max(0, Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)));
    const at = routeProgress * 2 - 1;
    const tilt = hasInteracted ? heading : heading + at * .21;
    sculpture.group.rotation.y += (tilt - sculpture.group.rotation.y) * .17;
    const target = rigPosition[stateNow.key || stateNow.chapter] || [0, 0, 0];
    aim = aim.map((value, index) => value + (target[index] - value) * .14);
    const hasDetail = !place.viewport && transfer;
    try {
      if (hasDetail) {
        studio.stage(true);
        sculpture.group.visible = true;
        renderer.shadowMap.needsUpdate = true;
        const pixelRatio = renderer.getPixelRatio();
        const artWidth = Math.max(1, Math.min(width, Math.round(rect.width)));
        const artHeight = Math.max(1, Math.min(height, Math.round(rect.height)));
        const aspect = rect.width / Math.max(1, rect.height);
        const canvasWidth = Math.floor(artWidth * pixelRatio);
        const canvasHeight = Math.floor(artHeight * pixelRatio);
        if (detail.width !== canvasWidth) detail.width = canvasWidth;
        if (detail.height !== canvasHeight) detail.height = canvasHeight;
        renderer.setViewport(0, 0, artWidth, artHeight);
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
        const framing = detailFraming[route] || defaultFraming;
        const bench = route === 'stillform' && stateNow.key === 'bench';
        const frameDepth = bench ? 5.45 : framing.z;
        const frameHeight = bench ? .52 : framing.level;
        camera.position.set(framing.x + aim[0] * .85, framing.y + at * .23 + aim[1],
          Math.min(15.5, Math.max(frameDepth, frameDepth * .86 / aspect)) + aim[2] * .45);
        camera.lookAt(aim[0], frameHeight + aim[1], aim[2]);
        renderer.render(scene, camera);
        transfer.clearRect(0, 0, canvasWidth, canvasHeight);
        transfer.drawImage(renderer.domElement, 0, renderer.domElement.height - canvasHeight, canvasWidth, canvasHeight,
          0, 0, canvasWidth, canvasHeight);
      }
      studio.stage(false);
      sculpture.group.visible = !hasDetail;
      renderer.setViewport(0, 0, width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      camera.position.set(2.65 + at * .95 + aim[0] * .72, 3.6 + at * .14 + aim[1], Math.max(7.4, 6.8 * height / width));
      camera.lookAt((width < 680 ? -.22 : -1.95) + aim[0], .85 + at * .12 + aim[1], aim[2]);
      renderer.render(scene, camera);
      sculpture.group.visible = true;
      setReady(place, true);
      place.target.dataset.worldModel = sculpture.hasVisibleModel() ? 'blender' : 'procedural';
      viewport.dataset.worldBackdrop = 'ready';
      viewport.dataset.worldState = stateNow.key || stateNow.chapter || 'default';
      viewport.dataset.worldSubject = stateNow.record || stateNow.ingredient || '';
      if (rotations) rotations.hidden = !!place.viewport;
    } catch {
      failed = true;
      reset();
      return;
    }
    if (moveFrames > 0) {
      moveFrames -= 1;
      request();
    }
  }

  function request() {
    if (!frame && !stopped) frame = requestAnimationFrame(render);
  }

  listen(window, 'scroll', request, { passive: true });
  listen(window, 'resize', request, { passive: true });
  listen(document, 'visibilitychange', request);
  listen(reducedMotion, 'change', request);
  listen(scope, 'click', event => {
    const control = config.keys && event.target.closest?.(config.keys);
    if (control) pointer = Object.values(control.dataset)[0] || '';
    request();
  }, { passive: true });
  listen(scope, 'input', request, { passive: true });
  listen(scope, 'change', request, { passive: true });
  const observability = new MutationObserver(request);
  observability.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
  observability.observe(scope === document ? document.body : scope, { subtree: true, attributes: true,
    attributeFilter: ['aria-pressed', 'open', 'data-network-stage', 'value', 'data-world-ingredient', 'data-world-record',
      'data-world-discipline', 'data-world-record-count'] });
  const resize = new ResizeObserver(request);
  for (const { area } of placements) resize.observe(area);
  request();
  return () => {
    stopped = true;
    cancelAnimationFrame(frame);
    observability.disconnect();
    resize.disconnect();
    reset();
    delete viewport.dataset.worldState;
    delete viewport.dataset.worldSubject;
    if (!marker) {
      background.remove();
      viewport.classList.remove('portfolio-concept-world');
    }
    rotations?.remove();
    removals.forEach(remove => remove());
    for (const { target, area, fallback, poster } of placements) {
      if (target !== marker) {
        area.remove();
        poster?.remove();
        target.classList.remove('portfolio-world-position');
        delete target.dataset.worldPlacement;
        delete target.dataset.worldPosterReady;
      }
      if (fallback) delete fallback.dataset.worldFallback;
      delete target.dataset.worldScenario;
    }
  };
}

function scan() {
  scanFrame = 0;
  const markers = new Map();
  const concept = document.documentElement.dataset.concept;
  if (concept && venues[concept]) markers.set(document.documentElement, concept);
  for (const element of document.querySelectorAll('[data-portfolio-world]')) {
    const route = element.dataset.portfolioWorld;
    if (venues[route]) markers.set(element, route);
  }
  for (const [element, dispose] of running) {
    if (markers.has(element)) continue;
    dispose();
    running.delete(element);
  }
  for (const [element, route] of markers) {
    if (running.has(element)) continue;
    running.set(element, createWorld(route, element === document.documentElement ? null : element));
  }
}

new MutationObserver(records => {
  for (const record of records) {
    const markers = node => node.nodeType === Node.ELEMENT_NODE &&
      (node.matches('[data-portfolio-world]') || node.querySelector('[data-portfolio-world]'));
    if (![...record.addedNodes, ...record.removedNodes].some(markers)) continue;
    if (!scanFrame) scanFrame = requestAnimationFrame(scan);
    break;
  }
}).observe(document.body, { childList: true, subtree: true });
scan();
