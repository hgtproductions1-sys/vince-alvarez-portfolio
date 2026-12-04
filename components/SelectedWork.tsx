'use client';

import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, ArrowUpRight, Globe2, LayoutGrid, Play, Sparkles } from 'lucide-react';
import type { Project } from '@/lib/content';
import { matchesWorkFilter, workDetails, workFilters, WORK_REFERENCE_EVENT, type WorkFilter } from '@/lib/work-catalog';
import { ConceptBlueprintDrawer } from './ConceptBlueprintDrawer';
import { EditorialMediaFrame } from './EditorialMediaFrame';
import { useExperience } from './ExperienceProvider';
import { ContinuousText } from './motion/ContinuousText';
import { openShowreel, ShowreelPlayer } from './ShowreelPlayer';
import { WorkCatalog } from './WorkCatalog';
import { SciFiSectionHeader } from './immersive/SciFiSectionHeader';
import { SpatialChassisCard } from './spatial/SpatialChassisCard';
import { SciFiMedia } from './immersive/SciFiMedia';
import { ScrollKineticBand, ScrollLeadText } from './immersive/ScrollKineticBand';
import { HomepageConcepts } from './HomepageConcepts';

gsap.registerPlugin(Flip, ScrollTrigger);

const featuredConceptSlugs = ['aurel-house', 'northline', 'buddy-pantry', 'afterhours'] as const;

function ProductionCard({ project }: { project: Project }) {
  const { scope } = workDetails(project);
  return (
    <div className="immersive-project production-project" data-work-panel>
      <article className="production-monolith">
        <SpatialChassisCard variant="production">
          <EditorialMediaFrame
            className="immersive-project-image retina-project-image"
            project={project}
            sizes="(max-width: 1023px) 90vw, 670px"
            hardwareStatus={`Live production · ${project.category}`}
            shared
          />
          <div className="production-monolith-caption spatial-chassis__meta">
            <div className="immersive-project-copy">
              <div>
                <h3>
                  {project.externalUrl ? (
                    <a href={project.externalUrl} target="_blank" rel="noopener noreferrer" className="production-title-link" aria-label={`Visit ${project.title} live site in a new tab`}>
                      <span>{project.title}</span>
                      <ArrowUpRight size={20} aria-hidden="true" />
                    </a>
                  ) : (
                    <Link href={project.href} transitionTypes={['nav-forward']}>{project.title}</Link>
                  )}
                </h3>
                <p>{scope}.</p>
              </div>
            </div>
            <div className="production-actions">
              {project.externalUrl && (
                <a href={project.externalUrl} target="_blank" rel="noopener noreferrer" className="production-live-cta">
                  <Globe2 size={15} aria-hidden="true" />
                  <span>Visit live site</span>
                  <ArrowUpRight size={15} aria-hidden="true" />
                </a>
              )}
              <Link href={project.href} transitionTypes={['nav-forward']} className="catalog-case-link">
                <span>Inspect case study</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </SpatialChassisCard>
      </article>
    </div>
  );
}

