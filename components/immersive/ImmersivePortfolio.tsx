'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ReactLenis, useLenis } from 'lenis/react';
import { MotionConfig, animate, motionValue, useMotionValue, useSpring } from 'motion/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { useExperience } from '../ExperienceProvider';
import { chapters } from '@/lib/chapters';
import { SectionBackdrops } from './SectionBackdrops';
import { measureReadingStops, nestedWheelTarget, productionPosition, readingTarget, WheelGesture } from '@/lib/sectionScroll';
import { ACT_STOPS, clampProgress, publishScrollStore, scrollStore, subscribeScrollStore, updateScrollStore, type ImmersiveAct } from '@/lib/scrollStore';
import { useSceneEffectsStore } from '@/lib/useSceneEffectsStore';
import { orbitalPalette } from '@/lib/orbital-stations';

const DESKTOP = '(min-width: 1024px) and (min-height: 700px) and (hover: hover) and (pointer: fine)';
const NATIVE_SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);
const LENIS_OPTIONS = { autoRaf: false, smoothWheel: false, syncTouch: false, virtualScroll: () => false };
const NATIVE_WHEEL_TARGETS = 'dialog, input, select, textarea, [contenteditable], [data-lenis-prevent-wheel]';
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
  const { scenePaused, reduced, openingComplete } = useSceneEffectsStore();
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    gsap.registerPlugin(ScrollTrigger);
    let frame = 0, refreshFrame = 0, hashFrame = 0, lastTick = 0, tickerAttached = false, disposed = false;
    let velocityIdle: ReturnType<typeof setTimeout> | undefined;
    let ranges: { act: ImmersiveAct; start: number; end: number }[] = [];
    let lastY = scrollY, lastAt = performance.now(), previousHeight = 0, maxScroll = 1;
    let lastAct: ImmersiveAct = 1;
    let pointerInput: { x: number; y: number } | null = null;
    let stops: ReturnType<typeof measureReadingStops> = [];
    let transition: { top: number; direction?: 1 | -1 } | null = null;
    const wheelGesture = new WheelGesture();
    const desktop = matchMedia(DESKTOP);
    const canMove = !scenePaused && !reduced && openingComplete;
    updateScrollStore({ paused: scenePaused, reduced, openingComplete, visible: !document.hidden });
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
      const readingY = y + innerHeight * .22;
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
        lastAct = active.act;
        element.dataset.activeAct = String(active.act);
      }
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
      if (lenis?.isScrolling === 'smooth') { ScrollTrigger.update(); queue(); }
    };
    const tick = () => {
      const now = performance.now();
      scrollClock.current += now - lastTick;
      lastTick = now;
      lenis?.raf(scrollClock.current);
      if (lenis?.isScrolling !== 'smooth') { gsap.ticker.remove(tick); tickerAttached = false; }
    };
    const wake = () => {
      if (canMove && lenis && !tickerAttached && !document.hidden) {
        lastTick = performance.now();
        tickerAttached = true;
        gsap.ticker.add(tick);
      }
    };
    const cancelInertia = () => {
      transition = null;
      if (lenis?.isScrolling === 'smooth') {
        lenis.stop();
        lenis.start();
      }
    };
    const goTo = (top: number, duration = 0, direction?: 1 | -1, onComplete?: () => void) => {
      cancelInertia();
      if (duration && canMove && lenis && Math.abs(top - scrollY) > 2) {
        transition = { top, direction };
        lenis.resize();
        lenis.scrollTo(top, { duration, force: true, onComplete: () => { transition = null; onComplete?.(); } });
        wake();
        return;
      }
      window.scrollTo({ top, behavior: 'instant' });
      onComplete?.();
      queue();
    };
    const wheel = (event: WheelEvent) => {
      if (!canMove || !desktop.matches || document.hidden || event.defaultPrevented || !event.cancelable || event.ctrlKey || event.metaKey || event.shiftKey ||
        Math.abs(event.deltaY) <= Math.abs(event.deltaX) || !(event.target instanceof Element) ||
        event.target.closest(NATIVE_WHEEL_TARGETS)) return;

      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1;
      const delta = event.deltaY * unit;
      const gesture = wheelGesture.update(delta, performance.now());
      const direction = delta > 0 ? 1 : -1;
      const nested = nestedWheelTarget(event, direction);
      if (gesture && wheelGesture.mode === 'pending' && !transition && nested) wheelGesture.mode = 'nested';
      if (wheelGesture.mode === 'nested' && nested) return;
      event.preventDefault();
      if (!gesture || wheelGesture.mode === 'nested' || wheelGesture.mode === 'step') return;

      const pending = wheelGesture.mode === 'pending';
      if (pending && !gesture.ready) return;
      const reversing = gesture.reversed || transition?.direction === -gesture.direction;
      if (transition && !reversing) {
        wheelGesture.mode = 'step';
        return;
      }

      if (pending) measure();
      const target = readingTarget(stops, transition?.top ?? scrollY, gesture.direction,
        pending ? gesture.distance * gesture.direction : delta, !pending);
      if (!target) return;
      wheelGesture.mode = target.reading ? 'reading' : 'step';
      goTo(target.top, target.reading ? 0 : .5, gesture.direction);
    };
    const keyboard = (event: KeyboardEvent) => {
      if (!event.defaultPrevented && NATIVE_SCROLL_KEYS.has(event.key) && !event.altKey && !event.ctrlKey && !event.metaKey &&
        !(event.target instanceof Element && event.target.closest('button, input, textarea, select, [contenteditable]'))) cancelInertia();
    };
    const pointer = (event: PointerEvent) => {
      if (!canMove || event.pointerType !== 'mouse' || document.documentElement.dataset.immersiveScene !== 'ready') return;
      pointerInput = { x: event.clientX / innerWidth * 2 - 1, y: 1 - event.clientY / innerHeight * 2 };
      queue();
    };
    const visibility = () => {
      updateScrollStore({ visible: !document.hidden, scrollVelocity: 0 });
      if (document.hidden) { cancelInertia(); gsap.ticker.remove(tick); tickerAttached = false; }
      else { measure(); queue(); }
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
      const aliases: Record<string, string> = { architecture: 'capability-0', 'work-showcase': 'work', convergence: 'contact' };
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
      if (!link || !canMove || !desktop.matches || !lenis || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target === '_blank') return;
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin || url.pathname !== location.pathname || url.search !== location.search || !url.hash) return;
      const target = anchorTarget(url.hash);
      if (!target) return;
      event.preventDefault();
      measure();
      if (location.hash !== url.hash) history.pushState({ ...history.state }, '', url.hash);
      goTo(anchorTop(target), .65, undefined, () => {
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
      // Decoding media with reserved geometry does not move a reading stop.
      if (event.target instanceof HTMLImageElement && event.target.hasAttribute('width') && event.target.hasAttribute('height')) return;
      if (event.target instanceof Element && !event.target.closest('.section-backdrops, .section-illustration')) refresh();
    };
    const layoutToggle = (event: Event) => {
      if (event.target instanceof HTMLDetailsElement && !event.target.closest('dialog')) refresh();
    };
    const resize = new ResizeObserver(() => { if (Math.abs(element.scrollHeight - previousHeight) > 1) refresh(); });
    measure(); write(); resize.observe(element);
    if (openingComplete && !initialAnchorApplied.current) {
      initialAnchorApplied.current = true;
      hashChanged();
    }
    lenis?.on('scroll', onLenis);
    gsap.ticker.lagSmoothing(0);
    ScrollTrigger.addEventListener('refresh', onRefresh);
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', refresh); window.addEventListener('wheel', wheel, { passive: false });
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
      lenis?.off('scroll', onLenis); gsap.ticker.remove(tick); ScrollTrigger.removeEventListener('refresh', onRefresh);
      window.removeEventListener('scroll', queue); window.removeEventListener('resize', refresh); window.removeEventListener('wheel', wheel); window.removeEventListener('pointermove', pointer);
      window.removeEventListener('keydown', keyboard); window.removeEventListener('pointerdown', cancelInertia);
      window.removeEventListener('vince:orbital-atlas-ready', refresh);
      window.removeEventListener('vince:scene-scroll', settleJump);
      window.removeEventListener('hashchange', hashChanged); window.removeEventListener('popstate', hashChanged);
      document.removeEventListener('click', anchorWake); document.removeEventListener('visibilitychange', visibility);
      element.removeEventListener('load', layoutAsset, true); element.removeEventListener('error', layoutAsset, true); element.removeEventListener('toggle', layoutToggle, true);
      updateScrollStore({ visible: false, scrollVelocity: 0 });
    };
  }, [root, lenis, scenePaused, reduced, openingComplete]);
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
      const {scrollProgress, scrollVelocity, activeAct} = scrollStore;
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
      {Object.values(chapters).map(({href, number, label}) => <a href={href} key={href}><span>{number}</span><b>{label}</b></a>)}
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
  const skewTarget = useMotionValue(0);
  const springSkew = useSpring(skewTarget, { stiffness: 260, damping: 24, mass: .7 });
  const { paused, reduced, openingComplete, galleryOpen } = useExperience();
  // A modal suspends input and ambience. Keep the pin spacers in place so
  // opening or closing the player preserves the current reading position.
  const motionEnabled = !paused && !reduced && openingComplete;
  const canMove = motionEnabled && !galleryOpen;
  useEffect(() => {
    document.documentElement.dataset.immersive = 'true';
    return () => { delete document.documentElement.dataset.immersive; delete document.documentElement.dataset.immersivePortrait; };
  }, []);
  useEffect(() => {
    if (!canMove) return;
    document.documentElement.dataset.sectionScroll = 'true';
    return () => { delete document.documentElement.dataset.sectionScroll; };
  }, [canMove]);

  useGSAP(() => {
    const element = root.current;
    if (!element) return;
    gsap.registerPlugin(ScrollTrigger);
    const disposers: (() => void)[] = [];
    const mm = gsap.matchMedia();
    let workTrigger: ScrollTrigger | null = null;
    const captureReading = () => {
      const candidates = Array.from(element.querySelectorAll<HTMLElement>('h1, h2, [data-corridor-card], .field')).filter(node => { const rect = node.getBoundingClientRect(); return rect.bottom > 0 && rect.top < innerHeight && Number(getComputedStyle(node).opacity) > .25; });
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
    mm.add(DESKTOP, () => {
      if (!motionEnabled) return;
      let workFocusCleanup: (() => void) | undefined;
      let resetCorridor: (() => void) | undefined;
      const hero = element.querySelector<HTMLElement>('.hero');
      if (hero && hero.offsetHeight <= innerHeight + 150) {
        const lines = hero.querySelectorAll('.hero-name > span:not(.sr-only)');
        const timeline = gsap.timeline({ scrollTrigger: { trigger: hero, start: 'top top', end: '+=30%', pin: hero, scrub: true, invalidateOnRefresh: true } });
        lines.forEach((line, index) => timeline.to(line, { x: () => innerWidth * (index ? .035 : -.035), opacity: .43, duration: 1, ease: 'none' }, 0));
        timeline.to(hero.querySelectorAll('.hero-role, .hero-promise, .hero-actions, .hero-foot'), { opacity: .46, y: -12, duration: 1, ease: 'none' }, 0);
      }
      const corridor = element.querySelector<HTMLElement>('[data-immersive-act="2"]');
      const pin = corridor?.querySelector<HTMLElement>('[data-corridor-pin]');
      if (corridor && pin) {
        corridor.dataset.corridorEnhanced = 'true';
        const cards = Array.from(corridor.querySelectorAll<HTMLElement>('[data-capability-slide]'));
        const steps = Array.from(corridor.querySelectorAll<HTMLAnchorElement>('[data-corridor-jump]'));
        const heading = corridor.querySelector('.immersive-act-heading');
        const progressBar = corridor.querySelector('[data-arch-progress-bar]');
        if (cards.length === 3 && heading && progressBar && pin.clientHeight <= innerHeight - 96 + 1) {
          gsap.set(cards, { x: () => innerWidth * .44, z: -150, rotateY: -15, scale: .88, autoAlpha: 0, transformPerspective: 1350, force3D: true });
          gsap.set(cards[0], { x: () => innerWidth * .42, z: -140, rotateY: -14, scale: .90 });
          gsap.set(heading, { y: 32, autoAlpha: 0, force3D: true });
          gsap.set(progressBar, { scaleX: 0 });
          let activeStage = -1;
          let corridorFrame = 0;
          const syncChapter = () => {
            const progress = timeline.progress();
            scrollStore.architectureProgress = progress;
            const next = progress < .41 ? 0 : progress < .69 ? 1 : 2;
            if (next !== activeStage || cards[next].inert || cards[next].dataset.architectureActive !== 'true') {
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
          const left = { x: () => -innerWidth * .44, z: -150, rotateY: 15, scale: .88, autoAlpha: 0, duration: .14 };
          timeline
            .to(progressBar, { scaleX: 1, duration: 1, ease: 'none' }, 0)
            .to(heading, { y: 0, autoAlpha: 1, duration: .16, ease: 'power2.out' }, 0)
            .to(cards[0], { ...center, duration: .16, ease: 'power2.out' }, 0)
            .to(cards[0], left, .34)
            .to(cards[1], { ...center, duration: .14 }, .34)
            .to(cards[1], left, .62)
            .to(cards[2], { ...center, duration: .14 }, .62)
            .to(cards[2], { ...left, x: () => -innerWidth * .46, y: -24, z: -180, rotateY: 16, scale: .86, duration: .16, ease: 'power2.in' }, .84)
            .to(heading, { y: -28, autoAlpha: 0, duration: .16, ease: 'power2.in' }, .84);
          ScrollTrigger.create({
            id: 'capability-story', animation: timeline, trigger: pin, start: 'top 72px',
            end: '+=265%', pin, scrub: .85, anticipatePin: 1, invalidateOnRefresh: true,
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
      if (work && workPin && viewport && track && work.dataset.workFilter !== 'concepts' && !workPin.closest('[hidden]')) {
        work.dataset.workEnhanced = 'true';
        if (track.scrollWidth > viewport.clientWidth + 1 && workPin.scrollHeight <= innerHeight - 72) {
          const tween = gsap.to(track, {
            x: () => -Math.max(0, track.scrollWidth - viewport.clientWidth),
            ease: 'none',
            scrollTrigger: {
              id: 'production-story', trigger: workPin, start: 'top 72px',
              end: () => '+=' + Math.max(innerHeight * .95, track.scrollWidth - viewport.clientWidth),
              pin: workPin, scrub: true, invalidateOnRefresh: true,
              onUpdate: trigger => updateScrollStore({ workProgress: trigger.progress }),
            },
          });
          workTrigger = tween.scrollTrigger || null;
          const focus = (event: FocusEvent) => {
            const panel = (event.target as Element).closest<HTMLElement>('[data-work-panel]');
            if (!panel || !workTrigger) return;
            const total = track.scrollWidth - viewport.clientWidth;
            if (total <= 1) return;
            const top = productionPosition(workTrigger, clampProgress(panel.offsetLeft / total));
            window.dispatchEvent(new CustomEvent('vince:scene-scroll', { detail: { top } }));
            viewport.scrollLeft = 0;
          };
          work.addEventListener('focusin', focus); workFocusCleanup = () => work.removeEventListener('focusin', focus);
        } else work.dataset.workEnhanced = 'false';
      }
      const storyStages = Array.from(element.querySelectorAll<HTMLElement>('[data-story-stage]'));
      const storyNodes = Array.from(element.querySelectorAll<HTMLElement>('[data-story-node]'));
      const activateNode = (id?: string) => {
        if (!id) return;
        storyNodes.forEach(node => {
          node.dataset.active = String(node.dataset.storyNode === id);
        });
      };

      storyStages.forEach(stage => {
        const stageId = stage.dataset.storyStage;
        const header = stage.querySelectorAll<HTMLElement>('.sci-fi-section-header, .immersive-index');
        const headingBox = stage.querySelector<HTMLElement>('[data-story-heading]');
        const chars = stage.querySelectorAll<HTMLElement>('.kh-char');
        const stageCards = stage.querySelectorAll<HTMLElement>('[data-story-card]');
        const deck = stage.querySelectorAll<HTMLElement>('.credential-deck');
        const huds = stage.querySelectorAll<HTMLElement>(
          '.story-holo-viewport, .service-schematic-svg, .dossier-aperture, .faq-holo-wrap, .uplink-telemetry-wrap',
        );

        const arrival = gsap.timeline({
          scrollTrigger: {
            trigger: stage,
            start: 'top 86%',
            end: 'bottom 28%',
            toggleActions: 'play none none none',
            invalidateOnRefresh: true,
            onEnter: () => activateNode(stageId),
            onEnterBack: () => activateNode(stageId),
          },
          onComplete: () => {
            if (stageCards.length) gsap.set(stageCards, { clearProps: 'transform' });
          },
        });

        if (header.length) {
          arrival.fromTo(
            header,
            { x: -22, autoAlpha: 0 },
            { x: 0, autoAlpha: 1, duration: .38, ease: 'power3.out' },
            0,
          );
        }
        if (headingBox) {
          arrival.fromTo(
            headingBox,
            { y: 18, scale: .985, autoAlpha: 0 },
            { y: 0, scale: 1, autoAlpha: 1, duration: .46, ease: 'power3.out' },
            .02,
          );
        }
        if (chars.length) {
          arrival.fromTo(
            chars,
            { yPercent: 58, rotateX: -60, opacity: 0 },
            {
              yPercent: 0,
              rotateX: 0,
              opacity: 1,
              stagger: .012,
              duration: .52,
              ease: 'expo.out',
            },
            .05,
          );
        }
        if (stageCards.length) {
          arrival.fromTo(
            stageCards,
            {
              y: 36,
              z: -90,
              rotateX: 6,
              rotateY: (idx: number) => ((idx % 3) - 1) * 2.8,
              scale: .95,
              autoAlpha: 0,
              transformPerspective: 1200,
            },
            {
              y: 0,
              z: 0,
              rotateX: 0,
              rotateY: 0,
              scale: 1,
              autoAlpha: 1,
              stagger: .06,
              duration: .48,
              ease: 'power3.out',
            },
            .10,
          );
        }
        if (deck.length) {
          arrival.fromTo(
            deck,
            { y: 26, autoAlpha: 0 },
            { y: 0, autoAlpha: 1, duration: .52, ease: 'power3.out' },
            .24,
          );
        }
        if (huds.length) {
          arrival.fromTo(
            huds,
            { y: 14, scale: .94, autoAlpha: 0 },
            { y: 0, scale: 1, autoAlpha: 1, stagger: .055, duration: .48, ease: 'back.out(1.2)' },
            .26,
          );
        }

        const parallaxNodes = stage.querySelectorAll<HTMLElement>(
          '.arsenal-overview-heading, .services-story-header, .about-refined .about-copy > h2, .immersive-faq .workshop-heading',
        );
        if (parallaxNodes.length) {
          gsap.fromTo(
            parallaxNodes,
            { y: -12 },
            {
              y: 12,
              ease: 'none',
              scrollTrigger: {
                trigger: stage,
                start: 'top bottom',
                end: 'bottom top',
                scrub: .48,
                invalidateOnRefresh: true,
              },
            },
          );
        }
      });
      return () => {
        workFocusCleanup?.();
        resetCorridor?.();
        if (corridor) corridor.dataset.corridorEnhanced = 'false';
        if (work) work.dataset.workEnhanced = 'false';
        if (workTrigger) updateScrollStore({ workProgress: null });
        workTrigger = null;
      };
    });
    mm.add('(max-width: 1023px) and (prefers-reduced-motion: no-preference)', () => {
      if (!motionEnabled) return;
      element.querySelectorAll<HTMLElement>('[data-capability-slide]').forEach(card => {
        gsap.fromTo(card, { y: 24, opacity: .72 }, {
          y: 0, opacity: 1, ease: 'power2.out',
          scrollTrigger: { trigger: card, start: 'top 90%', end: 'top 64%', scrub: .45 },
        });
      });
      element.querySelectorAll<HTMLElement>('[data-story-card]').forEach(card => {
        gsap.fromTo(card, { y: 20, opacity: .35 }, {
          y: 0, opacity: 1, ease: 'power2.out',
          scrollTrigger: { trigger: card, start: 'top 92%', end: 'top 65%', scrub: .4 },
        });
      });
    });
    if (motionEnabled) {
      element.querySelectorAll<HTMLElement>('[data-impact-counter]').forEach(node => {
        const target = Number(node.dataset.counterTarget); if (!target) return;
        ScrollTrigger.create({ trigger: node, start: 'top 90%', once: true, onEnter: () => {
          const value = motionValue(0), unsubscribe = value.on('change', number => { node.textContent = Math.min(target, Math.max(0, Math.round(number))).toString(); });
          const animation = animate(value, target, { type: 'spring', stiffness: 90, damping: 22, mass: .8 });
          disposers.push(() => { animation.stop(); unsubscribe(); node.textContent = target.toString(); });
        } });
      });

      const storyFlow = element.querySelector<HTMLElement>('[data-story-flow]');
      const storySpineFill = storyFlow?.querySelector<HTMLElement>('[data-story-spine-fill]');
      if (storyFlow && storySpineFill) {
        gsap.fromTo(storySpineFill, { scaleY: 0 }, {
          scaleY: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: storyFlow,
            start: 'top 72%',
            end: 'bottom bottom',
            scrub: .4,
          },
        });
      }
    }
    const refreshFrame = motionEnabled ? requestAnimationFrame(() => ScrollTrigger.refresh()) : 0;
    restoreReading(initialReading);
    const velocityElements = element.querySelectorAll<HTMLElement>('[data-work-skew]');
    let previousSkew = 0;
    const unskew = springSkew.on('change', value => velocityElements.forEach(node => { node.style.transform = `skewX(${value}deg)`; }));
    const unsubscribe = subscribeScrollStore(() => {
      const target = motionEnabled && !scrollStore.paused && workTrigger?.isActive ? Math.max(-2, Math.min(2, -scrollStore.scrollVelocity / 1800)) : 0;
      if (Math.abs(target - previousSkew) < .02) return;
      previousSkew = target; skewTarget.set(target);
    });
    return () => {
      const reading = hasAnimatedLayout() ? captureReading() : null;
      cancelAnimationFrame(refreshFrame); unsubscribe(); unskew(); skewTarget.jump(0); springSkew.jump(0); disposers.forEach(dispose => dispose());
      mm.revert(); velocityElements.forEach(node => node.style.removeProperty('transform'));
      restoreReading(reading);
    };
  }, { scope: root, dependencies: [motionEnabled, workRevision], revertOnUpdate: true });

  useEffect(() => {
    const element = root.current;
    if (!element || !canMove || !matchMedia('(hover:hover) and (pointer:fine)').matches) return;
    const disposers: (() => void)[] = [];
    const createDriver = (node: HTMLElement) => {
      const xTo = gsap.quickTo(node, 'x', { duration: .38, ease: 'power3.out' });
      const yTo = gsap.quickTo(node, 'y', { duration: .38, ease: 'power3.out' });
      let previousX = 0, previousY = 0;
      const pull = (dx: number, dy: number) => {
        if (Math.abs(dx - previousX) + Math.abs(dy - previousY) < .1) return;
        previousX = dx;
        previousY = dy;
        xTo(dx);
        yTo(dy);
      };
      disposers.push(() => {
        gsap.killTweensOf(node);
        gsap.set(node, { clearProps: 'x,y,transform' });
      });
      return pull;
    };
    const magnets = Array.from(element.querySelectorAll<HTMLElement>('[data-magnetic], [data-skill-pill]')).map(node => {
      const label = node.querySelector<HTMLElement>('[data-portal-label]');
      return { node, pull: createDriver(node), pullLabel: label ? createDriver(label) : undefined };
    });
    const visible = new Set<HTMLElement>();
    const observer = new IntersectionObserver(entries => {
      entries.forEach(({ target, isIntersecting }) => {
        const node = target as HTMLElement;
        if (isIntersecting) visible.add(node);
        else visible.delete(node);
      });
    }, { rootMargin: '124px' });
    magnets.forEach(({ node }) => observer.observe(node));
    let frame = 0;
    let pointer: PointerEvent | null = null;
    let previousCell: HTMLElement | null = null;
    const render = () => {
      frame = 0;
      if (!pointer) return;
      const { clientX, clientY, target } = pointer;
      const cell = (target as Element).closest<HTMLElement>('[data-bento-cell]');
      const cellRect = cell?.getBoundingClientRect();
      const active = magnets.filter(({ node }) => visible.has(node)).map(magnet => ({ ...magnet, rect: magnet.node.getBoundingClientRect() }));
      if (previousCell && previousCell !== cell) {
        previousCell.style.removeProperty('--mouse-x');
        previousCell.style.removeProperty('--mouse-y');
      }
      if (cell && cellRect) {
        cell.style.setProperty('--mouse-x', `${clientX - cellRect.left}px`);
        cell.style.setProperty('--mouse-y', `${clientY - cellRect.top}px`);
      }
      previousCell = cell;
      active.forEach(({ node, rect, pull, pullLabel }) => {
        const dx = clientX - rect.left - rect.width / 2, dy = clientY - rect.top - rect.height / 2;
        if (node.contains(document.activeElement)) { pull(0, 0); pullLabel?.(0, 0); return; }
        const near = Math.max(0, 1 - Math.max(0, Math.hypot(dx, dy) - rect.width / 2) / 120);
        const ratio = node.hasAttribute('data-skill-pill') ? -.12 : .35;
        pull(Math.max(-18, Math.min(18, dx * ratio * near)), Math.max(-12, Math.min(12, dy * ratio * near)));
        pullLabel?.(Math.max(-12, Math.min(12, dx * .6 * near)), Math.max(-8, Math.min(8, dy * .6 * near)));
      });
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      pointer = event;
      if (!frame) frame = requestAnimationFrame(render);
    };
    const reset = () => {
      pointer = null;
      previousCell?.style.removeProperty('--mouse-x');
      previousCell?.style.removeProperty('--mouse-y');
      previousCell = null;
      magnets.forEach(({ pull, pullLabel }) => { pull(0, 0); pullLabel?.(0, 0); });
    };
    element.addEventListener('pointermove', move, { passive: true }); element.addEventListener('pointerleave', reset); element.addEventListener('focusin', reset); window.addEventListener('blur', reset);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); reset(); element.removeEventListener('pointermove', move); element.removeEventListener('pointerleave', reset); element.removeEventListener('focusin', reset); window.removeEventListener('blur', reset); disposers.forEach(dispose => dispose()); };
  }, [canMove]);

  return <MotionConfig reducedMotion="user"><ReactLenis root options={LENIS_OPTIONS}><div className="immersive-portfolio" data-immersive-root data-section-backdrops data-active-act="1" style={orbitalColors} ref={root}>
    <SceneInput root={root} /><SectionBackdrops root={root} /><div className="immersive-stage-grid" aria-hidden="true" /><StoryReadout /><div className="immersive-dom relative z-10">{children}</div>
  </div></ReactLenis></MotionConfig>;
}
