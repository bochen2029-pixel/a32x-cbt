// The open Ring's land: what lies where on the band's inner floor, as plain numbers, so that the drawing, the
// map, the walk and the sound can all ask the same plan what is at a place (placeAt). No three.js here. MIT.
//
// A place is (s, c): s metres round the floor from spoke 0, spinward, 0 to ROUND, as the walk counts it; c
// metres along the axis from the Ring's plane, the port's side negative. Heights are over the floor.
//
// The design, in one paragraph. The band is 31.4 km round and 940 m between its walls, so it is a valley with
// no ends, and one water runs the whole way round it: a canal through the towns, a river through the fields, a
// chain of lakes, and under the flight deck in a culvert. It cannot run downhill for ever, so at each spoke's
// foot there is a weir, where the pumps lift it again; what they lift past the floor falls back down the rim
// walls' terraces. Between each two spokes is a country of its own (REACHES), so that the wheel can be read
// from the hub like a dial: the Landing, the Lakes, the Fields, the Round Town, the Woods, the Gardens. The
// town by the deck is laid out as a theatre is, its streets in arcs about the basin at the deck's edge: on a
// floor that rises as it goes away every row sees over the one before, and the show is the landing. On the
// deck's other side, under the approach, is open water and nothing tall. The Round Town stands almost opposite the
// deck, ten kilometres overhead beside the hub, a ring of streets about a round basin. Nothing outside the deck stands more
// than TOP_M over the floor: the air is ordinary only to 30 m.

import { RING } from './core.js';
import { rng } from './paint.js';

const TAU = 2 * Math.PI;
export const RF = RING.floor;
export const ROUND = TAU * RF;                    // m, once round the floor
export const EDGE = RING.width / 2 - 30;          // m: the rim walls' inner faces, from the Ring's plane
export const TOP_M = 25;                          // m: nothing outside the deck stands higher over the floor
export const SPOKE_S = ROUND / RING.spokes;       // m of floor from one spoke's foot to the next
export const LIFT_C = 48;                    // m across: where a lift from the hub comes down on each spoke's line (orbit_walk.h, OC_WALK_LIFT_C_M), its landing level
export const WATER_M = -0.9;                      // m: the water's level (chosen)

// The rim walls' feet: three planted terraces, each STEP_M high and STEP_W wide, the lowest one's face LAND
// from the plane. What is between is the land.
export const STEPS = 3, STEP_M = 8, STEP_W = 12;
export const LAND = EDGE - STEPS * STEP_W;        // 434 m
export const WALL_LANE = 415;                     // m: the lane along each wall's foot
export const TRAM_C = 421.5;                      // m: and the tramway beside it (ring-life.js)
export const POOL = { c: 428.4, b: 4.9 };         // m: the pools the walls' falls come down in: their middles, and half their width

const DECK = RING.deck;
export const DECK_S = ((DECK.angle * Math.PI) / 180) * RF;   // the flight deck's middle
export const DECK_S0 = DECK_S - DECK.arc / 2, DECK_S1 = DECK_S + DECK.arc / 2;   // its antispinward and spinward ends

export const KINDS = ['meadow', 'water', 'wood', 'town', 'path', 'deck', 'field', 'orchard', 'garden', 'park', 'heath', 'sport', 'terrace', 'house', 'beach'];
export const KIND = Object.fromEntries(KINDS.map((k, i) => [k, i]));

export const REACHES = [
  { name: 'the Landing', about: 'the flight deck, the town laid out like a theatre round it, and the open water under the approach' },
  { name: 'the Lakes', about: 'two lakes and their islands, a village along the shore' },
  { name: 'the Fields', about: 'farms, orchards and water meadows along a winding river' },
  { name: 'the Round Town', about: 'streets in rings about a round basin, overhead from the deck' },
  { name: 'the Woods', about: 'forest, tarns, and a heath in the middle' },
  { name: 'the Gardens', about: 'glasshouses, flower fields, a lake, the games ground' },
];

const mod = (a, b) => ((a % b) + b) % b;
export const wrapS = (s) => mod(s, ROUND);
// m of floor from b to a, the short way round, spinward positive
export function along(a, b) { const d = mod(a - b, ROUND); return d > ROUND / 2 ? d - ROUND : d; }
export const reachAt = (s) => Math.floor(wrapS(s) / SPOKE_S) % RING.spokes;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---- noise that closes on itself round the wheel ------------------------------------------------

function hash(ix, iy, seed) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695040)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Value noise, 0 to 1, its cells `size` metres across or as near as goes a whole number of times round. A Layer is
// asked across the band at one s after another: what it needs of a column it works out once, and of a cell once.
export class Layer {
  constructor(size, seed) {
    this.n = Math.max(1, Math.round(ROUND / size));
    this.step = ROUND / this.n;
    this.seed = seed;
    this.set(0);
  }

  set(s) {
    const x = s / this.step, ix = Math.floor(x), f = x - ix;
    this.fx = f * f * (3 - 2 * f);
    this.x0 = mod(ix, this.n);
    this.x1 = this.x0 + 1 === this.n ? 0 : this.x0 + 1;
    this.iy = NaN;
  }

  at(c) {
    const y = c / this.step + 512, iy = Math.floor(y), f = y - iy;
    if (iy !== this.iy) {
      const { x0, x1, fx, seed } = this;
      const a = hash(x0, iy, seed), b = hash(x0, iy + 1, seed);
      this.v0 = a + (hash(x1, iy, seed) - a) * fx;
      this.dv = b + (hash(x1, iy + 1, seed) - b) * fx - this.v0;
      this.iy = iy;
    }
    return this.v0 + this.dv * f * f * (3 - 2 * f);
  }
}
const layers = new Map();
export function noise(s, c, size, seed = 1) {
  const key = size * 1000 + seed;
  let l = layers.get(key);
  if (!l) layers.set(key, l = new Layer(size, seed));
  l.set(s);
  return l.at(c);
}

// ---- the water ----------------------------------------------------------------------------------

// The river, as [s, c, half its width]: a smooth curve through these, once round and under the deck.
const RIVER = [
  [0, 0, 15], [700, 0, 15], [1400, 0, 15], [1700, 0, 15], [2618, 0, 15], [3500, 0, 40], [4300, -6, 44], [4640, -46, 24], [4900, -92, 19], [5110, -44, 17], [5236, 0, 17],
  [5520, 84, 19], [5830, 120, 24], [6150, 40, 36], [7050, -30, 60], [8010, -10, 34], [8330, 96, 20], [8650, 60, 19], [8950, 30, 30], [9330, 40, 50], [9800, 6, 26], [10140, -74, 18], [10472, 0, 16],
  [10800, 104, 13], [11210, 212, 13], [11650, 60, 12], [12050, -128, 13], [12490, -226, 13], [12950, -66, 14], [13400, 134, 13], [13840, 214, 13], [14300, 44, 13], [14790, -168, 14], [15260, -104, 15], [15708, 0, 15],
  [16000, 0, 14], [16500, 0, 14], [17050, 0, 14], [17760, 0, 14], [18100, 30, 17], [18560, -60, 19], [19100, -20, 17], [19620, 60, 17], [20020, 128, 20], [20440, 26, 20], [20944, 0, 16],
  [21290, -112, 13], [21700, -214, 13], [22150, -84, 15], [22600, 132, 13], [23050, 238, 13], [23500, 96, 15], [23950, -98, 13], [24400, -196, 13], [24850, -24, 15], [25300, 138, 13], [25750, 70, 15], [26180, 0, 16],
  [26500, -70, 16], [26900, -164, 17], [27350, -66, 17], [27800, 84, 21], [28600, 0, 60], [29260, -44, 23], [29700, -146, 17], [30150, -46, 16], [30610, 102, 16], [31030, 60, 15],
];

