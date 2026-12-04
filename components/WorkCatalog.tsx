'use client';

import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import type { Ref } from 'react';
import type { Project } from '@/lib/content';
import { matchesWorkFilter, workDetails, type WorkFilter } from '@/lib/work-catalog';
import { EditorialMediaFrame } from './EditorialMediaFrame';

export function WorkCatalog({ projects, filter, gridRef, onInspect, onAdapt }: {
  projects: Project[];
  filter: WorkFilter;
  gridRef: Ref<HTMLDivElement>;
  onInspect: (project: Project, button: HTMLButtonElement) => void;
  onAdapt: (project: Project) => void;
}) {
  return (
    <div className="work-catalog-scroll" data-lenis-prevent tabIndex={0} aria-label="Filtered project catalog">
      <div className="work-catalog-grid" ref={gridRef}>
        {projects.map(project => {
          const { title } = workDetails(project);
          const isLive = project.kind === 'live';
          const active = matchesWorkFilter(project, filter);
          return (
            <article className="work-catalog-card" key={project.slug} data-work-catalog-item data-flip-id={project.slug} hidden={!active}>
              <EditorialMediaFrame
                project={project}
                sizes="(max-width: 630px) 88vw, (max-width: 1000px) 43vw, 29vw"
                onInspect={isLive ? undefined : button => onInspect(project, button)}
                shared={isLive && active}
                catalog
              />
              <div className="catalog-card-body">
                <p className="catalog-card-type">{isLive ? 'Live production' : 'Concept website'}</p>
                <h3>
                  {isLive && project.externalUrl ? (
                    <a
                      href={project.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="catalog-title-link"
                      aria-label={`Visit ${title} live site in a new tab`}
                    >
                      <span>{title}</span>
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </a>
                  ) : title}
                </h3>
                <p>{project.category}</p>
                {isLive ? (
                  <div className="catalog-card-actions">
                    <Link href={project.href} transitionTypes={['nav-forward']} className="catalog-card-action">Inspect case study <ArrowUpRight size={16} aria-hidden="true" /></Link>
                    {project.externalUrl && (
                      <a href={project.externalUrl} target="_blank" rel="noopener noreferrer" className="catalog-card-action">Visit live site <ArrowUpRight size={16} aria-hidden="true" /></a>
                    )}
                  </div>
                ) : (
                  <button className="catalog-card-action" type="button" onClick={() => onAdapt(project)}>Adapt for my brand <ArrowUpRight size={16} aria-hidden="true" /></button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
