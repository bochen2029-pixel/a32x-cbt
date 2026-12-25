// The feet of the rim walls, close to: three terraces on arcades, each eight metres up from the last, and over them the
// great arcade of gardens that goes on up to the top of the air. The land seen from the air has them as a pattern on
// a few flat faces (ring-walls.js); these are the same bays, arch for arch, with depth: doors and lit rooms at the backs of
// the arches, fountains, vines on trellises, pierced parapets with green falling over them, paths and beds and pergolas
// on the levels, galleries in the great arches; and here and there, at the end of a short round passage or filling an
// arch's back, a window on the stars, which go by it once in 142 seconds. What stands in which bay follows from the bay's
// number alone. No three.js here; ground-walls.js draws it. MIT.

import { Kit, MAT, archEdge, turned } from './ground-kit.js';
import { rng } from './paint.js';
import { SHAPES, chance } from './ground-street.js';
import { DECK_S0, DECK_S1, EDGE, LAND, ROUND, along, wrapS } from './ground-plan.js';

export const STEPS = 3, STEP_M = 8, STEP_W = 12;          // as ring-land.js has them
export const BAY = ROUND / 1440, SMALL = BAY / 3;         // m along the wall: a great arch's bay, and a terrace arch's
const HX = SMALL / 2, ARCH = 2.35, SPRING = 3.2;          // a terrace arch: half its opening, and where its curve starts
const GX = BAY / 2, GREAT = 7.4, GREAT_Y = 12.5, TALL = 26;   // a great arch, from the third terrace up to the cornice
const TAU = 2 * Math.PI;
const STONE = [0.52, 0.485, 0.42], PALE = [0.58, 0.545, 0.475], IRON = [0.05, 0.062, 0.06], OAK = [0.42, 0.35, 0.27];
const WASH = [[0.62, 0.5, 0.33], [0.6, 0.42, 0.32], [0.66, 0.6, 0.48], [0.5, 0.53, 0.42], [0.46, 0.52, 0.55]];
const PAINT = [[0.05, 0.13, 0.09], [0.07, 0.15, 0.21], [0.27, 0.06, 0.045], [0.05, 0.2, 0.2], [0.32, 0.22, 0.08]];
const plaster = (c, m = 1) => c.map((v) => v * 0.56 * m);   // render's layer is nearly white: half its colour is the wash

// What may stand in a terrace's arch, on a level, and in a great arch: the shapes drawn, each once, many times over
export const RISERS = ['door', 'glazed', 'fountain', 'trellis', 'potter', 'stars', 'wet'];
export const LEVELS = ['flowers', 'hedge', 'lawn', 'pergola', 'kitchen'];
export const GREATS = ['galleries', 'garden', 'stars'];

// ---- the shapes. Each: { kit, greens: [[kind, x, y, z, turn, size, own], ...] }: x along it, y up from its foot, its front to +z

function shape(room, seed, make) {
  const k = new Kit(room), greens = [], r = rng(seed);
  make(k, (kind, x, y, z, turn, size, own = r()) => greens.push([kind, x, y, z, turn, size, own]), r);
  return { kit: k, greens };
}

// A wall's face with an arch in it, from -hx to hx and 0 to top: the arch half as wide as a, springing at y0; its ring of
// cut stones, standing proud by `out`, `wide` across
function archedFace(k, hx, top, a, y0, n, wide, out, tone, ao = 0.72) {
  k.ink(MAT.ashlar, ...tone, { ao, top: 0.95 });
  const mid = 255 * (ao + (0.95 - ao) * Math.min(1, y0 / top));
  for (const [p, q] of [[-hx, -a], [a, hx]]) { k.quad(p, 0, 0, q, 0, 0, q, y0, 0, p, y0, 0, p, 0, q, y0, 255 * ao, mid); k.quad(p, y0, 0, q, y0, 0, q, top, 0, p, top, 0, p, y0, q, top, mid, 242); }
  const pts = archEdge(-a, a, y0, n);
  k.shade(0.86, 0.95);
  k.above(pts, top, 0);
  k.ink(MAT.ashlar, ...tone.map((v) => v * 1.1), { ao: 0.95 });
  for (let i = 0; i < n; i++) {
    const t0 = Math.PI * (1 - i / n), t1 = Math.PI * (1 - (i + 1) / n), P = (t, e) => [(a + e) * Math.cos(t), y0 + (a + e) * Math.sin(t)];
    const [ax, ay] = P(t0, 0), [bx, by] = P(t1, 0), [cx, cy] = P(t1, wide), [dx, dy] = P(t0, wide), u = i * 0.45;
    k.quad(ax, ay, out, bx, by, out, cx, cy, out, dx, dy, out, u, 0, u + 0.42, wide);
    k.quad(dx, dy, out, cx, cy, out, cx, cy, 0, dx, dy, 0, u, 0, u + 0.42, out);
  }
  k.box(-0.17 * wide / 0.34, 0.17 * wide / 0.34, y0 + a - 0.05, y0 + a + wide * 1.5, 0, out + 0.07 * wide / 0.34, 'lrudf');   // its key
}

// The arch's own depth: its floor, two sides and its barrel, from the face back to z = -d
function vault(k, a, y0, n, d, side, floor = MAT.flags) {
  k.ink(side.mat, ...side.tone, { ao: 0.62, top: 0.55 });
  k.quad(-a, 0, 0, -a, 0, -d, -a, y0, -d, -a, y0, 0, 0, 0, d, y0);
  k.quad(a, 0, -d, a, 0, 0, a, y0, 0, a, y0, -d, 0, 0, d, y0);
  for (let i = 0; i < n; i++) {
    const t0 = Math.PI * (1 - i / n), t1 = Math.PI * (1 - (i + 1) / n), [ax, ay, bx, by] = [a * Math.cos(t0), y0 + a * Math.sin(t0), a * Math.cos(t1), y0 + a * Math.sin(t1)];
    k.quad(ax, ay, -d, bx, by, -d, bx, by, 0, ax, ay, 0, i * 0.6, 0, i * 0.6 + 0.6, d, 92, 150);
  }
  k.ink(floor, 0.5, 0.49, 0.45, { ao: 0.45, top: 0.8 });
  k.quad(-a, 0.02, 0, a, 0.02, 0, a, 0.02, -d, -a, 0.02, -d, -a, 0, a, d, 200, 100);
}
// The arch's back, whole: from the floor to the curve, at z
function back(k, a, y0, n, z, mat, tone, ao0 = 0.42, ao1 = 0.38) {
  k.ink(mat, ...tone, { ao: ao0, top: ao1 });
  k.quad(-a, 0, z, a, 0, z, a, y0, z, -a, y0, z, -a, 0, a, y0);
  k.room(n + 1, 3 * n);
  const at = k.nv;
  for (let i = 0; i <= n; i++) { const t = Math.PI * (1 - i / n), x = a * Math.cos(t), y = y0 + a * Math.sin(t); k.vertex(x, y, z, 0, 0, 1, x, y, Math.round(255 * ao1)); }
  for (let i = 1; i < n; i++) k.tri(at + i, at, at + i + 1);
}

