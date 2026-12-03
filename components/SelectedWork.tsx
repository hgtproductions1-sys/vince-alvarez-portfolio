'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, ArrowUpRight, Globe2, LayoutGrid } from 'lucide-react';
import type { Project } from '@/lib/content';
import { matchesWorkFilter, workDetails, workFilters, WORK_REFERENCE_EVENT, type WorkFilter } from '@/lib/work-catalog';
import { EditorialMediaFrame } from './EditorialMediaFrame';
import { useExperience } from './ExperienceProvider';
import { HomepageConcepts } from './HomepageConcepts';
import { ContinuousText } from './motion/ContinuousText';
import { ShowreelPlayer } from './ShowreelPlayer';
import { SciFiSectionHeader } from './immersive/SciFiSectionHeader';
import { SpatialChassisCard } from './spatial/SpatialChassisCard';
import { SciFiMedia } from './immersive/SciFiMedia';

const ConceptBlueprintDrawer = dynamic(() => import('./ConceptBlueprintDrawer').then(module => module.ConceptBlueprintDrawer), { ssr: false });
const WorkCatalog = dynamic(() => import('./WorkCatalog').then(module => module.WorkCatalog), { ssr: false });

gsap.registerPlugin(Flip, ScrollTrigger);

const deliveryFacts = [
  { file: '01-delivery', label: 'Delivery', value: '2–4 weeks', description: 'A typical launch window for a focused build, agreed before the work starts.', width: 818 },
  { file: '02-sites-supported', label: 'Sites supported', value: '200+', description: 'WordPress sites maintained at Clientverge across content, updates and QA.', width: 816 },
  { file: '03-sites-shipped', label: 'Sites shipped', value: '50+', description: 'Websites created and configured from supplied requirements.', width: 818 },
  { file: '04-development-stack', label: 'Development stack', value: 'Next.js', description: 'React, TypeScript, Cloudflare Workers and WordPress in one toolkit.', width: 818 },
];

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
    const target = document.getElementById('connect');
    if (!target) return;
    const url = new URL(location.href);
    url.searchParams.set('concept', project.slug);
    url.hash = 'connect';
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

      <div className="work-overview" data-work-pin data-section-stop>
        <header className="upgrade-work-intro">
          <SciFiSectionHeader chapter={3} />
          <h2 id="work-heading"><ContinuousText mode="heading" effect="mask-reveal-up" text="Work that ships" accessibleText="Work that ships" /></h2>
          <p>Two live production builds and twelve website concepts ready to adapt for your brand. Focused adaptations typically take 7–14 days once the scope and content are ready.</p>
        </header>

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
          {browsing && <button type="button" className="catalog-return" onClick={() => { setBrowsing(false); setFilter('all'); }}><LayoutGrid size={16} aria-hidden="true" /> Back to showcase</button>}
        </div>

        <p className="work-filter-status" role="status">{browsing ? `${matches} of ${projects.length} projects` : 'Featured live builds. Choose a filter to browse the full catalog.'}</p>

        {browsing ? <WorkCatalog projects={projects} filter={filter} gridRef={grid} onInspect={inspect} onAdapt={sendReference} /> : (
          <div className="production-work-group">
            <div className="production-content">
              <header className="production-section-heading"><h3>Selected production work</h3><span>Live personal projects</span></header>
              <div className="immersive-work-viewport" data-edge-free>
                <div className="immersive-work-track">{production.map(project => <ProductionCard project={project} key={project.slug} />)}</div>
              </div>
              <div className="immersive-work-facts delivery-gif-facts" aria-label="Delivery facts">
                {deliveryFacts.map(fact => <figure className="work-fact work-fact-media" data-delivery-card key={fact.file}>
                  <SpatialChassisCard variant="delivery">
                    <div className="delivery-display spatial-chassis__viewport" data-delivery-media>
                      <SciFiMedia src={`/images/delivery/${fact.file}.webm`} gifFallback={`/images/delivery/${fact.file}.gif`}
                        alt="" width={fact.width} height={360} className="delivery-fact-gif" />
                    </div>
                  </SpatialChassisCard>
                  <figcaption className="sr-only">{fact.label}: {fact.value}. {fact.description}</figcaption>
                </figure>)}
              </div>
            </div>
          </div>
        )}
      </div>

      <HomepageConcepts projects={concepts} onInspect={inspect} />

      <div className="work-outro">
        <ShowreelPlayer />
        <details className="immersive-work-directory">
          <summary>Project directory <span aria-hidden="true">+</span></summary>
          <div>{projects.map(project => <Link href={project.href} key={project.slug} prefetch={false}><span>{workDetails(project).title}</span><small>{project.kind === 'concept' ? 'Fictional design exploration' : 'Live personal project'}</small><ArrowUpRight size={18} aria-hidden="true" /></Link>)}</div>
          <p>The concept websites use fictional sample data. Their bookings, orders, and inquiries stay in the demo.</p>
        </details>
      </div>

      {inspected && <ConceptBlueprintDrawer project={inspected} onComplete={close} />}
    </section>
  );
}
