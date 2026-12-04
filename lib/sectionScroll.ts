import { ScrollTrigger } from 'gsap/ScrollTrigger';

const CAPABILITY_STOPS = [.18, .50, .82];
const DOSSIER_STOPS = { services: .06, about: .48, faq: .86 } as const;
const END_TOLERANCE = 2;

export type ScrollStop = { id: string; start: number; end: number };

export function productionPosition(trigger: ScrollTrigger, progress: number) {
  return Math.max(trigger.start + 1, Math.min(trigger.end - 1, trigger.start + progress * (trigger.end - trigger.start)));
}

export function dossierPosition(trigger: ScrollTrigger, progress: number) {
  return Math.max(trigger.start + 1, Math.min(trigger.end - 1, trigger.start + progress * (trigger.end - trigger.start)));
}

export function measureReadingStops(root: HTMLElement, limit: number): ScrollStop[] {
  const stops: ScrollStop[] = [];
  const clamp = (value: number) => Math.max(0, Math.min(limit, Math.round(value)));
  const add = (id: string, start: number, end = start) => {
    const top = clamp(start);
    if (stops.at(-1)?.start === top) return;
    stops.push({ id, start: top, end: Math.max(top, clamp(end)) });
  };
  const readSection = (id: string, selector: string, start?: number) => {
    const node = root.querySelector<HTMLElement>(selector);
    if (!node?.getClientRects().length) return;
    const flowNode = node.parentElement?.classList.contains('pin-spacer') ? node.parentElement : node;
    const top = flowNode.getBoundingClientRect().top + scrollY;
    add(id, start ?? top, top + node.offsetHeight - innerHeight);
  };

  readSection('main', '.hero', 0);

  const corridor = ScrollTrigger.getById('capability-story');
  if (corridor) {
    CAPABILITY_STOPS.forEach((progress, index) =>
      add(`capability-${index}`, corridor.start + progress * (corridor.end - corridor.start)));
  } else {
    readSection('architecture', '#architecture');
  }

  const work = ScrollTrigger.getById('production-story');
  const track = root.querySelector<HTMLElement>('.immersive-work-track');
  const viewport = track?.parentElement;
  if (work && track && viewport) {
    add('work', work.start);
    const distance = Math.max(1, track.scrollWidth - viewport.clientWidth);
    const baseLeft = track.querySelector<HTMLElement>('[data-work-panel]')?.offsetLeft ?? 0;
    track.querySelectorAll<HTMLElement>('[data-work-panel]').forEach((panel, index) => {
      if (!index) return;
      add(`production-${index}`, productionPosition(work, Math.max(0, panel.offsetLeft - baseLeft) / distance));
    });
  } else {
    readSection('work', '#work');
  }

  readSection('homepage-concepts', '#homepage-concepts');

  const dossier = ScrollTrigger.getById('mission-dossier-story');
  if (dossier) {
    add('arsenal', dossierPosition(dossier, DOSSIER_STOPS.services));
    add('about', dossierPosition(dossier, DOSSIER_STOPS.about));
    add('faq', dossierPosition(dossier, DOSSIER_STOPS.faq));
  } else {
    readSection('arsenal', '#services');
    readSection('about', '#about');
    readSection('faq', '#faq');
  }

  readSection('contact', '#convergence');
  const last = stops.at(-1);
  if (last && last.end < limit - END_TOLERANCE) add('footer', limit);
  return stops;
}