// Green that hangs from an edge at (x0..x1, y, z): in curtains, a few to a stretch, each longest in its middle, from what is
// planted along the top of it
function curtains(put, r, x0, x1, y, z, long, many) {
  for (let q = 0; q < many; q++) {
    const m = x0 + (x1 - x0) * r(), w = 0.35 + 0.9 * r(), l = long * (0.55 + 0.6 * r()), n = Math.round(4 + 7 * w);
    for (let i = 0; i < n; i++) { const t = r() + r() - 1, x = m + t * w; if (x < x0 || x > x1) continue; const e = l * (1 - 0.65 * Math.abs(t)) * (0.7 + 0.5 * r()); put('trail', x, y - 0.12 * e * r(), z, 0, 0.3 + 0.62 * e); if (i % 3 === 0) put(r() < 0.7 ? 'bush' : 'bloom', x, y + 0.08, z - 0.12, r() * 6, 0.16 + 0.12 * r()); }
  }
}
// And what climbs a wall from (x, y0) up to y1, spreading as it goes
function climbing(put, r, x, y0, y1, w, z) {
  const n = Math.round((y1 - y0) * (3 + 5 * w));
  for (let i = 0; i < n; i++) { const t = Math.pow(r(), 0.7); put('ivy', x + (r() + r() - 1) * w * (0.25 + 0.75 * t), y0 + t * (y1 - y0), z, 0, 0.26 + 0.2 * r()); }
}
const lantern = (k, x, y, z) => { k.ink(MAT.metal, ...IRON, { ao: 0.7, gloss: 0.4 }); k.box(x - 0.09, x + 0.09, y + 0.22, y + 0.26, z - 0.09, z + 0.09); k.box(x - 0.075, x + 0.075, y - 0.03, y, z - 0.075, z + 0.075); k.box(x - 0.012, x + 0.012, y + 0.24, y + 0.28, z - 0.25, z); k.ink(MAT.lamp, 1, 0.68, 0.36); k.box(x - 0.055, x + 0.055, y, y + 0.22, z - 0.055, z + 0.055, 'lrfbd'); };
const pot = (k, put, x, y, z, q, r, kind = null) => { k.ink(MAT.brick, 0.62, 0.42, 0.33, { ao: 0.6, top: 1 }); k.sheet(9, 2, (u, v) => { const a = -u * TAU, w = q * (0.72 + 0.28 * v) * (v > 0.98 ? 1.1 : 1); return [x + w * Math.cos(a), y + 1.6 * q * v, z + w * Math.sin(a), u, v * 0.4]; }); put(kind || (r() < 0.5 ? 'bloom' : r() < 0.6 ? 'bush' : 'tuft'), x, y + 1.6 * q + q * 0.8, z, r() * 6.3, q * (1.7 + 0.8 * r())); };
// A pane with a room behind it, and its bars: x0..x1, y0..y1 at z, nx by ny lights
function glazing(k, x0, x1, y0, y1, z, nx, ny, frame, r) {
  k.ink(MAT.glass, Math.min(1, (x1 - x0) / 4), Math.min(1, (y1 - y0) / 4), 0, { own: r() });
  k.quad(x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z, 0, 0, x1 - x0, y1 - y0);
  k.ink(MAT.metal, ...frame, { ao: 0.7, top: 0.8 });
  const w = 0.035;
  for (let i = 0; i <= nx; i++) { const x = x0 + ((x1 - x0) * i) / nx; k.box(x - w, x + w, y0, y1, z, z + 0.06, 'lrf'); }
  for (let j = 0; j <= ny; j++) { const y = y0 + ((y1 - y0) * j) / ny; k.box(x0, x1, y - w, y + w, z, z + 0.055, 'udf'); }
}
// A ring about the way out (z), q its middle's radius: the frame of a round window or a passage's rib; and its spokes
function hoop(k, y, z, q, w, deep, n) { for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, P = (t, e, d) => [(q + e) * Math.cos(t), y + (q + e) * Math.sin(t), z + d]; k.quad(...P(a, -w, deep), ...P(a, w, deep), ...P(b, w, deep), ...P(b, -w, deep), i * 0.5, 0, i * 0.5 + 0.5, 2 * w); k.quad(...P(a, -w, 0), ...P(a, -w, deep), ...P(b, -w, deep), ...P(b, -w, 0), i * 0.5, 0, i * 0.5 + 0.5, deep); } }

// The parapet along a terrace's edge, its foot at y: pierced or solid by turns, coping, and green over it
function parapet(k, put, y, r, solid) {
  k.ink(MAT.ashlar, ...PALE, { ao: 0.85, top: 1 });
  k.box(-HX, HX, y, y + 0.16, 0, 0.3, 'fbu');
  k.box(-HX, HX, y + 0.78, y + 0.9, -0.04, 0.35, 'fbud');
  k.box(-HX, -HX + 0.24, y + 0.16, y + 0.78, 0.0, 0.31, 'rfb'); k.box(HX - 0.24, HX, y + 0.16, y + 0.78, 0.0, 0.31, 'lfb');
  if (solid) {   // a trough all along it, and flowers
    k.box(-HX + 0.24, HX - 0.24, y + 0.16, y + 0.78, 0.05, 0.26, 'fb');
    for (let x = -HX + 0.4; x < HX - 0.2; x += 0.52 + 0.3 * r()) put(r() < 0.55 ? 'bloom' : r() < 0.5 ? 'tuft' : 'bush', x, y + 1.02, 0.15, r() * 6.3, 0.26 + 0.16 * r());
  } else for (let i = 0, n = 17; i < n; i++) { const x = -HX + 0.24 + ((i + 0.5) * (SMALL - 0.48)) / n; k.box(x - 0.055, x + 0.055, y + 0.16, y + 0.78, 0.1, 0.21, 'lrfb'); }
}

function pilasters(k, top, tone) {   // half of one at each end of the bay: its neighbour has the other
  k.ink(MAT.ashlar, ...tone, { ao: 0.7, top: 0.95 });
  for (const g of [-1, 1]) {
    const bar = (w, y0, y1, out, sides) => (g < 0 ? k.box(-HX, -HX + w, y0, y1, 0, out, sides) : k.box(HX - w, HX, y0, y1, 0, out, sides.replace('r', 'l')));
    bar(0.42, 0.5, top - 0.36, 0.13, 'rf'); bar(0.5, 0, 0.5, 0.2, 'ruf'); bar(0.48, top - 0.36, top - 0.18, 0.18, 'rdf'); bar(0.54, top - 0.18, top, 0.24, 'rdf');
  }
}

