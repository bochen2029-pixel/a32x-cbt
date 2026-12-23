// people.mjs: somebody to stand beside things: a figure of a person's height and nobody in particular, made of a few round-ended
// strokes, to the scale of the drawing they are in, upright along whatever is up where they stand. MIT.

import { el, g, line, n } from './pen.mjs';

// joints in units of their own height, feet at the origin, facing right: neck, hip, and each limb's bends
const POSES = {
  stand: { neck: [0, -0.81], hip: [0, -0.5], head: [0, -0.925], arms: [[[-0.075, -0.79], [-0.105, -0.62], [-0.1, -0.47]], [[0.075, -0.79], [0.105, -0.62], [0.1, -0.47]]], legs: [[[-0.045, -0.5], [-0.05, -0.26], [-0.052, -0.03]], [[0.045, -0.5], [0.05, -0.26], [0.052, -0.03]]] },
  walk: { neck: [0.03, -0.81], hip: [0, -0.5], head: [0.045, -0.925], arms: [[[0.02, -0.785], [-0.085, -0.64], [-0.055, -0.5]], [[0.035, -0.785], [0.09, -0.63], [0.2, -0.56]]], legs: [[[0, -0.5], [-0.045, -0.26], [-0.18, -0.045]], [[0, -0.5], [0.09, -0.27], [0.135, -0.03]]] },
  climb: { neck: [0.02, -0.81], hip: [-0.02, -0.5], head: [0.02, -0.925], arms: [[[-0.05, -0.79], [-0.12, -0.92], [-0.05, -1.06]], [[0.08, -0.79], [0.14, -0.72], [0.06, -0.86]]], legs: [[[-0.05, -0.5], [-0.13, -0.33], [-0.05, -0.2]], [[0.03, -0.5], [0.07, -0.26], [0.04, -0.03]]] },
  run: { neck: [0.11, -0.79], hip: [0, -0.5], head: [0.16, -0.9], arms: [[[0.09, -0.77], [-0.07, -0.7], [-0.1, -0.56]], [[0.11, -0.77], [0.17, -0.6], [0.3, -0.66]]], legs: [[[0, -0.5], [-0.06, -0.27], [-0.3, -0.22]], [[0, -0.5], [0.17, -0.37], [0.13, -0.1]]] },
};
/** Feet at (x, y), tall points high, leaning `lean` degrees clockwise; facing right, or (flip) left. */
export function person(x, y, tall, { pose = 'stand', lean = 0, c = '#fff', o, flip = false } = {}) {
  const P = POSES[pose], at = (p) => [p[0] * tall, p[1] * tall], limb = (q, w) => el('path', { d: line(q.map(at)), fill: 'none', stroke: c, 'stroke-width': w * tall, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  const top = [P.neck[0] * 0.92 + P.hip[0] * 0.08, P.neck[1] * 0.86 + P.hip[1] * 0.14];
  return g({ transform: `translate(${n(x)} ${n(y)})${lean ? ` rotate(${n(lean)})` : ''}${flip ? ' scale(-1 1)' : ''}`, opacity: o }, ...P.legs.map((l) => limb(l, 0.078)), ...P.arms.map((l) => limb(l, 0.052)), limb([top, [P.hip[0], P.hip[1] - 0.03]], 0.17), el('circle', { cx: P.head[0] * tall, cy: P.head[1] * tall, r: 0.072 * tall, fill: c }));
}
