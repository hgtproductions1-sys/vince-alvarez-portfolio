'use client';

import { useEffect, useRef, type HTMLAttributes } from 'react';
import gsap from 'gsap';
import { CustomEase } from 'gsap/CustomEase';
import catalog from '@/lib/text-motion-contracts.json';
import { useExperience } from '../ExperienceProvider';

export type TextEffect = 'kinetic-center-build' | 'shimmer-sweep' | 'shared-axis-z' | 'shared-axis-y' | 'focus-blur-resolve' | 'mask-reveal-up' | 'line-by-line-slide' | 'per-character-rise' | 'top-down-letters' | 'bottom-up-letters' | 'typewriter' | 'per-word-crossfade';
type Frame = { opacity?: number; x_px?: number; y_px?: number; z_px?: number; scale?: number; rotate_deg?: number; rotate_x_deg?: number; rotate_y_deg?: number; blur_px?: number; letter_spacing_em?: number; color?: string };
type PhaseTiming = { scaled_duration_ms: number; scaled_stagger_ms: number; easing: string };
type Contract = {
  portable: { target: 'whole' | 'per-character' | 'per-word' | 'per-line'; enter: { from: Frame; to: Frame }; exit: { from: Frame; to: Frame } };
  exact: { showcase: {
    renderer: { id: string; params: Record<string, number | string> };
    playback: { hold_ms: number; micro_delay_ms: number; gap_ms: number };
    timing: { enter?: PhaseTiming; exit: PhaseTiming; first_word?: { scaled_duration_ms: number; easing: string }; push?: { scaled_duration_ms: number; easing: string } };
    runtime: { y_travel_multiplier: number; initial_delay_ms?: { min: number; max: number } };
    rendering_contract: { stagger_mode: string };
  } };
};
const effects = catalog.provenance.effects as unknown as Record<TextEffect, Contract>;
const easeCache = new Map<string, string>();
export function catalogEase(value: string) {
  if (value === 'linear' || value === 'none') return 'none';
  const steps = /steps\((\d+),\s*(?:start|end)\)/.exec(value);
  if (steps) return `steps(${steps[1]})`;
  if (!value.startsWith('cubic-bezier')) return value;
  if (!easeCache.has(value)) {
    gsap.registerPlugin(CustomEase);
    const name = 'ct-ease-' + easeCache.size;
    CustomEase.create(name, value.slice(value.indexOf('(') + 1, -1)); easeCache.set(value, name);
  }
  return easeCache.get(value)!;
}

export const textMotionContract = (effect: TextEffect) => effects[effect];
const materialize = (frame: Frame, contract: Contract, target: Contract['portable']['target']) => {
  const result: gsap.TweenVars = {
    transform: `translate3d(${frame.x_px ?? 0}px, ${(frame.y_px ?? 0) * contract.exact.showcase.runtime.y_travel_multiplier}px, ${frame.z_px ?? 0}px) rotateX(${frame.rotate_x_deg ?? 0}deg) rotateY(${frame.rotate_y_deg ?? 0}deg) rotate(${frame.rotate_deg ?? 0}deg) scale(${frame.scale ?? 1})`,
    opacity: frame.opacity ?? 1, filter: `blur(${frame.blur_px ?? 0}px)`,
  };
  if (frame.letter_spacing_em !== undefined) {
    if (target === 'per-character') { result.marginLeft = frame.letter_spacing_em / 2 + 'em'; result.marginRight = frame.letter_spacing_em / 2 + 'em'; }
    else result.letterSpacing = frame.letter_spacing_em + 'em';
  }
  if (frame.color) result.color = frame.color;
  return result;
};

