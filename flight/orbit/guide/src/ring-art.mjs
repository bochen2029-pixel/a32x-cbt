// ring-art.mjs: the Ring drawn from its one set of numbers (web/src/core.js, RING, which a test holds to orbit_core.h):
// the wheel face on, and the band cut across. In the open world (orbit_ring_air.h) the roof and the bulkheads are gone
// and a yoke crosses the band at each spoke. MIT.

import { RING } from '../../web/src/core.js';
import { C, arc, dot, el, fill, glow, line, n, polar, ringAt, stroke, text } from './pen.mjs';

const TAU = 2 * Math.PI, D = Math.PI / 180;
export { RING };

/** The wheel from the side the craft comes in on, spinward clockwise. k: points a metre; phase: how far round spoke 0 is
    from the top, rad. */
export function wheel(cx, cy, k, { phase = 0, open = false, light = true, detail = true, o = 1 } = {}) {
  const R = (m) => m * k, out = [], a0 = RING.deck.angle * D + phase, half = RING.deck.arc / 2 / RING.floor, all = (r) => arc(cx, cy, R(r), 0, TAU);
  out.push(fill(all(RING.hull) + all(RING.rim), { c: C.ring, o: 0.09, rule: 'evenodd' }));
  out.push(stroke(all(RING.hull), { w: 0.55, o: 0.9 }), stroke(all(RING.rim), { w: 0.4, o: 0.7 }));
  if (!open) out.push(stroke(arc(cx, cy, R(RING.roof), a0 + half, a0 - half + TAU), { w: 0.35, o: 0.65 }));
  out.push(light ? glow(all(RING.floor), { w: 1.1, c: C.ring, reach: 9 }) : stroke(all(RING.floor), { w: 1, c: C.ring }));
  for (let i = 0; i < RING.spokes; i++) {
    const a = (i / RING.spokes) * TAU + phase, h = RING.spoke / 2, P = (r, s) => { const [x, y] = polar(cx, cy, R(r), a); return [x + s * R(h) * Math.cos(a), y + s * R(h) * Math.sin(a)]; };
    out.push(stroke(line([P(RING.collar.r, -1), P(RING.roof, -1)]) + line([P(RING.collar.r, 1), P(RING.roof, 1)]), { w: 0.4, o: 0.9 }));
    if (detail) { let z = []; for (let r = RING.collar.r, j = 0; r < RING.roof; r += 280, j++) z.push(P(r, j % 2 ? 1 : -1)); out.push(stroke(line(z), { w: 0.22, o: 0.6 })); }
    const m = a + Math.PI / RING.spokes;
    out.push(stroke(line([polar(cx, cy, R(RING.radiators.r0), m), polar(cx, cy, R(RING.radiators.r1), m)]), { w: 0.4, o: 0.7 }));
  }
  out.push(ringAt(cx, cy, R(RING.hub), { w: 0.5 }), ringAt(cx, cy, R(RING.collar.r), { w: 0.4 }));
  for (const s of [-1, 1]) if (!open) out.push(stroke(line([polar(cx, cy, R(RING.roof), a0 + s * half), polar(cx, cy, R(RING.floor), a0 + s * half)]), { w: 1 }));
  for (let p = 0; p < RING.deck.pads; p++) out.push(dot(...polar(cx, cy, R(RING.floor) - 2.6, a0 + ((p - (RING.deck.pads - 1) / 2) * RING.deck.padSpacing) / RING.floor), 0.9));
  return o === 1 ? out.join('') : `<g opacity="${o}">${out.join('')}</g>`;
}
/** Where a place in the Ring's own frame falls on that wheel: a from spoke 0, spinward; r from the axis. */
export const onWheel = (cx, cy, k, phase = 0) => (r, a) => polar(cx, cy, r * k, a + phase);

/** The band cut across, the axis far overhead: k points a metre, x0 its middle, y0 its floor. */
export function band(x0, y0, k, { open = false, air = [30, 50] } = {}) {
  const X = (y) => x0 + y * k, Y = (r) => y0 + (r - RING.floor) * k, H = RING.width / 2, wall = 30, out = [];
  const box = (ya, yb, ra, rb) => line([[X(ya), Y(ra)], [X(yb), Y(ra)], [X(yb), Y(rb)], [X(ya), Y(rb)]], true);
  for (const s of [-1, 1]) out.push(fill(box(s * H, s * (H - wall), RING.rim, RING.hull), { c: C.ring, o: 0.12 }), stroke(box(s * H, s * (H - wall), RING.rim, RING.hull), { w: 0.5 }));
  out.push(fill(box(-H, H, RING.floor, RING.hull), { c: C.ring, o: 0.12 }), stroke(line([[X(-H), Y(RING.hull)], [X(H), Y(RING.hull)]]), { w: 0.5 }));
  if (open) {
    out.push(fill(box(-H + wall, H - wall, RING.floor - air[1], RING.floor), { c: '#8fc4ff', o: 0.1 }), fill(box(-H + wall, H - wall, RING.floor - air[0], RING.floor), { c: '#8fc4ff', o: 0.16 }), stroke(line([[X(-H + wall), Y(RING.floor - air[1])], [X(H - wall), Y(RING.floor - air[1])]]), { w: 0.4, c: '#8fc4ff', dash: '3 2' }));
    out.push(stroke(box(-H + wall, H - wall, RING.yoke?.r0 ?? 4660, RING.yoke?.r1 ?? 4700), { w: 0.4, o: 0.8 }));
  } else out.push(stroke(line([[X(-H + wall), Y(RING.roof)], [X(H - wall), Y(RING.roof)]]), { w: 0.6, dash: '3.4 1.8' }));
  const h = RING.spoke / 2, top = Y(RING.rim) - 46;
  out.push(stroke(line([[X(-h), top], [X(-h), Y(RING.roof)]]) + line([[X(h), top], [X(h), Y(RING.roof)]]), { w: 0.5 }), stroke(line([[X(h + 13 - 6), top], [X(h + 13 - 6), Y(RING.floor)]]) + line([[X(h + 13 + 6), top], [X(h + 13 + 6), Y(RING.floor)]]), { w: 0.4, o: 0.8 }));
  out.push(glow(line([[X(-H + wall), Y(RING.floor)], [X(H - wall), Y(RING.floor)]]), { w: 1.2, c: C.ring, reach: 9 }));
  return { art: out.join(''), X, Y };
}
