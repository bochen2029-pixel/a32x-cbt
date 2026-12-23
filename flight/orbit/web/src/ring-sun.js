// Where the Sun reaches inside the open Ring, in plain numbers: over a rim wall's top, past the yokes across the band and
// the spokes. ring-light.js says the same to the graphics card, term for term. For whatever asks whether a place is in
// the Sun: the tests, the craft's own light, a sound that knows day from night. No three.js here. MIT.
//
// Everything is in the Ring's frame: y the axis, a point at angle a and radius r at (r sin a, y, r cos a).

import { RING } from './core.js';

export const EDGE = RING.width / 2 - 30;   // m: the rim walls' inner faces, from the Ring's plane (over the deck, HALF)
export const HALF = RING.width / 2;
// The yoke across the band at each spoke's end (orbit_core.h's, by way of core.js): from r0 to r1 from the axis,
// `half` metres each way round from the spoke's line.
export const YOKE = RING.yoke;
export const SUN = 0.00465;                // rad: half the Sun's width, which softens a shadow's edge by its distance
export const STEP = (2 * Math.PI) / RING.spokes;   // rad from one spoke to the next
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function offSpoke(x, z, k = Math.round(Math.atan2(x, z) / STEP)) { const a = Math.atan2(x, z) - k * STEP; return [Math.atan2(Math.sin(a), Math.cos(a)), k]; }

// How much of the Sun reaches the point p in the band, d the unit way to the Sun: over the wall's top on the Sun's
// side, past the yokes (solid) and the spokes (a lattice round a lift tube: two fifths of the light). As the
// shaders' sunReach, term for term; a test holds it to a line walked against the solid shapes themselves.
export function sunOver(p, d, edge = EDGE) {
  const side = d[1] < 0 ? -1 : 1, ay = Math.max(Math.abs(d[1]), 1e-3), out = (p[0] + ((edge - side * p[1]) / ay) * d[0]) * d[0] + (p[2] + ((edge - side * p[1]) / ay) * d[2]) * d[2] > 0;
  // light on its way in toward the axis is cut by the wall's inner edge, on its way out by its outer one
  const t = ((out ? HALF : edge) - side * p[1]) / ay, x = p[0] + t * d[0], z = p[2] + t * d[2], soft = 1 + SUN * t;
  const v = smoothstep(-soft, soft, RING.rim - Math.hypot(x, z));
  return v > 0 ? v * (1 - frameShade(p, d)) : 0;
}
export function frameShade(p, d) {
  let shade = 0;
  const a = d[0] * d[0] + d[2] * d[2], b = p[0] * d[0] + p[2] * d[2], rr = p[0] * p[0] + p[2] * p[2];
  const D1 = b * b - a * (rr - YOKE.r1 * YOKE.r1), D0 = b * b - a * (rr - YOKE.r0 * YOKE.r0);
  if (b < 0 && D1 > 0 && rr > YOKE.r1 * YOKE.r1) {
    const t1 = (-b - Math.sqrt(D1)) / a, t0 = D0 > 0 ? (-b - Math.sqrt(D0)) / a : -b / a;
    const [o1, k] = offSpoke(p[0] + t1 * d[0], p[2] + t1 * d[2]), [o0] = offSpoke(p[0] + t0 * d[0], p[2] + t0 * d[2], k);
    const s1 = o1 * YOKE.r1, s0 = o0 * YOKE.r0, soft = 0.5 + SUN * t1;
    if (Math.abs(p[1] + t1 * d[1]) < HALF) shade = smoothstep(-soft, soft, Math.min(Math.max(s0, s1), YOKE.half) - Math.max(Math.min(s0, s1), -YOKE.half));
  }
  const ts = -p[1] / (Math.abs(d[1]) > 1e-4 ? d[1] : 1e-4);
  if (ts > 0) {
    const x = p[0] + ts * d[0], z = p[2] + ts * d[2], r = Math.hypot(x, z), [o, k] = offSpoke(x, z);
    if (r * Math.cos(o) > RING.collar.r && r < YOKE.r0) {
      const across = Math.abs(d[0] * Math.cos(k * STEP) - d[2] * Math.sin(k * STEP)), slide = ((RING.spoke / 2) * across) / Math.max(Math.abs(d[1]), 0.05);
      const soft = 1 + SUN * ts, m = Math.abs(r * Math.sin(o)), h = RING.spoke / 2 + slide;
      shade = Math.max(shade, 0.42 * smoothstep(h + soft, h - soft, m), 0.9 * smoothstep(9 + soft, 9 - soft, m));
    }
  }
  return shade;
}
