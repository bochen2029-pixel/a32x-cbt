// What is near a place on the Ring's floor, asked by everything the walk draws and by the walker's own core
// (ground-solid.js): the lie of the land, the water, the ways, the houses, the trees, the lamps. The open world's is
// ring-land.js's plan, the same the land seen from the air is painted from. No three.js here. MIT.
//
// A place is (s, c) as everywhere: s metres round the floor from spoke 0, spinward; c metres along the axis.

import { CELL, STRIDE, lamps } from './ring-land-paint.js';
import { Column, DECK_S0, DECK_S1, EDGE, KIND, LAKES, LAND, RF, ROUND, WATER_M, along, bridgeRise, land, local, placeAt, riverAt, toSegment, wrapS } from './ring-land.js';

export { DECK_S0, DECK_S1, EDGE, LAND, RF, ROUND, WATER_M, along, bridgeRise, local, toSegment, wrapS };

// Ways laid over one another where they meet: the higher wins
export const WAYS = ['trail', 'walk', 'lane', 'street', 'quay'];
export const WAY = Object.fromEntries(WAYS.map((k, i) => [k, i + 1]));   // 0: no way there

// How long what grows on each kind of ground is, m: a lawn is mown, a meadow is not
const TURF_M = [];
for (const [k, m] of Object.entries({ meadow: 0.3, water: 0, wood: 0.16, town: 0.075, path: 0, deck: 0, field: 0.3, orchard: 0.2, garden: 0.4, park: 0.1, heath: 0.34, sport: 0.035, terrace: 0.1, house: 0, beach: 0.12 })) TURF_M[KIND[k]] = m;
const CROP_M = { wheat: 0.72, barley: 0.66, green: 0.34, ploughed: 0, rape: 0.85, lavender: 0.46, pasture: 0.14, vines: 0.12, orchard: 0.2, flowers: 0.42 };

const inSpan = (s, at, m) => Math.abs(along(s, at)) < m;
// The waters with a wall round them, and not a bank, that are not a town's: the pools under the falls
const BASINS = LAKES.filter((l) => l.quay), atBasin = (list, s, c) => list.some((l) => Math.abs(along(s, l.s)) < l.a + 3 && Math.abs(c - l.c) < l.b + 3);

export class OpenPlace {
  // planted: ring-land-paint.js's plant(): the trees, as the land from the air has them
  constructor(planted = null) {
    this.open = true;
    this.land = land();
    this.planted = planted;
    this.lampsByCell = null;
    this.trunks = [];
    this.col = new Column();
  }

  // The land at s, a column of it: [ground, water, quay, turf] at each c asked, into out from k on. turf: how long what grows is, m; ground carries on
  // level over the water as if there were none, and what the water meets there is said by quay: 1 a wall, 0.9 a basin's rim, 0 a bank.
  column(s, c0, dc, n, out, k = 0) {
    const col = this.col.set(wrapS(s)), basins = BASINS.filter((l) => inSpan(s, l.s, l.a + 3));
    for (let i = 0; i < n; i++, k += 4) {
      const c = c0 + i * dc, water = col.water(c), basin = atBasin(basins, s, c) && !col.inTheatre(c) && !col.inRound(c);
      out[k] = col.height(c, basin ? -9 : Math.min(water, 0));   // level up to a basin's rim: it has no bank
      out[k + 1] = water;
      out[k + 2] = col.deck ? 2 : basin ? 0.9 : col.inTheatre(c) || col.inRound(c) ? 1 : 0;   // 2: the flight deck, whose plates are not this land's
      const kind = water > -0.3 ? KIND.water : col.ground(c, water);
      out[k + 3] = kind === KIND.field && col.parcel ? CROP_M[col.parcel.crop] ?? 0.2 : TURF_M[kind];
    }
  }
  groundAt(s, c) { const col = this.col.set(wrapS(s)); return col.height(c, atBasin(BASINS, s, c) && !col.inTheatre(c) && !col.inRound(c) ? -9 : Math.min(col.water(c), 0)); }
  wetAt(s, c) { return this.col.set(wrapS(s)).water(c); }
  quayAt(s, c) { const col = this.col.set(wrapS(s)); return col.inTheatre(c) || col.inRound(c) || atBasin(BASINS, s, c); }

