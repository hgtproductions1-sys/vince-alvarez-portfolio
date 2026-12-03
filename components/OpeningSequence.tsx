'use client';

import { useEffect, useRef } from 'react';
import { useExperience } from './ExperienceProvider';
import { VinceMonogram } from './VinceMonogram';
import { markHeroStage, readHeroReadiness, subscribeHeroReadiness } from '@/lib/useHeroReadinessStore';

export function OpeningSequence() {
  const { finishOpening } = useExperience();
  const ring = useRef<SVGCircleElement>(null);
  const counter = useRef<HTMLSpanElement>(null);
  const label = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    window.addEventListener('vince:opening-release', finishOpening);
    if (document.documentElement.dataset.opening !== 'pending') finishOpening();
    return () => window.removeEventListener('vince:opening-release', finishOpening);
  }, [finishOpening]);

  useEffect(() => {
    if (window.location.pathname !== '/') return;
    let stopped = false;
    const root = document.documentElement;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const settle = (mode: 'live' | 'poster') => {
      window.dispatchEvent(new CustomEvent('vince:hero-gate', { detail: mode }));
    };
    const update = () => {
      const state = readHeroReadiness();
      root.dataset.heroStages = state.stages;
      if (ring.current) ring.current.style.strokeDashoffset = String(100 - state.progress);
      if (counter.current) counter.current.textContent = String(state.progress).padStart(2, '0') + '%';
      if (label.current) label.current.textContent = state.label;
      if (state.ready) settle('live');
    };
    const fonts = document.fonts.ready.then(() => {
      if (!stopped) markHeroStage('type');
    });
    const posters = ['[data-hero-orbital-poster]', '[data-portrait-bounds] img'].map(selector => {
      const image = document.querySelector<HTMLImageElement>(selector);
      return image?.decode();
    });
    let posterReady = false;
    const updatePoster = () => {
      if (!stopped && posterReady && (motion.matches || readHeroReadiness().unavailable)) settle('poster');
    };
    const unsubscribe = subscribeHeroReadiness(() => { update(); updatePoster(); });
    void Promise.allSettled([fonts, ...posters]).then(results => {
      if (stopped) return;
      if (results.every(result => result.status === 'fulfilled')) performance.mark('portfolio-hero-posters-decoded');
      posterReady = true;
      updatePoster();
    });
    motion.addEventListener('change', updatePoster);
    update();
    return () => {
      stopped = true;
      motion.removeEventListener('change', updatePoster);
      unsubscribe();
    };
  }, []);

  return <div className="orbital-entrance" role="status" aria-label="Preparing the portfolio" suppressHydrationWarning>
    <div className="orbital-entrance-mark">
      <span className="orbital-entrance-emblem" aria-hidden="true">
        <svg className="orbital-entrance-aperture" viewBox="0 0 152 152">
          <circle cx="76" cy="76" r="70" className="orbital-entrance-ticks"/>
          <circle cx="76" cy="76" r="60" className="orbital-entrance-track"/>
          <circle ref={ring} cx="76" cy="76" r="60" pathLength="100" className="orbital-entrance-progress"/>
          <path d="M76 4v10m72 62h-10m-62 72v-10M4 76h10" className="orbital-entrance-dials"/>
        </svg>
        <VinceMonogram />
      </span>
      <span className="orbital-entrance-counter" ref={counter} aria-hidden="true">00%</span>
      <span className="orbital-entrance-label" ref={label} aria-hidden="true">INIT / ORIGIN</span>
    </div>
  </div>;
}