// A terrace's face, a small bay of it, by what is in its arch
export function buildRiser(kind, seed = 1) {
  return shape(3000, seed * 131 + 17, (k, put, r) => {
    const H = STEP_M, wash = WASH[Math.floor(r() * WASH.length)], paint = PAINT[Math.floor(r() * PAINT.length)], frame = paint.map((v) => v * 1.5 + 0.02);
    if (kind === 'wet') {   // behind a fall of water: rough stone, dark and mossed
      k.ink(MAT.rubble, 0.34, 0.34, 0.31, { ao: 0.6, top: 0.9 });
      k.quad(-HX, 0, 0, HX, 0, 0, HX, 7.3, 0, -HX, 7.3, 0, -HX, 0, HX, 7.3);
      for (let i = 0; i < 12; i++) put(r() < 0.6 ? 'ivy' : 'tuft', (r() - 0.5) * SMALL, 0.6 + 6.4 * r(), 0.05, 0, 0.35 + 0.35 * r());
    } else {
      archedFace(k, HX, 7.3, ARCH, SPRING, 12, 0.34, 0.06, STONE);
      k.box(-HX, HX, 6.18, 6.34, 0, 0.09, 'udf');
    }
    k.ink(kind === 'wet' ? MAT.rubble : MAT.ashlar, ...STONE.map((v) => v * 0.8), { ao: 0.5, top: 0.7 });
    k.quad(-HX, -3.4, 0, HX, -3.4, 0, HX, 0, 0, -HX, 0, 0, -HX, -3.4, HX, 0);   // on down, where there is a pool before it
    pilasters(k, 7.3, STONE.map((v) => v * 1.05));
    k.ink(MAT.ashlar, ...PALE, { ao: 0.75, top: 1 });   // the cornice, three steps of it
    k.box(-HX, HX, 7.3, 7.5, 0, 0.2, 'df'); k.box(-HX, HX, 7.5, 7.74, 0, 0.34, 'df'); k.box(-HX, HX, 7.74, H, -0.05, 0.46, 'udf');
    const solid = r() < 0.42;
    parapet(k, put, H, r, solid);
    // green over the parapet, and up the wall
    if (kind !== 'wet') {
      curtains(put, r, -HX, HX, H + 0.55, 0.52, 1.5, 1 + Math.floor(2.4 * r()));
      if (r() < 0.6) climbing(put, r, (r() < 0.5 ? -1 : 1) * (HX - 0.6), 0.2, 3.5 + 3.5 * r(), 0.5 + 0.5 * r(), 0.17);
    }
    const side = { mat: MAT.ashlar, tone: STONE.map((v) => v * 0.98) };
    if (kind === 'door') {   // somebody's house: a door with a light over it, a lantern to each side, what they grow
      vault(k, ARCH, SPRING, 12, 1.7, side);
      back(k, ARCH, SPRING, 12, -1.7, MAT.plaster, plaster(wash), 0.5, 0.45);
      const x0 = -0.62, x1 = 0.62, y1 = 2.42;
      k.ink(MAT.planks, ...paint.map((v) => v * 2 + 0.02), { ao: 0.5, top: 0.6 });
      k.box(x0, x1, 0.14, y1, -1.7, -1.62, 'lrf');
      k.ink(MAT.metal, 0.3, 0.22, 0.08, { gloss: 1 }); k.box(0.4, 0.46, 1.1, 1.24, -1.62, -1.55);
      glazing(k, x0, x1, y1 + 0.1, y1 + 0.75, -1.66, 3, 1, frame, r);
      k.ink(MAT.ashlar, ...PALE, { ao: 0.5, top: 0.65 });
      k.box(x0 - 0.2, x0, 0, y1 + 0.85, -1.7, -1.6, 'lrf'); k.box(x1, x1 + 0.2, 0, y1 + 0.85, -1.7, -1.6, 'lrf'); k.box(x0 - 0.26, x1 + 0.26, y1 + 0.85, y1 + 1.05, -1.7, -1.54, 'lrudf'); k.box(x0 - 0.3, x1 + 0.3, 0, 0.14, -1.7, -1.25, 'lruf');
      for (const g of [-1, 1]) glazing(k, g * 1.5 - 0.42, g * 1.5 + 0.42, 1.0, 2.5, -1.68, 2, 3, frame, r);
      for (const g of [-1, 1]) lantern(k, g * 0.98, 2.35, -1.45);
      pot(k, put, -1.0, 0, -1.2, 0.24, r); pot(k, put, 1.05, 0, -1.15, 0.28, r, 'bush'); if (r() < 0.6) pot(k, put, 1.75, 0, -0.9, 0.2, r);
    } else if (kind === 'glazed') {   // a workshop or a room to sit in: glass from side to side
      vault(k, ARCH, SPRING, 12, 0.75, side);
      k.ink(MAT.ashlar, ...PALE, { ao: 0.6, top: 0.9 }); k.box(-ARCH, ARCH, 0, 0.55, -0.75, -0.35, 'uf');
      glazing(k, -ARCH, ARCH, 0.55, SPRING, -0.72, 6, 3, frame, r);
      k.room(16, 40);   // the round of it, a fan of lights
      k.ink(MAT.glass, 1, 0.55, 0, { own: r() });
      const at = k.nv, n = 12;
      for (let i = 0; i <= n; i++) { const t = Math.PI * (1 - i / n), x = ARCH * Math.cos(t), y = ARCH * Math.sin(t); k.vertex(x, SPRING + y, -0.72, 0, 0, 1, x + ARCH, y, 200); }
      for (let i = 1; i < n; i++) k.tri(at + i, at, at + i + 1);
      k.ink(MAT.metal, ...frame, { ao: 0.7 });
      for (let i = 1; i < 6; i++) { const t = (Math.PI * i) / 6; k.tube(0.7 * Math.cos(t), SPRING + 0.7 * Math.sin(t), -0.69, ARCH * Math.cos(t), SPRING + ARCH * Math.sin(t), -0.69, 0.03, 0.03, 4); }
      for (let i = 0; i < 8; i++) { const a = (Math.PI * i) / 8, b = (Math.PI * (i + 1)) / 8; k.tube(0.7 * Math.cos(a), SPRING + 0.7 * Math.sin(a), -0.69, 0.7 * Math.cos(b), SPRING + 0.7 * Math.sin(b), -0.69, 0.03, 0.03, 4); }
      for (let x = -1.9; x < 2; x += 0.62) if (r() < 0.6) pot(k, put, x, 0.55, -0.55, 0.11, r);
    } else if (kind === 'fountain') {   // water out of the wall into a basin, on tiles
      vault(k, ARCH, SPRING, 12, 1.5, side);
      back(k, ARCH, SPRING, 12, -1.5, MAT.brick, [0.16, 0.42, 0.46], 0.5, 0.4);
      k.ink(MAT.ashlar, ...PALE, { ao: 0.6, top: 0.95 });
      k.sheet(14, 1, (u, v) => { const a = Math.PI * u, q = 1.35; return [-q * Math.cos(a), 0.62 * v, -1.5 + 1.15 * Math.sin(a), u * 4, v * 0.62]; });
      k.sheet(14, 1, (u, v) => { const a = Math.PI * u, q = 1.35 - 0.16 * v; return [-q * Math.cos(a), 0.62, -1.5 + (1.15 - 0.16 * v) * Math.sin(a), u * 4, v * 0.2]; });
      k.ink(MAT.skin, 0.03, 0.12, 0.12, { ao: 0.7 });
      k.room(16, 40);
      const at = k.nv;
      for (let i = 0; i <= 12; i++) { const a = (Math.PI * i) / 12; k.vertex(1.19 * Math.cos(a), 0.5, -1.5 + 0.99 * Math.sin(a), 0, 1, 0, Math.cos(a), Math.sin(a)); }
      for (let i = 1; i < 12; i++) k.tri(at, at + i + 1, at + i);
      k.ink(MAT.ashlar, ...PALE, { ao: 0.7 }); hoop(k, 2.2, -1.5, 0.42, 0.09, 0.1, 14);
      k.ink(MAT.metal, 0.4, 0.3, 0.12, { gloss: 1, ao: 0.8 }); k.tube(0, 2.2, -1.5, 0, 2.12, -1.0, 0.05, 0.06, 8, { cap: true });
      k.ink(MAT.cloth, 0.75, 0.82, 0.84, { ao: 1 });
      k.sheet(3, 6, (u, v) => { const t = 1 - v; return [(u - 0.5) * (0.06 + 0.05 * t), 2.08 - 1.58 * t * t, -1.0 + 0.32 * t, u, v]; });
      for (const g of [-1, 1]) { pot(k, put, g * 1.85, 0, -0.5, 0.26, r, 'bush'); for (let i = 0; i < 5; i++) put('ivy', g * (1.5 + 0.7 * r()), 1.2 + 2.6 * r(), -1.42, 0, 0.35 + 0.15 * r()); }
    } else if (kind === 'trellis') {   // a bench before climbing green
      vault(k, ARCH, SPRING, 12, 1.4, side);
      back(k, ARCH, SPRING, 12, -1.4, MAT.plaster, plaster(wash), 0.55, 0.5);
      k.ink(MAT.planks, ...OAK, { ao: 0.6 });
      for (let i = -3; i <= 3; i++) k.box(i * 0.6 - 0.02, i * 0.6 + 0.02, 0.1, 3.6, -1.38, -1.33, 'lrf');
      for (let j = 0; j < 7; j++) k.box(-1.9, 1.9, 0.5 + j * 0.5, 0.54 + j * 0.5, -1.36, -1.31, 'udf');
      for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 3.9, y = 0.5 + 4.2 * r(); if (y > SPRING + Math.sqrt(Math.max(0, ARCH * ARCH - x * x)) - 0.4 || (Math.abs(x) < 1 && y < 1.2)) continue; put(r() < 0.12 ? 'bloom' : 'ivy', x, y, -1.28, 0, 0.34 + 0.2 * r()); }
      k.F = turned(0, 0.02, -0.72, 0); SHAPES.bench(k); k.F = turned(0, 0, 0, 0);
      pot(k, put, -1.65, 0, -0.7, 0.27, r); pot(k, put, 1.65, 0, -0.75, 0.24, r);
    } else if (kind === 'potter') {   // a potter's: shelves of what they make, and the door to the back
      vault(k, ARCH, SPRING, 12, 1.9, side, MAT.brick);
      back(k, ARCH, SPRING, 12, -1.9, MAT.brick, [0.62, 0.52, 0.44], 0.45, 0.4);
      k.ink(MAT.planks, ...OAK, { ao: 0.6 });
      for (const g of [-1, 1]) for (const y of [0.55, 1.15, 1.75, 2.35]) { k.box(g > 0 ? 0.62 : -2.2, g > 0 ? 2.2 : -0.62, y, y + 0.04, -1.88, -1.5, 'udf'); }
      for (const g of [-1, 1]) for (const y of [0.59, 1.19, 1.79, 2.39]) for (let i = 0; i < 4; i++) {
        const x = g * (0.86 + i * 0.37), q = 0.08 + 0.07 * r(), t = 0.16 + 0.2 * r(), c = r();
        k.ink(MAT.skin, ...(c < 0.4 ? [0.5, 0.27, 0.17] : c < 0.7 ? [0.1, 0.24, 0.27] : [0.62, 0.58, 0.48]), { ao: 0.6, top: 0.85 });
        k.sheet(7, 3, (u, v) => { const a = -u * TAU, w = q * (0.62 + 0.55 * Math.sin(Math.PI * (0.15 + 0.72 * v))); return [x + w * Math.cos(a), y + t * v, -1.69 + w * Math.sin(a)]; });
      }
      k.ink(MAT.planks, ...paint.map((v) => v * 2 + 0.02), { ao: 0.45, top: 0.5 }); k.box(-0.5, 0.5, 0, 2.2, -1.9, -1.84, 'lrf');
      lantern(k, 0, 2.6, -1.6);
      k.ink(MAT.planks, 0.5, 0.42, 0.33, { ao: 0.7, top: 0.95 }); k.box(-1.0, -0.3, 0.66, 0.72, -0.75, -0.25); for (const x of [-0.95, -0.4]) k.box(x, x + 0.05, 0, 0.66, -0.7, -0.3);
      pot(k, put, -0.8, 0.72, -0.5, 0.1, r); pot(k, put, 1.6, 0, -0.5, 0.3, r, 'bush');
    } else if (kind === 'stars') {   // a round passage, ribbed and lit, and at its end a window on what is outside
      const L = 9, q = 1.95, y = 2.35;
      vault(k, ARCH, SPRING, 12, 0.9, side);
      // the face behind the arch, with the round mouth cut in it
      k.ink(MAT.ashlar, ...STONE, { ao: 0.5, top: 0.5 });
      const N = 24, rim = (t) => { const c = Math.cos(t), s = Math.sin(t), e = s >= (SPRING - y) / 9 ? 1 : 0; let d = 9; if (Math.abs(c) > 1e-6) d = Math.min(d, ARCH / Math.abs(c)); if (s < -1e-6) d = Math.min(d, y / -s); if (e && y + d * s > SPRING) { const b = (y - SPRING) * s, h = (y - SPRING) ** 2 - ARCH * ARCH; d = -b + Math.sqrt(Math.max(0, b * b - h)); } return [d * c, y + d * s]; };
      for (let i = 0; i < N; i++) { const a = (i / N) * TAU, b = ((i + 1) / N) * TAU, [ax, ay] = rim(a), [bx, by] = rim(b); k.quad(q * Math.cos(a), y + q * Math.sin(a), -0.9, ax, ay, -0.9, bx, by, -0.9, q * Math.cos(b), y + q * Math.sin(b), -0.9, q * Math.cos(a), y + q * Math.sin(a), bx, by); }
      k.ink(MAT.ashlar, ...PALE, { ao: 0.6 }); hoop(k, y, -0.9, q + 0.05, 0.16, 0.12, N);
      // the passage: seen from within, darker as it goes
      k.ink(MAT.plaster, ...plaster([0.5, 0.5, 0.48]), {});
      k.sheet(N, 6, (u, v) => { const a = u * TAU; return [q * Math.cos(a), y + q * Math.sin(a), -0.9 - L * v, u * 12, v * L]; }, { ao: (u, v) => 0.5 - 0.22 * v });
      k.ink(MAT.metal, 0.16, 0.17, 0.17, { ao: 0.5, gloss: 0.5 }); for (let i = 1; i < 6; i++) hoop(k, y, -0.9 - i * 1.55, q - 0.05, 0.06, 0.12, N);
      k.ink(MAT.lamp, 0.9, 0.72, 0.5); for (let i = 1; i < 6; i += 2) hoop(k, y, -0.72 - i * 1.55, q - 0.02, 0.018, 0.03, N);
      k.ink(MAT.flags, 0.4, 0.4, 0.38, { ao: 0.4 }); k.box(-1.35, 1.35, y - Math.sqrt(q * q - 1.35 * 1.35) - 0.02, y - Math.sqrt(q * q - 1.35 * 1.35), -0.9 - L, 0, 'u');
      // the window's frame: a wheel
      k.ink(MAT.metal, 0.3, 0.24, 0.12, { ao: 0.6, gloss: 0.9 });
      hoop(k, y, -0.95 - L, q - 0.1, 0.12, 0.2, N); hoop(k, y, -0.95 - L, 0.42, 0.05, 0.1, 16);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + Math.PI / 6; k.tube(0.42 * Math.cos(a), y + 0.42 * Math.sin(a), -0.9 - L, (q - 0.2) * Math.cos(a), y + (q - 0.2) * Math.sin(a), -0.9 - L, 0.035, 0.035, 5); }
      for (const g of [-1, 1]) pot(k, put, g * 1.95, 0, -0.45, 0.22, r, 'bush');
    }
  });
}

