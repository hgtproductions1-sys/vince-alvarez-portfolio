'use client';

import { Activity, ArrowDown, ArrowUpRight, Check, CirclePlus, Network, Pause, Play, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { portfolio } from '@/lib/content';
import { ManilaClock } from '../ManilaClock';
import { SpatialChassisCard } from '../spatial/SpatialChassisCard';
import { AboutCertificates } from './AboutCertificates';
import { TelemetryDecodeText } from './SciFiSectionHeader';
import { InteractiveKineticHeading } from './InteractiveKineticHeading';

const metrics = [
  { ...portfolio.about.experience[0], detail: 'Content updates, layout care and production QA.', Icon: Activity },
  { ...portfolio.about.experience[1], detail: 'Website builds and configuration from supplied requirements.', Icon: CirclePlus },
  { value: 'Clientverge', label: 'Professional experience', detail: portfolio.about.context, Icon: Network },
];

const introCaptions = [
  { start: 0, end: 7.27, text: 'Hey, I’m Vince. When we build your website, you work directly with the person designing the interface and writing the code.' },
  { start: 7.27, end: 14, text: 'Pick a track or send a quick brief below, and I’ll get back to you within 24 hours.' },
] as const;

function OperatorVoicePill() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(13.2);

  useEffect(() => {
    const audio = audioRef.current;
    const slide = audio?.closest<HTMLElement>('[data-dossier-slide]');
    const observer = slide ? new MutationObserver(() => {
      if (slide.inert && audio && !audio.paused) audio.pause();
    }) : null;
    if (slide && observer) observer.observe(slide, { attributes: true, attributeFilter: ['inert'] });
    return () => {
      observer?.disconnect();
      if (audio && !audio.paused) audio.pause();
      window.dispatchEvent(new CustomEvent('vince:preview-playback', { detail: { playing: false } }));
    };
  }, []);

  function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    window.dispatchEvent(new CustomEvent('vince:audio-cue', { detail: 'reticle' }));
    window.dispatchEvent(new CustomEvent('vince:preview-playback', { detail: { playing: true } }));
    void audio.play().catch(() => {
      setPlaying(false);
      window.dispatchEvent(new CustomEvent('vince:preview-playback', { detail: { playing: false } }));
    });
  }

  const activeCue = introCaptions.find(cue => currentTime >= cue.start && currentTime < cue.end) ?? introCaptions[0];
  const remaining = Math.max(0, Math.round(duration - currentTime));

  return (
    <div className="operator-voice-pill" data-playing={playing}>
      <audio
        ref={audioRef}
        preload="none"
        onPlay={() => {
          setPlaying(true);
          window.dispatchEvent(new CustomEvent('vince:preview-playback', { detail: { playing: true } }));
        }}
        onPause={() => {
          setPlaying(false);
          window.dispatchEvent(new CustomEvent('vince:preview-playback', { detail: { playing: false } }));
        }}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
          window.dispatchEvent(new CustomEvent('vince:preview-playback', { detail: { playing: false } }));
        }}
        onLoadedMetadata={event => {
          if (Number.isFinite(event.currentTarget.duration) && event.currentTarget.duration > 0) {
            setDuration(event.currentTarget.duration);
          }
        }}
        onTimeUpdate={event => setCurrentTime(event.currentTarget.currentTime)}
      >
        <source src="/audio/vince-operator-intro.webm" type="audio/webm" />
        <source src="/audio/vince-operator-intro.mp3" type="audio/mpeg" />
        <track kind="captions" src="/audio/vince-operator-intro.vtt" srcLang="en" label="English captions" default />
      </audio>
      <div className="operator-voice-row">
        <button type="button" className="operator-voice-btn" onClick={togglePlay} aria-pressed={playing}
          aria-label={playing ? 'Pause Vince voice introduction' : 'Play Vince voice introduction'}>
          {playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
          <span>{playing ? 'Pause voice brief' : 'Hear Vince (0:13)'}</span>
        </button>
        <span className="operator-voice-wave" aria-hidden="true">
          <i /><i /><i /><i /><i />
        </span>
        <span className="operator-voice-meta">
          <Volume2 size={13} aria-hidden="true" />
          <span>{playing ? `0:${String(remaining).padStart(2, '0')}` : 'Vince V2'}</span>
        </span>
      </div>
      {playing && (
        <p className="operator-voice-caption" role="status" aria-live="polite">
          {activeCue.text}
        </p>
      )}
    </div>
  );
}

