/**
 * Concept HUD — shared navigation bar for every concept route.
 *
 * Injected into each /concepts/<slug>/ page so all twelve
 * concepts share one polished navigation surface: a glass bar with a back link, the
 * concept-lab coordinate, live previous/next concept stepping, and an accessible motion
 * toggle that respects the visitor's saved preference across routes.
 */
(function () {
  'use strict';
  if (window.__conceptHud) return;
  window.__conceptHud = true;

  var slug = document.documentElement.getAttribute('data-concept') || '';
  var order = window.__CONCEPT_ORDER__ || [];
  var titles = window.__CONCEPT_TITLES__ || {};
  if (!slug || !order.length) return;

  var index = order.indexOf(slug);
  if (index < 0) index = 0;
  var total = order.length;
  var coordinate = String(index + 1).padStart(2, '0') + '/' + String(total).padStart(2, '0');

  var previous = order[(index - 1 + total) % total];
  var next = order[(index + 1) % total];

  var themes = {
    'aurel-house': 'Neoclassical',
    'opera-sol': 'Baroque',
    'northline': 'Aurora',
    'aeris': 'Ethereal',
    'buddy-pantry': 'Anthropomorphic',
    'quest-mart': 'Pixel Art',
    'maison-vela': 'Luxury Type',
    'stillform': 'Japandi',
    'cherry-byte': 'Y2K',
    'raw-index': 'Brutalism',
    'cipher-grid': 'Cybercore',
    'afterhours': 'Synthwave'
  };

  var bar = document.createElement('div');
  bar.className = 'concept-hud';
  bar.setAttribute('role', 'navigation');
  bar.setAttribute('aria-label', 'Concept lab navigation');
  bar.innerHTML = [
    '<a class="concept-hud-back" href="/#work">',
      '<span class="concept-hud-back-glyph" aria-hidden="true">←</span>',
      '<span class="concept-hud-back-text">Back to Vince Alvarez Portfolio</span>',
    '</a>',
    '<div class="concept-hud-center">',
      '<span class="concept-hud-coordinate">CONCEPT LAB <b>' + coordinate + '</b></span>',
      '<button class="concept-hud-motion" type="button" aria-pressed="false" title="Toggle animation and motion effects">',
        '<span class="concept-hud-motion-dot" aria-hidden="true"></span>',
        '<span class="concept-hud-motion-label">Motion</span>',
      '</button>',
    '</div>',
    '<span class="concept-hud-step">',
      '<a class="concept-hud-arrow" href="/concepts/' + previous + '/" rel="prev" aria-label="Previous concept: ' + (titles[previous] || previous) + '"><span aria-hidden="true">‹</span></a>',
      '<button class="concept-hud-current-btn" type="button" aria-expanded="false" aria-controls="concept-hud-atlas" aria-label="Switch concept website">',
        '<span class="concept-hud-current">' + (titles[slug] || slug) + '</span>',
        '<span class="concept-hud-caret" aria-hidden="true">▾</span>',
      '</button>',
      '<a class="concept-hud-arrow" href="/concepts/' + next + '/" rel="next" aria-label="Next concept: ' + (titles[next] || next) + '"><span aria-hidden="true">›</span></a>',
    '</span>',
    '<span class="concept-hud-progress" aria-hidden="true"></span>'
  ].join('');

  var menu = document.createElement('div');
  menu.id = 'concept-hud-atlas';
  menu.className = 'concept-hud-menu';
  menu.setAttribute('hidden', '');
  menu.innerHTML = [
    '<div class="concept-hud-menu-head"><span>12 Concept Worlds</span><span>' + coordinate + '</span></div>',
    '<div class="concept-hud-menu-list">',
    order.map(function (itemSlug, idx) {
      var num = String(idx + 1).padStart(2, '0');
      var isCurrent = itemSlug === slug;
      return '<a class="concept-hud-menu-item" href="/concepts/' + itemSlug + '/"' + (isCurrent ? ' aria-current="page"' : '') + '>' +
        '<span class="concept-hud-menu-idx">' + num + '</span>' +
        '<span>' + (titles[itemSlug] || itemSlug) + '</span>' +
        '<span class="concept-hud-menu-theme">' + (themes[itemSlug] || '') + '</span>' +
      '</a>';
    }).join(''),
    '</div>'
  ].join('');

  function syncMediaMotion(paused) {
    document.querySelectorAll('video[data-cu-loop]').forEach(function (vid) {
      if (paused) {
        try { vid.pause(); } catch (_) {}
      } else {
        var p = vid.play();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      }
    });
    document.querySelectorAll('img[data-cu-anim][data-cu-static]').forEach(function (img) {
      var target = paused ? img.getAttribute('data-cu-static') : img.getAttribute('data-cu-anim');
      if (target && img.getAttribute('src') !== target) {
        img.setAttribute('src', target);
      }
    });
  }

  function initMotion() {
    var motionBtn = bar.querySelector('.concept-hud-motion');
    var motionLabel = bar.querySelector('.concept-hud-motion-label');
    if (!motionBtn) return;

    var prefersReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    var saved = localStorage.getItem('vince_concept_motion');
    var isPaused = saved === 'paused' || (saved === null && prefersReduce.matches);

    function applyMotion(paused) {
      document.documentElement.dataset.motion = paused ? 'paused' : 'enabled';
      motionBtn.setAttribute('aria-pressed', String(paused));
      if (motionLabel) {
        motionLabel.textContent = paused ? 'Motion: Off' : 'Motion: On';
      }
      var legacyBtn = document.querySelector('button.motion-control, button.motion-toggle, button[data-motion]');
      if (legacyBtn) {
        legacyBtn.setAttribute('aria-pressed', String(paused));
        legacyBtn.textContent = paused ? 'Play motion' : 'Pause motion';
      }
      syncMediaMotion(paused);
      window.dispatchEvent(new CustomEvent('concept:motion-change', { detail: { paused: paused } }));
    }

    applyMotion(isPaused);

    motionBtn.addEventListener('click', function () {
      var current = document.documentElement.dataset.motion === 'paused';
      var nextState = !current;
      localStorage.setItem('vince_concept_motion', nextState ? 'paused' : 'enabled');
      applyMotion(nextState);
    });

    prefersReduce.addEventListener('change', function (e) {
      if (localStorage.getItem('vince_concept_motion') === null) {
        applyMotion(e.matches);
      }
    });
  }

  function initScrollProgress() {
    var progressEl = bar.querySelector('.concept-hud-progress');
    if (!progressEl) return;
    var ticking = false;
    function update() {
      ticking = false;
      var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      var ratio = Math.max(0, Math.min(1, window.scrollY / max));
      progressEl.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
    }
    window.addEventListener('scroll', function () {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    }, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    update();
  }

  function initAtlasMenu() {
    var btn = bar.querySelector('.concept-hud-current-btn');
    if (!btn) return;
    function setOpen(open) {
      btn.setAttribute('aria-expanded', String(open));
      if (open) menu.removeAttribute('hidden');
      else menu.setAttribute('hidden', '');
    }
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      setOpen(menu.hasAttribute('hidden'));
    });
    document.addEventListener('click', function (e) {
      if (!menu.hasAttribute('hidden') && !menu.contains(e.target) && !btn.contains(e.target)) {
        setOpen(false);
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !menu.hasAttribute('hidden')) {
        setOpen(false);
        btn.focus();
      }
    });
  }

  function mount() {
    if (document.querySelector('.concept-hud')) return;
    document.body.insertBefore(bar, document.body.firstChild);
    document.body.insertBefore(menu, bar.nextSibling);
    document.documentElement.setAttribute('data-concept-hud', 'on');
    initMotion();
    initScrollProgress();
    initAtlasMenu();
  }

  if (document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount);
})();

