// The Ring's houses, close to: built from the plan's plain boxes (ring-land.js's houses: length, depth, eaves, ridge) in
// a manner of their own. A town in a wheel has no weather to hide from but a Sun that goes over in fifty seconds, so its
// people live on their thresholds: arcades to walk under, deep windows with shutters, balconies and roofs made into
// gardens, vines up anything that will hold them. A long house is a row of fronts, each its own wash, its own door.
// Everything is laid on the bays the same house has in the land seen from the air. No three.js here. MIT.

import { Kit, MAT, archEdge, point, turned } from './ground-kit.js';
import { rng } from './paint.js';

export const BAY = 2.9, STOREY = 3.05, FOOT = 0.5;      // m: as ring-built.js's houses have them: a bay's width at least, a storey, the plinth
const DEEP = 2.5;                                        // m: how far an arcade goes in
const PILLAR = 0.52;

// The washes a front may have, by the town's tone: of lime and earth, no two neighbours alike
export const WASHES = [
  [[0.66, 0.52, 0.31], [0.69, 0.62, 0.49], [0.62, 0.42, 0.33], [0.60, 0.40, 0.25], [0.70, 0.66, 0.57], [0.57, 0.56, 0.42], [0.66, 0.55, 0.42]],
  [[0.63, 0.63, 0.60], [0.50, 0.55, 0.58], [0.66, 0.60, 0.50], [0.44, 0.50, 0.50], [0.68, 0.66, 0.62], [0.56, 0.47, 0.40]],
  [[0.58, 0.46, 0.33], [0.64, 0.58, 0.47], [0.52, 0.37, 0.26], [0.60, 0.52, 0.40], [0.55, 0.52, 0.38]],
  [[0.30, 0.21, 0.135], [0.36, 0.27, 0.18], [0.26, 0.19, 0.13], [0.40, 0.32, 0.22]],
  [[0.66, 0.63, 0.56], [0.58, 0.60, 0.56], [0.67, 0.58, 0.44], [0.54, 0.58, 0.60], [0.70, 0.67, 0.60], [0.62, 0.50, 0.42]],
];
const PAINTS = [[0.045, 0.12, 0.085], [0.06, 0.14, 0.2], [0.26, 0.05, 0.04], [0.05, 0.2, 0.2], [0.3, 0.2, 0.07], [0.19, 0.22, 0.2], [0.42, 0.4, 0.34], [0.11, 0.09, 0.14]];
const CLOTHS = [[0.62, 0.1, 0.06], [0.66, 0.46, 0.1], [0.12, 0.3, 0.32], [0.22, 0.32, 0.12], [0.6, 0.28, 0.1], [0.16, 0.2, 0.38]];
const STONE = [0.5, 0.485, 0.45];

// Which wash the front at unit u of a house has: the land from the air may ask the same
export const washOf = (h, u) => { const W = WASHES[h.tone] || WASHES[0]; return W[Math.floor((((h.seed * 97.31 + u * 0.618034) % 1) + 1) % 1 * W.length)]; };

// The fronts of a house: [{ from, n (bays), wash, ... }]
export function frontsOf(h) {
  const bays = Math.max(1, Math.floor(h.l / BAY)), out = [], r = rng(Math.floor(h.seed * 4e9) + 1);
  for (let b = 0, u = 0; b < bays; u++) {
    let n = Math.min(bays - b, 2 + Math.floor(r() * 2.6));
    if (bays - b - n === 1) n++;
    const kind = r();
    out.push({ from: b, n, u, wash: washOf(h, u), paint: PAINTS[Math.floor(r() * PAINTS.length)], cloth: CLOTHS[Math.floor(r() * CLOTHS.length)], roll: r(), kind });
    b += n;
  }
  return out;
}

const arcaded = (f, town, storeys) => town && storeys > 1 && f.kind < 0.5, shopped = (f, town, storeys) => town && f.kind < 0.78 && !arcaded(f, town, storeys);
const storeysOf = (h) => Math.max(1, Math.round((h.h - FOOT) / STOREY));

// What is put out before a house's front: tables in front of the arcades, stalls under the awnings: { kind, f (the front's
// number), x: m along the face from its left end, z: m out from it, w }. Decided here, for the drawing and for what is solid.
export function outdoors(h, town = true) {
  const r = rng(Math.floor(h.seed * 4e9) + 99), out = [], bays = Math.max(1, Math.floor(h.l / BAY)), bw = h.l / bays, storeys = storeysOf(h);
  for (const f of frontsOf(h)) {
    const xa = f.from * bw, xb = xa + f.n * bw;
    if (arcaded(f, town, storeys) && r() < 0.6) { for (let b = 0; b < f.n; b++) if (r() < 0.7) out.push({ kind: 'table', f: f.u, x: xa + (b + 0.5) * bw + (r() - 0.5) * 0.5, z: 1.5 + r() * 0.5 }); }
    else if (shopped(f, town, storeys) && r() < 0.75) out.push({ kind: 'stall', f: f.u, x: (xa + xb) / 2, z: 0.55, w: Math.min(2.6, (xb - xa) * 0.4) });
  }
  return out;
}

// What a walker meets of a house: boxes [x0, x1, y0, y1, z0, z1] in its own frame, its front toward +z
export function houseSolids(h, town = true) {
  const X = h.l / 2, Z = h.w / 2, H = h.h, bays = Math.max(1, Math.floor(h.l / BAY)), bw = h.l / bays, storeys = storeysOf(h), out = [], y1 = FOOT + STOREY;
  const run = (a, b, under) => { if (under) out.push([a, b, 0, H, -Z, Z - DEEP], [a, b, y1 - 0.4, H, Z - DEEP, Z], [a, b, 0, 0.12, Z - DEEP, Z + 0.12]); else out.push([a, b, 0, H, -Z, Z]); };
  let from = 0, under = null, at = 0;
  const fronts = frontsOf(h);
  for (const f of fronts) {
    const u = arcaded(f, town, storeys);
    if (under !== null && u !== under) { run(-X + from * bw, -X + at * bw, under); from = at; }
    under = u;
    at = f.from + f.n;
    const xa = -X + f.from * bw;
    if (u) for (let b = 0; b <= f.n; b++) { const x = xa + b * bw; out.push([Math.max(xa, x - PILLAR / 2), Math.min(xa + f.n * bw, x + PILLAR / 2), 0, y1, Z - PILLAR, Z]); } else {
      const m = xa + (Math.floor(f.roll * 0.999 * f.n) + 0.5) * bw, y = shopped(f, town, storeys) ? 0.16 : FOOT, n = Math.max(1, Math.round(y / 0.17));   // the door's steps
      for (let i = 0; i < n; i++) out.push([m - 0.64 - i * 0.06, m + 0.64 + i * 0.06, 0, y * (1 - i / n), Z + i * 0.3, Z + (i + 1) * 0.3]);
    }
  }
  run(-X + from * bw, X, under);
  for (const o of outdoors(h, town)) out.push(o.kind === 'table' ? [-X + o.x - 0.34, -X + o.x + 0.34, 0, 0.74, Z + o.z - 0.34, Z + o.z + 0.34] : [-X + o.x - o.w / 2, -X + o.x + o.w / 2, 0, 0.7, Z + o.z - 0.05, Z + o.z + 0.42]);
  return out;
}

