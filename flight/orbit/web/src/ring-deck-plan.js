// The flight deck's plan: what stands where on it, what lights it and what is painted on it, as plain numbers, so that
// the drawing (ring-deck*.js), the light worked out from it (ring-deck-light.js), the walk's solid things and the tests
// all read the one plan. No three.js here. MIT.
//
// A place is (s, c, h): s metres along the deck from its middle, spinward, the side a landing comes from; c metres
// across it, along the Ring's axis; h over the plating. The core has the deck itself, its three pads and its walls
// (orbit_core.h, OC_DECK_*); all the rest here is drawn and not solid to a craft, so it is kept clear of where craft fly
// (mayStand).
//
// The design, in one paragraph. The pads lie down the middle of a bare way 60 m wide, for a craft comes in along it. Each
// is a made thing: rings of ceramic plate, two gratings where the jets strike (they stand 17.6 m behind the craft's middle,
// and it may come in either way round), a ring of lamps. Four bowed masts lean over it from outside the way. To either side
// a low curved fence of slats keeps the blast off the people and the trucks that wait behind it; past that runs a road for
// them the whole length of the deck, under warm lamps, and past the road the sheds, the tanks and the stands where other
// craft are parked, to the hangars let into the side walls. The signal house stands over the road by the middle pad on
// four legs, long and all glass, as a signal box stands over a railway. From each pad a lit glass walkway on trestles goes
// to the arrivals hall in the port side's wall: people come and go from a craft as from a train.

import { RING } from './core.js';
import { rng } from './paint.js';

const D = RING.deck;
export const RF = RING.floor;
export const HALF_S = D.arc / 2, HALF_C = RING.width / 2;      // 750 by 500 m: the deck's half size
export const DECK_ANGLE = (D.angle * Math.PI) / 180;           // the deck's middle, as an angle round the Ring
export const PAD_R = D.padRadius;
export const PADS = Array.from({ length: D.pads }, (_, k) => (k - (D.pads - 1) / 2) * D.padSpacing);   // -400, 0, 400

// ---- what may stand where -------------------------------------------------------------------------
// A craft comes down the way on a path 3 degrees to the floor, up to 10 m to a side of it, its wingtips 9 m out, and
// hangs 20 m over a pad before it goes down. Nothing stands in the way or on a pad; by it, nothing but what is low; and nowhere
// more than 25 m. (The walk's mast, core/orbit_walk.h, is 48 m, 262 m from the nearest pad: the core's own.)
export const WAY = 30;           // m: half the bare way's width
export const ROUND_PAD = 34;     // m from a pad's middle: bare
export const NEAR = 48, LOW = 3.5, TALL = 24.5;   // m from the way's middle inside which nothing is over LOW; and the most anywhere
export function mayStand(s, c) {
  const a = Math.abs(c);
  if (a < WAY || PADS.some((p) => Math.hypot(s - p, c) < ROUND_PAD)) return 0;
  return a < NEAR ? LOW : TALL;
}

// ---- the masts and the lamps ----------------------------------------------------------------------

export const LIGHT = {             // the lamps' colours, linear: chosen
  pad: [0.93, 0.97, 1.0],          // the floods over the pads: a clear white, the one cool light in a warm town, so that a pad stands out in it from the other side of the Ring
  road: [1.0, 0.62, 0.3],          // the lamps along the roads, as the town's are
  mouth: [1.0, 0.68, 0.34],        // the hangars
  cool: [0.74, 0.88, 1.0],         // over the stands
};

// Four bowed masts to a pad, their heads leaning in over it. at: the foot; head: where its lamps are; aim: what they light.
export const MAST = { along: 44, across: 57, headAlong: 36, headAcross: 51, tall: 23.6 };
export const MASTS = PADS.flatMap((p, k) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => ({
  pad: k, i, j, s: p + i * MAST.along, c: j * MAST.across, head: [p + i * MAST.headAlong, j * MAST.headAcross, MAST.tall - 0.7],
})));

// The road behind the fences, either side of the way, its lamps on posts along its far edge; and the smaller ways across.
export const ROAD = { c: 80, half: 5 };
export const POST = { tall: 7.5, power: 46 };
export const CROSS = [-590, -200, 200, 610];   // s of the ways across the deck between the road and the hangars

// ---- the fences -----------------------------------------------------------------------------------
// Slats leaning back on two arcs to a side of each pad, a gap between them for people to come through.
export const FENCE = { r: 37, tall: 2.6, from: 0.09, to: 0.62, slats: 13 };   // from, to: rad round from straight across the deck