// A level: from the edge (z = 0) back to the next terrace's foot, a small bay of it, y = 0 at the level itself
export function buildLevel(kind, seed = 1) {
  return shape(2600, seed * 97 + 5, (k, put, r) => {
    const D = STEP_W, F = 3.0, B = 8.7;
    const flat = (z0, z1, y, mat, tone, ao = 0.95) => { k.ink(mat, ...tone, { ao }); k.quad(-HX, y, -z0, HX, y, -z0, HX, y, -z1, -HX, y, -z1, -HX, z0, HX, z1); };
    flat(-0.05, F, 0.0, MAT.flags, [0.5, 0.485, 0.45]);
    flat(B, D - 1.4, 0.0, MAT.gravel, [0.5, 0.49, 0.46], 0.9);
    flat(D - 1.4, D, 0.0, MAT.gravel, [0.5, 0.49, 0.46], 0.66);
    k.ink(MAT.ashlar, ...STONE, { ao: 0.8, top: 1 });
    k.box(-HX, HX, 0, 0.14, -F - 0.16, -F, 'ufb'); k.box(-HX, HX, 0, 0.14, -B, -B + 0.16, 'ufb');
    const lawn = kind === 'lawn';
    k.ink(lawn ? MAT.grass : MAT.soil, ...(lawn ? [0.62, 0.8, 0.5] : [0.5, 0.48, 0.45]), { ao: 0.95 });
    k.sheet(3, 5, (u, v) => { const z = F + 0.16 + (B - F - 0.32) * v; return [(u - 0.5) * SMALL, 0.09 + 0.16 * Math.sin(Math.PI * v), -z, u * SMALL, z]; });
    const row = (z, every, kinds, size, y = 0.12) => { for (let x = -HX + every * (0.2 + 0.5 * r()); x < HX - 0.1; x += every * (0.75 + 0.5 * r())) put(kinds[Math.floor(r() * kinds.length)], x, y + size * 0.55, -z + (r() - 0.5) * 0.25, r() * 6.3, size * (0.8 + 0.5 * r())); };
    if (kind === 'flowers') { row(F + 0.6, 0.55, ['bloom', 'bloom', 'tuft'], 0.32); row(F + 1.4, 0.7, ['bloom', 'bush'], 0.42); row(F + 2.5, 1.0, ['bush', 'bloom', 'tuft'], 0.6); row(B - 1.8, 0.9, ['bush', 'bloom'], 0.55); row(B - 0.7, 0.6, ['tuft', 'bloom'], 0.36); }
    else if (kind === 'hedge') {   // clipped, with a bed inside each square
      k.ink(MAT.leafy, 0.5, 0.52, 0.46, { ao: 0.6, top: 1 });
      const h = 0.85; k.box(-HX, HX, 0.05, h, -F - 0.85, -F - 0.3); k.box(-HX, HX, 0.05, h, -B + 0.3, -B + 0.85); k.box(-HX, -HX + 0.28, 0.05, h, -B + 0.85, -F - 0.85, 'rubf'); k.box(HX - 0.28, HX, 0.05, h, -B + 0.85, -F - 0.85, 'lubf');
      row(F + 1.8, 0.6, ['bloom'], 0.36); row(F + 2.8, 0.7, ['bloom', 'tuft'], 0.42); row(B - 1.7, 0.6, ['bloom'], 0.36);
    } else if (lawn) {
      k.F = turned(0, 0, -F + 0.45, 0); SHAPES.bench(k); k.F = turned(0, 0, 0, 0);
      row(F + 0.45, 0.6, ['bloom', 'tuft'], 0.28); row(B - 0.6, 0.8, ['bush', 'bloom'], 0.46);
    } else if (kind === 'pergola') {   // over the path along the edge, on stone piers: vines overhead, and their light
      for (const x of [-HX / 2, HX / 2]) for (const z of [0.55, 2.75]) { k.ink(MAT.ashlar, ...PALE, { ao: 0.75, top: 0.95 }); k.box(x - 0.17, x + 0.17, 0, 2.5, -z - 0.17, -z + 0.17, 'lrfb'); k.box(x - 0.22, x + 0.22, 0, 0.3, -z - 0.22, -z + 0.22, 'lrufb'); k.box(x - 0.21, x + 0.21, 2.42, 2.56, -z - 0.21, -z + 0.21, 'lrdfb'); }
      k.ink(MAT.planks, ...OAK, { ao: 0.8, top: 1 });
      for (const z of [0.55, 2.75]) k.box(-HX, HX, 2.56, 2.72, -z - 0.07, -z + 0.07, 'lrudfb');
      for (let x = -HX + 0.36; x < HX; x += 0.727) k.box(x - 0.04, x + 0.04, 2.72, 2.86, -3.25, -0.1, 'lrudfb');
      for (let i = 0; i < 16; i++) put('ivyUp', (r() - 0.5) * SMALL, 2.92, -0.2 - 2.9 * r(), r() * 6.3, 0.5 + 0.22 * r());
      for (let i = 0; i < 5; i++) put('trail', (r() - 0.5) * SMALL, 2.75, r() < 0.5 ? -0.42 : -2.9, 0, 0.3 + 0.25 * r());
      row(F + 0.7, 0.6, ['bloom', 'tuft'], 0.32); row(F + 1.9, 0.9, ['bush', 'bloom'], 0.5); row(B - 1.2, 0.8, ['bush', 'bloom'], 0.5);
    } else {   // rows of what is eaten, and a frame of glass over the tender ones
      k.ink(MAT.planks, 0.45, 0.37, 0.29, { ao: 0.7, top: 0.95 });
      for (const z of [F + 0.55, F + 2.35, F + 4.1]) { k.box(-HX + 0.5, HX - 0.5, 0, 0.4, -z - 0.62, -z + 0.62, 'lrfb'); k.ink(MAT.soil, 0.5, 0.45, 0.4, { ao: 0.9 }); k.box(-HX + 0.5, HX - 0.5, 0.3, 0.4, -z - 0.62, -z + 0.62, 'u'); k.ink(MAT.planks, 0.45, 0.37, 0.29, { ao: 0.7, top: 0.95 }); for (const e of [-0.28, 0.28]) row(z + e, 0.45, z > F + 3 ? ['bush'] : ['tuft', 'bush'], 0.2, 0.36); }
    }
  });
}