// The house, its middle's foot at the origin, x along it, y up, its front toward +z. town: whether it stands in a street of
// a town (arcades and shops) or by itself. Returns { kit, plants: [[kind, x, y, z, turn, size, own]] }.
export function buildHouse(h, { town = true } = {}) {
  const r = rng(Math.floor(h.seed * 4e9) + 7), k = new Kit(12000), greens = [], put = outdoors(h, town);
  const plants = { push([kind, x, y, z, turn, size, own]) {   // put down in the frame in hand, kept in the house's own
    const F = k.F, p = point(F, x, y, z);
    greens.push([kind, p[0], p[1], p[2], turn + Math.atan2(F[5], F[3]), size, own]);
  } };
  const L = h.l, W = h.w, X = L / 2, Z = W / 2, storeys = storeysOf(h), H = h.h, bays = Math.max(1, Math.floor(L / BAY)), bw = L / bays;
  const fronts = frontsOf(h), timber = h.tone === 3;
  const wallMat = timber ? MAT.planks : MAT.plaster, tint = (c, m = 1) => [c[0] * 0.56 * m, c[1] * 0.56 * m, c[2] * 0.56 * m];   // render's layer is nearly white, so half its colour is the wash

  // ---- a window, in a hole of a wall whose face is z = 0 of the frame in hand: x0..x1, y0..y1
  const window_ = (x0, x1, y0, y1, o) => {
    const w = x1 - x0, t = y1 - y0, dp = 0.2;
    k.ink(MAT.plaster, ...tint(o.trim), { ao: 0.62, top: 0.8 });                  // the reveal's four faces
    k.quad(x0, y0, 0, x0, y0, -dp, x0, y1, -dp, x0, y1, 0);
    k.quad(x1, y0, -dp, x1, y0, 0, x1, y1, 0, x1, y1, -dp);
    k.quad(x0, y1, -dp, x1, y1, -dp, x1, y1, 0, x0, y1, 0);
    k.quad(x0, y0, 0, x1, y0, 0, x1, y0, -dp, x0, y0, -dp);
    const z = -dp + 0.05, fw = 0.06, two = w > 0.9;
    const pane = (a, b, c, d) => { k.ink(MAT.glass, Math.min(1, (b - a) / 4), Math.min(1, (d - c) / 4), 0, { own: r() }); k.quad(a, c, -dp + 0.02, b, c, -dp + 0.02, b, d, -dp + 0.02, a, d, -dp + 0.02, 0, 0, b - a, d - c); };
    pane(x0, x1, y0, y1);
    k.ink(MAT.metal, ...o.frame.map((v) => v * 0.55), { ao: 0.8, top: 0.9 });
    const bar = (a, b, c, d) => k.box(a, b, c, d, -dp + 0.02, z, 'fud lr');
    bar(x0, x0 + fw, y0, y1); bar(x1 - fw, x1, y0, y1); bar(x0 + fw, x1 - fw, y0, y0 + fw); bar(x0 + fw, x1 - fw, y1 - fw, y1);
    const m = (x0 + x1) / 2;
    if (two) bar(m - 0.035, m + 0.035, y0 + fw, y1 - fw);
    if (t > 1.2) bar(x0 + fw, x1 - fw, y1 - t * 0.3 - 0.025, y1 - t * 0.3 + 0.025);
    if (o.sill) {
      k.ink(MAT.ashlar, ...STONE, { ao: 0.9, top: 1 });
      k.box(x0 - 0.1, x1 + 0.1, y0 - 0.09, y0, -0.05, 0.13, 'lrudf');
      if (o.box && r() < o.box) {   // a box of flowers on it
        k.ink(MAT.planks, 0.5, 0.42, 0.36, { ao: 0.9 });
        k.box(x0 + 0.04, x1 - 0.04, y0, y0 + 0.17, -0.02, 0.17, 'lruf');
        for (let x = x0 + 0.2; x < x1 - 0.05; x += 0.3) plants.push([r() < 0.6 ? 'bloom' : 'tuft', x, y0 + 0.2, 0.09, r() * 6.3, 0.2 + 0.1 * r(), r()]);
      }
    }
    if (o.head) {   // a lintel
      k.ink(MAT.ashlar, ...STONE, { ao: 0.95, top: 1 });
      k.box(x0 - 0.08, x1 + 0.08, y1, y1 + 0.16, 0, 0.035, 'lrudf');
    }
    if (o.shutters) {   // folded back against the wall on either side
      const sw = w * 0.5, lift = 0.03 + 0.03 * r();
      k.ink(MAT.planks, ...o.paint.map((v) => Math.min(1, v * 1.9 + 0.03)), { ao: 0.85, top: 0.95 });
      for (const [a, b] of [[x0 - sw - 0.02, x0 - 0.03], [x1 + 0.03, x1 + sw + 0.02]]) {
        k.box(a, b, y0 + 0.01, y1 - 0.01, 0.012, lift + 0.035, 'lrudf');
        for (const q of [y0 + 0.18, y1 - 0.26]) k.box(a + 0.03, b - 0.03, q, q + 0.08, lift + 0.03, lift + 0.05, 'udf');
      }
    }
  };

  // a door in a hole x0..x1, up to y1, its foot at y0
  const door = (x0, x1, y0, y1, o) => {
    const dp = 0.26, w = x1 - x0;
    k.ink(MAT.ashlar, ...STONE, { ao: 0.6, top: 0.85 });
    k.quad(x0, y0, 0, x0, y0, -dp, x0, y1, -dp, x0, y1, 0);
    k.quad(x1, y0, -dp, x1, y0, 0, x1, y1, 0, x1, y1, -dp);
    k.quad(x0, y1, -dp, x1, y1, -dp, x1, y1, 0, x0, y1, 0);
    const light = Math.min(0.42, y1 - y0 - 2.05), top = light > 0.2 ? y1 - light : y1;
    k.ink(MAT.planks, ...o.paint.map((v) => Math.min(1, v * 2 + 0.02)), { ao: 0.7, top: 0.85 });
    k.quad(x0, y0, -dp, x1, y0, -dp, x1, top, -dp, x0, top, -dp);
    k.ink(MAT.metal, ...o.paint.map((v) => v * 0.8), { ao: 0.7, top: 0.85 });
    for (const [a, b] of [[0.1, 0.46], [0.54, 0.9]]) for (const [c, d] of [[0.08, 0.4], [0.47, 0.92]]) {
      const X0 = x0 + a * w, X1 = x0 + b * w, Y0 = y0 + c * (top - y0), Y1 = y0 + d * (top - y0);
      k.box(X0, X1, Y0, Y0 + 0.05, -dp, -dp + 0.035, 'fu'); k.box(X0, X1, Y1 - 0.05, Y1, -dp, -dp + 0.035, 'fd'); k.box(X0, X0 + 0.05, Y0, Y1, -dp, -dp + 0.035, 'fr'); k.box(X1 - 0.05, X1, Y0, Y1, -dp, -dp + 0.035, 'fl');
    }
    k.ink(MAT.metal, 0.3, 0.22, 0.08, { gloss: 1 });
    k.box(x1 - 0.2, x1 - 0.15, y0 + 1.0, y0 + 1.12, -dp, -dp + 0.08);
    if (light > 0.2) {
      k.ink(MAT.glass, w / 4, light / 4, 0, { own: 0.3 * r() });
      k.quad(x0, top, -dp + 0.02, x1, top, -dp + 0.02, x1, y1, -dp + 0.02, x0, y1, -dp + 0.02, 0, 0, w, light);
      k.ink(MAT.planks, ...o.paint.map((v) => v * 2), { ao: 0.8 });
      k.box(x0, x1, top - 0.03, top + 0.05, -dp, -dp + 0.07);
    }
    // its stone frame
    k.ink(MAT.ashlar, ...STONE.map((v) => v * 1.06), { ao: 0.7, top: 1 });
    k.box(x0 - 0.17, x0, y0, y1, 0, 0.05, 'lrf'); k.box(x1, x1 + 0.17, y0, y1, 0, 0.05, 'lrf'); k.box(x0 - 0.22, x1 + 0.22, y1, y1 + 0.2, 0, 0.09, 'lrudf');
  };
  const steps = (x0, x1, y, z0) => {
    const n = Math.max(1, Math.round(y / 0.17));
    k.ink(MAT.ashlar, ...STONE, { ao: 0.8, top: 0.95 });
    for (let i = 0; i < n; i++) { const t = y * (1 - i / n); k.box(x0 - i * 0.06, x1 + i * 0.06, 0, t, z0 + i * 0.3, z0 + (i + 1) * 0.3, 'lruf'); }
  };

  // A storey of wall from xa to xb, y0 to y1, with holes in it: [[x0, x1, y0, y1], ...] left to right
  const pierced = (xa, xb, y0, y1, holes, ao0, ao1) => {
    if (!holes.length) { k.quad(xa, y0, 0, xb, y0, 0, xb, y1, 0, xa, y1, 0, xa, y0, xb, y1, ao0, ao1); return; }
    let x = xa;
    for (const [hx0, hx1, hy0, hy1] of holes) {
      k.quad(x, y0, 0, hx0, y0, 0, hx0, y1, 0, x, y1, 0, x, y0, hx0, y1, ao0, ao1);
      if (hy0 > y0 + 1e-3) k.quad(hx0, y0, 0, hx1, y0, 0, hx1, hy0, 0, hx0, hy0, 0, hx0, y0, hx1, hy0, ao0, ao1);
      if (hy1 < y1 - 1e-3) k.quad(hx0, hy1, 0, hx1, hy1, 0, hx1, y1, 0, hx0, y1, 0, hx0, hy1, hx1, y1, ao0, ao1);
      x = hx1;
    }
    k.quad(x, y0, 0, xb, y0, 0, xb, y1, 0, x, y1, 0, x, y0, xb, y1, ao0, ao1);
  };

  // ---- one long face: its own frame, x from its left end, z out of it. street: the side people come to
  const face = (F0, street) => {
    for (const f of fronts) {
      const from = street ? f.from : bays - f.from - f.n, xa = from * bw, xb = (from + f.n) * bw, wash = f.wash, F = F0;
      k.F = F;
      const trim = wash.map((v) => Math.min(0.85, v * 1.12 + 0.03)), frame = f.roll < 0.35 ? [0.72, 0.7, 0.64] : f.paint.map((v) => v * 1.4 + 0.02);
      const shutters = f.roll > 0.22 && !timber, how = { trim, frame, paint: f.paint, sill: true, head: f.roll < 0.6, shutters, box: street ? 0.55 : 0.25 };
      const arcade = street && arcaded(f, town, storeys), shop = street && shopped(f, town, storeys);
      const y1 = FOOT + STOREY;
      // the ground floor
      if (arcade) {
        // pillars and arches at the face; the wall itself DEEP behind, with its shop windows and doors
        const spring = 2.15, rise = Math.min((bw - PILLAR) / 2, 1.2);
        for (let b = 0; b <= f.n; b++) {
          const x = xa + b * bw, w = b === 0 || b === f.n ? PILLAR * 0.75 : PILLAR, x0 = Math.max(xa, x - w / 2), x1 = Math.min(xb, x + w / 2);
          k.ink(MAT.ashlar, ...STONE, { ao: 0.62, top: 0.95 });
          k.box(x0, x1, 0, spring, -PILLAR, 0, 'lrfb');
          k.box(x0 - 0.05, x1 + 0.05, 0, 0.32, -PILLAR - 0.05, 0.05, 'lrufb');
          k.box(x0 - 0.05, x1 + 0.05, spring - 0.14, spring, -PILLAR - 0.05, 0.05, 'lrudfb');
        }
        for (let b = 0; b < f.n; b++) {
          const x0 = xa + b * bw + (b === 0 ? PILLAR * 0.375 : PILLAR / 2), x1 = xa + (b + 1) * bw - (b === f.n - 1 ? PILLAR * 0.375 : PILLAR / 2), pts = archEdge(x0, x1, spring, 10, rise);
          k.ink(wallMat, ...tint(wash), { ao: 0.92 });
          k.above(pts, y1, 0);
          // a ring of cut stones round it, standing proud
          k.ink(MAT.ashlar, ...STONE.map((v) => v * 1.08), { ao: 0.95 });
          const m = (x0 + x1) / 2, a = (x1 - x0) / 2;
          for (let i = 0; i < 10; i++) {
            const t0 = Math.PI * (1 - i / 10), t1 = Math.PI * (1 - (i + 1) / 10), P = (t, e) => [m + (a + e) * Math.cos(t), spring + (rise + e) * Math.sin(t)];
            const [ax, ay] = P(t0, 0), [bx, by] = P(t1, 0), [cx, cy] = P(t1, 0.24), [dx, dy] = P(t0, 0.24);
            k.quad(ax, ay, 0.045, bx, by, 0.045, cx, cy, 0.045, dx, dy, 0.045, i * 0.4, 0, i * 0.4 + 0.38, 0.24);
            k.quad(dx, dy, 0.045, cx, cy, 0.045, cx, cy, 0, dx, dy, 0);
            k.shade(0.5); k.quad(ax, ay, -PILLAR, bx, by, -PILLAR, bx, by, 0.045, ax, ay, 0.045, i * 0.4, 0, i * 0.4 + 0.38, PILLAR); k.shade(0.95);   // the arch's underside
          }
          k.ink(wallMat, ...tint(wash), { ao: 0.92 });
          // above the piers' caps between two arches
          k.quad(xa + b * bw, spring, 0, x0, spring, 0, x0, y1, 0, xa + b * bw, y1, 0, xa + b * bw, spring, x0, y1);
          k.quad(x1, spring, 0, xa + (b + 1) * bw, spring, 0, xa + (b + 1) * bw, y1, 0, x1, y1, 0, x1, spring, xa + (b + 1) * bw, y1);
          // and the same face from under the arcade
          k.shade(0.45);
          for (let i = 0; i + 1 < pts.length; i++) k.quad(pts[i + 1][0], pts[i + 1][1], -PILLAR, pts[i][0], pts[i][1], -PILLAR, pts[i][0], y1 - 0.2, -PILLAR, pts[i + 1][0], y1 - 0.2, -PILLAR);
        }
        // the ceiling, on its beams, and the floor
        k.ink(MAT.planks, 0.42, 0.34, 0.27, { ao: 0.42, top: 0.5 });
        k.quad(xa, y1 - 0.2, -DEEP, xb, y1 - 0.2, -DEEP, xb, y1 - 0.2, 0, xa, y1 - 0.2, 0);
        for (let x = xa + 0.45; x < xb - 0.2; x += 0.85) k.box(x - 0.07, x + 0.07, y1 - 0.4, y1 - 0.2, -DEEP, -PILLAR, 'lrd');
        k.ink(MAT.flags, 0.5, 0.49, 0.46, { ao: 0.6, top: 0.85 });
        k.box(xa, xb, -0.9, 0.12, -DEEP, 0.12, 'ulrf');
        // the inner wall
        const G = turned(0, 0, -DEEP, 0, F), holes = [];
        k.F = G;
        for (let b = 0; b < f.n; b++) {
          const x = xa + b * bw, isDoor = b === Math.floor(f.roll * f.n);
          holes.push(isDoor ? [x + bw / 2 - 0.55, x + bw / 2 + 0.55, 0.12, 2.75] : [x + 0.4, x + bw - 0.4, 0.62, 2.7]);
        }
        k.ink(wallMat, ...tint(wash, 0.96), { ao: 0.45, top: 0.55 });
        pierced(xa, xb, 0, y1 - 0.2, holes, 115, 140);
        for (const [i, q] of holes.entries()) { if (i === Math.floor(f.roll * f.n)) door(...q, { paint: f.paint }); else window_(...q, { trim, frame, paint: f.paint, sill: true }); }
        k.F = F;
        // a lantern hung in the middle arch, and tables out in front
        const lx = xa + (Math.floor(f.n / 2) + 0.5) * bw;
        lantern(k, lx, y1 - 0.42, -DEEP * 0.45, 0.5);
        for (const o of put) if (o.f === f.u && o.kind === 'table') table(k, plants, o.x, 0, o.z, r, f.cloth);
      } else {
        const holes = [], doorAt = Math.floor(f.roll * 0.999 * f.n);
        for (let b = 0; b < f.n; b++) {
          const x = xa + b * bw, m = x + bw / 2;
          if (b === doorAt && street) holes.push([m - 0.52, m + 0.52, shop ? 0.16 : FOOT, FOOT + 2.45]);
          else if (shop) holes.push([x + 0.3, x + bw - 0.3, 0.75, FOOT + 2.4]);
          else holes.push([x + 0.3 * bw, x + 0.7 * bw, FOOT + 0.85, FOOT + 2.45]);
        }
        k.ink(shop ? MAT.ashlar : wallMat, ...(shop ? STONE : tint(wash)), { ao: 0.7, top: 0.95 });
        pierced(xa, xb, 0, y1, holes, 165, 240);
        k.ink(MAT.ashlar, ...STONE.map((v) => v * 0.94), { ao: 0.6, top: 0.85 });   // the plinth, but for the door
        const dh = street ? holes[doorAt] : null, P = (a, b) => { if (b - a > 0.02) k.box(a, b, -0.9, FOOT, 0, 0.07, 'lruf'); };   // down into the ground, which may fall away under one end
        if (dh) { P(xa, dh[0] - 0.17); P(dh[1] + 0.17, xb); } else P(xa, xb);
        for (const [i, q] of holes.entries()) {
          if (street && i === doorAt) { door(...q, { paint: f.paint }); steps(q[0] - 0.12, q[1] + 0.12, q[2], 0); lantern(k, q[1] + 0.36, q[3] - 0.2, 0.18, 0, true); if (r() < 0.8) pot(k, plants, q[0] - 0.5, 0, 0.42, r); if (r() < 0.6) pot(k, plants, q[1] + 0.55, 0, 0.42, r); } else window_(...q, shop ? { trim, frame, paint: f.paint, sill: true } : { ...how, box: 0.3 });
        }
        if (shop) {   // an awning over the windows, striped, and a sign with no word on it
          const y = FOOT + 2.95, out = 1.55, drop = 0.75, n = Math.max(4, Math.round((xb - xa - 0.3) / 0.42)), w = (xb - xa - 0.3) / n;
          for (let i = 0; i < n; i++) {
            const a = xa + 0.15 + i * w, b = a + w, c = i % 2 ? [0.72, 0.68, 0.58] : f.cloth;
            k.ink(MAT.cloth, ...c, { ao: 0.95, sway: 0 });
            k.quad(a, y - drop, out, b, y - drop, out, b, y, 0.05, a, y, 0.05);
            k.quad(b, y - drop, out, a, y - drop, out, a, y, 0.05, b, y, 0.05);
            k.ink(MAT.cloth, ...c, { ao: 0.95, sway: 0.05 });
            k.quad(a, y - drop - 0.24, out + 0.01, b, y - drop - 0.24, out + 0.01, b, y - drop, out, a, y - drop, out);
            k.quad(b, y - drop - 0.24, out + 0.01, a, y - drop - 0.24, out + 0.01, a, y - drop, out, b, y - drop, out);
          }
          sign(k, xa + 0.35, FOOT + 3.0, 0.02, r, f);
          for (const o of put) if (o.f === f.u && o.kind === 'stall') stall(k, plants, o.x, o.z, o.w, r);
        }
      }
      // the storeys above
      for (let s = 1; s < storeys; s++) {
        const y0 = FOOT + s * STOREY, top = s === storeys - 1 ? H : y0 + STOREY, holes = [];
        const loggia = street && f.kind > 0.86 && s === storeys - 1, balcony = street && !loggia && f.roll > 0.45 && (s === 1 || f.roll > 0.8);
        for (let b = 0; b < f.n; b++) {
          const x = xa + b * bw, french = balcony && (b === Math.floor(f.n / 2) || f.n === 2);
          holes.push(french ? [x + 0.3 * bw, x + 0.7 * bw, y0 + 0.08, y0 + 2.4] : [x + 0.3 * bw, x + 0.7 * bw, y0 + 0.79, Math.min(top - 0.3, y0 + 2.44)]);
        }
        k.ink(wallMat, ...tint(wash), { ao: 0.95, top: s === storeys - 1 ? 0.7 : 0.97 });
        pierced(xa, xb, y0, top, holes, 242, s === storeys - 1 ? 170 : 246);
        for (const [b, q] of holes.entries()) window_(...q, { ...how, sill: !(balcony && (b === Math.floor(f.n / 2) || f.n === 2)) });
        if (balcony) {
          const b0 = f.n === 2 ? 0 : Math.floor(f.n / 2), b1 = f.n === 2 ? 2 : b0 + 1, x0 = xa + b0 * bw + 0.25, x1 = xa + b1 * bw - 0.25;
          balconyOut(k, plants, x0, x1, y0 + 0.05, 1.05, r, f.paint);
        }
      }
      // where one front meets the next: a downpipe
      if (f.from > 0 && street) { k.ink(MAT.metal, 0.16, 0.17, 0.165, { ao: 0.8, gloss: 0.3 }); k.tube(xa, 0.1, 0.09, xa, H - 0.15, 0.09, 0.05, 0.05, 6); }
      // courses: over the ground floor, and under the eaves
      k.ink(MAT.ashlar, ...STONE.map((v) => v * 1.05), { ao: 0.85, top: 1 });
      if (!arcade || street) k.box(xa, xb, FOOT + STOREY - 0.02, FOOT + STOREY + 0.13, 0, 0.09, 'udf');
      k.shade(0.6, 0.7);
      k.box(xa, xb, H - 0.24, H - 0.02, 0, 0.14, 'udf');
      // vines, up a front here and there
      if (r() < (street ? 0.3 : 0.4)) vine(plants, r, xa + 0.2 + r() * (xb - xa - 0.4), 0.06, H - 0.6, 1.2 + r() * 1.8, arcade ? FOOT + STOREY : 0, F);
      k.F = F;
    }
  };
  face(turned(-X, 0, Z, 0), true);
  face(turned(X, 0, -Z, Math.PI), false);
  // the ends
  for (const g of [-1, 1]) {
    const F = g > 0 ? turned(X, 0, Z, -Math.PI / 2) : turned(-X, 0, -Z, Math.PI / 2), f = fronts[g > 0 ? fronts.length - 1 : 0], wash = f.wash, arcade = arcaded(f, town, storeys);
    k.F = F;
    const nb = Math.max(1, Math.floor(W / 3.4)), w = W / nb, trim = wash.map((v) => Math.min(0.85, v * 1.12 + 0.03)), frame = [0.72, 0.7, 0.64];
    const inX = (x) => (g > 0 ? x : W - x);   // from the street's end of the gable, whichever way it faces
    // its windows one over another; a sundial where there is a wall for one, that the Sun goes round once a turn
    const dial = !timber && storeys > 1 && W > 7 && r() < 0.34, rows = Array.from({ length: nb }, (_, b) => (dial ? Math.abs(b - (nb - 1) / 2) > 0.6 : true) && r() < 0.8);
    if (!dial && !rows.some(Boolean)) rows[nb >> 1] = true;
    for (let s = 0; s < storeys; s++) {
      const y0 = s ? FOOT + s * STOREY : 0, top = s === storeys - 1 ? H : FOOT + (s + 1) * STOREY, holes = [];
      if (s) for (let b = 0; b < nb; b++) if (rows[b]) holes.push([(b + 0.5) * w - 0.5, (b + 0.5) * w + 0.5, y0 + 0.85, y0 + 2.4]);
      k.ink(wallMat, ...tint(wash), { ao: s ? 0.95 : 0.66, top: 0.95 });
      if (!s && arcade) {   // the arcade is open at its ends: a pier at the corner, an arch, and the wall from there on
        const a0 = g > 0 ? 0 : W - DEEP, a1 = g > 0 ? DEEP : W, p0 = g > 0 ? 0 : W - PILLAR, x0 = g > 0 ? PILLAR : W - DEEP, x1 = g > 0 ? DEEP : W - PILLAR, pts = archEdge(x0, x1, 2.15, 8, 1.0);
        k.above(pts, top, 0);
        k.quad(p0, 2.15, 0, p0 + PILLAR, 2.15, 0, p0 + PILLAR, top, 0, p0, top, 0, p0, 2.15, p0 + PILLAR, top);
        if (g > 0) pierced(a1, W, 0, top, [], 165, 240); else pierced(0, a0, 0, top, [], 165, 240);
      } else pierced(0, W, y0, top, holes, s ? 242 : 165, 242);
      for (const q of holes) window_(...q, { trim, frame, paint: f.paint, sill: true, head: true, shutters: f.roll > 0.4 && !timber, box: 0.3 });
    }
    // dressed stone up its corners, a plinth, a course over the ground floor and one at the eaves
    k.ink(MAT.ashlar, ...STONE.map((v) => v * 1.04), { ao: 0.75, top: 0.95 });
    const c0 = arcade && g > 0 ? FOOT + STOREY : 0, c1 = arcade && g < 0 ? FOOT + STOREY : 0;
    if (!timber) { k.box(-0.03, 0.44, c0, H, 0, 0.045, 'lrf'); k.box(W - 0.44, W + 0.03, c1, H, 0, 0.045, 'lrf'); }
    k.box(arcade && g > 0 ? DEEP : -0.03, arcade && g < 0 ? W - DEEP : W + 0.03, -0.9, FOOT, 0, 0.07, 'lruf');
    if (storeys > 1) k.box(-0.04, W + 0.04, FOOT + STOREY - 0.02, FOOT + STOREY + 0.13, 0, 0.09, 'lrudf');
    k.box(-0.04, W + 0.04, H - 0.2, H, 0, 0.1, 'lrudf');
    if (dial) sundial(k, W / 2, FOOT + (storeys - 0.5) * STOREY - 0.3, Math.min(1.35, W * 0.16), f, tint);
    if (h.roof) {   // the peak
      k.ink(wallMat, ...tint(wash), { ao: 0.9, top: 0.7 });
      k.room(3, 3);
      const n0 = k.nv;
      k.vertex(0, H, 0, 0, 0, 1, 0, H, 235); k.vertex(W, H, 0, 0, 0, 1, W, H, 235); k.vertex(W / 2, H + h.ridge, 0, 0, 0, 1, W / 2, H + h.ridge, 180);
      k.tri(n0, n0 + 1, n0 + 2);
      if (h.ridge > 2.4) {   // a round window high in it
        k.ink(MAT.ashlar, ...STONE.map((v) => v * 1.05), { ao: 0.95 });
        const R = 0.42, cy = H + h.ridge * 0.36;
        for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832, b = ((i + 1) / 12) * 6.2832, c = (t, q) => [W / 2 + q * Math.cos(t), cy + q * Math.sin(t)]; const [ax, ay] = c(a, R), [bx, by] = c(a, R + 0.16), [cx, cy2] = c(b, R + 0.16), [dx, dy] = c(b, R); k.quad(ax, ay, 0.04, bx, by, 0.04, cx, cy2, 0.04, dx, dy, 0.04); }
        k.ink(MAT.glass, 0.25, 0.25, 0, { own: r() });
        k.room(12, 30);
        const g0 = k.nv;
        for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832; k.vertex(W / 2 + R * Math.cos(a), cy + R * Math.sin(a), 0.02, 0, 0, 1, 0.5 + 0.42 * Math.cos(a), 0.5 + 0.42 * Math.sin(a), 255); }
        for (let i = 1; i < 11; i++) k.tri(g0, g0 + i, g0 + i + 1);
      }
    }
    if (r() < 0.55) vine(plants, r, inX(W * (dial ? 0.16 : 0.25 + 0.5 * r())), 0.06, H * (0.6 + 0.35 * r()), 2 + r() * 3, 0, F, k);
    k.F = F;
  }
  k.F = turned(0, 0, 0, 0);

  // ---- the roof
  if (h.roof) gable(k, plants, h, r, X, Z, H, bw, bays);
  else garden(k, plants, h, r, X, Z, H, fronts, tint);

  return { kit: k, plants: greens };
}