// The still water: { s, c, a, b, p, wob }: a superellipse a by b (half its length and width), its corners squarer
// as p grows, its shore wandering by wob metres. `cut`: keep only s past this (a straight quay). Islands, the same.
export const LAKES = [
  { name: 'the basin', s: 1735, c: 0, a: 116, b: 132, p: 5, wob: 0, quay: true },
  { name: 'the Long Water', s: 3966, c: 0, a: 600, b: 158, p: 3.2, wob: 16, cut: DECK_S1 + 16 },
  { name: 'Broad Lake', s: 7050, c: -34, a: 1010, b: 262, p: 2.3, wob: 44 },
  { name: 'Little Lake', s: 9340, c: 40, a: 470, b: 196, p: 2.2, wob: 36 },
  { name: 'the mill pond', s: 13070, c: -210, a: 74, b: 46, p: 2, wob: 10 },
  { name: 'the park lake', s: 18560, c: 176, a: 210, b: 92, p: 2.2, wob: 22 },
  { name: 'the round basin', s: 17050, c: 0, a: 132, b: 132, p: 2, wob: 0, quay: true },
  { name: 'the east water', s: 20120, c: -190, a: 170, b: 80, p: 2, wob: 22 },
  { name: 'a tarn', s: 22370, c: -262, a: 104, b: 66, p: 2, wob: 18 },
  { name: 'a tarn', s: 23180, c: -90, a: 128, b: 74, p: 2, wob: 20 },
  { name: 'a tarn', s: 24720, c: 226, a: 150, b: 88, p: 2, wob: 22 },
  { name: 'a tarn', s: 25330, c: -212, a: 104, b: 82, p: 2, wob: 18 },
  { name: 'Garden Lake', s: 28600, c: 0, a: 540, b: 188, p: 2.4, wob: 26 },
];
export const ISLANDS = [
  { s: 6730, c: 52, a: 168, b: 58, p: 2, wob: 16 }, { s: 7440, c: -92, a: 122, b: 70, p: 2, wob: 16 }, { s: 7170, c: 118, a: 44, b: 28, p: 2, wob: 7 },
  { s: 6440, c: -110, a: 54, b: 34, p: 2, wob: 8 }, { s: 7840, c: 36, a: 60, b: 30, p: 2, wob: 9 }, { s: 9420, c: 34, a: 72, b: 44, p: 2, wob: 11 },
  { s: 17050, c: 0, a: 50, b: 50, p: 2, wob: 0, quay: true }, { s: 28480, c: 26, a: 86, b: 46, p: 2, wob: 10 },
];

// Water let down the rim walls: off the second terrace into a pool at the first's foot. More of it at the
// spokes, where the pumps are. lean: how far antispinward of its lip it lands, in this turning frame (fallLean).
export const FALL_M = 2 * STEP_M;   // m: from the second terrace to the floor
export const FALLS = (() => {
  const out = [];
  for (let k = 0; k < RING.spokes; k++) for (const side of [-1, 1]) for (const d of [-64, 64]) out.push({ s: wrapS(k * SPOKE_S + d), side, w: 9, h: FALL_M });
  for (const [s, side] of [[3600, 1], [3600, -1], [4180, 1], [4180, -1], [1180, 1], [1180, -1], [6900, -1], [7500, -1], [9340, 1], [11600, -1], [13300, 1], [18560, 1], [17050, 1], [17050, -1], [20120, -1], [22400, -1], [23700, 1], [24720, 1],
    [25330, -1], [27000, -1], [28600, 1], [28600, -1], [30300, -1]]) out.push({ s, side, w: 6, h: FALL_M });
  return out;
})();
// A thing let go h over the floor, at rest in the Ring's frame, lands this far antispinward of straight below:
// outside, it goes straight at the speed of the radius it left, and the floor has turned further meanwhile.
export function fallLean(h, R = RF) {
  const r0 = R - h, run = Math.sqrt(R * R - r0 * r0);   // its way to the floor; the angle turned is run / r0
  return R * (run / r0 - Math.atan2(run, r0));
}
for (const f of FALLS) LAKES.push({ name: 'a pool', s: wrapS(f.s - fallLean(f.h - WATER_M)), c: f.side * POOL.c, a: f.w * 0.62 + 2.4, b: POOL.b, p: 2.6, wob: 0, quay: true });

const RIVER_STEP = 4, RIVER_N = Math.round(ROUND / RIVER_STEP), RIVER_DS = ROUND / RIVER_N;
const river = (() => {   // the curve tabled every 4 m: where it is, how wide, and the cosine of its slant to the band
  const c = new Float64Array(RIVER_N), w = new Float64Array(RIVER_N), k = new Float64Array(RIVER_N);
  const P = RIVER, n = P.length;
  const at = (i) => { const j = mod(i, n); return [P[j][0] + ROUND * Math.floor(i / n), P[j][1], P[j][2]]; };
  const slope = (i, f) => { const a = at(i - 1), b = at(i + 1); return (b[f] - a[f]) / (b[0] - a[0]); };   // Catmull and Rom's tangents
  let i = 0;
  for (let j = 0; j < RIVER_N; j++) {
    const s = j * RIVER_DS;
    while (at(i + 1)[0] <= s) i++;
    const a = at(i), b = at(i + 1), h = b[0] - a[0], t = (s - a[0]) / h, t2 = t * t, t3 = t2 * t;
    const herm = (f) => (2 * t3 - 3 * t2 + 1) * a[f] + (t3 - 2 * t2 + t) * h * slope(i, f) + (-2 * t3 + 3 * t2) * b[f] + (t3 - t2) * h * slope(i + 1, f);
    c[j] = herm(1);
    w[j] = Math.max(10, herm(2));
  }
  for (let j = 0; j < RIVER_N; j++) k[j] = 1 / Math.hypot(1, (c[(j + 1) % RIVER_N] - c[mod(j - 1, RIVER_N)]) / (2 * RIVER_DS));
  return { c, w, k };
})();
function tabled(table, s) {
  const x = wrapS(s) / RIVER_DS, i = Math.floor(x), f = x - i, a = table[i % RIVER_N], b = table[(i + 1) % RIVER_N];
  return a + (b - a) * f;
}
export const riverAt = (s) => ({ c: tabled(river.c, s), half: tabled(river.w, s) });

