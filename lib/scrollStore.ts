/** Imperative scene input. Never subscribe a React component to frame-level values. */
export type ImmersiveAct = 1 | 2 | 3 | 4 | 5;
export const backdropKeys = ['hero', 'architecture', 'work', 'concepts', 'showreel', 'arsenal', 'services', 'about', 'faq', 'contact'] as const;
export type BackdropKey = typeof backdropKeys[number];
export type ScrollSnapshot = {
  scrollProgress: number;
  sceneProgress: number;
  scrollVelocity: number;
  activeAct: ImmersiveAct;
  actProgress: number;
  architectureProgress: number | null;
  workProgress: number | null;
  dossierProgress: number | null;
  backdrop: BackdropKey;
  backdropProgress: number;
  pointer: { x: number; y: number };
  paused: boolean;
  reduced: boolean;
  visible: boolean;
  openingComplete: boolean;
};

export const ACT_STOPS = [0, .16, .38, .64, .86, 1] as const;
export const scrollStore: ScrollSnapshot = {
  scrollProgress: 0, sceneProgress: 0, scrollVelocity: 0,
  activeAct: 1, actProgress: 0, architectureProgress: null, pointer: { x: 0, y: 0 },
  workProgress: null, dossierProgress: null,
  backdrop: 'hero', backdropProgress: 0,
  paused: false, reduced: true, visible: true, openingComplete: false,
};
const listeners = new Set<() => void>();
export const clampProgress = (value: number) => Math.max(0, Math.min(1, value));
export function subscribeScrollStore(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function publishScrollStore() {
  for (const listener of listeners) listener();
}
export function updateScrollStore(patch: Partial<ScrollSnapshot>) {
  Object.assign(scrollStore, patch);
  publishScrollStore();
}
