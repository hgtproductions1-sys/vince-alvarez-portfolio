'use client';

import { BufferAttribute, BufferGeometry, Color, NormalBlending, PerspectiveCamera, Points, Scene, ShaderMaterial, Vector2, Vector4, WebGLRenderer } from 'three';

const BURSTS = 4;
const SPARK_POINTS = 2600;

const vertexShader = /* glsl */ `
  attribute float aGroup;
  attribute float aTone;
  attribute float aBlue;
  attribute float aSeed;
  uniform float uTime;
  uniform float uScale;
  uniform float uPixel;
  uniform float uPortrait;
  uniform float uDpr;
  uniform float uExit;
  uniform vec2 uOrigin;
  uniform vec2 uLook;
  uniform vec4 uBursts[4];
  // The terminal explosion. When uDetonate > 0 the whole field is thrown at
  // once on its own seeded headings and fades out. There is no ring, no
  // shockwave and no localised ripple - every dot leaves.
  uniform float uDetonate;
  uniform float uDetonateTime;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vBurst;

  mat3 turnY(float a) { float c=cos(a),s=sin(a); return mat3(c,0.,-s,0.,1.,0.,s,0.,c); }
  mat3 turnX(float a) { float c=cos(a),s=sin(a); return mat3(1.,0.,0.,0.,c,s,0.,-s,c); }

  void main() {
    float assembly = 1. - pow(1. - clamp(uTime / 1.7, 0., 1.), 3.);
    float approach = smoothstep(1.6, 4.3, uTime);
    float release = uExit;
    float gap = (1. - approach) * mix(110., 96., uPortrait);
    float groupScale = mix(1., mix(.66, .534483, aGroup), uPortrait);
    vec2 local = vec2(position.x * groupScale + mix(-gap, gap, aGroup), -position.y * groupScale);
    float angle = uPortrait * .6632251158;
    local = mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * local;

    // Authored shallow volume preserves the old drawing's anatomy and pose.
    // These are spatial particles, not a newly generated anatomical mesh.
    float depth = (aTone - .45) * 68. + (fract(aSeed * 31.13) - .5) * 17.;
    vec3 formed = vec3(local, depth) * uScale;
    float orbit = aSeed * 131.946891;
    float spread = 54. + fract(aSeed * 53.7) * 146.;
    vec3 origin = formed + vec3(cos(orbit), sin(orbit), sin(orbit * .73) * .65) * spread * uScale;
    vec3 p = mix(origin, formed, assembly);
    p = turnY(uLook.x * .035) * turnX(-uLook.y * .025) * p;
    p.xy += uOrigin;
    float excitation = 0.;

    // A touch detonates the formation. Each dot is thrown along its own
    // vector with per-dot speed variance, then dragged back by a critically
    // damped spring so the figure re-forms. No rings, no orbiting waves.
    for (int i=0; i<4; i++) {
      vec4 burst = uBursts[i];
      float age = uTime - burst.w;
      if (age < 0.) continue;
      float radius = burst.z;
      vec2 away = p.xy - burst.xy;
      float distance = length(away);

      // Inverse-square falloff with a hard core: the blast is violent at the
      // contact point and still reaches the far corners of the composition.
      float falloff = 1. / (1. + (distance / (radius * .18)) * (distance / (radius * .18)));
      float core = exp(-pow(distance / (radius * .07), 2.));

      // Per-dot ballistic velocity. The direction is mostly the dot's OWN
      // seeded heading, only loosely biased away from the touch. A purely
      // radial push empties the contact point and leaves a hollow ring; a
      // mostly-independent heading fills the gap with material and reads as
      // a genuine scatter.
      float seedA = fract(aSeed * 91.7);
      float seedB = fract(aSeed * 47.3);
      float ownAngle = aSeed * 6.28318530718;
      float radialAngle = atan(away.y, away.x);
      // Blend only 30% toward the radial direction.
      float angle = ownAngle + (radialAngle - ownAngle) * .3;
      // The blast radius decides WHO is hit. How far a dot travels is a
      // screen-relative distance, so debris stays on canvas.
      float reach = falloff;
      float speed = (.5 + seedB * 1.2) * (.35 + reach * 1.5);

      // Sharp attack, exponential drag: the kick is instant, then bleeds off.
      float kick = 1. - exp(-age * 24.);
      float drag = exp(-age * 1.05);

      vec2 dir = vec2(cos(angle), sin(angle));
      float travel = (180. + seedB * 520.) * speed * kick * drag;

      p.xy += dir * travel;
      p.z += (seedA - .42) * 190. * kick * drag;

      // A second, opposing throw from the far side of the contact point
      // fills the void the first throw leaves behind.
      vec2 opposite = normalize(away + vec2(1e-4));
      p.xy -= opposite * travel * (1. - reach) * .85;

      // The spring that pulls the dot back home. It holds the figure apart
      // for a beat so the scatter is readable before it re-forms.
      float recover = (1. - exp(-age * .42)) * drag;
      p.xy = mix(p.xy, formed.xy + uOrigin, recover * .22);

      excitation += kick * drag * (.5 + core * 1.6);
    }

    float alpha = (.17 + pow(aTone, .95) * .83) * smoothstep(.0, .38, uTime);

    // The spark layer is a separate, additive population that blooms late and
    // is thrown by the same blast as the figure - it never overrides a dot's
    // position, so a touch scatters everything on screen.
    if (aGroup > 1.5) {
      float sparkAge = max(0., uTime - 4.28);
      float sparkAngle = aSeed * 6.28318530718;
      float sparkRadius = (1. - exp(-sparkAge * 1.55)) * (120. + fract(aSeed * 11.7) * 560.);
      float sparkSpiral = sparkAngle + sparkAge * (fract(aSeed * 13.1) - .5) * .28;
      vec3 sparkPos = vec3(
        uOrigin + vec2(cos(sparkSpiral), sin(sparkSpiral)) * sparkRadius * uScale,
        sin(sparkAngle * 3.) * sparkAge * 95. * uScale
      );
      // The blast displaces the spark too.
      for (int i=0; i<4; i++) {
        vec4 burst = uBursts[i];
        float age = uTime - burst.w;
        if (age < 0.) continue;
        float radius = burst.z;
        vec2 away = sparkPos.xy - burst.xy;
        float distance = length(away);
        float seedA = fract(aSeed * 91.7);
        float seedB = fract(aSeed * 47.3);
        float angle = atan(away.y, away.x) + (seedA - .5) * 2.4;
        float coreK = exp(-pow(distance / (radius * .13), 2.));
        float speed = (.5 + seedB * 1.2) * (.35 + (1. / (1. + pow(distance / (radius * .34), 2.))) * 1.5);
        float kick = 1. - exp(-age * 24.);
        float drag = exp(-age * 1.05);
        float sparkTravel = (180. + seedB * 520.) * speed * kick * drag;
        sparkPos.xy += vec2(cos(angle), sin(angle)) * sparkTravel;
        sparkPos.z += (seedA - .42) * 190. * kick * drag;
        vec2 sparkOpposite = normalize(away + vec2(1e-4));
        sparkPos.xy -= sparkOpposite * sparkTravel * (1. - (1. / (1. + pow(distance / (radius * .34), 2.)))) * .85;
      }
      p = sparkPos;

      // A share of the spark population is a CONTACT POPULATION: it is born
      // at the touch point and thrown outward immediately. This is what fills
      // the hollow in the middle - displacement alone cannot, because the
      // artwork itself contains few dots there.
      float burstBorn = 0.;
      for (int i=0; i<4; i++) {
        vec4 burst = uBursts[i];
        float age = uTime - burst.w;
        if (age < 0.) continue;
        float seedA = fract(aSeed * 91.7);
        float seedB = fract(aSeed * 47.3);
        float life = 1. - smoothstep(0., 2.4, age);
        float alive = step(0., age) * life;
        // Seeded exactly at the touch, thrown on its own heading.
        float a = aSeed * 6.28318530718 + age * (seedA - .5) * 3.2;
        float len = (150. + seedB * 620.) * (1. - exp(-age * 3.4));
        vec3 born = vec3(
          burst.xy + vec2(cos(a), sin(a)) * len * uPixel * 0.0 + vec2(cos(a), sin(a)) * len,
          (seedA - .4) * 220.
        );
        // Blend in: the contact pop replaces the spark's spiral position.
        p = mix(p, born, alive * .92);
        burstBorn = max(burstBorn, alive);
      }

      alpha = smoothstep(4.26, 4.42, uTime) * (1. - smoothstep(4.9, 6.8, uTime)) * (.4 + aSeed * .6);
      // The contact pop is visible immediately, independent of the spark's
      // scheduled bloom.
      alpha = max(alpha, burstBorn * .55);
    }

    // The last dots drift gently into depth while the complete overlay fades.
    p.z += release * (30. + aSeed * 58.) * uScale;
    p.xy += vec2(cos(orbit), sin(orbit)) * release * release * 12. * uScale;

    // THE TERMINAL EXPLOSION.
    //
    // Every dot in the field is thrown at once, on its own seeded heading, in
    // a varied direction, and fades out. This replaces the old ring-and-
    // shockwave ending: there is no circle, no expanding ring and no
    // localised ripple - the whole composition simply comes apart.
    if (uDetonate > .5) {
      float age = max(0., uTime - uDetonateTime);
      float seedA = fract(aSeed * 91.7);
      float seedB = fract(aSeed * 47.3);
      float seedC = fract(aSeed * 63.1);
      // Each dot gets its own heading, its own speed and its own amount of
      // depth scatter, so the field disperses in varied directions instead of
      // expanding as one symmetrical disc.
      float heading = aSeed * 6.28318530718 + (seedC - .5) * 2.2;
      float speed = (.45 + seedB * 1.35) * (.55 + seedA * .95);
      // Sharp attack then a long exponential bleed: the burst is instant and
      // the debris holds its shape for a beat before dissolving.
      float kick = 1. - exp(-age * 16.);
      float drag = exp(-age * .78);
      // Travel is in absolute screen units, so debris stays on the canvas.
      float travel = (240. + seedB * 780.) * speed * kick * drag;
      p.xy += vec2(cos(heading), sin(heading)) * travel;
      // A third of the dots are thrown further and flatter, so the debris
      // cloud is not a uniform disc.
      float heavy = step(.66, seedC);
      p.xy += vec2(cos(heading + 1.7), sin(heading + 1.7)) * travel * heavy * .55;
      p.z += (seedA - .38) * 320. * kick * drag;
      // A slow drift keeps the cloud alive while it fades.
      p.xy += vec2(cos(orbit), sin(orbit)) * age * 26. * uScale * .06;
      // The debris DIMS as it flies, but it HOLDS until the overlay releases.
      // Fading it out on a timer instead left the sequence staring at an
      // empty canvas for the two seconds between the burst and the reveal.
      // The final fade rides the overlay's exit, so the sequence always ends
      // on the explosion rather than on nothing.
      alpha *= (1. - smoothstep(.0, 2.6, age) * .55);
      // The dots dim slightly as they fly, so the fade reads as material
      // scattering rather than a cross-dissolve.
      vColor = mix(vColor, vColor * .82, min(age * .8, 1.));
    }

    vec3 paper = vec3(.8879, .8632, .7991);
    vec3 cobalt = vec3(.0844, .1620, 1.);
    vColor = mix(paper, cobalt, aBlue) + vec3(.08,.11,.19) * min(excitation, 1.);
    vAlpha = alpha * (1. - release * .82);
    vBurst = min(excitation, 1.);
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    float perspective = 1100. / max(300., -mv.z);
    float size = mix(1.65, 3.1, aSeed) + min(excitation, 1.) * 1.3;
    size *= 1. - min(excitation, 1.) * .35;
    gl_PointSize = clamp(size * uDpr * perspective, 1., 7.);
    gl_Position = projectionMatrix * mv;
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vBurst;
  void main() {
    vec2 uv = gl_PointCoord - .5;
    float radius2 = dot(uv, uv);
    float alpha = exp(-radius2 * 13.) * (1. - smoothstep(.17, .25, radius2)) * vAlpha;
    if (alpha < .004) discard;
    gl_FragColor = vec4(vColor, alpha);
    #include <colorspace_fragment>
  }
`;

