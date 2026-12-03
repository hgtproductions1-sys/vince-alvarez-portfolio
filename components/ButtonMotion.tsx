'use client';

import { useEffect } from 'react';
import { useExperience } from './ExperienceProvider';

const CONTROLS = '.button, .button-secondary, .hero-actions a, .portrait-controls button, .deck-arrows button, .deck-open, .service-row a, .sound-toggle';

export function ButtonMotion() {
  const { paused, reduced } = useExperience();

  useEffect(() => {
    if (paused || reduced || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    let control: HTMLElement | null = null;
    let bounds: DOMRect | null = null;
    let frame = 0;
    let pointerX = 0;
    let pointerY = 0;
    const enhanced = new Set<HTMLElement>();

    const reset = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      if (control) {
        control.style.setProperty('--button-x', '0px');
        control.style.setProperty('--button-y', '0px');
        control.style.setProperty('--button-rx', '0deg');
        control.style.setProperty('--button-ry', '0deg');
        control.removeAttribute('data-button-active');
      }
      control = null;
      bounds = null;
    };
    const draw = () => {
      frame = 0;
      if (!control || !bounds) return;
      const x = Math.max(-1, Math.min(1, (pointerX - bounds.left) / bounds.width * 2 - 1));
      const y = Math.max(-1, Math.min(1, (pointerY - bounds.top) / bounds.height * 2 - 1));
      control.style.setProperty('--button-x', `${x * 8}px`);
      control.style.setProperty('--button-y', `${y * 6}px`);
      control.style.setProperty('--button-rx', `${-y * 5}deg`);
      control.style.setProperty('--button-ry', `${x * 7}deg`);
      control.style.setProperty('--button-light', `${(x + 1) * 50}%`);
    };
    const move = (event: PointerEvent) => {
      if (!control || event.pointerType !== 'mouse') return;
      pointerX = event.clientX;
      pointerY = event.clientY;
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const over = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || !(event.target instanceof Element)) return;
      const next = event.target.closest<HTMLElement>(CONTROLS);
      if (next === control) return;
      reset();
      if (!next || next.matches(':disabled')) return;
      control = next;
      bounds = next.getBoundingClientRect();
      next.dataset.buttonDepth = '';
      next.dataset.buttonActive = '';
      enhanced.add(next);
      move(event);
    };
    const out = (event: PointerEvent) => {
      if (control && !(event.relatedTarget instanceof Node && control.contains(event.relatedTarget))) reset();
    };
    document.addEventListener('pointerover', over, { passive: true });
    document.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerout', out, { passive: true });
    window.addEventListener('scroll', reset, { passive: true });
    window.addEventListener('blur', reset);
    return () => {
      reset();
      for (const element of enhanced) {
        element.removeAttribute('data-button-depth');
        for (const key of ['x', 'y', 'rx', 'ry', 'light']) element.style.removeProperty(`--button-${key}`);
      }
      document.removeEventListener('pointerover', over);
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerout', out);
      window.removeEventListener('scroll', reset);
      window.removeEventListener('blur', reset);
    };
  }, [paused, reduced]);

  return null;
}
