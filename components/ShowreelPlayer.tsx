'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { ArrowUpRight, Captions, Download, Expand, Film, Pause, Play, Volume2, VolumeX, X } from 'lucide-react';
import { SHOWREEL_DURATION, showreelChapters, showreelTranscript } from '@/lib/showreel';
import { AnimatedButton } from './motion/AnimatedButton';
import { ContinuousText } from './motion/ContinuousText';
import { useExperience } from './ExperienceProvider';

const videoSource = '/video/vince-showreel.mp4';
const poster = '/video/vince-showreel-poster.webp';
const captionsSource = '/video/vince-showreel.vtt';

export function openShowreel() {
  window.dispatchEvent(new Event('vince:showreel-open'));
}

const clock = (seconds: number) => {
  if (!Number.isFinite(seconds)) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
};

export function ShowreelPlayer({ dialogOnly = false }: { dialogOnly?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const playerContainer = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const contactPending = useRef(false);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [captions, setCaptions] = useState(true);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(SHOWREEL_DURATION);
  const { galleryOpen, setGalleryOpen, openingComplete } = useExperience();

  const restore = useCallback(() => {
    if (dialog.current?.open) return;
    video.current?.pause();
    setPlaying(false);
    setGalleryOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }, [setGalleryOpen]);

  const close = () => dialog.current?.close();

  const open = useCallback(() => {
    const modal = dialog.current;
    if (!modal || modal.open) return;
    const player = video.current;
    setFailed(false);
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    modal.showModal();
    setGalleryOpen(true);
    if (player?.readyState && player.currentTime > 0) player.currentTime = 0;
    // Start inside the activation that opened the dialog. Media events drive the UI.
    void player?.play().catch(() => {});
  }, [setGalleryOpen]);

  useEffect(() => {
    const player = video.current;
    window.addEventListener('vince:showreel-open', open);
    return () => {
      window.removeEventListener('vince:showreel-open', open);
      player?.pause();
      setGalleryOpen(false);
    };
  }, [open, setGalleryOpen]);

  // Deep link: /#showreel opens the reel once the opening sequence has handed over.
  useEffect(() => {
    if (!openingComplete) return;
    const fromHash = () => {
      if (window.location.hash !== '#showreel') return;
      history.replaceState(history.state, '', window.location.pathname + window.location.search);
      open();
    };
    const frame = requestAnimationFrame(fromHash);
    window.addEventListener('hashchange', fromHash);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', fromHash);
    };
  }, [openingComplete, open]);

  useEffect(() => {
    if (galleryOpen || !contactPending.current) return;
    contactPending.current = false;
    // Closing the dialog restores the portfolio’s pinned layout before jumping.
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById('contact');
      if (!target) return;
      if (window.location.hash !== '#contact') history.pushState(history.state, '', '#contact');
      target.scrollIntoView({ behavior: 'instant' });
      window.dispatchEvent(new CustomEvent('vince:scene-scroll', { detail: { top: window.scrollY } }));
      if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
      target.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [galleryOpen]);

  const toggle = () => {
    const player = video.current;
    if (!player) return;
    if (player.paused) void player.play().catch(() => {});
    else player.pause();
  };

  const seek = (seconds: number, play = false) => {
    const player = video.current;
    if (!player) return;
    player.currentTime = seconds;
    setTime(seconds);
    if (play) void player.play().catch(() => {});
  };

  const toggleMute = () => {
    const player = video.current;
    if (!player) return;
    player.muted = !player.muted;
  };

  const toggleCaptions = () => {
    const track = video.current?.textTracks[0];
    if (!track) return;
    const show = track.mode !== 'showing';
    track.mode = show ? 'showing' : 'disabled';
    setCaptions(show);
  };

  const requestFullscreen = () => {
    const player = video.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else if (document.fullscreenEnabled && playerContainer.current?.requestFullscreen) {
      void playerContainer.current.requestFullscreen().catch(() => {});
    } else player?.webkitEnterFullscreen?.();
  };

  const progress = Math.min(100, (time / duration) * 100);
  const activeChapter = showreelChapters.reduce((current, chapter, index) => (time >= chapter.at ? index : current), 0);

  const modal = (
    <dialog ref={dialog} id="showreel-dialog" className="showreel-dialog" aria-labelledby="showreel-dialog-title" onClose={restore} onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <header>
        <h3 id="showreel-dialog-title">Vince Alvarez Showreel</h3>
        <button type="button" className="showreel-close" onClick={close} aria-label="Close showreel"><X size={22} aria-hidden="true" /></button>
      </header>

      <div className={`showreel-player${playing ? ' is-playing' : ''}`} ref={playerContainer}>
        <div className="showreel-screen">
          <video
            ref={video}
            playsInline
            preload="none"
            poster={poster}
            aria-label="Vince Alvarez portfolio showreel"
            aria-describedby="showreel-transcript"
            onTimeUpdate={event => setTime(event.currentTarget.currentTime)}
            onLoadedMetadata={event => {
              const length = event.currentTarget.duration;
              if (Number.isFinite(length) && length > 0) setDuration(length);
            }}
            onVolumeChange={event => setMuted(event.currentTarget.muted)}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => setPlaying(false)}
          >
            <source src="/video/vince-showreel.webm" type="video/webm" />
            <source src={videoSource} type="video/mp4" onError={() => setFailed(true)} />
            <track kind="captions" src={captionsSource} srcLang="en" label="English" default />
            <a href={videoSource} download>Download the showreel.</a>
          </video>

          <button type="button" className="showreel-hit" onClick={toggle} aria-label={playing ? 'Pause showreel' : 'Play showreel'}>
            <span className="showreel-orb">
              {playing ? <Pause size={26} fill="currentColor" aria-hidden="true" /> : <Play size={26} fill="currentColor" aria-hidden="true" />}
            </span>
          </button>
        </div>

        <div className="showreel-controls">
          <div className="showreel-track">
            <div className="showreel-track-fill" style={{ width: `${progress}%` }} />
            {showreelChapters.slice(1).map(chapter => (
              <span aria-hidden="true" key={chapter.label} className="showreel-track-mark" style={{ left: `${(chapter.at / duration) * 100}%` }} />
            ))}
            <input
              aria-label="Seek showreel"
              aria-valuetext={`${clock(time)} of ${clock(duration)}`}
              type="range"
              min={0}
              max={duration}
              step={0.1}
              value={time}
              onChange={event => seek(event.currentTarget.valueAsNumber)}
            />
          </div>
          <div className="showreel-control-row">
            <button type="button" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>{playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}</button>
            <span className="showreel-time"><b>{clock(time)}</b> / {clock(duration)}</span>
            <button type="button" onClick={toggleMute} aria-label={muted ? 'Unmute narration' : 'Mute narration'}>{muted ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}</button>
            <button type="button" onClick={toggleCaptions} aria-label="English captions" aria-pressed={captions}><Captions size={19} aria-hidden="true" /></button>
            <button type="button" onClick={requestFullscreen} aria-label="Fullscreen"><Expand size={17} aria-hidden="true" /></button>
          </div>
          <nav className="showreel-chapters" aria-label="Showreel chapters">
            {showreelChapters.map((chapter, index) => (
              <button key={chapter.label} type="button" onClick={() => seek(chapter.at, true)} aria-current={index === activeChapter ? 'true' : undefined}>
                <span aria-hidden="true">{clock(chapter.at)}</span>
                {chapter.label}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {failed && <p className="showreel-media-error" role="status">The video couldn’t play. <a href={videoSource} download>Download the showreel.</a></p>}
      <footer className="showreel-dialog-footer">
        <a href="#contact" onClick={event => {
          if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
          event.preventDefault();
          contactPending.current = true;
          trigger.current = null;
          close();
        }}>Start a project <ArrowUpRight size={16} aria-hidden="true" /></a>
        <details id="showreel-transcript">
          <summary>Read the showreel transcript</summary>
          {showreelTranscript.map(line => <p key={line}>{line}</p>)}
        </details>
      </footer>
    </dialog>
  );

  if (dialogOnly) return modal;

  return <section id="showreel" className="portfolio-showreel" aria-labelledby="showreel-heading">
    <header className="showreel-heading">
      <p className="upgrade-kicker"><Film size={16} aria-hidden="true" />Portfolio showreel</p>
      <h2 id="showreel-heading"><ContinuousText mode="heading" effect="line-by-line-slide" text={'One minute,\nend to end'} accessibleText="One minute, end to end" /></h2>
      <p>See how I design, build, and support websites, from shipped projects and interactive concepts to editable WordPress sites.</p>
      <div className="showreel-actions">
        <AnimatedButton href="#contact" data-sound="transition" icon={<ArrowUpRight size={18} aria-hidden="true" />}>Start a project</AnimatedButton>
      </div>
    </header>
    <div className="showreel-stage">
      <button type="button" onClick={open} className="showreel-poster">
        <Image src={poster} alt="" width={1920} height={1080} quality={82} sizes="(max-width: 900px) 94vw, (max-width: 1500px) 62vw, 1000px" loading="lazy" />
        <span className="showreel-poster-action">
          <span><Play size={23} fill="currentColor" aria-hidden="true" /></span>
          <b>Watch showreel</b>
        </span>
        <span className="showreel-poster-duration">{clock(SHOWREEL_DURATION)}</span>
      </button>
      <div className="showreel-stage-meta">
        <span>English captions</span>
        <a href={videoSource} download><Download size={16} aria-hidden="true" />Download film</a>
      </div>
      <noscript><p><a href={videoSource}>Watch the portfolio showreel</a></p></noscript>
    </div>

    {modal}
  </section>;
}
