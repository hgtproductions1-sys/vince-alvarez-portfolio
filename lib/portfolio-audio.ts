import { playSpatialCue, type SpatialCue } from './spatialSynth';

/** Portfolio ambience and interface cues unlocked by the browser's audio policy. */
export type AudioPreferences = { music: boolean; effects: boolean };
export type AudioStatus = 'idle' | 'armed' | 'loading' | 'ready' | 'error';
export const DEFAULT_AUDIO_PREFERENCES: AudioPreferences = { music: true, effects: true };

const ambientTrack = '/audio/orbital-ambient-soft-v6.mp3';
const fallbackTrack = '/audio/orbital-ambient-v4.mp3';
const effects: Record<SpatialCue, { path: string; gain: number }> = {
  hover: { path: '/audio/orbital-hover-v6.mp3', gain: .072 },
  click: { path: '/audio/orbital-confirm-v6.mp3', gain: .122 },
  transition: { path: '/audio/orbital-transition-v6.mp3', gain: .112 },
  liquid: { path: '/audio/hero-liquid-v6.mp3', gain: .064 },
  burst: { path: '/audio/portrait-burst-v6.mp3', gain: .112 },
  airlock: { path: '/audio/orbital-airlock-v6.mp3', gain: .102 },
  lock: { path: '/audio/corridor-lock-v6.mp3', gain: .092 },
  glide: { path: '/audio/gallery-glide-v6.mp3', gain: .088 },
  reticle: { path: '/audio/dossier-reticle-v6.mp3', gain: .088 },
  uplink: { path: '/audio/uplink-ready-v6.mp3', gain: .118 },
};
const SCROLL_CUES = new Set<SpatialCue>(['airlock', 'lock', 'glide', 'reticle', 'uplink']);
export class PortfolioAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private effectsGain: GainNode | null = null;
  private music: AudioBufferSourceNode | null = null;
  private musicBuffer: AudioBuffer | null = null;
  private loading: Promise<void> | null = null;
  private cueBuffers = new Map<SpatialCue, AudioBuffer>();
  private cueTimes = new Map<SpatialCue, number>();
  private cuesRequested = false;
  private resuming: Promise<void> | null = null;
  private gestureResuming: Promise<void> | null = null;
  private autoplayAttempted = false;
  private hasRun = false;
  private preferences: AudioPreferences = { music: false, effects: false };
  private abort = new AbortController();
  private disposed = false;
  private away = false;
  private previewPlaying = false;
  private suspendTimer: ReturnType<typeof setTimeout> | undefined;
  private lastCue = -1;
  private status: AudioStatus = 'idle';
  private failure: 'music' | 'all' | null = null;

  constructor(private onStatus: (status: AudioStatus) => void, private onFailure: (kind: 'music' | 'all') => void) {
    document.addEventListener('visibilitychange', this.reconcile);
    window.addEventListener('vince:preview-playback', this.onPreview);
    window.addEventListener('vince:audio-cue', this.onExternalCue);
    for (const event of ['play', 'pause', 'ended', 'emptied']) document.addEventListener(event, this.reconcile, true);
    document.addEventListener('pointerover', this.hover);
    document.addEventListener('focusin', this.focus);
    document.addEventListener('click', this.click);
    // Unlock within trusted activation; master mute targets are ignored so the
    // first interaction can silence the page without starting waiting audio.
    document.addEventListener('pointerdown', this.unlock, true);
    document.addEventListener('pointerup', this.unlock, true);
    document.addEventListener('keydown', this.unlock, true);
    document.addEventListener('touchend', this.unlock, { capture: true, passive: true });
    window.addEventListener('pagehide', this.hide);
    window.addEventListener('pageshow', this.show);
  }

  static supported() {
    return typeof window !== 'undefined' && Boolean(window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
  }

  /** A control activation may retry a browser unlock synchronously. */
  setPreferences(preferences: AudioPreferences, fromGesture = false, loadAssets = true) {
    if (this.disposed) return;
    this.preferences = { ...preferences };
    if (!preferences.music && !preferences.effects) { this.reconcile(); return; }
    try {
      if (!this.context) {
        const Engine = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Engine) throw new Error('Audio unavailable');
        this.context = new Engine({ latencyHint: 'playback' });
        this.context.addEventListener('statechange', this.reconcile);
        this.master = this.context.createGain(); this.master.gain.value = 0; this.master.connect(this.context.destination);
        this.musicGain = this.context.createGain(); this.musicGain.gain.value = 0; this.musicGain.connect(this.master);
        this.effectsGain = this.context.createGain(); this.effectsGain.gain.value = 1; this.effectsGain.connect(this.master);
      }
      if (this.failure === 'all' || (this.failure === 'music' && preferences.music)) this.failure = null;
      if (fromGesture) this.resume(true);
      this.reconcile();
      if (loadAssets && preferences.music) void this.loadMusic();
      if (loadAssets && preferences.effects) this.loadCues(this.context);
    } catch { this.fail('all'); }
  }

  private updateStatus(status: AudioStatus) {
    if (this.status !== status) { this.status = status; this.onStatus(status); }
  }

  private refreshStatus() {
    const enabled = this.preferences.music || this.preferences.effects;
    this.updateStatus(this.failure ? 'error' : !enabled ? 'idle' : this.context?.state !== 'running' ? 'armed' : this.preferences.music && !this.musicBuffer ? 'loading' : 'ready');
    document.documentElement.dataset.audioState = !enabled ? 'off' : !this.audible() ? 'quiet' : this.context?.state !== 'running' ? 'armed' : this.status === 'loading' ? 'loading' : 'on';
  }

  private fail(kind: 'music' | 'all') {
    if (this.disposed) return;
    this.failure = kind;
    this.preferences = kind === 'all' ? { music: false, effects: false } : { ...this.preferences, music: false };
    this.updateStatus('error'); this.reconcile(); this.onFailure(kind);
  }

  private async decode(path: string, context: AudioContext) {
    const response = await fetch(path, { signal: this.abort.signal });
    if (!response.ok) throw new Error('Audio unavailable');
    return context.decodeAudioData(await response.arrayBuffer());
  }

  private async loadMusic() {
    if (this.musicBuffer || this.loading || !this.context) return;
    const context = this.context;
    this.loading = (async () => {
      let buffer: AudioBuffer;
      try {
        buffer = await this.decode(ambientTrack, context);
      } catch (error) {
        if (this.disposed) throw error;
        buffer = await this.decode(fallbackTrack, context);
      }
      if (this.disposed) return;
      this.musicBuffer = buffer;
      this.music = context.createBufferSource(); this.music.buffer = buffer; this.music.loop = true;
      this.music.loopEnd = buffer.duration; this.music.connect(this.musicGain!); this.music.start();
      if (this.failure !== 'all') this.failure = null;
      this.reconcile();
    })().catch(() => { if (!this.disposed && !this.abort.signal.aborted) this.fail('music'); }).finally(() => { this.loading = null; });
    return this.loading;
  }

  private loadCues(context: AudioContext) {
    if (this.cuesRequested) return;
    this.cuesRequested = true;
    for (const kind of Object.keys(effects) as SpatialCue[]) {
      void this.decode(effects[kind].path, context).then(buffer => {
        if (!this.disposed) this.cueBuffers.set(kind, buffer);
      }).catch(() => { /* The local synthesizer covers unsupported formats and offline use. */ });
    }
  }

  private videoPlaying() { return Array.from(document.querySelectorAll<HTMLVideoElement>('.showreel-dialog video')).some(video => !video.paused && !video.ended); }
  private onPreview = (event: Event) => {
    this.previewPlaying = Boolean((event as CustomEvent<{ playing: boolean }>).detail?.playing);
    this.reconcile();
  };
  private audible() { return !this.disposed && !this.away && !document.hidden && !this.videoPlaying() && (this.preferences.music || this.preferences.effects); }
  private fade(parameter: AudioParam, target: number, duration = .18) {
    if (!this.context) return;
    const now = this.context.currentTime;
    if (parameter.cancelAndHoldAtTime) parameter.cancelAndHoldAtTime(now);
    else { parameter.cancelScheduledValues(now); parameter.setValueAtTime(parameter.value, now); }
    parameter.linearRampToValueAtTime(target, now + duration);
  }

  private reconcile = () => {
    if (this.disposed) return;
    clearTimeout(this.suspendTimer);
    const audible = this.audible(), context = this.context;
    if (context?.state === 'running') this.hasRun = true;
    if (context?.state === 'closed' && (this.preferences.music || this.preferences.effects) && this.failure !== 'all') { this.fail('all'); return; }
    this.refreshStatus();
    if (!context || !this.master || !this.musicGain) return;
    this.fade(this.musicGain.gain, this.preferences.music ? (this.previewPlaying ? .024 : .082) : 0, 1.15);
    if (!audible) {
      this.fade(this.master.gain, 0);
      if (context.state === 'running') this.suspendTimer = setTimeout(() => { if (!this.audible() && !this.disposed) void context.suspend().catch(() => {}); }, 220);
      return;
    }
    if (context.state === 'running') { this.fade(this.master.gain, 1, .55); return; }
    // Try autoplay once. Once unlocked, ordinary visibility/video recovery may
    // resume it again. A blocked first attempt stays armed, without retry spam.
    if (!this.autoplayAttempted || this.hasRun) this.resume(false);
  };

  private resume(fromGesture: boolean) {
    const context = this.context;
    if (!context || context.state === 'running' || context.state === 'closed' || !this.audible()) return;
    if (fromGesture ? this.gestureResuming : this.resuming) return;
    this.autoplayAttempted = true;
    // Some browsers leave the initial autoplay promise pending. A trusted
    // gesture must issue its own resume synchronously rather than await it.
    const attempt = (async () => { await context.resume(); })().then(() => {
      if (!this.disposed) this.reconcile();
    }).catch(() => {
      // NotAllowedError is an autoplay policy, not an audio failure. Keep the
      // chosen settings and wait for another real interaction.
      if (!this.disposed) this.refreshStatus();
    }).finally(() => {
      if (fromGesture && this.gestureResuming === attempt) this.gestureResuming = null;
      if (!fromGesture && this.resuming === attempt) this.resuming = null;
    });
    if (fromGesture) this.gestureResuming = attempt; else this.resuming = attempt;
  }
  private unlock = (event: Event) => {
    if (!event.isTrusted || (event.target instanceof Element && event.target.closest('[data-audio-mute]'))) return;
    // Touch/pen activation is granted on release. Starting on pointerdown can
    // leave an unlock promise pending before touchend is allowed to resume it.
    if (event.type === 'pointerdown' && (event as PointerEvent).pointerType !== 'mouse') return;
    if (event.type === 'pointerup' && (event as PointerEvent).pointerType === 'mouse') return;
    if (event.type === 'keydown' && ['Shift', 'Control', 'Alt', 'Meta', 'Escape'].includes((event as KeyboardEvent).key)) return;
    this.resume(true);
  };
  private hide = () => { this.away = true; this.reconcile(); };
  private show = () => { this.away = false; this.reconcile(); };
  private control(target: EventTarget | null) {
    return target instanceof Element ? target.closest('a[href],button:not(:disabled),summary,input[type="range"],select,[role="button"],[data-sound]') : null;
  }
  private hover = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    const control = this.control(event.target);
    if (!control || control === this.control(event.relatedTarget)) return;
    this.cue('hover');
  };
  private focus = (event: FocusEvent) => {
    const control = this.control(event.target);
    if (!control || !control.matches(':focus-visible')) return;
    this.cue('hover');
  };
  private click = (event: MouseEvent) => {
    const control = this.control(event.target);
    if (!control) return;
    this.cue(control.matches('[data-sound="transition"], .immersive-act-nav a, .corridor-navigation a') ? 'transition' : 'click');
  };
  private onExternalCue = (event: Event) => {
    const kind = (event as CustomEvent<SpatialCue>).detail;
    if (kind && kind in effects) this.cue(kind);
  };
  private cue(kind: SpatialCue) {
    const context = this.context;
    if (!context || !this.preferences.effects || !this.audible() || !this.effectsGain) return;
    if (context.state !== 'running') {
      if (this.gestureResuming && (kind === 'burst' || kind === 'click' || kind === 'transition')) {
        void this.gestureResuming.then(() => {
          if (this.context?.state === 'running') this.cue(kind);
        });
      }
      return;
    }
    const now = context.currentTime;
    const isScrollCue = SCROLL_CUES.has(kind);
    const minSpacing = kind === 'hover' ? .095 : kind === 'liquid' ? .14 : isScrollCue ? .18 : .045;
    if (now - this.lastCue < minSpacing) return;
    if (isScrollCue || kind === 'liquid' || kind === 'burst') {
      const prev = this.cueTimes.get(kind) ?? -1;
      const cooldown = kind === 'liquid' ? .72 : kind === 'burst' ? .16 : .42;
      if (now - prev < cooldown) return;
      this.cueTimes.set(kind, now);
    }
    this.lastCue = now;
    const buffer = this.cueBuffers.get(kind);
    if (!buffer) {
      playSpatialCue(context, this.effectsGain, kind);
      return;
    }
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    source.playbackRate.value = 1 + (Math.random() - .5) * .045;
    gain.gain.value = effects[kind].gain;
    source.connect(gain).connect(this.effectsGain);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    source.start();
  }

  dispose() {
    this.disposed = true; this.abort.abort(); clearTimeout(this.suspendTimer);
    document.removeEventListener('visibilitychange', this.reconcile);
    window.removeEventListener('vince:preview-playback', this.onPreview);
    window.removeEventListener('vince:audio-cue', this.onExternalCue);
    for (const event of ['play', 'pause', 'ended', 'emptied']) document.removeEventListener(event, this.reconcile, true);
    document.removeEventListener('pointerover', this.hover); document.removeEventListener('focusin', this.focus); document.removeEventListener('click', this.click);
    document.removeEventListener('pointerdown', this.unlock, true); document.removeEventListener('pointerup', this.unlock, true); document.removeEventListener('keydown', this.unlock, true); document.removeEventListener('touchend', this.unlock, true);
    window.removeEventListener('pagehide', this.hide); window.removeEventListener('pageshow', this.show);
    try { this.music?.stop(); } catch {}
    this.music?.disconnect();
    this.cueBuffers.clear();
    this.cueTimes.clear();
    this.master?.disconnect(); this.musicGain?.disconnect(); this.effectsGain?.disconnect();
    this.context?.removeEventListener('statechange', this.reconcile);
    void this.context?.close().catch(() => {});
  }
}
