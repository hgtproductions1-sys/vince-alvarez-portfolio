'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useSceneEffectsStore } from '@/lib/useSceneEffectsStore';
import { failHeroPreparation } from '@/lib/useHeroReadinessStore';
import './orbital-host.css';

const SceneCanvas = dynamic(() => import('./SceneCanvas').then(module => module.SceneCanvas), { ssr: false });

export function OrbitalCanvasHost() {
  const pathname = usePathname();
  const view = pathname === '/' ? 'home' : /^\/work\/[^/]+\/?$/.test(pathname) ? 'case' : 'idle';
  const { motionEnabled, reduced } = useSceneEffectsStore();
  const [supported, setSupported] = useState<boolean | null>(null);

  useEffect(() => {
    // The bootstrap already checked motion preferences before React hydrates.
    const openingHero = view === 'home' && document.documentElement.dataset.opening === 'pending'
      && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (view === 'idle' || (!motionEnabled && !openingHero) || supported !== null) return;
    let idle = 0;
    const prepare = () => {
      const canvas = document.createElement('canvas');
      const gl =
        canvas.getContext('webgl2', { powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true }) ??
        canvas.getContext('webgl2', { powerPreference: 'high-performance' }) ??
        canvas.getContext('webgl2');
      if (!gl) {
        document.documentElement.dataset.immersiveScene = 'fallback';
        document.documentElement.dataset.immersivePortrait = 'fallback';
        failHeroPreparation();
      }
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      setSupported(Boolean(gl));
    };
    if (view === 'home') {
      void import('./SceneCanvas').catch(() => { /* Let the mounted loader handle retries. */ });
      prepare();
      return;
    }
    const timer = window.setTimeout(() => {
      if ('requestIdleCallback' in window) idle = window.requestIdleCallback(prepare, { timeout: 900 });
      else prepare();
    }, 280);
    return () => {
      clearTimeout(timer);
      if (idle) window.cancelIdleCallback(idle);
    };
  }, [view, motionEnabled, supported]);

  return supported && !reduced ? <div className="orbital-canvas-host" data-orbital-view={view}>
    <SceneCanvas view={view} />
  </div> : null;
}