// The shape that throws its shadow, put down in the frame k has: walls and roof, and the arcades' depth
export function castHouse(k, h, town = true) {
  const X = h.l / 2, Z = h.w / 2, H = h.h, fronts = frontsOf(h), bays = Math.max(1, Math.floor(h.l / BAY)), bw = h.l / bays, arcades = town && Math.round((H - FOOT) / STOREY) > 1;
  k.ink(MAT.plaster);
  k.box(-X, X, -0.5, H, -Z, Z - (arcades ? DEEP : 0), 'lrubf');
  if (arcades) {
    k.box(-X, X, FOOT + STOREY - 0.2, H, Z - DEEP, Z, 'lrdubf');
    for (const f of fronts) {
      const a = -X + f.from * bw, b = a + f.n * bw;
      if (f.kind < 0.5) for (let i = 0; i <= f.n; i++) k.box(Math.max(a, a + i * bw - 0.26), Math.min(b, a + i * bw + 0.26), 0, FOOT + STOREY, Z - PILLAR, Z, 'lrfb');
      else k.box(a, b, -0.5, H, Z - DEEP, Z, 'lrf');
    }
  }
  if (h.roof) {
    const R = h.ridge, o = 0.5, d = (o * R) / Z;
    for (const g of [-1, 1]) k.quad(-X - 0.35, H - d, g * (Z + o), X + 0.35, H - d, g * (Z + o), X + 0.35, H + R, 0, -X - 0.35, H + R, 0);
    for (const g of [-1, 1]) { k.room(3, 3); const n = k.nv; k.vertex(g * X, H, -Z, g, 0, 0, 0, 0); k.vertex(g * X, H, Z, g, 0, 0, 0, 0); k.vertex(g * X, H + R, 0, g, 0, 0, 0, 0); k.tri(n, n + 1, n + 2); }
  }
}