// m inside a superellipse's edge (negative outside), near its edge at least: f over the length of its gradient.
function inBlob(b, s, c) {
  let x = along(s, b.s) / b.a, y = (c - b.c) / b.b;
  const ax = Math.abs(x), ay = Math.abs(y), p = b.p;
  if (ax < 1e-9 && ay < 1e-9) return Math.min(b.a, b.b);
  const X = Math.pow(ax, p - 1), Y = Math.pow(ay, p - 1), S = X * ax + Y * ay, f = Math.pow(S, 1 / p);
  const g = f / S, gx = (g * X) / b.a, gy = (g * Y) / b.b;   // f^(1 - p), since S is f^p
  return (1 - f) / Math.hypot(gx, gy);
}
const blobAt = (b, s, c, wander) => Math.min(inBlob(b, s, c) + (b.wob ? b.wob * wander : 0), b.cut !== undefined ? along(s, b.cut) : Infinity);
const NEAR = 40;   // m: how far round a blob its distance is asked for
const reaches = (b, s, m = NEAR) => Math.abs(along(s, b.s)) < b.a + b.wob + (b.a < 20 ? Math.min(m, 12) : m);

// ---- the towns, the farms, the games: shapes laid down in order ---------------------------------

// The Landing's town: arcs about the basin at the deck's edge, facing it, and radial streets.
export const THEATRE = {
  s: 1735, c: 0, radii: [196, 262, 332, 406, 486, 572, 664, 762, 866, 978, 1096, 1220, 1348], half: 402,
  radials: [18, 36, 54, 72], late: [9, 27], lateFrom: 486,
};
// The Round Town: rings about the round basin, twelve streets out from it, two wedges of park between them. Not quite
// opposite the deck: there the hub would hide it from the pads. Here it stands clear of the hub and its radiators.
export const ROUND_TOWN = { s: 17050, c: 0, radii: [170, 234, 300, 368, 436, 512, 592, 676], half: 402, streets: 12, parks: [[52, 98], [232, 278]] };

export const CLOCK_M = 21;   // m: how high the turn clock's bar stands over its dial
export const GAMES = [   // the games grounds: { type, s, c, turn: rad from along the band, and its half sizes }
  { type: 'track', s: 30060, c: 246, turn: 0, a: 88, b: 46 },
  { type: 'pitch', s: 29806, c: 246, turn: Math.PI / 2, a: 56, b: 37 }, { type: 'pitch', s: 29722, c: 246, turn: Math.PI / 2, a: 56, b: 37 },
  { type: 'courts', s: 30230, c: 262, turn: 0, a: 38, b: 38 },
  { type: 'pitch', s: 4790, c: 200, turn: 0.1, a: 56, b: 37 }, { type: 'pitch', s: 4806, c: 284, turn: 0.1, a: 56, b: 37 },
  { type: 'courts', s: 4918, c: 252, turn: 0.1, a: 38, b: 38 },
  { type: 'pitch', s: 18160, c: -230, turn: 0.2, a: 56, b: 37 }, { type: 'track', s: 18400, c: -290, turn: 0, a: 88, b: 46 },
  { type: 'dial', s: 1788, c: 272, turn: 0, a: 54, b: 24 },          // the turn clock: a sundial for a day of 142 s (ring-games.js)
  { type: 'maze', s: 27960, c: -262, turn: 0, a: 46, b: 46 },        // a hedge maze
  { type: 'rose', s: 28120, c: 268, turn: 0, a: 64, b: 64 },         // a round garden in beds
  { type: 'bowl', s: 27180, c: 196, turn: -Math.PI / 2, a: 46, b: 40 },   // an open-air theatre
];

// The farms: [from, to, side, how many parcels deep]; between the river's walk and the wall's lane.
const FARMS = [
  [10560, 12060, 1, 2], [10560, 11900, -1, 3], [12160, 14060, -1, 2], [12160, 14100, 1, 3], [14200, 15560, 1, 2], [14200, 15500, -1, 2],
  [4860, 5150, -1, 2], [20480, 20860, 1, 2], [27420, 27760, -1, 2],
];
const BEDDED = [[27200, 27680, -1], [29300, 29640, 1], [30480, 30840, 1]];   // the Gardens' flower fields, the same way
const TILLED = [...FARMS, ...BEDDED];
export const CROPS = ['wheat', 'barley', 'green', 'ploughed', 'rape', 'lavender', 'pasture', 'orchard', 'vines', 'flowers'];

// Where people live outside the two towns: streets with houses along both sides. { pts: the street, gap: m from one
// house to the next, tone: which colours its walls and roofs are of, big: halls rather than houses }.
const VILLAGES = [
  { name: 'Northshore', pts: [[6380, 318], [6700, 338], [7060, 326], [7420, 336], [7720, 312]], gap: 21, tone: 1 },
  { name: 'Northshore', pts: [[6560, 376], [6900, 384], [7260, 382], [7560, 372]], gap: 24, tone: 1 },
  { name: 'Boathouse Row', pts: [[4590, 150], [4640, 200], [4660, 270], [4654, 350]], gap: 19, tone: 0 },
  { name: 'Fenny Cross', pts: [[12110, -60], [12110, 60], [12120, 180], [12110, 300]], gap: 18, tone: 2 },
  { name: 'Fenny Cross', pts: [[11980, 250], [12110, 262], [12260, 250]], gap: 19, tone: 2 },
  { name: 'Millbank', pts: [[14120, -330], [14130, -220], [14150, -110]], gap: 18, tone: 2 },
  { name: 'Millbank', pts: [[13990, -240], [14130, -250], [14290, -236]], gap: 19, tone: 2 },
  { name: 'Little Lake', pts: [[9020, -230], [9260, -262], [9560, -254], [9800, -216]], gap: 24, tone: 1 },
  { name: 'the cabins', pts: [[21900, 280], [22080, 300], [22260, 270]], gap: 38, tone: 3 },
  { name: 'the cabins', pts: [[24480, -330], [24700, -300], [24900, -320]], gap: 40, tone: 3 },
  { name: 'the college', pts: [[26560, 200], [26760, 226], [26960, 214]], gap: 46, tone: 4, big: true },
  { name: 'the college', pts: [[26600, 300], [26800, 320], [27000, 306]], gap: 48, tone: 4, big: true },
  { name: 'Gardenside', pts: [[28960, -250], [29180, -270], [29420, -250]], gap: 21, tone: 0 },
  { name: 'Gardenside', pts: [[28980, -336], [29200, -350], [29400, -336]], gap: 23, tone: 0 },
  { name: 'Hubfoot', pts: [[30850, -210], [31000, -240], [31180, -230]], gap: 20, tone: 0 },
  { name: 'Lakehead', pts: [[8420, -120], [8560, -150], [8700, -140]], gap: 21, tone: 1 },
];

// each village street's pieces, for the woods to keep clear of
const STREETS = VILLAGES.flatMap((v) => v.pts.slice(1).map((b, i) => ({ s0: v.pts[i][0], c0: v.pts[i][1], s1: b[0], c1: b[1], lo: Math.min(v.pts[i][0], b[0]), hi: Math.max(v.pts[i][0], b[0]) })));

// ---- made once ----------------------------------------------------------------------------------

const BUCKET = 64;   // m of floor: what stands where is looked up by these
const NB = Math.ceil(ROUND / BUCKET);
const buckets = () => Array.from({ length: NB }, () => []);
function put(list, item, s0, s1) {
  const n = Math.min(NB, Math.floor((s1 - s0) / BUCKET) + 2), i0 = Math.floor(s0 / BUCKET);
  for (let i = 0; i < n; i++) { const b = list[mod(i0 + i, NB)]; if (b[b.length - 1] !== item) b.push(item); }
}
const bucketOf = (list, s) => list[Math.min(NB - 1, Math.floor(wrapS(s) / BUCKET))];