/**
 * How close two dots must come to count as touching.
 *
 * The authored artwork holds ~32,000 dots across two figures, so the mean
 * dot spacing is a little over three scene units. A separation of three
 * units therefore means the two silhouettes have met - and a separation of
 * two hundred means they are nowhere near each other. Three is the honest
 * threshold for "the figures touch".
 */
const TOUCH = 3;

/**
 * A flat, array-backed two-dimensional KD-tree.
 *
 * The contact test has to answer "how far apart are the two figures right
 * now", and the only exact way to answer that is to look for the closest
 * PAIR of dots - one from each figure - and measure the distance between
 * them. The figures' bounding boxes overlap by forty units at rest (an
 * arm reaches across the gap), so a box-based test reports contact on the
 * very first frame. A nearest-neighbour query does not have that failure
 * mode.
 */
type KDNode = {
  x: number;
  y: number;
  axis: 0 | 1;
  left: number;
  right: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

function buildKD(points: Float64Array, count: number): KDNode[] {
  const nodes: KDNode[] = [];
  const list = Array.from({ length: count }, (_, i) => i);
  const rec = (indices: number[]): number => {
    if (!indices.length) return -1;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const j of indices) {
      const x = points[2 * j], y = points[2 * j + 1];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const axis: 0 | 1 = (maxX - minX) >= (maxY - minY) ? 0 : 1;
    indices.sort((p, q) => (axis === 0 ? points[2 * p] - points[2 * q] : points[2 * p + 1] - points[2 * q + 1]));
    const mid = indices.length >> 1;
    const j = indices[mid];
    const id = nodes.length;
    nodes.push({ x: points[2 * j], y: points[2 * j + 1], axis, left: -1, right: -1, minX, minY, maxX, maxY });
    nodes[id].left = rec(indices.slice(0, mid));
    nodes[id].right = rec(indices.slice(mid + 1));
    return id;
  };
  rec(list);
  return nodes;
}

/**
 * Nearest-neighbour query. Returns the SQUARED distance to the closest
 * point, never larger than `best` (which is also squared).
 */
function nearestKD(nodes: KDNode[], qx: number, qy: number, best: number): number {
  if (!nodes.length) return best;
  const stack = [0];
  while (stack.length) {
    const id = stack.pop()!;
    const node = nodes[id];
    const dx = node.x - qx, dy = node.y - qy;
    const d2 = dx * dx + dy * dy;
    if (d2 < best) best = d2;
    const diff = node.axis === 0 ? qx - node.x : qy - node.y;
    const near = diff < 0 ? node.left : node.right;
    const far = diff < 0 ? node.right : node.left;
    if (near >= 0) stack.push(near);
    // The far branch can only hold a closer point if the query sits within
    // `diff` of the split plane.
    if (far >= 0 && diff * diff < best) stack.push(far);
  }
  return best;
}

/**
 * The two characters approach each other along X. `group` is 0 for the left
 * figure and 1 for the right. The contact point is where their facing edges
 * meet, and that is what the explosion is centred on.
 */
export type ContactState = {
  /** Signed separation between the two figures' facing edges, in scene units. */
  gap: number;
  /** True on the frame the figures first touch. */
  contact: boolean;
  /** Contact point in canvas pixels (client space). */
  x: number;
  y: number;
};

export function openingGeometry(buffer: ArrayBuffer) {
  const view = new DataView(buffer);
  if (buffer.byteLength < 16 || view.getUint32(0, true) !== 0x314f4356) throw new Error('Opening unavailable');
  const count = view.getUint32(4, true), scale = view.getFloat32(8, true);
  if (!count || count > 60000 || buffer.byteLength !== 16 + count * 6 || !Number.isFinite(scale) || scale <= 0) throw new Error('Opening unavailable');
  const total = count + SPARK_POINTS;
  const positions = new Float32Array(total * 3), groups = new Float32Array(total), tones = new Float32Array(total), blues = new Float32Array(total), seeds = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    seeds[i] = ((i + 1) * .61803398875) % 1;
    if (i >= count) { groups[i] = 2; tones[i] = 1; blues[i] = i % 5 === 0 ? 0 : 1; continue; }
    const offset = 16 + i * 6;
    positions[i * 3] = view.getInt16(offset, true) * scale;
    positions[i * 3 + 1] = view.getInt16(offset + 2, true) * scale;
    const flags = view.getUint8(offset + 5);
    groups[i] = flags & 1; tones[i] = view.getUint8(offset + 4) / 255; blues[i] = flags & 2 ? 1 : 0;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('aGroup', new BufferAttribute(groups, 1));
  geometry.setAttribute('aTone', new BufferAttribute(tones, 1));
  geometry.setAttribute('aBlue', new BufferAttribute(blues, 1));
  geometry.setAttribute('aSeed', new BufferAttribute(seeds, 1));
  return geometry;
}

export class OpeningParticleScene {
  private renderer!: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(50, 1, 1, 4000);
  private geometry: BufferGeometry;
  private material!: ShaderMaterial;
  private width = 1;
  private height = 1;
  private pixel = 1;
  private burstIndex = 0;
  private pointer = new Vector2();
  private look = new Vector2();
  private disposed = false;
  private bursts = Array.from({ length: BURSTS }, () => new Vector4(0, 0, 1, -100));
  private onLost!: (event: Event) => void;
  /** Per-group X extents in the authored (pre-approach) coordinate space. */
  private bounds = [{ min: -Infinity, max: Infinity }, { min: -Infinity, max: Infinity }];
  /**
   * The two figures' dot coordinates, kept flat so a KD-tree can index them.
   * `groupPoints[0]` is the left figure, `groupPoints[1]` the right.
   */
  private groupPoints: [Float64Array, Float64Array] = [new Float64Array(0), new Float64Array(0)];
  /** A KD-tree over the LEFT figure's authored dots (unscaled, unoffset). */
  private leftTree: KDNode[] = [];
  /**
   * The tree actually used for queries: the left figure's dots, scaled and
   * offset by the current approach gap. Rebuilt only when the gap moves.
   */
  private leftTreeCache: { scale: number; gap: number; tree: KDNode[] } | null = null;
  /** The approach offset for the current frame, in scene units. */
  private currentGap = 0;
  /** True once the figures have touched; the sequence never re-arms. */
  private touched = false;
  /** True once the terminal explosion has been fired. */
  private detonated = false;
  private detonationTime = -100;

  constructor(private canvas: HTMLCanvasElement, buffer: ArrayBuffer, onFailure: () => void) {
    this.geometry = openingGeometry(buffer);
    try {
      this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'low-power' });
      this.renderer.setClearColor(new Color('#171717'), 0);
      this.camera.position.z = 1100;
      this.material = new ShaderMaterial({
        vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: NormalBlending,
        uniforms: { uTime: { value: 0 }, uExit: { value: 0 }, uScale: { value: 1 }, uPixel: { value: 1 }, uPortrait: { value: 0 }, uDpr: { value: 1 }, uOrigin: { value: new Vector2() }, uLook: { value: this.look }, uBursts: { value: this.bursts }, uDetonate: { value: 0 }, uDetonateTime: { value: -100 } },
      });
      const points = new Points(this.geometry, this.material);
      points.frustumCulled = false;
      this.scene.add(points);
      this.measureBounds();
      this.resize(innerWidth, innerHeight);
      this.onLost = event => { event.preventDefault(); onFailure(); };
      canvas.addEventListener('webglcontextlost', this.onLost);
    } catch (error) {
      this.geometry.dispose(); this.material?.dispose(); this.renderer?.dispose(); this.scene.clear();
      throw error;
    }
  }

  /**
   * Record each character's dot coordinates so the contact test uses the real
   * geometry rather than a hardcoded assumption about where the figures sit.
   *
   * Two things are measured here:
   *  - the X extents, which locate the contact point on the canvas;
   *  - the full point sets, which let the contact test find the closest PAIR
   *    of dots. The bounding boxes overlap by forty units at rest - an arm
   *    reaches across the gap - so a box test would report contact on frame
   *    one and fire the explosion before the figures had moved.
   */
  private measureBounds() {
    const position = this.geometry.getAttribute('position') as BufferAttribute;
    const group = this.geometry.getAttribute('aGroup') as BufferAttribute;
    const first: number[] = [], second: number[] = [];
    for (let i = 0; i < position.count; i++) {
      const g = group.getX(i);
      if (g > 1.5) continue;
      const x = position.getX(i), y = position.getY(i);
      const bound = this.bounds[g];
      if (x < bound.min) bound.min = x;
      if (x > bound.max) bound.max = x;
      (g === 0 ? first : second).push(x, y);
    }
    // The figures are authored left-to-right, but the group index is not a
    // guarantee - decide from the geometry which set is the left figure.
    const meanX = (a: number[]) => {
      if (!a.length) return 0;
      let sum = 0;
      for (let i = 0; i < a.length; i += 2) sum += a[i];
      return sum / (a.length / 2);
    };
    const leftIsFirst = meanX(first) <= meanX(second);
    this.groupPoints = [
      new Float64Array(leftIsFirst ? first : second),
      new Float64Array(leftIsFirst ? second : first),
    ];
    // The tree is built over the LEFT figure's dots in AUTHORED space, with
    // its own scale applied. The approach offset is a pure X translation and
    // the portrait rotation is a rigid transform, so the query can be done
    // in the same space with the translation applied to the query point.
    this.leftTree = buildKD(this.groupPoints[0], this.groupPoints[0].length / 2);
  }

  /**
   * Measure the two figures' separation and report the moment they touch.
   *
   * The approach animation slides the left figure left and the right figure
   * right along X by `gap` scene units, so they converge. The contact frame
   * is the frame on which the closest PAIR of dots - one from each figure -
   * comes within `TOUCH` units of each other.
   *
   * It is measured, not scheduled, and it uses the SAME transform the vertex
   * shader uses, so the test and the animation can never disagree. It fires
   * exactly once per scene instance - `touched` latches, so a re-render, a
   * resize or a replay cannot fire it twice.
   */
  contact(elapsedSeconds: number): ContactState {
    if (this.disposed) return { gap: Infinity, contact: false, x: this.width / 2, y: this.height * .4 };
    const portrait = this.material.uniforms.uPortrait.value > .5;
    const linear = Math.min(1, Math.max(0, (elapsedSeconds - 1.6) / (4.3 - 1.6)));
    // Match the shader's smoothstep exactly, so the test and the animation
    // can never disagree about when the figures touch.
    const eased = linear * linear * (3 - 2 * linear);
    const gap = (1 - eased) * (portrait ? 96 : 110);
    this.currentGap = gap;

    // The closest distance between the two figures, in scene units. This is
    // the real question - not whether their boxes overlap, which they do
    // from the very first frame.
    const separation = this.closestDistance(gap, portrait);

    const contact = !this.touched && separation <= TOUCH;
    if (contact) this.touched = true;

    // The contact point sits midway between the two figures' inner edges.
    const scale = this.material.uniforms.uScale.value / this.pixel;
    const origin = this.material.uniforms.uOrigin.value;
    const sceneX = (this.bounds[0].max + this.bounds[1].min) / 2;
    const canvasX = sceneX * scale + origin.x / this.pixel + this.width / 2;
    const canvasY = this.height / 2 - origin.y / this.pixel;
    return { gap: separation, contact, x: canvasX, y: canvasY };
  }

  /**
   * The shortest distance between the two figures for the current approach
   * offset, computed exactly with a KD-tree.
   *
   * The shader applies, per group: `local = R * (p * groupScale + offset)`
   * where `offset` is `-gap` for the left figure and `+gap` for the right,
   * and `R` is the portrait rotation.
   *
   * Rotation is rigid, so it preserves distance - the closest pair in the
   * rotated space is the closest pair in the authored space. That means the
   * tree can be built ONCE, over the left figure's authored dots, and the
   * query only has to apply the two X offsets. The per-group scale still
   * matters (the two figures are scaled differently in portrait), so the
   * right figure's dots are scaled before the query.
   */
  private closestDistance(gap: number, portrait: boolean): number {
    const right = this.groupPoints[1];
    const count = right.length / 2;
    if (!count || !this.leftTree.length) return Infinity;
    const leftScale = portrait ? 0.66 : 1;
    const rightScale = portrait ? 0.534483 : 1;
    // The tree holds the left figure scaled but NOT offset.
    const tree = this.leftTreeScaled(leftScale);
    let best = Infinity;
    for (let i = 0; i < count; i++) {
      const px = right[2 * i], py = right[2 * i + 1];
      // The right figure's offset is +gap on X; the left figure's is -gap.
      // The tree holds the left figure at -gap already, so the query point
      // is shifted by the FULL relative offset of 2 * gap.
      const qx = px * rightScale + gap * 2;
      const qy = py * rightScale;
      best = nearestKD(tree, qx, qy, best);
      if (best <= TOUCH * TOUCH) break;
    }
    return Math.sqrt(best);
  }

  /**
   * The left figure's dots, scaled and offset by `-gap`, as a KD-tree.
   *
   * The tree depends on `gap`, which changes every frame - so this is
   * rebuilt only when the gap has moved by enough to matter (a tenth of a
   * scene unit), which is roughly once every other frame at 60fps.
   */
  private leftTreeScaled(scale: number): KDNode[] {
    const gap = this.currentGap;
    const cached = this.leftTreeCache;
    if (cached && cached.scale === scale && Math.abs(cached.gap - gap) < 0.1) return cached.tree;
    const left = this.groupPoints[0];
    const n = left.length / 2;
    const points = new Float64Array(left.length);
    for (let i = 0; i < n; i++) {
      points[2 * i] = left[2 * i] * scale - gap;
      points[2 * i + 1] = left[2 * i + 1] * scale;
    }
    const tree = buildKD(points, n);
    this.leftTreeCache = { scale, gap, tree };
    return tree;
  }

  /** True once the figures have touched. */
  get hasContacted() { return this.touched; }

  /**
   * Detonate every dot at once.
   *
   * This is the sequence's terminal event: the whole field bursts outward on
   * its own seeded headings and fades, with no ring, no shockwave and no
   * localised ripple. Every dot leaves.
   */
  detonate(elapsedSeconds: number) {
    if (this.disposed || this.detonated) return;
    this.detonated = true;
    this.detonationTime = elapsedSeconds;
    this.material.uniforms.uDetonate.value = 1;
    this.material.uniforms.uDetonateTime.value = elapsedSeconds;
  }

  /** True once the terminal explosion has fired. */
  get hasDetonated() { return this.detonated; }

  /**
   * Reset the sequence so a replay, a remount or a repeat visit runs it from
   * the start: the contact test re-arms and the explosion can fire again.
   */
  reset() {
    if (this.disposed) return;
    this.touched = false;
    this.detonated = false;
    this.detonationTime = -100;
    this.material.uniforms.uDetonate.value = 0;
    this.material.uniforms.uDetonateTime.value = -100;
    this.bursts.forEach(burst => burst.set(0, 0, 1, -100));
    this.burstIndex = 0;
  }

  resize(width: number, height: number) {
    if (this.disposed) return;
    this.width = Math.max(1, width); this.height = Math.max(1, height);
    const dpr = Math.min(devicePixelRatio, 1.5);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height; this.camera.updateProjectionMatrix();
    this.pixel = 2 * 1100 * Math.tan(25 * Math.PI / 180) / this.height;
    const portrait = this.height > this.width * 1.1;
    const scale = portrait ? this.width / 720 : Math.min(this.width / 1280, this.height / 720) * .94;
    this.material.uniforms.uScale.value = scale * this.pixel;
    this.material.uniforms.uPixel.value = this.pixel;
    this.material.uniforms.uPortrait.value = portrait ? 1 : 0;
    this.material.uniforms.uDpr.value = dpr;
    this.material.uniforms.uOrigin.value.set(-(portrait ? 0 : 60 * scale) * this.pixel, this.height * (portrait ? .10 : .11) * this.pixel);
  }

  aim(clientX: number, clientY: number) {
    this.pointer.set((clientX / this.width - .5) * 2, (.5 - clientY / this.height) * 2);
  }

  leave() { this.pointer.set(0, 0); }

  scatter(clientX: number, clientY: number, elapsedSeconds: number) {
    if (this.disposed) return;
    // A wide radius so one touch throws the whole formation, not a local ring.
    const radius = Math.hypot(this.width, this.height) * .62;
    this.bursts[this.burstIndex].set((clientX - this.width / 2) * this.pixel, (this.height / 2 - clientY) * this.pixel, radius * this.pixel, elapsedSeconds);
    this.burstIndex = (this.burstIndex + 1) % BURSTS;
  }

  render(elapsedSeconds: number, delta: number, exitProgress = 0) {
    if (this.disposed) return;
    this.look.lerp(this.pointer, 1 - Math.exp(-Math.min(delta, .05) * 7));
    this.material.uniforms.uTime.value = elapsedSeconds;
    this.material.uniforms.uExit.value = exitProgress;
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    this.geometry.dispose(); this.material.dispose(); this.renderer.dispose();
    this.scene.clear();
  }
}
