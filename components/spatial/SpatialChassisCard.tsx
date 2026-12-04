'use client';

import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { useSceneEffectsStore } from '@/lib/useSceneEffectsStore';

const tiltByVariant = {
  capability: 4.2,
  delivery: 4,
  production: 4.8,
  concept: 3.6,
  module: 3,
  console: 1.5,
} as const;
const tiltProperties = ['--chassis-rx', '--chassis-ry', '--chassis-x', '--chassis-y'] as const;

type Props = {
  variant: keyof typeof tiltByVariant;
  children: ReactNode;
  accentColor?: string;
  className?: string;
  disableTilt?: boolean;
  maxTilt?: number;
};

export function SpatialChassisCard({
  variant, children, accentColor = '56, 189, 248', className, disableTilt, maxTilt = tiltByVariant[variant],
}: Props) {
  const anchor = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const { motionEnabled, scenePaused } = useSceneEffectsStore();

  useEffect(() => {
    if (!anchor.current || !face.current || !motionEnabled || scenePaused || disableTilt) return;
    const element = anchor.current;
    const surface = face.current;
    const pointer = matchMedia('(hover: hover) and (pointer: fine)');
    const editable = 'input:not([type="radio"]):not([type="checkbox"]), textarea, select';
    const neutral = { rx: 0, ry: 0, x: 50, y: 18 };
    const target = { ...neutral };
    const current = { ...neutral };
    let frame = 0;
    let last = 0;
    let focused = variant === 'console' && element.contains(document.activeElement)
      && Boolean(document.activeElement?.matches(editable));

    function step(now: number) {
      const dt = last ? Math.min((now - last) / 1000, .08) : 1 / 60;
      last = now;
      const blend = 1 - Math.exp(-15 * dt);
      current.rx += (target.rx - current.rx) * blend;
      current.ry += (target.ry - current.ry) * blend;
      current.x += (target.x - current.x) * blend;
      current.y += (target.y - current.y) * blend;
      const settled = Math.abs(target.rx - current.rx) + Math.abs(target.ry - current.ry)
        + Math.abs(target.x - current.x) + Math.abs(target.y - current.y) < .03;
      if (settled) Object.assign(current, target);
      surface.style.setProperty('--chassis-rx', `${current.rx.toFixed(3)}deg`);
      surface.style.setProperty('--chassis-ry', `${current.ry.toFixed(3)}deg`);
      surface.style.setProperty('--chassis-x', `${current.x.toFixed(2)}%`);
      surface.style.setProperty('--chassis-y', `${current.y.toFixed(2)}%`);
      if (settled) {
        frame = 0;
        last = 0;
        if (!target.rx && !target.ry) delete element.dataset.chassisTilting;
      } else frame = requestAnimationFrame(step);
    }

    function requestStep() {
      if (!frame) frame = requestAnimationFrame(step);
    }

    function reset() {
      Object.assign(target, neutral);
      requestStep();
    }

    function move(event: PointerEvent) {
      if (!pointer.matches || event.pointerType !== 'mouse' || focused || document.querySelector('[data-3d-quality="software"]')) return;
      const rect = element.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      target.x = Math.min(100, Math.max(0, (event.clientX - rect.left) * 100 / rect.width));
      target.y = Math.min(100, Math.max(0, (event.clientY - rect.top) * 100 / rect.height));
      target.rx = (1 - target.y * .02) * maxTilt;
      target.ry = (target.x * .02 - 1) * maxTilt;
      element.dataset.chassisTilting = '';
      requestStep();
    }

    function focus(event: FocusEvent) {
      if (!(event.target instanceof Element) || !event.target.matches(editable)) return;
      focused = true;
      element.dataset.chassisFocusLock = '';
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      Object.assign(target, neutral);
      Object.assign(current, neutral);
      delete element.dataset.chassisTilting;
      for (const property of tiltProperties) surface.style.removeProperty(property);
    }

    function blur(event: FocusEvent) {
      focused = event.relatedTarget instanceof Element && element.contains(event.relatedTarget)
        && event.relatedTarget.matches(editable);
      if (!focused) delete element.dataset.chassisFocusLock;
    }

    element.addEventListener('pointermove', move, { passive: true });
    element.addEventListener('pointerleave', reset, { passive: true });
    if (variant === 'console') {
      element.addEventListener('focusin', focus);
      element.addEventListener('focusout', blur);
    }
    pointer.addEventListener('change', reset);

    return () => {
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerleave', reset);
      element.removeEventListener('focusin', focus);
      element.removeEventListener('focusout', blur);
      pointer.removeEventListener('change', reset);
      cancelAnimationFrame(frame);
      delete element.dataset.chassisTilting;
      delete element.dataset.chassisFocusLock;
      for (const property of tiltProperties) {
        surface.style.removeProperty(property);
      }
    };
  }, [variant, motionEnabled, scenePaused, disableTilt, maxTilt]);

  return (
    <div
      ref={anchor}
      className={`spatial-chassis spatial-chassis--${variant}${className ? ` ${className}` : ''}`}
      data-spatial-chassis={variant}
      style={{ '--chassis-accent': accentColor } as CSSProperties}
    >
      <div ref={face} className="spatial-chassis__face">
        <div aria-hidden="true" className="spatial-chassis__slab" />
        <div className="spatial-chassis__body">{children}</div>
        <div aria-hidden="true" className="spatial-chassis__rim" />
      </div>
    </div>
  );
}
