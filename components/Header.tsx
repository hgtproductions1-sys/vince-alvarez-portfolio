'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { SlidersHorizontal } from 'lucide-react';
import { useExperience } from './ExperienceProvider';
import { projects } from '@/lib/content';
import { VinceMonogram } from './VinceMonogram';
import { buildWordSvgData } from './immersive/heroWordmarkPaths';

const brandWords = [buildWordSvgData('VINCE'), buildWordSvgData('ALVAREZ')];

export function Header() {
  const { paused, reduced, sound, music, audioAvailable, audioStatus, toggleMotion, toggleSound, toggleMusic, enableAudio, disableAudio } = useExperience();
  const audible = sound || music;
  const armed = audible && audioStatus === 'armed';
  const soundLabel = `Sound ${armed ? 'ready' : audible ? 'on' : 'off'}`;
  const [time, setTime] = useState('--:-- PHT');
  const effects = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const update = () => setTime(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Manila', hour: '2-digit', minute: '2-digit' }).format(new Date()) + ' PHT');
    update(); const interval = setInterval(update, 60000);
    const outside = (event: PointerEvent) => { if (!effects.current?.contains(event.target as Node)) effects.current?.removeAttribute('open'); };
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape' && effects.current?.open) { effects.current.open = false; effects.current.querySelector('summary')?.focus(); } };
    document.addEventListener('pointerdown', outside); document.addEventListener('keydown', key);
    return () => { clearInterval(interval); document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', key); };
  }, []);
  return <header className="site-header">
    <Link href="/" className="brand" aria-label="Vince Alvarez, Independent website designer">
      <VinceMonogram />
      <span className="brand-copy">
        {brandWords.map(({ width, height, viewBox, d }) => (
          <svg key={viewBox} className="brand-word" width={width} height={height} viewBox={viewBox} aria-hidden="true">
            <path d={d} fill="currentColor" />
          </svg>
        ))}
        <span>Independent website designer</span>
      </span>
    </Link>
    <span className="header-availability"><i aria-hidden="true" />Available for projects</span><span className="header-location">Naga City, PH<span>{time}</span></span>
    <nav aria-label="Main navigation"><a href="/#work">Work <sup>{projects.length}</sup></a><a href="/#about">About</a><a href="/#contact">Let’s talk <span className="site-header-talk-arrow" aria-hidden="true">↗</span></a></nav>
    <button className="sound-toggle" type="button" data-audio-mute={audible ? '' : undefined} onClick={audible ? disableAudio : enableAudio} aria-pressed={audible} aria-label={soundLabel} disabled={!audioAvailable}>
      <span className="sound-bars" aria-hidden="true"><i/><i/><i/><i/></span><span>{soundLabel}</span>
    </button>
    <details className="effects" ref={effects}><summary aria-label="Effects settings"><SlidersHorizontal className="effects-icon" size={18} aria-hidden="true" /><span className="effects-label">Effects</span></summary><div className="effects-panel"><button type="button" onClick={toggleMotion} aria-pressed={paused}>Pause motion <span>{paused || reduced ? 'On' : 'Off'}</span></button><button type="button" onClick={toggleMusic} aria-pressed={music} disabled={!audioAvailable}>Background music <span>{music ? 'On' : 'Off'}</span></button><button type="button" onClick={toggleSound} aria-pressed={sound} disabled={!audioAvailable}>Hover &amp; tap sounds <span>{sound ? 'On' : 'Off'}</span></button>{armed && <p role="status">Sound is ready to play.</p>}{audioStatus === 'loading' && music && <p role="status">Loading the music…</p>}{audioStatus === 'error' && <p role="status">Sound couldn’t start. Turn it on to try again.</p>}{!audioAvailable && <p>Sound isn’t available in this browser.</p>}<p>Background music and interface sounds are optional.</p>{reduced && <p>Your reduced-motion preference is active.</p>}</div></details>
  </header>;
}
