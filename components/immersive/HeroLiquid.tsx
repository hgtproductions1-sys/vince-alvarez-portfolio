'use client';

import { useEffect, useId, useRef, type CSSProperties } from 'react';
import { useExperience } from '../ExperienceProvider';
import { heroLiquid, LIQUID_WORDMARK_COLORS, liquidOutline, stepLiquidStretch } from '@/lib/hero-liquid';

type Word = { viewBox: string; d: string };
type PointerPosition = { x: number; y: number };
const refractionMap = '/assets/hero-liquid-displacement.png';

export function HeroLiquid({ words }: { words: readonly Word[] }) {
  const { reduced, paused, galleryOpen, openingComplete } = useExperience();
  const layer = useRef<SVGSVGElement>(null);
  const glass = useRef<HTMLDivElement>(null);
  const mask = useRef<SVGPathElement>(null);
  const portraitMask = useRef<SVGUseElement>(null);
  const wordmarkMask = useRef<SVGUseElement>(null);
  const baseId = useId();
  const revealId = baseId + '-reveal';
  const blurId = baseId + '-blur';
  const photoId = baseId + '-photo';
  const featherId = baseId + '-photo-feather';
  const gradeId = baseId + '-grade';
  const blueId = baseId + '-blue';
  const outlineId = baseId + '-outline';
  const wordmarkRevealId = baseId + '-wordmark-reveal';
  const bendId = baseId + '-bend';
  const backdropId = baseId + '-backdrop';
  const reflectionId = baseId + '-reflection';
  const shineId = baseId + '-shine';
  const dropId = baseId + '-drop';

  useEffect(() => {
    const svg = layer.current;
    const lens = glass.current;
    const outline = mask.current;
    const portraitMaskShape = portraitMask.current;
    const wordmarkMaskShape = wordmarkMask.current;
    const hero = svg?.parentElement;
    const portrait = hero?.querySelector<HTMLElement>('[data-immersive-portrait-anchor]');
    const wordmark = hero?.querySelector<HTMLElement>('[data-hero-wordmark]');
    if (!svg || !lens || !outline || !portraitMaskShape || !wordmarkMaskShape
      || !hero || !portrait || !wordmark || reduced || paused || galleryOpen || !openingComplete) return;

    const lines = [...wordmark.querySelectorAll('[data-wordmark-line]')];
    const copies = [...svg.querySelectorAll('[data-liquid-ink-line]')];
    const photo = svg.querySelector('[data-liquid-photo-frame]');
    const optics = svg.querySelector('[data-liquid-optics]');
    const field = optics?.querySelector('feImage');
    const reflection = svg.querySelector('[data-liquid-reflection]');
    const shine = svg.querySelector('[data-liquid-shine]');
    const drops = [...svg.querySelectorAll('[data-liquid-drop]')];
    if (!photo || !optics || !field || !reflection || !shine || lines.length !== copies.length) return;

    let layout = hero.getBoundingClientRect();
    let stage = portrait.getBoundingClientRect();
    let title = wordmark.getBoundingClientRect();
    let pointer: PointerPosition | null = null;
    let frame = 0, previous = 0, holdUntil = 0;
    let resume: number | undefined;
    let photoURL = false;
    const beads = drops.map(() => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, size: 0, ttl: 1 }));
    let lastDrop = 0, nextDrop = 0, stretchVelocity = 0;
    let lastPointer: PointerPosition | null = null;
    let wasRevealed = false;
    let lastLiquidCueAt = -Infinity;
    const setBox = (node: Element, x: number, y: number, width: number, height: number) => {
      node.setAttribute('x', String(x - layout.left));
      node.setAttribute('y', String(y - layout.top));
      node.setAttribute('width', String(width));
      node.setAttribute('height', String(height));
    };
    const within = (rect: DOMRect, x: number, y: number, margin: number) =>
      x >= rect.left - margin && x <= rect.right + margin && y >= rect.top - margin && y <= rect.bottom + margin;

    function measure() {
      layout = hero!.getBoundingClientRect();
      stage = portrait!.getBoundingClientRect();
      title = wordmark!.getBoundingClientRect();
      const bleed = stage.height * .12;
      setBox(photo!, stage.left - bleed / 2, stage.top - bleed * .39, stage.width + bleed, stage.height + bleed);
      lines.forEach((line, index) => {
        const r = line.getBoundingClientRect();
        setBox(copies[index], r.left, r.top, r.width, r.height);
      });
      if (pointer) wake();
    }

    function draw(now: number) {
      frame = 0;
      const dt = previous ? Math.min((now - previous) / 1000, .04) : 1 / 60;
      previous = now;
      const x = pointer?.x ?? heroLiquid.x, y = pointer?.y ?? heroLiquid.y;
      const overPortrait = within(stage, x, y, 18);
      const overTitle = within(title, x, y, 22);
      const active = Boolean(pointer && (overPortrait || overTitle) && now >= holdUntil);
      const liquid = heroLiquid;
      const rate = (speed: number) => 1 - Math.exp(-speed * dt);
      if (active && liquid.strength <= .005) {
        liquid.x = x;
        liquid.y = y;
        liquid.radius = 0;
      }
      const dx = x - liquid.x, dy = y - liquid.y;
      const distance = Math.hypot(dx, dy);
      const headerVisible = y > 64;
      const reveal = active && headerVisible;
      if (reveal && (!wasRevealed || (pointer && pointer !== lastPointer && distance > 42 && now - lastLiquidCueAt > 860))) {
        lastLiquidCueAt = now;
        window.dispatchEvent(new CustomEvent('vince:audio-cue', { detail: 'liquid' }));
      }
      wasRevealed = reveal;
      const wordmarkTarget = reveal && overTitle ? 1 : 0;
      const pointerMoved = pointer && pointer !== lastPointer;
      lastPointer = pointer;
      const nominalRadius = overPortrait ? Math.min(106, Math.max(40, stage.height * .168))
        : Math.min(72, Math.max(34, title.height * .62));
      const compression = Math.min(.12, distance * .0013);
      const desiredRadius = reveal ? nominalRadius * (1 - compression) : 0;
      liquid.x += dx * rate(22);
      liquid.y += dy * rate(22);
      liquid.radius += (desiredRadius - liquid.radius) * rate(reveal ? 13 : 10);
      liquid.strength += ((reveal ? 1 : 0) - liquid.strength) * rate(reveal ? 16 : 13);
      liquid.wordmarkStrength += (wordmarkTarget - liquid.wordmarkStrength) * rate(wordmarkTarget ? 38 : 32);
      const wordmarkSettled = Math.abs(wordmarkTarget - liquid.wordmarkStrength) <= .005;
      if (wordmarkSettled) liquid.wordmarkStrength = wordmarkTarget;
      const stretch = stepLiquidStretch(liquid.stretch, stretchVelocity, reveal ? Math.min(.34, distance * .0045) : 0, dt);
      liquid.stretch = stretch.position;
      stretchVelocity = stretch.velocity;
      if (distance > 2) {
        const heading = Math.atan2(dy, dx) - liquid.angle;
        liquid.angle += Math.atan2(Math.sin(heading), Math.cos(heading)) * rate(16);
      }
      liquid.phase += dt * (distance > 5 ? 4.5 : 1);
      const visible = liquid.strength > .07 && liquid.radius > 5;
      const shape = visible ? liquidOutline(layout.left, layout.top) : '';
      outline!.setAttribute('d', shape);
      portraitMaskShape!.setAttribute('opacity', String(liquid.strength));
      wordmarkMaskShape!.setAttribute('opacity', String(liquid.wordmarkStrength));
      if (visible) {
        const half = Math.ceil(liquid.radius * (1.15 + liquid.stretch) + 13);
        const left = liquid.x - half, top = liquid.y - half;
        for (const node of [optics!, field!, reflection!]) setBox(node, left, top, 2 * half, 2 * half);
        const sheenDrift = liquid.radius * Math.min(.14, Math.abs(liquid.stretch) * .46);
        setBox(shine!, left - Math.cos(liquid.angle) * sheenDrift, top - Math.sin(liquid.angle) * sheenDrift, 2 * half, 2 * half);
        shine!.setAttribute('opacity', String(.32 + Math.min(.60, Math.abs(stretchVelocity) * .18 + distance * .007)));
        lens!.style.width = lens!.style.height = `${2 * half}px`;
        lens!.style.transform = `translate3d(${left - layout.left}px, ${top - layout.top}px, 0)`;
        lens!.style.clipPath = `path("${liquidOutline(left, top)}")`;
        lens!.style.opacity = String(liquid.strength * .82);
      }
      if (reveal && pointerMoved && liquid.radius > 24 && distance > 17 && now - lastDrop > 54) {
        const dirX = dx / distance, dirY = dy / distance;
        const offset = (nextDrop % 2 ? -1 : 1) * (4 + (nextDrop % 3) * 7);
        const tail = liquid.radius * (1.02 + liquid.stretch);
        Object.assign(beads[nextDrop % beads.length], {
          x: liquid.x - dirX * tail - dirY * offset,
          y: liquid.y - dirY * tail + dirX * offset,
          vx: -dirX * 17 - dirY * offset * 1.8,
          vy: -dirY * 17 + dirX * offset * 1.8 - 8,
          size: Math.min(4.2, 1.55 + distance * .023),
          life: 0,
          ttl: .38 + (nextDrop % 3) * .072,
        });
        lastDrop = now;
        nextDrop++;
      }
      let trailing = false;
      for (const [index, bead] of beads.entries()) {
        const drop = drops[index];
        if (bead.life >= bead.ttl || !bead.size) {
          drop.setAttribute('opacity', '0');
          continue;
        }
        bead.life += dt;
        bead.vx *= Math.exp(-2.6 * dt);
        bead.vy = bead.vy * Math.exp(-2.6 * dt) + 59 * dt;
        bead.x += bead.vx * dt;
        bead.y += bead.vy * dt;
        const ink = Math.max(0, 1 - bead.life / bead.ttl);
        drop.setAttribute('cx', String(bead.x - layout.left));
        drop.setAttribute('cy', String(bead.y - layout.top));
        drop.setAttribute('r', String(bead.size * (.32 + .68 * Math.sqrt(ink))));
        drop.setAttribute('opacity', String(.70 * ink * ink));
        trailing ||= ink > 0;
      }
      svg!.toggleAttribute('data-revealed', visible || trailing);
      lens!.toggleAttribute('data-revealed', visible);
      if (distance > .65 || Math.abs(desiredRadius - liquid.radius) > .38
        || Math.abs((reveal ? 1 : 0) - liquid.strength) > .009 || Math.abs(liquid.stretch) > .012
        || Math.abs(stretchVelocity) > .075 || !wordmarkSettled || trailing) wake();
      else previous = 0;
    }
    function wake() { if (!frame) frame = requestAnimationFrame(draw); }
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      pointer = { x: event.clientX, y: event.clientY };
      if (!photoURL && within(stage, event.clientX, event.clientY, 48)) {
        photoURL = true;
        photo!.querySelector('image')?.setAttribute('href', '/images/vince-portrait.webp');
      }
      if (heroLiquid.strength > .009 || within(stage, event.clientX, event.clientY, 18)
        || within(title, event.clientX, event.clientY, 22)) wake();
    };
    const reset = () => { pointer = null; wake(); };
    const leave = (event: PointerEvent) => { if (!event.relatedTarget) reset(); };
    const press = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || event.button !== 0 || !(event.target instanceof Node) || !portrait.contains(event.target)) return;
      // Let the existing burst read clearly through its initial scatter and regroup.
      pointer = null;
      holdUntil = performance.now() + 1030;
      heroLiquid.strength = 0;
      heroLiquid.wordmarkStrength = 0;
      wordmarkMaskShape.setAttribute('opacity', '0');
      heroLiquid.radius = 0;
      heroLiquid.stretch = stretchVelocity = 0;
      beads.forEach(bead => { bead.life = bead.ttl; });
      outline.setAttribute('d', '');
      svg.removeAttribute('data-revealed');
      lens.removeAttribute('data-revealed');
      wake();
      window.clearTimeout(resume);
      resume = window.setTimeout(() => { if (pointer) wake(); }, 1050);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(hero);
    observer.observe(portrait);
    observer.observe(wordmark);
    measure();
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerout', leave);
    window.addEventListener('pointerdown', press, { passive: true });
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('blur', reset);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.clearTimeout(resume);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerout', leave);
      window.removeEventListener('pointerdown', press);
      window.removeEventListener('scroll', measure);
      window.removeEventListener('blur', reset);
      heroLiquid.strength = heroLiquid.radius = 0;
      heroLiquid.wordmarkStrength = 0;
      wordmarkMaskShape.setAttribute('opacity', '0');
      outline.removeAttribute('d');
      svg.removeAttribute('data-revealed');
      lens.removeAttribute('data-revealed');
    };
  }, [openingComplete, reduced, paused, galleryOpen]);

  return (
    <>
    <div ref={glass} className="hero-liquid-glass" aria-hidden="true"
      style={{ '--liquid-backdrop': `url(#${backdropId})` } as CSSProperties} />
    <svg className="hero-liquid" ref={layer} aria-hidden="true" focusable="false">
      <defs>
        <filter id={blurId} x="-55%" y="-55%" width="210%" height="210%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <filter id={bendId} data-liquid-optics filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          <feImage href={refractionMap} preserveAspectRatio="none" result="normal" />
          <feDisplacementMap in="SourceGraphic" in2="normal" scale="16" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id={backdropId} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feImage href={refractionMap} preserveAspectRatio="none" result="normal" />
          <feDisplacementMap in="SourceGraphic" in2="normal" scale="19" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <path id={outlineId} ref={mask} fill="white" filter={`url(#${blurId})`} />
        <mask id={revealId} maskUnits="userSpaceOnUse" width="100%" height="100%" style={{ maskType: 'alpha' }}>
          <use ref={portraitMask} href={`#${outlineId}`} />
        </mask>
        <mask id={wordmarkRevealId} maskUnits="userSpaceOnUse" width="100%" height="100%" style={{ maskType: 'alpha' }}>
          <use ref={wordmarkMask} href={`#${outlineId}`} />
        </mask>
        <linearGradient id={photoId} x2="0" y2="1">
          <stop offset=".63" stopColor="white" />
          <stop offset=".70" stopColor="white" stopOpacity=".88" />
          <stop offset=".76" stopColor="white" stopOpacity=".42" />
          <stop offset=".83" stopColor="white" stopOpacity=".05" />
          <stop offset=".88" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <filter id={featherId} filterUnits="userSpaceOnUse" x="-.26" y="-.26" width="1.52" height="1.52">
          <feGaussianBlur stdDeviation=".043" />
        </filter>
        <mask id={photoId + '-contour'} style={{ maskType: 'alpha' }}>
          <path d="M-.18-.18H1.18V.61 C.93.62.76.63.68.66 C.60.69.57.778.50.79 C.43.778.40.69.32.66 C.24.63.07.62-.18.61Z"
            fill="white" filter={`url(#${featherId})`} />
        </mask>
        <mask id={photoId + '-edge'} style={{ maskType: 'alpha' }}>
          <rect width="1" height="1" fill={`url(#${photoId})`} mask={`url(#${photoId}-contour)`} />
        </mask>
        <filter id={gradeId} data-liquid-photo-grade colorInterpolationFilters="sRGB">
          <feColorMatrix type="saturate" values=".04" />
          <feComponentTransfer>
            <feFuncR type="table" tableValues=".034 .15 .40 .72 .96" />
            <feFuncG type="table" tableValues=".065 .244 .55 .83 .986" />
            <feFuncB type="table" tableValues=".126 .365 .69 .93 1" />
          </feComponentTransfer>
        </filter>
        <linearGradient id={blueId} x2="0" y2="1">
          <stop stopColor={LIQUID_WORDMARK_COLORS.top} />
          <stop offset=".5" stopColor={LIQUID_WORDMARK_COLORS.middle} />
          <stop offset="1" stopColor={LIQUID_WORDMARK_COLORS.bottom} />
        </linearGradient>
        <radialGradient id={reflectionId} cx=".29" cy=".18" r=".48">
          <stop stopColor="#f1f8ff" stopOpacity=".18" />
          <stop offset=".54" stopColor="#cceaff" stopOpacity=".062" />
          <stop offset="1" stopColor="#cceaff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={shineId} cx=".37" cy=".33" r=".31"
          gradientTransform="rotate(-28 .37 .33) translate(0 .216) scale(1 .345)">
          <stop stopColor="#e2f6ff" stopOpacity=".40" />
          <stop offset=".47" stopColor="#b9e5ff" stopOpacity=".17" />
          <stop offset="1" stopColor="#b9e5ff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={dropId} cx=".33" cy=".28" r=".66">
          <stop stopColor="#e4f8ff" stopOpacity=".78" />
          <stop offset=".59" stopColor="#8fc8e6" stopOpacity=".16" />
          <stop offset="1" stopColor="#8fc8e6" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g mask={`url(#${revealId})`}>
        <g filter={`url(#${bendId})`}>
          <svg data-liquid-photo-frame viewBox="0 0 1 1" preserveAspectRatio="none">
            <image className="hero-liquid-photo" width="1" height="1" mask={`url(#${photoId}-edge)`}
              filter={`url(#${gradeId})`} />
          </svg>
        </g>
        <rect data-liquid-reflection fill={`url(#${reflectionId})`} />
        <rect data-liquid-shine fill={`url(#${shineId})`} />
      </g>
      <g className="hero-liquid-ink" mask={`url(#${wordmarkRevealId})`}>
        <g filter={`url(#${bendId})`}>
          {words.map(word => (
            <svg key={word.d} data-liquid-ink-line viewBox={word.viewBox}>
              <path d={word.d} fill={`url(#${blueId})`} />
            </svg>
          ))}
        </g>
      </g>
      <g fill={`url(#${dropId})`}>
        <circle data-liquid-drop r="4" opacity="0" />
        <circle data-liquid-drop r="2.8" opacity="0" />
        <circle data-liquid-drop r="1.9" opacity="0" />
        <circle data-liquid-drop r="2" opacity="0" />
        <circle data-liquid-drop r="2" opacity="0" />
        <circle data-liquid-drop r="2" opacity="0" />
      </g>
    </svg>
    </>
  );
}

