'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useExperience } from '../ExperienceProvider';

export function SciFiMedia({ src, poster = src.replace(/\.webm$/i, '.webp'), gifFallback: _gifFallback, alt, width, height, className }: {
  src: string; poster?: string; gifFallback?: string; alt: string; width: number; height: number; className?: string;
}) {
  const media = useRef<HTMLSpanElement>(null);
  const [inView, setInView] = useState(false);
  const [panelActive, setPanelActive] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const [playingSource, setPlayingSource] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const { paused, reduced, openingComplete, galleryOpen } = useExperience();

  useEffect(() => {
    const node = media.current;
    if (!node) return;
    const visibility = () => setTabVisible(!document.hidden);
    visibility();
    document.addEventListener('visibilitychange', visibility);
    const observer = new IntersectionObserver(([entry]) => setInView(entry.intersectionRatio >= .25), { threshold: .25 });
    observer.observe(node);
    const panel = node.closest<HTMLElement>('[data-corridor-card], [data-dossier-slide]');
    const panelObserver = panel && new MutationObserver(() => setPanelActive(!panel.inert));
    if (panel && panelObserver) {
      setPanelActive(!panel.inert);
      panelObserver.observe(panel, { attributeFilter: ['inert'] });
    }
    return () => {
      observer.disconnect();
      panelObserver?.disconnect();
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);

  const animated = inView && panelActive && tabVisible && openingComplete && !paused && !reduced && !galleryOpen;
  useEffect(() => {
    setPlaying(false);
    if (!animated) { setPlayingSource(null); return; }
    const timer = window.setTimeout(() => setPlayingSource(src), 220);
    return () => window.clearTimeout(timer);
  }, [animated, src]);

  const showVideo = animated && playingSource === src && failedSource !== src;

  return <span ref={media} className={`scifi-media ${className ?? ''}`} data-media-motion={animated && playing ? 'animated' : 'still'} data-media-source={src}
    style={{ '--media-aspect': `${width} / ${height}` } as CSSProperties}>
    <img key={poster} src={poster} alt={alt} width={width} height={height} loading="eager" fetchPriority="low" decoding="async" />
    {showVideo && <video key={src} aria-hidden="true" autoPlay muted playsInline loop preload="none"
      onPlaying={() => setPlaying(true)} onError={event => { if (event.target === event.currentTarget) { setPlaying(false); setFailedSource(src); } }}>
      <source src={src} type="video/webm" />
      <source src={src.replace(/\.webm$/i, '.mp4')} type="video/mp4" onError={() => { setPlaying(false); setFailedSource(src); }} />
    </video>}
  </span>;
}
