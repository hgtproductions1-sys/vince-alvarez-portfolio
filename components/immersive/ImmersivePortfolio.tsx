'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ReactLenis, useLenis } from 'lenis/react';
import { MotionConfig } from 'motion/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { useExperience } from '../ExperienceProvider';
import { chapters } from '@/lib/chapters';
import { SectionBackdrops } from './SectionBackdrops';
import { dossierPosition, measureReadingStops, productionPosition } from '@/lib/sectionScroll';
import { ACT_STOPS, clampProgress, publishScrollStore, scrollStore, subscribeScrollStore, updateScrollStore, type ImmersiveAct } from '@/lib/scrollStore';
import { orbitalPalette } from '@/lib/orbital-stations';

const DESKTOP = '(min-width: 1024px) and (min-height: 700px) and (hover: hover) and (pointer: fine)';
const NATIVE_SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);
const LENIS_OPTIONS = {
  autoRaf: false,
  smoothWheel: true,
  lerp: 0.095,
  wheelMultiplier: 0.95,
  syncTouch: false,
  prevent: (node: HTMLElement) =>
    document.documentElement.dataset.galleryOpen === 'true' ||
    Boolean(node.closest('dialog, input, select, textarea, [contenteditable], [data-lenis-prevent], [data-lenis-prevent-wheel]')),
};
const orbitalColors = {
  '--surface-void': orbitalPalette.voidObsidian,
  '--accent-ion': orbitalPalette.orbitalCyan,
  '--text-primary': orbitalPalette.alabasterText,
  '--text-muted': orbitalPalette.mutedTelemetry,
  '--chassis-shadow': orbitalPalette.hullCharcoal,
} as CSSProperties;
gsap.registerPlugin(useGSAP);

