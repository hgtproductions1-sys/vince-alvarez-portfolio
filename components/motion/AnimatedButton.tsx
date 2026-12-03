'use client';

import { useEffect, useRef, type HTMLAttributes, type MouseEventHandler, type ReactNode } from 'react';
import gsap from 'gsap';
import { useExperience } from '../ExperienceProvider';
import { TextMotionRunner, textMotionContract } from './ContinuousText';

export type AnimatedButtonProps = Omit<HTMLAttributes<HTMLElement>, 'children' | 'onClick'> & {
  children?: string; label?: string; icon?: ReactNode; href?: string;
  variant?: 'primary' | 'secondary'; type?: 'button' | 'submit' | 'reset';
  motion?: 'ambient' | 'interaction';
  disabled?: boolean; onClick?: MouseEventHandler<HTMLElement>; target?: string; rel?: string;
  name?: string; value?: string; form?: string; download?: string | boolean;
};

/** Stable native control with one accessible label. */
export function AnimatedButton({ children, label, icon, href, variant = 'primary', type = 'button', motion = 'ambient', disabled = false, onClick, className = '', target, rel, name, value, form, download, ...attributes }: AnimatedButtonProps) {
  const text = label ?? children ?? 'Continue';
  const host = useRef<HTMLElement | null>(null), upper = useRef<HTMLSpanElement>(null), lower = useRef<HTMLSpanElement>(null);
  const { paused, reduced, openingComplete } = useExperience();
  useEffect(() => {
    const element = host.current, top = upper.current, bottom = lower.current;
    if (!element || !top || !bottom || motion !== 'ambient' || paused || reduced || !openingComplete || disabled) return;
    let inView = false, disposed = false;
    let interval: ReturnType<typeof setInterval> | undefined;
    let resetWave: (() => void) | undefined;

    const stopWave = () => {
      resetWave?.();
      resetWave = undefined;
    };
    const stop = () => {
      if (interval !== undefined) {
        clearInterval(interval);
        interval = undefined;
        delete element.dataset.buttonAmbient;
      }
      stopWave();
    };
    const wave = async () => {
      if (disposed || resetWave || !inView || document.hidden || element.contains(document.activeElement)) return;
      const runner = new TextMotionRunner();
      const topGlyphs = Array.from(top.children) as HTMLElement[];
      let bottomGlyphs: HTMLElement[] = [];
      resetWave = () => {
        runner.dispose();
        delete element.dataset.buttonWave;
        gsap.set([...topGlyphs, ...bottomGlyphs], { clearProps: 'transform,opacity,filter' });
      };
      const playback = textMotionContract('bottom-up-letters').exact.showcase.playback;
      try {
        element.dataset.buttonWave = 'exit';
        if (!(await runner.phase(topGlyphs, 'top-down-letters', 'exit'))) return;
        if (!(await runner.sleep(playback.micro_delay_ms))) return;
        element.dataset.buttonWave = 'enter';
        bottomGlyphs = Array.from(bottom.children) as HTMLElement[];
        if (!(await runner.phase(bottomGlyphs, 'bottom-up-letters', 'enter'))) return;
        await runner.sleep(playback.gap_ms);
      } finally {
        if (runner.active) stopWave();
      }
    };
    const update = () => {
      if (disposed || !inView || document.hidden || element.contains(document.activeElement)) { stop(); return; }
      if (interval !== undefined) return;
      element.dataset.buttonAmbient = 'true';
      interval = setInterval(() => { void wave(); }, 4500);
    };
    const enter = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      stopWave();
      void wave();
    };
    const leaveFocus = () => { queueMicrotask(update); };
    const observer = new IntersectionObserver(entries => { inView = entries[0].isIntersecting; update(); }, { rootMargin: '40px', threshold: .01 }); observer.observe(element);
    element.addEventListener('pointerenter', enter); element.addEventListener('focusin', stop); element.addEventListener('focusout', leaveFocus); document.addEventListener('visibilitychange', update);
    return () => {
      disposed = true;
      stop();
      observer.disconnect();
      element.removeEventListener('pointerenter', enter);
      element.removeEventListener('focusin', stop);
      element.removeEventListener('focusout', leaveFocus);
      document.removeEventListener('visibilitychange', update);
    };
  }, [text, motion, paused, reduced, openingComplete, disabled]);

  const glyphs = Array.from(text);
  const content = <>
    {motion === 'interaction' ? <span className="ab-label-stage ab-label-masked">
      <span className="ab-dual ab-dual-top">{text}</span>
      <span className="ab-dual ab-dual-bottom" aria-hidden="true">{text}</span>
    </span> : <>
      <span className="ab-surface-sweep" aria-hidden="true" />
      <span className="ab-border-beam" aria-hidden="true" />
      <span className="ab-label-stage" key={text}>
        <span className="ab-accessible">{text}</span>
        <span className="ab-reserve" aria-hidden="true">{glyphs.map((character, index) => <span key={index}>{character}</span>)}</span>
        <span className="ab-layer ab-upper" aria-hidden="true" ref={upper}>{glyphs.map((character, index) => <span key={index}>{character}</span>)}</span>
        <span className="ab-layer ab-lower" aria-hidden="true" ref={lower}>{glyphs.map((character, index) => <span key={index}>{character}</span>)}</span>
      </span>
    </>}
    {icon && <span className="ab-icon" aria-hidden="true">{icon}</span>}
  </>;
  const classes = `animated-button animated-button-${variant} ${className}`;
  if (href) return <a {...attributes} href={disabled ? undefined : href} target={target} rel={rel ?? (target === '_blank' ? 'noopener noreferrer' : undefined)} download={download} className={classes} data-button-motion={motion} aria-disabled={disabled || undefined} onClick={disabled ? event => event.preventDefault() : onClick as MouseEventHandler<HTMLAnchorElement>} ref={node => { host.current = node; }}>{content}</a>;
  return <button {...attributes} type={type} disabled={disabled} name={name} value={value} form={form} className={classes} data-button-motion={motion} onClick={onClick as MouseEventHandler<HTMLButtonElement>} ref={node => { host.current = node; }}>{content}</button>;
}
