// The open Ring's trees, every one of them, from its plan alone (ring-land.js): no map and no tier has a say in where a tree
// stands, so a walk, whose trunks are solid, is the same walk on every machine; a tier draws fewer of them, never others.
// They are planted a stretch of CELL metres at a time, when somebody first asks for it, and kept. No three.js here. MIT.

import { rng } from './paint.js';
import {
  Column, DECK_S0, DECK_S1, KIND, LAND, Layer, ROUND, STEP_M, STEP_W, TOP_M, WALL_LANE, along, land, resample, smooth, wrapS,
} from './ring-land.js';

export const SPECIES = ['oak', 'lime', 'poplar', 'pine', 'birch', 'blossom', 'willow', 'shrub'];
export const TREE = Object.fromEntries(SPECIES.map((k, i) => [k, i]));
export const STRIDE = 6;     // a tree's numbers: s, c, the ground's height, its own height, its species, a number 0..1 of its own
export const CELL = 64;      // m of floor planted together: the plan's own buckets (land().at)
export const CELLS = Math.ceil(ROUND / CELL);
const SPACING = 8.2;         // m between the trees of a wood (chosen)
const SUB = 3, ACROSS = Math.floor((2 * LAND) / SPACING);

// The trees that stand along the ways, where the ways want them: by cell, each [s, c, height wanted, species, the way]
let wayTrees = null;
function alongWays() {
  if (wayTrees) return wayTrees;
  wayTrees = Array.from({ length: CELLS }, () => []);
  land().paths.forEach((p, id) => {
    const every = p.trees || (p.bare ? 0 : p.kind === 'lane' ? 34 : p.kind === 'walk' ? 40 : 0);
    if (!every) return;
    const r = rng(5 + 7919 * id), pts = resample(p.pts, 1.5), n = Math.max(1, Math.round(every / 1.5)), kind = p.trees ? (p.kind === 'quay' ? TREE.lime : TREE.poplar) : TREE.oak;
    r(); r();
    for (let i = Math.floor(n / 2); i < pts.length; i += n) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      for (const side of [-1, 1]) {
        if (!p.trees && r() < 0.45) continue;
        const m = side * (p.half + 1.7), s = Math.fround(wrapS(pts[i][0] - ((b[1] - a[1]) / l) * m)), c = pts[i][1] + ((b[0] - a[0]) / l) * m;
        if (Math.abs(c) > LAND - 4) continue;
        wayTrees[Math.min(CELLS - 1, Math.floor(s / CELL))].push([s, c, p.trees ? (p.kind === 'quay' ? 9 : 10) + r() * 1.5 : 7 + 5 * r(), kind, p]);
      }
    }
  });
  return wayTrees;
}

const col = new Column(), slow = new Layer(240, 71), clump = new Layer(78, 81), group = new Layer(64, 91);

// What stands in the way of a tree in the 64 m from s0: the ways, bridges, jetties and houses there, each as a segment or a turned
// box in metres from s0, with the box round it, which is all that most trees need to be held against.
function inTheWay(at, i, s0) {
  const out = [];
  const segment = (g, half, own) => {
    const x = along(g.s0, s0), y = g.c0, dx = along(g.s1, g.s0), dy = g.c1 - g.c0;
    out.push({ own, x, y, dx, dy, l2: dx * dx + dy * dy || 1, half, cos: 0, sin: 0, l: 0, w: 0, x0: Math.min(x, x + dx) - half - 4, x1: Math.max(x, x + dx) + half + 4, y0: Math.min(y, y + dy) - half - 4, y1: Math.max(y, y + dy) + half + 4 });
  };
  for (const g of at.segs[i]) segment(g, g.p.half, g.p);
  for (const b of at.bridges[i]) segment(b, b.half + 0.5, null);
  for (const b of at.piers[i]) segment(b, b.half + 0.5, null);
  for (const h of [...at.houses[i], ...at.civic[i]]) {
    const x = along(h.s, s0), l = h.r || (h.l || 1) / 2, w = h.r || (h.w || 1) / 2, m = Math.hypot(l, w) + 2;
    out.push({ own: null, x, y: h.c, dx: 0, dy: 0, l2: 0, half: h.r || 0, cos: Math.cos(h.a || 0), sin: Math.sin(h.a || 0), l, w, x0: x - m, x1: x + m, y0: h.c - m, y1: h.c + m });
  }
  return out;
}

// Whether a tree may stand x metres on from s0, at c: m clear of every way but its own, a metre off the houses.
function clear(list, x, c, m, own = null) {
  for (let k = 0; k < list.length; k++) {
    const g = list[k];
    if (x < g.x0 || x > g.x1 || c < g.y0 || c > g.y1 || (own && g.own === own)) continue;
    const u = x - g.x, v = c - g.y;
    if (g.l2) {
      const t = Math.min(1, Math.max(0, (u * g.dx + v * g.dy) / g.l2)), e = u - t * g.dx, f = v - t * g.dy, r = g.half + m;
      if (e * e + f * f < r * r) return false;
    } else if (g.half ? u * u + v * v < (g.half + 1) * (g.half + 1) : Math.abs(u * g.cos + v * g.sin) < g.l + 1 && Math.abs(v * g.cos - u * g.sin) < g.w + 1) return false;
  }
  return true;
}