function SceneInput({ root }: { root: React.RefObject<HTMLDivElement | null> }) {
  const lenis = useLenis();
  const scrollClock = useRef(0);
  const initialAnchorApplied = useRef(false);
  const { paused, reduced, openingComplete } = useExperience();
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    gsap.registerPlugin(ScrollTrigger);
    let frame = 0, refreshFrame = 0, hashFrame = 0, idleFrames = 0, tickerAttached = false, disposed = false, initializedAct = false;
    let lastTick = performance.now();
    let velocityIdle: ReturnType<typeof setTimeout> | undefined;
    let ranges: { act: ImmersiveAct; start: number; end: number }[] = [];
    let lastY = scrollY, lastAt = performance.now(), previousHeight = 0, maxScroll = 1;
    let lastAct: ImmersiveAct = 1;
    let pointerInput: { x: number; y: number } | null = null;
    let stops: ReturnType<typeof measureReadingStops> = [];
    const desktop = matchMedia(DESKTOP);
    const canMove = !paused && !reduced && openingComplete;
    const modalOpen = () => document.documentElement.dataset.galleryOpen === 'true';
    updateScrollStore({ reduced, openingComplete, visible: !document.hidden });
    const measure = () => {
      maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      const nodes = Array.from(element.querySelectorAll<HTMLElement>('[data-immersive-act]'));
      const starts = nodes.map((node, index) => index ? node.getBoundingClientRect().top + scrollY : 0);
      ranges = nodes.map((node, index) => ({ act: Number(node.dataset.immersiveAct) as ImmersiveAct, start: starts[index], end: starts[index + 1] ?? Math.max(starts[index] + 1, maxScroll) }));
      previousHeight = element.scrollHeight;
      stops = measureReadingStops(element, maxScroll);
    };
    const write = () => {
      frame = 0;
      const y = window.scrollY, now = performance.now();
      const readingY = y + innerHeight * .32;
      const active = ranges.findLast(range => readingY >= range.start) || ranges[0];
      if (!active) return;
      const local = clampProgress((y - active.start) / Math.max(1, active.end - active.start));
      const moved = y !== lastY;
      const velocity = canMove && moved ? Math.max(-6000, Math.min(6000, (y - lastY) / Math.max(.008, (now - lastAt) / 1000))) : scrollStore.scrollVelocity;
      if (pointerInput) {
        scrollStore.pointer = pointerInput;
        pointerInput = null;
      }
      Object.assign(scrollStore, {
        scrollProgress: clampProgress(y / maxScroll),
        activeAct: active.act, actProgress: local,
        sceneProgress: ACT_STOPS[active.act - 1] + (ACT_STOPS[active.act] - ACT_STOPS[active.act - 1]) * local,
        scrollVelocity: canMove ? velocity : 0,
      });
      if (moved) {
        lastY = y; lastAt = now;
        clearTimeout(velocityIdle);
        velocityIdle = setTimeout(() => updateScrollStore({ scrollVelocity: 0 }), 120);
      }
      if (lastAct !== active.act || element.dataset.activeAct !== String(active.act)) {
        const previousAct = lastAct;
        lastAct = active.act;
        element.dataset.activeAct = String(active.act);
        if (initializedAct && canMove && previousAct !== active.act) {
          window.dispatchEvent(new CustomEvent('vince:audio-cue', { detail: 'airlock' }));
        }
      }
      initializedAct = true;
      publishScrollStore();
    };
    const queue = () => {
      if (Math.abs(window.scrollY - lastY) > innerHeight * .22) {
        cancelAnimationFrame(frame);
        write();
        return;
      }
      if (!frame) frame = requestAnimationFrame(write);
    };
    const refresh = () => {
      if (disposed || refreshFrame) return;
      refreshFrame = requestAnimationFrame(() => { refreshFrame = 0; ScrollTrigger.refresh(); });
    };
    const onLenis = () => {
      ScrollTrigger.update();
      queue();
    };
    const attachTicker = () => {
      if (canMove && lenis && !tickerAttached && !document.hidden) {
        lastTick = performance.now();
        tickerAttached = true;
        gsap.ticker.add(tick);
      }
    };
    const detachTicker = () => {
      if (tickerAttached) {
        gsap.ticker.remove(tick);
        tickerAttached = false;
      }
    };
    const tick = () => {
      if (!canMove || !lenis || document.hidden || modalOpen()) {
        idleFrames = 0;
        detachTicker();
        return;
      }
      const now = performance.now();
      scrollClock.current += Math.min(64, Math.max(0, now - lastTick));
      lastTick = now;
      lenis.raf(scrollClock.current);
      if (lenis.isScrolling) {
        idleFrames = 0;
      } else if (++idleFrames > 4) {
        idleFrames = 0;
        detachTicker();
      }
    };
    const wake = () => {
      if (modalOpen()) return;
      idleFrames = 0;
      attachTicker();
    };
    const cancelInertia = () => {
      if (lenis?.isScrolling) {
        lenis.stop();
        lenis.start();
      }
      idleFrames = 0;
      detachTicker();
    };
    const goTo = (top: number, duration = 0, onComplete?: () => void) => {
      cancelInertia();
      if (canMove && lenis) {
        lenis.resize();
        if (duration && Math.abs(top - scrollY) > 2) {
          wake();
          lenis.scrollTo(top, { duration, force: true, onComplete });
          return;
        }
        lenis.scrollTo(top, { immediate: true, force: true });
        ScrollTrigger.update();
        onComplete?.();
        queue();
        return;
      }
      window.scrollTo({ top, behavior: 'instant' });
      ScrollTrigger.update();
      onComplete?.();
      queue();
    };
    const keyboard = (event: KeyboardEvent) => {
      if (!event.defaultPrevented && NATIVE_SCROLL_KEYS.has(event.key) && !event.altKey && !event.ctrlKey && !event.metaKey &&
        !(event.target instanceof Element && event.target.closest('button, input, textarea, select, [contenteditable]'))) cancelInertia();
    };
    const pointer = (event: PointerEvent) => {
      if (!canMove || modalOpen() || event.pointerType !== 'mouse' || document.documentElement.dataset.immersiveScene !== 'ready') return;
      pointerInput = { x: event.clientX / innerWidth * 2 - 1, y: 1 - event.clientY / innerHeight * 2 };
      queue();
    };
    const visibility = () => {
      updateScrollStore({ visible: !document.hidden, scrollVelocity: 0 });
      if (document.hidden) { cancelInertia(); detachTicker(); }
      else { if (canMove) lenis?.start(); if (lenis?.isScrolling) wake(); measure(); queue(); }
    };
    const settleJump = (event: Event) => {
      const { top, smooth } = (event as CustomEvent<{ top: number; smooth?: boolean }>).detail || {};
      if (typeof top !== 'number' || !Number.isFinite(top)) return;
      event.preventDefault();
      goTo(top, smooth ? .65 : 0);
    };
    const anchorTarget = (hash: string) => {
      try {
        const target = document.getElementById(decodeURIComponent(hash.slice(1)));
        return target && !target.closest('[hidden]') ? target : null;
      } catch { return null; }
    };
    const anchorTop = (target: HTMLElement) => {
      const aliases: Record<string, string> = {
        architecture: 'capability-0',
        'work-showcase': 'work',
        services: 'arsenal',
        convergence: 'contact',
        connect: 'contact',
      };
      if (desktop.matches) {
        const stop = stops.find(({ id }) => id === target.id || id === aliases[target.id]);
        if (stop) return stop.start;
      }
      if (target.id === 'main') return 0;
      const inset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
      return target.getBoundingClientRect().top + scrollY - inset - margin;
    };
    const anchorWake = (event: MouseEvent) => {
      const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href*="#"]');
      if (!link || !canMove || modalOpen() || !desktop.matches || !lenis || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target === '_blank') return;
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin || url.pathname !== location.pathname || url.search !== location.search || !url.hash) return;
      const target = anchorTarget(url.hash);
      if (!target) return;
      event.preventDefault();
      measure();
      if (location.hash !== url.hash) history.pushState({ ...history.state }, '', url.hash);
      goTo(anchorTop(target), .65, () => {
        if (event.detail === 0) { if (!target.hasAttribute('tabindex')) target.tabIndex = -1; target.focus({ preventScroll: true }); }
      });
    };
    const hashChanged = () => {
      cancelInertia();
      if (!canMove || !desktop.matches || hashFrame) return;
      hashFrame = requestAnimationFrame(() => {
        hashFrame = 0;
        const target = anchorTarget(location.hash);
        if (!target) return;
        measure();
        goTo(anchorTop(target));
      });
    };
    const onRefresh = () => { measure(); queue(); };
    const layoutAsset = (event: Event) => {
      if (event.target instanceof HTMLImageElement && event.target.hasAttribute('width') && event.target.hasAttribute('height')) return;
      if (event.target instanceof Element && !event.target.closest('.section-backdrops, .section-illustration')) refresh();
    };
    const layoutToggle = (event: Event) => {
      if (event.target instanceof HTMLDetailsElement && !event.target.closest('dialog')) refresh();
    };
    const resize = new ResizeObserver(() => { if (Math.abs(element.scrollHeight - previousHeight) > 1) refresh(); });
    measure(); write(); resize.observe(element);
    if (canMove) lenis?.start();
    else lenis?.stop();
    if (lenis?.isScrolling) wake();
    if (openingComplete && !initialAnchorApplied.current) {
      initialAnchorApplied.current = true;
      hashChanged();
    }
    lenis?.on('scroll', onLenis);
    gsap.ticker.lagSmoothing(0);
    ScrollTrigger.addEventListener('refresh', onRefresh);
    window.addEventListener('wheel', wake, { passive: true });
    window.addEventListener('touchmove', wake, { passive: true });
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', refresh);
    window.addEventListener('keydown', keyboard); window.addEventListener('pointerdown', cancelInertia, { passive: true });
    window.addEventListener('pointermove', pointer, { passive: true });
    window.addEventListener('vince:scene-scroll', settleJump);
    window.addEventListener('vince:orbital-atlas-ready', refresh);
    window.addEventListener('hashchange', hashChanged); window.addEventListener('popstate', hashChanged);
    document.addEventListener('click', anchorWake); document.addEventListener('visibilitychange', visibility);
    element.addEventListener('load', layoutAsset, true); element.addEventListener('error', layoutAsset, true); element.addEventListener('toggle', layoutToggle, true);
    if (document.fonts.status === 'loading') document.fonts.ready.then(refresh);
    return () => {
      disposed = true;
      clearTimeout(velocityIdle);
      cancelAnimationFrame(frame); cancelAnimationFrame(refreshFrame); cancelAnimationFrame(hashFrame); resize.disconnect();
      cancelInertia();
      detachTicker();
      lenis?.off('scroll', onLenis); ScrollTrigger.removeEventListener('refresh', onRefresh);
      window.removeEventListener('wheel', wake); window.removeEventListener('touchmove', wake);
      window.removeEventListener('scroll', queue); window.removeEventListener('resize', refresh); window.removeEventListener('pointermove', pointer);
      window.removeEventListener('keydown', keyboard); window.removeEventListener('pointerdown', cancelInertia);
      window.removeEventListener('vince:orbital-atlas-ready', refresh);
      window.removeEventListener('vince:scene-scroll', settleJump);
      window.removeEventListener('hashchange', hashChanged); window.removeEventListener('popstate', hashChanged);
      document.removeEventListener('click', anchorWake); document.removeEventListener('visibilitychange', visibility);
      element.removeEventListener('load', layoutAsset, true); element.removeEventListener('error', layoutAsset, true); element.removeEventListener('toggle', layoutToggle, true);
      updateScrollStore({ visible: false, scrollVelocity: 0 });
    };
  }, [root, lenis, paused, reduced, openingComplete]);
  return null;
}

