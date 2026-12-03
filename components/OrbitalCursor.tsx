'use client';

import {useEffect, useRef} from 'react';
import {useMotionValue, useSpring} from 'motion/react';
import {useExperience} from './ExperienceProvider';

export function OrbitalCursor() {
  const ring = useRef<HTMLSpanElement>(null);
  const x = useMotionValue(-40);
  const y = useMotionValue(-40);
  const config = {stiffness: 340, damping: 28, mass: .32};
  const smoothX = useSpring(x, config);
  const smoothY = useSpring(y, config);
  const {paused, reduced, galleryOpen} = useExperience();

  useEffect(() => {
    const target = ring.current;
    if (!target || paused || reduced || galleryOpen || !matchMedia('(hover:hover) and (pointer:fine)').matches) return;
    const adjust = () => { target.style.translate = smoothX.get() + 'px ' + smoothY.get() + 'px'; };
    const offX = smoothX.on('change', adjust);
    const offY = smoothY.on('change', adjust);
    const hide = () => { target.dataset.visible = 'false'; };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || !(event.target instanceof Element)) return hide();
      const focus = event.target.closest('[data-immersive-portrait-anchor], [data-cursor]');
      if (!focus) return hide();
      if (target.dataset.visible !== 'true') {
        smoothX.jump(event.clientX);
        smoothY.jump(event.clientY);
      }
      x.set(event.clientX);
      y.set(event.clientY);
      target.dataset.visible = 'true';
    };
    document.addEventListener('pointermove', move, {passive: true});
    document.addEventListener('focusin', hide);
    window.addEventListener('blur', hide);
    window.addEventListener('scroll', hide, {passive: true});
    return () => {
      hide();
      offX(); offY();
      document.removeEventListener('pointermove', move);
      document.removeEventListener('focusin', hide);
      window.removeEventListener('blur', hide);
      window.removeEventListener('scroll', hide);
    };
  }, [galleryOpen, paused, reduced, smoothX, smoothY, x, y]);

  return <span className="orbital-cursor" ref={ring} aria-hidden="true" />;
}