// ---- parts --------------------------------------------------------------------------------------

function lantern(k, x, y, z, drop, bracket = false) {
  k.ink(MAT.metal, 0.05, 0.05, 0.05, { ao: 0.9, gloss: 0.4 });
  if (bracket) k.box(x - 0.015, x + 0.015, y + 0.26, y + 0.3, 0, z + 0.02);
  else k.tube(x, y - drop + 0.28, z, x, y, z, 0.012, 0.012, 4);
  const b = y - (bracket ? 0 : drop);
  k.box(x - 0.1, x + 0.1, b + 0.24, b + 0.28, z - 0.1, z + 0.1);
  k.box(x - 0.085, x + 0.085, b - 0.03, b, z - 0.085, z + 0.085);
  for (const a of [-1, 1]) for (const c of [-1, 1]) k.box(x + a * 0.085 - 0.008, x + a * 0.085 + 0.008, b, b + 0.24, z + c * 0.085 - 0.008, z + c * 0.085 + 0.008, 'lrfb');
  k.ink(MAT.lamp, 1, 0.68, 0.36);
  k.box(x - 0.055, x + 0.055, b + 0.02, b + 0.2, z - 0.055, z + 0.055);
}

// A sundial for a Sun that is round again in 142 s: a plate painted on the render, twelve strokes and a rim, and a
// blade that throws the hour. (x, y) its middle, R its rim
function sundial(k, x, y, R, f, tint) {
  const at = (a, q, z) => [x + q * Math.cos(a), y + q * Math.sin(a), z], ring = (q0, q1, z, n = 28) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.28319, b = ((i + 1) / n) * 6.28319; k.quad(...at(a, q0, z), ...at(a, q1, z), ...at(b, q1, z), ...at(b, q0, z), i * 0.2, 0, i * 0.2 + 0.2, q1 - q0); } };
  k.ink(MAT.plaster, ...tint([0.78, 0.74, 0.64]), { ao: 0.95 });
  k.room(30, 90);
  const n0 = k.nv;
  for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.28319; k.vertex(...at(a, R, 0.012), 0, 0, 1, Math.cos(a) * R + 2, Math.sin(a) * R + 2); }
  for (let i = 1; i < 27; i++) k.tri(n0, n0 + i, n0 + i + 1);
  const dark = f.paint.map((v) => v * 1.6 + 0.02), ochre = [0.5, 0.33, 0.12];
  k.ink(MAT.plaster, ...tint(dark, 1.6), { ao: 0.95 });
  ring(R * 0.93, R * 1.06, 0.018);
  ring(R * 0.62, R * 0.645, 0.018);
  for (let i = 0; i < 12; i++) {   // a long stroke at every third
    const a = (i / 12) * 6.28319 + Math.PI / 2, l = i % 3 ? 0.76 : 0.66, w = i % 3 ? 0.018 : 0.032, c = Math.cos(a), n = Math.sin(a);
    if (i % 3 === 0) k.ink(MAT.plaster, ...tint(ochre, 1.7), { ao: 0.95 }); else k.ink(MAT.plaster, ...tint(dark, 1.6), { ao: 0.95 });
    const P = (q, e) => [x + c * q * R - n * e, y + n * q * R + c * e, 0.02];
    k.quad(...P(l, -w), ...P(0.9, -w), ...P(0.9, w), ...P(l, w));
  }
  // the blade: a rod out of the middle, stayed from below
  k.ink(MAT.metal, 0.3, 0.22, 0.08, { gloss: 1 });
  k.tube(x, y, 0.01, x, y + 0.1 * R, 0.62 * R, 0.018, 0.012, 6, { cap: true });
  k.tube(x, y - 0.3 * R, 0.01, x, y + 0.05 * R, 0.36 * R, 0.01, 0.01, 5);
}

