// airfield-plan.js — what flight/web's drawing of KDFW leaves out near the threshold of 17C, laid out in plain numbers: the
// paved overrun a runway has before its end, with the chevrons that say it is not for landing on; the lit boards beside it;
// and where the pavement lies, so that no grass grows through it. Everything in metres east and north of the start point.
// The sizes are those a US runway of this width has (FAA AC 150/5300-13 and 150/5340-1): 122 m of overrun, as wide as the
// runway and its shoulders, chevrons 30 m apart in bands of a yard, a board every thousand feet with the thousands left. No
// three.js here: airfield-view.js draws it, the tests read it. MIT.

import KDFW from '../../../web/data/kdfw.json' with { type: 'json' };
import { layoutRunway, runwayExtent, runwayFrame, validateAirport } from '../../../web/src/airport-layout.js';
import { origin } from '../../../web/src/scene-math.js';

const D = Math.PI / 180, FT = 0.3048;
export const OVERRUN = { long: 121.9, beside: 7.5, chevrons: 30.48, band: 0.91 };
export const BOARD = { every: 304.8, off: 16, wide: 1.5, high: 1.4 };

// Every runway's own frame (its landing threshold at nought, its way along +y, its right along +x) and its paved pieces in it.
function runways(lat, lon) {
  const o = origin(lat, lon), airport = validateAirport(KDFW);
  return airport.runways.map((rw) => {
    const f = runwayFrame(o, rw), h = f.headingDeg * D, lay = layoutRunway(rw, airport.arrivals, airport.taxiwaySide[rw.ends[0].id] || 1);
    return { id: rw.ends[0].id, e: f.x, n: -f.z, way: [Math.sin(h), Math.cos(h)], right: [Math.cos(h), -Math.sin(h)], wide: rw.widthM, long: rw.lengthM, ...runwayExtent(rw), rects: lay.rects };
  });
}
const at = (rw, x, y) => [rw.e + rw.right[0] * x + rw.way[0] * y, rw.n + rw.right[1] * x + rw.way[1] * y];

// The paved pieces of the field: { e, n: the middle; a, l: half across and half along; way: the unit way along; kind }.
export function pavement(lat, lon) {
  const out = [];
  for (const rw of runways(lat, lon)) {
    const put = (x0, y0, x1, y1, kind) => { const [e, n] = at(rw, (x0 + x1) / 2, (y0 + y1) / 2); out.push({ e, n, a: Math.abs(x1 - x0) / 2, l: Math.abs(y1 - y0) / 2, way: rw.way, kind, runway: rw.id }); };
    for (const r of rw.rects) if (['asphalt', 'taxiway', 'shoulder'].includes(r.kind)) put(r.x0, -r.z0, r.x1, -r.z1, r.kind);
    // an overrun at each end, where the pavement stops
    const w = rw.wide / 2 + OVERRUN.beside;
    put(-w, -rw.start - OVERRUN.long, w, -rw.start, 'overrun');
    put(-w, -rw.end, w, -rw.end + OVERRUN.long, 'overrun');
  }
  return out;
}
export const within = (p, e, n, more = 0) => {
  const x = e - p.e, y = n - p.n, along = x * p.way[0] + y * p.way[1], across = x * p.way[1] - y * p.way[0];
  return Math.abs(along) < p.l + more && Math.abs(across) < p.a + more;
};

// The chevrons on 17C's overrun, as corners [e, n] of triangles: a band from the middle line out to each edge, leaning back
// away from the threshold at 45 degrees, their points toward it.
export function chevrons(lat, lon) {
  const rw = runways(lat, lon).find((r) => r.id === '17C'), w = rw.wide / 2 + OVERRUN.beside - 1.5, b = OVERRUN.band * Math.SQRT2, out = [];
  for (let y = -rw.start - 4; y - w - b > -rw.start - OVERRUN.long + 1; y -= OVERRUN.chevrons) for (const s of [-1, 1]) {
    const q = [at(rw, 0, y), at(rw, s * w, y - w), at(rw, s * w, y - w - b), at(rw, 0, y - b)];
    out.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  }
  // the edge's yellow line
  for (const s of [-1, 1]) { const x0 = s * (w + 0.4), x1 = s * w, y0 = -rw.start - 0.5, y1 = -rw.start - OVERRUN.long + 0.5, q = [at(rw, x0, y0), at(rw, x1, y0), at(rw, x1, y1), at(rw, x0, y1)]; out.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
  return out;
}

// The boards along 17C's left, each with the thousands of feet left: { e, n, face: the way it is read from, digit }.
export function boards(lat, lon) {
  const rw = runways(lat, lon).find((r) => r.id === '17C'), out = [], feet = rw.long / FT;
  for (let k = 1; k * 1000 < feet; k++) {
    const y = -rw.end - k * BOARD.every, [e, n] = at(rw, -(rw.wide / 2 + BOARD.off), y);
    if (y > 200) out.push({ e, n, face: [-rw.way[0], -rw.way[1]], digit: k });
  }
  return out;
}
