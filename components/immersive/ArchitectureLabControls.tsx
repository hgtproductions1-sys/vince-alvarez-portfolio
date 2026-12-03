'use client';

import { motion } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useExperience } from '../ExperienceProvider';

type Option<Value extends string> = { value: Value; label: string };

function Choice<Value extends string>({ label, options, selected, onSelect, unavailable }: {
  label: string;
  options: readonly Option<Value>[];
  selected: Value;
  onSelect: (value: Value) => void;
  unavailable?: Value;
}) {
  return <fieldset className="architecture-choice">
    <legend>{label}</legend>
    <div>{options.map(option => <button
      key={option.value} type="button" aria-pressed={selected === option.value} disabled={option.value === unavailable}
      onClick={() => onSelect(option.value)}
    >{option.label}</button>)}</div>
  </fieldset>;
}

const viewportOptions = [
  { value: 'desktop', label: 'Desktop' },
  { value: 'mobile', label: 'Mobile' },
] as const;
const motionOptions = [
  { value: 'fluid', label: 'Fluid' },
  { value: 'instant', label: 'Instant' },
] as const;

export function KineticInterfaceLab() {
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [demoMotion, setDemoMotion] = useState<'fluid' | 'instant'>('fluid');
  const { paused, reduced } = useExperience();
  const animate = demoMotion === 'fluid' && !paused && !reduced;
  const glass = '/generated/architecture/stage-01-glass-refraction.webp';

  return <>
    <div className="architecture-interface-preview architecture-preview" aria-label="Interactive responsive site example">
      <img className="architecture-prism" src={glass} alt="" width={900} height={600} loading="lazy" decoding="async" />
      <motion.div className="architecture-mini-site" layout={animate}
        data-viewport={viewport} transition={{ type: 'spring', stiffness: 330, damping: 32 }}>
        <motion.header layout={animate}><span>LINEA STUDIO</span><span>Work <i /> About</span></motion.header>
        <motion.div className="architecture-mini-hero" layout={animate}>
          <div><span>Architecture &amp; interiors</span><strong>Space for the way you live.</strong><em>Explore the work ↗</em></div>
          <motion.img className="architecture-mini-art" src={glass} alt="" layout={animate}
            width={900} height={600} loading="lazy" decoding="async" />
        </motion.div>
      </motion.div>
    </div>
    <div className="architecture-controls">
      <Choice label="Viewport" options={viewportOptions} selected={viewport} onSelect={setViewport} />
      <Choice label="Motion" options={motionOptions} selected={animate ? 'fluid' : 'instant'}
        onSelect={setDemoMotion} unavailable={paused || reduced ? 'fluid' : undefined} />
      <span className="architecture-status" aria-live="polite">{viewport === 'desktop' ? 'Wide layout' : 'Stacked layout'}</span>
    </div>
  </>;
}

const fleetOptions = [
  { value: 'wordpress', label: 'WordPress fleet' },
  { value: 'next', label: 'Next.js builds' },
] as const;
const fleets = {
  wordpress: {
    value: '200+', description: 'WordPress sites supported at Clientverge',
    checks: [['Content', 'Forms and page checks'], ['Maintenance', 'Updates and backup checks'], ['Security', 'Wordfence monitoring']],
  },
  next: {
    value: '2', description: 'Live builds featured in this portfolio',
    checks: [['Performance', 'Responsive images and deferred media'], ['Search', 'Structured pages and metadata'], ['Accessibility', 'Keyboard and reduced-motion checks']],
  },
};

export function FleetOperationsConsole() {
  const [fleet, setFleet] = useState<'wordpress' | 'next'>('wordpress');
  const { value, description, checks } = fleets[fleet];
  return <>
    <div className="architecture-fleet architecture-preview" aria-live="polite">
      <img className="architecture-topography" src="/generated/architecture/stage-02-orbital-grid.webp" alt=""
        width={900} height={600} loading="lazy" decoding="async" />
      <div className="architecture-fleet-evidence"><strong>{value}</strong><span>{description}</span></div>
      <dl aria-label="Example review checklist">{checks.map(([name, detail]) => <div key={name}>
        <dt><span aria-hidden="true" />{name}</dt><dd>{detail}</dd>
      </div>)}</dl>
    </div>
    <div className="architecture-controls">
      <Choice label="Compare services" options={fleetOptions} selected={fleet} onSelect={setFleet} />
      <span className="architecture-status">Example checklist</span>
    </div>
  </>;
}

