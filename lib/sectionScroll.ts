import { ScrollTrigger } from 'gsap/ScrollTrigger';

const CAPABILITY_STOPS = [.22, .55, .80];
const WHEEL_IDLE_MS = 180;
const WHEEL_MOMENTUM_STALL_MS = 360;
const WHEEL_THRESHOLD = 24;
const WHEEL_TAIL_FLOOR = 4;
const REVERSE_THRESHOLD = 52;
const END_TOLERANCE = 2;

type Direction = 1 | -1;
type Stop = { id: string; start: number; end: number };
type WheelMode = 'pending' | 'reading' | 'nested' | 'step';

export function productionPosition(trigger: ScrollTrigger, progress: number) {
  // Keep both projects in the pinned viewport, including at the final stop.
  return Math.max(trigger.start + 1, Math.min(trigger.end - 1, trigger.start + progress * (trigger.end - trigger.start)));
}

export function measureReadingStops(root: HTMLElement, limit: number): Stop[] {
  const stops: Stop[] = [];
  const clamp = (value: number) => Math.max(0, Math.min(limit, Math.round(value)));
  const add = (id: string, start: number, end = start) => {
    const top = clamp(start);
    if (stops.at(-1)?.start === top) return;
    stops.push({ id, start: top, end: Math.max(top, clamp(end)) });
  };
  const readSection = (id: string, selector: string, start?: number) => {
    const node = root.querySelector<HTMLElement>(selector);
    if (!node?.getClientRects().length) return;
    // A pin can move its child independently of the page. The spacer stays
    // in normal flow, and the child's height excludes the pin's travel.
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
    const distance = Math.max(1, track.scrollWidth - viewport.clientWidth);
    track.querySelectorAll<HTMLElement>('[data-work-panel]').forEach((panel, index) =>
      add(index ? `production-${index}` : 'work', productionPosition(work, panel.offsetLeft / distance)));
  } else {
    readSection('work', '.work-overview');
  }

  readSection('homepage-concepts', '#homepage-concepts');
  readSection('showreel', '.work-outro');
  readSection('arsenal', '.arsenal-overview');
  readSection('services', '#services');
  readSection('about', '#about');
  readSection('faq', '.immersive-faq');
  readSection('contact', '#convergence');
  const last = stops.at(-1);
  if (last && last.end < limit - END_TOLERANCE) add('footer', limit);
  return stops;
}

export function readingTarget(stops: Stop[], y: number, direction: Direction, delta: number, reading = false) {
  const index = stops.findLastIndex(stop => y >= stop.start - END_TOLERANCE);
  const current = stops[index];
  if (current && ((direction > 0 && y < current.end - END_TOLERANCE) ||
    (direction < 0 && y <= current.end + END_TOLERANCE && y > current.start + END_TOLERANCE))) {
    return { top: Math.min(current.end, Math.max(current.start, y + delta)), reading: true };
  }
  if (reading) return;
  const next = stops[direction > 0 ? index + 1 : current && y > current.end + END_TOLERANCE ? index : index - 1];
  if (next) return { top: direction > 0 ? next.start : next.end, reading: false };
}

export class WheelGesture {
  mode: WheelMode = 'pending';
  private direction: Direction = 1;
  private lastAt = -Infinity;
  private lastDistance = 0;
  private decaying = false;
  private amount = 0;
  private reverse = 0;

  update(delta: number, now: number) {
    const direction: Direction = delta > 0 ? 1 : -1;
    const distance = Math.abs(delta);
    const gap = now - this.lastAt;
    const continuesDecay = direction === this.direction &&
      (distance < this.lastDistance || (distance === this.lastDistance && distance <= WHEEL_TAIL_FLOOR));
    // An established tail can outlive a brief delivery stall. A renewed
    // impulse or reversal still goes through the normal idle decision.
    const carriesStep = this.mode === 'step' && gap < WHEEL_MOMENTUM_STALL_MS && this.decaying && continuesDecay;
    const idle = gap >= WHEEL_IDLE_MS && !carriesStep;
    if (idle) {
      this.direction = direction;
      this.amount = 0;
      this.reverse = 0;
      this.mode = 'pending';
    }
    this.lastAt = now;
    this.lastDistance = distance;
    this.decaying = !idle && continuesDecay;

    const changedDirection = direction !== this.direction;
    if (changedDirection) {
      this.reverse += distance;
      if (this.reverse < REVERSE_THRESHOLD) return;
      this.direction = direction;
      this.amount = this.reverse;
      this.mode = 'pending';
    } else {
      this.amount += distance;
    }
    this.reverse = 0;
    return { direction, distance: this.amount, ready: this.amount >= WHEEL_THRESHOLD, reversed: changedDirection };
  }
}

export function nestedWheelTarget(event: WheelEvent, direction: Direction) {
  for (const node of event.composedPath()) {
    if (!(node instanceof HTMLElement) || node === document.body || node === document.documentElement) continue;
    if (node.scrollHeight <= node.clientHeight + 1 || !/^(auto|scroll|overlay)$/.test(getComputedStyle(node).overflowY)) continue;
    if (direction < 0 ? node.scrollTop > 1 : node.scrollTop + node.clientHeight < node.scrollHeight - 1) return node;
  }
}
