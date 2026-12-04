'use client';

import { useEffect, useRef, useState } from 'react';
import { chapters, type Chapter } from '@/lib/chapters';
import { useExperience } from '../ExperienceProvider';

const SCRAMBLE_GLYPHS = '01X//ΔΣΞ#';

export function TelemetryDecodeText({ text }: { text: string }) {
  const hostRef = useRef<HTMLSpanElement>(null);
  const [rendered, setRendered] = useState(text);
  const { paused, reduced, openingComplete } = useExperience();

  useEffect(() => {
    setRendered(text);
    const node = hostRef.current;
    if (!node || paused || reduced || !openingComplete) return;

    let frame = 0;
    let started = false;
    let observer: IntersectionObserver | null = null;
    let slideObserver: MutationObserver | null = null;

    const playDecode = () => {
      if (started) return;
      started = true;
      const startTime = performance.now();
      const durationMs = 440;
      const len = text.length;

      const tick = (now: number) => {
        const progress = Math.min(1, (now - startTime) / durationMs);
        if (progress >= 1) {
          setRendered(text);
          frame = 0;
          return;
        }
        const resolvedCount = Math.floor(progress * len);
        let out = '';
        for (let i = 0; i < len; i++) {
          const ch = text[i];
          if (i < resolvedCount || ch === ' ' || ch === '.' || ch === '/' || ch === '·' || ch === ':') {
            out += ch;
          } else {
            const idx = (i * 7 + Math.floor(now / 38)) % SCRAMBLE_GLYPHS.length;
            out += SCRAMBLE_GLYPHS[idx];
          }
        }
        setRendered(out);
        frame = requestAnimationFrame(tick);
      };

      frame = requestAnimationFrame(tick);
    };

    const slide = node.closest<HTMLElement>('[data-dossier-slide]');
    const slides = slide?.parentElement
      ? Array.from(slide.parentElement.querySelectorAll<HTMLElement>('[data-dossier-slide]'))
      : [];
    const slideIndex = slide ? slides.indexOf(slide) : -1;

    if (slide && slideIndex > 0 && slide.closest('[data-dossier-enhanced="true"]')) {
      if (slide.dataset.dossierActive === 'true') playDecode();
      slideObserver = new MutationObserver(() => {
        if (slide.dataset.dossierActive === 'true') playDecode();
      });
      slideObserver.observe(slide, { attributes: true, attributeFilter: ['data-dossier-active'] });
    } else {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            playDecode();
            observer?.disconnect();
          }
        },
        { threshold: 0.2 },
      );
      observer.observe(node);
    }

    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      slideObserver?.disconnect();
    };
  }, [text, paused, reduced, openingComplete]);

  return (
    <span ref={hostRef} className="telemetry-decode">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{rendered}</span>
    </span>
  );
}

export function SciFiSectionHeader({ chapter, context }: { chapter: Chapter; context?: string }) {
  const { number, label, coordinates } = chapters[chapter];
  return (
    <p className="sci-fi-section-header">
      <span>
        <i className="sci-fi-reticle" aria-hidden="true" />
        <i aria-hidden="true">[{number}]</i> {label}
      </span>
      {context ? (
        <span className="sci-fi-section-context">
          <TelemetryDecodeText text={context} />
        </span>
      ) : (
        <span className="sci-fi-coordinate" aria-hidden="true">
          <TelemetryDecodeText text={`SYS.${number} // ${coordinates}`} />
        </span>
      )}
    </p>
  );
}
