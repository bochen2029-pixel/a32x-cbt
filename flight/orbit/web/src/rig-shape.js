// rig-shape.js — the platform in the Gulf as a shape (orbit_rig.h): built by code round the core's own boxes, so that what one sees is what one
// hits, out of plates, pipes and lattices; and its lamps. In its own ways: x along (to the shore, the way the great wave goes), y up from
// the still sea, z aside, to the right of that. Every corner carries its colour, how much of the sky it sees past the boxes, and what it is
// made of. No three.js here: the tests weigh it. MIT.

export const RIG_OUT = ['along', 'aside', 'above', 'onDeck', 'gone'];
export const RIG = { deck: 40, side: 56, along: -46 };
export const BOX = { along: 0, aside: 1, long: 2, wide: 3, low: 4, top: 5, kind: 6, fields: 7 };
export const KIND = { leg: 0, landing: 1, decks: 2, quarters: 3, derrick: 4, crane: 5, flare: 6, left: 7 };
/** The core's block of boxes (oc_rig_boxes_out) as objects. */
export function boxesOf(block) {
  const out = [];
  for (let i = 0; i < block.length; i += BOX.fields) {
    const [x, z, long, wide, low, top, kind] = block.slice(i, i + BOX.fields);
    out.push({ x0: x - long / 2, x1: x + long / 2, y0: low, y1: top, z0: z - wide / 2, z1: z + wide / 2, kind });
  }
  return out;
}

// what a corner is made of, for the shader
export const STUFF = { steel: 0, deck: 1, wall: 2, landing: 3, growth: 4, lamp: 5, boat: 6 };
const GREY = [0.36, 0.37, 0.37], PALE = [0.56, 0.56, 0.53], DARK = [0.075, 0.08, 0.085], YELLOW = [0.62, 0.40, 0.035], RUST = [0.20, 0.085, 0.04], RED = [0.42, 0.045, 0.03], WHITE = [0.68, 0.68, 0.66], ORANGE = [0.72, 0.17, 0.02], GREEN = [0.055, 0.12, 0.095];

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(...a), unit = (a) => { const n = len(a) || 1; return a.map((v) => v / n); };