// What a fall comes from: a stone channel out from the second terrace, over the first one's paths on a low vault and past
// its edge. w: the water's width. y = 0 at the floor, z = 0 at the first terrace's face
export function buildSpout(w) {
  return shape(3000, Math.round(w * 10), (k, put, r) => {
    const X = w / 2 + 0.98, z0 = -STEP_W - 0.2, z1 = 1.62, y0 = 2 * STEP_M - 1.2, y1 = 2 * STEP_M + 1.0, S = STEP_M + 2.7, A = (STEP_W - 0.9) / 2, m = -STEP_W / 2 - 0.05, rise = y0 - 0.55 - S, n = 14;
    k.ink(MAT.ashlar, ...PALE, { ao: 0.75, top: 1 });
    for (const g of [-1, 1]) {   // each side: its face with the vault's arch in it, its rail, and the rail's inner side
      const F = k.F, G = turned(g * X, 0, m, g > 0 ? -Math.PI / 2 : Math.PI / 2, F), pts = [], out = (z) => (g > 0 ? -(z - m) : z - m);
      k.F = G;
      for (let i = 0; i <= n; i++) { const t = Math.PI * (1 - i / n); pts.push([A * Math.cos(t), S + rise * Math.sin(t)]); }
      k.shade(0.72, 0.95);
      k.above(pts, y0, 0);
      const a = Math.min(out(z0), out(z1)), b = Math.max(out(z0), out(z1));
      k.quad(a, y0, 0, b, y0, 0, b, y1, 0, a, y1, 0, a, y0, b, y1, 220, 255);
      for (const [p, q] of [[Math.max(a, -A - 0.45), -A], [A, Math.min(b, A + 0.45)]]) k.quad(p, STEP_M, 0, q, STEP_M, 0, q, y0, 0, p, y0, 0, p, STEP_M, q, y0, 170, 240);
      k.ink(MAT.ashlar, ...PALE.map((v) => v * 1.1), { ao: 0.95 });
      k.box(a, b, y1 - 0.16, y1, -0.75, 0.1, 'lrufb'); k.box(a, b, y0 - 0.02, y0 + 0.2, 0, 0.1, 'udf');
      k.ink(MAT.ashlar, ...PALE, { ao: 0.75, top: 1 });
      k.quad(b, y0 + 1.0, -0.7, a, y0 + 1.0, -0.7, a, y1, -0.7, b, y1, -0.7, a, 1, b, 2.2, 120, 220);
      k.F = F;
    }
    k.quad(-X, y0, z1, X, y0, z1, X, 2 * STEP_M + 0.14, z1, -X, 2 * STEP_M + 0.14, z1, -X, y0, X, y0 + 1.3, 200, 255);   // its end, under the lip
    k.quad(-X, y0, m + A + 0.45, X, y0, m + A + 0.45, X, y0, z1, -X, y0, z1, 0, 0, 2 * X, z1 - m - A, 150, 150);           // the underside past the vault, the pier that stands on the terrace's edge,
    k.quad(-X, STEP_M, m + A + 0.45, X, STEP_M, m + A + 0.45, X, y0, m + A + 0.45, -X, y0, m + A + 0.45, 0, 0, 2 * X, y0 - STEP_M, 170, 200);
    k.ink(MAT.skin, 0.16, 0.3, 0.3, { ao: 0.9 }); k.quad(-X + 0.7, 2 * STEP_M + 0.2, z1, X - 0.7, 2 * STEP_M + 0.2, z1, X - 0.7, 2 * STEP_M + 0.2, z0, -X + 0.7, 2 * STEP_M + 0.2, z0);   // and the water in it
    k.ink(MAT.ashlar, ...PALE, { ao: 0.75, top: 1 });
    for (const x of [-X + 0.35, 0, X - 0.35]) { k.shade(0.6, 0.9); k.box(x - 0.18, x + 0.18, y0 - 0.55, y0, m + A - 0.1, z1 - 0.35, 'lrdf'); }
    for (let i = 0; i < n; i++) {   // the vault, seen from the path under it
      const t0 = Math.PI * (1 - i / n), t1 = Math.PI * (1 - (i + 1) / n), za = m + A * Math.cos(t0), ya = S + rise * Math.sin(t0), zb = m + A * Math.cos(t1), yb = S + rise * Math.sin(t1);
      k.quad(-X, ya, za, X, ya, za, X, yb, zb, -X, yb, zb, 0, i * 0.6, 2 * X, i * 0.6 + 0.6, 110, 110);
    }
    for (let i = 0; i < 9; i++) { const g = i % 2 ? 1 : -1; put('tuft', g * (X - 0.35), y1 + 0.18, z0 + 1 + (z1 - z0 - 1.6) * r(), r() * 6, 0.3 + 0.15 * r()); }
  });
}