function pot(k, plants, x, y, z, r) {
  const R = 0.16 + 0.09 * r(), H = R * 1.7;
  k.ink(MAT.brick, 0.62, 0.42, 0.33, { ao: 0.7, top: 1 });
  k.sheet(10, 3, (u, v) => { const a = -u * 6.2832, q = R * (0.7 + 0.3 * v) * (v > 0.98 ? 1.12 : 1); return [x + q * Math.cos(a), y + H * v, z + q * Math.sin(a), u * 1.2, v * 0.4]; });
  plants.push([r() < 0.45 ? 'bloom' : 'bush', x, y + H + R * 0.7, z, r() * 6.3, R * (1.5 + r()), r()]);
}

function table(k, plants, x, y, z, r, cloth) {
  k.ink(MAT.cloth, ...(r() < 0.5 ? cloth : [0.74, 0.7, 0.62]), { ao: 0.95 });
  const R = 0.36, T = 0.74;
  k.room(12, 30);
  const n = k.nv;
  for (let i = 0; i < 12; i++) { const a = -(i / 12) * 6.2832; k.vertex(x + R * Math.cos(a), y + T, z + R * Math.sin(a), 0, 1, 0, Math.cos(a) * R, Math.sin(a) * R); }
  for (let i = 1; i < 11; i++) k.tri(n, n + i, n + i + 1);
  k.sheet(12, 1, (u, v) => { const a = -u * 6.2832, q = R * (1.04 - 0.04 * v); return [x + q * Math.cos(a), y + T - 0.2 * (1 - v), z + q * Math.sin(a)]; });
  k.ink(MAT.metal, 0.05, 0.06, 0.06, { ao: 0.7, gloss: 0.4 });
  k.tube(x, y, z, x, y + T - 0.02, z, 0.03, 0.025, 6);
  k.box(x - 0.2, x + 0.2, y, y + 0.03, z - 0.03, z + 0.03); k.box(x - 0.03, x + 0.03, y, y + 0.03, z - 0.2, z + 0.2);
  plants.push(['bloom', x + 0.05, y + T + 0.1, z, r() * 6, 0.09, r()]);
  for (let c = 0, m = 2 + Math.floor(r() * 2), a0 = r() * 6; c < m; c++) chair(k, x, y, z, a0 + (c * 6.2832) / m + (r() - 0.5) * 0.4, 0.68);
}
export function chair(k, x, y, z, a, d, tone = [0.36, 0.26, 0.17]) {
  const F = k.F;
  k.F = turned(x + d * Math.cos(a), y, z + d * Math.sin(a), a + Math.PI / 2 + Math.PI, F);
  k.ink(MAT.planks, ...tone, { ao: 0.8 });
  k.box(-0.2, 0.2, 0.42, 0.46, -0.2, 0.2);
  for (const i of [-1, 1]) for (const j of [-1, 1]) k.box(i * 0.18 - 0.017, i * 0.18 + 0.017, 0, j < 0 ? 0.88 : 0.42, j * 0.18 - 0.017, j * 0.18 + 0.017, 'lrfb');
  for (const q of [0.58, 0.7, 0.82]) k.box(-0.17, 0.17, q, q + 0.05, -0.19, -0.17);
  k.F = F;
}

