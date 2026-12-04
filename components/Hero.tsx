'use client';

import { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { SplitText } from 'gsap/SplitText';
import { ArrowDownRight, ArrowUpRight, Play } from 'lucide-react';
import { useExperience } from './ExperienceProvider';
import { PortraitStage } from './PortraitStage';
import { AnimatedButton } from './motion/AnimatedButton';
import { openShowreel } from './ShowreelPlayer';
import { PortraitAnchor } from './immersive/PortraitAnchor';
import { HeroLiquid } from './immersive/HeroLiquid';
import { SciFiSectionHeader } from './immersive/SciFiSectionHeader';
import { buildWordSvgData } from './immersive/heroWordmarkPaths';

gsap.registerPlugin(SplitText, useGSAP);

const VINCE_SVG = buildWordSvgData('VINCE');
const ALVAREZ_SVG = buildWordSvgData('ALVAREZ');
const HERO_WORDS = [VINCE_SVG, ALVAREZ_SVG];

export function Hero({ immersive = false }: { immersive?: boolean }) {
  const container = useRef<HTMLElement>(null);
  const entered = useRef(false);
  const { reduced, paused, openingComplete } = useExperience();

  useGSAP(() => {
    if (immersive || !container.current || reduced || paused || !openingComplete || entered.current
      || !matchMedia('(pointer: fine)').matches || scrollY > 80) return;

    entered.current = true;
    const split = SplitText.create(container.current.querySelectorAll('.hero-word'), { type: 'chars', aria: 'none' });
    const animation = gsap.from(split.chars, {
      yPercent: 18, opacity: .72, stagger: .016, duration: .46, ease: 'power3.out',
      onComplete: () => split.revert(),
    });
    return () => { animation.kill(); split.revert(); };
  }, { scope: container, dependencies: [immersive, reduced, paused, openingComplete] });

  const reelTrigger = (
    <button className="hero-reel-link" type="button" onClick={openShowreel}>
      <Play size={14} aria-hidden="true" />
      Watch the showreel
      <span className="hero-reel-duration">0:42</span>
    </button>
  );

  return (
    <section className={`hero portrait-hero editorial-hero${immersive ? ' hero-orbital' : ''}`} ref={container} aria-labelledby="hero-name">
      <div className="hero-composition">
        {immersive && (
          <>
            <h1 id="hero-name" className="hero-name hero-orbital-title">
              <span className="sr-only">Vince Alvarez</span>
              <span className="hero-orbital-letters" data-hero-wordmark aria-hidden="true">
                <span data-wordmark-line>
                  <svg className="hero-wordmark-svg" viewBox={VINCE_SVG.viewBox}>
                    <defs>
                      <linearGradient id="hero-scifi-grad-v" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#ffffff" />
                        <stop offset="60%" stopColor="#f8fdff" />
                        <stop offset="100%" stopColor="#b3e8ff" />
                      </linearGradient>
                    </defs>
                    <path d={VINCE_SVG.d} fill="url(#hero-scifi-grad-v)" />
                  </svg>
                </span>
                <span data-wordmark-line>
                  <svg className="hero-wordmark-svg" viewBox={ALVAREZ_SVG.viewBox}>
                    <path d={ALVAREZ_SVG.d} fill="url(#hero-scifi-grad-v)" />
                  </svg>
                </span>
              </span>
            </h1>
            <PortraitAnchor />
            <HeroLiquid words={HERO_WORDS} />
          </>
        )}
        <div className="hero-copy">
          {immersive ? (
            <p className="hero-description-label">Independent website designer</p>
          ) : (
            <>
              <SciFiSectionHeader chapter={1} context="Independent web designer & developer" />
              <h1 id="hero-name" className="hero-name">
                <span><span className="hero-word">Vince</span></span>{' '}
                <span><span className="hero-word hero-word-second">Alvarez</span></span>
              </h1>
            </>
          )}
          <p className="hero-promise">
            {immersive
              ? 'Custom websites with motion and interactive 3D. Get a fixed-price quote before kickoff.'
              : 'I build custom websites with motion and interactive 3D for small businesses, creators, and agents. You’ll get a fixed-price quote before we start.'}
          </p>
          <div className="hero-actions">
            <AnimatedButton href="#work" motion="interaction" data-arrow-dir="down-right" icon={<ArrowDownRight aria-hidden="true" />}>Explore the work</AnimatedButton>
            <AnimatedButton href="#contact" variant="secondary" motion="interaction" data-arrow-dir="up-right" icon={<ArrowUpRight aria-hidden="true" />}>Request a quote</AnimatedButton>
          </div>
          {!immersive && reelTrigger}
        </div>
        {immersive && <div className="hero-reel-flank">{reelTrigger}</div>}
        {!immersive && <PortraitStage />}
      </div>
    </section>
  );
}