// ---- the sheds: the walk's hangar by pad 1 (core/orbit_walk.h, OC_WALK_HANGAR_*), and two like it ----------------
const MIDDLE = DECK_ANGLE * RF;                                 // m round from spoke 0, as the walk counts
export const WALK_HANGAR = { s0: 2040 - MIDDLE, s1: 2100 - MIDDLE, c0: 90, c1: 142, tall: 12, wall: 0.5 };
export const SHEDS = [
  { ...WALK_HANGAR, walk: true },
  { s0: -178, s1: -118, c0: -146, c1: -94, tall: 12, wall: 0.5 },
  { s0: 222, s1: 282, c0: 94, c1: 146, tall: 12, wall: 0.5 },
];
export const WALK_MAST = { s: 2024 - MIDDLE, c: 176, tall: 48, half: 1, grates: [20, 40], grate: 2.5 };
export const ENDS = { tall: 2.2, wall: 0.3, gate: 8, gates: [-300, 0, 300] };   // the glass walls along the deck's ends, and the gates in them

// ---- the signal house: over the road by the middle pad ---------------------------------------------------
export const SIGNAL = { s0: -38, s1: 38, c0: 67, c1: 80, floor: 12.6, tall: 5.2, legs: [-26, 26], top: 24 };

// ---- the walkways: glass, on trestles, from each pad to the arrivals hall --------------------------------------------
export const WALKWAY = { ds: 66, c0: -55, c1: -HALF_C, half: 2.1, floor: 5.4, tall: 3.1, every: 22 };
export const WALKWAYS = PADS.map((p, k) => ({ pad: k, s: p - WALKWAY.ds }));

// ---- the side walls' first 50 m: the hangars' mouths, and on the port side the arrivals hall -------------------------
export const FOOT = 50;          // m: this lane's part of the walls; over it are the open Ring's galleries (ring-walls.js)
export const BAY = 100;          // m of wall to a bay
export const MOUTHS = [-1, 1].flatMap((side) => Array.from({ length: 15 }, (_, i) => {
  const s = (i - 7) * BAY, r = rng(900 + i * 7 + (side > 0 ? 311 : 0)), hall = side < 0 && Math.abs(s) <= BAY;
  const roll = (r(), r()), kind = hall ? 'arrivals' : Math.abs(i - 7) === 4 ? 'lift' : roll < 0.3 ? 'shut' : roll < 0.5 ? 'half' : 'open';
  return { side, s, half: 39, tall: hall ? 27 : 31, kind, warm: 0.75 + 0.5 * r(), seed: Math.floor(r() * 1e6) };
}));
// how brightly a mouth's inside shines, 0 for a shut one
export const mouthShines = (m) => (m.kind === 'shut' ? 0.05 : m.kind === 'half' ? 0.62 : m.kind === 'arrivals' ? 1.15 : m.kind === 'lift' ? 0.45 : 1) * m.warm;
export const mouthTop = (m) => (m.kind === 'half' ? m.tall * 0.45 : m.kind === 'shut' ? 1.2 : m.tall);   // m: how far up it is open

