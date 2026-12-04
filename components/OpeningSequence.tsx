'use client';

import { useEffect, useRef } from 'react';
import { useExperience } from './ExperienceProvider';
import { VinceMonogram } from './VinceMonogram';
import { markHeroStage, readHeroReadiness, subscribeHeroReadiness } from '@/lib/useHeroReadinessStore';

const SUBSYSTEMS = [
  { key: 'type', code: 'TYPE' },
  { key: 'environment', code: 'HDRI' },
  { key: 'station', code: 'HULL' },
  { key: 'portrait', code: 'BUST' },
  { key: 'earth', code: 'ORBIT' },
  { key: 'warmup', code: 'OPTICS' },
] as const;

export function OpeningSequence() {
  const { finishOpening } = useExperience();
  const ring = useRef<SVGCircleElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const counter = useRef<HTMLSpanElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const gateTag = useRef<HTMLSpanElement>(null);
  const pips = useRef<Array<HTMLSpanElement | null>>([]);

  useEffect(() => {
    window.addEventListener('vince:opening-release', finishOpening);
    if (document.documentElement.dataset.opening !== 'pending') finishOpening();
    return () => window.removeEventListener('vince:opening-release', finishOpening);
  }, [finishOpening]);

  useEffect(() => {
    if (window.location.pathname !== '/') return;
    let stopped = false;
    let settled = false;
    let domSettled = false;
    let raf = 0;
    let displayProgress = 4;
    let targetProgress = 8;
    let lastTick = performance.now();
    const root = document.documentElement;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');

    const settle = (mode: 'live' | 'poster') => {
      if (settled || stopped) return;
      settled = true;
      if (gateTag.current) gateTag.current.textContent = mode === 'live' ? 'RENDER GATE // VERIFIED' : 'RENDER GATE // STATIC';
      window.dispatchEvent(new CustomEvent('vince:audio-cue', { detail: 'uplink' }));
      window.dispatchEvent(new CustomEvent('vince:hero-gate', { detail: mode }));
    };

    const syncUi = (pct: number) => {
      const rounded = Math.max(0, Math.min(100, Math.round(pct)));
      if (ring.current) ring.current.style.strokeDashoffset = String(100 - pct);
      if (bar.current) bar.current.style.transform = `scaleX(${(pct / 100).toFixed(4)})`;
      if (counter.current) counter.current.textContent = String(rounded).padStart(2, '0') + '%';
    };

    const step = (now: number) => {
      raf = 0;
      if (stopped || settled) return;
      const dt = Math.min(0.05, Math.max(0.008, (now - lastTick) / 1000));
      lastTick = now;
      const state = readHeroReadiness();
      const allLiveReady = state.ready && domSettled && root.dataset.heroLiveReady === 'true';
      targetProgress = allLiveReady ? 100 : Math.min(96, Math.max(targetProgress, state.progress));
      const speed = allLiveReady ? 5.8 : 3.2;
      displayProgress += (targetProgress - displayProgress) * (1 - Math.exp(-speed * dt));
      if (allLiveReady && displayProgress > 99.3) displayProgress = 100;
      syncUi(displayProgress);

      if (allLiveReady && displayProgress >= 100) {
        if (label.current) label.current.textContent = 'ORBITAL LOCK // SCENE LIVE';
        requestAnimationFrame(() => { if (!stopped) settle('live'); });
        return;
      }
      if (Math.abs(targetProgress - displayProgress) > 0.12 || !allLiveReady) {
        raf = requestAnimationFrame(step);
      }
    };

    const wake = () => {
      if (!raf && !stopped && !settled) {
        lastTick = performance.now();
        raf = requestAnimationFrame(step);
      }
    };

    const update = () => {
      const state = readHeroReadiness();
      root.dataset.heroStages = state.stages;
      const done = new Set(state.stages.split(' ').filter(Boolean));
      SUBSYSTEMS.forEach((sys, index) => {
        const node = pips.current[index];
        if (node) node.dataset.ready = done.has(sys.key) ? 'true' : 'false';
      });
      if (label.current && displayProgress < 99.5) label.current.textContent = state.label;
      wake();
    };

    const fonts = document.fonts.ready.then(() => {
      if (!stopped) markHeroStage('type');
    });
    const posters = ['[data-hero-orbital-poster]', '[data-portrait-bounds] img'].map(selector => {
      const image = document.querySelector<HTMLImageElement>(selector);
      return image?.decode();
    });
    const docLoaded = document.readyState === 'complete'
      ? Promise.resolve()
      : new Promise<void>(resolve => window.addEventListener('load', () => resolve(), { once: true }));

    let posterReady = false;
    const updatePoster = () => {
      if (!stopped && posterReady && (motion.matches || readHeroReadiness().unavailable)) settle('poster');
    };
    const unsubscribe = subscribeHeroReadiness(() => { update(); updatePoster(); });
    void Promise.allSettled([fonts, docLoaded, ...posters]).then(results => {
      if (stopped) return;
      if (results.every(result => result.status === 'fulfilled')) performance.mark('portfolio-hero-posters-decoded');
      domSettled = true;
      posterReady = true;
      update();
      updatePoster();
    });
    motion.addEventListener('change', updatePoster);
    syncUi(displayProgress);
    update();
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      motion.removeEventListener('change', updatePoster);
      unsubscribe();
    };
  }, []);

  return <div className="orbital-entrance" role="status" aria-label="Preparing the portfolio" suppressHydrationWarning>
    <div className="orbital-entrance-grid" aria-hidden="true" />
    <div className="orbital-entrance-hud" aria-hidden="true">
      <span className="orbital-entrance-corner tl" />
      <span className="orbital-entrance-corner tr" />
      <span className="orbital-entrance-corner bl" />
      <span className="orbital-entrance-corner br" />
      <div className="orbital-entrance-topbar">
        <span>SYS.BOOT // VA-ORBITAL-04</span>
        <span className="orbital-entrance-ping"><i />TELEMETRY ONLINE</span>
      </div>
      <div className="orbital-entrance-bottombar">
        <span>13.6218° N · 123.1948° E // NAGA SECTOR</span>
        <span ref={gateTag}>RENDER GATE // BUFFERING</span>
      </div>
    </div>

    <div className="orbital-entrance-mark">
      <span className="orbital-entrance-emblem" aria-hidden="true">
        <svg className="orbital-entrance-aperture" viewBox="0 0 168 168">
          <circle cx="84" cy="84" r="78" className="orbital-entrance-outer-ring" />
          <circle cx="84" cy="84" r="70" className="orbital-entrance-vernier" />
          <circle cx="84" cy="84" r="59" className="orbital-entrance-track" />
          <circle ref={ring} cx="84" cy="84" r="59" pathLength="100" className="orbital-entrance-progress" />
          <path d="M84 3v11m81 70h-11m-70 81v-11M3 84h11" className="orbital-entrance-dials" />
          <path d="M31 31l7 7m99-7l-7 7m7 99l-7-7m-99 7l7-7" className="orbital-entrance-diagonals" />
        </svg>
        <VinceMonogram />
      </span>

      <div className="orbital-entrance-readout" aria-hidden="true">
        <div className="orbital-entrance-row">
          <span className="orbital-entrance-label" ref={label}>INIT / ORIGIN</span>
          <span className="orbital-entrance-counter" ref={counter}>04%</span>
        </div>
        <span className="orbital-entrance-bar"><span ref={bar} className="orbital-entrance-bar-fill" /></span>
        <div className="orbital-entrance-subsystems">
          {SUBSYSTEMS.map((sys, index) => (
            <span key={sys.key} ref={el => { pips.current[index] = el; }} className="orbital-entrance-pip" data-ready="false">
              <i />{sys.code}
            </span>
          ))}
        </div>
      </div>
    </div>
  </div>;
}