function DossierMetrics() {
  const [active, setActive] = useState<number | null>(null);
  return <ul className="dossier-metrics" aria-label="Track record">
    {metrics.map(({ value, label, detail, Icon }, index) => <li key={label}>
      <SpatialChassisCard variant="module" className="dossier-metric" accentColor={active === index ? '125, 211, 252' : '56, 189, 248'}>
        <button type="button" className="dossier-metric-button" data-active={active === index} aria-expanded={active === index}
          aria-controls={`dossier-metric-${index}`} onClick={() => setActive(current => current === index ? null : index)}>
          <Icon size={15} aria-hidden="true" />
          <strong>{value}</strong><span>{label}</span>
        </button>
        <p className="dossier-metric-detail" id={`dossier-metric-${index}`} data-active={active === index}>{detail}</p>
      </SpatialChassisCard>
    </li>)}
  </ul>;
}

function DossierAperture() {
  return <figure className="dossier-portrait" data-story-card>
    <SpatialChassisCard variant="module" className="dossier-aperture" maxTilt={5}>
      <div className="dossier-aperture-housing">
        <div className="dossier-ring dossier-ring-scale" data-dossier-ring-a aria-hidden="true" />
        <div className="dossier-ring dossier-ring-reticle" data-dossier-ring-b aria-hidden="true" />
        <div className="dossier-ring dossier-ring-optic" aria-hidden="true" />
        <span className="dossier-degree dossier-degree-top" aria-hidden="true">0°</span>
        <span className="dossier-degree dossier-degree-right" aria-hidden="true">90°</span>
        <span className="dossier-degree dossier-degree-bottom" aria-hidden="true">180°</span>
        <span className="dossier-degree dossier-degree-left" aria-hidden="true">270°</span>
        <div className="dossier-aperture-optic">
          <img src={portfolio.site.portraitCutout ?? portfolio.site.originalPortrait} width={1254} height={1254}
            alt="Studio portrait of Vince Alvarez" loading="eager" fetchPriority="low" decoding="async" />
        </div>
      </div>
    </SpatialChassisCard>
    <figcaption className="dossier-portrait-readout">
      <Check size={14} aria-hidden="true" />
      <span>{portfolio.site.location} <span aria-hidden="true">·</span> {portfolio.site.availability}</span>
      <ManilaClock />
      <small aria-label="13.6218 degrees north, 123.1948 degrees east"><TelemetryDecodeText text="13.6218°N · 123.1948°E" /></small>
    </figcaption>
  </figure>;
}

export function OperatorDossier() {
  return <section id="about" className="immersive-workshop-section immersive-about about-refined workshop-observatory operator-dossier"
    aria-labelledby="about-heading" data-behind-systems data-story-stage="4b">
    <div className="wrap">
      <div className="about-copy" data-story-card>
        <p className="immersive-index"><TelemetryDecodeText text="Behind the systems" /></p>
        <InteractiveKineticHeading as="h2" id="about-heading" text="Vince Alvarez." accent="amber" />
        <h3>{portfolio.about.headline}</h3>
        <p className="about-bio">{portfolio.about.paragraphs[0]}</p>
        <OperatorVoicePill />
        <DossierMetrics />
        <AboutCertificates compact />
        <div className="dossier-actions">
          <a href={portfolio.site.linkedin} target="_blank" rel="noopener noreferrer">Connect on LinkedIn <ArrowUpRight size={15} aria-hidden="true" /></a>
          <a href="#contact">Start a conversation <ArrowDown size={15} aria-hidden="true" /></a>
        </div>
      </div>
      <DossierAperture />
    </div>
  </section>;
}