let made = null;
// The whole plan, worked out once and kept: { paths, bridges, houses, civic, parcels, falls, lamps, ... }.
export function land() {
  if (!made) made = make();
  return made;
}

function make() {
  const L = { paths: [], bridges: [], houses: [], civic: [], parcels: [], piers: [], falls: FALLS, games: GAMES };

  // The river walks, one on each bank, 9 m from the water, lakes and all: the furthest shore from the plane, let
  // rise and fall no steeper than a path may turn.
  const N = Math.round(ROUND / 8), ds = ROUND / N, bank = { [-1]: new Float64Array(N), 1: new Float64Array(N) };
  for (let i = 0; i < N; i++) {
    const s = i * ds, r0 = tabled(river.c, s);
    for (const side of [-1, 1]) {
      let c = r0, last = r0;
      while (Math.abs(c) < LAND - 30) {   // out from the river while there is water within reach
        if (waterAt(s, c) > -9) last = c;
        else if (Math.abs(c - last) > 150) break;
        c += side * 3;
      }
      bank[side][i] = last * side;   // as a distance on its own side
    }
  }
  for (const side of [-1, 1]) {
    const b = bank[side];
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < 2 * N; i++) b[i % N] = Math.max(b[i % N], b[mod(i - 1, N)] - ds * 0.9);
      for (let i = 2 * N; i > 0; i--) b[i % N] = Math.max(b[i % N], b[(i + 1) % N] - ds * 0.9);
    }
    const f = Float64Array.from(b);   // and smoothed, never toward the water
    for (let i = 0; i < N; i++) { let t = 0; for (let k = -5; k <= 5; k++) t += b[mod(i + k, N)]; f[i] = Math.max(b[i], t / 11); }
    bank[side] = f;
  }
  L.walkAt = (s, side) => { const x = wrapS(s) / ds, i = Math.floor(x) % N, t = x - Math.floor(x); return side * lerp(bank[side][i], bank[side][(i + 1) % N], t); };

  const path = (kind, half, pts, more = {}) => { const p = { kind, half, pts, ...more }; L.paths.push(p); return p; };
  // a way the whole length of the band, from the deck's one end round to its other, a point about every `step` metres
  const round = (step, at) => { const from = DECK_S1 + 3, to = DECK_S0 - 3 + ROUND, n = Math.round((to - from) / step); return Array.from({ length: n + 1 }, (_, i) => { const s = lerp(from, to, i / n); return [s, at(wrapS(s))]; }); };
  for (const side of [-1, 1]) {
    path('walk', 2.6, round(16, (s) => L.walkAt(s, side)), { lamps: 42, side });
    path('lane', 3, round(32, () => side * WALL_LANE), { lamps: 64 });
    path('tram', 1.4, round(32, () => side * TRAM_C), {});
  }

  // The lanes across the band, from wall to wall, each on a bridge where it meets narrow water and stopping at the
  // shore, with a jetty, where it is wide. At each spoke's foot a broad one, the way in from the lifts in the walls.
  const crossAt = [];
  for (let k = 0; k < RING.spokes; k++) crossAt.push({ s: k * SPOKE_S, spoke: true, lean: 0 });
  for (const s of [4680, 5760, 6200, 8180, 8620, 8900, 9900, 10200, 10960, 11420, 12110, 12680, 13160, 13620, 14130, 14640, 15160, 16160, 17960, 18330, 18800, 19200, 19560, 19980, 20420, 21420, 21960, 22560, 22900, 23640, 24140, 24620, 25060, 25620,
    26440, 27060, 27700, 27960, 29260, 29560, 29960, 30420, 30860]) crossAt.push({ s, lean: (noise(s, 0, 900, 5) - 0.5) * 150 });
  for (const x of crossAt) {
    const pts = [], bend = (noise(x.s, 200, 700, 6) - 0.5) * 60;
    for (let c = -WALL_LANE; c <= WALL_LANE + 0.1; c += 13) {
      const u = c / WALL_LANE;
      pts.push([x.s + x.lean * u + (x.spoke ? 0 : bend * Math.sin(u * Math.PI * 1.5)), c]);
    }
    crossing(L, path, pts, x.spoke ? 5 : 2.4, x.spoke ? 'street' : 'lane', x.spoke ? 24 : 56);
  }

  // On the way in, a walk laid out as the involute of a circle: the path that whatever is let go takes over a floor that
  // turns under it, five times round, with lamps along it.
  {
    const a = 2.3, turns = [];
    for (let t = 1.5; t < 5 * TAU; t += 2.4 / Math.max(3, a * t)) turns.push([4060 + a * (Math.cos(t) + t * Math.sin(t)), 292 + a * (Math.sin(t) - t * Math.cos(t))]);
    path('walk', 1.2, turns, { lamps: 24, bare: true });
  }
  town(L, path);
  villages(L, path);
  trails(L, path);
  farms(L);
  glasshouses(L);
  index(L);
  return L;
}

// A way from wall to wall, cut where the water is too wide to bridge, and a bridge laid wherever it is not.
const SPAN = 74;   // m: the widest water a bridge crosses
function crossing(L, path, pts, half, kind, lamps) {
  const wet = pts.map(([s, c]) => waterAt(wrapS(s), c) > -1.5);
  let run = [];
  for (let i = 0; i < pts.length; i++) {
    if (!wet[i]) { run.push(pts[i]); continue; }
    let j = i;
    while (j + 1 < pts.length && wet[j + 1]) j++;
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, j + 1)], span = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (span <= SPAN) {
      L.bridges.push({ s0: a[0], c0: a[1], s1: b[0], c1: b[1], half: half + 0.6, span, stone: half > 3 });
      for (let k = i; k <= j; k++) run.push(pts[k]);
    } else {   // too wide: each shore's end a jetty
      if (run.length > 1) path(kind, half, run, { lamps });
      run = [];
      for (const [p, q] of [[a, pts[Math.min(j, i + 2)]], [b, pts[Math.max(i, j - 2)]]]) L.piers.push({ s0: p[0], c0: p[1], s1: q[0], c1: q[1], half: 1.6 });
    }
    i = j;
  }
  if (run.length > 1) path(kind, half, run, { lamps });
}

// ---- the two towns ------------------------------------------------------------------------------

// One house, or a row of them under one roof. a: its length's turn from along the band, spinward to +c. h: to the
// eaves; ridge: how much higher the roof goes; roof 0 flat, 1 gabled, 2 hipped. tone: its town's colours.
function house(L, s, c, a, l, w, storeys, r, tone, roof = 1) {
  const h = 0.5 + storeys * 3.05, ridge = roof ? Math.min(4.2, w * (0.26 + r() * 0.1)) : 0;
  L.houses.push({ s: wrapS(s), c, a, l, w, h, ridge, roof, tone, seed: r() });
}

