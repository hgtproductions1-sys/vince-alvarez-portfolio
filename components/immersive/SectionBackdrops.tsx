'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { clampProgress, scrollStore, updateScrollStore } from '@/lib/scrollStore';
import { stationFiles, stationFor } from '@/lib/orbital-stations';

// Bind to the existing groups, including the elements GSAP actually pins.
// Artwork lives below the shared canvas; it never becomes another section.
const backgrounds = [
  { id: 'hero', selector: '[data-immersive-act="1"]', file: 'hero-orbital-atmosphere', art: '' },
  { id: 'architecture', selector: '[data-immersive-act="2"]', file: '09-design-and-engineering', art: '/images/section-art/corridor-blueprint.webp' },
  { id: 'work', selector: '[data-immersive-act="3"]', file: '02-work-that-ships', art: '' },
  { id: 'arsenal', selector: '[data-immersive-act="4"]', file: 'arsenal', art: '/images/section-art/dossier-observatory.webp' },
  { id: 'contact', selector: '[data-immersive-act="5"]', file: 'contact-signal-uplink', art: '/images/section-art/convergence-horizon.webp' },
] as const;
type Background = (typeof backgrounds)[number];

function BackdropImage({ background, near, onHeroReady }: {
  background: Background; near: boolean; onHeroReady: () => void;
}) {
  const image = useRef<HTMLImageElement>(null);
  const hero = background.id === 'hero';
  useEffect(() => {
    // The preloaded hero poster can finish before React attaches its handlers.
    if (hero && image.current?.complete) onHeroReady();
  }, [hero, onHeroReady]);

  if (!near) return null;
  if (!hero) {
    const primary = background.art || (stationFiles + stationFor[background.id] + '.webp');
    const fallback = stationFiles + stationFor[background.id] + '.webp';
    return (
      <img className="section-backdrop-image" src={primary}
        alt="" width={1920} height={1080} fetchPriority="low" decoding="async" data-background-motion="still"
        onError={event => {
          if (!event.currentTarget.src.endsWith(fallback)) event.currentTarget.src = fallback;
          else event.currentTarget.style.visibility = 'hidden';
        }} />
    );
  }
  return <picture className="orbital-hero-poster">
    <source media="(max-width: 767px)" type="image/avif" srcSet="/generated/optimized/hero-orbital-poster-mobile.avif" />
    <source media="(max-width: 767px)" type="image/webp" srcSet="/generated/optimized/hero-orbital-poster-mobile.webp" />
    <source type="image/avif" srcSet="/generated/optimized/hero-orbital-poster.avif" />
    <img ref={image} className="section-backdrop-image" src="/generated/optimized/hero-orbital-poster.webp"
      alt="" width={1920} height={1080} fetchPriority="high" decoding="async"
      data-background-motion="still" data-hero-orbital-poster onLoad={onHeroReady} onError={onHeroReady} />
  </picture>;
}