function stall(k, plants, x, z, w, r) {   // crates of fruit and flowers under the awning
  const FRUIT = [[0.62, 0.2, 0.04], [0.55, 0.05, 0.03], [0.62, 0.45, 0.06], [0.2, 0.3, 0.05], [0.28, 0.08, 0.2]];
  for (let i = 0, n = Math.floor(w / 0.6); i < n; i++) {
    const a = x - w / 2 + i * 0.62, y = 0.55;
    k.ink(MAT.planks, 0.6, 0.5, 0.38, { ao: 0.7, top: 0.95 });
    k.box(a, a + 0.56, 0, y - 0.02, z - 0.05, z + 0.4, 'lrf');
    k.box(a, a + 0.56, y - 0.02, y + 0.12, z - 0.05, z + 0.42, 'lrfb');
    if (r() < 0.3) { plants.push(['bloom', a + 0.28, y + 0.2, z + 0.18, r() * 6, 0.3, r()]); continue; }
    const c = FRUIT[Math.floor(r() * FRUIT.length)];
    for (let u = 0; u < 5; u++) for (let v = 0; v < 4; v++) {
      k.ink(MAT.skin, c[0] * (0.7 + 0.5 * r()), c[1] * (0.7 + 0.5 * r()), c[2], { ao: 0.75, top: 1 });
      const X = a + 0.06 + u * 0.11, Z = z + 0.01 + v * 0.1, Y = y + 0.1 + 0.03 * r(), q = 0.05;
      k.sheet(5, 3, (s, t) => { const A = -s * 6.2832, e = (t - 0.35) * Math.PI * 0.77; return [X + q * Math.cos(e) * Math.cos(A), Y + q * Math.sin(e), Z + q * Math.cos(e) * Math.sin(A)]; });
    }
  }
}

function sign(k, x, y, z, r, f) {   // a board on an iron bracket, a picture on it and no word
  const F = k.F;
  k.ink(MAT.metal, 0.05, 0.05, 0.05, { gloss: 0.4 });
  k.box(x - 0.015, x + 0.015, y + 0.5, y + 0.53, z, z + 0.86);
  k.F = turned(x, y, z + 0.48, Math.PI / 2, F);
  k.ink(MAT.planks, ...f.paint.map((v) => Math.min(1, v * 2 + 0.05)), {});
  k.box(-0.32, 0.32, -0.06, 0.48, -0.02, 0.02, 'lrudfb');
  const c = f.cloth.map((v) => Math.min(1, v * 1.3 + 0.1)), kind = Math.floor(r() * 4);
  for (const g of [1, -1]) {
    k.ink(MAT.metal, ...[0.62, 0.55, 0.36], {});
    const q = (a, b, e, d) => (g > 0 ? k.quad(a, e, 0.024, b, e, 0.024, b, d, 0.024, a, d, 0.024) : k.quad(b, e, -0.024, a, e, -0.024, a, d, -0.024, b, d, -0.024));
    if (kind === 0) { q(-0.1, 0.1, 0.06, 0.3); q(-0.16, 0.16, 0.02, 0.06); q(0.1, 0.17, 0.12, 0.25); }        // a cup
    else if (kind === 1) { for (let i = 0; i < 5; i++) q(-0.2 + i * 0.08, -0.15 + i * 0.08, 0.05 + 0.03 * i, 0.12 + 0.05 * i); }   // steps of a scale
    else if (kind === 2) { q(-0.18, 0.18, 0.06, 0.12); q(-0.13, 0.13, 0.12, 0.2); q(-0.08, 0.08, 0.2, 0.3); }  // a loaf, a hat
    else { k.ink(MAT.metal, ...c, {}); q(-0.15, -0.02, 0.05, 0.33); q(0.02, 0.15, 0.05, 0.33); }               // a book
  }
  k.F = F;
}

function balconyOut(k, plants, x0, x1, y, out, r, paint) {
  k.ink(MAT.ashlar, ...STONE.map((v) => v * 1.04), { ao: 0.6, top: 1 });
  k.box(x0, x1, y - 0.16, y, 0, out, 'lrudf');
  for (const x of [x0 + 0.18, x1 - 0.3]) { k.shade(0.6); k.box(x, x + 0.13, y - 0.5, y - 0.16, 0, out * 0.42, 'lrdf'); }
  k.ink(MAT.metal, 0.045, 0.055, 0.055, { ao: 0.95, gloss: 0.35 });
  const n = Math.round((x1 - x0) / 0.115), T = 1.0;
  k.box(x0, x1, y + T - 0.04, y + T, out - 0.06, out - 0.01);
  k.box(x0, x1, y + 0.08, y + 0.1, out - 0.045, out - 0.025);
  for (const x of [x0, x1 - 0.05]) { k.box(x, x + 0.05, y + T - 0.04, y + T, 0, out - 0.01); k.box(x + 0.015, x + 0.035, y + 0.08, y + 0.1, 0, out - 0.02); for (let z = 0.12; z < out - 0.05; z += 0.12) k.box(x + 0.018, x + 0.032, y + 0.1, y + T - 0.04, z, z + 0.014, 'lrfb'); }
  for (let i = 0; i <= n; i++) { const x = x0 + (i / n) * (x1 - x0 - 0.02); k.box(x, x + 0.016, y + 0.1, y + T - 0.04, out - 0.043, out - 0.027, 'lrfb'); }
  // green along the rail, hanging over it
  if (r() < 0.8) for (let x = x0 + 0.15; x < x1 - 0.05; x += 0.26 + 0.16 * r()) { plants.push([r() < 0.5 ? 'trail' : r() < 0.6 ? 'bloom' : 'tuft', x, y + T - 0.06 - 0.2 * r(), out + 0.05, r() * 6.3, 0.24 + 0.16 * r(), r()]); }
  if (r() < 0.6) pot(k, plants, x0 + 0.3, y, 0.35, r);
  if (r() < 0.4) chair(k, x1 - 0.6, y, 0.5, r() * 6, 0.05, paint.map((v) => Math.min(1, 2 * v + 0.05)));
}