// The great arcade: one bay of it, from the third terrace's level up to the cornice at the top of the air
export function buildGreat(kind, seed = 1) {
  return shape(6000, seed * 211 + 3, (k, put, r) => {
    const D = 5.2, wash = WASH[(seed * 3 + 2) % WASH.length], frame = PAINT[seed % PAINT.length].map((v) => v * 1.5 + 0.02);
    archedFace(k, GX, 22.4, GREAT, GREAT_Y, 20, 0.85, 0.16, PALE, 0.8);
    // the piers between two arches: a shaft each side of a line of windows, one over another, each with its box of flowers
    for (const g of [-1, 1]) {
      const xe = g * GX, bar = (a, b, y0, y1, out, s) => { const p = xe - g * a, q = xe - g * b; k.box(Math.min(p, q), Math.max(p, q), y0, y1, 0, out, s); };
      k.ink(MAT.ashlar, ...PALE.map((v) => v * 1.04), { ao: 0.8, top: 0.95 });
      bar(1.45, 2.35, 0, 21.4, 0.24, 'lrf'); bar(1.3, 2.5, 0, 0.9, 0.36, 'lruf'); bar(1.3, 2.5, 21.4, 21.9, 0.36, 'lrdf'); bar(1.15, 2.65, 21.9, 22.4, 0.46, 'lrdf');
      if (g > 0) continue;                 // the windows on one pier only: the next bay has the other's
      const x0 = -GX - 0.62, x1 = -GX + 0.62;
      for (let i = 0; i < 5; i++) {
        const y = 1.9 + i * 3.9;
        glazing(k, x0, x1, y, y + 1.95, 0.03, 2, 3, frame, r);
        k.ink(MAT.ashlar, ...PALE.map((v) => v * 1.08), { ao: 0.9, top: 1 });
        k.box(x0 - 0.14, x0, y - 0.02, y + 1.98, 0, 0.12, 'lrf'); k.box(x1, x1 + 0.14, y - 0.02, y + 1.98, 0, 0.12, 'lrf'); k.box(x0 - 0.2, x1 + 0.2, y + 1.98, y + 2.16, 0, 0.18, 'lrudf'); k.box(x0 - 0.2, x1 + 0.2, y - 0.16, y - 0.02, 0, 0.3, 'lrudf');
        for (let x = x0 + 0.1; x < x1; x += 0.36) put('bloom', x, y + 0.16, 0.2, r() * 6, 0.24 + 0.1 * r());
        if (r() < 0.6) curtains(put, r, x0, x1, y - 0.02, 0.34, 1.3, 1);
      }
    }
    k.ink(MAT.ashlar, ...PALE, { ao: 0.8, top: 1 });
    k.box(-GX, GX, 22.4, 22.8, 0, 0.34, 'df'); k.box(-GX, GX, 22.8, 23.0, 0, 0.5, 'udf');
    k.ink(MAT.lamp, 1, 0.86, 0.66); k.quad(-GX, 23.05, 0.12, GX, 23.05, 0.12, GX, 24.0, 0.3, -GX, 24.0, 0.3);   // the light at the top of the air
    k.ink(MAT.ashlar, ...PALE.map((v) => v * 1.08), { ao: 0.7, top: 1 });
    k.box(-GX, GX, 24.0, 24.5, 0, 0.9, 'df'); k.box(-GX, GX, 24.5, 25.2, 0, 1.25, 'df'); k.box(-GX, GX, 25.2, TALL, 0, 1.5, 'udf');
    for (let x = -GX + 0.55; x < GX; x += 1.09) k.box(x - 0.16, x + 0.16, 23.5, 24.0, 0.2, 0.86, 'lrdf');
    vault(k, GREAT, GREAT_Y, 20, D, { mat: MAT.ashlar, tone: PALE.map((v) => v * 0.96) });
    if (kind === 'stars') {   // the arch's whole back is a window: two rings and twelve spokes of bronze, and past it the sky
      const y = GREAT_Y - 1.6, q = 6.6, N = 40;
      k.ink(MAT.ashlar, ...PALE.map((v) => v * 0.9), { ao: 0.5, top: 0.5 });
      const rim = (t) => { const c = Math.cos(t), s = Math.sin(t); let d = 99; if (Math.abs(c) > 1e-6) d = Math.min(d, GREAT / Math.abs(c)); if (s < -1e-6) d = Math.min(d, y / -s); if (y + d * s > GREAT_Y) { const b = (y - GREAT_Y) * s, h = (y - GREAT_Y) ** 2 - GREAT * GREAT; d = -b + Math.sqrt(Math.max(0, b * b - h)); } return [d * c, y + d * s]; };
      for (let i = 0; i < N; i++) { const a = (i / N) * TAU, b = ((i + 1) / N) * TAU, [ax, ay] = rim(a), [bx, by] = rim(b); k.quad(q * Math.cos(a), y + q * Math.sin(a), -D, ax, ay, -D, bx, by, -D, q * Math.cos(b), y + q * Math.sin(b), -D, q * Math.cos(a), y + q * Math.sin(a), bx, by); }
      k.ink(MAT.metal, 0.32, 0.25, 0.12, { ao: 0.7, gloss: 0.9 });
      hoop(k, y, -D, q - 0.05, 0.22, 0.4, N); hoop(k, y, -D, 3.4, 0.09, 0.2, 28); hoop(k, y, -D, 1.0, 0.09, 0.2, 18);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; k.tube(1.0 * Math.cos(a), y + Math.sin(a), -D + 0.1, (q - 0.2) * Math.cos(a), y + (q - 0.2) * Math.sin(a), -D + 0.1, 0.075, 0.075, 6); }
      k.ink(MAT.lamp, 0.95, 0.74, 0.48); for (const g of [-1, 1]) k.box(g * 5.4 - 0.12, g * 5.4 + 0.12, 0.9, 1.7, -D + 0.5, -D + 0.74, 'lrfbu');
      for (const g of [-1, 1]) for (let i = 0; i < 7; i++) put('trail', g * (6.9 - 0.3 * r()), GREAT_Y - 1 + 6 * r() * (1 - r()), -0.4 - 3 * r(), g > 0 ? -1.57 : 1.57, 0.8 + 0.8 * r());
      for (let x = -3; x <= 3; x += 2) { k.F = turned(x, 0.02, -2.0, 0); SHAPES.bench(k); } k.F = turned(0, 0, 0, 0);
    } else {   // three galleries across the back, one over another, their rails hung with green; or a garden wall of it
      const green = kind === 'garden';
      back(k, GREAT, GREAT_Y, 20, -D, green ? MAT.leafy : MAT.plaster, green ? [0.4, 0.42, 0.36] : plaster(wash), 0.42, 0.36);
      for (let s = 0; s < 4; s++) {
        const y = s * 4.3, half = s < 3 ? GREAT : Math.sqrt(Math.max(0, GREAT * GREAT - (y - GREAT_Y + 0.4) ** 2)) - 0.4, n = s < 3 ? 6 : 4, w = (2 * half) / n;
        for (let i = 0; i < n; i++) {
          const x = -half + (i + 0.5) * w, isDoor = (i + s) % 3 === 1;
          if (green && r() < 0.35) continue;
          glazing(k, x - 0.55, x + 0.55, y + (isDoor ? 0.1 : 0.95), y + 2.55, -D + 0.05, 2, isDoor ? 4 : 3, frame, r);
          k.ink(MAT.ashlar, ...PALE, { ao: 0.45, top: 0.6 }); k.box(x - 0.68, x - 0.55, y, y + 2.65, -D, -D + 0.16, 'lrf'); k.box(x + 0.55, x + 0.68, y, y + 2.65, -D, -D + 0.16, 'lrf'); k.box(x - 0.75, x + 0.75, y + 2.62, y + 2.8, -D, -D + 0.22, 'lrudf');
        }
        if (!s) continue;
        k.ink(MAT.ashlar, ...PALE, { ao: 0.55, top: 0.85 });
        k.box(-half - 0.3, half + 0.3, y - 0.32, y, -D, -D + 1.7, 'udf');
        for (let x = -half + 0.6; x < half; x += 2.2) k.box(x - 0.14, x + 0.14, y - 0.8, y - 0.32, -D, -D + 1.1, 'lrdf');
        k.ink(MAT.metal, ...IRON, { ao: 0.8, gloss: 0.35 });
        k.box(-half - 0.2, half + 0.2, y + 1.0, y + 1.05, -D + 1.58, -D + 1.64);
        for (let x = -half; x < half; x += 0.24) k.box(x - 0.012, x + 0.012, y, y + 1.0, -D + 1.6, -D + 1.625, 'lrf');
        curtains(put, r, -half, half, y + 0.9, -D + 1.74, 1.6, 3 + Math.floor(3 * r()));
        for (let x = -half + 0.3; x < half; x += 0.8 + 1.4 * r()) put('bloom', x, y + 1.1, -D + 1.6, r() * 6, 0.26 + 0.1 * r());
        if (s < 3) lantern(k, (r() - 0.5) * 8, y + 2.2, -D + 0.35);
      }
      if (green) for (let i = 0; i < 60; i++) { const x = (r() - 0.5) * 14, y = 1 + 17 * r(); if (Math.hypot(x, Math.max(0, y - GREAT_Y)) > GREAT - 0.6) continue; put('ivy', x, y, -D + 0.12, 0, 0.6 + 0.4 * r()); }
    }
    for (let q = 0; q < 4; q++) { const m = Math.PI * (0.12 + 0.76 * r()); for (let i = 0; i < 9; i++) { const t = m + (r() + r() - 1) * 0.32, l = 0.7 + 1.5 * r() * r(); if (t > 0.05 && t < 3.09) put('trail', (GREAT - 0.12) * Math.cos(t), GREAT_Y + (GREAT - 0.05) * Math.sin(t), 0.16 - 0.35 * r(), 0, l); } }   // hung from the arch's own edge
  });
}