// ---- the stands, the tanks, and what is stacked about --------------------------------------------------------------
// Other craft, parked, noses to the way. type: 0 a small tender, 1 a hauler (ring-deck-built.js).
export const STANDS = (() => {
  const r = rng(2207), out = [];
  for (const side of [-1, 1]) for (const s of side < 0 ? [-545, -320, 130, 255, 505, 660] : [-470, -300, -95, 110, 345, 505, 660]) {   // none before the arrivals hall
    if (r() < 0.24) continue;
    out.push({ s: s + (r() - 0.5) * 24, c: side * (268 + r() * 40), turn: side > 0 ? -Math.PI / 2 : Math.PI / 2, type: r() < 0.62 ? 0 : 1, seed: r() });
  }
  return out;
})();
// The craft's own sisters, parked before the hangars between two mouths, noses to the way: { s, c, turn, seed }; none by the arrivals hall.
export const SISTERS = (() => {
  const r = rng(2718), out = [];
  for (const side of [-1, 1]) for (let k = -7; k < 7; k++) { const s = k * BAY + BAY / 2, on = r() < 0.5, seed = r(); if (on && (side > 0 || Math.abs(s) > 2 * BAY)) out.push({ s, c: side * (HALF_C - 38), turn: -side * (Math.PI / 2), seed }); }
  return out;
})();
export const TANKS = [   // upright drums on skirts, in rows: { s, c, r, tall }
  ...[0, 1, 2].map((i) => ({ s: 238, c: 172 + i * 17, r: 6.4, tall: 15 })),
  ...[0, 1, 2, 3].map((i) => ({ s: -243 + (i % 2) * 17, c: -(190 + Math.floor(i / 2) * 17), r: 6.4, tall: 15 })),
];
// Boxes about the fences and the sheds: { s, c, h0, l, w, tall, tone }: crates, power carts, drums of hose, a container.
export const CLUTTER = (() => {
  const r = rng(4411), out = [];
  const put = (s, c, l, w, tall, tone, h0 = 0) => { if (mayStand(s, c) >= h0 + tall) out.push({ s, c, h0, l, w, tall, tone }); };
  for (const p of PADS) for (const j of [-1, 1]) {
    for (let n = 0; n < 9; n++) {                               // behind the fences
      const a = (r() - 0.5) * 1.15, rr = FENCE.r + 5 + r() * 7;
      if (Math.abs(a) < 0.16 || (j > 0 && Math.abs(a) < 0.5)) continue;                        // on the plus-c side the pad's crew wait and come through (ring-deck-crew.js)
      put(p + rr * Math.sin(a), j * rr * Math.cos(a), 0.9 + r() * 1.8, 0.8 + r() * 0.9, 0.7 + r() * 1.1, Math.floor(r() * 5));
    }
  }
  for (const h of SHEDS) {                                       // beside the sheds: containers, two high here and there
    const j = Math.sign(h.c0);
    for (let n = 0; n < 5; n++) {
      const s = h.s0 + 6 + n * 13.4, c = j * (Math.max(Math.abs(h.c0), Math.abs(h.c1)) + 6), tone = Math.floor(r() * 5);
      if (r() < 0.25) continue;
      put(s, c, 12.2, 2.44, 2.6, tone);
      if (r() < 0.45) put(s + (r() - 0.5) * 0.6, c, 12.2, 2.44, 2.6, Math.floor(r() * 5), 2.6);
    }
  }
  for (let n = 0; n < 26; n++) {                                 // before the hangars
    const j = n % 2 ? 1 : -1, s = -690 + n * 55 + r() * 20;
    if (j < 0 && Math.abs(s) < 170) continue;
    if (SISTERS.some((q) => q.c * j > 0 && Math.abs(q.s - s) < 18)) continue;
    put(s, j * (452 + r() * 14), 2 + r() * 8, 2 + r() * 1.5, 1.4 + r() * 1.6, Math.floor(r() * 5));
  }
  return out;
})();

export const SOCKS = PADS.map((p) => ({ s: p + 58, c: -52, tall: 6.5 }));

// ---- every lamp that lights the plating and never moves -------------------------------------------------------------
// { s, c, h, colour, power: m2, so that the plating gets power cos / d2, as a share of what a white wall in the Sun gives; far: m
// it is worked out to }. The pads' floods are apart (MASTS), for they come up and go down.
export function lamps() {
  const out = [];
  const add = (s, c, h, colour, power, far, more = {}) => out.push({ s, c, h, colour, power, far, ...more });
  for (const j of [-1, 1]) {
    for (let s = -720; s <= 720; s += 40) {
      if (j > 0 && s > SIGNAL.s0 - 12 && s < SIGNAL.s1 + 12) continue;      // the signal house's own light is there
      add(s, j * (ROAD.c + ROAD.half + 1.2) - j * 1.6, POST.tall, LIGHT.road, POST.power, 46, { post: true, foot: [s, j * (ROAD.c + ROAD.half + 1.2)] });
    }
    for (const x of CROSS) for (let c = 130; c <= 370; c += 60) if (!SHEDS.some((h) => x > h.s0 - 8 && x < h.s1 + 8 && j * c > Math.min(h.c0, h.c1) - 8 && j * c < Math.max(h.c0, h.c1) + 8)) add(x + 6.4, j * c, POST.tall, LIGHT.road, POST.power, 46, { post: true, foot: [x + 8, j * c] });
  }
  for (const m of STANDS) add(m.s + 20, m.c + Math.sign(m.c) * 24, 14, LIGHT.cool, 210, 70, { post: true, foot: [m.s + 21.5, m.c + Math.sign(m.c) * 24] });
  for (const h of SHEDS) {                                       // through a shed's mouth, spinward, and off its lamps over it
    const c = (h.c0 + h.c1) / 2;
    for (const e of [-14, 0, 14]) add(h.s1 - 8, c + e, 9, LIGHT.mouth, 150, 60, { inside: h });
  }
  for (const e of [-24, 0, 24]) add(e, SIGNAL.c0 + 5, SIGNAL.floor - 0.6, LIGHT.road, 46, 44);                             // under the signal house
  for (const w of WALKWAYS) for (let c = WALKWAY.c0 - 11; c > WALKWAY.c1; c -= WALKWAY.every) add(w.s, c, WALKWAY.floor - 0.3, LIGHT.mouth, 12, 26);   // under the walkways
  return out;
}