export function SectionBackdrops({ root }: { root: RefObject<HTMLDivElement | null> }) {
  const layers = useRef(new Map<string, HTMLDivElement>());
  const [near, setNear] = useState<Set<string>>(() => new Set(['hero']));
  const [heroReady, setHeroReady] = useState(false);
  const markHeroReady = useCallback(() => setHeroReady(true), []);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const targets = backgrounds.flatMap(background => {
      const node = element.querySelector<HTMLElement>(background.selector);
      if (!node) return [];
      node.dataset.sectionArtwork = background.id;
      return [{ ...background, node }];
    });
    const nearViewport = new Set<HTMLElement>();
    // The hero backdrop is visible in the server-rendered stylesheet.
    const shownLayers = new Set(['hero']);
    let frame = 0;
    let previousCenter = '';
    let disposed = false;
    const measure = () => {
      frame = 0;
      let centered: (typeof targets)[number] | undefined;
      let progress = 0;
      let nearestDistance = Infinity;
      const viewportHeight = innerHeight;
      const geometry = targets.filter(target => nearViewport.has(target.node)).map(target => ({ target, rect: target.node.getBoundingClientRect() }));
      const shown = new Set<string>();
      for (const { target, rect } of geometry) {
        const layer = layers.current.get(target.id);
        if (!layer || rect.height <= 0 || rect.bottom <= 0 || rect.top >= viewportHeight) continue;
        shown.add(target.id);
        if (!shownLayers.has(target.id)) { layer.style.visibility = 'visible'; shownLayers.add(target.id); }
        const focal = viewportHeight * .32;
        const distance = Math.max(rect.top - focal, focal - rect.bottom, 0);
        if (distance <= nearestDistance) {
          nearestDistance = distance;
          centered = target;
          progress = clampProgress((focal - rect.top) / Math.max(1, rect.height));
        }
        const transform = `translate3d(0px, ${rect.top}px, 0px)`;
        if (layer.style.transform !== transform) layer.style.transform = transform;
        const height = `${rect.height}px`;
        if (layer.style.height !== height) layer.style.height = height;
        if (target.id !== 'hero') {
          // Depth: the artwork travels ~18vh slower than its section across the viewport pass.
          const pass = scrollStore.reduced || scrollStore.paused ? 0 : clampProgress((viewportHeight - rect.top) / Math.max(1, rect.height + viewportHeight));
          layer.style.setProperty('--backdrop-drift', `${(-pass * viewportHeight * .18).toFixed(1)}px`);
        }
      }
      for (const id of shownLayers) {
        if (shown.has(id)) continue;
        const layer = layers.current.get(id);
        if (layer) layer.style.visibility = 'hidden';
        shownLayers.delete(id);
      }
      const key = centered?.id || scrollStore.backdrop;
      if (centered && (scrollStore.backdrop !== key || Math.abs(scrollStore.backdropProgress - progress) > .001)) {
        updateScrollStore({ backdrop: key, backdropProgress: progress });
      }
      if (previousCenter === key) return;
      previousCenter = key;
      element.dataset.sceneBackdrop = key;
    };
    const queue = () => { if (!disposed && !frame) frame = requestAnimationFrame(measure); };
    const observer = new ResizeObserver(queue);
    targets.forEach(target => observer.observe(target.node));
    const visibility = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const node = entry.target as HTMLElement;
        if (entry.isIntersecting) nearViewport.add(node); else nearViewport.delete(node);
      }
      queue();
    }, { rootMargin: '180px 0px' });
    targets.forEach(target => visibility.observe(target.node));
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    window.addEventListener('vince:scene-scroll', queue);
    ScrollTrigger.addEventListener('refresh', queue);
    element.addEventListener('toggle', queue, true);
    document.fonts.ready.then(queue);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame); observer.disconnect(); visibility.disconnect();
      window.removeEventListener('scroll', queue); window.removeEventListener('resize', queue);
      window.removeEventListener('vince:scene-scroll', queue); ScrollTrigger.removeEventListener('refresh', queue);
      element.removeEventListener('toggle', queue, true);
      targets.forEach(target => { delete target.node.dataset.sectionArtwork; });
      delete element.dataset.sceneBackdrop;
      updateScrollStore({ backdrop: 'hero', backdropProgress: 0 });
    };
  }, [root]);

  useEffect(() => {
    if (!heroReady || !root.current) return;
    const observer = new IntersectionObserver(entries => {
      setNear(previous => {
        const next = new Set(previous);
        entries.forEach(entry => {
          if (entry.isIntersecting) { next.add((entry.target as HTMLElement).dataset.sectionArtwork!); observer.unobserve(entry.target); }
        });
        return next;
      });
    }, { rootMargin: '600px 0px' });
    backgrounds.forEach(background => {
      const node = root.current?.querySelector(background.selector);
      if (node) observer.observe(node);
    });
    return () => observer.disconnect();
  }, [heroReady, root]);

  return <div className="section-backdrops" aria-hidden="true">
    {backgrounds.map(background => <div key={background.id}
      ref={node => { if (node) layers.current.set(background.id, node); else layers.current.delete(background.id); }}
      className={`section-backdrop section-backdrop-${background.id}`}
      data-section-background={background.id} data-background-file={stationFor[background.id] + '.webp'}>
      <BackdropImage background={background} near={near.has(background.id)} onHeroReady={markHeroReady} />
    </div>)}
  </div>;
}