/** An abortable catalog runner: timers and tweens are owned, bounded, and disposed. */
export class TextMotionRunner {
  active = true;
  private tweens = new Set<gsap.core.Tween>();
  private waits = new Map<ReturnType<typeof setTimeout>, (value: boolean) => void>();
  private completions = new Set<(value: boolean) => void>();
  sleep(ms: number): Promise<boolean> {
    if (!this.active) return Promise.resolve(false);
    return new Promise(resolve => { const timer = setTimeout(() => { this.waits.delete(timer); resolve(this.active); }, Math.max(0, ms)); this.waits.set(timer, resolve); });
  }
  tween(node: Element, vars: gsap.TweenVars): Promise<boolean> {
    if (!this.active) return Promise.resolve(false);
    return new Promise(resolve => {
      let tween: gsap.core.Tween;
      const finish = (value: boolean) => { this.completions.delete(finish); if (tween) this.tweens.delete(tween); resolve(value); };
      this.completions.add(finish);
      tween = gsap.to(node, { ...vars, onComplete: () => finish(this.active), onInterrupt: () => finish(false) });
      this.tweens.add(tween);
    });
  }
  dispose() {
    this.active = false;
    for (const [timer, resolve] of this.waits) { clearTimeout(timer); resolve(false); } this.waits.clear();
    for (const tween of this.tweens) tween.kill(); this.tweens.clear();
    for (const complete of this.completions) complete(false); this.completions.clear();
  }
  async phase(units: HTMLElement[], effect: TextEffect, phase: 'enter' | 'exit') {
    const contract = effects[effect], recipe = contract.exact.showcase;
    const timing = recipe.timing[phase]; if (!timing) return false;
    const mode = recipe.rendering_contract.stagger_mode;
    const order = Array.from({ length: units.length }, (_, index) => index);
    if (mode === 'reverse') order.reverse();
    if (mode === 'center-out') order.sort((a, b) => Math.abs(a - (units.length - 1) / 2) - Math.abs(b - (units.length - 1) / 2) || a - b);
    if (mode === 'edges-in') { const edges: number[] = []; for (let a = 0, b = units.length - 1; a <= b; a++, b--) { edges.push(a); if (a !== b) edges.push(b); } order.splice(0, order.length, ...edges); }
    const source = contract.portable[phase];
    const from = materialize(source.from, contract, contract.portable.target), to = materialize(source.to, contract, contract.portable.target);
    units.forEach(node => gsap.set(node, from));
    const completed = await Promise.all(units.map((node, index) => this.tween(node, { ...to, duration: timing.scaled_duration_ms / 1000, delay: order.indexOf(index) * timing.scaled_stagger_ms / 1000, ease: catalogEase(timing.easing), overwrite: 'auto' })));
    if (this.active) units.forEach(node => gsap.set(node, to));
    return this.active && completed.every(Boolean);
  }
}

function makePhrase(text: string, effect: TextEffect, ambient: boolean) {
  const contract = effects[effect], phrase = document.createElement('span'); phrase.className = 'ct-phrase';
  const units: HTMLElement[] = [], glyphs: HTMLElement[] = [];
  const tokens = contract.portable.target === 'per-character' ? Array.from(text) : contract.portable.target === 'per-word' ? text.match(/\S+|[^\S\n]+|\n/g) || [] : contract.portable.target === 'per-line' ? text.split('\n') : [text];
  let glyphIndex = 0, word: HTMLSpanElement | null = null;
  tokens.forEach(token => {
    // A newline is layout, never an animated empty glyph. Word wrappers retain
    // natural wrapping when the catalog targets individual characters.
    if (token === '\n' && contract.portable.target !== 'per-line') { phrase.appendChild(document.createElement('br')); word = null; return; }
    let parent: HTMLElement = phrase;
    if (contract.portable.target === 'per-character' && /\S/.test(token)) {
      if (!word) { word = document.createElement('span'); word.className = 'ct-word'; phrase.appendChild(word); }
      parent = word;
    } else word = null;
    const unit = document.createElement('span'); unit.className = 'ct-unit' + (contract.portable.target === 'per-line' ? ' ct-line' : '');
    if (ambient && contract.portable.target !== 'per-character') {
      Array.from(token).forEach(character => { const glyph = document.createElement('span'); glyph.className = 'ct-glyph'; glyph.textContent = character; glyph.style.setProperty('--ct-phase', glyphIndex++ * -.04 + 's'); unit.appendChild(glyph); glyphs.push(glyph); });
    } else {
      unit.textContent = token;
      if (ambient) { unit.classList.add('ct-glyph'); unit.style.setProperty('--ct-phase', glyphIndex++ * -.04 + 's'); glyphs.push(unit); }
    }
    parent.appendChild(unit);
    if (contract.portable.target !== 'per-word' || /\S/.test(token)) units.push(unit);
  });
  return { phrase, units, glyphs };
}

function ReservedHeading({ text }: { text: string }) {
  // Use the ambient layer's glyph boundaries to reserve the same line breaks.
  return <span className="ct-phrase">
    {(text.match(/\S+|[^\S\n]+|\n/g) || []).map((part, index) => {
      if (part === '\n') return <br key={index} />;
      const glyphs = Array.from(part).map((character, glyph) => <span className="ct-unit ct-glyph" key={`${index}-${glyph}`}>{character}</span>);
      return /\S/.test(part) ? <span className="ct-word" key={index}>{glyphs}</span> : glyphs;
    })}
  </span>;
}

