// The town on the open Ring's rim walls, as plain numbers: which block stands where along each wall, how far it stands
// out, how high it goes and what it is built of. ring-walls.js draws it; the tests read it. No three.js here. MIT.
//
// The design. A wall 380 m tall and 31 km long is seen whole from anywhere in the band, so it needs something the eye can
// count and nothing it can count twice. Over the garden arcades, from the cornice that marks the top of the air, the
// front is built out in sealed blocks: flats, workshops, winter gardens with trees behind their glass, each its own
// width, depth and height, and their tops make a skyline against the plain ribbed plate of the wall itself. It is a
// street front, not a fence: tall where the land below has a town, low along the woods and the farms, a tower at each
// spoke that takes the lifts up to the yoke, and a pair of gate towers at each end of the flight deck, where the wall
// steps back to the band's full width. No stretch is like another, and the two walls are not each other's mirror.

import { RING } from './core.js';
import { DECK_S, DECK_S0, DECK_S1, EDGE, ROUND, SPOKE_S, THEATRE, ROUND_TOWN, along, noise, reachAt } from './ring-land.js';
import { rng } from './paint.js';

export const BAY = ROUND / 1440;                  // m: a bay of the arcades, 21.8, and the module of what stands over them
export const WALL_FOOT = 50;                      // m: the cornice at the top of the air (OC_AIR_TOP_M), which the blocks stand on
export const WALL_TOP = 336;                      // m: no block goes higher: under the parapet and its lamps
export const STOREY = 4;                          // m
export const DEEP = 17;                           // m: nor stands further out than this
export const STYLE = { flats: 0, bands: 1, fins: 2, loggias: 3, garden: 4, ribs: 5, lift: 6, gate: 7 };

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// What each reach of the wall is built of: how often each style, and its stones (linear light; the first the commonest).
const LIME = [0.6, 0.545, 0.45], WHITE = [0.7, 0.68, 0.635], CREAM = [0.66, 0.575, 0.43], OCHRE = [0.52, 0.365, 0.2], ROSE = [0.5, 0.33, 0.27];
const GREY = [0.47, 0.475, 0.475], SLATE = [0.27, 0.31, 0.35], CLAY = [0.4, 0.205, 0.125], SAGE = [0.4, 0.44, 0.34];
const REACH = [
  { styles: [3, 3, 3, 2, 1], stones: [LIME, WHITE, GREY, CREAM, CLAY] },            // the Landing
  { styles: [2, 3, 1, 3, 1.5], stones: [WHITE, WHITE, GREY, SLATE, LIME] },         // the Lakes
  { styles: [3, 1, 0.5, 3, 1.5], stones: [CREAM, OCHRE, LIME, CLAY, CREAM] },       // the Fields
  { styles: [4, 2, 2, 2, 1], stones: [ROSE, CREAM, LIME, WHITE, OCHRE] },           // the Round Town
  { styles: [2, 1, 2, 2, 2.5], stones: [LIME, SAGE, GREY, SLATE, LIME] },           // the Woods
  { styles: [2, 2, 1, 2, 3], stones: [WHITE, LIME, SAGE, CREAM, WHITE] },           // the Gardens
];

// How much of a town the wall is at s, 0 to 1: by what lies below it, and a slow rise and fall of its own.
const PEAKS = [[THEATRE.s - 560, 800, 0.5], [DECK_S, 800, 0.16], [ROUND_TOWN.s, 950, 0.72], [7060, 800, 0.26], [26900, 700, 0.34], [12110, 450, 0.28], ...Array.from({ length: RING.spokes }, (_, k) => [k * SPOKE_S, 420, 0.34])];
export function townAt(s, side = 0) {
  let t = 0.12 + 0.55 * (noise(s, side * 900, 640, 71) - 0.35);
  for (const [at, wide, much] of PEAKS) t += much * Math.exp(-((along(s, at) / wide) ** 2));
  return clamp(t, 0, 1);
}

const pick = (r, weights) => { let x = r() * weights.reduce((a, b) => a + b, 0), i = 0; while (i < weights.length - 1 && (x -= weights[i]) > 0) i++; return i; };