  // The ways any part of which is within m of (s, c) along the band: { kind, half, pts } as ring-land.js has them
  waysNear(s, m) { return this.land.paths.filter((p) => spanOf(p).some(([a, b]) => along(a, s) < m && along(b, s) > -m)); }
  housesNear(s, c, m, mc = m) { return this.land.houses.filter((h) => inSpan(h.s, s, m + h.l / 2) && Math.abs(h.c - c) < mc + h.l / 2); }
  // How a house stands: turned so that its front, +z of its own frame, is to the way it is on; whether in a town's street;
  // the ground at its middle; { house, turn, town, ground }
  standing(h) {
    if (h.stands) return h.stands;
    const segs = this.land.at.segs, n = segs.length, i = Math.floor(wrapS(h.s) / 64), side = [0, 0], nx = -Math.sin(h.a), ny = Math.cos(h.a);
    for (const [k, g] of [[0, 1], [1, -1]]) {
      const s = h.s + g * nx * (h.w / 2 + 3), c = h.c + g * ny * (h.w / 2 + 3);
      let best = Infinity;
      for (let j = -1; j <= 1; j++) for (const q of segs[(i + j + n) % n]) { const d = toSegment(q, s, c) - q.p.half - (q.p.kind === 'street' || q.p.kind === 'quay' ? 0 : -6); if (d < best) best = d; }
      side[k] = best;
    }
    h.stands = { house: h, turn: side[0] <= side[1] ? h.a : h.a + Math.PI, town: h.tone === 0 && this.quayAt(h.s, h.c) || h.tone === 4 && !h.big && this.quayAt(h.s, h.c), ground: Math.max(0, this.groundAt(h.s, h.c)) - 0.03 };
    return h.stands;
  }
  riverAt(s) { return riverAt(s); }
  placeAt(s, c) { return placeAt(s, c); }

  // m outside a way's edge, inside negative
  offWay(p, s, c) {
    let best = Infinity;
    for (let i = 0; i + 1 < p.pts.length; i++) {
      const [a, e] = p.pts[i], [b, g] = p.pts[i + 1];
      if (Math.max(along(a, s), along(b, s)) < -20 || Math.min(along(a, s), along(b, s)) > 20) continue;
      best = Math.min(best, toSegment({ s0: a, c0: e, s1: b, c1: g }, s, c));
    }
    return best - p.half;
  }

  // Which way the nearest way runs at (s, c), rad from along the band
  wayTurn(s, c) {
    const segs = this.land.at.segs, n = segs.length, i = Math.floor(wrapS(s) / 64);
    let best = Infinity, turn = 0;
    for (let j = -1; j <= 1; j++) for (const q of segs[(i + j + n) % n]) { const d = toSegment(q, s, c) - q.p.half; if (d < best) { best = d; turn = Math.atan2(q.c1 - q.c0, along(q.s1, q.s0)); } }
    return turn;
  }
  bridgesNear(s, c, m, mc = m) { return this.land.bridges.filter((b) => inSpan(b.s0, s, m + 40) && Math.abs((b.c0 + b.c1) / 2 - c) < mc + 40); }
  piersNear(s, c, m, mc = m) { return this.land.piers.filter((b) => inSpan(b.s0, s, m + 20) && Math.abs((b.c0 + b.c1) / 2 - c) < mc + 20); }
  civicNear(s, c, m, mc = m) { return this.land.civic.filter((h) => inSpan(h.s, s, m + 60) && Math.abs(h.c - c) < mc + 60); }
  fallsNear(s, m) { return this.land.falls.filter((f) => inSpan(f.s, s, m)); }

  // Whether a thing `r` m about itself at (s, c) stands clear of every way, and `wall` m clear of every house: asked once for
  // each, and kept
  clear(thing, s, c, r, wall = 0) {
    if (thing.clear === undefined) thing.clear = !this.waysNear(s, 6).some((p) => this.offWay(p, s, c) < r) && !(wall && this.atHouse(s, c, wall));
    return thing.clear;
  }
  // Whether (s, c) is in a house, or within m of its walls
  atHouse(s, c, m) {
    return this.housesNear(s, c, m).some((h) => { const x = along(s, h.s), y = c - h.c, a = Math.cos(h.a), b = Math.sin(h.a); return Math.abs(x * a + y * b) < h.l / 2 + m && Math.abs(y * a - x * b) < h.w / 2 + m; });
  }