const rateOptions = [
  { value: '0.5', label: '0.5×' },
  { value: '1', label: '1×' },
  { value: '1.8', label: '1.8×' },
] as const;
const lightOptions = [
  { value: 'cyan', label: 'Ion cyan' },
  { value: 'silver', label: 'Titanium' },
] as const;
const sculpture = '/generated/architecture/stage-03-kinetic-sculpture';

export function KineticMediaLab() {
  const viewport = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);
  const [active, setActive] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [started, setStarted] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [rate, setRate] = useState<'0.5' | '1' | '1.8'>('1');
  const [direction, setDirection] = useState<'forward' | 'reverse'>('forward');
  const [grid, setGrid] = useState(false);
  const [light, setLight] = useState<'cyan' | 'silver'>('cyan');
  const { openingComplete, reduced, paused, galleryOpen } = useExperience();
  const animate = openingComplete && visible && active && tabVisible && !paused && !reduced && !galleryOpen;
  const showGif = animate && playing && videoFailed;

  useEffect(() => {
    const panel = viewport.current?.closest<HTMLElement>('[data-corridor-card]');
    if (!panel) return;
    const watchVisibility = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.12 });
    const watchPanel = new MutationObserver(() => setActive(!panel.inert));
    const updateTab = () => setTabVisible(!document.hidden);
    watchVisibility.observe(panel);
    watchPanel.observe(panel, { attributeFilter: ['inert'] });
    setActive(!panel.inert);
    updateTab();
    document.addEventListener('visibilitychange', updateTab);
    return () => {
      watchVisibility.disconnect();
      watchPanel.disconnect();
      document.removeEventListener('visibilitychange', updateTab);
    };
  }, []);

  useEffect(() => {
    const player = video.current;
    if (!player) return;
    player.playbackRate = Number(rate);
    if (animate && playing && !videoFailed) void player.play().catch(() => {});
    else player.pause();
  }, [animate, playing, rate, videoFailed, direction]);

  const chooseDirection = () => {
    setStarted(false);
    setDirection(value => value === 'forward' ? 'reverse' : 'forward');
  };

  return <>
    <div className="architecture-sculpture architecture-preview" ref={viewport} data-light={light}
      role="img" aria-label="A levitating ceramic sphere with rings of brushed titanium and dark glass">
      <picture>
        {showGif && <source srcSet={`${sculpture}.gif`} />}
        <img src={`${sculpture}.webp`} alt="" width={960} height={540} loading="lazy" decoding="async" />
      </picture>
      {animate && !videoFailed && <video
        key={direction} ref={video} loop muted playsInline preload="none" aria-hidden="true" tabIndex={-1}
        data-playing={playing && started}
        onCanPlay={event => {
          event.currentTarget.playbackRate = Number(rate);
          if (playing) void event.currentTarget.play().catch(() => {});
        }}
        onPlaying={() => setStarted(true)} onError={() => setVideoFailed(true)}
      >
        <source src={`${sculpture}${direction === 'reverse' ? '-reverse' : ''}.webm`} type="video/webm" />
        <source src={`${sculpture}${direction === 'reverse' ? '-reverse' : ''}.mp4`} type="video/mp4" onError={() => setVideoFailed(true)} />
      </video>}
      {grid && <svg className="architecture-reticle" viewBox="0 0 600 340" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
        <path d="M80 94V44H130M470 44H520V94M520 248V298H470M130 298H80V248M300 35V137M300 201V304M60 169H267M333 169H540" />
        <ellipse cx="300" cy="169" rx="148" ry="92" />
        <circle cx="300" cy="169" r="10" />
      </svg>}
    </div>
    <div className="architecture-controls architecture-media-controls">
      {animate && !videoFailed && <Choice label="Playback speed" options={rateOptions} selected={rate} onSelect={setRate} />}
      <Choice label="Rim light" options={lightOptions} selected={light} onSelect={setLight} />
      <div className="architecture-switches" role="group" aria-label="Orbital display">
        <button type="button" aria-pressed={grid} onClick={() => setGrid(value => !value)}>Wireframe</button>
        {animate && !videoFailed && <button type="button" aria-pressed={direction === 'reverse'} onClick={chooseDirection}>Reverse</button>}
        {animate && <button type="button" onClick={() => setPlaying(value => !value)}>{playing ? 'Pause' : 'Play'} orbit</button>}
      </div>
    </div>
  </>;
}

export function ArchitectureLabPanel({ index, title, children }: { index: number; title: string; children: ReactNode }) {
  return <article id={`capability-${index}`} data-corridor-card className="architecture-panel" tabIndex={-1}
    aria-labelledby={`architecture-lab-${index}`} data-architecture-active={index === 0}>
    <header><span>0{index + 1}</span><h3 id={`architecture-lab-${index}`}>{title}</h3></header>
    {children}
  </article>;
}