function run(side) {   // one wall, from the lift at spoke 0 once round: its cells, each a stretch of it, end to end
  const r = rng(side < 0 ? 40127 : 77041), out = [];
  const cell = (s0, s1, c) => { const k = { s0, s1, side, plane: EDGE, depth: 0, top: 0, crown: null, style: STYLE.ribs, stone: LIME, own: r(), ...c }; out.push(k); return k; };
  const lift = (k) => cell(k * SPOKE_S - 2 * BAY, k * SPOKE_S + 2 * BAY, { depth: DEEP, top: RING.floor - RING.yoke.r1, style: STYLE.lift, stone: WHITE });
  const fill = (a, b, plane) => {
    const list = [];
    let x = a, gap = true, was = { depth: DEEP, top: 300 };
    while (x < b - 1.4 * BAY) {
      const s = (x + 1.5 * BAY) % ROUND, t = townAt(s, side), R = REACH[reachAt(s)];
      if (!gap && r() < 0.72 - 0.42 * t) {   // the wall itself between two blocks: wide open along the country, a slot in a town
        const wide = (1 + Math.floor((t < 0.55 ? 11 * (0.6 - t) : 0.8) * r() + 0.5)) * BAY;
        list.push({ wide, style: STYLE.ribs, depth: 0, top: 0, stone: R.stones[0] });
        was = { depth: 0, top: 0 };
        gap = true;
        x += wide;
        continue;
      }
      gap = false;
      const bays = 1 + pick(r, [3.4, 4, 1.1, 0.25]), u = clamp(t + 0.8 * (r() - 0.5), 0, 1);
      let top = lerp(82, 318, u ** 1.4), depth = 4 + 12.5 * r();
      if (Math.abs(depth - was.depth) < 2.5) depth = depth > 9 ? depth - 4 : depth + 4;     // no two side by side in one plane,
      if (Math.abs(top - was.top) < 14) top += top > 200 ? -24 : 24;                        // nor of one height
      top = WALL_FOOT + STOREY * Math.round((top - WALL_FOOT) / STOREY);
      const style = pick(r, R.styles), wide = bays * BAY;
      const c = { wide, style, depth, top, stone: R.stones[pick(r, [5, 3, 2, 1.2, 1])] };
      if (top > 132 && bays > 1 && r() < 0.62) {   // a crown set back on it
        const more = STOREY * Math.round((14 + r() * r() * 74) / STOREY);
        c.crown = { inset: 2.5 + 0.16 * wide * r(), depth: depth * (0.35 + 0.35 * r()), top: Math.min(WALL_TOP, top + more) };
      }
      list.push(c);
      was = c;
      x += wide;
    }
    const k = (b - a) / list.reduce((n, c) => n + c.wide, 0);   // stretched by a few parts in a hundred, to end where the next begins
    let s = a;
    for (const { wide, ...c } of list) { cell(s, s + wide * k, { ...c, plane }); s += wide * k; }
  };
  // The deck's gate towers: where the wall is EDGE from the plane on the land's side of them and HALF on the deck's
  const G = 26, g = 10, gate = (s0, s1) => cell(s0, s1, { depth: DEEP + 1, top: RING.floor - RING.rim, style: STYLE.gate, stone: WHITE });
  lift(0);
  fill(2 * BAY, DECK_S0 - G, EDGE);
  gate(DECK_S0 - G, DECK_S0 + g);
  fill(DECK_S0 + g, DECK_S1 - g, RING.width / 2);
  gate(DECK_S1 - g, DECK_S1 + G);
  for (let k = 1; k <= RING.spokes; k++) {
    fill(k === 1 ? DECK_S1 + G : (k - 1) * SPOKE_S + 2 * BAY, k * SPOKE_S - 2 * BAY, EDGE);
    if (k < RING.spokes) lift(k);
  }
  return out;
}

let made = null;
// Both walls' cells, once round each: { side, s0, s1, plane: how far the wall itself is from the Ring's plane there, depth: how
// far the block stands out from it (0: none stands there), top: m over the floor, crown: { inset, depth, top } or null,
// style, stone: its colour, own: a number of its own, 0 to 1 }.
export function wallCells() {
  if (!made) made = { [-1]: run(-1), 1: run(1) };
  return made;
}

// How high the skyline is at s on a side's wall, m over the floor, and how far it stands out there.
export function skylineAt(s, side) {
  const list = wallCells()[side];
  let lo = 0, hi = list.length - 1;
  const x = s > ROUND - 2 * BAY ? s - ROUND : s;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (list[mid].s0 <= x) lo = mid; else hi = mid - 1; }
  const c = list[lo], k = c.crown, in_ = k && x > c.s0 + k.inset && x < c.s1 - k.inset;
  return { top: in_ ? k.top : c.top, depth: c.depth, cell: c };
}