  // The trees within m of (s, c): [{ s, c, g, h, kind, own }], g the ground's height there, h its own
  treesNear(s, c, m) {
    const P = this.planted, out = [];
    if (!P) return out;
    const cells = P.from.length - 1, i0 = Math.floor((wrapS(s) - m) / CELL), n = Math.ceil((2 * m) / CELL) + 1;
    for (let k = 0; k <= n; k++) {
      const i = ((i0 + k) % cells + cells) % cells;
      for (let t = P.from[i]; t < P.from[i + 1]; t++) {
        const o = t * STRIDE, D = P.data;
        if (Math.abs(D[o + 1] - c) > m || Math.abs(along(D[o], s)) > m) continue;
        if (!this.clear(this.trunks[t] || (this.trunks[t] = {}), D[o], D[o + 1], 0.35, 1.1)) continue;
        out.push({ s: D[o], c: D[o + 1], g: D[o + 2], h: D[o + 3], kind: D[o + 4], own: D[o + 5], id: t });
      }
    }
    return out;
  }

  lampsNear(s, c, m, mc = m) {
    if (!this.lampsByCell) {
      const cells = Math.ceil(ROUND / CELL);
      this.lampsByCell = Array.from({ length: cells }, () => []);
      for (const l of lamps()) this.lampsByCell[Math.min(cells - 1, Math.floor(wrapS(l.s) / CELL))].push(l);
    }
    const cells = this.lampsByCell.length, i0 = Math.floor((wrapS(s) - m) / CELL), out = [];
    for (let k = 0, n = Math.ceil((2 * m) / CELL) + 1; k <= n; k++) for (const l of this.lampsByCell[((i0 + k) % cells + cells) % cells]) if (Math.abs(l.c - c) < mc && Math.abs(along(l.s, s)) < m && (l.kind === 'bridge' || this.clear(l, l.s, l.c, 0.1))) out.push(l);
    return out;
  }
}

// The stretch of the band a way runs over, as one or two spans of s (two where it crosses spoke 0's line)
const spans = new WeakMap();
function spanOf(p) {
  let r = spans.get(p);
  if (!r) {
    let lo = Infinity, hi = -Infinity;
    for (const [s] of p.pts) { lo = Math.min(lo, s); hi = Math.max(hi, s); }
    r = [];
    if (hi - lo > ROUND * 0.5) for (let a = lo; a < hi; a += 2000) r.push([a, Math.min(hi, a + 2000)]);   // the walks go all the way round: in pieces, or a span would be longer than half the wheel
    else r.push([lo, hi]);
    spans.set(p, r);
  }
  return r;
}

// A way's points within m of s, as runs [[x, c, u], ...]: x its s from `s` (so that near numbers are small), u the metres
// along the way from a whole dozen of them, chosen to be small near s: the paving's patterns repeat within a dozen.
export function runsNear(p, s, m) {
  const out = [], pts = p.pts;
  let run = null, u = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, c] = pts[i], [b, e] = pts[i + 1], l = Math.hypot(b - a, e - c), x = along(a, s), y = x + (b - a);
    if (Math.max(x, y) < -m || Math.min(x, y) > m) { run = null; u += l; continue; }   // a stretch is near if any of it is, not only its ends
    const n = Math.max(1, Math.ceil(l / 16));
    if (!run) out.push(run = [[x, c, u]]);
    for (let k = 1; k <= n; k++) { const t = k / n; run.push([x + (b - a) * t, c + (e - c) * t, u + l * t]); }
    u += l;
  }
  for (const r of out) {   // and u from the multiple of twelve nearest the middle of what is near
    let best = r[0];
    for (const q of r) if (Math.abs(q[0]) < Math.abs(best[0])) best = q;
    const from = Math.round(best[2] / 12) * 12;
    for (const q of r) q[2] -= from;
  }
  return out;
}