export class Shape {
  constructor() { this.at = []; this.way = []; this.tint = []; this.stuff = []; this.index = []; this.ink(GREY); }
  ink(c, stuff = STUFF.steel) { this.c = c; this.s = stuff; return this; }
  corner(p, n) { this.at.push(...p); this.way.push(...n); this.tint.push(...this.c); this.stuff.push(this.s); return this.at.length / 3 - 1; }
  quad(a, b, c, d, n = unit(cross(sub(b, a), sub(d, a)))) { const i = this.corner(a, n); this.corner(b, n); this.corner(c, n); this.corner(d, n); this.index.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  // a box from corner to corner; less: the sides left out, of 'xXyYzZ' (small the low one)
  box(x0, x1, y0, y1, z0, z1, less = '') {
    const p = (i, j, k) => [i ? x1 : x0, j ? y1 : y0, k ? z1 : z0];
    if (!less.includes('x')) this.quad(p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0), [-1, 0, 0]);
    if (!less.includes('X')) this.quad(p(1, 0, 1), p(1, 0, 0), p(1, 1, 0), p(1, 1, 1), [1, 0, 0]);
    if (!less.includes('y')) this.quad(p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1), [0, -1, 0]);
    if (!less.includes('Y')) this.quad(p(0, 1, 1), p(1, 1, 1), p(1, 1, 0), p(0, 1, 0), [0, 1, 0]);
    if (!less.includes('z')) this.quad(p(1, 0, 0), p(0, 0, 0), p(0, 1, 0), p(1, 1, 0), [0, 0, -1]);
    if (!less.includes('Z')) this.quad(p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1), [0, 0, 1]);
  }
  // a pipe or a member from a to b, of a radius at each end
  tube(a, b, r0, r1 = r0, sides = 6, caps = false) {
    const w = unit(sub(b, a)), u = unit(cross(w, Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), v = cross(w, u), first = this.at.length / 3;
    for (let i = 0; i <= sides; i++) {
      const t = (2 * Math.PI * i) / sides, n = add(u.map((x) => x * Math.cos(t)), v, Math.sin(t));
      this.corner(add(a, n, r0), n); this.corner(add(b, n, r1), n);
      if (i < sides) { const k = first + 2 * i; this.index.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    if (caps) for (const [c, r, n] of [[a, r0, w.map((x) => -x)], [b, r1, w]]) {
      const m = this.corner(c, n);
      for (let i = 0; i <= sides; i++) { const t = (2 * Math.PI * i) / sides; this.corner(add(add(c, u, r * Math.cos(t)), v, r * Math.sin(t)), n); if (i) this.index.push(m, ...(n === w ? [m + i, m + i + 1] : [m + i + 1, m + i])); }
    }
  }
  // a square lattice from a to b: four chords, w0 and w1 apart at its ends, held by rings and crossed braces, bay by bay
  lattice(a, b, w0, w1, bays, chord, brace, up = [0, 1, 0], banded = null) {
    const w = unit(sub(b, a)), u = unit(cross(w, Math.abs(w[0] * up[0] + w[1] * up[1] + w[2] * up[2]) < 0.95 ? up : [1, 0, 0])), v = cross(w, u), S = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    const node = (j, k) => { const t = j / bays, h = (w0 + (w1 - w0) * t) / 2, c = add(a, sub(b, a), t); return add(add(c, u, S[k][0] * h), v, S[k][1] * h); };
    for (let j = 0; j < bays; j++) {
      if (banded) this.ink(banded[Math.floor((j * banded.length * 3) / bays) % banded.length]);
      for (let k = 0; k < 4; k++) {
        const q = (k + 1) % 4;
        this.tube(node(j, k), node(j + 1, k), chord, chord, 5);
        this.tube(node(j + 1, k), node(j + 1, q), brace, brace, 4);
        this.tube(node(j, k), node(j + 1, q), brace, brace, 4);
        this.tube(node(j, q), node(j + 1, k), brace, brace, 4);
      }
    }
  }
  // a handrail along a line of points, level or up a stair
  rail(points, high = 1.1) {
    for (let i = 0; i + 1 < points.length; i++) {
      const a = points[i], b = points[i + 1], n = Math.max(1, Math.round(len(sub(b, a)) / 3)), up = [0, high, 0];
      for (const h of [1, 0.5]) this.tube(add(a, up, h), add(b, up, h), 0.035, 0.035, 3);
      for (let k = i ? 1 : 0; k <= n; k++) { const p = add(a, sub(b, a), k / n); this.tube(p, add(p, up), 0.04, 0.04, 3); }
    }
  }
}

// A number 0 to 1 from two whole ones, the same everywhere.
export const any = (i, j) => { let h = (Math.imul(i + 11, 0x8da6b343) ^ Math.imul(j + 7, 0xd8163841)) >>> 0; h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0; return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };

// ---- the platform --------------------------------------------------------------------------------------------------

/** The platform whole, or as the great wave leaves it: { at, way, tint, stuff, index } as plain arrays. fine: 0 plain, 1 with its rails and pipes, 2 all. */
export function platform(boxes, { gone = false, fine = 1 } = {}) {
  const S = new Shape(), of = (kind) => boxes.filter((b) => b.kind === kind), mid = (b) => [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2];
  // the legs: painted over the splash, rusted through it, and grown over below; under the water the braces that tie them
  const legs = of(KIND.leg), r = 2.1;
  legs.forEach((b, i) => {
    const [x, z] = mid(b), top = gone ? Math.min(b.y1, 14 + 9 * any(i, 1)) : b.y1, lean = gone ? [0.5 * any(i, 2), 0.5 * (any(i, 3) - 0.5)] : [0, 0], at = (y) => [x + lean[0] * Math.max(0, y + 60) / 80, y, z + lean[1] * Math.max(0, y + 60) / 80];
    S.ink(YELLOW).tube(at(6.5), at(Math.min(top, 11)), r, r, 18);
    S.ink(PALE).tube(at(11), at(top), r, r, 18, gone);
    S.ink(RUST).tube(at(2.4), at(6.5), r, r, 18);
    S.ink(DARK, STUFF.growth).tube(at(-22), at(2.4), r + 0.12, r + 0.05, 18);
    S.ink(DARK, STUFF.growth).tube(at(-60), at(-22), r + 0.15, r + 0.12, 10);
    if (fine) {   // a ladder and a landing for boats
      const s = z > 0 ? 1 : -1;
      S.ink(RUST);
      for (const d of [-0.3, 0.3]) S.tube([x + d, -3, z + s * (r + 0.35)], [x + d, 13, z + s * (r + 0.35)], 0.06, 0.06, 4);
      for (let y = -2.6; y < 13; y += fine > 1 ? 0.4 : 0.8) S.tube([x - 0.3, y, z + s * (r + 0.35)], [x + 0.3, y, z + s * (r + 0.35)], 0.03, 0.03, 3);
    }
  });
  const rows = [...new Set(legs.map((b) => mid(b)[0]))].sort((a, b) => a - b), sides = [...new Set(legs.map((b) => mid(b)[1]))].sort((a, b) => a - b);
  S.ink(DARK, STUFF.growth);
  const levels = [-7.5, -22, -40];
  for (const y of levels) {
    for (const z of sides) for (let i = 0; i + 1 < rows.length; i++) S.tube([rows[i], y, z], [rows[i + 1], y, z], 0.62, 0.62, 9);
    for (const x of rows) S.tube([x, y, sides[0]], [x, y, sides[1]], 0.62, 0.62, 9);
  }
  for (let l = 0; l + 1 < levels.length; l++) {
    const [y0, y1] = [levels[l + 1], levels[l]];
    for (const x of rows) { S.tube([x, y0, sides[0]], [x, y1, sides[1]], 0.5, 0.5, 8); S.tube([x, y0, sides[1]], [x, y1, sides[0]], 0.5, 0.5, 8); }
    for (const z of sides) for (let i = 0; i + 1 < rows.length; i++) { S.tube([rows[i], y0, z], [rows[i + 1], y1, z], 0.5, 0.5, 8); S.tube([rows[i + 1], y0, z], [rows[i], y1, z], 0.5, 0.5, 8); }
  }
  if (gone) {   // one deck, swept bare, its edge bent, and what is left standing on it
    for (const b of of(KIND.left)) {
      S.ink(RUST, STUFF.deck).box(b.x0, b.x1, b.y0 + 2.6, b.y1 - 0.4, b.z0, b.z1);
      S.ink(DARK);
      for (let x = b.x0 + 3; x < b.x1; x += 8) S.box(x - 0.3, x + 0.3, b.y0, b.y0 + 2.6, b.z0, b.z1);
      S.ink(RUST);
      for (let i = 0; i < 26; i++) { const x = b.x0 + (b.x1 - b.x0) * any(i, 5), z = b.z0 + (b.z1 - b.z0) * any(i, 6), h = 0.6 + 2.6 * any(i, 7) ** 2; S.tube([x, b.y1 - 0.4, z], [x + h * 0.6, b.y1 - 0.4 + h, z + (any(i, 8) - 0.5) * h], 0.16, 0.12, 5, true); }
    }
    return S;
  }
  // the landing deck: its plate, the trusses under it, and what holds it to the quarters
  for (const b of of(KIND.landing)) {
    S.ink(GREEN, STUFF.landing).box(b.x0, b.x1, b.y1 - 0.5, b.y1, b.z0, b.z1, 'y');
    S.ink(DARK, STUFF.deck).box(b.x0, b.x1, b.y1 - 0.5, b.y1 - 0.45, b.z0, b.z1, 'xXYzZ');
    S.ink(PALE);
    for (let z = b.z0 + 4; z < b.z1; z += 8) {   // the trusses
      S.box(b.x0 + 0.5, b.x1, b.y1 - 0.95, b.y1 - 0.5, z - 0.2, z + 0.2, 'Y');
      S.box(b.x0 + 0.5, b.x1, b.y0, b.y0 + 0.4, z - 0.2, z + 0.2);
      if (fine) for (let x = b.x0 + 4, k = 0; x + 4 <= b.x1 + 0.1; x += 4, k++) S.tube([x, k % 2 ? b.y0 + 0.2 : b.y1 - 0.7, z], [x + 4, k % 2 ? b.y1 - 0.7 : b.y0 + 0.2, z], 0.13, 0.13, 4);
    }
    for (const x of [b.x0 + 0.7, -66, -40, b.x1 - 0.7]) S.box(x - 0.3, x + 0.3, b.y0, b.y0 + 0.7, b.z0 + 0.5, b.z1 - 0.5);
    S.ink(YELLOW).box(b.x0, b.x1, b.y1, b.y1 + 0.12, b.z0, b.z0 + 0.25, 'y');
    S.box(b.x0, b.x1, b.y1, b.y1 + 0.12, b.z1 - 0.25, b.z1, 'y');
    S.box(b.x0, b.x0 + 0.25, b.y1, b.y1 + 0.12, b.z0, b.z1, 'y');
  }
  // the decks: a floor, a roof, and between them the machinery one sees past the posts
  const [main, ...upper] = of(KIND.decks), floor = main.y0 + 1.2, roof = main.y1 - 0.9;
  S.ink(DARK, STUFF.deck).box(main.x0, main.x1, main.y0 + 0.8, floor, main.z0, main.z1);
  S.ink(GREY, STUFF.deck).box(main.x0, main.x1, roof, main.y1, main.z0, main.z1);
  S.ink(PALE);
  for (let x = main.x0 + 1; x < main.x1; x += 6.5) { S.box(x - 0.3, x + 0.3, main.y0, main.y0 + 0.8, main.z0, main.z1, 'Y'); S.box(x - 0.25, x + 0.25, roof - 0.6, roof, main.z0, main.z1, 'Y'); }
  for (let z = main.z0 + 1; z < main.z1; z += 10) S.box(main.x0, main.x1, main.y0 - 0.001, main.y0 + 0.7, z - 0.3, z + 0.3, 'Y');
  for (const z of [main.z0 + 0.35, main.z1 - 0.35]) {
    const n = 8;
    for (let i = 0; i <= n; i++) { const x = main.x0 + 0.4 + ((main.x1 - main.x0 - 0.8) * i) / n; S.tube([x, floor, z], [x, roof, z], 0.32, 0.32, 8); if (i < n && i % 2) { const q = x + (main.x1 - main.x0 - 0.8) / n; S.tube([x, floor, z], [q, roof, z], 0.17, 0.17, 5); S.tube([q, floor, z], [x, roof, z], 0.17, 0.17, 5); } }
  }
  for (const x of [main.x0 + 0.35, main.x1 - 0.35]) for (let i = 0; i <= 6; i++) { const z = main.z0 + 0.4 + ((main.z1 - main.z0 - 0.8) * i) / 6; S.tube([x, floor, z], [x, roof, z], 0.32, 0.32, 8); }
  // the machinery: cabins, vessels lying and standing, by a throw of the dice that never changes
  for (let i = 0; i < 7; i++) for (let j = 0; j < 6; j++) {
    const x = main.x0 + 4.2 + i * 7.6, z = main.z0 + 5 + j * 8.4, k = any(i, j), h = 3.2 + 5.6 * any(i + 9, j), tone = 0.75 + 0.5 * any(i, j + 9);
    if (k < 0.5) { S.ink((k < 0.13 ? ORANGE : k < 0.26 ? GREEN : k < 0.4 ? WHITE : GREY).map((v) => v * tone)); S.box(x - 2.6, x + 2.6, floor, floor + h, z - 3, z + 3, 'y'); }
    else if (k < 0.72) { S.ink(PALE.map((v) => v * tone)); S.tube([x, floor + 2.2, z - 3.4], [x, floor + 2.2, z + 3.4], 1.7, 1.7, 14, true); S.ink(DARK).box(x - 1.2, x + 1.2, floor, floor + 1, z - 2.6, z - 2); S.box(x - 1.2, x + 1.2, floor, floor + 1, z + 2, z + 2.6); }
    else if (k < 0.9) { S.ink(WHITE.map((v) => v * tone)); S.tube([x, floor, z], [x, floor + Math.min(8.4, h + 1.5), z], 1.25, 1.25, 14, true); }
    if (fine) { S.ink(any(i, j + 30) < 0.5 ? YELLOW : GREY); const y = roof - 1 - 1.4 * any(i, j + 31), run = any(i + 3, j + 32) < 0.5; for (let p = 0; p < 3; p++) S.tube(run ? [x - 3.8, y, z - 1 + p * 0.55] : [x - 1 + p * 0.55, y, z - 4.2], run ? [x + 3.8, y, z - 1 + p * 0.55] : [x - 1 + p * 0.55, y, z + 4.2], 0.17, 0.17, 6); }
  }
  for (const [i, b] of upper.entries()) {
    S.ink(i ? [0.10, 0.17, 0.24] : WHITE, STUFF.wall).box(b.x0, b.x1, b.y0, b.y1, b.z0, b.z1, 'y');
    S.ink(DARK).box(b.x0 + 1, b.x0 + 3, b.y1 - 0.02, b.y1, b.z0 + 2, b.z0 + 4, 'y');
  }
  if (fine) {   // rails round the upper deck, and pipes up on it
    S.ink(YELLOW);
    const y = main.y1, e = 0.2;
    S.rail([[-2.4, y, main.z0 + e], [main.x1 - e, y, main.z0 + e], [main.x1 - e, y, main.z1 - e], [-2.4, y, main.z1 - e]]);
    S.ink(GREY);
    for (let p = 0; p < 6; p++) S.tube([-2.9, y + 0.6, -14 + p * 0.7], [24, y + 0.6, -14 + p * 0.7], 0.2, 0.2, 7);
    S.ink(RED).tube([4, y, 18], [4, y + 6.5, 18], 1.5, 1.5, 14, true);
    S.ink(WHITE).tube([10, y, 19], [10, y + 5, 19], 1.8, 1.8, 14, true);
    S.ink(WHITE).tube([16, y, 19], [16, y + 5, 19], 1.8, 1.8, 14, true);
    S.ink(ORANGE).box(2, 8, y, y + 2.6, -24, -21.6, 'y');
    S.ink([0.05, 0.12, 0.2]).box(9, 15, y, y + 2.6, -24, -21.6, 'y');
    S.ink(RUST).box(2, 8, y + 2.6, y + 5.2, -24, -21.6, 'y');
  }
  // the quarters: a white house of four floors, its boats at its sides, its stairs down to the landing deck
  for (const b of of(KIND.quarters)) {
    const z0 = b.z0 + 4.2, z1 = b.z1 - 4.2, y = b.y1 - 1.3;
    S.ink(WHITE, STUFF.wall).box(b.x0 + 1.5, b.x1 - 0.5, b.y0, y, z0, z1, 'y');
    S.ink(GREY, STUFF.deck).box(b.x0 + 1.2, b.x1 - 0.2, y, y + 0.25, z0 - 0.3, z1 + 0.3, 'y');
    if (fine) {
      S.ink(YELLOW).rail([[b.x0 + 1.4, y + 0.25, z0], [b.x1 - 0.4, y + 0.25, z0], [b.x1 - 0.4, y + 0.25, z1], [b.x0 + 1.4, y + 0.25, z1], [b.x0 + 1.4, y + 0.25, z0]], 1);
      // a gallery on the landing deck's side, a floor over it, and a stair at either end
      S.ink(GREY).box(b.x0, b.x0 + 1.5, 43.9, 44.05, z0, z1);
      S.ink(YELLOW).rail([[b.x0 + 0.1, 44.05, z0], [b.x0 + 0.1, 44.05, z1]], 1);
    }
    for (const [z, s] of [[z0, -1], [z1, 1]]) {
      S.ink(ORANGE, STUFF.boat);
      S.tube([b.x0 + 4.4, 38.4, z + s * 2.1], [b.x1 - 4.4, 38.4, z + s * 2.1], 1.45, 1.45, 12);
      S.tube([b.x1 - 4.4, 38.4, z + s * 2.1], [b.x1 - 2.6, 38.6, z + s * 2.1], 1.45, 0.3, 12, true);
      S.tube([b.x0 + 4.4, 38.4, z + s * 2.1], [b.x0 + 2.6, 38.6, z + s * 2.1], 1.45, 0.3, 12, true);
      S.ink(WHITE);
      for (const x of [b.x0 + 5, b.x1 - 5]) { S.tube([x, 41.5, z], [x, 41.5, z + s * 2.2], 0.16, 0.16, 5); S.tube([x, 41.5, z + s * 2.2], [x, 39.8, z + s * 2.1], 0.05, 0.05, 3); }
    }
    // dishes and a mast on the roof
    S.ink(WHITE);
    for (const [x, z, s] of [[-7, -12, 1.25], [-11, 9, 0.9]]) { S.tube([x, y, z], [x, y + 0.6, z], 0.35, 0.3, 8); for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 8, c = ((k + 1) * Math.PI) / 8; S.tube([x, y + 0.6 + s * Math.sin(a) * 0.55, z], [x, y + 0.6 + s * Math.sin(c) * 0.55, z], s * 0.62 * Math.cos(a), s * 0.62 * Math.cos(c), 12); } }
  }
  // the derrick, in bands, with its floor and the block that hangs in it
  const [low, high] = of(KIND.derrick), [dx, dz] = mid(low);
  S.ink(GREY).box(low.x0, low.x1, low.y0 + 5.2, low.y0 + 6, low.z0, low.z1);
  for (const x of [low.x0 + 0.5, low.x1 - 0.5]) for (const z of [low.z0 + 0.5, low.z1 - 0.5]) S.box(x - 0.5, x + 0.5, low.y0, low.y0 + 5.2, z - 0.5, z + 0.5, 'yY');
  S.ink(WHITE, STUFF.wall).box(low.x0 + 0.6, low.x1 - 0.6, low.y0 + 6, low.y0 + 11, low.z0 + 0.6, low.z1 - 0.6, 'yY');
  const wide = low.x1 - low.x0 - 0.8, thin = high.x1 - high.x0 - 0.8;
  S.lattice([dx, low.y0 + 6, dz], [dx, low.y1, dz], wide, thin, fine > 1 ? 6 : 5, 0.3, 0.13, [1, 0, 0], [RED, WHITE]);
  S.lattice([dx, high.y0, dz], [dx, high.y1 - 2.4, dz], thin, 3.4, fine > 1 ? 7 : 6, 0.24, 0.11, [1, 0, 0], [WHITE, RED]);
  S.ink(YELLOW).box(dx - 1.9, dx + 1.9, high.y1 - 2.4, high.y1 - 1.2, dz - 1.9, dz + 1.9);
  S.box(dx - 0.8, dx + 0.8, 70, 73, dz - 0.6, dz + 0.6);
  S.ink(DARK);
  for (const d of [-0.5, 0.5]) S.tube([dx + d, 73, dz], [dx + d, high.y1 - 2.4, dz], 0.05, 0.05, 3);
  // the crane
  const [post, cab, ...boom] = of(KIND.crane), [cx, cz] = mid(post);
  S.ink(PALE).tube([cx, post.y0, cz], [cx, post.y1, cz], 2.2, 2, 16);
  S.ink(YELLOW).tube([cx, post.y1 - 0.6, cz], [cx, post.y1 + 0.3, cz], 2.4, 2.4, 16, true);
  S.ink(YELLOW, STUFF.wall).box(cab.x0, cab.x1 - 3, cab.y0 + 0.3, cab.y1 - 2, cab.z0 + 0.5, cab.z1 - 0.5);
  S.box(cab.x1 - 3, cab.x1, cab.y0 + 0.3, cab.y0 + 3.2, cab.z1 - 3, cab.z1);
  S.ink(YELLOW);
  const tip = boom[boom.length - 1], foot = [cab.x1 - 1.6, cab.y1 - 1.2, cz], end = [tip.x1 - 0.8, tip.y1 - 1.6, cz], top = [cab.x0 + 1.4, cab.y1 + 0.1, cz];
  S.lattice(foot, end, 1.9, 1.1, 14, 0.13, 0.06);
  for (const z of [-1.4, 1.4]) S.tube([cab.x0 + 1, cab.y1 - 2, cz + z], top, 0.16, 0.16, 5);
  S.ink(DARK);
  for (const z of [-0.5, 0.5]) S.tube([top[0], top[1], cz + z], [end[0], end[1] + 0.5, cz + z], 0.045, 0.045, 3);
  S.tube(end, [end[0], end[1] - 6.5, cz], 0.05, 0.05, 3);
  S.ink(RED).box(end[0] - 0.5, end[0] + 0.5, end[1] - 8, end[1] - 6.5, cz - 0.4, cz + 0.4);
  // the flare's boom
  const flare = of(KIND.flare), f0 = flare[0], f1 = flare[flare.length - 1], fx = mid(f0)[0], a = [fx, f0.y0 + 1.6, f0.z0 + 0.6], b = [fx, f1.y1 - 2.6, f1.z1 - 1];
  S.ink(PALE).lattice(a, b, 2.6, 1.3, 13, 0.15, 0.07);
  S.ink(GREY).tube(a, b, 0.3, 0.3, 8);
  S.ink(DARK).tube(b, add(b, [0, 1.5, 0.5]), 0.45, 0.6, 10, true);
  // stairs from the quarters' side down to the decks under the landing deck, outside the legs
  if (fine > 1) for (const s of [-1, 1]) { S.ink(YELLOW); const from = [-19, 40, s * 26.5], to = [-31, 33.6, s * 26.5]; for (const z of [-0.5, 0.5]) S.tube(add(from, [0, -0.6, z]), add(to, [0, 0, z]), 0.09, 0.09, 4); }
  return S;
}

/** Where the flare burns: its mouth, and the way it points. */
export function flareAt(boxes) { const f = boxes.filter((b) => b.kind === KIND.flare).pop(); return { at: [(f.x0 + f.x1) / 2, f.y1 - 1, f.z1 - 0.5], way: [0.05, 0.86, 0.5] }; }

/** The lamps: { p, colour, run, size } as lamps.js has them. night: those that are only lit in the dark come too. */
export function rigLamps(boxes) {
  const out = [], put = (p, colour, size = 5, run = -1) => out.push({ p, colour, run, size });
  const land = boxes.find((b) => b.kind === KIND.landing), main = boxes.find((b) => b.kind === KIND.decks), house = boxes.find((b) => b.kind === KIND.quarters), top = boxes.filter((b) => b.kind === KIND.derrick).pop(), tip = boxes.filter((b) => b.kind === KIND.crane).pop();
  const green = [0.12, 1, 0.42], warm = [1, 0.74, 0.42], white = [1, 0.93, 0.8], red = [1, 0.06, 0.03];
  for (let i = 0; i < 28; i++) { const t = (i / 28) * 4, s = Math.floor(t), k = (t - s) * 2 - 1, h = RIG.side / 2 - 0.4, [x, z] = [[k, -1], [1, k], [-k, 1], [-1, -k]][s]; put([land.x0 + RIG.side / 2 + x * h, land.y1 + 0.35, z * h], green, 4, i / 28); }
  for (const z of [-20, -7, 7, 20]) put([house.x0 + 0.9, house.y1 - 2, z], white, 9);
  for (let i = 0; i < 5; i++) for (const z of [main.z0 + 0.3, main.z1 - 0.3]) { put([main.x0 + 5 + i * 11, main.y1 - 1.6, z], warm, 6); put([main.x0 + 10 + i * 10, main.y0 + 3.2, z], warm, 5); }
  for (let i = 0; i < 5; i++) put([main.x1 - 0.3, main.y1 - 1.6, main.z0 + 6 + i * 10], warm, 6);
  put([(top.x0 + top.x1) / 2, top.y1 - 0.8, 0], red, 9);
  for (const y of [48, 63, 78]) put([(top.x0 + top.x1) / 2, y, 2.6], white, 6);
  put([tip.x1 - 0.8, tip.y1 - 0.9, (tip.z0 + tip.z1) / 2], red, 8);
  return out;
}

/** How much of the sky each corner sees past the boxes, 0 to 1: rays over the half of it its face looks to, some cut short by a box. */
export function skySeen(shape, boxes, rays = 14, reach = 34) {
  const n = shape.at.length / 3, out = new Float32Array(n), dirs = [], seen = new Map();
  for (let k = 0; k < rays; k++) { const z = 1 - (2 * k + 1) / rays / 2, a = k * 2.399963, q = Math.sqrt(1 - z * z); dirs.push([q * Math.cos(a), z, q * Math.sin(a)]); }
  const list = boxes.filter((b) => b.kind !== KIND.derrick && b.kind !== KIND.crane && b.kind !== KIND.flare && b.kind !== KIND.left);
  for (let i = 0; i < n; i++) {
    const p = shape.at.slice(i * 3, i * 3 + 3), w = shape.way.slice(i * 3, i * 3 + 3), key = `${p.map((v) => Math.round(v))},${w.map((v) => Math.round(v * 2))}`;
    if (seen.has(key)) { out[i] = seen.get(key); continue; }
    const u = unit(cross(w, Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), v = cross(w, u);
    let sum = 0, all = 0;
    for (const d of dirs) {
      const dir = [0, 1, 2].map((c) => u[c] * d[0] + w[c] * d[1] + v[c] * d[2]), weigh = d[1] * (0.35 + 0.65 * Math.max(0, dir[1] + 0.25)), o = add(p, w, 0.3);
      let far = reach;
      for (const b of list) {
        let t0 = 0, t1 = far;
        for (const [c, lo, hi] of [[0, b.x0, b.x1], [1, b.y0, b.y1], [2, b.z0, b.z1]]) {
          if (Math.abs(dir[c]) < 1e-6) { if (o[c] < lo || o[c] > hi) t1 = -1; continue; }
          const a = (lo - o[c]) / dir[c], e = (hi - o[c]) / dir[c];
          t0 = Math.max(t0, Math.min(a, e)); t1 = Math.min(t1, Math.max(a, e));
        }
        if (t0 < t1 && t0 > 0) far = t0;   // from inside a box, where its machinery stands, that box hides nothing
      }
      sum += weigh * Math.min(1, far / reach) ** 0.7; all += weigh;
    }
    out[i] = sum / all;
    seen.set(key, out[i]);
  }
  return out;
}
