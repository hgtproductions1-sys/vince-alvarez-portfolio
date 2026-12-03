/** Viewport coordinates shared by the HTML reveal and the live wordmark shader. */
export const heroLiquid = {
  x: 0, y: 0, radius: 0, strength: 0, wordmarkStrength: 0, angle: 0, stretch: 0, phase: 0,
};

export const LIQUID_WORDMARK_COLORS = {
  top: '#8eeeff',
  middle: '#24d7ff',
  bottom: '#259aff',
};

export function stepLiquidStretch(position: number, velocity: number, target: number, dt: number) {
  // A spring approximates capillary recoil. Damping lets the lobe settle as the pointer slows.
  const steps = Math.max(1, Math.ceil(dt * 120));
  const step = dt / steps;
  for (let i = 0; i < steps; i++) {
    velocity += ((target - position) * 300 - velocity * 19) * step;
    position += velocity * step;
  }
  return { position: Math.max(-.08, Math.min(.4, position)), velocity };
}

export function liquidOutline(left: number, top: number) {
  const { x, y, radius, angle, stretch, phase } = heroLiquid;
  const c = Math.cos(angle), s = Math.sin(angle);
  const segments = 24;
  const vertices = Array.from({ length: segments }, (_, i) => {
    const t = i * 2 * Math.PI / segments;
    const edge = 1 + .066 * Math.sin(3 * t + phase) + .032 * Math.cos(5 * t - phase * .7);
    const along = Math.cos(t) * radius * (1 + stretch) * edge;
    const across = Math.sin(t) * radius * (1 - stretch * .31) * edge;
    return [x - left + along * c - across * s, y - top + along * s + across * c]
  });
  const curves = vertices.map((point, i) => {
    const before = vertices[(i + segments - 1) % segments];
    const next = vertices[(i + 1) % segments];
    const after = vertices[(i + 2) % segments];
    const startTangent = point.map((value, axis) => value + (next[axis] - before[axis]) / 6);
    const endTangent = next.map((value, axis) => value - (after[axis] - point[axis]) / 6);
    return [...startTangent, ...endTangent, ...next].map(value => value.toFixed(1)).join(' ');
  });
  return 'M' + vertices[0].map(value => value.toFixed(1)).join(' ') + 'C' + curves.join('C') + 'Z';
}

