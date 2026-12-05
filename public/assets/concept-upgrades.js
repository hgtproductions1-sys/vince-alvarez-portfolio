/**
 * Concept Upgrades — bespoke interactive enhancements for all 12 concept pages.
 * Operates additively alongside compiled Vite concept bundles and worlds.js.
 */
(function () {
  'use strict';

  var slug = document.documentElement.getAttribute('data-concept') || '';
  if (!slug) return;

  function setupTabs(root, data) {
    if (!root) return;
    var buttons = [].slice.call(root.querySelectorAll('[data-cu-choice]'));
    var titleEl = root.querySelector('[data-cu-title]');
    var copyEl = root.querySelector('[data-cu-copy]');
    var specEls = [
      root.querySelector('[data-cu-spec="0"]'),
      root.querySelector('[data-cu-spec="1"]'),
      root.querySelector('[data-cu-spec="2"]'),
    ];
    var barEls = [
      root.querySelector('[data-cu-bar="0"]'),
      root.querySelector('[data-cu-bar="1"]'),
      root.querySelector('[data-cu-bar="2"]'),
    ];
    var actionEl = root.querySelector('[data-cu-action]');

    function select(key) {
      var item = data[key];
      if (!item) return;
      buttons.forEach(function (btn) {
        btn.setAttribute('aria-pressed', btn.getAttribute('data-cu-choice') === key ? 'true' : 'false');
      });
      if (titleEl) titleEl.textContent = item.title;
      if (copyEl) copyEl.textContent = item.copy;
      if (item.specs) {
        specEls.forEach(function (el, idx) {
          if (el && item.specs[idx] != null) el.textContent = item.specs[idx];
        });
      }
      if (item.bars) {
        barEls.forEach(function (el, idx) {
          if (el && item.bars[idx] != null) el.style.width = item.bars[idx] + '%';
        });
      }
      if (actionEl && item.actionLabel) actionEl.textContent = item.actionLabel;
      if (typeof item.onSelect === 'function') item.onSelect();
    }

    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        select(btn.getAttribute('data-cu-choice'));
      });
    });

    return select;
  }

  /* 01. Aurel House — sync #suite-image to bespoke suite WebPs + seasonal estate notes */
  if (slug === 'aurel-house') {
    var suiteImages = {
      garden: {
        src: '/images/concept-upgrades/aurel-house-garden-suite.webp',
        alt: 'Sunlit Palladian garden suite with French doors opening onto a limestone terrace',
      },
      drawing: {
        src: '/images/concept-upgrades/aurel-house-drawing-suite.webp',
        alt: 'Grand neoclassical drawing room suite with tall sash windows and carved limestone hearth',
      },
      pavilion: {
        src: '/images/concept-upgrades/aurel-house-pavilion.webp',
        alt: 'Secluded stone garden pavilion folly at golden hour beside a calm reflecting pool',
      },
    };
    var suiteImgEl = document.getElementById('suite-image');
    function updateSuitePhoto(key) {
      var info = suiteImages[key];
      if (!info || !suiteImgEl) return;
      suiteImgEl.setAttribute('src', info.src);
      suiteImgEl.setAttribute('alt', info.alt);
    }
    document.querySelectorAll('[data-suite]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        updateSuitePhoto(btn.getAttribute('data-suite'));
      });
    });
    var suiteSelect = document.getElementById('suite-select');
    if (suiteSelect) {
      suiteSelect.addEventListener('change', function () {
        updateSuitePhoto(suiteSelect.value);
      });
    }
    setupTabs(document.getElementById('cu-aurel-seasons'), {
      spring: {
        title: 'Orangery mornings & walled garden tea',
        copy: 'Long casement doors stand open toward the lime-tree avenue while warm brioche, estate honey, and chamomile infusions arrive on porcelain.',
        specs: ['07:30 – 11:00', 'East Terrace & Library', 'Wildfig & chamomile'],
      },
      autumn: {
        title: 'Orchard light & drawing room fires',
        copy: 'Crisp afternoons invite gravel-path walks past the reflecting pool before cedarwood logs are lit in the limestone hearth at dusk.',
        specs: ['08:00 – 10:45', 'Main Drawing Room', 'Roasted quince & sage'],
      },
      winter: {
        title: 'Quiet parlours & candlelit supper',
        copy: 'Heavy linen drapes, wool throws in the pavilion reading corner, and late evening digestifs beside tall sash windows.',
        specs: ['08:30 – 11:00', 'The Pavilion Study', 'Spiced plum & hearth'],
      },
    });
  }

  /* 02. Opera Sol — sync tasting courses with evening atmosphere */
  if (slug === 'opera-sol') {
    var selectOpera = setupTabs(document.getElementById('cu-opera-tasting'), {
      supper: {
        title: 'Act I–IV: Candlelit Table Tasting',
        copy: 'Charred leek consommé with saffron oil, hand-rolled chestnut agnolotti, glazed duck breast with sour cherry jus, and dark chocolate tart.',
        specs: ['4 Courses · 19:00', 'Barolo & dry vermouth', 'Solo grand piano'],
      },
      salon: {
        title: 'Velvet Salon Small Plates & Late Cellar',
        copy: 'Whipped ricotta with fig leaf oil, smoked trout rillette on brioche, aged Comté, and late-night espresso sabayon served at low tables.',
        specs: ['3 Acts · 20:30', 'Champagne & amaro', 'String & piano trio'],
      },
      celebration: {
        title: 'Private House Feast & Midnight Encore',
        copy: 'Whole-roasted sea bass carved tableside, truffle pommes anna, wild mushroom pithivier, and a tower of toasted almond mille-feuille.',
        specs: ['Full House · Custom', 'Vintage cellar flight', 'Quartet + vinyl'],
      },
    });
    document.querySelectorAll('[data-evening]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (selectOpera) selectOpera(btn.getAttribute('data-evening'));
      });
    });
  }

  /* 03. Northline — Arctic solar windows & route sync */
  if (slug === 'northline') {
    setupTabs(document.getElementById('cu-northline-windows'), {
      early: {
        title: 'October – November: Fjord Reflections',
        copy: 'Open coastal water still mirrors the aurora overhead before sea ice forms. Crisp hiking by day and timber-cabin warmth after dusk.',
        specs: ['5h 40m blue twilight', '-4 °C to +2 °C', 'Tromsø & Lyngen'],
      },
      polar: {
        title: 'December – January: Deep Polar Night',
        copy: 'The sun rests below the horizon, leaving cobalt midday light and up to 16 hours of dark sky for quiet aurora vigils on snowshoes.',
        specs: ['3h cobalt noon', '-16 °C to -6 °C', 'Abisko & Kiruna'],
      },
      equinox: {
        title: 'February – March: Clear Equinox Skies',
        copy: 'Historically crisp air and high geomagnetic solar activity paired with bright snow-lit mountain ridges for longer ridge traverses.',
        specs: ['9h crisp daylight', '-11 °C to -1 °C', 'Lofoten & Senja'],
      },
    });
  }

  /* 04. Aeris — Scent pyramid volatility & dry-down sync */
  if (slug === 'aeris') {
    var selectAeris = setupTabs(document.getElementById('cu-aeris-pyramid'), {
      light: {
        title: 'First light — Crisp Elevation',
        copy: 'Bright Italian bergamot opens cleanly before settling into steamed white tea leaves and sheer skin musk.',
        specs: ['Bergamot & neroli', 'Steamed white tea', '6–8 hrs close aura'],
        bars: [88, 64, 48],
      },
      rain: {
        title: 'After rain — Dew & Mineral Wood',
        copy: 'Cool crushed violet leaf and damp iris root drift into pale Virginia cedarwood and petrichor mist.',
        specs: ['Violet leaf & petrichor', 'Orris butter & iris', '8–10 hrs trail'],
        bars: [72, 84, 70],
      },
      skin: {
        title: 'Quiet skin — Warm Intimacy',
        copy: 'Translucent green pear softens almost immediately into warm ambrette seed and creamy Australian sandalwood.',
        specs: ['Crisp pear & aldehyde', 'Ambrette seed', '9–12 hrs skin warmth'],
        bars: [54, 76, 94],
      },
    });
    document.querySelectorAll('[data-scent-choice]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (selectAeris) selectAeris(btn.getAttribute('data-scent-choice'));
      });
    });
  }

  /* 05. Buddy Pantry — Portion finder wired directly into #box-builder */
  if (slug === 'buddy-pantry') {
    var recommendedSize = 'small';
    setupTabs(document.getElementById('cu-buddy-portions'), {
      tiny: {
        title: 'Tiny Pup (2–5 kg): 95 g / day',
        copy: 'Two cheerful scoops split morning and evening. A 1 kg Little Bag covers roughly 10 days of fresh tail-wagging meals.',
        specs: ['95 g / day', 'Little bag (1 kg)', '₱480 / 10 days'],
        actionLabel: 'Use Little Bag in box builder ↗',
        onSelect: function () { recommendedSize = 'small'; },
      },
      medium: {
        title: 'Medium Pal (6–15 kg): 210 g / day',
        copy: 'Balanced protein and pumpkin fibre for daily park sprints. Two Little Bags or one Big Bag keeps the pantry topped up.',
        specs: ['210 g / day', 'Big bag (2.5 kg)', '12 days per bag'],
        actionLabel: 'Use Big Bag in box builder ↗',
        onSelect: function () { recommendedSize = 'large'; },
      },
      big: {
        title: 'Big Floof (16–32 kg): 380 g / day',
        copy: 'Hearty slow-baked portions built for big appetites and long Sunday naps. Start with 2 × Big Bags for a full fortnight.',
        specs: ['380 g / day', 'Big bag (2.5 kg) × 2', '13 days per pair'],
        actionLabel: 'Apply Big Bag to box builder ↗',
        onSelect: function () { recommendedSize = 'large'; },
      },
    });
    var applyBtn = document.querySelector('#cu-buddy-portions [data-cu-action]');
    if (applyBtn) {
      applyBtn.addEventListener('click', function () {
        var sizeInput = document.querySelector('#box-builder input[name="size"][value="' + recommendedSize + '"]');
        if (sizeInput) {
          sizeInput.checked = true;
          sizeInput.dispatchEvent(new Event('change', { bubbles: true }));
        }
        var target = document.getElementById('build-box');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }

  /* 06. Quest Mart — Shopkeeper dialogue counter + Mosswood quick inspect */
  if (slug === 'quest-mart') {
    setupTabs(document.getElementById('cu-quest-dialogue'), {
      hello: {
        title: '“Welcome in! Shake the rain off your boots.”',
        copy: 'Every cartridge on that shelf was tested on an actual Friday night. Need a Pocket Player or a sleepy Puddle Cat for your desk?',
        specs: ['LVL 01 Greeting', 'Save Point Active', '6 Items Stocked'],
        bars: [90, 95, 76],
      },
      rumours: {
        title: '“Heard there’s a secret ending past the cedar bridge.”',
        copy: 'Folks keep buying Wayfinder Notes just to sketch the forest paths in Mosswood Tales. Bring snacks if you take the north trail.',
        specs: ['Town Rumour #04', 'Forest Region', 'No Spoilers'],
        bars: [82, 88, 96],
      },
      pick: {
        title: '“Today’s counter pick? Mosswood Tales, hands down.”',
        copy: 'Four hours of cozy pixel wandering, zero timers, and a soundtrack that sounds like rain on a tin roof.',
        specs: ['₱640 Sample', 'INDIE PICK', 'Slot 02 Ready'],
        bars: [98, 92, 94],
      },
    });
    var inspectBtn = document.querySelector('#cu-quest-dialogue [data-cu-action]');
    if (inspectBtn) {
      inspectBtn.addEventListener('click', function () {
        var cardBtn = document.querySelector('[data-inspect="mosswood"]');
        if (cardBtn) cardBtn.click();
      });
    }
  }

  /* 07. Maison Vela — Metal & Pearl Assay */
  if (slug === 'maison-vela') {
    setupTabs(document.getElementById('cu-vela-assay'), {
      silver: {
        title: '925 Sterling Silver — Hand-Brushed Satin',
        copy: 'Cast in solid recycled 925 silver and finished by hand with radial brushing so highlights soften gently with daily wear.',
        specs: ['925 Hallmark', 'Recycled European silver', 'Soft cloth polish'],
      },
      gold: {
        title: '18k Recycled Gold — Warm Architectural Wire',
        copy: 'Drawn into fine 1.6 mm profiles that hold a quiet luster beside skin without sharp edges or excess weight.',
        specs: ['750 Au Hallmark', 'Solid 18k yellow gold', 'Warm water & mild soap'],
      },
      pearl: {
        title: 'Freshwater Baroque Pearl — Singular Profile',
        copy: 'Selected individually for organic asymmetry and orient sheen; no two pendants share the exact same silhouette.',
        specs: ['Natural nacre', 'Individually matched', 'Last on, first off'],
      },
    });
    var pieceRows = [].slice.call(document.querySelectorAll('.piece-row[data-piece]'));
    function activateVelaPiece(key) {
      pieceRows.forEach(function (row) {
        row.setAttribute('aria-pressed', row.getAttribute('data-piece') === key ? 'true' : 'false');
      });
    }
    if (pieceRows.length) {
      activateVelaPiece('orbit');
      pieceRows.forEach(function (row) {
        ['pointerenter', 'focus', 'click'].forEach(function (evName) {
          row.addEventListener(evName, function () {
            activateVelaPiece(row.getAttribute('data-piece'));
          });
        });
      });
    }
  }

  /* 08. Stillform — Fix live room clearance guidance synced to #room-width & #room-quantity */
  if (slug === 'stillform') {
    var widthInput = document.getElementById('room-width');
    var qtyInput = document.getElementById('room-quantity');
    var clearanceEl = document.getElementById('cu-stillform-clearance');
    var rhythmEl = document.getElementById('cu-stillform-rhythm');
    var toneEl = document.getElementById('cu-stillform-tone');
    function updateStillformGuide() {
      var w = widthInput ? parseFloat(widthInput.value) || 3.6 : 3.6;
      var q = qtyInput ? parseInt(qtyInput.value, 10) || 2 : 2;
      var clearCm = Math.max(45, Math.round(((w * 100) - 120) / 2));
      if (clearanceEl) {
        clearanceEl.textContent = clearCm >= 95
          ? clearCm + ' cm generous walkway'
          : clearCm >= 75
            ? clearCm + ' cm comfortable pull-out'
            : clearCm + ' cm snug alcove fit';
      }
      if (rhythmEl) {
        rhythmEl.textContent = q <= 2 ? 'Intimate pair' : q <= 4 ? 'Daily family table' : 'Full gathering layout';
      }
      if (toneEl) {
        var finish = document.querySelector('#room-finish')?.value || 'oak';
        toneEl.textContent = finish === 'walnut' ? 'Warm oiled walnut' : finish === 'ash' ? 'Charred black ash' : 'Soap-finished white oak';
      }
    }
    ['input', 'change'].forEach(function (ev) {
      if (widthInput) widthInput.addEventListener(ev, updateStillformGuide);
      if (qtyInput) qtyInput.addEventListener(ev, updateStillformGuide);
      var rf = document.getElementById('room-finish');
      if (rf) rf.addEventListener(ev, updateStillformGuide);
    });
    document.querySelectorAll('[data-quantity]').forEach(function (btn) {
      btn.addEventListener('click', function () { setTimeout(updateStillformGuide, 0); });
    });
    updateStillformGuide();
  }

  /* 09. Cherry Byte — Y2K mood theme switcher + clickable desktop icons */
  if (slug === 'cherry-byte') {
    setupTabs(document.getElementById('cu-cherry-moods'), {
      bubblegum: {
        title: 'Mood 01: Bubblegum Chrome (Default)',
        copy: 'Glossy candy pink gradients, silver window bars, and maximum early-2000s desk daydream energy.',
        specs: ['#F9A7D0 Gloss', 'Pixel Chrome UI', '4 Cute Finds'],
        onSelect: function () { document.documentElement.setAttribute('data-y2k-mood', 'bubblegum'); },
      },
      lime: {
        title: 'Mood 02: Cyber Lime Pop',
        copy: 'Acid lime highlights paired with translucent silver hardware and high-contrast comic outlines.',
        specs: ['#D9FA7D Acid', 'Translucent Plastic', 'High-Energy Pop'],
        onSelect: function () { document.documentElement.setAttribute('data-y2k-mood', 'lime'); },
      },
      lilac: {
        title: 'Mood 03: Frosted Lilac Mini-Disc',
        copy: 'Soft lavender chrome inspired by translucent portable CD players and holographic sticker sheets.',
        specs: ['#CFBCE4 Pastel', 'Holographic Foil', 'Soft Nostalgia'],
        onSelect: function () { document.documentElement.setAttribute('data-y2k-mood', 'lilac'); },
      },
    });
  }

  /* 10. Raw Index — Replace reader controls & colophon field toggle */
  if (slug === 'raw-index') {
    var reader = document.querySelector('dialog.reader');
    var readerContent = reader && reader.querySelector('.reader-content');
    if (reader && readerContent && !reader.querySelector('.cu-reader-controls')) {
      var bar = document.createElement('div');
      bar.className = 'cu-reader-controls';
      bar.innerHTML =
        '<div class="cu-reader-progress" aria-hidden="true"><span></span></div>' +
        '<button type="button" class="cu-reader-size" aria-pressed="false">Large type</button>';
      readerContent.insertBefore(bar, readerContent.firstChild);
      var fill = bar.querySelector('.cu-reader-progress > span');
      var sizeBtn = bar.querySelector('.cu-reader-size');
      sizeBtn.addEventListener('click', function () {
        var next = sizeBtn.getAttribute('aria-pressed') !== 'true';
        sizeBtn.setAttribute('aria-pressed', next ? 'true' : 'false');
        reader.classList.toggle('is-large-type', next);
      });
      reader.addEventListener('scroll', function () {
        var max = Math.max(1, reader.scrollHeight - reader.clientHeight);
        var pct = Math.max(0, Math.min(100, Math.round((reader.scrollTop / max) * 100)));
        if (fill) fill.style.width = pct + '%';
      });
    }
    setupTabs(document.getElementById('cu-raw-colophon'), {
      print: {
        title: 'Risograph Zine Edition — 2-Color Soy Ink',
        copy: 'Printed on 115 gsm uncoated cream newsprint using vermilion spot ink and stark 600 dpi halftone screens.',
        specs: ['Edition 01 / 500', '2-Color Risograph', 'Saddle-stitched'],
      },
      field: {
        title: 'Urban Observation Protocol',
        copy: 'Every photograph and repair note starts with a morning walk without headphones—documenting stairs, chairs, and street posters as they are.',
        specs: ['35 mm Monochrome', 'Naga & Metro Walks', 'Zero staging'],
      },
      archive: {
        title: 'Open Index Taxonomy',
        copy: 'Articles are filed under Art, Places, and Objects so readers can cut across disciplines rather than following chronological feeds.',
        specs: ['6 Dispatch Pieces', '3 Cross-Tags', 'Wall / List Views'],
      },
    });
  }

  /* 11. Cipher Grid — Sync live telemetry log with node buttons and scenario runs */
  if (slug === 'cipher-grid') {
    var selectCipher = setupTabs(document.getElementById('cu-cipher-feed'), {
      gateway: {
        title: 'Edge Gateway (A.01) — Ingress Filtering Active',
        copy: 'Mutual TLS handshakes verified at perimeter edge. Rate thresholds and anomalous ASN headers isolated before core routing.',
        specs: ['mTLS 1.3 Enforced', '0.4 ms Edge Overhead', 'Zero Trust Boundary'],
      },
      core: {
        title: 'Core Application Layer (A.02) — Role Isolation',
        copy: 'Scoped service tokens enforce least-privilege calls between workloads; unusual elevation events trigger deterministic containment.',
        specs: ['RBAC Scoped', 'Audit Stream Live', '15 min SLA Target'],
      },
      vault: {
        title: 'Air-Gapped Key Vault (A.03) — Hardware Custody',
        copy: 'HSM-backed signing modules remain logically isolated from public ingress, requiring dual-operator quorum for key rotation.',
        specs: ['HSM FIPS-Grade', 'Dual-Key Quorum', 'Offline Snapshot'],
      },
    });
    document.querySelectorAll('[data-node]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (selectCipher) selectCipher(btn.getAttribute('data-node'));
      });
    });
  }

  /* 12. Afterhours — Stage zones & BPM sync with lineup sets */
  if (slug === 'afterhours') {
    var selectAfter = setupTabs(document.getElementById('cu-afterhours-stages'), {
      nova: {
        title: 'Horizon Arch · 18:00 Sunset Balearic',
        copy: 'Warm analog pads and sub-bass tuned for open twilight acoustics as the sun drops behind the desert ridge.',
        specs: ['108 – 114 BPM', 'Quadraphonic Array', 'Sunset Pink Sky'],
      },
      velvet: {
        title: 'Analog Dome · 20:00 Modular Warmup',
        copy: 'Patch-cable arpeggios and tape echo fill the semi-open geodesic frame with warm amber and magenta wash.',
        specs: ['116 – 122 BPM', 'Pure Analog Signal', '360° Light Ring'],
      },
      midnight: {
        title: 'Horizon Arch · 22:00 Peak Synthwave',
        copy: 'Driving basslines and gated snare reverb built for the heart of the night under crisp laser horizon lines.',
        specs: ['124 – 128 BPM', 'Sub-Line Array', 'Main Stage Peak'],
      },
      echo: {
        title: 'Chillout Dunes · 00:00 Late-Night Ambient',
        copy: 'Weightless drifting chords and soft percussion guiding listeners calmly toward the first blue hour of dawn.',
        specs: ['92 – 104 BPM', 'Low-SPL Spatial', 'Open-Air Cushions'],
      },
    });
    document.querySelectorAll('[data-set]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (selectAfter) selectAfter(btn.getAttribute('data-set'));
      });
    });
  }

  /* ================================================================
     Universal V2 Enhancements: Reveals, Specular Sheen & Lightbox
     ================================================================ */
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var motionPaused = document.documentElement.dataset.motion === 'paused' || reduced;

  /* 1. Sync ambient videos & animated GIFs on boot */
  function applyMediaState(paused) {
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
      if (target && img.getAttribute('src') !== target) img.setAttribute('src', target);
    });
  }
  applyMediaState(motionPaused);
  window.addEventListener('concept:motion-change', function (e) {
    if (e && e.detail) applyMediaState(Boolean(e.detail.paused));
  });

  /* 2. Progressive IntersectionObserver scroll reveals (never traps opacity:0) */
  var revealTargets = [].slice.call(document.querySelectorAll(
    '.cu-head, .cu-cinema, .cu-3d-showcase, .cu-card, .cu-workbench'
  ));
  if (revealTargets.length) {
    revealTargets.forEach(function (el, idx) {
      if (!el.hasAttribute('data-cu-reveal')) {
        el.setAttribute('data-cu-reveal', motionPaused ? 'in' : '');
        el.style.setProperty('--cu-delay', ((idx % 3) * 70) + 'ms');
      }
    });
    if (!motionPaused && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.setAttribute('data-cu-reveal', 'in');
            entry.target.querySelectorAll('img[loading="lazy"]').forEach(function (im) {
              im.loading = 'eager';
            });
            io.unobserve(entry.target);
          }
        });
      }, { rootMargin: '240px 0px 120px 0px', threshold: 0.01 });
      revealTargets.forEach(function (el) { io.observe(el); });
      /* Safety fallback so scrolled elements never get stuck invisible */
      setTimeout(function () {
        revealTargets.forEach(function (el) {
          var rect = el.getBoundingClientRect();
          if (rect.top < window.innerHeight * 1.4) {
            el.setAttribute('data-cu-reveal', 'in');
            el.querySelectorAll('img[loading="lazy"]').forEach(function (im) {
              im.loading = 'eager';
            });
          }
        });
      }, 700);
    } else {
      revealTargets.forEach(function (el) { el.setAttribute('data-cu-reveal', 'in'); });
    }
  }

  /* 2b. Interactive 3D Specimen Showcase Pills & Cross-Control Sync */
  document.querySelectorAll('.cu-3d-showcase').forEach(function (box) {
    var copyEl = box.querySelector('[data-3d-copy]');
    var titleEl = box.querySelector('[data-3d-title]');
    var pills = [].slice.call(box.querySelectorAll('.cu-3d-pill'));
    function applyPillMeta(pill) {
      pills.forEach(function (p) { p.setAttribute('aria-pressed', String(p === pill)); });
      if (titleEl && pill.getAttribute('data-label')) titleEl.textContent = pill.getAttribute('data-label');
      if (copyEl && pill.getAttribute('data-note')) copyEl.textContent = pill.getAttribute('data-note');
    }
    pills.forEach(function (pill) {
      pill.addEventListener('click', function () {
        applyPillMeta(pill);
        var syncSel = pill.getAttribute('data-3d-sync');
        if (syncSel) {
          var targetBtn = document.querySelector(syncSel);
          if (targetBtn && targetBtn !== pill) targetBtn.click();
        }
      });
      var syncSel = pill.getAttribute('data-3d-sync');
      if (syncSel) {
        var nativeBtn = document.querySelector(syncSel);
        if (nativeBtn && nativeBtn !== pill) {
          nativeBtn.addEventListener('click', function () { applyPillMeta(pill); });
        }
      }
    });
  });

  /* 3. Pointer-reactive subtle specular sheen on .cu-card (fine pointers only) */
  if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
    document.querySelectorAll('.cu-card').forEach(function (card) {
      card.addEventListener('pointermove', function (e) {
        if (document.documentElement.dataset.motion === 'paused') return;
        var rect = card.getBoundingClientRect();
        card.style.setProperty('--cu-mx', ((e.clientX - rect.left) / Math.max(1, rect.width) * 100).toFixed(1) + '%');
        card.style.setProperty('--cu-my', ((e.clientY - rect.top) / Math.max(1, rect.height) * 100).toFixed(1) + '%');
      }, { passive: true });
    });
  }

  /* 4. Accessible Full-Frame Media Lightbox for .cu-media & .cu-cinema-media */
  var mediaFrames = [].slice.call(document.querySelectorAll('.cu-media, .cu-cinema-media'));
  if (mediaFrames.length && typeof HTMLDialogElement !== 'undefined') {
    var lb = document.createElement('dialog');
    lb.className = 'cu-lightbox';
    lb.setAttribute('aria-label', 'Full-frame visual preview');
    lb.innerHTML =
      '<div class="cu-lightbox-bar"><span data-lb-title>Visual study</span><button type="button" class="cu-lightbox-close" aria-label="Close visual preview">Close ×</button></div>' +
      '<div class="cu-lightbox-stage" data-lb-stage></div>' +
      '<p class="cu-lightbox-caption" data-lb-caption></p>';
    document.body.appendChild(lb);

    var lbTitle = lb.querySelector('[data-lb-title]');
    var lbStage = lb.querySelector('[data-lb-stage]');
    var lbCaption = lb.querySelector('[data-lb-caption]');
    var lbClose = lb.querySelector('.cu-lightbox-close');

    function closeLb() {
      if (lb.open) lb.close();
      lbStage.innerHTML = '';
    }
    lbClose.addEventListener('click', closeLb);
    lb.addEventListener('click', function (e) {
      if (e.target === lb) closeLb();
    });

    mediaFrames.forEach(function (frame) {
      if (!frame.querySelector('.cu-media-zoom')) {
        var tag = document.createElement('span');
        tag.className = 'cu-media-zoom';
        tag.setAttribute('aria-hidden', 'true');
        tag.textContent = 'Inspect ↗';
        frame.appendChild(tag);
      }
      frame.setAttribute('tabindex', '0');
      frame.setAttribute('role', 'button');

      function openFrame() {
        var img = frame.querySelector('img');
        var vid = frame.querySelector('video');
        var card = frame.closest('article, .cu-cinema');
        var heading = card && card.querySelector('h3');
        var caption = (card && card.querySelector('.cu-caption p, .cu-cinema-body p')) || null;
        lbTitle.textContent = heading ? heading.textContent : 'Visual study';
        lbCaption.textContent = caption ? caption.textContent : ((img && img.alt) || '');
        lbStage.innerHTML = '';

        if (vid) {
          var vClone = document.createElement('video');
          vClone.controls = true;
          vClone.loop = true;
          vClone.muted = true;
          vClone.playsInline = true;
          vClone.autoplay = document.documentElement.dataset.motion !== 'paused';
          if (vid.poster) vClone.poster = vid.poster;
          vid.querySelectorAll('source').forEach(function (s) {
            var ns = document.createElement('source');
            ns.src = s.src;
            ns.type = s.type;
            vClone.appendChild(ns);
          });
          lbStage.appendChild(vClone);
        } else if (img) {
          var iClone = document.createElement('img');
          iClone.src = img.currentSrc || img.src;
          iClone.alt = img.alt || '';
          lbStage.appendChild(iClone);
        }
        if (!lb.open) lb.showModal();
      }

      frame.addEventListener('click', openFrame);
      frame.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openFrame();
        }
      });
    });
  }
})();

