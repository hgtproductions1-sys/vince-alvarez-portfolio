'use client';

import dynamic from 'next/dynamic';
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useExperience } from './ExperienceProvider';
import { PortraitLoader } from './PortraitLoader';
import { reportPortraitPrepared } from '@/lib/homepage-readiness';
import { createPortraitBursts, registerPortraitBurst, type PortraitBurst } from '@/lib/portrait-burst-motion';

export type PortraitInput = {
  x: number; y: number; scroll: number;
  pointerX: number; pointerY: number;
  pointerActive: boolean; pointerDown: boolean;
  zoom: number; minX: number; maxX: number;
  manualUntil: number;
  bursts: PortraitBurst[]; burstIndex: number;
};
const PortraitCanvas = dynamic(() => import('./PortraitCanvas'), { ssr: false });

class PortraitBoundary extends Component<{ children: ReactNode; onFailure: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFailure(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export function PortraitStage() {
  const stage = useRef<HTMLDivElement>(null);
  const input = useRef<PortraitInput>({ x: 0, y: 0, scroll: 0, pointerX: 0, pointerY: 0, pointerActive: false, pointerDown: false, zoom: 100, minX: -2.3, maxX: 2.3, manualUntil: 0, bursts: createPortraitBursts(), burstIndex: 0 });
  const wake = useRef<(() => void) | null>(null);
  const [visible, setVisible] = useState(true);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [view, setView] = useState('');
  const [size, setSize] = useState({ width: 1, height: 1 });
  const { paused, reduced, galleryOpen, openingComplete } = useExperience();
  const enabled = !paused && !reduced && !failed && !galleryOpen;
  const onReady = useCallback(() => {
    setReady(true);
    reportPortraitPrepared();
  }, []);
  const onFailure = useCallback(() => {
    setFailed(true);
    setReady(false);
    reportPortraitPrepared();
  }, []);
  const onProgress = useCallback((value: number | null) => setProgress(value), []);

  useEffect(() => { if (!enabled) { setReady(false); setProgress(null); } }, [enabled]);
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const resize = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect;
      setSize({ width: Math.max(1, width), height: Math.max(1, height) });
      const box = element.getBoundingClientRect();
      const zoom = Math.max(1, Math.min(height / 5.4, width / 3.1));
      input.current.zoom = zoom;
      input.current.minX = (Math.max(0, box.left) - box.left - width / 2) / zoom;
      input.current.maxX = (Math.min(innerWidth, box.right) - box.left - width / 2) / zoom;
    });
    resize.observe(element);
    let inView = true;
    const update = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(entries => { inView = entries[0].isIntersecting; update(); }, { rootMargin: '40px' });
    observer.observe(element);
    document.addEventListener('visibilitychange', update);
    const scroll = () => {
      input.current.scroll = Math.max(0, Math.min(1, -element.getBoundingClientRect().top / innerHeight));
      if (inView && !document.hidden) wake.current?.();
    };
    scroll(); window.addEventListener('scroll', scroll, { passive: true });
    return () => { resize.disconnect(); observer.disconnect(); document.removeEventListener('visibilitychange', update); window.removeEventListener('scroll', scroll); };
  }, []);
  useEffect(() => {
    if (!enabled || !visible) {
      input.current.x = input.current.y = 0;
      input.current.pointerActive = input.current.pointerDown = false;
      return;
    }
    let pointer: { x: number; y: number } | null = null;
    const aim = () => {
      if (!pointer || !stage.current) return;
      const box = stage.current.getBoundingClientRect();
      const zoom = Math.max(1, Math.min(box.height / 5.4, box.width / 3.1));
      input.current.pointerX = (pointer.x - box.left - box.width / 2) / zoom;
      input.current.pointerY = (box.top + box.height / 2 - pointer.y) / zoom - input.current.scroll * .22;
      input.current.zoom = zoom;
      input.current.pointerActive = pointer.x >= box.left - 80 && pointer.x <= box.right + 80 && pointer.y >= box.top - 80 && pointer.y <= box.bottom + 80;
      wake.current?.();
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType && event.pointerType !== 'mouse') return;
      pointer = { x: event.clientX, y: event.clientY };
      aim();
    };
    const leave = () => { pointer = null; input.current.pointerActive = input.current.pointerDown = false; wake.current?.(); };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('resize', aim, { passive: true });
    window.addEventListener('scroll', aim, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    window.addEventListener('blur', leave);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('resize', aim);
      window.removeEventListener('scroll', aim);
      document.documentElement.removeEventListener('pointerleave', leave);
      window.removeEventListener('blur', leave);
    };
  }, [enabled, visible]);

  function turn(x: number, label: string) {
    input.current.x = x; input.current.y = 0;
    input.current.manualUntil = performance.now() + 4500;
    input.current.pointerActive = input.current.pointerDown = false;
    wake.current?.(); setView(`${label}. Following the star resumes shortly.`);
  }

  function guideStar(clientX: number, clientY: number) {
    const box = stage.current?.getBoundingClientRect();
    if (!box) return;
    const zoom = Math.max(1, Math.min(box.height / 5.4, box.width / 3.1));
    input.current.pointerX = (clientX - box.left - box.width / 2) / zoom;
    input.current.pointerY = (box.top + box.height / 2 - clientY) / zoom - input.current.scroll * .22;
    input.current.pointerActive = true;
    input.current.zoom = zoom;
    wake.current?.();
  }

  function scatterPortrait(clientX: number, clientY: number) {
    const box = stage.current?.getBoundingClientRect();
    if (!box) return;
    const zoom = Math.max(1, Math.min(box.height / 5.4, box.width / 3.1));
    const x = (clientX - box.left - box.width / 2) / zoom;
    const y = (box.top + box.height / 2 - clientY) / zoom - input.current.scroll * .22;
    const radius = Math.max(1.15, Math.min(2, Math.min(box.width, box.height) / zoom * .42));
    input.current.burstIndex = registerPortraitBurst(input.current.bursts, input.current.burstIndex, x, y, radius, performance.now() / 1000);
    wake.current?.();
  }

  return <div className={`portrait-stage-wrap${ready && enabled ? ' portrait-ready' : ''}${enabled && !ready ? ' portrait-preparing' : ''}${!enabled || !visible ? ' portrait-asleep' : ''}`}>
    <div className="portrait-stage" ref={stage} role={enabled && !ready ? 'group' : 'img'} aria-label={enabled ? 'A blank-faced clay bust made from soft surface dots follows a revolving star. Move close to guide the star. Click or tap the dots to scatter them.' : 'A still dot rendering of a stylized clay bust with a blank face.'}
      onPointerDown={event => { if (enabled) { input.current.pointerDown = true; input.current.manualUntil = 0; guideStar(event.clientX, event.clientY); scatterPortrait(event.clientX, event.clientY); event.currentTarget.setPointerCapture(event.pointerId); } }}
      onPointerMove={event => {
        if (input.current.pointerDown && enabled) guideStar(event.clientX, event.clientY);
      }}
      onPointerUp={event => { input.current.pointerDown = false; if (event.pointerType !== 'mouse') input.current.pointerActive = false; wake.current?.(); }} onPointerCancel={() => { input.current.pointerDown = input.current.pointerActive = false; wake.current?.(); }}>
      <img className="portrait-poster" src="/portrait/vince-dots.webp" width={800} height={900} alt="" fetchPriority="high" />
      {enabled && <PortraitBoundary onFailure={onFailure}><PortraitCanvas input={input} wake={wake} active={visible || !openingComplete} onReady={onReady} onFailure={onFailure} onProgress={onProgress} /></PortraitBoundary>}
      <div className="portrait-air" aria-hidden="true" />
      {enabled && !ready && <PortraitLoader width={size.width} height={size.height} progress={progress} />}
    </div>
    <div className="portrait-caption"><span className="portrait-hint">{!enabled ? 'A moment, held still.' : <><span className="pointer-hint">Move close to guide the star. Click the dots to scatter them.</span><span className="touch-hint">Drag to guide the star. Tap the dots to scatter them.</span></>}</span>
      {enabled && <div className="portrait-controls" role="group" aria-label="Portrait view"><button type="button" aria-label="Turn portrait left" onClick={() => turn(-.8, 'Looking left')}>←</button><button type="button" aria-label="Center portrait" onClick={() => turn(0, 'Facing forward')}>↺</button><button type="button" aria-label="Turn portrait right" onClick={() => turn(.8, 'Looking right')}>→</button></div>}
    </div>
    <span className="visually-hidden" role="status" aria-live="polite">{view}</span>
  </div>;
}
