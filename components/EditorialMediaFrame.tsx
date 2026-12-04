'use client';

import Image from 'next/image';
import Link from 'next/link';
import { createPortal } from 'react-dom';
import { useEffect, useRef, useState, ViewTransition, type PointerEvent } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight, Pause, Play, X } from 'lucide-react';
import type { Project } from '@/lib/content';
import { workDetails } from '@/lib/work-catalog';
import { useExperience } from './ExperienceProvider';

gsap.registerPlugin(ScrollTrigger);

type Props = {
  project: Project;
  sizes: string;
  className?: string;
  onInspect?: (button: HTMLButtonElement) => void;
  editorial?: boolean;
  shared?: boolean;
  drawer?: boolean;
  catalog?: boolean;
  hardwareStatus?: string;
};

export function EditorialMediaFrame({ project, sizes, className = '', onInspect, editorial, shared, drawer, catalog, hardwareStatus }: Props) {
  const { title, poster, thumbnail } = workDetails(project);
  const { paused, reduced, openingComplete, galleryOpen, setGalleryOpen } = useExperience();
  const [prepared, setPrepared] = useState(false);
  const [manual, setManual] = useState(false);
  const [hover, setHover] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [previewFormat, setPreviewFormat] = useState<'webm' | 'mp4'>('webm');
  const [unavailable, setUnavailable] = useState(() => project.kind === 'concept');
  const [dialogContainer, setDialogContainer] = useState<HTMLElement | null>(null);
  const outer = useRef<HTMLDivElement>(null);
  const mask = useRef<HTMLSpanElement>(null);
  const parallax = useRef<HTMLSpanElement>(null);
  const optics = useRef<HTMLSpanElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const previewDialog = useRef<HTMLDialogElement>(null);
  const previewOpener = useRef<HTMLButtonElement>(null);
  const pointerFrame = useRef(0);
  const moving = openingComplete && !paused && !reduced && !galleryOpen;
  const requested = !unavailable && (!galleryOpen || drawer || hardwareStatus) && (manual || (hover && moving));

  useEffect(() => {
    const element = outer.current;
    if (!element || !editorial || !moving) return;
    const context = gsap.context(() => {
      const desktop = gsap.matchMedia();
      desktop.add('(min-width: 1024px) and (min-height: 700px) and (hover: hover) and (pointer: fine)', () => {
        gsap.fromTo(mask.current, { clipPath: 'inset(14% 0% round 12px)' }, {
          clipPath: 'inset(0% 0% round 12px)', ease: 'none',
          scrollTrigger: { trigger: element, start: 'top 88%', end: 'top 35%', scrub: .6 },
        });
        gsap.fromTo(optics.current, { scale: 1.12 }, {
          scale: 1, ease: 'none',
          scrollTrigger: { trigger: element, start: 'top 88%', end: 'top 35%', scrub: .6 },
        });
        gsap.fromTo(parallax.current, { yPercent: -7 }, {
          yPercent: 7, ease: 'none',
          scrollTrigger: { trigger: element, start: 'top bottom', end: 'bottom top', scrub: true },
        });
      });
      return () => desktop.revert();
    }, element);
    return () => context.revert();
  }, [editorial, moving]);

  useEffect(() => {
    const element = outer.current;
    if (!element || !prepared) return;
    const visibility = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) { setManual(false); setHover(false); }
    }, { threshold: 0.05 });
    visibility.observe(element);
    return () => visibility.disconnect();
  }, [prepared]);

  useEffect(() => {
    const media = video.current;
    if (!media || !prepared) return;
    function sync() {
      if (!media) return;
      if (requested && !document.hidden) void media.play().catch(() => {});
      else media.pause();
    }
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, [prepared, previewFormat, requested]);

  useEffect(() => {
    if (!playing) return;
    window.dispatchEvent(new CustomEvent('vince:preview-playback', { detail: { playing: true } }));
    return () => { window.dispatchEvent(new CustomEvent('vince:preview-playback', { detail: { playing: false } })); };
  }, [playing]);

  useEffect(() => () => cancelAnimationFrame(pointerFrame.current), []);
  useEffect(() => {
    if (hardwareStatus) setDialogContainer(document.body);
  }, [hardwareStatus]);
  useEffect(() => {
    const modal = previewDialog.current;
    return () => { if (modal?.open) setGalleryOpen(false); };
  }, [dialogContainer, setGalleryOpen]);

  function briefHighlight(event: PointerEvent<HTMLDivElement>) {
    if (!moving || event.pointerType !== 'mouse' || pointerFrame.current) return;
    const element = event.currentTarget;
    const { clientX, clientY } = event;
    pointerFrame.current = requestAnimationFrame(() => {
      const bounds = element.getBoundingClientRect();
      element.style.setProperty('--mx', `${clientX - bounds.left}px`);
      element.style.setProperty('--my', `${clientY - bounds.top}px`);
      pointerFrame.current = 0;
    });
  }

  const image = <Image src={catalog ? thumbnail : poster} alt={`${title} website preview`} fill quality={82} sizes={sizes} loading={hardwareStatus || drawer || catalog ? 'eager' : 'lazy'} fetchPriority={hardwareStatus ? 'low' : undefined} unoptimized={Boolean(hardwareStatus || drawer || catalog)} />;
  const previewVideo = prepared && !unavailable && <video
    key={previewFormat}
    ref={video}
    src={`/video/previews/${project.slug}.${previewFormat}`}
    className={hardwareStatus ? 'production-preview-video' : 'editorial-media-video'}
    data-playing={playing && requested}
    aria-hidden={hardwareStatus ? undefined : true}
    aria-label={hardwareStatus ? `${title} preview video` : undefined}
    muted
    loop
    playsInline
    controls={Boolean(hardwareStatus)}
    disablePictureInPicture
    preload="none"
    onPlaying={() => setPlaying(true)}
    onPause={() => setPlaying(false)}
    onError={() => {
      setPlaying(false);
      if (previewFormat === 'webm') setPreviewFormat('mp4');
      else setUnavailable(true);
    }}
  />;
  const media = <span className="editorial-media-mask" ref={mask}>
    <span className="editorial-media-parallax" ref={parallax}>
      <span className="editorial-media-optics" ref={optics}>
        {shared ? <ViewTransition name={`work-hero-${project.slug}`} share="work-morph" default="none"><span className="editorial-media-poster">{image}</span></ViewTransition> : image}
        {!hardwareStatus && previewVideo}
      </span>
    </span>
  </span>;

  const previewControl = !unavailable && (
    <button type="button" className="editorial-preview-control" aria-label={`${requested ? 'Pause' : 'Play'} ${title} preview`} onClick={() => {
      setPrepared(true);
      setManual(!requested);
      if (requested) setHover(false);
    }}>
      {requested ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
      <span>{requested ? 'Pause' : 'Preview'}</span>
    </button>
  );

  if (hardwareStatus) {
    const host = project.externalUrl && new URL(project.externalUrl).hostname.replace(/^www\./, '');
    const titleId = `production-preview-title-${project.slug}`;
    return <div className="production-display" ref={outer}>
      <div className="production-display-strip">
        <span className="immersive-meta"><span className="immersive-meta-text">{hardwareStatus}</span></span>
        <div className="production-strip-controls">
          {project.externalUrl && host && (
            <a
              href={project.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="production-domain-pill"
              aria-label={`Visit ${host} in a new tab`}
            >
              <span>{host}</span>
              <ArrowUpRight size={13} aria-hidden="true" />
            </a>
          )}
          <button type="button" ref={previewOpener} className="editorial-preview-control" aria-haspopup="dialog"
            disabled={!dialogContainer} aria-label={`Play ${title} preview`} onClick={() => {
              previewDialog.current?.showModal();
              setGalleryOpen(true);
              setPrepared(true);
              setManual(true);
            }}>
            <Play size={14} aria-hidden="true" /><span>Motion</span>
          </button>
        </div>
      </div>
      <div className={`editorial-media spatial-chassis__viewport ${className}`}>
        {project.externalUrl ? <a href={project.externalUrl} target="_blank" rel="noopener noreferrer" className="editorial-media-link production-live-preview"
          data-production-preview data-cursor="VISIT SITE" aria-label={`Visit ${title} live website (${host}) in a new tab`}>
          {media}
          <span className="production-live-affordance" aria-hidden="true">
            <span><b>Launch live site</b><small>{host}</small></span>
            <ArrowUpRight size={16} />
          </span>
        </a> : <Link href={project.href} className="editorial-media-link" aria-label={`Open ${title} case study`} transitionTypes={['nav-forward']}>{media}</Link>}
      </div>
      {dialogContainer && createPortal(<dialog ref={previewDialog} className="production-preview-dialog" aria-labelledby={titleId}
        onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
        onClose={() => {
          video.current?.pause();
          setManual(false);
          setGalleryOpen(false);
          previewOpener.current?.focus({ preventScroll: true });
        }}>
        <div className="production-preview-panel">
          <header>
            <h3 id={titleId}>{title} preview</h3>
            <button type="button" onClick={() => previewDialog.current?.close()} aria-label="Close preview"><X size={20} aria-hidden="true" /></button>
          </header>
          {previewVideo}
          {unavailable && <p>Preview unavailable. <a href={project.externalUrl ?? project.href}>Open {title}</a></p>}
        </div>
      </dialog>, dialogContainer)}
    </div>;
  }

  return (
    <div
      className={`editorial-media ${className}`}
      data-editorial={Boolean(editorial)}
      data-preview-active={playing && requested}
      ref={outer}
      onPointerMove={briefHighlight}
      onPointerEnter={event => {
        if (drawer || !moving || event.pointerType !== 'mouse' || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
        setPrepared(true);
        setHover(true);
      }}
      onPointerLeave={event => {
        setHover(false);
        cancelAnimationFrame(pointerFrame.current);
        pointerFrame.current = 0;
        event.currentTarget.style.removeProperty('--mx');
        event.currentTarget.style.removeProperty('--my');
      }}
    >
      {drawer ? media : onInspect ? (
        <button type="button" className="editorial-media-link" data-cursor="INSPECT" aria-label={`Inspect ${title}`} onClick={event => onInspect(event.currentTarget)}>
          {media}<span className="project-open-mark"><ArrowUpRight size={18} aria-hidden="true" /></span>
        </button>
      ) : project.kind === 'live' && project.externalUrl ? (
        <a href={project.externalUrl} target="_blank" rel="noopener noreferrer" className="editorial-media-link" data-cursor="VISIT SITE" aria-label={`Visit ${title} live site in a new tab`}>
          {media}<span className="project-open-mark"><ArrowUpRight size={20} aria-hidden="true" /></span>
        </a>
      ) : (
        <Link href={project.href} className="editorial-media-link" data-cursor="VIEW BUILD" aria-label={`Open ${title} case study`} transitionTypes={['nav-forward']}>
          {media}<span className="project-open-mark"><ArrowUpRight size={20} aria-hidden="true" /></span>
        </Link>
      )}
      {previewControl}
    </div>
  );
}
