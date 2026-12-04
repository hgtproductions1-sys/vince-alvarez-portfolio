'use client';

import { useEffect, useRef, useState } from 'react';
import { scrollStore, subscribeScrollStore } from '@/lib/scrollStore';
import { useExperience } from '../ExperienceProvider';

const tools = [
  { name: 'Next.js', role: 'App Router, RSC & edge-ready hybrid delivery' },
  { name: 'React', role: 'Interactive UI state, transitions & spatial DOM' },
  { name: 'TypeScript', role: 'End-to-end type safety across UI, shaders & schemas' },
  { name: 'WordPress', role: 'Custom themes, ManageWP ops & editor-friendly CMS' },
  { name: 'Cloudflare', role: 'Global edge Workers, caching & sub-100ms TTFB' },
  { name: 'GSAP', role: '60fps ScrollTrigger timelines & tactile motion' },
  { name: 'Three.js', role: 'Custom GLSL shaders, KTX2 PBR & R3F orbital scenes' },
  { name: 'AI workflows', role: 'Structured content pipelines & media automation' },
] as const;

export function ArsenalTicker() {
  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [activeTool, setActiveTool] = useState<string>(tools[0].name);
  const { paused, reduced, openingComplete } = useExperience();
  const running = visible && openingComplete && !paused && !reduced;

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    let inView = false;
    const update = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(entries => {
      inView = entries[0].isIntersecting;
      update();
    }, { rootMargin: '80px' });
    observer.observe(element);
    document.addEventListener('visibilitychange', update);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!running) return;
    const animation = track.current?.getAnimations()[0];
    if (!animation) return;
    let direction = 1;
    let previous = 1;
    const slowed = hovered || focused;
    const update = () => {
      if (slowed) {
        if (Math.abs(previous - .22) > .02) {
          animation.updatePlaybackRate(.22);
          previous = .22;
        }
        return;
      }
      const velocity = scrollStore.scrollVelocity;
      if (Math.abs(velocity) > 30) direction = Math.sign(velocity);
      const rate = direction * (1 + Math.min(Math.abs(velocity) / 3000, 1) * 2.1);
      if (Math.abs(rate - previous) < .05) return;
      animation.updatePlaybackRate(rate);
      previous = rate;
    };
    update();
    const unsubscribe = subscribeScrollStore(update);
    return () => { unsubscribe(); animation.updatePlaybackRate(1); };
  }, [running, hovered, focused]);

  const activeEntry = tools.find(tool => tool.name === activeTool) ?? tools[0];

  return (
    <div
      ref={root}
      className="arsenal-ticker"
      data-running={running}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
    >
      <div className="arsenal-ticker-viewport">
        <div ref={track} className="arsenal-ticker-track">
          {[0, 1].map(copy => (
            <span className="arsenal-ticker-group" key={copy} aria-hidden={copy === 1 || undefined}>
              {tools.map(tool => (
                <button
                  type="button"
                  className="arsenal-ticker-tool"
                  key={tool.name}
                  tabIndex={copy === 1 ? -1 : 0}
                  data-active={activeTool === tool.name}
                  aria-pressed={copy === 0 ? activeTool === tool.name : undefined}
                  onMouseEnter={() => setActiveTool(tool.name)}
                  onFocus={copy === 0 ? () => setActiveTool(tool.name) : undefined}
                  onClick={() => setActiveTool(tool.name)}
                >
                  {tool.name}
                  <i aria-hidden="true">✦</i>
                </button>
              ))}
            </span>
          ))}
        </div>
      </div>
      <div className="arsenal-ticker-readout" aria-live="polite">
        <span className="arsenal-ticker-readout-tag">SYS.STACK // {activeEntry.name}</span>
        <span className="arsenal-ticker-readout-role">{activeEntry.role}</span>
      </div>
    </div>
  );
}
