// How a long house on the open Ring is a row of fronts, each its own width, its own wash and its own trim, as plain
// numbers: the land seen from the air paints them (ring-built.js) by the rule the houses near a walker are built by
// (ground-house.js), so that a house keeps its colours and its arcades as one comes down to it. No three.js here. MIT.

import { land, toSegment, wrapS } from './ring-land.js';
import { rng } from './paint.js';

export const BAY_M = 2.9, STOREY_M = 3.05;   // m: a bay's width at least, and a storey

// The washes a front may have, by its town's tone: of lime and earth, no two neighbours alike (linear light)
export const WASHES = [
  [[0.66, 0.52, 0.31], [0.69, 0.62, 0.49], [0.62, 0.42, 0.33], [0.60, 0.40, 0.25], [0.70, 0.66, 0.57], [0.57, 0.56, 0.42], [0.66, 0.55, 0.42]],
  [[0.63, 0.63, 0.60], [0.50, 0.55, 0.58], [0.66, 0.60, 0.50], [0.44, 0.50, 0.50], [0.68, 0.66, 0.62], [0.56, 0.47, 0.40]],
  [[0.58, 0.46, 0.33], [0.64, 0.58, 0.47], [0.52, 0.37, 0.26], [0.60, 0.52, 0.40], [0.55, 0.52, 0.38]],
  [[0.30, 0.21, 0.135], [0.36, 0.27, 0.18], [0.26, 0.19, 0.13], [0.40, 0.32, 0.22]],
  [[0.66, 0.63, 0.56], [0.58, 0.60, 0.56], [0.67, 0.58, 0.44], [0.54, 0.58, 0.60], [0.70, 0.67, 0.60], [0.62, 0.50, 0.42]],
];
const PAINTS = [[0.045, 0.12, 0.085], [0.06, 0.14, 0.2], [0.26, 0.05, 0.04], [0.05, 0.2, 0.2], [0.3, 0.2, 0.07], [0.19, 0.22, 0.2], [0.42, 0.4, 0.34], [0.11, 0.09, 0.14]];
const CLOTHS = [[0.62, 0.1, 0.06], [0.66, 0.46, 0.1], [0.12, 0.3, 0.32], [0.22, 0.32, 0.12], [0.6, 0.28, 0.1], [0.16, 0.2, 0.38]];

export const washOf = (h, u) => { const W = WASHES[h.tone] || WASHES[0]; return W[Math.floor((((h.seed * 97.31 + u * 0.618034) % 1) + 1) % 1 * W.length)]; };

// The fronts of a house (ring-land.js's), from the left end of its street side: { from, n (bays), u, wash, paint, cloth, roll, kind }
export function frontsOf(h) {
  const bays = Math.max(1, Math.floor(h.l / BAY_M)), out = [], r = rng(Math.floor(h.seed * 4e9) + 1);
  for (let b = 0, u = 0; b < bays; u++) {
    let n = Math.min(bays - b, 2 + Math.floor(r() * 2.6));
    if (bays - b - n === 1) n++;
    const kind = r();
    out.push({ from: b, n, u, wash: washOf(h, u), paint: PAINTS[Math.floor(r() * PAINTS.length)], cloth: CLOTHS[Math.floor(r() * CLOTHS.length)], roll: r(), kind });
    b += n;
  }
  return out;
}

// Whether the house is turned end for end from its plan's own turn for its front to be to the street: the side nearer a way.
export function turnedAbout(h) {
  const segs = land().at.segs, n = segs.length, i = Math.floor(wrapS(h.s) / 64), nx = -Math.sin(h.a), ny = Math.cos(h.a);
  const near = (g) => {
    const s = h.s + g * nx * (h.w / 2 + 3), c = h.c + g * ny * (h.w / 2 + 3);
    let best = Infinity;
    for (let j = -1; j <= 1; j++) for (const q of segs[(i + j + n) % n]) best = Math.min(best, toSegment(q, s, c) - q.p.half - (q.p.kind === 'street' || q.p.kind === 'quay' ? 0 : -6));
    return best;
  };
  return near(1) > near(-1);
}