function StoryReadout() {
  const bar = useRef<HTMLSpanElement>(null);
  const progress = useRef<HTMLSpanElement>(null);
  const velocity = useRef<HTMLSpanElement>(null);
  const nav = useRef<HTMLElement>(null);
  const telemetry = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const links = Array.from(nav.current?.querySelectorAll('a') ?? []);
    let previousAct = 0, previousProgress = -1, previousVelocity = -1;
    let lastReadout = 0;
    let wasVisible = false;
    const unsubscribe = subscribeScrollStore(() => {
      const { scrollProgress, scrollVelocity, activeAct } = scrollStore;
      if (bar.current && previousProgress !== scrollProgress) {
        bar.current.style.transform = 'scaleX(' + scrollProgress + ')';
        previousProgress = scrollProgress;
      }
      const speed = Math.round(Math.abs(scrollVelocity));
      const now = performance.now();
      if (velocity.current && previousVelocity !== speed && (!speed || now - lastReadout >= 90)) {
        velocity.current.textContent = String(speed).padStart(4, '0');
        previousVelocity = speed;
        lastReadout = now;
      }
      const visible = scrollY >= 120;
      if (wasVisible !== visible && telemetry.current) telemetry.current.dataset.visible = String(visible);
      wasVisible = visible;
      if (previousAct === activeAct) return;
      previousAct = activeAct;
      if (progress.current) progress.current.textContent = chapters[activeAct].number + ' / 05';
      links.forEach((link, index) => {
        if (index + 1 === activeAct) link.setAttribute('aria-current', 'step'); else link.removeAttribute('aria-current');
      });
    });
    return unsubscribe;
  }, []);
  return <>
    <div className="immersive-progress" aria-hidden="true"><span ref={bar} /></div>
    <nav className="immersive-act-nav" data-chapter-rail aria-label="Portfolio chapters" ref={nav}>
      {Object.values(chapters).map(({ href, number, label }) => <a href={href} key={href}><span>{number}</span><b>{label}</b></a>)}
      <div ref={telemetry} className="immersive-telemetry" data-telemetry-hud aria-hidden="true">
        <span><b ref={progress}>01 / 05</b></span>
        <span className="telemetry-velocity"><b ref={velocity}>0000</b> px/s</span>
      </div>
    </nav>
  </>;
}

