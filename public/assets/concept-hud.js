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

  var bar = document.createElement('div');
  bar.className = 'concept-hud';
  bar.setAttribute('role', 'navigation');
  bar.setAttribute('aria-label', 'Concept lab navigation');
  bar.innerHTML = [
    '<a class="concept-hud-back" href="/#homepage-concepts">',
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
      '<span class="concept-hud-current">' + (titles[slug] || slug) + '</span>',
      '<a class="concept-hud-arrow" href="/concepts/' + next + '/" rel="next" aria-label="Next concept: ' + (titles[next] || next) + '"><span aria-hidden="true">›</span></a>',
    '</span>'
  ].join('');

  // Motion persistence and synchronization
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
      var legacyBtn = document.querySelector('.motion-control');
      if (legacyBtn) {
        legacyBtn.setAttribute('aria-pressed', String(paused));
        legacyBtn.textContent = paused ? 'Play motion' : 'Pause motion';
      }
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

  function mount() {
    if (document.querySelector('.concept-hud')) return;
    document.body.insertBefore(bar, document.body.firstChild);
    document.documentElement.setAttribute('data-concept-hud', 'on');
    initMotion();
  }

  if (document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount);
})();
