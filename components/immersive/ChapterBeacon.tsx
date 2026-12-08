'use client';

import { useEffect, useRef, useState } from 'react';
import { chapters, type Chapter } from '@/lib/chapters';
import { scrollStore, subscribeScrollStore } from '@/lib/scrollStore';
import { useExperience } from '../ExperienceProvider';

type Beat = { act: Chapter; dir: 'down' | 'up'; seq: number };

/**
 * Airlock beat between story chapters: a drifting outline numeral behind the
 * content, a scan sweep across the backdrop and a small HUD chapter card.
 * Purely decorative — the chapter rail already exposes the state to assistive tech.
 */
export function ChapterBeacon() {
  const { paused, reduced, openingComplete, galleryOpen } = useExperience();
  const enabled = openingComplete && !paused && !reduced && !galleryOpen;
  const [beat, setBeat] = useState<Beat | null>(null);
  const clear = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (!enabled) { setBeat(null); return; }
    let previous = scrollStore.activeAct as Chapter;
    let seq = 0;
    const unsubscribe = subscribeScrollStore(() => {
      const act = scrollStore.activeAct as Chapter;
      if (act === previous || !chapters[act]) return;
      const dir = act > previous ? 'down' : 'up';
      previous = act;
      seq += 1;
      setBeat({ act, dir, seq });
      clearTimeout(clear.current);
      clear.current = setTimeout(() => setBeat(null), 2100);
    });
    return () => { unsubscribe(); clearTimeout(clear.current); };
  }, [enabled]);

  if (!beat) return null;
  const { number, label, coordinates } = chapters[beat.act];
  return <div className="chapter-beacon" key={beat.seq} data-dir={beat.dir} data-act={beat.act} aria-hidden="true">
    <span className="chapter-beacon-numeral">{number}</span>
    <span className="chapter-beacon-scan" />
    <span className="chapter-beacon-card">
      <i>SYS.{number} {'//'} {coordinates}</i>
      <b><em>{number}</em>{label}</b>
      <span className="chapter-beacon-meter" />
    </span>
  </div>;
}