function ConceptWorldsMonolith({ concepts, onInspect, onBrowseConcepts }: {
  concepts: Project[];
  onInspect: (project: Project, trigger: HTMLButtonElement) => void;
  onBrowseConcepts: () => void;
}) {
  const quickPicks = featuredConceptSlugs
    .map(slug => concepts.find(project => project.slug === slug))
    .filter((project): project is Project => Boolean(project));

  return (
    <div className="immersive-project production-project concept-worlds-panel" data-work-panel>
      <article className="production-monolith">
        <SpatialChassisCard variant="production" accentColor="167, 139, 250">
          <div className="immersive-project-image retina-project-image concept-worlds-viewport">
            <SciFiMedia
              src="/images/section-art/concept-deck-reel.webm"
              poster="/images/section-art/concept-deck-reel.webp"
              gifFallback="/images/section-art/concept-deck-reel.gif"
              alt="Montage of twelve interactive brand concept worlds"
              width={1280}
              height={720}
              className="concept-reel-media"
            />
            <span className="concept-worlds-badge">12 interactive concepts · Ready to adapt</span>
          </div>
          <div className="production-monolith-caption spatial-chassis__meta">
            <div className="immersive-project-copy">
              <div>
                <h3>12 Concept Worlds Ready to Adapt</h3>
                <p>Explore interactive prototypes across hospitality, retail, and AI apps—adaptable to your brand in 7–14 days.</p>
                <div className="concept-quick-pills" role="group" aria-label="Quick inspect featured concepts">
                  {quickPicks.map(concept => (
                    <button key={concept.slug} type="button" className="concept-quick-pill" onClick={event => onInspect(concept, event.currentTarget)}>
                      <span>{workDetails(concept).title}</span>
                      <ArrowUpRight size={12} aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="production-actions">
              <button type="button" className="production-live-cta" onClick={() => openShowreel()}>
                <Play size={14} aria-hidden="true" />
                <span>Watch showreel (0:42)</span>
              </button>
              <button type="button" className="catalog-case-link" onClick={onBrowseConcepts}>
                <Sparkles size={14} aria-hidden="true" />
                <span>Browse catalog (14)</span>
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        </SpatialChassisCard>
      </article>
    </div>
  );
}

export function SelectedWork({ projects }: { projects: Project[] }) {
  const [filter, setFilter] = useState<WorkFilter>('all');
  const [browsing, setBrowsing] = useState(false);
  const [inspected, setInspected] = useState<Project | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const snapshot = useRef<ReturnType<typeof Flip.getState> | null>(null);
  const mounted = useRef(false);
  const opener = useRef<HTMLButtonElement | null>(null);
  const pending = useRef<Project | null>(null);
  const { paused, reduced, galleryOpen, setGalleryOpen } = useExperience();
  const production = projects.filter(project => project.kind === 'live');
  const concepts = projects.filter(project => project.kind === 'concept');

  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return; }
    window.dispatchEvent(new CustomEvent('vince:work-filter'));
  }, [browsing]);

  useLayoutEffect(() => {
    const state = snapshot.current;
    snapshot.current = null;
    if (!state || !grid.current || reduced || paused) return;
    const animation = Flip.from(state, {
      targets: grid.current.querySelectorAll<HTMLElement>('[data-work-catalog-item]'),
      duration: .52,
      ease: 'power3.out',
      stagger: .025,
      absoluteOnLeave: true,
      onEnter: elements => gsap.fromTo(elements, { opacity: 0, scale: .97 }, {
        opacity: 1, scale: 1, duration: .36, ease: 'power2.out', clearProps: 'opacity,transform',
      }),
      onComplete: () => ScrollTrigger.refresh(),
    });
    return () => { animation.progress(1).kill(); };
  }, [filter, paused, reduced]);

  function choose(next: WorkFilter) {
    if (browsing && filter === next) return;
    if (grid.current && !paused && !reduced) {
      snapshot.current = Flip.getState(grid.current.querySelectorAll('[data-work-catalog-item]:not([hidden])'));
    }
    setFilter(next);
    setBrowsing(true);
  }

  function inspect(project: Project, trigger: HTMLButtonElement) {
    opener.current = trigger;
    setGalleryOpen(true);
    setInspected(project);
  }

  function sendReference(project: Project) {
    const target = document.getElementById('convergence') ?? document.getElementById('connect');
    if (!target) return;
    const url = new URL(location.href);
    url.searchParams.set('concept', project.slug);
    url.hash = target.id;
    history.pushState({ ...history.state }, '', url);
    window.dispatchEvent(new CustomEvent(WORK_REFERENCE_EVENT, { detail: project.slug }));
    const inset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const top = target.getBoundingClientRect().top + scrollY - inset;
    const smooth = !paused && !reduced && matchMedia('(pointer: fine)').matches;
    const unhandled = window.dispatchEvent(new CustomEvent('vince:scene-scroll', { cancelable: true, detail: { top, smooth } }));
    if (unhandled) target.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'instant' });
    document.getElementById('project-survey-heading')?.focus({ preventScroll: true });
  }

  function close(reference: Project | null) {
    pending.current = reference;
    setGalleryOpen(false);
    setInspected(null);
    if (!reference) opener.current?.focus({ preventScroll: true });
    opener.current = null;
  }

  useEffect(() => {
    if (inspected || galleryOpen || !pending.current) return;
    const reference = pending.current;
    pending.current = null;
    const frame = requestAnimationFrame(() => sendReference(reference));
    return () => cancelAnimationFrame(frame);
  }, [inspected, galleryOpen, paused, reduced]);

  const matches = projects.filter(project => matchesWorkFilter(project, filter)).length;

  return (
    <section id="work" className="immersive-work upgraded-work immersive-act" data-immersive-act="3" data-work-enhanced="false" data-work-filter={browsing ? 'concepts' : 'all'} data-work-mode={browsing ? 'catalog' : 'showcase'} aria-labelledby="work-heading">
      <span id="work-showcase" className="work-legacy-anchor" />
      <ScrollKineticBand
        chapterLabel="SYS.03 // PRODUCTION ARCHIVE"
        topLine="WORK THAT SHIPS · LIVE PLATFORMS · 12 CONCEPT WORLDS · READY IN 7–14 DAYS · "
        bottomLine="FITNESS VAULT · THE FACELESS PROMPTS · INTERACTIVE BLUEPRINTS · FIXED PRICE · "
        accent="indigo"
      />

      <div className="work-overview" data-work-pin data-section-stop>
        <header className="upgrade-work-intro">
          <SciFiSectionHeader chapter={3} />
          <h2 id="work-heading"><ContinuousText mode="heading" effect="mask-reveal-up" text="Work that ships" accessibleText="Work that ships" /></h2>
          <ScrollLeadText text="Two live production platforms and twelve interactive concept worlds ready to adapt in 7–14 days once scope and content are ready." />
        </header>

        <ul className="work-telemetry-strip" aria-label="Delivery summary">
          <li><strong>2–4 WK</strong><span>Launch</span></li>
          <li><strong>02</strong><span>Live platforms</span></li>
          <li><strong>12</strong><span>Concept worlds</span></li>
          <li><strong>FIXED</strong><span>Price scope</span></li>
        </ul>

        <div className="catalog-filter-row">
          <div className="work-filter-bar" role="group" aria-label="Filter project catalog">
            {workFilters.map(option => (
              <button key={option.id} type="button" aria-pressed={browsing && filter === option.id} onClick={() => choose(option.id)}>
                {browsing && filter === option.id && <motion.span className="work-filter-active" layoutId={reduced || paused ? undefined : 'work-filter-pill'} transition={{ type: 'spring', stiffness: 420, damping: 35 }} />}
                <span>{option.label}</span>
                {option.id === 'all' && <b>{projects.length}</b>}
                {option.id === 'live' && <b>{production.length}</b>}
              </button>
            ))}
          </div>
          <button type="button" className="work-showreel-pill" onClick={() => openShowreel()}>
            <Play size={13} aria-hidden="true" />
            <span>Watch 0:42 showreel</span>
          </button>
          {browsing && <button type="button" className="catalog-return" onClick={() => { setBrowsing(false); setFilter('all'); }}><LayoutGrid size={16} aria-hidden="true" /> Back to showcase</button>}
        </div>

        <p className="work-filter-status" role="status">{browsing ? `${matches} of ${projects.length} projects` : 'Scroll to glide across live platforms & concept worlds, or pick a filter for the full catalog.'}</p>

        {browsing ? <WorkCatalog projects={projects} filter={filter} gridRef={grid} onInspect={inspect} onAdapt={sendReference} /> : (
          <div className="production-work-group">
            <div className="production-content">
              <header className="production-section-heading"><h3>Selected production work</h3><span>Live personal projects</span></header>
              <div className="immersive-work-viewport" data-edge-free>
                <div className="immersive-work-track">
                  {production.map(project => <ProductionCard project={project} key={project.slug} />)}
                  <ConceptWorldsMonolith concepts={concepts} onInspect={inspect} onBrowseConcepts={() => choose('all')} />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {!browsing && <HomepageConcepts projects={concepts} onInspect={inspect} />}

      <ShowreelPlayer dialogOnly />
      {inspected && <ConceptBlueprintDrawer project={inspected} onComplete={close} />}
    </section>
  );
}
