import { createStudio } from './studio.js';

const venues = {
  'aurel-house': {
    colors: ['#725a43', '#eadbc4', '#6c7b63'],
    places: [['.aurel-3d-stage', null]],
    keys: '[data-suite]',
    rotate: true,
    models: { estate: 'aurel-house-maquette' },
    poster: 'aurel-house-maquette',
  },
  'opera-sol': {
    colors: ['#2e111c', '#db986a', '#6a3873'],
    places: [['.opera-3d-stage', null]],
    keys: '[data-evening]',
    rotate: true,
  },
  northline: {
    colors: ['#102539', '#b7daeb', '#556fa4'],
    places: [['.route-map', 'svg']],
    keys: '[data-route]',
    rotate: true,
    continuous: true,
    models: { terrain: 'northline-relief' },
    poster: 'northline-relief',
  },
  aeris: {
    colors: ['#504637', '#f0dab5', '#aba77e'],
    places: [
      ['.bottle-world', '.hero-bottle'],
      ['.scent-landscape', '.scent-orb'],
    ],
    keys: '[data-scent-choice]',
    rotate: true,
    models: { bottle: 'aeris-bottle' },
    poster: 'aeris-bottle',
  },
  'buddy-pantry': {
    colors: ['#433c63', '#ffdca7', '#9284bd'],
    places: [['.buddy-3d-stage', null]],
    keys: '[data-flavour]',
    rotate: true,
  },
  'quest-mart': {
    colors: ['#25263e', '#b9d9bf', '#a78ad4'],
    places: [
      ['.quest-3d-stage', null],
      ['#item-dialog .dialog-art', 'svg'],
    ],
    keys: '[data-inspect], [data-3d-item]',
    rotate: true,
    models: {
      'pocket-player': 'quest-mart-console',
      mosswood: 'quest-mart-mosswood',
    },
    poster: 'quest-mart-console',
  },
  'maison-vela': {
    colors: ['#17171d', '#f0d1af', '#aaa6d6'],
    places: [
      ['.collection-stage', '#collection-object'],
      ['.study-frame', 'svg'],
      ['#piece-dialog .piece-dialog-layout figure', '#piece-dialog-object'],
    ],
    keys: '[data-piece]',
    rotate: true,
    models: {
      orbit: 'maison-vela-orbit',
      arc: 'maison-vela-arc',
      line: 'maison-vela-pendant',
    },
    poster: 'maison-vela-orbit',
  },
  stillform: {
    colors: ['#665648', '#f6debe', '#999080'],
    places: [
      ['.hero-object', 'svg'],
      ['.object-display', '#configured-object'],
    ],
    keys: '[data-piece]',
    rotate: true,
    models: { chair: 'stillform-chair', bench: 'stillform-bench' },
    poster: 'stillform-chair',
  },
  'cherry-byte': {
    colors: ['#4d3565', '#ffc7d6', '#b899df'],
    places: [
      ['.shop-item .item-art', 'svg'],
      ['.cherry-3d-stage', null],
      ['#product-dialog .detail-art', 'svg'],
    ],
    keys: '[data-inspect], [data-3d-item]',
    rotate: true,
    models: {
      charm: 'cherry-byte-charm',
      camera: 'cherry-byte-camera',
    },
    poster: 'cherry-byte-charm',
  },
  'raw-index': {
    colors: ['#3f352f', '#e8d4b2', '#da8e72'],
    places: [['.raw-3d-stage', null]],
    keys: '[data-topic]',
    rotate: true,
  },
  'cipher-grid': {
    colors: ['#102524', '#b5e8ca', '#5cb59b'],
    places: [['.network-scene', '.network-drawing']],
    keys: '[data-node]',
    rotate: true,
    continuous: true,
  },
  afterhours: {
    colors: ['#23233d', '#e2a6b8', '#6d76c8'],
    places: [['.frequency-art', 'svg']],
    keys: '[data-set]',
    rotate: true,
    continuous: true,
  },
  'fitness-vault': { colors: ['#15241b', '#dceacc', '#7da980'] },
  'the-faceless-prompts': { colors: ['#14182b', '#d9d6ef', '#8d83bf'] },
  'pantry-sample': {
    colors: ['#263b28', '#efdfad', '#e7bc81'],
    places: [
      ['.pantry-greeting', null],
      ['.pantry-stock', null],
    ],
  },
  'index-sample': {
    colors: ['#26222c', '#edd9b5', '#a9aaa8'],
    places: [
      ['.raw-top', null],
      ['.raw-record', null],
    ],
  },
};

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const asset = new URL(import.meta.url);
const local = name => new URL(name, asset).href;
const forma = name => '/world/forma/' + name;

