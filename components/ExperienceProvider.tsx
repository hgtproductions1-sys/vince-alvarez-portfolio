'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { DEFAULT_AUDIO_PREFERENCES, PortfolioAudio, type AudioPreferences, type AudioStatus } from '@/lib/portfolio-audio';

type Experience = {
  paused: boolean; reduced: boolean; sound: boolean; music: boolean; audioAvailable: boolean; audioStatus: AudioStatus;
  toggleMotion: () => void; toggleSound: () => void; toggleMusic: () => void; enableAudio: () => void; disableAudio: () => void;
  openingComplete: boolean; finishOpening: () => void; galleryOpen: boolean; setGalleryOpen: (open: boolean) => void;
};
const ExperienceContext = createContext<Experience>({ paused: false, reduced: true, sound: DEFAULT_AUDIO_PREFERENCES.effects, music: DEFAULT_AUDIO_PREFERENCES.music, audioAvailable: true, audioStatus: 'idle', toggleMotion() {}, toggleSound() {}, toggleMusic() {}, enableAudio() {}, disableAudio() {}, openingComplete: false, finishOpening() {}, galleryOpen: false, setGalleryOpen() {} });
export const useExperience = () => useContext(ExperienceContext);

export function ExperienceProvider({ children }: { children: React.ReactNode }) {
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(true);
  const [sound, setSound] = useState(DEFAULT_AUDIO_PREFERENCES.effects);
  const [music, setMusic] = useState(DEFAULT_AUDIO_PREFERENCES.music);
  const [audioAvailable, setAudioAvailable] = useState(true);
  const [audioStatus, setAudioStatus] = useState<AudioStatus>('idle');
  const [galleryOpen, setGalleryOpen] = useState(false);
  const pathname = usePathname();
  const [openingComplete, setOpeningComplete] = useState(false);
  const finishOpening = useCallback(() => setOpeningComplete(true), []);
  const audio = useRef<PortfolioAudio | null>(null);
  const preferences = useRef<AudioPreferences>({ ...DEFAULT_AUDIO_PREFERENCES });
  const updateAudio = useCallback((next: AudioPreferences, fromGesture = true, loadAssets = true) => {
    preferences.current = next; setMusic(next.music); setSound(next.effects);
    if (fromGesture) try { localStorage.setItem('vince-audio-v2', JSON.stringify(next)); } catch {}
    if (!audio.current && (next.music || next.effects)) {
      audio.current = new PortfolioAudio(setAudioStatus, kind => {
        const fallback = kind === 'all' ? { music: false, effects: false } : { ...preferences.current, music: false };
        preferences.current = fallback; setMusic(fallback.music); setSound(fallback.effects);
      });
    }
    if (audio.current) audio.current.setPreferences(next, fromGesture, loadAssets);
    else document.documentElement.dataset.audioState = 'off';
  }, []);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setReduced(media.matches);
    change(); media.addEventListener('change', change);
    try { setPaused(localStorage.getItem('vince-archive-motion-v1') === 'paused'); } catch {}
    return () => media.removeEventListener('change', change);
  }, []);
  useEffect(() => {
    const supported = PortfolioAudio.supported();
    setAudioAvailable(supported);
    try {
      const saved = JSON.parse(localStorage.getItem('vince-audio-v2') ?? 'null');
      if (typeof saved?.music === 'boolean' && typeof saved?.effects === 'boolean') preferences.current = saved;
    } catch {}
    updateAudio(supported ? preferences.current : { music: false, effects: false }, false, false);
    return () => { audio.current?.dispose(); audio.current = null; };
  }, [updateAudio]);

  // Arm controls on entry. Start the audio downloads after the opening so
  // they do not compete with the opening artwork and point-cloud portrait.
  useEffect(() => {
    if (!openingComplete) return;
    const arm = () => { updateAudio(preferences.current, false); };
    // Give the first paint a beat to settle before pulling audio bytes.
    const timer = window.setTimeout(arm, 600);
    return () => window.clearTimeout(timer);
  }, [openingComplete, updateAudio]);
  useEffect(() => {
    document.documentElement.dataset.motion = paused || reduced ? 'paused' : 'enabled';
  }, [paused, reduced]);
  useEffect(() => {
    // The homepage's continuous scene owns its single Lenis instance.
    if (pathname === '/' || paused || reduced || galleryOpen || !openingComplete || !matchMedia('(pointer: fine)').matches) return;
    gsap.registerPlugin(ScrollTrigger);
    const lenis = new Lenis({ autoRaf: false, duration: 0.85, smoothWheel: true, syncTouch: false, anchors: true, prevent: node => Boolean(node.closest('dialog, [data-lenis-prevent]')) });
    lenis.on('scroll', ScrollTrigger.update);
    let ticking = false;
    const tick = (time: number) => {
      lenis.raf(time * 1000);
      if (!lenis.isScrolling) { gsap.ticker.remove(tick); ticking = false; }
    };
    const wake = () => { if (!ticking && !document.hidden) { ticking = true; gsap.ticker.add(tick); } };
    const onScroll = () => { if (lenis.isScrolling) wake(); };
    lenis.on('scroll', onScroll);
    const visibility = () => { if (document.hidden) { lenis.stop(); gsap.ticker.remove(tick); ticking = false; } else lenis.start(); };
    window.addEventListener('wheel', wake, { passive: true });
    const anchor = (event: MouseEvent) => { if ((event.target as Element).closest('a[href*="#"]')) wake(); };
    document.addEventListener('click', anchor);
    document.addEventListener('visibilitychange', visibility);
    return () => { gsap.ticker.remove(tick); lenis.destroy(); window.removeEventListener('wheel', wake); document.removeEventListener('click', anchor); document.removeEventListener('visibilitychange', visibility); };
  }, [paused, reduced, galleryOpen, pathname, openingComplete]);
  const toggleMotion = () => setPaused(value => { try { localStorage.setItem('vince-archive-motion-v1', value ? 'running' : 'paused'); } catch {} return !value; });
  const toggleSound = () => updateAudio({ ...preferences.current, effects: !preferences.current.effects });
  const toggleMusic = () => updateAudio({ ...preferences.current, music: !preferences.current.music });
  const enableAudio = () => updateAudio(DEFAULT_AUDIO_PREFERENCES);
  const disableAudio = () => updateAudio({ music: false, effects: false });
  return <ExperienceContext.Provider value={{ paused, reduced, sound, music, audioAvailable, audioStatus, toggleMotion, toggleSound, toggleMusic, enableAudio, disableAudio, openingComplete, finishOpening, galleryOpen, setGalleryOpen }}>{children}</ExperienceContext.Provider>;
}