// ---- what lies flush in the plating: lamps that are looked at, not by --------------------------------------------------
// kind (ring-deck-lamps.js has the same numbers): 0 a pad's rim, 1 a pad's inner ring, 2 the thread down the middle that runs to
// the pad, 3 the bars before a pad, 4 the way's edges, 5 the far edges, 6 the taxi ways
export const FLUSH = { rim: 0, ring: 1, thread: 2, bar: 3, edge: 4, far: 5, taxi: 6 };
export const THREAD_STEP = 15, EDGE_STEP = 20, RIM_N = 48, RING_N = 12, RING_R = 8.2, RIM_R = PAD_R + 0.65, TAXI_STEP = 12;
export const BARS = [40, 55, 70, 85];   // m spinward of a pad: bars across the way, narrower the nearer
export const barHalf = (d) => 7 + (d - 40) * 0.3;
export function flush() {
  const out = [], clear = (s, c, m) => PADS.every((p) => Math.hypot(s - p, c) > m);
  PADS.forEach((p, k) => {
    for (let j = 0; j < RIM_N; j++) { const a = ((j + 0.5) / RIM_N) * 2 * Math.PI; out.push({ s: p + RIM_R * Math.cos(a), c: RIM_R * Math.sin(a), kind: FLUSH.rim, pad: k, at: j / RIM_N }); }
    for (let j = 0; j < RING_N; j++) { const a = (j / RING_N) * 2 * Math.PI; out.push({ s: p + RING_R * Math.cos(a), c: RING_R * Math.sin(a), kind: FLUSH.ring, pad: k, at: j / RING_N }); }
    for (const d of BARS) for (const e of [-1, -0.75, 0.75, 1]) out.push({ s: p + d, c: e * barHalf(d), kind: FLUSH.bar, pad: k, at: d });
    for (const j of [-1, 1]) for (let c = 48; c <= 432; c += TAXI_STEP) if (Math.abs(c - ROAD.c) > ROAD.half + 1) out.push({ s: p, c: j * c, kind: FLUSH.taxi, pad: k, at: c });
  });
  for (let s = -HALF_S + 15; s < HALF_S; s += THREAD_STEP) if (clear(s, 0, 33)) out.push({ s, c: 0, kind: FLUSH.thread, pad: -1, at: s });
  for (const j of [-1, 1]) {
    for (let s = -HALF_S + 10; s < HALF_S; s += EDGE_STEP) out.push({ s, c: j * WAY, kind: FLUSH.edge, pad: -1, at: s });
    for (let s = -HALF_S + 20; s < HALF_S; s += 2 * EDGE_STEP) out.push({ s, c: j * 372, kind: FLUSH.far, pad: -1, at: s });
  }
  return out;
}

// ---- what is asked by others ------------------------------------------------------------------------------------------

