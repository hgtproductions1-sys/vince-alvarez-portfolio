'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { ContinuousText } from './motion/ContinuousText';
import { AnimatedButton } from './motion/AnimatedButton';
import { useExperience } from './ExperienceProvider';
import type { Project } from '@/lib/content';
import { workDetails } from '@/lib/work-catalog';
import { SpatialChassisCard } from './spatial/SpatialChassisCard';

const DEFAULT_CONCEPT_SLUG = 'buddy-pantry';

export function ConceptCarousel({ projects, onInspect }: {
  projects: Project[];
  onInspect: (project: Project, trigger: HTMLButtonElement) => void;
}) {
  const count = projects.length;
  const [active, setActive] = useState(() => Math.max(0, projects.findIndex(project => project.slug === DEFAULT_CONCEPT_SLUG)));
  const [direction, setDirection] = useState(1);
  const stage = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const railItems = useRef<Array<HTMLButtonElement | null>>([]);
  const previousDockIndex = useRef<number | null>(null);
  const { reduced, paused } = useExperience();
  const moving = !reduced && !paused;

  const go = useCallback((next: number) => {
    setDirection(next > 0 ? 1 : -1);
    setActive((current) => (current + next + count) % count);
  }, [count]);

  const select = useCallback((index: number) => {
    setDirection(index > active ? 1 : -1);
    setActive(index);
  }, [active]);

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable]')) return;
      if (event.key === 'ArrowRight') { event.preventDefault(); go(1); }
      else if (event.key === 'ArrowLeft') { event.preventDefault(); go(-1); }
      else if (event.key === 'Home') { event.preventDefault(); select(0); }
      else if (event.key === 'End') { event.preventDefault(); select(count - 1); }
    };
    element.addEventListener('keydown', onKey);
    return () => element.removeEventListener('keydown', onKey);
  }, [count, go, select]);

  useEffect(() => {
    const railElement = rail.current;
    const activeItem = railItems.current[active];
    if (!railElement || !activeItem) return;

    const centerDock = (behavior: ScrollBehavior) => {
      const overflow = railElement.scrollWidth - railElement.clientWidth;
      if (overflow <= 0) return;
      const railBounds = railElement.getBoundingClientRect();
      const itemBounds = activeItem.getBoundingClientRect();
      const offset = itemBounds.left + itemBounds.width / 2 - railBounds.left - railBounds.width / 2;
      railElement.scrollTo({ left: Math.max(0, Math.min(overflow, railElement.scrollLeft + offset)), behavior });
    };
    const changed = previousDockIndex.current !== null && previousDockIndex.current !== active;
    previousDockIndex.current = active;
    centerDock(moving && changed ? 'smooth' : 'instant');
    let railWidth = railElement.clientWidth;
    const observer = new ResizeObserver(([entry]) => {
      if (Math.abs(entry.target.clientWidth - railWidth) < 1) return;
      railWidth = entry.target.clientWidth;
      centerDock('instant');
    });
    observer.observe(railElement);
    return () => observer.disconnect();
  }, [active, moving]);

  const current = projects[active];
  const currentName = workDetails(current).title;
  const swiped = useRef(false);
  const dragStart = useRef<{ x: number; y: number; active: boolean } | null>(null);

  const onPointerDown = (event: React.PointerEvent) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    dragStart.current = { x: event.clientX, y: event.clientY, active: true };
  };
  const onPointerUp = (event: React.PointerEvent) => {
    const start = dragStart.current;
    dragStart.current = null;
    if (!start?.active) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    // Only treat it as a swipe when the gesture is clearly horizontal,
    // so vertical page scrolling is never stolen by the carousel.
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
    swiped.current = true;
    setTimeout(() => { swiped.current = false; }, 0);
    go(dx < 0 ? 1 : -1);
  };
  const onPointerCancel = () => { dragStart.current = null; };

  return (
    <section id="homepage-concepts" className="concept-stage-section" aria-labelledby="concepts-heading" data-concept-collection>
      <header className="upgrade-section-heading concept-stage-heading">
        <p className="upgrade-kicker"><ContinuousText mode="badge" effect="per-word-crossfade" text="Concept collection" /></p>
        <h2 id="concepts-heading"><ContinuousText mode="heading" effect="mask-reveal-up" text={'Twelve worlds, each built with intent'} accessibleText="Twelve worlds, each built with intent" /></h2>
        <p>Twelve original concept websites across hospitality, retail, editorial and security. Step through them and open the one that fits.</p>
      </header>

      <div
        ref={stage}
        className="concept-carousel"
        role="group"
        aria-roledescription="carousel"
        aria-label={`${count} concept websites`}
        tabIndex={0}
      >
        <div className="concept-carousel-viewport" data-edge-free onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel}>
          <div className="concept-monolith-floor-glow" aria-hidden="true" />
          <div className="concept-carousel-track">
            {projects.map((concept, index) => {
              const { title, poster } = workDetails(concept);
              let offset = index - active;
              if (offset > count / 2) offset -= count;
              if (offset < -count / 2) offset += count;
              const distance = Math.abs(offset);
              if (distance > 2) return null;
              const isActive = offset === 0;
              return (
                <motion.article
                  key={concept.slug}
                  className={`concept-slide${isActive ? ' is-active' : ''}`}
                  data-concept-slug={concept.slug}
                  data-edge-free
                  style={{ zIndex: 20 - distance, '--slide-color': concept.color, '--concept-side': Math.sign(offset) } as React.CSSProperties}
                  animate={{
                    x: `${offset * (moving ? 64 : 60)}%`,
                    z: !moving ? 0 : isActive ? 44 : -95 * distance,
                    rotateY: moving ? -Math.sign(offset) * 22 : 0,
                    scale: 1 - distance * .14,
                    opacity: distance < 2 ? 1 : 0,
                  }}
                  initial={false}
                  transition={moving ? { type: 'spring', stiffness: 210, damping: 28, mass: 0.9 } : { duration: 0 }}
                  aria-hidden={!isActive}
                  aria-roledescription="slide"
                  aria-label={`${index + 1} of ${count}: ${title}`}
                >
                  <SpatialChassisCard variant="concept" className="concept-slide-shell" disableTilt={!isActive}>
                    <button
                      type="button"
                      className="concept-slide-link spatial-chassis__viewport"
                      tabIndex={isActive ? 0 : -1}
                      aria-label={`Open the ${title} concept preview`}
                      data-cursor="INSPECT"
                      onClick={event => { if (isActive && !swiped.current) onInspect(concept, event.currentTarget); }}
                    >
                      <Image
                        src={poster}
                        alt={`${title} concept website`}
                        width={2880}
                        height={1800}
                        unoptimized
                        loading="eager"
                        decoding="async"
                      />
                    </button>
                  </SpatialChassisCard>
                </motion.article>
              );
            })}
          </div>
        </div>

        <div className="concept-carousel-controls">
          <button type="button" className="concept-arrow" onClick={() => go(-1)} aria-label="Previous concept">
            <ArrowLeft size={20} aria-hidden="true" />
          </button>

          <div className="concept-carousel-readout" aria-live="polite">
            <span className="concept-carousel-count">
              {String(active + 1).padStart(2, '0')}<i>/</i>{String(count).padStart(2, '0')}
            </span>
            <div className="concept-carousel-title-wrap">
              <AnimatePresence mode="wait" initial={false} custom={direction}>
                <motion.div
                  key={current.slug}
                  custom={direction}
                  initial={moving ? { opacity: 0, y: direction * 14 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: moving ? direction * -14 : 0 }}
                  transition={{ duration: moving ? 0.32 : 0, ease: [0.16, 1, 0.3, 1] }}
                  className="concept-carousel-title-block"
                >
                  <h3 className="concept-carousel-title" data-active-concept-title>{currentName}</h3>
                  <span className="concept-carousel-category">{current.category}</span>
                </motion.div>
              </AnimatePresence>
            </div>
            <p className="concept-carousel-blurb">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={current.slug}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: moving ? 0.25 : 0 }}
                >{current.description}</motion.span>
              </AnimatePresence>
            </p>
          </div>

          <button type="button" className="concept-arrow" onClick={() => go(1)} aria-label="Next concept">
            <ArrowRight size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="concept-carousel-caption">
          <AnimatedButton motion="interaction" label={`Inspect ${currentName}`} onClick={event => onInspect(current, event.currentTarget as HTMLButtonElement)} icon={<ArrowUpRight size={16} aria-hidden="true" />} />
          <a href={current.href} className="catalog-case-link" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', minHeight: '42px', padding: '8px 14px', border: '1px solid rgba(125,211,252,.35)', borderRadius: '6px', fontSize: '12px', color: '#e2f2ff' }}>
            <span>Open live concept</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </a>
          <span className="concept-carousel-hint">Use ← → keys or drag the stage</span>
        </div>

        <div ref={rail} className="concept-carousel-rail" role="tablist" aria-label="Select a concept" data-concept-dock>
          {projects.map((concept, index) => {
            const { title } = workDetails(concept);
            return <button
              key={concept.slug}
              ref={(element) => { railItems.current[index] = element; }}
              type="button"
              role="tab"
              aria-selected={index === active}
              aria-label={title}
              className={`concept-rail-item${index === active ? ' is-active' : ''}`}
              style={{ '--rail-color': concept.color } as React.CSSProperties}
              onClick={() => select(index)}
            >
              <span className="concept-rail-thumb">
                <Image src={`/images/concept-previews/${concept.slug}-1280.webp`} alt="" width={1280} height={800} unoptimized loading="eager" decoding="async" aria-hidden="true" />
              </span>
              <span className="concept-rail-name">{title}</span>
            </button>;
          })}
        </div>
      </div>
    </section>
  );
}

export default ConceptCarousel;