const rigPosition = {
  garden: [-0.22, 0.04, 0],
  drawing: [0.18, 0.08, 0.14],
  pavilion: [0.34, 0.04, 0.22],
  fjord: [-0.28, 0.06, -0.22],
  fell: [0.22, 0.14, 0.06],
  island: [-0.42, -0.06, 0.22],
  membership: [-0.35, 0.03, -0.14],
  attendance: [0, -0.13, 0.29],
  closing: [0.37, 0.09, -0.09],
  discovery: [-0.34, -0.13, 0.19],
  library: [0, 0.1, 0.12],
  studio: [0.33, 0, -0.22],
};

const detailFraming = {
  aeris: { x: 0.92, y: 1.6, z: 5.05, level: 1.28 },
  stillform: { x: 2.28, y: 1.86, z: 4.85, level: 0.94 },
  'maison-vela': { x: 0.82, y: 1.54, z: 4.25, level: 0.94 },
  northline: { x: 1.75, y: 2.95, z: 5.75, level: 0.42 },
  'aurel-house': { x: 1.95, y: 2.38, z: 5.85, level: 0.86 },
  'opera-sol': { x: 1.05, y: 2.02, z: 6.12, level: 0.98 },
  'buddy-pantry': { x: 1.38, y: 2.08, z: 5.35, level: 0.68 },
  'quest-mart': { x: 0.98, y: 1.56, z: 4.35, level: 0.88 },
  'cherry-byte': { x: 0.88, y: 1.52, z: 4.25, level: 0.95 },
  'raw-index': { x: 1.65, y: 2.15, z: 5.45, level: 0.72 },
  'cipher-grid': { x: 1.45, y: 2.35, z: 5.55, level: 0.62 },
  afterhours: { x: 1.05, y: 1.78, z: 5.35, level: 0.92 },
};

