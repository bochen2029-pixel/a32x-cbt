// Who is on the flight deck and what they do there, as plain numbers: the crew of the pad a craft comes to, who wait behind its fence
// until the drive has stopped, then walk in with their trucks, each to a place of their own about it, and run back when it is
// lit again; and the rest of the deck's day, trucks along the roads, people at the hangars and the stands. Everyone's place is worked out from
// the flight's clock and from seeds, so that a flight flown again is watched by the same people. No three.js here. MIT.
//
// A place is (s, c), m, as in ring-deck-plan.js, and a turn: rad from spinward toward the axis, the way they face.

import { rng } from './paint.js';
import { CROSS, FENCE, HALF_C, HALF_S, PADS, ROAD, SHEDS, SISTERS, STANDS, WALKWAYS, WALKWAY } from './ring-deck-plan.js';

export const FIRST = 8;                 // s after the drive has stopped before anyone goes in
export const WALK = 2.2, TROT = 4.2;   // m/s: going in, at a jog, and getting clear
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), lerp = (a, b, t) => a + (b - a) * t;
const near = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// Along a run of points, d metres on: where one is and which way they face. axle: half the length that steers by them, m (a truck's fore and
// hind wheels both keep to the line, so that it goes round a corner and is not turned on the spot).
function along(pts, d, axle) {
  const at = (x) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = [pts[i], pts[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9;
      if (x < l || i + 2 === pts.length) { const f = x / l; return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)]; }   // before the first and past the last, straight on
      x -= l;
    }
    return pts[0];
  };
  const fore = at(d + axle), hind = at(d - axle);
  return { s: (fore[0] + hind[0]) / 2, c: (fore[1] + hind[1]) / 2, turn: Math.atan2(fore[1] - hind[1], fore[0] - hind[0]) };
}
const long = (pts) => pts.slice(1).reduce((t, b, i) => t + Math.hypot(b[0] - pts[i][0], b[1] - pts[i][1]), 0);
const turned = (a, b, f) => a + near(b, a) * f;   // from one way of facing to another, the short way round

// ---- the pad's own crew ------------------------------------------------------------------------------------------------
// wait: where, from the pad's middle (s, c), on the plus-c side; to: their place about the craft, m ahead of its middle and to its right; look:
// which way they face there, rad from its nose (by: placed by the deck, as the trucks below, and their look from spinward); late: s after the first; what: what they do
export const CREW = [
  { wait: [6.5, 43.0], to: [21.5, 0.0], look: Math.PI, late: 0, what: 'wands' },              // before the nose, the lit wands
  { wait: [8.6, 43.4], to: [10.2, -4.6], look: 1.2, late: 1.5, what: 'ladder' },              // to the ladder, on the left by the cockpit
  { wait: [10.4, 42.6], to: [8.6, -5.2], look: 0.9, late: 3.2, what: 'hands' },
  { wait: [-6.4, 43.1], to: [-1.2, -5.4], look: 1.6, late: 2.4, what: 'chock' },              // to the wheels
  { wait: [-8.2, 43.6], to: [-1.6, 5.6], look: -1.6, late: 2.9, what: 'chock' },
  { wait: [-10.0, 42.4], to: [11.4, 1.9], look: -1.9, late: 4.4, what: 'chock' },
  { wait: [12.6, 43.8], by: [[-25, 16], [-25, -8]], to: [-1, -10.4], look: 1.5, late: 6.0, what: 'hose' },   // the hose, from the tanker: placed by the deck, as the trucks are
  { wait: [-12.2, 43.9], to: [-20.4, 3.2], look: 0.2, late: 6.0, what: 'look' },              // round the tail, looking at the drive
  { wait: [14.6, 43.2], to: [13.6, -6.4], look: 2.4, late: 8.0, what: 'look' },
];
// The trucks go by the deck and not by the craft, whichever way round it stands: to: from its middle, m spinward and across; by: places on the way
// from the pad's middle. What is tall draws up on the far side from the autoland's eye, which stands spinward of the pad on the plus-c side (autoland-math.js).
export const TRUCKS = [
  { type: 'power', wait: [3.4, 52], by: [[-6.5, 24]], to: [-6.5, 13.5], late: 5, speed: 3.2 },                      // its cart of power and air
  { type: 'tanker', wait: [-13, 54], by: [[-27, 18], [-27, -9], [-19, -15.5]], to: [2, -15.5], late: 12, speed: 3.8 },
  { type: 'bus', wait: [18, 55], by: [[-28, 19]], to: [-30, -6], late: 20, speed: 4.2 },                              // for whoever gets out
];
// each truck's middle, m ahead of where it is placed, its length, half its width, its height (ring-deck-life.js draws them so)
export const SIZE = { tug: [0, 5.1, 1.15, 1.9], cart: [-3.4, 17, 1.0, 1.6], power: [-2, 9.2, 1.05, 2.0], tanker: [0, 10.4, 1.2, 2.9], bus: [0, 11.2, 1.4, 3.1], fire: [0, 10.9, 1.4, 3.0] };
export const FIRE_TRUCK = { type: 'fire', wait: [24.5, 49.5], turn: -2.2 };                       // stands by with its lamps going, and never needs to come

