const stages = [
  { key: 'type', weight: 10, pending: 'INIT / TYPOGRAPHY' },
  { key: 'environment', weight: 15, pending: 'SYNC / ENVIRONMENT' },
  { key: 'station', weight: 20, pending: 'DOCK / ORBITAL BAY' },
  { key: 'portrait', weight: 25, pending: 'SYNC / POINT CLOUD' },
  { key: 'earth', weight: 20, pending: 'CALIBRATE / ORBITAL EARTH' },
  { key: 'warmup', weight: 10, pending: 'CALIBRATE / OPTICS' },
] as const;

type Stage = typeof stages[number]['key'];
const complete = new Set<Stage>();
const listeners = new Set<() => void>();
let unavailable = false;

function notify() {
  for (const listener of listeners) listener();
}

export function markHeroStage(stage: Stage) {
  if (complete.has(stage)) return;
  complete.add(stage);
  notify();
}

export function failHeroPreparation() {
  if (unavailable) return;
  unavailable = true;
  notify();
}

export function readHeroReadiness() {
  const pending = stages.find(stage => !complete.has(stage.key));
  return {
    progress: stages.reduce((sum, stage) => sum + (complete.has(stage.key) ? stage.weight : 0), 0),
    stages: stages.filter(stage => complete.has(stage.key)).map(stage => stage.key).join(' '),
    label: pending?.pending ?? 'READY / ORIGIN',
    unavailable,
    ready: !pending,
  };
}

export function subscribeHeroReadiness(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
