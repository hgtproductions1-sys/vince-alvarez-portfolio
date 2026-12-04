'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { useExperience } from '../ExperienceProvider';

gsap.registerPlugin(ScrollTrigger, useGSAP);

type Props = {
  text: string;
  accessibleText?: string;
  id?: string;
  as?: 'h2' | 'h3';
  className?: string;
  accent?: 'cyan' | 'amber' | 'emerald';
};

export function InteractiveKineticHeading({
  text,
  accessibleText,
  id,
  as: Tag = 'h2',
  className = '',
  accent = 'cyan',
}: Props) {
  const hostRef = useRef<HTMLHeadingElement>(null);
  const { paused, reduced, openingComplete } = useExperience();
  const activeMotion = openingComplete && !paused && !reduced;

  useGSAP(() => {
    const host = hostRef.current;
    if (!host || !activeMotion) return;
    const chars = host.querySelectorAll<HTMLElement>('.kh-char');
    if (!chars.length) return;

    const slide = host.closest<HTMLElement>('[data-dossier-slide]');
    const slides = slide?.parentElement
      ? Array.from(slide.parentElement.querySelectorAll<HTMLElement>('[data-dossier-slide]'))
      : [];
    const slideIndex = slide ? slides.indexOf(slide) : -1;
    const isDesktop = matchMedia('(min-width: 1024px) and (min-height: 700px) and (hover: hover) and (pointer: fine)').matches;

    let played = false;
    const runReveal = () => {
      if (played) return;
      played = true;
      host.dataset.headingRevealed = 'true';
      return gsap.fromTo(
        chars,
        { x: -14, yPercent: 48, rotateX: -52, opacity: .05 },
        {
          x: 0,
          yPercent: 0,
          rotateX: 0,
          opacity: 1,
          stagger: .014,
          duration: .52,
          ease: 'power3.out',
          clearProps: 'opacity,transform',
        },
      );
    };

    if (slide && slideIndex > 0 && isDesktop && host.closest('[data-dossier-enhanced="true"]')) {
      let activeTween: gsap.core.Tween | undefined;
      if (slide.dataset.dossierActive === 'true') activeTween = runReveal();
      const observer = new MutationObserver(() => {
        if (slide.dataset.dossierActive === 'true') {
          activeTween = runReveal();
          observer.disconnect();
        }
      });
      observer.observe(slide, { attributes: true, attributeFilter: ['data-dossier-active'] });
      return () => {
        observer.disconnect();
        activeTween?.kill();
      };
    }

    const tween = gsap.fromTo(
      chars,
      { x: -14, yPercent: 48, rotateX: -52, opacity: .05 },
      {
        x: 0,
        yPercent: 0,
        rotateX: 0,
        opacity: 1,
        stagger: .014,
        duration: .52,
        ease: 'power3.out',
        clearProps: 'opacity,transform',
        scrollTrigger: {
          trigger: host,
          start: 'top 90%',
          once: true,
          onEnter: () => { host.dataset.headingRevealed = 'true'; },
        },
      },
    );
    return () => { tween.kill(); };
  }, { scope: hostRef, dependencies: [activeMotion, text], revertOnUpdate: true });

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !activeMotion) return;
    const fine = matchMedia('(hover: hover) and (pointer: fine)');
    if (!fine.matches || document.querySelector('[data-3d-quality="software"]')) return;

    const chars = Array.from(host.querySelectorAll<HTMLElement>('.kh-char'));
    if (!chars.length) return;

    const scopeNode = host.closest<HTMLElement>('[data-story-stage]') ?? host;
    const centers: { x: number; y: number }[] = chars.map(() => ({ x: 0, y: 0 }));
    let dirty = true;
    let frame = 0;
    let hovering = false;
    let pointerX = 0;
    let pointerY = 0;
    let currentStrength = 0;
    let targetStrength = 0;

    const measure = () => {
      dirty = false;
      for (let i = 0; i < chars.length; i++) {
        const rect = chars[i].getBoundingClientRect();
        centers[i] = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      }
    };

    const clearStyles = () => {
      for (const ch of chars) {
        ch.style.transform = '';
        ch.style.fontVariationSettings = '';
        ch.style.color = '';
        ch.style.textShadow = '';
      }
    };

    const radius = 150;
    const glowHex = accent === 'amber'
      ? 'rgba(245, 158, 11, 0.55)'
      : accent === 'emerald'
        ? 'rgba(52, 211, 153, 0.55)'
        : 'rgba(56, 189, 248, 0.6)';

    const render = () => {
      frame = 0;
      currentStrength += (targetStrength - currentStrength) * (hovering ? .24 : .16);
      if (currentStrength < .01 && !hovering) {
        currentStrength = 0;
        clearStyles();
        return;
      }

      for (let i = 0; i < chars.length; i++) {
        const dx = centers[i].x - pointerX;
        const dy = centers[i].y - pointerY;
        const dist = Math.hypot(dx, dy);
        const ch = chars[i];
        if (dist >= radius) {
          if (ch.style.transform) {
            ch.style.transform = '';
            ch.style.fontVariationSettings = '';
            ch.style.color = '';
            ch.style.textShadow = '';
          }
          continue;
        }
        const falloff = Math.pow(1 - dist / radius, 1.55) * currentStrength;
        const shiftX = (dx * .055 * falloff).toFixed(2);
        const liftY = (-6.5 * falloff).toFixed(2);
        const popZ = (14 * falloff).toFixed(2);
        const rotY = Math.max(-14, Math.min(14, dx * .09 * falloff)).toFixed(2);
        const weight = Math.round(520 + 270 * falloff);
        ch.style.transform = `translate3d(${shiftX}px, ${liftY}px, ${popZ}px) rotateY(${rotY}deg)`;
        ch.style.fontVariationSettings = `"wght" ${weight}`;
        ch.style.color = falloff > .38 ? '#ffffff' : '';
        ch.style.textShadow = falloff > .22 ? `0 0 ${Math.round(16 * falloff)}px ${glowHex}` : '';
      }

      if (hovering || currentStrength > .01) frame = requestAnimationFrame(render);
    };

    const startLoop = () => {
      if (!frame) frame = requestAnimationFrame(render);
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      if (dirty) measure();
      pointerX = event.clientX;
      pointerY = event.clientY;
      hovering = true;
      targetStrength = 1;
      startLoop();
    };

    const onLeave = () => {
      hovering = false;
      targetStrength = 0;
      startLoop();
    };

    const invalidateCenters = () => { dirty = true; };

    scopeNode.addEventListener('pointermove', onMove, { passive: true });
    scopeNode.addEventListener('pointerleave', onLeave, { passive: true });
    window.addEventListener('scroll', invalidateCenters, { passive: true });
    window.addEventListener('resize', invalidateCenters);

    return () => {
      cancelAnimationFrame(frame);
      scopeNode.removeEventListener('pointermove', onMove);
      scopeNode.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('scroll', invalidateCenters);
      window.removeEventListener('resize', invalidateCenters);
      clearStyles();
    };
  }, [activeMotion, accent, text]);

  const lines = text.split('\n');

  return (
    <Tag id={id} ref={hostRef} className={`kh-host kh-accent-${accent} ${className}`} data-kinetic-heading={accent}>
      <span className="sr-only">{accessibleText ?? text.replace(/\n/g, ' ')}</span>
      <span className="kh-visual" aria-hidden="true">
        {lines.map((line, lineIndex) => (
          <span className="kh-line" key={lineIndex}>
            {line.split(/(\s+)/).map((token, tokenIndex) => {
              if (!token) return null;
              if (/^\s+$/.test(token)) return ' ';
              return (
                <span className="kh-word" key={`${lineIndex}-${tokenIndex}`}>
                  {Array.from(token).map((character, charIndex) => (
                    <span className="kh-char" key={`${lineIndex}-${tokenIndex}-${charIndex}`}>{character}</span>
                  ))}
                </span>
              );
            })}
            {lineIndex < lines.length - 1 && <br />}
          </span>
        ))}
      </span>
    </Tag>
  );
}