// Cell i's trees: { data, count, alone }. In data those of the avenues and of the open come before those of the woods, each
// lot in no order, so that the first part of a cell is a thinning of the whole. alone: 1 for each that stands by itself and so
// has a shadow of its own (in a wood the ground is dark already), -1 for a narrow one, 0 for the rest.
function grow(i) {
  const L = land(), at = L.at, r = rng(90210 + 7919 * i), s0 = i * CELL, s1 = Math.min(ROUND, s0 + CELL), lots = [[], []], stands = inTheWay(at, i, s0);
  r(); r();
  const put = (lot, s, c, g, h, kind) => lots[lot].push([s, c, g, h, kind, r()]);
  // at the column set: its ground is as high as it is, and no tree stands higher than anything may
  const add = (lot, c, water, tall, kind) => { const g = Math.max(0, col.height(c, water)); put(lot, col.s, c, g, Math.min(tall, TOP_M - 0.5 - g), kind); };
  const place = (s) => { col.set(Math.fround(wrapS(s))); return col; };

  // the woods, the parks' clumps, the meadows' groups of trees and the gardens': one place looked at to each SPACING of the ground
  const rows = Math.round((s1 - s0) / SPACING), step = (s1 - s0) / rows / SUB, jit = new Float64Array(ACROSS), sub = new Uint8Array(ACROSS);
  for (let row = 0; row < rows; row++) {
    for (let j = 0; j < ACROSS; j++) { sub[j] = Math.floor(r() * SUB); jit[j] = -LAND + (j + 0.15 + 0.7 * r()) * SPACING; }
    for (let k = 0; k < SUB; k++) {
      const s = s0 + (row * SUB + k + 0.2 + 0.6 * r()) * step;
      if (s > DECK_S0 - 40 && s < DECK_S1 + 40) continue;
      place(s);
      for (const l of [slow, clump, group]) l.set(col.s);
      const low = s > DECK_S1 && s < DECK_S1 + 1500;   // under the way in the middle is left open
      for (let j = 0; j < ACROSS; j++) {
        if (sub[j] !== k) continue;
        const c = jit[j], water = col.water(c);
        if (water > -1.5) continue;
        const kind = col.ground(c, water), u = r();
        if (kind === KIND.wood) {
          if (!clear(stands, col.s - s0, c, 2.5)) continue;
          // a wood steps down at its edge: shrubs, and small trees before great ones
          const edge = smooth(0, 0.07, col.wooded(c)), v = slow.at(c), pine = col.reach === 4 ? v < 0.47 : v < 0.28, birch = v > 0.7, h = (col.tall(c) + 1) * (0.72 + 0.36 * r());
          if (edge < 0.75 && u < 0.5 - 0.4 * edge) add(1, c, water, 2 + 2.2 * r(), u < 0.1 ? TREE.blossom : TREE.shrub);
          else add(1, c, water, h * (0.62 + 0.38 * edge), pine ? TREE.pine : birch ? TREE.birch : u < 0.62 ? TREE.oak : TREE.lime);
        } else if (kind === KIND.park) {
          const v = clump.at(c);
          if ((v > 0.66 ? u < 0.55 : u < 0.03) && clear(stands, col.s - s0, c, 3)) add(0, c, water, 8 + 6 * r(), v > 0.8 ? TREE.birch : r() < 0.5 ? TREE.lime : TREE.oak);
        } else if (kind === KIND.meadow || kind === KIND.heath) {
          if (low && Math.abs(c) < 190) continue;
          const v = smooth(0.62, 0.86, group.at(c)), heath = kind === KIND.heath;
          if (water > -16) { if (u < 0.05 + 0.4 * smooth(0.35, 0.75, group.at(c)) && clear(stands, col.s - s0, c, 2)) add(0, c, water, 6 + 4 * r(), r() < 0.75 ? TREE.willow : TREE.birch); }
          else if (u < 0.008 + 0.3 * v && clear(stands, col.s - s0, c, 3)) add(0, c, water, (6 + 6 * r()) * (0.8 + 0.3 * v), heath ? (r() < 0.6 ? TREE.pine : TREE.birch) : r() < 0.7 ? TREE.oak : TREE.birch);
        } else if (kind === KIND.town) {
          if (u < 0.17 && clear(stands, col.s - s0, c, 1.5)) add(0, c, water, 4.5 + 4.5 * r(), r() < 0.25 ? TREE.blossom : r() < 0.5 ? TREE.lime : TREE.oak);
        } else if (kind === KIND.beach && u < 0.12 && clear(stands, col.s - s0, c, 2)) add(0, c, water, 5 + 4 * r(), TREE.willow);
      }
    }
  }
  // the avenues, and the lanes' own trees
  for (const [s, c, tall, kind, p] of alongWays()[i]) {
    if (s > DECK_S0 - 20 && s < DECK_S1 + 20) continue;
    const water = place(s).water(c);
    if (water > -1 || col.ground(c, water) === KIND.sport || !clear(stands, s - s0, c, 0.4, p)) continue;
    add(0, c, water, tall, kind);
  }
  // the orchards, in rows; hedgerow trees and hedges round the parcels
  for (const p of at.parcels[i]) {
    if (p.crop === 'flowers') continue;
    const mid = (p.s0 + p.s1) / 2, lo = Math.abs(L.walkAt(mid, p.side)) + 8, wide = WALL_LANE - 8 - lo;
    const here = (s) => { const t = wrapS(s); return t >= s0 && t < s1; };
    const plant_ = (s, c, m, tall, kind) => { const w = place(s).water(c); if (w < -1.5 && here(col.s) && clear(stands, col.s - s0, c, m)) add(1, c, w, tall, kind); };
    if (p.crop === 'orchard') {
      for (let s = p.s0 + 6; s < p.s1 - 4; s += 7.6) {
        if (!here(s)) continue;
        const a = Math.abs(L.walkAt(s, p.side)) + 8, d = WALL_LANE - 8 - a;
        for (let c = a + p.v0 * d + 6; c < a + p.v1 * d - 4; c += 7) if (r() < 0.95) plant_(s, p.side * (c + (r() - 0.5) * 0.7), 1.5, 3.8 + r() * 0.9, p.seed < 0.55 ? TREE.blossom : TREE.shrub);
      }
    }
    const hedge = (s, c) => { const u = r(); plant_(s, c, 0.8, u < 0.1 ? 7 + 4 * r() : 1.9 + r() * 1.1, u < 0.1 ? TREE.oak : TREE.shrub); };
    if (here(p.s0 + 1)) for (let v = p.v0; v < p.v1; v += 3.4 / wide) hedge(p.s0 + 1, p.side * (lo + v * wide));
    for (let s = p.s0; s < p.s1; s += 3.4) if (here(s)) hedge(s, p.side * (Math.abs(L.walkAt(s, p.side)) + 8 + p.v1 * (WALL_LANE - 16 - Math.abs(L.walkAt(s, p.side))) - 1));
  }
  // the terraces along the walls' feet: small trees on the first two, shrubs and hanging green on the last
  for (const side of [-1, 1]) for (let t = 0; t < 3; t++) {
    const every = t === 2 ? 5.5 : 9.5, h = STEP_M * (t + 1);
    for (let at_ = s0 + r() * every; at_ < s1; at_ += every * (0.75 + 0.5 * r())) {
      const s = Math.fround(at_);
      if (s > DECK_S0 - 8 && s < DECK_S1 + 8) continue;
      if (L.falls.some((f) => f.side === side && Math.abs(along(s, f.s)) < f.w)) continue;
      put(1, s, side * (LAND + t * STEP_W + 3.2 + r() * 4), h, t === 2 ? 0.9 : t === 1 ? 4 + 3 * r() : 5 + 5 * r(), t === 2 ? TREE.shrub : r() < 0.4 ? TREE.poplar : r() < 0.5 ? TREE.blossom : TREE.lime);
    }
  }
  const count = lots[0].length + lots[1].length, data = new Float32Array(count * STRIDE), alone = new Int8Array(count);
  let n = 0;
  for (const [k, lot] of lots.entries()) {
    for (let j = lot.length - 1; j > 0; j--) { const q = Math.floor(r() * (j + 1)); [lot[j], lot[q]] = [lot[q], lot[j]]; }
    for (const t of lot) { data.set(t, n * STRIDE); if (k === 0 && t[3] > 3.2) alone[n] = t[4] === TREE.poplar ? -1 : 1; n++; }
  }
  return { data, count, alone };
}

const grown = new Array(CELLS);
export const planted = (i) => grown[i] !== undefined;
export const treesIn = (i) => grown[i] || (grown[i] = grow(i));

// The whole Ring's at once, for who wants them so: data as treesIn has it, cell after cell, and from, where each begins.
let all = null;
export function plant() {
  if (all) return all;
  const from = new Uint32Array(CELLS + 1);
  for (let i = 0; i < CELLS; i++) from[i + 1] = from[i] + treesIn(i).count;
  const data = new Float32Array(from[CELLS] * STRIDE);
  for (let i = 0; i < CELLS; i++) data.set(treesIn(i).data, from[i] * STRIDE);
  all = { data, from, count: from[CELLS] };
  return all;
}