// A vine from (x, foot) to `top`, spreading `wide`, on the face z = 0 of the frame F
function vine(plants, r, x, z, top, wide, foot, F, k = null) {
  const n = Math.round((top - foot) * wide * 3.1);
  for (let i = 0; i < n; i++) {
    const t = Math.pow(r(), 0.62), y = foot + 0.2 + t * (top - foot), spread = wide * (0.16 + 0.84 * Math.pow(t, 0.8)) * 0.5, a = x + (r() + r() - 1) * spread;
    plants.push(['ivy', a, y, z, 0, 0.3 + 0.2 * r(), r(), F]);
  }
  if (!k) return;                          // and the stems it goes up by
  k.F = F;
  k.ink(MAT.bark, 0.5, 0.45, 0.4, { ao: 0.7 });
  for (let q = 0; q < 3; q++) {
    let px = x + (q - 1) * 0.12, py = foot - 0.05;
    for (let j = 0, m = Math.ceil((top - foot) * 0.75); j < m; j++) { const nx = px + (r() - 0.5) * 0.4 + (q - 1) * 0.12, ny = py + 0.8 + 0.4 * r(), w = 0.035 * (1 - j / (m + 1)); if (ny > top - 0.4) break; k.tube(px, py, 0.03, nx, ny, 0.03, w, w * 0.85, 5); px = nx; py = ny; }
  }
}

function gable(k, plants, h, r, X, Z, H, bw, bays) {
  const R = h.ridge, o = 0.5, slope = Math.hypot(Z, R), d = (o * R) / Z, mat = h.tone === 1 || h.tone === 4 ? MAT.slate : h.tone === 3 ? MAT.moss : MAT.tiles, end = 0.38;
  const tone = h.tone === 4 ? [0.42, 0.62, 0.55] : h.tone === 3 ? [0.55, 0.55, 0.5] : [0.5, 0.5, 0.5].map((v) => v * (0.9 + 0.25 * r()));
  // a sag in an old roof's ridge: a hand's breadth
  const sag = 0.04 + 0.08 * r(), ridge = (x) => H + R - sag * (1 - (x / X) ** 2);
  for (const g of [-1, 1]) {
    const nx = Math.max(2, Math.round(X / 2.2));
    for (let i = 0; i < nx; i++) {
      const a = -X - end + (i / nx) * 2 * (X + end), b = -X - end + ((i + 1) / nx) * 2 * (X + end), len = slope * (1 + o / Z);
      k.ink(mat, ...tone, { ao: 0.92, top: 1 });
      if (g > 0) k.quad(a, H - d, Z + o, b, H - d, Z + o, b, ridge(b), 0, a, ridge(a), 0, a, 0, b, len);
      else k.quad(b, H - d, -Z - o, a, H - d, -Z - o, a, ridge(a), 0, b, ridge(b), 0, -b, 0, -a, len);
    }
    // the eaves: rafters' ends under a board, a gutter
    k.ink(MAT.planks, 0.4, 0.33, 0.26, { ao: 0.5, top: 0.55 });
    const z0 = g * Z, z1 = g * (Z + o - 0.04);
    if (g > 0) k.quad(-X - end, H - 0.1, z0, X + end, H - 0.1, z0, X + end, H - d - 0.09, z1, -X - end, H - d - 0.09, z1); else k.quad(X + end, H - 0.1, z0, -X - end, H - 0.1, z0, -X - end, H - d - 0.09, z1, X + end, H - d - 0.09, z1);
    for (let x = -X + 0.3; x < X; x += 0.72) k.box(x - 0.045, x + 0.045, H - d - 0.17, H - 0.12, Math.min(z0, z1), Math.max(z0, z1), 'lrd' + (g > 0 ? 'f' : 'b'));
    k.ink(MAT.metal, 0.17, 0.18, 0.175, { ao: 0.85, gloss: 0.35 });
    k.tube(-X - end, H - d - 0.03, g * (Z + o + 0.05), X + end, H - d - 0.03, g * (Z + o + 0.05), 0.065, 0.065, 6);
    // bargeboards at the ends
    for (const e of [-1, 1]) { k.ink(MAT.planks, 0.42, 0.36, 0.29, { ao: 0.85 }); const x = e * (X + end); for (const s of [1, -1]) { const q = x + s * 0.02; const P = [[q, H - d - 0.2, g * (Z + o)], [q, H - d + 0.02, g * (Z + o)], [q, H + R + 0.02, 0], [q, H + R - 0.22, 0]]; if ((s > 0) === (g > 0)) k.quad(...P[0], ...P[3], ...P[2], ...P[1]); else k.quad(...P[0], ...P[1], ...P[2], ...P[3]); } }
  }
  k.ink(mat, ...tone.map((v) => v * 0.92), { ao: 1 });
  k.tube(-X - end, H + R - 0.01, 0, X + end, H + R - 0.01, 0, 0.12, 0.12, 8);
  // dormers on the street's side, over the bays; roof windows on the other
  for (let b = 0; b < bays; b++) {
    const x = -X + (b + 0.5) * bw;
    if (R > 2.6 && r() < 0.34 && b > 0 && b < bays - 1) { dormer(k, plants, x, Z, H, R, mat, tone, r); b++; }
    else if (r() < 0.2) {   // a pane let into the slope behind
      const t0 = 0.35, t1 = 0.62, y = (t) => H + R * t + 0.07, z = (t) => -Z * (1 - t);
      k.ink(MAT.glass, 0.22, 0.3, 0, { own: r() });
      k.quad(x + 0.45, y(t0), z(t0), x - 0.45, y(t0), z(t0), x - 0.45, y(t1), z(t1), x + 0.45, y(t1), z(t1), 0, 0, 0.9, slope * (t1 - t0));
    }
  }
  // vents and stacks: brick, with a cowl that turns; steam from a kitchen, not smoke
  for (let i = 0, n = 1 + Math.floor((X / 7) * r() * 1.6 + 0.5); i < n; i++) {
    const x = -X * 0.8 + 1.6 * X * r(), z = (r() - 0.5) * 1.2, y = H + R + 0.55 + 0.5 * r(), w = 0.36 + 0.16 * r();
    k.ink(MAT.brick, 0.5, 0.48, 0.46, { ao: 0.85 });
    k.box(x - w, x + w, H + R * 0.55, y, z - 0.28, z + 0.28);
    k.ink(MAT.ashlar, ...STONE, {});
    k.box(x - w - 0.06, x + w + 0.06, y, y + 0.1, z - 0.34, z + 0.34);
    k.ink(MAT.brick, 0.6, 0.4, 0.32, {});
    for (const q of w > 0.42 ? [-0.22, 0.22] : [0]) k.tube(x + q, y + 0.1, z, x + q, y + 0.45, z, 0.13, 0.1, 8, { cap: true });
  }
}

