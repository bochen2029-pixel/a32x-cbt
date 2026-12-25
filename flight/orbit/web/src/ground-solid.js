// What a walker meets on the open Ring's floor, for the walk's own core (walk-land.js tells it, tile by tile): how the
// ground lies, how deep the water is, and everything with an edge: houses with their arcades to walk under, bridges to
// walk over, lamps, benches, tables, posts. All of it is worked out from the place alone, by the same functions the
// meshes are built from, so what stops a walker is what they see, near or far, at any graphics tier. No three.js here. MIT.

import { houseSolids } from './ground-house.js';
import { EDGE, LAND, OpenPlace, along, bridgeRise, wrapS } from './ground-plan.js';
import { furniture } from './ground-street.js';
import { stationSolids, stationsNear } from './ground-station.js';

// How big each thing that stands by the ways is to walk into: r a post's radius, or l by w; and its height, m
const STANDS = { lamp: { r: 0.2, h: 5 }, lampLow: { r: 0.14, h: 3.7 }, bench: { l: 1.96, w: 0.48, h: 0.45 }, trough: { l: 1.68, w: 0.68, h: 0.9 } };

export class OpenSolids {
  constructor(place = new OpenPlace()) { this.place = place; }
  groundAt(s, c) { return this.place.groundAt(s, c); }
  wetAt(s, c) { return this.place.wetAt(s, c); }
  placeAt(s, c) { return this.place.placeAt(s, c); }

  // Everything whose footprint comes between s0 and s1: boxes { s, c, turn, l, w, h0, h1, kind }, posts { s, c, r, h0, h1,
  // kind }, and bridges { kind: 'bridge', ... } with h0 at their ends and h1 at their crowns; turn from spinward toward +c
  solids(s0, s1) {
    const { place } = this, mid = (s0 + s1) / 2, m = (s1 - s0) / 2, out = [], here = (s, r) => Math.abs(along(s, mid)) < m + r;
    const add = (q) => { const r = q.r || (Math.abs(q.l * Math.cos(q.turn)) + Math.abs(q.w * Math.sin(q.turn))) / 2; if (here(q.s, r)) out.push(q); };
    // a box [x0, x1, y0, y1, z0, z1] in a frame at (s, c), turned, its floor at g
    const boxAt = (s, c, turn, g, [x0, x1, y0, y1, z0, z1], kind) => {
      const x = (x0 + x1) / 2, z = (z0 + z1) / 2, a = Math.cos(turn), b = Math.sin(turn);
      add({ s: wrapS(s + x * a - z * b), c: c + x * b + z * a, turn, l: x1 - x0, w: z1 - z0, h0: g + y0, h1: g + y1, kind });
    };
    for (const h of place.housesNear(mid, 0, m + 30, EDGE)) {
      const w = place.standing(h);
      for (const b of houseSolids(w.house, w.town)) boxAt(h.s, h.c, w.turn, w.ground, b, 'house');
    }
    for (const h of place.civicNear(mid, 0, m + 60, EDGE)) {
      const g = Math.max(0, place.groundAt(h.s, h.c));
      if (h.r) add({ s: h.s, c: h.c, r: h.r, h0: g, h1: g + 6, kind: h.type }); else if (h.l) boxAt(h.s, h.c, h.a, g, [-h.l / 2, h.l / 2, 0, h.h, -h.w / 2, h.w / 2], h.type); else add({ s: h.s, c: h.c, r: 1.2, h0: g, h1: g + h.h, kind: h.type });
    }
    for (const b of place.bridgesNear(mid, 0, m + 20, EDGE)) {
      const ds = along(b.s1, b.s0), dc = b.c1 - b.c0, l = Math.hypot(ds, dc), turn = Math.atan2(dc, ds), s = wrapS(b.s0 + ds / 2), c = (b.c0 + b.c1) / 2, up = bridgeRise(b);
      add({ kind: 'bridge', s, c, turn, l, w: 2 * b.half, h0: 0, h1: up });
      // its parapets, in pieces that follow its back
      const n = Math.max(2, Math.round(l / 5)), top = (x) => up * (1 - (2 * x / l) ** 2), t = b.stone ? 0.36 : 0.12;
      for (let i = 0; i < n; i++) { const x0 = -l / 2 + (l * i) / n, x1 = x0 + l / n; for (const g of [-1, 1]) boxAt(s, c, turn, 0, [x0, x1, Math.min(top(x0), top(x1)) - 0.3, Math.max(top(x0), top(x1), top((x0 + x1) / 2)) + 1.0, g > 0 ? b.half - t : -b.half, g > 0 ? b.half : -b.half + t], 'parapet'); }
    }
    for (const b of place.piersNear(mid, 0, m + 20, EDGE)) {
      const ds = along(b.s1, b.s0), dc = b.c1 - b.c0, l = Math.hypot(ds, dc);
      boxAt(wrapS(b.s0 + ds / 2), (b.c0 + b.c1) / 2, Math.atan2(dc, ds), 0, [-l / 2, l / 2, 0.3, 0.42, -b.half, b.half], 'jetty');
    }
    for (const l of place.lampsNear(mid, 0, m + 1, EDGE)) {
      const k = STANDS[l.kind === 'quay' || l.kind === 'street' ? 'lamp' : 'lampLow'], g = l.kind === 'bridge' ? l.h - 3.4 : Math.max(0, place.groundAt(l.s, l.c));
      add({ s: l.s, c: l.c, r: k.r, h0: g, h1: g + k.h, kind: 'lamp' });
    }
    for (const { k } of stationsNear(mid, 48, m)) for (const q of stationSolids(k)) add({ ...q, s: wrapS(q.s) });
    for (const f of furniture(place, mid, 0, m + 2, EDGE)) {
      const k = STANDS[f.kind], g = place.groundAt(f.s, f.c);
      add({ s: f.s, c: f.c, turn: f.turn, l: k.l, w: k.w, h0: g, h1: g + k.h, kind: f.kind });
    }
    return out;
  }
}
export { EDGE, LAND };