const defaultFraming = { x: 1.85, y: 2.25, z: 5.85, level: 0.9 };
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
  let pointerKey = '';
  let targetYaw = 0.26;
  let currentYaw = 0.26;
  let targetPitch = 0;
  let currentPitch = 0;
  let lastSize = '';
  const requested = new Set();
  let hasInteracted = false;
  let moveFrames = 0;
  let aim = [0, 0, 0];
  const bootTime = performance.now();

  const listen = (target, event, handler, options) => {
    target.addEventListener(event, handler, options);
    removals.push(() => target.removeEventListener(event, handler, options));
  };

  function makeRotateControls() {
    if (!config.rotate) return null;
    const bar = document.createElement('div');
    bar.className = 'portfolio-world-rotate';
    bar.hidden = true;
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', '3D model view controls');

    const hint = document.createElement('span');
    hint.className = 'portfolio-world-hint';
    hint.setAttribute('aria-hidden', 'true');
    hint.textContent = '3D · Drag';
    bar.append(hint);

    for (const [word, sign] of [
      ['Rotate left', -1],
      ['Reset 3D view', 0],
      ['Rotate right', 1],
    ]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = sign < 0 ? '‹' : sign > 0 ? '›' : '↺';
      button.setAttribute('aria-label', word);
      button.addEventListener('click', ev => {
        ev.stopPropagation();
        if (sign === 0) {
          targetYaw = 0.26;
          targetPitch = 0;
          hasInteracted = false;
        } else {
          targetYaw += sign * 0.44;
          hasInteracted = true;
        }
        moveFrames = 42;
        request();
      });
      bar.append(button);
    }
    return bar;
  }

  const search = config.places || [];
  for (const [selector, fallbackSelector] of search) {
    for (const target of scope.querySelectorAll(selector)) {
      const fallback = fallbackSelector ? target.querySelector(fallbackSelector) : null;
      const area = document.createElement('div');
      area.className = 'portfolio-world-layer';
      area.setAttribute('aria-hidden', 'true');

      // Every placement owns its OWN persistent 2D canvas so multiple stages never flicker or revert to flat SVGs!
      const detailCanvas = document.createElement('canvas');
      detailCanvas.className = 'portfolio-world-detail';
      const transfer = detailCanvas.getContext('2d');
      area.append(detailCanvas);

      target.prepend(area);
      target.dataset.worldPlacement = route;
      if (getComputedStyle(target).position === 'static') target.classList.add('portfolio-world-position');
      if (fallback) fallback.dataset.worldFallback = '';

      const controls = target.hasAttribute('data-world-compact') ? null : makeRotateControls();
      if (controls) target.append(controls);

      const place = {
        target,
        area,
        fallback,
        detailCanvas,
        transfer,
        controls,
        poster: null,
        renderedOnce: false,
      };

      if (config.poster || config.models) {
        const poster = document.createElement('img');
        poster.className = 'portfolio-world-poster';
        poster.alt = '';
        poster.decoding = 'async';
        poster.onload = () => {
          if (!stopped) target.dataset.worldPosterReady = '';
        };
        poster.onerror = () => {
          delete target.dataset.worldPosterReady;
        };
        area.before(poster);
        place.poster = poster;
      }

      // Smooth pointer drag-to-orbit on interactive 3D stages (ignores clicks on buttons/links/inputs!)
      if (config.rotate) {
        target.classList.add('portfolio-world-draggable');
        let dragging = false;
        let lastX = 0;
        let lastY = 0;
        listen(target, 'pointerdown', ev => {
          if (ev.button !== 0 && ev.pointerType === 'mouse') return;
          if (ev.target.closest?.('button, a, input, select, textarea, label')) return;
          dragging = true;
          lastX = ev.clientX;
          lastY = ev.clientY;
          hasInteracted = true;
          target.classList.add('is-dragging-3d');
          try {
            target.setPointerCapture(ev.pointerId);
          } catch {}
        });
        listen(target, 'pointermove', ev => {
          if (!dragging) return;
          const dx = ev.clientX - lastX;
          const dy = ev.clientY - lastY;
          lastX = ev.clientX;
          lastY = ev.clientY;
          targetYaw += dx * 0.011;
          targetPitch = Math.max(-0.36, Math.min(0.42, targetPitch + dy * 0.007));
          moveFrames = 32;
          request();
        });
        const endDrag = ev => {
          if (!dragging) return;
          dragging = false;
          target.classList.remove('is-dragging-3d');
          try {
            target.releasePointerCapture?.(ev.pointerId);
          } catch {}
        };
        listen(target, 'pointerup', endDrag);
        listen(target, 'pointercancel', endDrag);
      }

      placements.push(place);
    }
  }

  function setReady(placement, value) {
    if (!placement) return;
    if (value) {
      placement.target.dataset.worldEnhanced = 'ready';
      placement.area.dataset.worldActive = '';
      if (placement.controls) placement.controls.hidden = false;
    } else {
      delete placement.target.dataset.worldEnhanced;
      delete placement.target.dataset.worldModel;
      delete placement.area.dataset.worldActive;
      if (placement.controls) placement.controls.hidden = true;
    }
  }

  function reset() {
    requested.clear();
    for (const p of placements) setReady(p, false);
    delete viewport.dataset.worldBackdrop;
    if (rendering) {
      const { renderer, sculpture, studio } = rendering;
      rendering = null;
      renderer.domElement.remove();
      sculpture.dispose();
      studio.dispose();
      renderer.dispose();
      if (stopped) renderer.forceContextLoss();
    }
  }

  function readControlKey(el) {
    if (!el) return '';
    return (
      el.getAttribute('data-3d-item') ||
      el.getAttribute('data-world-item') ||
      el.dataset.suite ||
      el.dataset.evening ||
      el.dataset.route ||
      el.dataset.scentChoice ||
      el.dataset.flavour ||
      el.dataset.inspect ||
      el.dataset.piece ||
      el.dataset.topic ||
      el.dataset.node ||
      el.dataset.set ||
      ''
    );
  }

  function state(place) {
    // Allow a placement to pin a specific variant (e.g. Maison Vela's #atelier study-frame or Cherry Byte shop cards)
    const fixedKey = place?.target?.dataset?.worldFixedKey;
    if (route === 'maison-vela' && place?.target?.matches('.study-frame')) {
      return { key: 'arc' };
    }

    const active = config.keys && scope.querySelector(':is(' + config.keys + ')[aria-pressed="true"]');
    let key = fixedKey || (active ? readControlKey(active) : pointerKey);

    if (route === 'buddy-pantry') {
      key = scope.querySelector('[name="flavour"]:checked')?.value || key || 'chicken';
    }
    if (route === 'pantry-sample') {
      key = scope.querySelector('.pantry-grocery button[aria-pressed="true"]') ? 'checked' : '';
    }
    const size = route === 'buddy-pantry' ? scope.querySelector('[name="size"]:checked')?.value || 'small' : '';
    const amount =
      route === 'pantry-sample'
        ? Math.max(0, Math.ceil(Number(scope.querySelector('meter')?.value) * 0.06))
        : Number(scope.querySelector('#bag-quantity')?.value);

    const variant = scope.querySelector('[name="finish"]:checked')?.value;
    const chapter = [...scope.querySelectorAll('[data-case-world-chapter]')].findLast(
      element => element.getBoundingClientRect().top < innerHeight * 0.58
    )?.dataset.caseWorldChapter;
    const raw = scope.querySelector('.raw-demo');
    const stage = Number(scope.querySelector('[data-network-stage]')?.dataset.networkStage);
    const ingredient = scope.querySelector('.pantry-demo')?.dataset.worldIngredient;
    const record = raw?.dataset.worldRecord;
    const discipline = raw?.dataset.worldDiscipline;
    const recordCount = Number(raw?.dataset.worldRecordCount);

    return {
      key,
      size,
      amount,
      variant,
      stage,
      chapter,
      ingredient,
      record,
      discipline,
      recordCount,
    };
  }

  function disabled() {
    return reducedMotion.matches || document.documentElement.dataset.motion === 'paused';
  }

  function modelSlot(stateNow) {
    if (route === 'aeris') return 'bottle';
    if (route === 'northline') return 'terrain';
    if (route === 'aurel-house') return 'estate';
    if (route === 'stillform') return stateNow.key === 'bench' ? 'bench' : 'chair';
    if (route === 'maison-vela') return ['orbit', 'arc', 'line'].includes(stateNow.key) ? stateNow.key : 'orbit';
    if (route === 'quest-mart') return stateNow.key || 'pocket-player';
    if (route === 'cherry-byte') return stateNow.key || 'charm';
    return stateNow.key;
  }

  function showPoster(place, selection) {
    if (!place.poster) return;
    const slot = modelSlot(selection);
    const relevant = config.models?.[slot] || config.poster;
    if (place.poster.dataset.asset === relevant) return;
    delete place.target.dataset.worldPosterReady;
    place.poster.dataset.asset = relevant || '';
    if (!relevant) {
      place.poster.removeAttribute('srcset');
      place.poster.removeAttribute('src');
      return;
    }
    place.poster.sizes = '(min-width: 850px) 900px, 560px';
    place.poster.srcset = forma(relevant + '-mobile.webp') + ' 560w, ' + forma(relevant + '.webp') + ' 900w';
    place.poster.src = forma(relevant + '-mobile.webp');
  }

  function loadModel(slot) {
    const name = config.models?.[slot];
    if (!name || requested.has(slot) || !rendering) return;
    requested.add(slot);
    const { sculpture, disposeModel } = rendering;
    void import(local('GLTFLoader.js'))
      .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(forma(name + '.glb')))
      .then(({ scene: model }) => {
        if (rendering?.sculpture !== sculpture || stopped || failed) {
          disposeModel(model);
          return;
        }
        sculpture.attachModel(slot, model);
        moveFrames = Math.max(moveFrames, 24);
        request();
      })
      .catch(() => {});
  }

  async function start() {
    if (loading || failed || stopped) return;
    loading = true;
    try {
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('webgl2', {
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
      if (!context) throw new Error('WebGL2 unavailable');
      const [T, { createSculpture, disposeModel }] = await Promise.all([
        import(local('three.module.js')),
        import(local('sculptures.js')),
      ]);
      if (stopped || document.hidden || disabled()) {
        context.getExtension('WEBGL_lose_context')?.loseContext();
        return;
      }
      const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
      const mobile = matchMedia('(max-width: 700px), (pointer: coarse)').matches;
      renderer.setPixelRatio(Math.min(mobile ? 1.2 : 1.65, devicePixelRatio || 1));
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.setClearColor(0x000000, 0);
      renderer.toneMapping = T.AgXToneMapping;
      renderer.toneMappingExposure = 1.06;
      renderer.transmissionResolutionScale = mobile ? 0.6 : 0.85;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFSoftShadowMap;
      renderer.shadowMap.autoUpdate = false;

      const scene = new T.Scene();
      const camera = new T.PerspectiveCamera(35, 1, 0.1, 50);
      const studio = createStudio(T, renderer, scene, route, mobile);
      const sculpture = createSculpture(T, route, mobile);
      scene.add(sculpture.group);
      background.append(canvas);

      rendering = { renderer, scene, camera, sculpture, disposeModel, studio };
      lastSize = '';

      // Preload all configured GLB models for this concept so switching tabs is instantaneous!
      if (config.models) {
        for (const slot of Object.keys(config.models)) loadModel(slot);
      }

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

  function visiblePlacements() {
    const list = [];
    for (const place of placements) {
      const dialog = place.target.closest('dialog');
      if (dialog && !dialog.open) continue;
      const rect = place.area.getBoundingClientRect();
      if (rect.width < 48 || rect.height < 40) continue;
      const inView = rect.bottom > -60 && rect.top < innerHeight + 60;
      if (inView || !place.renderedOnce) {
        list.push({ place, rect, inView });
      }
    }
    return list;
  }

  function render() {
    frame = 0;
    if (stopped || document.hidden) return;

    const activeList = visiblePlacements();
    for (const { place } of activeList) {
      showPoster(place, state(place));
    }

    if (disabled() || failed) {
      for (const p of placements) {
        if (!p.renderedOnce) setReady(p, false);
        if (p.controls) p.controls.hidden = true;
      }
      delete viewport.dataset.worldBackdrop;
      return;
    }

    if (!rendering) {
      void start();
      return;
    }

    const { renderer, scene, camera, sculpture, studio } = rendering;
    const width = Math.max(1, Math.round(background.clientWidth || innerWidth));
    const height = Math.max(1, Math.round(background.clientHeight || innerHeight));
    const size = width + 'x' + height;
    if (size !== lastSize) {
      renderer.setSize(width, height, false);
      lastSize = size;
    }

    const elapsed = (performance.now() - bootTime) * 0.001;
    sculpture.tick?.(elapsed);

    const routeProgress = Math.max(
      0,
      Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight))
    );
    const at = routeProgress * 2 - 1;
    const idleDrift = hasInteracted ? 0 : Math.sin(elapsed * 0.72) * 0.11;
    const desiredYaw = targetYaw + idleDrift + (hasInteracted ? 0 : at * 0.16);
    currentYaw += (desiredYaw - currentYaw) * 0.14;
    currentPitch += (targetPitch - currentPitch) * 0.14;

    sculpture.group.rotation.y = currentYaw;
    sculpture.group.rotation.x = currentPitch;

    let anyInViewport = false;

    try {
      for (const { place, rect, inView } of activeList) {
        if (inView) anyInViewport = true;
        const stateNow = state(place);
        loadModel(modelSlot(stateNow));
        sculpture.update(stateNow);

        const target = rigPosition[stateNow.key || stateNow.chapter] || [0, 0, 0];
        aim = aim.map((value, index) => value + (target[index] - value) * 0.16);

        studio.stage(true);
        sculpture.group.visible = true;
        renderer.shadowMap.needsUpdate = true;

        const pixelRatio = renderer.getPixelRatio();
        const artWidth = Math.max(1, Math.min(width, Math.round(rect.width)));
        const artHeight = Math.max(1, Math.min(height, Math.round(rect.height)));
        const aspect = rect.width / Math.max(1, rect.height);
        const canvasWidth = Math.max(1, Math.floor(artWidth * pixelRatio));
        const canvasHeight = Math.max(1, Math.floor(artHeight * pixelRatio));

        if (place.detailCanvas.width !== canvasWidth) place.detailCanvas.width = canvasWidth;
        if (place.detailCanvas.height !== canvasHeight) place.detailCanvas.height = canvasHeight;

        renderer.setViewport(0, 0, artWidth, artHeight);
        camera.aspect = aspect;
        camera.updateProjectionMatrix();

        const framing = detailFraming[route] || defaultFraming;
        const isBench = route === 'stillform' && stateNow.key === 'bench';
        const frameDepth = isBench ? 5.15 : framing.z;
        const frameHeight = isBench ? 0.54 : framing.level;
        const aspectPullback = aspect < 1 ? Math.min(1.42, 0.96 / Math.max(0.52, aspect)) : 1.0;

        camera.position.set(
          framing.x + aim[0] * 0.65,
          framing.y + at * 0.12 + aim[1],
          Math.min(13.5, frameDepth * aspectPullback) + aim[2] * 0.35
        );
        camera.lookAt(aim[0], frameHeight + aim[1], aim[2]);
        renderer.render(scene, camera);

        if (place.transfer) {
          place.transfer.clearRect(0, 0, canvasWidth, canvasHeight);
          place.transfer.drawImage(
            renderer.domElement,
            0,
            renderer.domElement.height - canvasHeight,
            canvasWidth,
            canvasHeight,
            0,
            0,
            canvasWidth,
            canvasHeight
          );
          place.renderedOnce = true;
        }

        setReady(place, true);
        place.target.dataset.worldChoice = stateNow.key || 'default';
        place.target.dataset.worldModel = sculpture.hasVisibleModel() ? 'forma' : 'procedural';
      }

      // Route-level backdrop only for [data-portfolio-world] case studies (/work/* & /samples/*)
      if (marker) {
        const stateNow = state(null);
        sculpture.update(stateNow);
        studio.stage(false);
        sculpture.group.visible = true;
        renderer.setViewport(0, 0, width, height);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        camera.position.set(
          2.65 + at * 0.95 + aim[0] * 0.72,
          3.45 + at * 0.14 + aim[1],
          Math.max(7.2, (6.6 * height) / width)
        );
        camera.lookAt((width < 680 ? -0.22 : -1.85) + aim[0], 0.85 + at * 0.12 + aim[1], aim[2]);
        renderer.render(scene, camera);
        viewport.dataset.worldBackdrop = 'ready';
        viewport.dataset.worldState = stateNow.key || stateNow.chapter || 'default';
      } else {
        // Clear shared WebGL canvas on concept routes so no ghost duplicate floats behind sections
        renderer.setViewport(0, 0, width, height);
        renderer.clear();
      }
    } catch {
      failed = true;
      reset();
      return;
    }

    // Keep animating smoothly while a 3D stage is on screen (60fps during interaction, ~30fps when idle)
    if (moveFrames > 0) {
      moveFrames -= 1;
      request();
    } else if (anyInViewport && (config.continuous || !hasInteracted)) {
      setTimeout(request, 32);
    }
  }

  function request() {
    if (!frame && !stopped) frame = requestAnimationFrame(render);
  }

  listen(window, 'scroll', request, { passive: true });
  listen(window, 'resize', request, { passive: true });
  listen(document, 'visibilitychange', request);
  listen(reducedMotion, 'change', request);
  listen(
    scope,
    'click',
    event => {
      const control = config.keys && event.target.closest?.(config.keys);
      if (control) {
        const nextKey = readControlKey(control);
        if (nextKey) pointerKey = nextKey;
        // Sync active aria-pressed on [data-3d-item] pills whether clicked directly or via [data-inspect]
        if (pointerKey) {
          scope.querySelectorAll('[data-3d-item]').forEach(btn => {
            btn.setAttribute('aria-pressed', String(btn.getAttribute('data-3d-item') === pointerKey));
          });
        }
        moveFrames = 36;
      }
      request();
    },
    { passive: true }
  );
  listen(scope, 'input', () => { moveFrames = 24; request(); }, { passive: true });
  listen(scope, 'change', () => { moveFrames = 24; request(); }, { passive: true });

  const observability = new MutationObserver(() => {
    moveFrames = Math.max(moveFrames, 24);
    request();
  });
  observability.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
  observability.observe(scope === document ? document.body : scope, {
    subtree: true,
    attributes: true,
    attributeFilter: [
      'aria-pressed',
      'open',
      'data-network-stage',
      'value',
      'data-world-ingredient',
      'data-world-record',
      'data-world-discipline',
      'data-world-record-count',
    ],
  });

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
    if (!marker) {
      background.remove();
      viewport.classList.remove('portfolio-concept-world');
    }
    removals.forEach(remove => remove());
    for (const { target, area, fallback, poster, controls } of placements) {
      if (target !== marker) {
        area.remove();
        poster?.remove();
        controls?.remove();
        target.classList.remove('portfolio-world-position', 'portfolio-world-draggable', 'is-dragging-3d');
        delete target.dataset.worldPlacement;
        delete target.dataset.worldPosterReady;
      }
      if (fallback) delete fallback.dataset.worldFallback;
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
    const markers = node =>
      node.nodeType === Node.ELEMENT_NODE &&
      (node.matches('[data-portfolio-world]') || node.querySelector('[data-portfolio-world]'));
    if (![...record.addedNodes, ...record.removedNodes].some(markers)) continue;
    if (!scanFrame) scanFrame = requestAnimationFrame(scan);
    break;
  }
}).observe(document.body, { childList: true, subtree: true });
scan();
