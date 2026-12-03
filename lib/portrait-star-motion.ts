export type PortraitStarState = {
  x: number; y: number; z: number;
  phase: number; elapsed: number;
  captured: boolean; attraction: number;
  anchorX: number; anchorY: number;
};

export type PortraitStarPointer = {
  pointerX: number; pointerY: number;
  pointerActive: boolean; pointerDown: boolean;
  zoom: number; minX: number; maxX: number;
  manualUntil: number;
  pointerInfluence?: number;
};

const TAU = Math.PI * 2;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const damp = (value: number, target: number, speed: number, delta: number) => value + (target - value) * (1 - Math.exp(-speed * delta));

export const createPortraitStar = (): PortraitStarState => ({ x: -1.68, y: -1.05, z: 1.06, phase: .54, elapsed: 0, captured: false, attraction: 0, anchorX: -1.68, anchorY: -1.05 });

/**
 * One continuous position serves orbit, attraction and release. Distances are
 * measured in CSS pixels, so the star has the same reach on phone and desktop.
 * When the pointer comes near the star or bust, the star tracks the mouse; when
 * the pointer stays far away, it resumes its free 3D orbit around the portrait.
 */
export function advancePortraitStar(state: PortraitStarState, input: PortraitStarPointer, delta: number, now: number) {
  const dt = clamp(delta, 0, .05);
  state.elapsed += dt;
  state.phase = (state.phase + dt * .62) % TAU;
  const margin = .23;
  const minX = Math.min(input.minX + margin, input.maxX - margin);
  const maxX = Math.max(input.maxX - margin, minX);
  const centerX = clamp((minX + maxX) * .12, -.25, .25);
  const radiusX = clamp(Math.min(maxX - centerX, centerX - minX), .75, 2.42);
  const lateral = -Math.cos(state.phase) * radiusX;
  const depth = Math.sin(state.phase);
  // The near arc climbs from the lower left to the upper right. The return
  // arc is offset vertically and passes behind the bust.
  const orbitX = centerX + lateral;
  const orbitY = .20 + lateral * .67 - depth * .24;
  const orbitZ = depth * 2.08;
  const distance = Math.hypot(state.x - input.pointerX, state.y - input.pointerY) * Math.max(1, input.zoom);
  const nearBust = Math.abs(input.pointerX) <= 1.75 && input.pointerY >= -2.35 && input.pointerY <= 2.35;
  const pointerAllowed = input.pointerActive && now >= input.manualUntil;
  if (!pointerAllowed) state.captured = false;
  else if (input.pointerDown) state.captured = true;
  else if (state.captured) {
    if (distance > 360 && !nearBust) state.captured = false;
  } else if (distance < 280 || nearBust) {
    state.captured = true;
  }
  const influence = input.pointerDown ? .98 : input.pointerInfluence ?? 1;
  state.attraction = damp(state.attraction, state.captured ? influence : 0, state.captured ? 8.5 : 3.2, dt);
  const reachMinX = minX - .55;
  const reachMaxX = maxX + .55;
  if (state.captured) {
    state.anchorX = clamp(input.pointerX, reachMinX, reachMaxX);
    state.anchorY = clamp(input.pointerY, -2.15, 2.25);
  }
  // Release from the last held point. A far-away cursor must not tug the star
  // during the fading attraction, or its first step would chase that new point.
  const pointerX = clamp(state.anchorX, reachMinX, reachMaxX);
  const pointerY = clamp(state.anchorY, -2.15, 2.25);
  const blend = state.attraction;
  const followRate = state.captured ? 8.5 : 7;
  state.x = damp(state.x, orbitX + (pointerX - orbitX) * blend, followRate, dt);
  state.y = damp(state.y, orbitY + (pointerY - orbitY) * blend, followRate, dt);
  state.z = damp(state.z, orbitZ + (2.08 - orbitZ) * blend, state.captured ? 7.2 : 5.5, dt);
  return state;
}