function town(L, path) {
  const r = rng(4021), D = Math.PI / 180;
  const clearOf = (s, c, m) => waterAt(wrapS(s), c) < -m && Math.abs(c) < THEATRE.half + 6;
  const inGame = (s, c, m) => GAMES.some((g) => Math.abs(along(s, g.s)) < g.a + m && Math.abs(c - g.c) < g.b + m);

  // rows along an arc's two sides. at(phi, rho): the place; tall(rho): storeys; keep(phi, rho): whether to build
  const rows = (rho, from, to, at, turn, tall, keep, tone, thin) => {
    for (const side of [-1, 1]) {
      const depth = 10 + r() * 1.5, rr = rho + side * (4.5 + 3 + depth / 2);
      for (let phi = from + 3 / rr; phi < to; ) {
        const l = 18 + r() * 24, mid = phi + l / 2 / rr;
        const gap = r() < 0.14 ? 10 + r() * 12 : 3;
        if (mid + l / 2 / rr < to) {
          const [s, c] = at(mid, rr);
          const ends = [phi, phi + l / rr].map((p) => at(p, rr));
          if (r() > thin && keep(mid, rr, l) && [[s, c], ...ends].every(([x, y]) => clearOf(x, y, 9 + depth / 2) && !inGame(x, y, 12))) {
            house(L, s, c, turn(mid), l, depth, Math.max(2, Math.round(tall(rho) + (r() - 0.5) * 1.6)), r, tone, r() < 0.14 ? 0 : 1);
          }
        }
        phi += (l + gap) / rr;
      }
    }
  };

  // the Landing's: phi from the way away from the deck, toward +c
  {
    const T = THEATRE, last = T.radii[T.radii.length - 1];
    const at = (phi, rho) => [T.s - rho * Math.cos(phi), T.c + rho * Math.sin(phi)];
    const radials = [];
    for (const d of T.radials) for (const g of [-1, 1]) radials.push({ phi: g * d * D, from: T.radii[0] });
    for (const d of T.late) for (const g of [-1, 1]) radials.push({ phi: g * d * D, from: T.lateFrom });
    for (const x of radials) {
      const pts = [];
      for (let rho = x.from; rho <= last; rho += 14) { const p = at(x.phi, rho); if (Math.abs(p[1]) > T.half + 8) break; pts.push(p); }
      x.to = x.from + (pts.length - 1) * 14;
      if (pts.length > 2) path('street', 4, pts, { lamps: 34, trees: 15 });
    }
    T.radii.forEach((rho, i) => {
      const lim = Math.min(Math.PI / 2 - 0.02, Math.asin(Math.min(1, T.half / rho)));
      for (const g of [-1, 1]) {   // either side of the canal
        const from = (15 + 9) / rho, pts = [];
        for (let k = 0, n = Math.max(3, Math.ceil(((lim - from) * rho) / 14)); k <= n; k++) pts.push(at(g * lerp(from, lim, k / n), rho));
        path('street', i === 0 ? 6 : 4, pts, { lamps: 30, trees: i % 3 === 0 ? 13 : 0 });
        const far = i / (T.radii.length - 1);
        rows(rho, from + 6 / rho, lim, (p, q) => at(g * p, q), (p) => Math.PI / 2 - g * p, (q) => 4.3 - 2.2 * far,
          (p, q, l) => !radials.some((x) => q > x.from - 20 && q < x.to + 20 && Math.abs(g * p - x.phi) * q < l / 2 + 7), 0, 0.02 + 0.26 * far * far);
      }
    });
    // over the canal, a bridge where each arc street comes to it
    for (const rho of T.radii.slice(1)) { const s = T.s - rho; L.bridges.push({ s0: s, c0: -24, s1: s, c1: 24, half: 4.4, span: 48, stone: true }); path('street', 4, [[s, -26], [s, 26]], {}); }
    // the quay along the deck's edge and round the basin; the canal's quays, with their avenue
    path('quay', 6, [[T.s + 122, -430], [T.s + 122, 430]], { lamps: 22 });
    for (const g of [-1, 1]) path('quay', 5, [[1612, g * 26], [1300, g * 24], [700, g * 24], [330, g * 24], [150, g * 24]], { lamps: 26, trees: 11 });
    L.civic.push({ type: 'hall', s: T.s - 332 * Math.cos(27 * D), c: 332 * Math.sin(27 * D), a: 0, r: 20 });       // the market, round
    L.civic.push({ type: 'hall', s: T.s - 664 * Math.cos(-13 * D), c: 664 * Math.sin(-13 * D), a: 0, r: 17 });
  }

  // the Round Town
  {
    const T = ROUND_TOWN, at = (phi, rho) => [T.s + rho * Math.cos(phi), T.c + rho * Math.sin(phi)];
    const streets = Array.from({ length: T.streets }, (_, k) => ((k + 0.5) / T.streets) * TAU);
    const last = T.radii[T.radii.length - 1];
    const park = (phi) => { const d = mod(phi / D, 360); return T.parks.some(([a, b]) => d > a && d < b); };
    for (const phi of streets) {
      const pts = [];
      for (let rho = T.radii[0] - 14; rho <= last; rho += 14) { const p = at(phi, rho); if (Math.abs(p[1]) > T.half + 8) break; pts.push(p); }
      if (pts.length > 2) path('street', 4.5, pts, { lamps: 28, trees: 13 });
    }
    T.radii.forEach((rho, i) => {
      const lim = rho > T.half ? Math.asin(T.half / rho) : Math.PI / 2;
      for (const middle of [0, Math.PI]) {   // the half facing spinward, and the other, each side of the canal
        for (const g of [-1, 1]) {
          const from = 23 / rho, pts = [];
          for (let k = 0, n = Math.max(3, Math.ceil(((lim - from) * rho) / 14)); k <= n; k++) pts.push(at(middle + g * lerp(from, lim, k / n), rho));
          path('street', i === 0 ? 7 : 4, pts, { lamps: 26, trees: i % 2 === 0 ? 13 : 0 });
          rows(rho, from + 5 / rho, lim, (p, q) => at(middle + g * p, q), (p) => Math.PI / 2 + middle + g * p, () => 4.9 - 2.3 * (i / 7),
            (p, q, l) => { const phi = mod(middle + g * p, TAU); return !park(phi) && !streets.some((x) => Math.abs(Math.atan2(Math.sin(phi - x), Math.cos(phi - x))) * q < l / 2 + 7.5); }, 4, 0.02 + 0.05 * i);
        }
      }
    });
    for (const g of [-1, 1]) for (const rho of T.radii.slice(1)) { const s = T.s + g * rho; L.bridges.push({ s0: s, c0: -22, s1: s, c1: 22, half: 4.4, span: 44, stone: true }); path('street', 4, [[s, -24], [s, 24]], {}); }
    for (const g of [-1, 1]) for (const e of [-1, 1]) path('quay', 5, [[T.s + e * 158, g * 24], [T.s + e * 420, g * 23], [T.s + e * 690, g * 23]], { lamps: 24, trees: 11 });
    L.civic.push({ type: 'hall', s: T.s, c: 0, a: 0, r: 24 });   // on the basin's island
  }
}

