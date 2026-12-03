export const PORTRAIT_BURST_SLOTS = 4;

export type PortraitBurst = {
  x: number;
  y: number;
  radius: number;
  startedAt: number;
};

export const createPortraitBursts = (): PortraitBurst[] =>
  Array.from({ length: PORTRAIT_BURST_SLOTS }, () => ({
    x: 0,
    y: 0,
    radius: 1,
    startedAt: -100,
  }));

export function registerPortraitBurst(
  bursts: PortraitBurst[],
  index: number,
  x: number,
  y: number,
  radius: number,
  startedAt: number,
) {
  if (bursts.length !== PORTRAIT_BURST_SLOTS) throw new Error('Portrait burst buffer must have four slots');
  const slot = ((index % PORTRAIT_BURST_SLOTS) + PORTRAIT_BURST_SLOTS) % PORTRAIT_BURST_SLOTS;
  Object.assign(bursts[slot], { x, y, radius, startedAt });
  return (slot + 1) % PORTRAIT_BURST_SLOTS;
}

// Mirrors the bust shader's time envelope for a point at a normalized distance
// from the click. The radial falloff is applied independently in the shader.
export function portraitBurstResponse(age: number, distance = 0) {
  const time = age - distance * .16;
  if (time <= 0 || time >= 2.45) return 0;
  const edge = Math.min(1, Math.max(0, (time - 1.8) / .65));
  const fade = 1 - edge * edge * (3 - 2 * edge);
  return time * Math.exp(-time * 4.2) * 11.42 * fade;
}