const GAP = [0, FENCE.r + 2.2];                                                                  // through the fence's middle
const FAR = 100;                                                                                 // m: more than the longest way in, round the craft's nose or its tail
export function longest() { return Math.max(...CREW.map((p) => FIRST + p.late + FAR / WALK)); }

// The pad's crew g seconds into their work (0: all behind the fence). craft: { s, c, heading: rad from spinward toward the axis }, its
// middle and the way its nose points. lit: whether they are getting clear. Returns { people, trucks }, each { s, c, turn, go: m/s, what | type, there }.
export function padCrew(pad, g, craft, lit = false) {
  const p = PADS[pad], out = { people: [], trucks: [] };
  const ch = Math.cos(craft.heading), sh = Math.sin(craft.heading);
  // ahead, right of the nose: right is a quarter turn on from the nose, from spinward toward the axis (orbit_deck.h's heading)
  const spot = ([x, y]) => [craft.s + x * ch - y * sh, craft.c + x * sh + y * ch];
  // round the craft, not under it: by way of its nose or its tail when the place is on the far side
  const way = (from, to) => {
    const end = spot(to), pts = [[p + from[0], from[1]], [p + GAP[0], GAP[1]]], mine = [(GAP[0] + p - craft.s) * ch + (GAP[1] - craft.c) * sh, -(GAP[0] + p - craft.s) * sh + (GAP[1] - craft.c) * ch];
    if (Math.sign(mine[1]) !== Math.sign(to[1]) && Math.abs(to[1]) > 1.5) pts.push(spot([to[0] > -8 ? 20.5 : -21.5, 4 * Math.sign(mine[1])]), spot([to[0] > -8 ? 20.5 : -21.5, -5 * Math.sign(mine[1])]));
    pts.push(end);
    return pts;
  };
  const over = (q) => [[p + q.wait[0], q.wait[1]], [p + GAP[0], GAP[1]], ...q.by.map(([s, c]) => [p + s, c]), [craft.s + q.to[0], craft.c + q.to[1]]];   // by the deck
  const one = (pts, late, speed, axle, look = null) => {
    const total = long(pts), t = g - FIRST - late, d = clamp(t * speed, 0, total), there = t > 0 && t * speed >= total, a = along(pts, d, axle);
    if (look !== null) a.turn = t <= 0 ? -Math.PI / 2 : there ? turned(a.turn, look, clamp((t - total / speed) / 0.9, 0, 1)) : lit ? a.turn + Math.PI : a.turn;   // a person faces about; a truck backs out as it came
    return { ...a, go: t > 0 && !there ? speed : 0, there: there ? 1 : 0 };
  };
  for (const q of CREW) out.people.push({ ...one(q.by ? over(q) : way(q.wait, q.to), q.late, WALK, 0.2, q.by ? q.look : craft.heading + q.look), what: q.what });
  for (const q of TRUCKS) out.trucks.push({ ...one(over(q), q.late, q.speed, 2.6), type: q.type });
  out.trucks.push({ s: p + FIRE_TRUCK.wait[0], c: FIRE_TRUCK.wait[1], turn: FIRE_TRUCK.turn, go: 0, type: FIRE_TRUCK.type, there: 0 });
  return out;
}

// ---- the rest of the deck's day ----------------------------------------------------------------------------------------------