function villages(L, path) {
  const r = rng(7117);
  for (const v of VILLAGES) {
    const pts = resample(v.pts, 12);
    path('street', 3, pts, { lamps: 32 });
    let run = 8;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = [pts[i], pts[i + 1]], seg = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / seg, (b[1] - a[1]) / seg];
      for (run -= seg; run < 0; run += v.gap * (0.8 + r() * 0.5)) {
        const f = 1 + run / seg, p = [lerp(a[0], b[0], f), lerp(a[1], b[1], f)];
        for (const side of [-1, 1]) {
          if (r() < 0.12) continue;
          const w = v.big ? 13 + r() * 3 : 7.4 + r() * 2, l = v.big ? 26 + r() * 14 : 9.5 + r() * 5.5, set = 3 + 4 + r() * 5 + w / 2;
          const s = p[0] - t[1] * side * set, c = p[1] + t[0] * side * set;
          if (waterAt(wrapS(s), c) > -14 || Math.abs(c) > WALL_LANE - 14) continue;
          if (L.houses.some((h) => Math.abs(along(h.s, s)) < 40 && Math.hypot(along(h.s, s), h.c - c) < (h.l + l) / 2 + 2)) continue;
          if (GAMES.some((g) => Math.abs(along(s, g.s)) < g.a + 12 && Math.abs(c - g.c) < g.b + 12)) continue;
          house(L, s, c, Math.atan2(t[1], t[0]) + (r() < 0.25 ? Math.PI / 2 : 0) + (r() - 0.5) * 0.12, l, w, v.big ? 3 + Math.round(r()) : r() < 0.6 ? 2 : 1, r, v.tone, v.big && r() < 0.6 ? 0 : 1);
        }
      }
    }
  }
}

// The paths that wander: between one lane across and the next, through the woods and the gardens.
function trails(L, path) {
  const spots = [[5300, 6100], [8060, 9000], [17860, 19300], [19560, 20500], [21000, 22200], [22200, 23500], [23500, 24900], [24900, 26150], [26240, 27700], [27760, 29500], [29500, 31300], [3420, 4600]];
  let k = 0;
  for (const [a, b] of spots) {
    for (const side of [-1, 1]) {
      const pts = [];
      for (let s = a; s <= b; s += 14) {
        const lo = Math.abs(L.walkAt(s, side)) + 18, hi = WALL_LANE - 16;
        // no room between the water and the wall, or the involute walk in the way: the trail ends there
        if (hi - lo < 60 || (side > 0 && Math.abs(s - 4060) < 84)) { if (pts.length > 4) path('trail', 1.3, pts.splice(0), {}); else pts.length = 0; continue; }
        const u = 0.5 + 0.42 * Math.sin((s - a) / 105 + k) * (0.6 + 0.4 * Math.sin((s - a) / 331 + 2 * k));
        pts.push([s, side * lerp(lo, hi, u)]);
      }
      if (pts.length > 4) path('trail', 1.3, pts, {});
      k++;
    }
  }
}

// The farms' parcels: between the river's walk and the wall's lane, cut across the band and split in depth, so
// that their hedges run square to the water however it winds. v: 0 at the walk, 1 at the lane.
function farms(L) {
  const r = rng(311);
  for (const [from, to, side, deep] of FARMS) {
    let s = from;
    while (s < to - 50) {
      const len = Math.min(to - s, 78 + r() * 96), n = Math.max(1, deep - (r() < 0.35 ? 1 : 0));
      const cuts = [0];
      for (let k = 1; k < n; k++) cuts.push(k / n + (r() - 0.5) * 0.2);
      cuts.push(1);
      for (let k = 0; k < n; k++) {
        const u = r(), river1 = k === 0 && n > 1;   // by the water, meadow and pasture; the rest under the plough
        const crop = river1 && u < 0.4 ? 'pasture' : u < 0.2 ? 'wheat' : u < 0.31 ? 'barley' : u < 0.46 ? 'green' : u < 0.55 ? 'ploughed' : u < 0.63 ? 'rape' : u < 0.7 ? 'lavender' : u < 0.86 ? 'orchard' : u < 0.94 ? 'vines' : 'pasture';
        L.parcels.push({ s0: s, s1: s + len, v0: cuts[k], v1: cuts[k + 1], side, crop, across: r() < 0.35, seed: r() });
      }
      s += len;
    }
  }
  // the flower fields in the Gardens, in long beds of one colour each
  for (const [from, to, side] of BEDDED) {
    for (let s = from, i = 0; s < to; s += 22, i++) L.parcels.push({ s0: s, s1: s + 22, v0: 0.12, v1: 0.8, side, crop: 'flowers', across: true, seed: ((i * 2) % 7) / 7 });
  }
}

function glasshouses(L) {   // the Gardens' and the farms': glass over beds, long and low
  for (const [s, c, a, l, w, h] of [[28010, 262, 0, 58, 26, 13], [28226, 262, 0, 58, 26, 13], [28120, 362, 0, 96, 24, 14],
    [11330, -330, 0, 90, 18, 7], [11330, -356, 0, 90, 18, 7], [11330, -382, 0, 90, 18, 7], [14980, 300, 0, 80, 18, 7], [14980, 326, 0, 80, 18, 7]]) {
    L.civic.push({ type: 'glasshouse', s, c, a, l, w, h });
  }
  L.civic.push({ type: 'dome', s: 28120, c: 268, a: 0, r: 17 });   // in the round garden's middle
  L.civic.push({ type: 'clock', s: 1788, c: 272, a: 0, l: 1.6, w: 41, h: CLOCK_M + 0.7 });   // the turn clock's style: a level bar along the Ring's axis, on two posts
}

// Points every `step` metres along a polyline.
export function resample(pts, step) {
  const out = [pts[0]];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 1; k <= n; k++) out.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]);
  }
  return out;
}

// What stands where, by buckets round the band.
function index(L) {
  L.at = { segs: buckets(), houses: buckets(), parcels: buckets(), bridges: buckets(), civic: buckets(), piers: buckets() };
  for (const p of L.paths) for (let i = 0; i + 1 < p.pts.length; i++) {
    const a = p.pts[i], b = p.pts[i + 1], g = { p, s0: a[0], c0: a[1], s1: b[0], c1: b[1] };
    put(L.at.segs, g, Math.min(a[0], b[0]) - p.half - 2, Math.max(a[0], b[0]) + p.half + 2);
  }
  for (const h of L.houses) { const m = Math.hypot(h.l, h.w) / 2 + 1; put(L.at.houses, h, h.s - m, h.s + m); }
  for (const h of L.civic) { const m = (h.r || Math.max(h.l || 2, h.w || 2) / 2) + 1; put(L.at.civic, h, h.s - m, h.s + m); }
  for (const h of L.parcels) put(L.at.parcels, h, h.s0, h.s1);
  for (const [list, all] of [[L.at.bridges, L.bridges], [L.at.piers, L.piers]]) for (const h of all) put(list, h, Math.min(h.s0, h.s1) - h.half, Math.max(h.s0, h.s1) + h.half);
}

// m from (s, c) to the segment g's middle line
export function toSegment(g, s, c) {
  const x = along(s, g.s0), y = c - g.c0, dx = along(g.s1, g.s0), dy = g.c1 - g.c0, l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? clamp((x * dx + y * dy) / l2, 0, 1) : 0;
  return Math.hypot(x - t * dx, y - t * dy);
}
// (s, c) in a thing's own axes: along its length, and across it
export function local(h, s, c, turn = h.a) {
  const x = along(s, h.s), y = c - h.c, k = Math.cos(turn), n = Math.sin(turn);
  return [x * k + y * n, -x * n + y * k];
}

// ---- what the ground is, before anything is built on it: a column at a time -----------------------