// ---- which stands where --------------------------------------------------------------------------

const clearOfDeck = (s0, s1) => { const m = (DECK_S0 + DECK_S1) / 2, h = (DECK_S1 - DECK_S0) / 2; return Math.abs(along((s0 + s1) / 2, m)) > h + (s1 - s0) / 2 - 0.02; };

// The small bay numbered i of terrace k on a side (1 or -1): what is in its arch and what on its level, each { kind, form }
// (form: which of the kind's drawings), or null where the deck has the wall's foot
export function bayAt(i, k, side, falls = []) {
  const n = 4320, j = ((i % n) + n) % n, s = (j + 0.5) * SMALL, id = j * 6 + k * 2 + (side > 0 ? 1 : 0);
  if (!clearOfDeck(j * SMALL, (j + 1) * SMALL)) return null;
  const a = chance(id, 3, 90), wet = k < 2 && falls.some((f) => f.side === side && Math.abs(along(f.s, s)) < f.w / 2 + SMALL / 2 + 0.3);
  // a window on the stars every hundred metres or so, on the first terrace
  const stars = k === 0 && !wet && j % 14 === (side > 0 ? 3 : 10);
  const riser = wet ? 'wet' : stars ? 'stars' : a < 0.3 ? 'door' : a < 0.56 ? 'glazed' : a < 0.68 ? 'fountain' : a < 0.86 ? 'trellis' : 'potter';
  // the levels go in runs of three bays, so that a bed is long enough to be one
  const run = Math.floor(j / 3), b = chance(run * 6 + k * 2 + (side > 0 ? 1 : 0), 5, 91), level = b < 0.3 ? 'flowers' : b < 0.48 ? 'hedge' : b < 0.68 ? 'lawn' : b < 0.86 ? 'pergola' : 'kitchen';
  return { s: wrapS(s), riser, level: wet ? 'flowers' : level, form: Math.floor(chance(id, 7, 92) * 2), own: chance(id, 11, 93) };
}
// The great bay numbered i on a side
export function greatAt(i, side) {
  const n = 1440, j = ((i % n) + n) % n;
  if (!clearOfDeck(j * BAY, (j + 1) * BAY)) return null;
  const a = chance(j, side > 0 ? 1 : 2, 94);
  return { s: wrapS((j + 0.5) * BAY), kind: j % 6 === (side > 0 ? 2 : 5) ? 'stars' : a < 0.5 ? 'galleries' : 'garden', form: Math.floor(chance(j, side > 0 ? 3 : 4, 95) * 2), own: chance(j, side > 0 ? 5 : 6, 96) };
}
export { EDGE, LAND };