const mix = (a: number, b: number, p: number) => a + (b - a) * p;
function kineticPose(x: number, y: number, scale = 1, blur = 0, opacity = 1): gsap.TweenVars {
  return { transform: `translate(-50%, -50%) translate3d(${x}px,${y}px,0) scale(${scale})`, filter: `blur(${blur}px)`, opacity };
}
async function kineticBuild(runner: TextMotionRunner, phrase: HTMLElement, text: string) {
  const contract = effects['kinetic-center-build'].exact.showcase, params = contract.renderer.params;
  const number = (name: string) => Number(params[name]);
  const words = text.trim().split(/\s+/), nodes: HTMLElement[] = []; let positions: number[] = [];
  phrase.classList.add('ct-kinetic-line');
  for (const word of words) {
    if (!runner.active) break;
    const node = document.createElement('span'); node.className = 'ct-kinetic-word'; node.textContent = word; phrase.appendChild(node); nodes.push(node);
    // Required catalog measurement: after appending each incoming word.
    const widths = nodes.map(item => item.offsetWidth), total = widths.reduce((sum, width) => sum + width, 0) + number('word_gap_px') * (nodes.length - 1);
    let cursor = -total / 2; const next = widths.map(width => { const position = cursor + width / 2; cursor += width + number('word_gap_px'); return position; });
    if (nodes.length === 1) {
      const duration = contract.timing.first_word!.scaled_duration_ms / 1000, y = number('first_word_y_px'), blur = number('entry_blur_px');
      gsap.set(node, kineticPose(0, y, number('entry_scale'), blur, 0));
      await runner.tween(node, { keyframes: [{ ...kineticPose(0, y * .35, .998, blur * .45, .78), duration: duration * .58 }, { ...kineticPose(0, 0), duration: duration * .42 }], ease: catalogEase(contract.timing.first_word!.easing), overwrite: 'auto' });
    } else {
      const duration = contract.timing.push!.scaled_duration_ms / 1000;
      const moves = nodes.map((item, index) => {
        const target = next[index];
        if (index === nodes.length - 1) {
          const start = target + number('entry_offset_px'), blur = number('entry_blur_px');
          gsap.set(item, kineticPose(start, 0, number('entry_scale'), blur, 0));
          return runner.tween(item, { keyframes: [{ ...kineticPose(mix(start, target, .72), 0, .998, blur * .38, .84), duration: duration * .6 }, { ...kineticPose(target, 0), duration: duration * .4 }], ease: catalogEase(contract.timing.push!.easing), overwrite: 'auto' });
        }
        gsap.set(item, kineticPose(positions[index], 0));
        return runner.tween(item, { keyframes: [{ ...kineticPose(mix(positions[index], target, .58), 0, 1, number('reflow_blur_px')), duration: duration * .52 }, { ...kineticPose(target, 0), duration: duration * .48 }], ease: catalogEase(contract.timing.push!.easing), overwrite: 'auto' });
      }); await Promise.all(moves);
    }
    positions = next;
    if (runner.active) nodes.forEach((item, index) => gsap.set(item, kineticPose(positions[index], 0)));
  }
  return { nodes, positions };
}

async function kineticExit(runner: TextMotionRunner, nodes: HTMLElement[], positions: number[]) {
  const contract = effects['kinetic-center-build'].exact.showcase, p = contract.renderer.params, duration = contract.timing.exit.scaled_duration_ms / 1000;
  await Promise.all(nodes.map((node, index) => runner.tween(node, { keyframes: [{ ...kineticPose(positions[index], Number(p.exit_y_px) * .45, 1, Number(p.exit_blur_px) * .55, .62), duration: duration * .52 }, { ...kineticPose(positions[index], Number(p.exit_y_px), 1, Number(p.exit_blur_px), 0), duration: duration * .48 }], ease: catalogEase(contract.timing.exit.easing), overwrite: 'auto' })));
}

export type ContinuousTextProps = Omit<HTMLAttributes<HTMLElement>, 'children'> & {
  children?: string; text?: string; phrases?: string[]; effect?: TextEffect; effects?: TextEffect[];
  mode?: 'hero' | 'heading' | 'role' | 'badge'; ambient?: boolean;
  as?: 'span' | 'div' | 'h1' | 'h2' | 'h3' | 'p'; accessibleText?: string;
};