// How wooded the ground wants to be, each reach's own, over nought for a wood; and how high its hills go, m.
const WOODED = [-0.06, 0.03, -0.18, -0.04, 0.3, -0.02], HILLS = [2.5, 6, 3.6, 1.5, 8.5, 5.5];
const near = (s, at, m) => 1 - smooth(m * 0.6, m, Math.abs(along(s, at)));

// Everything about one s that a place there asks for, worked out once: a painter goes across the band a column at
// a time, and what is at one place (waterAt, placeAt) is asked through the same column, so the two cannot differ.
const GROUNDS = ['wood', 'copse', 'hill', 'knoll', 'shore', 'strand', 'park', 'tall'];   // the noises the ground asks, the water's apart
const tallAt = (layer, c) => 8 + 6 * layer.at(c), TALL = ['tall', 90, 61];
// The lakes and the islands that any place in this stretch of 64 m may be near, found once: most have none.
const stills = [];
function still(s) {
  const i = Math.floor(wrapS(s) / 64);
  return stills[i] || (stills[i] = [LAKES, ISLANDS].map((list) => list.filter((l) => reaches(l, i * 64 + 32, NEAR + 34) || reaches(l, i * 64 + 32) || Math.abs(along(i * 64 + 32, l.s)) < l.a + l.b + 90)));
}
export class Column {
  constructor() {
    const N = this.noise = {};
    for (const [k, size, seed] of [['wander', 130, 31], ['ripple', 47, 32], ['wood', 330, 11], ['copse', 118, 12], ['hill', 340, 21], ['knoll', 126, 22],
      ['shore', 60, 41], ['strand', 210, 42], ['park', 260, 51], TALL]) N[k] = new Layer(size, seed);
    this.s = NaN;
  }

  set(s) {
    if (s === this.s) return this;
    this.s = s;
    this.told = false;
    this.c = NaN;
    this.noise.wander.set(s);
    this.noise.ripple.set(s);
    this.dry = s > DECK_S0 - 15 && s < DECK_S1 + 16;   // over the flight deck, the culvert
    this.deck = s >= DECK_S0 && s <= DECK_S1;
    this.rc = tabled(river.c, s);
    this.rw = tabled(river.w, s);
    this.rk = tabled(river.k, s);
    this.wild = smooth(13.5, 17, this.rw) * 3;         // a canal's banks are straight, a river's are not
    const [lakes, islands] = still(s);
    this.lakes = lakes.length ? lakes.filter((l) => reaches(l, s)) : lakes;
    this.islands = islands.length ? islands.filter((l) => reaches(l, s)) : islands;
    this.reach = reachAt(s);
    this.theatre = THEATRE.s - s;                       // from the towns' middles, along the band
    this.round = along(s, ROUND_TOWN.s);
    return this;
  }

  // What the ground here is asked for besides, worked out when it first is: whoever wants only the water does not wait for it.
  tell() {
    if (this.told) return;
    this.told = true;
    const s = this.s, N = this.noise;
    for (const k of GROUNDS) N[k].set(s);
    this.games = GAMES.filter((g) => Math.abs(along(s, g.s)) < g.a + g.b + 8);
    const reach = this.reach, next = (reach + 1) % 6, last = (reach + 5) % 6, u = (s - reach * SPOKE_S) / SPOKE_S;
    const across = (t, m) => lerp(t[last], lerp(t[reach], t[next], smooth(1 - m, 1 + m, u)), smooth(-m, m, u));   // from one reach to the next
    this.woody = across(WOODED, 0.07);
    this.hilly = across(HILLS, 0.1) * smooth(0, 220, Math.min(Math.abs(along(s, DECK_S0)), Math.abs(along(s, DECK_S1))));
    this.level = s > DECK_S0 - 6 && s < DECK_S1 + 6;
    this.heath = near(s, 23600, 800);
    this.clear = near(s, 23600, 520);
    this.common = Math.max(near(s, 18480, 900), near(s, 19900, 760));
    this.under = along(s, DECK_S1) > 0 ? smooth(1750, 1350, along(s, DECK_S1)) : 0;   // under the approach
    this.apron = smooth(210, 50, Math.abs(along(s, DECK_S)) - DECK.arc / 2);       // at the deck's ends
    this.tilled = [1, -1].map((side) => Math.max(0, ...TILLED.filter((f) => f[2] === side).map(([a, b]) => smooth(110, 20, Math.max(along(a, s), along(s, b))))));   // on the farms, each side
    this.landing = along(s, Math.round(s / SPOKE_S) * SPOKE_S);   // from the line of the lift that comes down here
    this.lived = STREETS.filter((g) => Math.min(along(s, g.lo), along(g.hi, s)) > -70);
    this.played = GAMES.filter((g) => Math.abs(along(s, g.s)) < g.a + g.b + 70);
    this.parcels = null;
  }

  // m of water from here to its shore: positive in the water, negative on the land.
  water(c) {
    if (this.dry) return -60;
    const wander = this.noise.wander.at(c) * 1.4 + this.noise.ripple.at(c) * 0.6 - 1;
    let d = (this.rw - Math.abs(c - this.rc)) * this.rk + wander * this.wild;
    for (const l of this.lakes) d = Math.max(d, blobAt(l, this.s, c, wander));
    for (const l of this.islands) d = Math.min(d, -blobAt(l, this.s, c, -wander));
    return d;
  }

  inTheatre(c) { const x = this.theatre; return x > -110 && x <= THEATRE.s && Math.abs(c) < 412 && Math.hypot(x, c) < 1392; }
  inRound(c) { return Math.abs(this.round) < 712 && Math.abs(c) < 412 && Math.hypot(this.round, c) < 712; }

  // The ground's kind, without its paths and houses: a number of KIND. parcel and game: which it is, where it is one.
  ground(c, water = this.water(c)) {
    this.tell();
    const s = this.s, a = Math.abs(c), N = this.noise;
    this.parcel = this.game = null;
    if (this.deck) return KIND.deck;
    if (a > LAND) return KIND.terrace;
    if (water > 0) return KIND.water;
    for (const g of this.games) {
      const [x, y] = local(g, s, c, g.turn), round = g.type === 'dial' || g.type === 'maze' || g.type === 'rose' || g.type === 'bowl';
      if (round ? Math.hypot(x / g.a, y / g.b) < 1 : Math.abs(x) < g.a + 3 && Math.abs(y) < g.b + 3) { this.game = g; return KIND.sport; }
    }
    if (this.inRound(c)) {
      const d = mod((Math.atan2(c, this.round) * 180) / Math.PI, 360);
      return Math.hypot(this.round, c) > 176 && ROUND_TOWN.parks.some(([p, q]) => d > p && d < q) ? KIND.park : KIND.town;
    }
    if (this.inTheatre(c)) return KIND.town;
    if (!this.parcels) {   // the farms' parcels at this s, and the edges they lie between on their side
      const L = land();
      this.parcels = [];
      for (const p of bucketOf(L.at.parcels, s)) {
        const x = along(s, p.s0);
        if (x >= 0 && x < p.s1 - p.s0) { const lo = Math.abs(L.walkAt(s, p.side)) + 8; this.parcels.push({ p, x, lo, wide: WALL_LANE - 8 - lo }); }
      }
    }
    for (const q of this.parcels) {
      const v = (a - q.lo) / q.wide, p = q.p;
      if ((c > 0) !== (p.side > 0) || v < p.v0 || v >= p.v1) continue;
      this.parcel = p;
      this.edge = Math.min(q.x, p.s1 - p.s0 - q.x, (v - p.v0) * q.wide, (p.v1 - v) * q.wide);   // m to its hedge
      return p.crop === 'orchard' ? KIND.orchard : p.crop === 'flowers' ? KIND.garden : KIND.field;
    }
    if (water > -12 && water > -(3 + 9 * N.shore.at(c)) && N.strand.at(c) > 0.56) return KIND.beach;
    if (this.wooded(c) > 0) return KIND.wood;
    const wild = N.park.at(c);   // where one kind of open ground gives way to another, nowhere in a straight line
    if (this.heath > 0 && this.heath + 0.9 * (wild - 0.5) > 0.5) return KIND.heath;
    if ((this.common > 0 && this.common + 0.9 * (wild - 0.5) > 0.5) || (this.reach === 5 && wild > 0.42)) return KIND.park;
    return KIND.meadow;
  }