function dormer(k, plants, x, Z, H, R, mat, tone, r) {
  const w = 0.75, y0 = H + 0.28, y1 = y0 + 1.15, z = Z - 0.35, peak = 0.62, back = (y) => Z * (1 - (y - H) / R);
  k.ink(MAT.plaster, 0.38, 0.36, 0.32, { ao: 0.85, top: 0.8 });
  const F = k.F;
  k.F = turned(x - w, 0, z, 0, F);
  for (const [a, b, c, d] of [[0, 0.22, y0 - 0.4, y1], [1.28, 1.5, y0 - 0.4, y1], [0.22, 1.28, y0 - 0.4, y0 + 0.1], [0.22, 1.28, y1 - 0.12, y1]]) k.quad(a, c, 0, b, c, 0, b, d, 0, a, d, 0, a, c, b, d);
  k.room(3, 3);
  let n = k.nv;
  k.vertex(0, y1, 0, 0, 0, 1, 0, y1); k.vertex(2 * w, y1, 0, 0, 0, 1, 1.5, y1); k.vertex(w, y1 + peak, 0, 0, 0, 1, 0.75, y1 + peak); k.tri(n, n + 1, n + 2);
  k.ink(MAT.glass, 1.06 / 4, 0.95 / 4, 0, { own: r() });
  k.quad(0.22, y0 + 0.1, -0.08, 1.28, y0 + 0.1, -0.08, 1.28, y1 - 0.12, -0.08, 0.22, y1 - 0.12, -0.08, 0, 0, 1.06, 0.93);
  k.ink(MAT.metal, 0.38, 0.36, 0.32, {});
  k.box(0.72, 0.78, y0 + 0.1, y1 - 0.12, -0.08, -0.04); k.box(0.22, 1.28, y0 + 0.62, y0 + 0.66, -0.08, -0.04);
  k.F = F;
  k.ink(MAT.plaster, 0.38, 0.36, 0.32, { ao: 0.8, top: 0.75 });   // its cheeks, back to the slope
  for (const g of [-1, 1]) { const q = x + g * w; k.room(3, 3); n = k.nv; const zb = back(y1); k.vertex(q, y0 - 0.3, z, g, 0, 0, 0, 0); k.vertex(q, y1, z, g, 0, 0, 0, 1.4); k.vertex(q, y1, zb, g, 0, 0, z - zb, 1.4); if (g > 0) k.tri(n, n + 2, n + 1); else k.tri(n, n + 1, n + 2); }
  k.ink(mat, ...tone, { ao: 0.95 });
  const e = 0.16, zt = back(y1 + peak), zs = back(y1) - 0.1, f = z + 0.22;
  k.quad(x + w + e, y1 - e * peak / w, f, x + w + e, y1 - e * peak / w, zs, x, y1 + peak + 0.03, zt, x, y1 + peak + 0.03, f, 0, 0, f - zs, 1);
  k.quad(x - w - e, y1 - e * peak / w, zs, x - w - e, y1 - e * peak / w, f, x, y1 + peak + 0.03, f, x, y1 + peak + 0.03, zt, 0, 0, f - zs, 1);
}

// A flat roof is a garden: a parapet, beds, a pergola with a vine over it, chairs, a line of washing
function garden(k, plants, h, r, X, Z, H, fronts, tint) {
  k.ink(MAT.flags, 0.5, 0.49, 0.46, { ao: 0.85 });
  k.quad(-X, H, Z, X, H, Z, X, H, -Z, -X, H, -Z);
  const c = fronts[0].wash;
  k.ink(MAT.plaster, ...tint(c), { ao: 0.8, top: 1 });
  for (const [x0, x1, z0, z1] of [[-X, X, Z - 0.24, Z], [-X, X, -Z, -Z + 0.24], [-X, -X + 0.24, -Z + 0.24, Z - 0.24], [X - 0.24, X, -Z + 0.24, Z - 0.24]]) k.box(x0, x1, H - 0.02, H + 0.85, z0, z1, 'lrfb');
  k.ink(MAT.ashlar, ...STONE, {});
  for (const [x0, x1, z0, z1] of [[-X - 0.05, X + 0.05, Z - 0.29, Z + 0.05], [-X - 0.05, X + 0.05, -Z - 0.05, -Z + 0.29], [-X - 0.05, -X + 0.29, -Z + 0.29, Z - 0.29], [X - 0.29, X + 0.05, -Z + 0.29, Z - 0.29]]) k.box(x0, x1, H + 0.85, H + 0.95, z0, z1);
  for (let x = -X + 0.6; x < X - 1.2; x += 2.4 + r() * 1.6) {
    const z = r() < 0.5 ? Z - 0.85 : -Z + 0.85, l = 1.4 + r();
    k.ink(MAT.planks, 0.45, 0.38, 0.3, { ao: 0.75, top: 0.95 });
    k.box(x, Math.min(X - 0.4, x + l), H, H + 0.45, z - 0.35, z + 0.35, 'lrfbu');
    for (let q = x + 0.2; q < Math.min(X - 0.5, x + l); q += 0.42) plants.push([r() < 0.35 ? 'bloom' : 'bush', q, H + 0.75, z + (r() - 0.5) * 0.3, r() * 6.3, 0.4 + 0.3 * r(), r()]);
    if (r() < 0.8) for (let q = x + 0.2; q < x + l; q += 0.35) plants.push(['trail', q, H + 0.86, z > 0 ? Z + 0.06 : -Z - 0.06, r() * 6.3, 0.3 + 0.25 * r(), r()]);
  }
  const px = -X + 2 + r() * Math.max(0.5, 2 * X - 8), pw = Math.min(4.2, 2 * X - 3);
  k.ink(MAT.planks, 0.42, 0.33, 0.25, { ao: 0.85 });
  for (const x of [px, px + pw]) for (const z of [-1.7, 1.7]) k.box(x - 0.07, x + 0.07, H, H + 2.35, z - 0.07, z + 0.07, 'lrfb');
  for (const z of [-1.7, 1.7]) k.box(px - 0.3, px + pw + 0.3, H + 2.35, H + 2.52, z - 0.05, z + 0.05);
  for (let x = px - 0.1; x < px + pw + 0.2; x += 0.42) { k.box(x - 0.03, x + 0.03, H + 2.52, H + 2.66, -2.1, 2.1); if (r() < 0.75) for (let z = -1.9; z < 2; z += 0.55) if (r() < 0.72) plants.push(['ivyUp', x, H + 2.68, z + r() * 0.3, r() * 6.3, 0.34 + 0.2 * r(), r()]); }
  chair(k, px + 1.2, H, 0, 0.6, 0.7); chair(k, px + 1.2, H, 0, 3.4, 0.7);
  table(k, plants, px + 1.2, H, 0, r, fronts[0].cloth);
  if (X > 6) washing(k, r, px > 0 ? -X + 1.4 : X - 5.2, H, 0, 3.8);
}

// A line of washing: cloths pegged along it, moving
export function washing(k, r, x, y, z, long) {
  k.ink(MAT.planks, 0.4, 0.33, 0.26, {});
  for (const q of [x, x + long]) k.tube(q, y, z, q, y + 1.95, z, 0.035, 0.03, 6);
  const line = (t) => y + 1.9 - 0.16 * (1 - (2 * t - 1) ** 2);
  k.ink(MAT.cloth, 0.6, 0.58, 0.5, {});
  for (let i = 0; i < 8; i++) k.tube(x + (long * i) / 8, line(i / 8), z, x + (long * (i + 1)) / 8, line((i + 1) / 8), z, 0.006, 0.006, 3);
  const C = [[0.75, 0.73, 0.68], [0.72, 0.7, 0.66], [0.55, 0.2, 0.14], [0.2, 0.32, 0.45], [0.66, 0.5, 0.2], [0.4, 0.5, 0.36]];
  for (let q = x + 0.25; q < x + long - 0.5;) {
    const w = 0.35 + 0.5 * r(), t = 0.5 + 0.7 * r(), a = (q - x) / long, b = (q + w - x) / long, c = C[Math.floor(r() * C.length)], own = r();
    for (const g of [1, -1]) {
      const n = k.nv;
      k.ink(MAT.cloth, ...c, { own });
      k.sheet(3, 4, (u, v) => [q + w * u, (line(a) + (line(b) - line(a)) * u) - t * (1 - v), z + g * 0.004 + 0.03 * Math.sin(u * 5 + own * 9) * (1 - v)], { flip: g < 0 });
      for (let i = n; i < k.nv; i++) k.look[i * 4 + 3] = Math.round(200 * (1 - k.uv[i * 2 + 1]) ** 2);   // free at the foot
    }
    q += w + 0.08 + 0.2 * r();
  }
}