export function ImmersivePortfolio({ children }: { children: ReactNode }) {
  const [workRevision, setWorkRevision] = useState(0);
  useEffect(() => {
    const changed = () => setWorkRevision(value => value + 1);
    window.addEventListener('vince:work-filter', changed);
    return () => window.removeEventListener('vince:work-filter', changed);
  }, []);
  const root = useRef<HTMLDivElement>(null);
  const { paused, reduced, openingComplete, galleryOpen } = useExperience();
  const motionEnabled = !paused && !reduced && openingComplete;
  const canMove = motionEnabled && !galleryOpen;
  useEffect(() => {
    updateScrollStore({ paused: paused || galleryOpen });
  }, [paused, galleryOpen]);
  useEffect(() => {
    document.documentElement.dataset.immersive = 'true';
    return () => { delete document.documentElement.dataset.immersive; delete document.documentElement.dataset.immersivePortrait; };
  }, []);
  useEffect(() => {
    if (!canMove) return;
    document.documentElement.dataset.sectionScroll = 'true';
    return () => { delete document.documentElement.dataset.sectionScroll; };
  }, [canMove]);
  useEffect(() => {
    if (!galleryOpen) return;
    document.documentElement.dataset.galleryOpen = 'true';
    return () => { delete document.documentElement.dataset.galleryOpen; };
  }, [galleryOpen]);

  useGSAP(() => {
    const element = root.current;
    if (!element) return;
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    let workTrigger: ScrollTrigger | null = null;
    const captureReading = () => {
      const candidates = Array.from(element.querySelectorAll<HTMLElement>('h1, h2, [data-corridor-card], [data-dossier-slide], .field')).filter(node => { const rect = node.getBoundingClientRect(); return rect.bottom > 0 && rect.top < innerHeight && Number(getComputedStyle(node).opacity) > .25; });
      const node = candidates.sort((a, b) => Math.abs(a.getBoundingClientRect().top - innerHeight * .2) - Math.abs(b.getBoundingClientRect().top - innerHeight * .2))[0];
      return node ? { node, top: node.getBoundingClientRect().top } : null;
    };
    const restoreReading = (anchor: ReturnType<typeof captureReading>) => {
      if (!anchor?.node.isConnected) return;
      const change = anchor.node.getBoundingClientRect().top - anchor.top;
      if (Math.abs(change) > 2) window.scrollBy({ top: change, behavior: 'instant' });
    };
    const hasAnimatedLayout = () => motionEnabled && matchMedia(DESKTOP).matches;
    const initialReading = hasAnimatedLayout() ? captureReading() : null;
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      if (!motionEnabled) return;
      element.querySelectorAll<HTMLElement>('[data-kinetic-band]').forEach(band => {
        const ltr = band.querySelector<HTMLElement>('[data-band-ltr]');
        const rtl = band.querySelector<HTMLElement>('[data-band-rtl]');
        const hairlines = band.querySelectorAll<HTMLElement>('[data-band-hairline]');
        const badge = band.querySelector<HTMLElement>('[data-band-badge]');
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: band,
            start: 'top 95%',
            end: 'bottom 8%',
            scrub: .5,
            invalidateOnRefresh: true,
          },
        });
        if (ltr) tl.fromTo(ltr, { xPercent: -12 }, { xPercent: 4, ease: 'none' }, 0);
        if (rtl) tl.fromTo(rtl, { xPercent: 4 }, { xPercent: -12, ease: 'none' }, 0);
        if (hairlines.length) tl.fromTo(hairlines, { scaleX: .15, opacity: .35 }, { scaleX: 1, opacity: 1, duration: .45, ease: 'power2.out' }, 0);
        if (badge) tl.fromTo(badge, { scale: .88, opacity: .55 }, { scale: 1, opacity: 1, duration: .45, ease: 'power2.out' }, 0);
      });

      element.querySelectorAll<HTMLElement>('[data-scroll-lead]').forEach(lead => {
        const words = lead.querySelectorAll<HTMLElement>('.scroll-lead-word');
        if (!words.length) return;
        gsap.fromTo(
          words,
          { opacity: .28, x: 8 },
          {
            opacity: 1,
            x: 0,
            stagger: .018,
            duration: .5,
            ease: 'power2.out',
            clearProps: 'transform',
            scrollTrigger: { trigger: lead, start: 'top 88%', end: 'top 52%', scrub: .45 },
          },
        );
      });
    });

    mm.add(DESKTOP, () => {
      if (!motionEnabled) return;
      let workFocusCleanup: (() => void) | undefined;
      let dossierFocusCleanup: (() => void) | undefined;
      let resetCorridor: (() => void) | undefined;
      let resetDossier: (() => void) | undefined;
      let workSkewTimer = 0;

      const hero = element.querySelector<HTMLElement>('.hero');
      if (hero && hero.offsetHeight <= innerHeight + 150) {
        const lines = hero.querySelectorAll('.hero-orbital-letters [data-wordmark-line], .hero-name:not(.hero-orbital-title) > span:not(.sr-only)');
        const timeline = gsap.timeline({ scrollTrigger: { trigger: hero, start: 'top top', end: '+=30%', pin: hero, scrub: true, invalidateOnRefresh: true } });
        lines.forEach((line, index) => timeline.to(line, { x: () => innerWidth * (index ? .058 : -.058), opacity: .34, duration: 1, ease: 'none' }, 0));
        const heroLeft = hero.querySelectorAll('.hero-copy');
        const heroRight = hero.querySelectorAll('.hero-reel-flank');
        if (heroLeft.length) timeline.to(heroLeft, { x: -54, y: -10, scale: .96, opacity: .34, duration: 1, ease: 'none' }, 0);
        if (heroRight.length) timeline.to(heroRight, { x: 54, y: -10, scale: .96, opacity: .34, duration: 1, ease: 'none' }, 0);
      }

      const corridor = element.querySelector<HTMLElement>('[data-immersive-act="2"]');
      const pin = corridor?.querySelector<HTMLElement>('[data-corridor-pin]');
      if (corridor && pin) {
        corridor.dataset.corridorEnhanced = 'true';
        const cards = Array.from(corridor.querySelectorAll<HTMLElement>('[data-capability-slide]'));
        const steps = Array.from(corridor.querySelectorAll<HTMLAnchorElement>('[data-corridor-jump]'));
        const hud = corridor.querySelector<HTMLElement>('.capability-hud');
        const stage = corridor.querySelector<HTMLElement>('[data-corridor-stage]');
        const progressBar = corridor.querySelector<HTMLElement>('[data-arch-progress-bar]');
        const circuitFill = corridor.querySelector<SVGPathElement>('[data-arch-circuit-fill]');
        if (hud) {
          gsap.fromTo(
            hud,
            { x: -72, opacity: .3 },
            {
              x: 0,
              opacity: 1,
              ease: 'power2.out',
              immediateRender: false,
              scrollTrigger: { trigger: corridor, start: 'top 88%', end: 'top 22%', scrub: .55, invalidateOnRefresh: true },
            },
          );
        }
        if (stage) {
          gsap.fromTo(
            stage,
            { x: 78, scale: .95, opacity: .35 },
            {
              x: 0,
              scale: 1,
              opacity: 1,
              ease: 'power2.out',
              immediateRender: false,
              scrollTrigger: { trigger: corridor, start: 'top 88%', end: 'top 22%', scrub: .55, invalidateOnRefresh: true },
            },
          );
        }
        if (cards.length === 3 && hud && progressBar) {
          gsap.set(cards, { x: () => Math.min(380, pin.clientWidth * .32), z: -180, rotateY: -18, scale: .86, autoAlpha: 0, transformPerspective: 1350, force3D: true });
          gsap.set(cards[0], { x: 0, z: 0, rotateY: 0, scale: 1, autoAlpha: 1 });
          gsap.set(progressBar, { scaleX: 0 });
          if (circuitFill) gsap.set(circuitFill, { strokeDasharray: 1, strokeDashoffset: 1 });
          let activeStage = -1;
          let corridorFrame = 0;
          let corridorTrigger: ScrollTrigger | null = null;
          const syncChapter = () => {
            const progress = timeline.progress();
            scrollStore.architectureProgress = progress;
            const next = progress < .37 ? 0 : progress < .70 ? 1 : 2;
            if (next !== activeStage || cards[next].inert || cards[next].dataset.architectureActive !== 'true') {
              if (activeStage !== -1 && next !== activeStage && corridorTrigger?.isActive) {
                window.dispatchEvent(new CustomEvent('vince:audio-cue', { detail: 'lock' }));
              }
              if (cards[activeStage]?.contains(document.activeElement)) steps[next]?.focus({ preventScroll: true });
              cards.forEach((card, index) => {
                card.inert = index !== next;
                card.dataset.architectureActive = String(index === next);
                if (index === next) steps[index]?.setAttribute('aria-current', 'step');
                else steps[index]?.removeAttribute('aria-current');
              });
              activeStage = next;
            }
          };
          const scheduleChapterSync = () => {
            cancelAnimationFrame(corridorFrame);
            corridorFrame = requestAnimationFrame(syncChapter);
          };
          const timeline = gsap.timeline({ defaults: { ease: 'power2.inOut' }, onUpdate: syncChapter });
          const center = { x: 0, z: 0, rotateY: 0, scale: 1, autoAlpha: 1 };
          const left = { x: () => -Math.min(360, pin.clientWidth * .28), z: -180, rotateY: 18, scale: .86, autoAlpha: 0, duration: .16 };
          timeline.to(progressBar, { scaleX: 1, duration: 1, ease: 'none' }, 0);
          if (circuitFill) timeline.to(circuitFill, { strokeDashoffset: 0, duration: 1, ease: 'none' }, 0);
          timeline
            .to(cards[0], left, .30)
            .to(cards[1], { ...center, duration: .14 }, .30)
            .to(cards[1], left, .64)
            .to(cards[2], { ...center, duration: .14 }, .64);
          corridorTrigger = ScrollTrigger.create({
            id: 'capability-story', animation: timeline, trigger: pin, start: 'top 72px',
            end: '+=145%', pin, scrub: .75, anticipatePin: 1, invalidateOnRefresh: true,
            onRefresh: scheduleChapterSync,
            onScrubComplete: scheduleChapterSync,
          });
          resetCorridor = () => {
            cancelAnimationFrame(corridorFrame);
            updateScrollStore({ architectureProgress: null });
            cards.forEach((card, index) => {
              card.inert = false;
              card.dataset.architectureActive = String(index === 0);
              steps[index]?.removeAttribute('aria-current');
            });
          };
        } else corridor.dataset.corridorEnhanced = 'false';
      }

      const work = element.querySelector<HTMLElement>('.immersive-work'), workPin = work?.querySelector<HTMLElement>('[data-work-pin]'), viewport = work?.querySelector<HTMLElement>('.immersive-work-viewport'), track = work?.querySelector<HTMLElement>('.immersive-work-track');
      if (work) {
        const workIntro = work.querySelector<HTMLElement>('.upgrade-work-intro');
        const workControls = work.querySelectorAll<HTMLElement>('.work-telemetry-strip, .catalog-filter-row');
        if (workIntro) {
          gsap.fromTo(
            workIntro,
            { x: -64, opacity: .32 },
            {
              x: 0,
              opacity: 1,
              ease: 'power2.out',
              immediateRender: false,
              scrollTrigger: { trigger: work, start: 'top 88%', end: 'top 24%', scrub: .55, invalidateOnRefresh: true },
            },
          );
        }
        if (workControls.length) {
          gsap.fromTo(
            workControls,
            { x: 64, opacity: .32 },
            {
              x: 0,
              opacity: 1,
              stagger: .06,
              ease: 'power2.out',
              immediateRender: false,
              scrollTrigger: { trigger: work, start: 'top 88%', end: 'top 24%', scrub: .55, invalidateOnRefresh: true },
            },
          );
        }
      }
      if (work && workPin && viewport && track && work.dataset.workFilter !== 'concepts' && !workPin.closest('[hidden]')) {
        work.dataset.workEnhanced = 'true';
        if (track.scrollWidth > viewport.clientWidth + 8) {
          const panels = Array.from(track.querySelectorAll<HTMLElement>('[data-work-panel]'));
          const innerOptics = Array.from(track.querySelectorAll<HTMLElement>('[data-work-panel] .editorial-media-optics, [data-work-panel] .concept-reel-media'));
          let activeWorkPanel = 0;
          const resetSkew = () => work.style.setProperty('--work-vel-skew', '0deg');
          const endDistance = () => '+=' + Math.max(innerHeight * 1.15, track.scrollWidth - viewport.clientWidth);
          const tween = gsap.to(track, {
            x: () => -Math.max(0, track.scrollWidth - viewport.clientWidth),
            ease: 'none',
            scrollTrigger: {
              id: 'production-story', trigger: workPin, start: 'top 72px',
              end: endDistance,
              pin: workPin, scrub: .65, anticipatePin: 1, invalidateOnRefresh: true,
              onUpdate: trigger => {
                updateScrollStore({ workProgress: trigger.progress });
                const nextPanel = Math.min(Math.max(0, panels.length - 1), Math.round(trigger.progress * Math.max(1, panels.length - 1)));
                if (nextPanel !== activeWorkPanel) {
                  activeWorkPanel = nextPanel;
                  if (trigger.isActive) window.dispatchEvent(new CustomEvent('vince:audio-cue', { detail: 'glide' }));
                }
                const skew = Math.max(-2.2, Math.min(2.2, trigger.getVelocity() / -1400));
                work.style.setProperty('--work-vel-skew', Math.abs(skew) < .08 || !trigger.isActive ? '0deg' : `${skew.toFixed(2)}deg`);
                window.clearTimeout(workSkewTimer);
                workSkewTimer = window.setTimeout(resetSkew, 130);
              },
              onScrubComplete: resetSkew,
              onLeave: resetSkew,
              onLeaveBack: resetSkew,
            },
          });
          if (innerOptics.length) {
            gsap.fromTo(
              innerOptics,
              { scale: 1.09, xPercent: -4.5 },
              {
                scale: 1.09,
                xPercent: 4.5,
                ease: 'none',
                scrollTrigger: { trigger: workPin, start: 'top 72px', end: endDistance, scrub: .65, invalidateOnRefresh: true },
              },
            );
          }
          workTrigger = tween.scrollTrigger || null;
          const focus = (event: FocusEvent) => {
            const target = event.target instanceof Element ? event.target : null;
            if (!target || !target.matches(':focus-visible')) return;
            const panel = target.closest<HTMLElement>('[data-work-panel]');
            if (!panel || !workTrigger) return;
            const panelRect = panel.getBoundingClientRect();
            const viewRect = viewport.getBoundingClientRect();
            if (panelRect.left >= viewRect.left - 4 && panelRect.right <= viewRect.right + 4) return;
            const total = track.scrollWidth - viewport.clientWidth;
            if (total <= 1) return;
            const top = productionPosition(workTrigger, clampProgress(panel.offsetLeft / total));
            window.dispatchEvent(new CustomEvent('vince:scene-scroll', { detail: { top, smooth: true } }));
            viewport.scrollLeft = 0;
          };
          work.addEventListener('focusin', focus); workFocusCleanup = () => work.removeEventListener('focusin', focus);
        } else work.dataset.workEnhanced = 'false';
      }

      const arsenal = element.querySelector<HTMLElement>('[data-immersive-act="4"]');
      const dossierPin = arsenal?.querySelector<HTMLElement>('[data-dossier-pin]');
      if (arsenal && dossierPin) {
        const dossierRail = arsenal.querySelector<HTMLElement>('.dossier-rail');
        const dossierStage = arsenal.querySelector<HTMLElement>('[data-dossier-stage]');
        const slides = Array.from(arsenal.querySelectorAll<HTMLElement>('[data-dossier-slide]'));
        const jumps = Array.from(arsenal.querySelectorAll<HTMLAnchorElement>('[data-dossier-jump]'));
        const spineFill = arsenal.querySelector<HTMLElement>('[data-dossier-spine-fill]');
        const ringA = arsenal.querySelector<HTMLElement>('[data-dossier-ring-a]');
        const ringB = arsenal.querySelector<HTMLElement>('[data-dossier-ring-b]');
        if (dossierRail) {
          gsap.fromTo(
            dossierRail,
            { x: -68, opacity: .32 },
            {
              x: 0,
              opacity: 1,
              ease: 'power2.out',
              immediateRender: false,
              scrollTrigger: { trigger: arsenal, start: 'top 88%', end: 'top 22%', scrub: .55, invalidateOnRefresh: true },
            },
          );
        }
        if (dossierStage) {
          gsap.fromTo(
            dossierStage,
            { x: 74, scale: .96, opacity: .35 },
            {
              x: 0,
              scale: 1,
              opacity: 1,
              ease: 'power2.out',
              immediateRender: false,
              scrollTrigger: { trigger: arsenal, start: 'top 88%', end: 'top 22%', scrub: .55, invalidateOnRefresh: true },
            },
          );
        }
        if (slides.length === 3 && spineFill) {
          arsenal.dataset.dossierEnhanced = 'true';
          gsap.set(slides[0], { x: 0, y: 0, z: 0, rotateX: 0, rotateY: 0, scale: 1, autoAlpha: 1, transformPerspective: 1350, force3D: true });
          gsap.set(slides[1], { x: 150, y: 0, z: -130, rotateX: 0, rotateY: -11, scale: .92, autoAlpha: 0, transformPerspective: 1350, force3D: true });
          gsap.set(slides[2], { x: -150, y: 0, z: -130, rotateX: 0, rotateY: 11, scale: .92, autoAlpha: 0, transformPerspective: 1350, force3D: true });
          gsap.set(spineFill, { scaleY: 0, transformOrigin: 'top center' });
          let activeBeat = -1;
          let dossierFrame = 0;
          let dossierTrigger: ScrollTrigger | null = null;
          const dossierStops = [.06, .48, .86] as const;
          const syncDossier = () => {
            const progress = timeline.progress();
            scrollStore.dossierProgress = progress;
            const nextBeat = progress < .34 ? 0 : progress < .70 ? 1 : 2;
            if (nextBeat !== activeBeat || slides[nextBeat].inert || slides[nextBeat].dataset.dossierActive !== 'true') {
              if (activeBeat !== -1 && nextBeat !== activeBeat && dossierTrigger?.isActive) {
                window.dispatchEvent(new CustomEvent('vince:audio-cue', { detail: 'lock' }));
              }
              if (slides[activeBeat]?.contains(document.activeElement)) jumps[nextBeat]?.focus({ preventScroll: true });
              slides.forEach((slide, index) => {
                slide.inert = index !== nextBeat;
                slide.dataset.dossierActive = String(index === nextBeat);
                if (index === nextBeat) jumps[index]?.setAttribute('aria-current', 'step');
                else jumps[index]?.removeAttribute('aria-current');
              });
              activeBeat = nextBeat;
            }
          };
          const scheduleDossierSync = () => {
            cancelAnimationFrame(dossierFrame);
            dossierFrame = requestAnimationFrame(syncDossier);
          };
          const timeline = gsap.timeline({ defaults: { ease: 'power2.inOut' }, onUpdate: syncDossier });
          timeline
            .to(spineFill, { scaleY: 1, duration: 1, ease: 'none' }, 0)
            .to(slides[0], { x: -140, y: 0, z: -130, rotateY: 11, scale: .92, autoAlpha: 0, duration: .08 }, .26)
            .to(slides[1], { x: 0, y: 0, z: 0, rotateY: 0, scale: 1, autoAlpha: 1, duration: .10 }, .34);
          if (ringA) timeline.to(ringA, { rotate: 120, duration: .42, ease: 'none' }, .34);
          if (ringB) timeline.to(ringB, { rotate: -150, duration: .42, ease: 'none' }, .34);
          timeline
            .to(slides[1], { x: 140, y: 0, z: -130, rotateY: -11, scale: .92, autoAlpha: 0, duration: .08 }, .62)
            .to(slides[2], { x: 0, y: 0, z: 0, rotateY: 0, scale: 1, autoAlpha: 1, duration: .10 }, .70);
          dossierTrigger = ScrollTrigger.create({
            id: 'mission-dossier-story', animation: timeline, trigger: dossierPin, start: 'top 72px',
            end: '+=165%', pin: dossierPin, scrub: .75, anticipatePin: 1, invalidateOnRefresh: true,
            onRefresh: scheduleDossierSync,
            onScrubComplete: scheduleDossierSync,
          });
          const onFocusSlide = (event: FocusEvent) => {
            const slide = (event.target as Element).closest<HTMLElement>('[data-dossier-slide]');
            const idx = slide ? slides.indexOf(slide) : -1;
            if (idx < 0 || !dossierTrigger || idx === activeBeat) return;
            const top = dossierPosition(dossierTrigger, dossierStops[idx]);
            window.dispatchEvent(new CustomEvent('vince:scene-scroll', { detail: { top, smooth: true } }));
          };
          arsenal.addEventListener('focusin', onFocusSlide);
          dossierFocusCleanup = () => arsenal.removeEventListener('focusin', onFocusSlide);
          resetDossier = () => {
            cancelAnimationFrame(dossierFrame);
            updateScrollStore({ dossierProgress: null });
            arsenal.dataset.dossierEnhanced = 'false';
            slides.forEach((slide, index) => {
              slide.inert = false;
              slide.dataset.dossierActive = String(index === 0);
              jumps[index]?.removeAttribute('aria-current');
            });
          };
        } else arsenal.dataset.dossierEnhanced = 'false';
      }

      const convergence = element.querySelector<HTMLElement>('#convergence');
      if (convergence) {
        const horizon = convergence.querySelector<SVGPathElement>('[data-convergence-horizon]');
        const convCopy = convergence.querySelector<HTMLElement>('.convergence-copy');
        const convConsole = convergence.querySelector<HTMLElement>('.convergence-console');
        if (horizon) gsap.set(horizon, { strokeDasharray: 1, strokeDashoffset: 1 });
        const convTl = gsap.timeline({
          scrollTrigger: {
            id: 'convergence-story', trigger: convergence, start: 'top 90%', end: 'top 28%', scrub: .55, invalidateOnRefresh: true,
          },
        });
        if (horizon) convTl.to(horizon, { strokeDashoffset: 0, duration: .9, ease: 'power2.out' }, 0);
        if (convCopy) {
          convTl.fromTo(convCopy, { x: -84, y: 24, scale: .95, autoAlpha: .3 }, { x: 0, y: 0, scale: 1, autoAlpha: 1, duration: .88, ease: 'power2.out' }, .04);
        }
        if (convConsole) {
          convTl.fromTo(convConsole, { x: 84, y: 24, scale: .95, autoAlpha: .3 }, { x: 0, y: 0, scale: 1, autoAlpha: 1, duration: .88, ease: 'power2.out' }, .10);
        }
      }

      const conceptStage = element.querySelector<HTMLElement>('#homepage-concepts');
      if (conceptStage) {
        const conceptHeading = conceptStage.querySelector<HTMLElement>('.concept-stage-heading');
        const conceptDeck = conceptStage.querySelector<HTMLElement>('.concept-carousel');
        if (conceptHeading) {
          gsap.fromTo(
            conceptHeading,
            { x: -64, opacity: .32 },
            {
              x: 0,
              opacity: 1,
              ease: 'power2.out',
              immediateRender: false,
              scrollTrigger: { trigger: conceptStage, start: 'top 88%', end: 'top 32%', scrub: .5, invalidateOnRefresh: true },
            },
          );
        }
        if (conceptDeck) {
          gsap.fromTo(
            conceptDeck,
            { x: 64, scale: .96, opacity: .38 },
            {
              x: 0,
              scale: 1,
              opacity: 1,
              ease: 'power2.out',
              immediateRender: false,
              scrollTrigger: { trigger: conceptStage, start: 'top 84%', end: 'top 26%', scrub: .5, invalidateOnRefresh: true },
            },
          );
        }
      }

      return () => {
        window.clearTimeout(workSkewTimer);
        if (work) work.style.setProperty('--work-vel-skew', '0deg');
        workFocusCleanup?.();
        dossierFocusCleanup?.();
        resetCorridor?.();
        resetDossier?.();
        if (corridor) corridor.dataset.corridorEnhanced = 'false';
        if (work) work.dataset.workEnhanced = 'false';
        if (arsenal) arsenal.dataset.dossierEnhanced = 'false';
        if (workTrigger) updateScrollStore({ workProgress: null });
        workTrigger = null;
      };
    });
    mm.add('(max-width: 1023px) and (prefers-reduced-motion: no-preference)', () => {
      if (!motionEnabled) return;
      element.querySelectorAll<HTMLElement>('[data-capability-slide], [data-work-panel], [data-dossier-slide], [data-story-card]:not([data-dossier-slide] *)').forEach((card, index) => {
        gsap.fromTo(card, { x: index % 2 === 0 ? -28 : 28, y: 16, scale: .97, opacity: .45 }, {
          x: 0, y: 0, scale: 1, opacity: 1, ease: 'power2.out',
          scrollTrigger: { trigger: card, start: 'top 92%', end: 'top 64%', scrub: .4 },
        });
      });
    });
    if (motionEnabled) ScrollTrigger.sort();
    const refreshFrame = motionEnabled ? requestAnimationFrame(() => { ScrollTrigger.sort(); ScrollTrigger.refresh(); }) : 0;
    restoreReading(initialReading);
    return () => {
      const reading = hasAnimatedLayout() ? captureReading() : null;
      cancelAnimationFrame(refreshFrame);
      mm.revert();
      restoreReading(reading);
    };
  }, { scope: root, dependencies: [motionEnabled, workRevision], revertOnUpdate: true });

  return <MotionConfig reducedMotion="user"><ReactLenis root options={LENIS_OPTIONS}><div className="immersive-portfolio" data-immersive-root data-section-backdrops data-active-act="1" style={orbitalColors} ref={root}>
    <SceneInput root={root} /><SectionBackdrops root={root} /><div className="immersive-stage-grid" aria-hidden="true" /><StoryReadout /><div className="immersive-dom relative z-10">{children}</div>
  </div></ReactLenis></MotionConfig>;
}