const APRON = 424;   // m across: the tugs' lane, between the last lamps and the line before the hangars
const DAY = (() => {
  const r = rng(6021), trucks = [], people = [];
  const types = ['tug', 'cart', 'tug', 'bus', 'cart', 'tanker'];
  for (const j of [-1, 1]) for (let i = 0; i < 5; i++) trucks.push({ road: j, lane: i % 2 ? 1 : -1, from: r() * 2 * (2 * HALF_S - 60), speed: 7 + r() * 4, type: types[Math.floor(r() * types.length)] });   // up one lane and down the other
  for (const j of [-1, 1]) for (let i = 0; i < 2; i++) trucks.push({ road: j, by: APRON, from: (i + 0.3 * (j + 1)) * (2 * HALF_S - 60) + r() * 90, speed: 5.5, type: 'cart' });   // and the tugs with what they haul, along the aprons before the hangars
  for (const x of CROSS) for (const j of [-1, 1]) if (r() < 0.75) trucks.push({ cross: x, side: j, from: r() * 600, speed: 5 + r() * 3, type: types[Math.floor(r() * types.length)] });
  // people who stand and people who go to and fro: by the sheds, the stands, the hangars, the walkways' stairs
  const stand = (s, c, turn) => people.push({ s, c, turn, seed: r() }), pace = (a, b) => people.push({ a, b, from: r() * 100, speed: 1.1 + r() * 0.5, seed: r() });
  for (const h of SHEDS) { const c = (h.c0 + h.c1) / 2; for (let i = 0; i < 3; i++) stand(h.s1 - 4 + r() * 12, c + (r() - 0.5) * 36, r() * 6.28); pace([h.s1 + 6, h.c0 + 4], [h.s1 + 8, h.c1 - 4]); pace([h.s0 + 12, c - 8], [h.s1 + 4, c + 10]); }
  for (const k of STANDS) { const j = Math.sign(k.c); for (let i = 0; i < 3; i++) stand(k.s + (r() - 0.5) * 22, k.c - j * (12 + r() * 8), r() * 6.28); if (r() < 0.6) pace([k.s - 12, k.c - j * 18], [k.s + 13, k.c - j * 15]); }
  for (let i = 0; i < 26; i++) { const j = i % 2 ? 1 : -1, s = -700 + i * 54 + r() * 24; if (SISTERS.some((q) => q.c * j > 0 && Math.abs(q.s - s) < 12)) continue; stand(s, j * (HALF_C - 14 - r() * 38), r() * 6.28); if (i % 3 === 0) pace([s, j * (HALF_C - 20)], [s + 40 + r() * 30, j * (HALF_C - 30)]); }
  for (const w of WALKWAYS) { stand(w.s - 1.5, WALKWAY.c0 + 3.5, 1.2); stand(w.s + 1.0, WALKWAY.c0 + 4.4, 1.9); pace([w.s + 4, WALKWAY.c0 + 3], [w.s + 16, WALKWAY.c0 + 2]); }
  return { trucks, people };
})();

const LONG = 2 * HALF_S - 60, HALT = 46;   // m of road a truck runs; and how far short of a pad's taxi way it stops while a craft is on its way in
// Everyone else at time t (s of the flight's clock). held: the pad whose crossings the trucks keep clear of (-1 none).
export function dayCrew(t, held = -1) {
  const out = { people: [], trucks: [] };
  for (const q of DAY.trucks) {
    if (q.road !== undefined) {
      const d = (((q.from + q.speed * t) % (2 * LONG)) + 2 * LONG) % (2 * LONG), up = d < LONG;
      let s = up ? -LONG / 2 + d : LONG / 2 - (d - LONG);
      const c = q.road * (q.by ?? ROAD.c) + (up ? 1 : -1) * ROAD.half * 0.5;
      let go = q.speed;
      if (held >= 0 && Math.abs(s - PADS[held]) < HALT) { s = PADS[held] + (up ? -HALT : HALT); go = 0; }   // waits before the taxi way
      out.trucks.push({ s, c, turn: up ? 0 : Math.PI, go, type: q.type, there: 0 });
    } else {
      const L = 300, d = (((q.from + q.speed * t) % (2 * L)) + 2 * L) % (2 * L), out_ = d < L, a = 110 + (out_ ? d : 2 * L - d);
      if (SHEDS.some((h) => q.cross > h.s0 - 6 && q.cross < h.s1 + 6 && q.side * a > Math.min(h.c0, h.c1) - 6 && q.side * a < Math.max(h.c0, h.c1) + 6)) continue;
      out.trucks.push({ s: q.cross + (out_ ? 2 : -2), c: q.side * a, turn: (out_ ? 1 : -1) * q.side * Math.PI / 2, go: q.speed, type: q.type, there: 0 });
    }
  }
  for (const q of DAY.people) {
    if (!q.a) { out.people.push({ s: q.s, c: q.c, turn: q.turn + 0.5 * Math.sin(t * 0.11 + q.seed * 40), go: 0, what: 'stand', seed: q.seed }); continue; }
    const L = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]), d = (((q.from + q.speed * t) % (2 * L)) + 2 * L) % (2 * L), on = d < L, f = (on ? d : 2 * L - d) / L;
    out.people.push({ s: lerp(q.a[0], q.b[0], f), c: lerp(q.a[1], q.b[1], f), turn: Math.atan2(q.b[1] - q.a[1], q.b[0] - q.a[0]) + (on ? 0 : Math.PI), go: q.speed, what: 'walk', seed: q.seed });
  }
  return out;
}

// How far into their work the pad's crew are: on by the clock while the drive is out, back faster while it is lit. g: before; dt: s of the flight's clock
export function crewClock(g, dt, { down, lit }) { return down && !lit ? Math.min(longest() + 30, g + dt) : Math.max(0, Math.min(g, longest()) - dt * (TROT / WALK)); }
export { near };