// Everything that stands, as upright boxes { s0, s1, c0, c1, h0, h1, what }: for the clearances' test, for a camera to keep off,
// for the walk to walk round. Arcs and drums as the boxes that hold them, cut fine enough that nothing is a metre out.
export function standing() {
  const out = [], box = (what, s0, s1, c0, c1, h0, h1) => out.push({ what, s0: Math.min(s0, s1), s1: Math.max(s0, s1), c0: Math.min(c0, c1), c1: Math.max(c0, c1), h0, h1 });
  for (const m of MASTS) {
    box('mast', m.s - 0.9, m.s + 0.9, m.c - 0.9, m.c + 0.9, 0, 12);
    for (let i = 0; i < 4; i++) {   // the bow, in four lengths
      const t0 = i / 4, t1 = (i + 1) / 4, at = (t) => [m.s + (m.head[0] - m.s) * t * t, m.c + (m.head[1] - m.c) * t * t, 12 + (MAST.tall - 12) * t], a = at(t0), b = at(t1);
      box('mast', Math.min(a[0], b[0]) - 0.6, Math.max(a[0], b[0]) + 0.6, Math.min(a[1], b[1]) - 0.6, Math.max(a[1], b[1]) + 0.6, a[2], b[2]);
    }
    box('mast', m.head[0] - 2.2, m.head[0] + 2.2, m.head[1] - 2.2, m.head[1] + 2.2, MAST.tall - 1.4, MAST.tall + 0.6);
  }
  for (const p of PADS) for (const j of [-1, 1]) for (const g of [-1, 1]) for (let i = 0; i < 12; i++) {
    const a = g * (FENCE.from + ((FENCE.to - FENCE.from) * i) / 12), b = g * (FENCE.from + ((FENCE.to - FENCE.from) * (i + 1)) / 12), R0 = FENCE.r, R1 = FENCE.r + 1.3;
    const pts = [[a, R0], [b, R0], [a, R1], [b, R1]].map(([x, q]) => [p + q * Math.sin(x), j * q * Math.cos(x)]);
    box('fence', Math.min(...pts.map((q) => q[0])), Math.max(...pts.map((q) => q[0])), Math.min(...pts.map((q) => q[1])), Math.max(...pts.map((q) => q[1])), 0, FENCE.tall);
  }
  for (const l of lamps()) if (l.post) box('post', l.foot[0] - 0.15, l.foot[0] + 0.15, l.foot[1] - 0.15, l.foot[1] + 0.15, 0, l.h);
  for (const h of SHEDS) {
    const w = h.wall;
    box('shed', h.s0, h.s0 + w, h.c0, h.c1, 0, h.tall);
    box('shed', h.s0, h.s1, h.c0, h.c0 + w, 0, h.tall);
    box('shed', h.s0, h.s1, h.c1 - w, h.c1, 0, h.tall);
    box('shed', h.s0, h.s1, h.c0, h.c1, h.tall - 0.4, h.tall + 0.6);
  }
  for (const x of SIGNAL.legs) for (const c of [SIGNAL.c0 + 1.2, SIGNAL.c1 + 6.5]) box('leg', x - 0.9, x + 0.9, c - 0.9, c + 0.9, 0, SIGNAL.floor);
  box('signal house', SIGNAL.s0, SIGNAL.s1, SIGNAL.c0, SIGNAL.c1 + 8, SIGNAL.floor, SIGNAL.floor + SIGNAL.tall + 1);
  box('signal mast', -1, 1, SIGNAL.c1 + 1, SIGNAL.c1 + 3, SIGNAL.floor + SIGNAL.tall, SIGNAL.top);
  for (const w of WALKWAYS) {
    box('walkway', w.s - WALKWAY.half, w.s + WALKWAY.half, WALKWAY.c0, WALKWAY.c1, WALKWAY.floor - 0.5, WALKWAY.floor + WALKWAY.tall);
    for (let c = WALKWAY.c0 - 2; c > WALKWAY.c1; c -= WALKWAY.every) if (Math.abs(-c - ROAD.c) > ROAD.half + 1) box('trestle', w.s - 1.6, w.s + 1.6, c - 0.4, c + 0.4, 0, WALKWAY.floor);
    box('stairs', w.s - 3.2, w.s + 3.2, WALKWAY.c0 - 7, WALKWAY.c0 + 0.5, 0, WALKWAY.floor + WALKWAY.tall + 0.3);
  }
  for (const t of TANKS) box('tank', t.s - t.r, t.s + t.r, t.c - t.r, t.c + t.r, 0, t.tall);
  for (const b of CLUTTER) box('crate', b.s - b.l / 2, b.s + b.l / 2, b.c - b.w / 2, b.c + b.w / 2, b.h0, b.h0 + b.tall);
  for (const k of STANDS) box('craft', k.s - 9, k.s + 9, k.c - 14, k.c + 14, 0, 9);
  for (const k of SISTERS) box('craft', k.s - 9, k.s + 9, k.c - 17, k.c + 17, 0, 8.2);
  for (const k of SOCKS) box('sock', k.s - 0.1, k.s + 0.1, k.c - 0.1, k.c + 0.1, 0, k.tall);
  return out;
}
let boxes = null;
// How high what stands at a place is, m; 0 where the deck is bare. under: only what a thing so tall would meet, going by on the plating (the
// signal house and the walkways stand over their roads).
export function standsAt(s, c, under = Infinity) {
  boxes = boxes || standing();
  let h = 0;
  for (const b of boxes) if (b.h0 < under && s >= b.s0 && s <= b.s1 && c >= b.c0 && c <= b.c1) h = Math.max(h, b.h1);
  return h;
}

// (s, c, h) in the Ring's own frame: y its axis, a point at angle a and radius r at (r sin a, y, r cos a).
export function inRing(s, c, h) { const a = DECK_ANGLE + s / RF, r = RF - h; return [r * Math.sin(a), c, r * Math.cos(a)]; }
// and back
export function onDeck(p) { const a = Math.atan2(p[0], p[2]) - DECK_ANGLE; return [Math.atan2(Math.sin(a), Math.cos(a)) * RF, p[1], RF - Math.hypot(p[0], p[2])]; }