  // How wooded the ground wants to be, over nought for a wood: a wandering field, more of it by the walls' feet; none
  // under the approach, at the deck's ends, on the farms, by the games, along a village street or round a lift's foot, and the
  // heath open in the forest's middle.
  wooded(c) {
    if (c === this.c) return this.w;                    // the ground's kind asks it, and then its height
    this.tell();
    this.c = c;
    const a = Math.abs(c), N = this.noise;
    let bare = Math.max(this.under * smooth(330, 165, a), this.apron, this.tilled[c > 0 ? 0 : 1], this.clear * 0.8 * smooth(380, 250, a));
    for (const g of this.played) { const [x, y] = local(g, this.s, c, g.turn); bare = Math.max(bare, smooth(60, 8, Math.hypot(Math.max(0, Math.abs(x) - g.a), Math.max(0, Math.abs(y) - g.b)))); }
    for (const g of this.lived) bare = Math.max(bare, smooth(66, 38, toSegment(g, this.s, c)));
    if (Math.abs(this.landing) < 76) bare = Math.max(bare, smooth(76, 42, Math.hypot(this.landing, c - LIFT_C)));
    return this.w = bare > 0.95 ? -1 : N.wood.at(c) * 0.62 + N.copse.at(c) * 0.38 - 0.56 + this.woody + 0.2 * smooth(300, 400, a) - 0.62 * bare;
  }

  // How high the ground lies. The open land is flat: the core's floor is, and a craft may come down anywhere on it. The
  // hills are where the woods are, higher toward each wood's middle; and the water has its bed and its banks.
  height(c, water = this.water(c)) {
    this.tell();
    if (this.level) return 0;
    if (water > 0) return Math.max(-3.2, WATER_M - 0.25 - water * 0.12);
    const N = this.noise, bank = this.inTheatre(c) || this.inRound(c) ? 0 : 0.75 * smooth(9, 0, -water);   // a town meets its water at a wall, the country at a bank
    if (water > -6) return -bank;
    const flat = Math.min(smooth(6, 70, -water), smooth(LAND, LAND - 46, Math.abs(c)),
      Math.abs(this.theatre) < 1600 ? smooth(1392, 1560, Math.hypot(this.theatre, c)) : 1, Math.abs(this.round) < 900 ? smooth(712, 860, Math.hypot(this.round, c)) : 1);
    if (flat <= 0) return -bank;
    const wood = smooth(0, 0.17, this.wooded(c));
    return wood > 0 ? this.hilly * smooth(0.1, 0.8, N.hill.at(c) * 0.68 + N.knoll.at(c) * 0.32) * flat * wood - bank : -bank;
  }

  // How tall a wood stands: 8 to 14 m, so that on the highest ground its crowns are still under TOP_M.
  tall(c) { this.tell(); return tallAt(this.noise.tall, c); }
}

const here = new Column();   // the column asked through by one place at a time
export const waterAt = (s, c) => here.set(s).water(c);
export const heightAt = (s, c) => here.set(s).height(c);
export const groundAt = (s, c) => here.set(s).ground(c);
const tallness = new Layer(TALL[1], TALL[2]);
export const woodTall = (s, c) => { tallness.set(s); return tallAt(tallness, c); };   // asked for every tree of every wood: by itself

// ---- asked for by others ------------------------------------------------------------------------

// What is at (s, c): { kind: one of KINDS, name, reach, ground: m, top: m over the floor of what stands there,
// water: m to the shore, inside positive, and more by kind (crop, game, path, house, bridge) }.
export function placeAt(s, c) {
  s = wrapS(s);
  const L = land(), reach = reachAt(s), water = waterAt(s, c);
  const base = groundAt(s, c), { parcel, game } = here, ground = heightAt(s, c);
  const out = { kind: KINDS[base], name: REACHES[reach].name, reach, ground, top: ground, water };
  if (base === KIND.deck) { out.name = 'the flight deck'; return out; }
  if (base === KIND.terrace) { out.top = out.ground = STEP_M * Math.min(STEPS, 1 + Math.floor((Math.abs(c) - LAND) / STEP_W)); return out; }
  if (parcel) out.crop = parcel.crop;
  if (game) out.game = game.type;
  if (base === KIND.water) { const l = LAKES.find((b) => reaches(b, s, 0) && inBlob(b, s, c) > -b.wob); out.name = l ? l.name : 'the river'; out.top = WATER_M; }
  for (const h of bucketOf(L.at.houses, s)) {
    const [x, y] = local(h, s, c);
    if (Math.abs(x) <= h.l / 2 && Math.abs(y) <= h.w / 2) { const g = Math.max(0, heightAt(h.s, h.c)); return { ...out, kind: 'house', top: g + h.h + h.ridge, house: h }; }
  }
  for (const h of bucketOf(L.at.civic, s)) {
    const [x, y] = local(h, s, c), hit = h.r ? Math.hypot(x, y) <= h.r : Math.abs(x) <= (h.l || 1) / 2 && Math.abs(y) <= (h.w || 1) / 2;
    if (hit) return { ...out, kind: 'house', top: Math.max(0, heightAt(h.s, h.c)) + civicTall(h), civic: h.type };
  }
  for (const b of bucketOf(L.at.bridges, s)) if (toSegment(b, s, c) <= b.half) return { ...out, kind: 'path', path: 'bridge', bridge: b, top: Math.max(ground, bridgeRise(b)) };
  for (const b of bucketOf(L.at.piers, s)) if (toSegment(b, s, c) <= b.half) return { ...out, kind: 'path', path: 'jetty', top: Math.max(ground, 0.5) };
  if (base !== KIND.water && base !== KIND.sport) {
    for (const g of bucketOf(L.at.segs, s)) if (toSegment(g, s, c) <= g.p.half) return { ...out, kind: 'path', path: g.p.kind };
  }
  if (base === KIND.wood) out.top = ground + woodTall(s, c);
  return out;
}
export const bridgeRise = (b) => 0.5 + Math.min(2.2, b.span * 0.045);   // m: a bridge's crown over the floor, to let the boats under
export const civicTall = (h) => (h.type === 'hall' ? 0.72 * h.r : h.type === 'dome' ? 0.82 * h.r : h.h);