export function ContinuousText({ children, text, phrases, effect, effects: effectList, mode = 'heading', ambient = true, as: Tag = 'span', accessibleText, className = '', ...attributes }: ContinuousTextProps) {
  const allPhrases = phrases?.filter(Boolean).length ? phrases.filter(Boolean) : [text ?? children ?? ''];
  const phraseKey = JSON.stringify(allPhrases), chosenEffect = effect ?? effectList?.[0] ?? (mode === 'hero' ? 'kinetic-center-build' : mode === 'role' ? 'shared-axis-y' : mode === 'badge' ? 'per-word-crossfade' : 'mask-reveal-up');
  const combineFocus = effectList?.includes('focus-blur-resolve') && chosenEffect !== 'focus-blur-resolve';
  const host = useRef<HTMLElement | null>(null), stage = useRef<HTMLSpanElement>(null);
  const { paused, reduced, openingComplete } = useExperience();
  useEffect(() => {
    const element = host.current, visual = stage.current;
    if (!element || !visual || paused || reduced || !openingComplete) return;
    let inView = false, runner: TextMotionRunner | null = null, disposed = false;
    const stop = () => { runner?.dispose(); runner = null; delete element.dataset.textMotionRunning; delete element.dataset.textAmbient; delete element.dataset.textEnhanced; visual.replaceChildren(); };
    const run = async () => {
      if (runner || disposed || !inView || document.hidden || element.contains(document.activeElement)) return;
      const current = new TextMotionRunner(); runner = current;
      gsap.registerPlugin(CustomEase); element.dataset.textMotionRunning = 'true'; element.dataset.contractEffect = chosenEffect;
      try {
        await document.fonts.ready; if (!current.active) return;
        const recipe = effects[chosenEffect].exact.showcase;
        const firstDelay = recipe.runtime.initial_delay_ms;
        if (!(await current.sleep(firstDelay ? firstDelay.min + Math.random() * (firstDelay.max - firstDelay.min) : 0))) return;
        let index = 0;
        const loop = mode === 'role' || mode === 'badge';
        const mount = async () => {
          if (chosenEffect === 'kinetic-center-build') {
            const phrase = document.createElement('span'); visual.replaceChildren(phrase); element.dataset.textEnhanced = 'true';
            const built = await kineticBuild(current, phrase, allPhrases[index]);
            return { phrase, units: built.nodes, kinetic: built };
          }
          const made = makePhrase(allPhrases[index], chosenEffect, false); visual.replaceChildren(made.phrase); element.dataset.textEnhanced = 'true';
          const phases = [current.phase(made.units, chosenEffect, 'enter')];
          if (combineFocus) phases.push(current.phase([made.phrase], 'focus-blur-resolve', 'enter'));
          await Promise.all(phases); return { ...made, kinetic: null };
        };
        let visible = await mount(); element.dataset.textCycle = '0';
        if (!loop) {
          if (!current.active) return;
          // User-selected hero/heading policy overrides repetition of the initial
          // catalog entrance: settle it, then keep a readable additive ambience.
          const settled = makePhrase(allPhrases[index], 'per-character-rise', ambient);
          visual.replaceChildren(settled.phrase); element.dataset.textAmbient = ambient ? 'true' : 'false';
          return;
        }
        while (current.active) {
          element.dataset.playbackState = 'hold'; if (!(await current.sleep(recipe.playback.hold_ms))) break;
          element.dataset.playbackState = 'exit';
          if (visible.kinetic) await kineticExit(current, visible.kinetic.nodes, visible.kinetic.positions);
          else await Promise.all([current.phase(visible.units, chosenEffect, 'exit'), ...(combineFocus ? [current.phase([visible.phrase], 'focus-blur-resolve', 'exit')] : [])]);
          if (!current.active || !(await current.sleep(recipe.playback.micro_delay_ms))) break;
          index = (index + 1) % allPhrases.length; element.dataset.textCycle = String(Number(element.dataset.textCycle || 0) + 1); element.dataset.playbackState = 'enter';
          visible = await mount();
          if (!current.active) break;
          element.dataset.playbackState = 'gap'; if (!(await current.sleep(recipe.playback.gap_ms))) break;
          // The current phrase has already entered. Its next action is exit.
        }
      } catch { if (current.active) stop(); }
    };
    const update = () => { if (disposed) return; if (document.hidden || !inView || element.contains(document.activeElement)) stop(); else void run(); };
    const leaveFocus = () => { queueMicrotask(update); };
    const observer = new IntersectionObserver(entries => { inView = entries[0].isIntersecting; update(); }, { rootMargin: '60px', threshold: .01 }); observer.observe(element);
    element.addEventListener('focusin', update); element.addEventListener('focusout', leaveFocus); document.addEventListener('visibilitychange', update);
    return () => { disposed = true; stop(); observer.disconnect(); element.removeEventListener('focusin', update); element.removeEventListener('focusout', leaveFocus); document.removeEventListener('visibilitychange', update); };
  }, [phraseKey, chosenEffect, combineFocus, mode, ambient, paused, reduced, openingComplete]);

  return <Tag {...attributes} className={`ct-host ct-${mode} ${className}`} ref={node => { host.current = node; }} data-text-effect={chosenEffect}>
    <span className="ct-accessible">{accessibleText ?? (allPhrases.length > 1 ? allPhrases.join('. ') : allPhrases[0])}</span>
    <span className="ct-reserve" aria-hidden="true">{allPhrases.map((phrase, index) => <span className="ct-reserved-phrase" data-first={index === 0} key={index}>{mode === 'hero' || mode === 'heading' ? <ReservedHeading text={phrase} /> : phrase}</span>)}</span>
    <span className="ct-stage" ref={stage} aria-hidden="true" />
  </Tag>;
}
