// walk-yard-parts.js — what stands on the open Ring's deck beside the pads, as shapes: the hangar with its bench, shelves and
// crates, the lattice mast with its ladder and gratings, and the walls along the deck's ends with their gates. Everything a
// walker can walk into is built from the walk core's own boxes (oc_walk_boxes), so that what stops them is what they see;
// the rest is overhead, or flat on a wall, nearer to it than a body comes. No three.js here: walk-yard.js draws it. MIT.
//
// Places are the floor's: s metres round from spoke 0 spinward, c along the axis, h up. A part keeps its corners about a
// place of its own, x spinward, y up and z along the axis there, on the floor's true curve.

import { RING } from './core.js';
import { rng } from './paint.js';
import { dots } from './terminal-type.js';
import { BOX, WALK } from './walk-core.js';

const RF = RING.floor;

// What a surface is made of: walk-yard.js's shader has a way of painting each.
export const STUFF = { cladding: 0, steel: 1, hall: 2, wood: 3, goods: 4, lamp: 5, grating: 6, stone: 7, paint: 8, roof: 9, rubber: 10, glazing: 11 };

const PALE = [0.62, 0.64, 0.64], DEEP = [0.07, 0.13, 0.17], YELLOW = [0.72, 0.42, 0.03], RED = [0.5, 0.06, 0.035], WHITE = [0.72, 0.72, 0.7];
const STEEL = [0.36, 0.38, 0.39], DARK = [0.045, 0.047, 0.05], WARM = [1, 0.72, 0.42], COOL = [0.86, 0.95, 1];

export class Part {
  constructor(name, s, c) {
    Object.assign(this, { name, s, c, at: [], normal: [], uv: [], look: [], tint: [], index: [] });
    this.n = 0;
  }

  // A place on the floor in the part's own axes
  local(s, c, h) {
    const a = (s - this.s) / RF, r = RF - h;
    return [r * Math.sin(a), RF - r * Math.cos(a), c - this.c];
  }

  vertex(p, n, u, v, { stuff, tint, own = 0, inside = 0 }, ao) {
    this.at.push(p[0], p[1], p[2]);
    this.normal.push(n[0], n[1], n[2]);
    this.uv.push(u, v);
    this.look.push(stuff, ao, own, inside);
    this.tint.push(tint[0], tint[1], tint[2]);
    return this.n++;
  }

  // A flat face from the place o, u along one side of it and v along the other (each [s, c, h], m), facing u x v; seen from
  // its front its corners go anticlockwise. Long ones are cut, to lie on the floor's curve. look.ao: how much of the light
  // about reaches it, one number or [at v's start, at v's end].
  face(o, u, v, look) {
    const lu = Math.hypot(...u), lv = Math.hypot(...v), nu = Math.max(1, Math.ceil(Math.abs(u[0]) / 6)), nv = Math.max(1, Math.ceil(Math.abs(v[0]) / 6));
    const ao = Array.isArray(look.ao) ? look.ao : [look.ao ?? 1, look.ao ?? 1], place = (i, j) => [0, 1, 2].map((k) => o[k] + (u[k] * i) / nu + (v[k] * j) / nv);
    const along = (p, d, l) => ((p[0] - this.s) * d[0] + (p[1] - this.c) * d[1] + p[2] * d[2]) / l;
    const first = this.n;
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        const p = place(i, j), e = 1e-3, q = this.local(...p);
        const a = this.local(p[0] + u[0] * e, p[1] + u[1] * e, p[2] + u[2] * e), b = this.local(p[0] + v[0] * e, p[1] + v[1] * e, p[2] + v[2] * e);
        const U = a.map((x, k) => x - q[k]), V = b.map((x, k) => x - q[k]), n = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]], l = Math.hypot(...n) || 1;
        this.vertex(q, n.map((x) => x / l), along(p, u, lu), along(p, v, lv), look, ao[0] + ((ao[1] - ao[0]) * j) / nv);
      }
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = first + j * (nu + 1) + i, c = a + nu + 1; this.index.push(a, a + 1, c + 1, a, c + 1, c); }
  }

  // A box. sides: which of its faces, by the way each looks: s S (antispinward, spinward), c C, d u (down, up)
  box(s0, s1, c0, c1, h0, h1, look, sides = 'sScCu') {
    const S = s1 - s0, C = c1 - c0, H = h1 - h0;
    if (sides.includes('s')) this.face([s0, c0, h0], [0, C, 0], [0, 0, H], look);
    if (sides.includes('S')) this.face([s1, c1, h0], [0, -C, 0], [0, 0, H], look);
    if (sides.includes('c')) this.face([s1, c0, h0], [-S, 0, 0], [0, 0, H], look);
    if (sides.includes('C')) this.face([s0, c1, h0], [S, 0, 0], [0, 0, H], look);
    const flat = { ...look, ao: Array.isArray(look.ao) ? look.ao[1] : look.ao };
    if (sides.includes('u')) this.face([s0, c0, h1], [0, C, 0], [S, 0, 0], flat);
    if (sides.includes('d')) this.face([s0, c0, h0], [S, 0, 0], [0, C, 0], { ...look, ao: Array.isArray(look.ao) ? look.ao[0] : look.ao });
  }

  // A round member from one place to another; with four sides, a square one
  tube(p, q, r, look, sides = 6) {
    const a = this.local(...p), b = this.local(...q), d = b.map((x, k) => x - a[k]), l = Math.hypot(...d) || 1, t = d.map((x) => x / l);
    const w = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], e = [t[1] * w[2] - t[2] * w[1], t[2] * w[0] - t[0] * w[2], t[0] * w[1] - t[1] * w[0]], m = Math.hypot(...e);
    const x = e.map((k) => k / m), y = [t[1] * x[2] - t[2] * x[1], t[2] * x[0] - t[0] * x[2], t[0] * x[1] - t[1] * x[0]], ao = Array.isArray(look.ao) ? look.ao : [look.ao ?? 1, look.ao ?? 1];
    const flat = sides === 4, first = this.n, turn = flat ? Math.PI / 4 : 0;
    for (let k = 0; k < sides; k++) {
      for (const f of [0, 1]) {
        const g = ((k + f) / sides) * 2 * Math.PI + turn, h = flat ? ((k + 0.5) / sides) * 2 * Math.PI + turn : g;
        const n = x.map((v, i) => v * Math.cos(h) + y[i] * Math.sin(h)), o = x.map((v, i) => (v * Math.cos(g) + y[i] * Math.sin(g)) * r);
        this.vertex(a.map((v, i) => v + o[i]), n, ((k + f) / sides) * 2 * Math.PI * r, 0, look, ao[0]);
        this.vertex(b.map((v, i) => v + o[i]), n, ((k + f) / sides) * 2 * Math.PI * r, l, look, ao[1]);
      }
      const i = first + k * 4;
      this.index.push(i, i + 1, i + 3, i, i + 3, i + 2);
    }
  }

  // Words in the dot type, `size` m from the top of a letter to its foot, from the place o at their foot's left, across
  // along u and up along v (unit, [s, c, h]); each run of dots one strip. Returns how long they are, m.
  letters(text, o, u, v, size, look) {
    const d = size / 7, rows = [];
    dots(text, 0, 0, (x, y) => { (rows[y] ||= []).push(x); });
    rows.forEach((row, y) => {
      row.sort((a, b) => a - b);
      for (let i = 0; i < row.length;) {
        let j = i;
        while (j + 1 < row.length && row[j + 1] === row[j] + 1) j++;
        const from = o.map((k, a) => k + u[a] * row[i] * d + v[a] * (6 - y) * d);
        this.face(from, u.map((k) => k * (row[j] - row[i] + 1) * d), v.map((k) => k * d * 1.001), look);
        i = j + 1;
      }
    });
    return String(text).length * 6 * d - d;
  }
}
export const wordsLong = (text, size) => (String(text).length * 6 - 1) * (size / 7);

// ---- the hangar ----------------------------------------------------------------------------------

const S0 = WALK.hangarS0, S1 = WALK.hangarS1, C0 = WALK.hangarC0, C1 = WALK.hangarC1, TALL = WALK.hangarTall, THICK = WALK.hangarWall;
export const HALL = {
  s: (S0 + S1) / 2, c: (C0 + C1) / 2, long: S1 - S0, wide: C1 - C0, tall: TALL,
  mouth: C1 - C0 - 8, high: TALL - 2,              // the way in: its width and its height
  crown: 2.4,                                      // m the roof's vault rises over the walls (chosen)
  lampsH: 10.5, lampsC: 16, lamp: 1.6, every: 4,   // the strip lights: how high, a row down the middle and one so far to each side; how long; from one to the next
  bench: [WALK.screenS - 0.12, WALK.screenC, 1.93],   // the lamp over the hangar's screen: s, c, h
};
const roofAt = (c) => TALL + HALL.crown * (1 - ((c - HALL.c) / (HALL.wide / 2)) ** 2);

export function hangar(boxes) {
  const P = new Part('hangar', HALL.s, HALL.c), r = rng(907), inC0 = C0 + THICK, inC1 = C1 - THICK, inS0 = S0 + THICK, inS1 = S1 - THICK;
  const clad = { stuff: STUFF.cladding, tint: PALE, ao: [0.75, 1] }, lining = { stuff: STUFF.cladding, tint: [0.56, 0.57, 0.55], ao: [0.7, 0.95], own: 1, inside: 1 };
  const m0 = C0 + 4, m1 = C1 - 4, lip = TALL - 2;
  // its outside: back, sides, the mouth's posts and lintel, the gables up to the vault
  P.face([S0, C0, 0], [0, HALL.wide, 0], [0, 0, TALL], clad);
  P.face([S1, C0, 0], [-HALL.long, 0, 0], [0, 0, TALL], clad);
  P.face([S0, C1, 0], [HALL.long, 0, 0], [0, 0, TALL], clad);
  P.face([S1, m0, 0], [0, C0 - m0, 0], [0, 0, TALL], clad);
  P.face([S1, C1, 0], [0, m1 - C1, 0], [0, 0, TALL], clad);
  P.face([S1, m1, lip], [0, m0 - m1, 0], [0, 0, 2], { ...clad, tint: DEEP, ao: 1 });
  // its inside
  P.face([inS0, inC1, 0], [0, inC0 - inC1, 0], [0, 0, TALL], lining);
  P.face([inS0, inC0, 0], [inS1 - inS0, 0, 0], [0, 0, TALL + 0.3], lining);
  P.face([inS1, inC1, 0], [inS0 - inS1, 0, 0], [0, 0, TALL + 0.3], lining);
  // (up past the walls' tops, to where the vault is over them)
  P.face([inS1, inC0, 0], [0, m0 - inC0, 0], [0, 0, TALL], lining);
  P.face([inS1, m1, 0], [0, inC1 - m1, 0], [0, 0, TALL], lining);
  P.face([inS1, m0, lip], [0, m1 - m0, 0], [0, 0, 2], lining);
  // the mouth's edges, striped, and what they frame
  const stripe = { stuff: STUFF.paint, tint: YELLOW, own: 1, ao: 1 };
  P.face([inS1, m0, 0], [THICK, 0, 0], [0, 0, lip], stripe);
  P.face([S1, m1, 0], [-THICK, 0, 0], [0, 0, lip], stripe);
  P.face([inS1, m0, lip], [THICK, 0, 0], [0, m1 - m0, 0], { ...stripe, ao: 0.8 });
  // the vault: out, in, and the gables under it at each end
  const N = 16, cs = Array.from({ length: N + 1 }, (_, i) => C0 + (HALL.wide * i) / N), over = 0.7;
  for (let i = 0; i < N; i++) {
    const a = cs[i], b = cs[i + 1], ha = roofAt(a), hb = roofAt(b), w = b - a;
    P.face([S0 - over, a, ha + 0.3], [0, w, hb - ha], [HALL.long + 2 * over, 0, 0], { stuff: STUFF.roof, tint: [0.3, 0.36, 0.38], ao: 1 });
    P.face([S0 - over, a, ha + 0.02], [HALL.long + 2 * over, 0, 0], [0, w, hb - ha], { stuff: STUFF.roof, tint: [0.42, 0.43, 0.42], ao: 0.8, own: 1, inside: 1 });
    for (const [s, dir] of [[S1 + over, 1], [S0 - over, -1]]) {   // the vault's rim, end on
      const [p, q, hp, hq] = dir > 0 ? [b, a, hb, ha] : [a, b, ha, hb];
      P.face([s, p, hp + 0.02], [0, q - p, hq - hp], [0, 0, 0.28], { stuff: STUFF.paint, tint: DEEP, ao: 1 });
    }
    for (const [s, dir, k] of [[S1, 1, clad], [S0, -1, clad], [inS1, -1, lining], [inS0, 1, lining]]) {
      const [p, q, hp, hq] = dir > 0 ? [b, a, hb, ha] : [a, b, ha, hb];
      if (Math.max(hp, hq) - TALL < 1e-6) continue;
      // two strips to a gable's piece: under the lower edge, square; over it the slope is the vault's and is hidden by it
      P.face([s, p, TALL], [0, q - p, 0], [0, 0, Math.max(hp, hq) - TALL + 0.02], { ...k, ao: 0.95 });
    }
  }
  // words over the mouth, along the sides, and on the roof for whoever looks down
  const paint = { stuff: STUFF.paint, tint: WHITE, ao: 1 }, dark = { stuff: STUFF.paint, tint: DEEP, ao: 0.95 };
  const word = 'HANGAR 1', big = 1.15, wide = wordsLong(word, big);
  P.letters(word, [S1 + 0.03, HALL.c + wide / 2, lip + 0.42], [0, -1, 0], [0, 0, 1], big, paint);
  P.letters('1', [HALL.s + 1.9, C0 - 0.03, 4], [-1, 0, 0], [0, 0, 1], 5.4, dark);
  P.letters('1', [HALL.s - 1.9, C1 + 0.03, 4], [1, 0, 0], [0, 0, 1], 5.4, dark);
  P.letters('1', [HALL.s - 7, HALL.c - 5, roofAt(HALL.c) + 0.36], [0, 1, 0], [1, 0, 0], 14, paint);

  // the frames: a column on each wall and a truss across, every ten metres
  const steel = { stuff: STUFF.steel, tint: [0.62, 0.63, 0.6], ao: 0.8, inside: 1 };
  for (let s = S0 + 5; s < S1; s += 10) {
    P.box(s - 0.11, s + 0.11, inC0, inC0 + 0.24, 0, TALL - 0.6, steel, 'sSC');
    P.box(s - 0.11, s + 0.11, inC1 - 0.24, inC1, 0, TALL - 0.6, steel, 'sSc');
    const lo = 10.9, bays = 12, at = (k) => inC0 + ((inC1 - inC0) * k) / bays;
    P.box(s - 0.07, s + 0.07, inC0, inC1, lo - 0.07, lo + 0.07, { ...steel, ao: 0.9 }, 'sSud');
    for (let k = 0; k < bays; k++) {
      const a = at(k), b = at(k + 1), up = k % 2 === 0;
      P.tube([s, a, up ? lo : roofAt(a) - 0.15], [s, b, up ? roofAt(b) - 0.15 : lo], 0.055, steel, 4);
      P.tube([s, a, roofAt(a) - 0.12], [s, b, roofAt(b) - 0.12], 0.08, steel, 4);
    }
  }
  for (const c of [inC0 + 8, HALL.c, inC1 - 8]) P.box(inS0, inS1, c - 0.05, c + 0.05, roofAt(c) - 0.24, roofAt(c) - 0.1, steel, 'cCd');
  // strip lights, hung in three rows
  for (const c of [HALL.c - HALL.lampsC, HALL.c, HALL.c + HALL.lampsC]) {
    for (let s = S0 + 4; s < S1 - 2; s += HALL.every) {
      P.box(s - HALL.lamp / 2, s + HALL.lamp / 2, c - 0.16, c + 0.16, HALL.lampsH, HALL.lampsH + 0.12, { stuff: STUFF.steel, tint: PALE, ao: 0.6, inside: 1 }, 'sScCu');
      P.face([s - HALL.lamp / 2 + 0.03, c - 0.11, HALL.lampsH - 0.01], [HALL.lamp - 0.06, 0, 0], [0, 0.22, 0], { stuff: STUFF.lamp, tint: COOL, ao: 1, inside: 1 });
    }
    P.tube([inS0, c, HALL.lampsH + 0.22], [inS1, c, HALL.lampsH + 0.22], 0.03, { ...steel, tint: STEEL }, 4);
  }
  // the travelling crane, over the mouth's height, with its hook up out of the way
  const cr = S0 + 41, gold = { stuff: STUFF.steel, tint: YELLOW, ao: 0.9, inside: 1 };
  P.box(cr - 0.3, cr - 0.1, inC0 + 0.3, inC1 - 0.3, 9.7, 10.35, gold, 'sSud');
  P.box(cr + 0.5, cr + 0.7, inC0 + 0.3, inC1 - 0.3, 9.7, 10.35, gold, 'sSud');
  for (const c of [inC0, inC1 - 0.3]) P.box(inS0, inS1, c, c + 0.3, 9.4, 9.7, { ...steel, tint: STEEL }, 'cCud');
  P.box(cr - 0.35, cr + 0.75, HALL.c + 7, HALL.c + 8.6, 9.95, 10.75, { ...gold, tint: [0.2, 0.21, 0.22] }, 'sScCd');
  for (const x of [0.12, 0.28]) P.tube([cr + x, HALL.c + 7.8, 9.95], [cr + x, HALL.c + 7.8, 7.2], 0.012, { ...steel, tint: DARK }, 4);
  P.box(cr + 0.05, cr + 0.35, HALL.c + 7.62, HALL.c + 7.98, 6.65, 7.2, gold, 'sScCud');
  P.tube([cr + 0.2, HALL.c + 7.8, 6.65], [cr + 0.2, HALL.c + 7.8, 6.35], 0.03, { ...steel, tint: STEEL }, 6);
  P.tube([cr + 0.2, HALL.c + 7.8, 6.35], [cr + 0.34, HALL.c + 7.8, 6.2], 0.035, { ...steel, tint: STEEL }, 6);
  P.tube([cr + 0.34, HALL.c + 7.8, 6.2], [cr + 0.42, HALL.c + 7.8, 6.34], 0.028, { ...steel, tint: STEEL }, 6);

  P.face([inS0, inC0, 0.012], [0, inC1 - inC0, 0], [S1 - inS0 + 1.2, 0, 0], { stuff: STUFF.hall, tint: [0.3, 0.33, 0.32], ao: 1, inside: 1 });

  // what the core has standing in it
  let shelf = 0, crate = 0;
  for (const b of boxes) {
    const s0 = b.s - b.half, s1 = b.s + b.half;
    if (b.kind === BOX.bench) bench(P, r, s0, s1, b.c0, b.c1, b.h1);
    if (b.kind === BOX.shelf) shelves(P, r, s0, s1, b.c0, b.c1, b.h1, shelf++);
    if (b.kind === BOX.crate) crates(P, r, s0, s1, b.c0, b.c1, b.h1, crate++);
  }
  // on the walls, flatter than a body's reach from them: a hose reel's cabinet, boards, pipes down from the roof
  const red = { stuff: STUFF.steel, tint: RED, ao: 0.9, inside: 1 };
  P.box(S0 + 31, S0 + 31.9, inC1 - 0.22, inC1, 1.0, 1.95, red, 'sScu');
  P.box(S0 + 28, S0 + 28.9, inC0, inC0 + 0.22, 1.0, 1.95, red, 'sSCu');
  P.box(inS0, inS0 + 0.06, HALL.c - 6, HALL.c + 3, 1.5, 3.3, { stuff: STUFF.paint, tint: [0.055, 0.085, 0.075], ao: 0.95, inside: 1 }, 'ScCu');   // a board on the back wall,
  plan(P, inS0 + 0.075);                                                                                                                  // the craft from above chalked on it
  for (const c of [C0 + 24.6, C1 - 21.5]) P.tube([inS0 + 0.12, c, 0.02], [inS0 + 0.12, c, TALL], 0.06, { ...steel, tint: [0.3, 0.36, 0.32] }, 8);
  return P;
}

// The craft's outline and its middle line, chalked on the board: points along its length and half its width, m
function plan(P, s) {
  const chalk = { stuff: STUFF.paint, tint: [0.6, 0.64, 0.62], ao: 1, own: 0.3, inside: 1 }, k = 0.17, c0 = HALL.c - 4.8, h0 = 2.42;
  const line = (x0, y0, x1, y1, w = 0.012) => {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), nx = (-dy / l) * w, ny = (dx / l) * w;
    P.face([s, c0 + (x0 + nx / 2) * 1, h0 + y0 + ny / 2], [0, -nx, -ny], [0, dx, dy], chalk);
  };
  const side = [[0, 0], [1.6, 0.9], [6, 2.1], [20, 5.6], [31, 8.9], [32.5, 9.1], [33.4, 8.6]].map(([x, y]) => [x * k, y * k * 0.62]);
  for (const f of [1, -1]) for (let i = 0; i + 1 < side.length; i++) line(side[i][0], f * side[i][1], side[i + 1][0], f * side[i + 1][1]);
  line(side[6][0], -side[6][1], side[6][0], side[6][1]);
  for (let x = 0.1; x < 5.6; x += 0.34) line(x, 0, x + 0.2, 0, 0.007);
  line(6.3, -0.55, 6.3, 0.55, 0.007);
  for (const y of [-0.55, 0.55]) line(6.22, y, 6.38, y, 0.007);
  line(0, -0.74, 5.68, -0.74, 0.007);
  for (const x of [0, 5.68]) line(x, -0.8, x, -0.68, 0.007);
  P.letters('SP1', [s, HALL.c + 2.05, 1.72], [0, 1, 0], [0, 0, 1], 0.2, chalk);
}

function bench(P, r, s0, s1, c0, c1, h) {
  const wood = { stuff: STUFF.wood, tint: [0.42, 0.28, 0.16], ao: 0.95, inside: 1 }, frame = { stuff: STUFF.steel, tint: [0.12, 0.2, 0.24], ao: [0.3, 0.75], inside: 1 };
  P.box(s0, s1, c0, c1, h - 0.06, h, wood, 'ScCu');
  P.face([s0, c0, h - 0.06], [s1 - s0, 0, 0], [0, c1 - c0, 0], { ...wood, ao: 0.35 });
  for (let c = c0 + 0.02; c < c1 - 0.5; c += 2.42) {   // drawers under every other bay, legs between
    P.box(s1 - 0.1, s1 - 0.04, c, c + 0.06, 0, h - 0.06, frame, 'sScC');
    P.box(s0 + 0.04, s0 + 0.1, c, c + 0.06, 0, h - 0.06, frame, 'ScC');
    if (Math.round((c - c0) / 2.42) % 2 === 0) {
      P.box(s0 + 0.08, s1 - 0.09, c + 0.12, c + 0.86, 0.12, h - 0.08, frame, 'ScCd');
      for (const y of [0.14, 0.36, 0.58]) P.box(s1 - 0.09, s1 - 0.075, c + 0.14, c + 0.84, y, y + 0.2, { ...frame, tint: [0.16, 0.26, 0.3], ao: 0.75 }, 'ScCud');
      for (const y of [0.24, 0.46, 0.68]) P.box(s1 - 0.075, s1 - 0.05, c + 0.38, c + 0.6, y, y + 0.02, { ...frame, tint: PALE, ao: 0.9 }, 'ScCud');
    }
  }
  P.box(s0 + 0.06, s1 - 0.12, c0 + 0.04, c1 - 0.04, 0.1, 0.13, frame, 'Su');
  // the board of tools behind it, and the tools: long and short, each where it is hung
  const board = [c0 + 0.6, c1 - 6.2];
  P.box(s0, s0 + 0.03, board[0], board[1], 1.25, 2.25, { stuff: STUFF.wood, tint: [0.5, 0.4, 0.27], ao: 0.9, own: 0.4, inside: 1 }, 'ScCu');
  for (let c = board[0] + 0.2; c < board[1] - 0.3; c += 0.17 + 0.16 * r()) {
    const top = 2.12 - 0.1 * r(), long = 0.16 + 0.42 * r() * r(), w = 0.014 + 0.012 * r(), look = { stuff: STUFF.steel, tint: r() < 0.6 ? STEEL : [DARK, RED, YELLOW][Math.floor(r() * 3)], ao: 0.95, inside: 1 };
    P.box(s0 + 0.035, s0 + 0.055, c - w, c + w, top - long, top, look, 'ScCd');
    const end = w * (1.7 + r());
    P.box(s0 + 0.033, s0 + 0.06, c - end, c + end, top - 0.045, top, { ...look, tint: STEEL }, 'ScCud');
    if (r() < 0.5) P.box(s0 + 0.033, s0 + 0.062, c - end * 0.8, c + end * 0.8, top - long - 0.06, top - long, { ...look, tint: r() < 0.5 ? RED : DARK }, 'ScCud');
  }
  // over the screen, a cupboard with a lamp under it
  const [, lc, lh] = HALL.bench;
  P.box(s0, s0 + 0.36, lc - 1.5, lc + 1.5, lh + 0.04, lh + 0.62, { stuff: STUFF.steel, tint: [0.2, 0.29, 0.32], ao: 0.9, inside: 1 }, 'ScCud');
  for (const c of [lc - 0.75, lc, lc + 0.75]) P.box(s0 + 0.36, s0 + 0.364, c - 0.008, c + 0.008, lh + 0.06, lh + 0.6, { stuff: STUFF.rubber, tint: DARK, ao: 1, inside: 1 }, 'S');
  P.box(s0 + 0.2, s0 + 0.3, lc - 0.62, lc + 0.62, lh, lh + 0.04, { stuff: STUFF.steel, tint: PALE, ao: 0.9, inside: 1 }, 'ScC');
  P.face([s0 + 0.21, lc - 0.6, lh - 0.002], [0.08, 0, 0], [0, 1.2, 0], { stuff: STUFF.lamp, tint: WARM, ao: 1, own: 1, inside: 1 });
  // on it: a mug, a tray of small things, books, a vice, a plant somebody looks after
  const on = (dc, ds) => [s0 + ds, lc + dc, h];
  const at = on(0.52, 0.5);
  P.tube(at, [at[0], at[1], h + 0.095], 0.041, { stuff: STUFF.paint, tint: [0.5, 0.17, 0.08], ao: 0.95, inside: 1 }, 14);
  P.tube([at[0], at[1], h + 0.03], [at[0], at[1], h + 0.0949], 0.036, { stuff: STUFF.rubber, tint: [0.05, 0.028, 0.016], ao: 0.6, inside: 1 }, 14);
  P.box(at[0] - 0.027, at[0] + 0.027, at[1] - 0.027, at[1] + 0.027, h + 0.07, h + 0.078, { stuff: STUFF.rubber, tint: [0.05, 0.028, 0.016], ao: 0.9, inside: 1 }, 'u');
  P.tube([at[0], at[1] + 0.041, h + 0.025], [at[0], at[1] + 0.066, h + 0.048], 0.006, { stuff: STUFF.paint, tint: [0.5, 0.17, 0.08], inside: 1 }, 6);
  P.tube([at[0], at[1] + 0.066, h + 0.048], [at[0], at[1] + 0.041, h + 0.076], 0.006, { stuff: STUFF.paint, tint: [0.5, 0.17, 0.08], inside: 1 }, 6);
  let y = h;
  for (const [w, d, t, tint] of [[0.3, 0.22, 0.035, [0.09, 0.16, 0.24]], [0.29, 0.21, 0.028, [0.42, 0.36, 0.22]], [0.26, 0.2, 0.04, [0.32, 0.07, 0.05]]]) {   // a pile of books
    P.box(s0 + 0.12, s0 + 0.12 + d, lc - 0.9, lc - 0.9 + w, y, y + t, { stuff: STUFF.goods, tint, ao: 0.9, own: 0.1, inside: 1 }, 'ScCu');
    y += t;
  }
  const pot = on(0.95, 0.24);
  P.tube(pot, [pot[0], pot[1], h + 0.12], 0.06, { stuff: STUFF.stone, tint: [0.5, 0.24, 0.14], ao: 0.9, inside: 1 }, 12);
  P.box(pot[0] - 0.04, pot[0] + 0.04, pot[1] - 0.04, pot[1] + 0.04, h + 0.1, h + 0.11, { stuff: STUFF.rubber, tint: [0.05, 0.035, 0.02], ao: 0.8, inside: 1 }, 'u');
  for (let k = 0; k < 17; k++) {   // its leaves: blades, bending out and over
    const a = k * 2.39996, long = 0.13 + 0.15 * r(), out = 0.35 + 0.5 * r();
    let p = [pot[0] + 0.012 * Math.cos(a), pot[1] + 0.012 * Math.sin(a), h + 0.1];
    for (let j = 0; j < 4; j++) {
      const e = out * (0.35 + 0.4 * j), q = [p[0] + (long / 4) * Math.sin(e) * Math.cos(a), p[1] + (long / 4) * Math.sin(e) * Math.sin(a), p[2] + (long / 4) * Math.cos(e)], w = 0.011 * (1 - j / 4.4);
      const side = [-Math.sin(a) * w * 2, Math.cos(a) * w * 2, 0], look = { stuff: STUFF.paint, tint: [0.06 + 0.05 * r(), 0.2 + 0.08 * r(), 0.045], ao: 0.7 + 0.08 * j, inside: 1 };
      P.face([p[0] - side[0] / 2, p[1] - side[1] / 2, p[2]], side, q.map((v, i) => v - p[i]), look);
      P.face([p[0] + side[0] / 2, p[1] + side[1] / 2, p[2]], side.map((v) => -v), q.map((v, i) => v - p[i]), look);
      p = q;
    }
  }
  const v = [s1 - 0.2, c0 + 5.2, h], iron = { stuff: STUFF.steel, tint: [0.09, 0.16, 0.2], ao: 0.9, inside: 1 };   // the vice, at the bench's edge
  P.box(v[0] - 0.09, v[0] + 0.09, v[1] - 0.07, v[1] + 0.07, h, h + 0.09, iron, 'sScCu');
  P.box(v[0] - 0.1, v[0] - 0.03, v[1] - 0.075, v[1] + 0.075, h + 0.09, h + 0.18, iron, 'sScCu');
  P.box(v[0] + 0.03, v[0] + 0.1, v[1] - 0.075, v[1] + 0.075, h + 0.09, h + 0.18, iron, 'sScCu');
  P.tube([v[0] + 0.1, v[1], h + 0.12], [v[0] + 0.21, v[1], h + 0.12], 0.014, { ...iron, tint: STEEL }, 8);
  for (let c = c0 + 0.7; c < lc - 1.6; c += 0.5 + 0.9 * r()) {   // small boxes and tins along the back
    if (Math.abs(c - v[1]) < 0.4) continue;
    const w = 0.12 + 0.16 * r(), d = 0.12 + 0.12 * r(), t = 0.08 + 0.16 * r();
    P.box(s0 + 0.05, s0 + 0.05 + d, c, c + w, h, h + t, { stuff: STUFF.goods, tint: goodsTint(r), ao: 0.85, own: r(), inside: 1 }, 'ScCu');
  }
}

function goodsTint(r) {
  const all = [[0.42, 0.29, 0.16], [0.42, 0.29, 0.16], [0.36, 0.25, 0.14], [0.06, 0.14, 0.26], [0.45, 0.46, 0.45], [0.5, 0.3, 0.03], [0.08, 0.2, 0.13], [0.35, 0.05, 0.035]], k = all[Math.floor(r() * all.length)], g = 0.85 + 0.3 * r();
  return k.map((v) => v * g);
}

// Racking against a wall: uprights, four shelves, and what is on them. It looks out along whichever way it is shallow.
function shelves(P, r, s0, s1, c0, c1, h, k) {
  const upright = { stuff: STUFF.steel, tint: [0.05, 0.13, 0.24], ao: [0.6, 0.95], inside: 1 }, beam = { stuff: STUFF.steel, tint: [0.6, 0.27, 0.02], ao: 0.9, inside: 1 };
  const byS = s1 - s0 > c1 - c0, from = byS ? s0 : c0, to = byS ? s1 : c1, near = byS ? c0 : s1, back = byS ? c1 : s0, toward = Math.sign(near - back), bays = Math.round((to - from) / 2.5), levels = [0.12, 0.98, 1.84, 2.7];
  const box = (a0, a1, d0, d1, y0, y1, look, sides) => {   // a: along the wall; d: out from it
    const [e0, e1] = [back + toward * d0, back + toward * d1].sort((x, y) => x - y);
    if (byS) P.box(a0, a1, e0, e1, y0, y1, look, sides); else P.box(e0, e1, a0, a1, y0, y1, look, sides);
  };
  const front = byS ? (toward < 0 ? 'c' : 'C') : (toward < 0 ? 's' : 'S'), ends = byS ? 'sS' : 'cC', deep = Math.abs(near - back);
  for (let i = 0; i <= bays; i++) for (const d of [0.02, deep - 0.08]) { const a = Math.min(to - 0.08, from + ((to - from) * i) / bays); box(a, a + 0.08, d, d + 0.06, 0, h, upright, 'sScC'); }
  for (const y of levels) {
    box(from + 0.04, to - 0.04, deep - 0.06, deep - 0.01, y - 0.1, y, beam, `${front}ud`);
    box(from + 0.04, to - 0.04, 0.05, deep - 0.05, y - 0.025, y - 0.003, { stuff: STUFF.steel, tint: PALE, ao: 0.7, inside: 1 }, 'ud');
    for (let i = 0; i < bays; i++) {
      let a = from + ((to - from) * i) / bays + 0.12;
      const end = from + ((to - from) * (i + 1)) / bays - 0.06, room = 0.72;
      while (a < end - 0.25) {
        const w = Math.min(end - a, 0.26 + 0.55 * r()), t = Math.min(room, 0.18 + 0.5 * r()), d0 = 0.08 + 0.1 * r(), d1 = Math.min(deep - 0.05, 0.62 + 0.4 * r());
        if (r() < 0.82) box(a, a + w - 0.03, d0, d1, y, y + t, { stuff: STUFF.goods, tint: goodsTint(r), ao: [0.6, 0.9], own: r(), inside: 1 }, `${front}${ends}u`);
        a += w + 0.02 + (r() < 0.2 ? 0.2 : 0);
      }
    }
  }
  if (k === 0) box(from + 0.1, to - 0.1, deep - 0.02, deep - 0.005, h - 0.02, h + 0.16, { ...beam, tint: PALE }, `${front}${ends}ud`);
}

function crates(P, r, s0, s1, c0, c1, h, k) {
  const wood = k % 3 !== 1, look = wood ? { stuff: STUFF.wood, tint: [0.5, 0.36, 0.2], ao: [0.55, 1], own: 0.8, inside: 1 } : { stuff: STUFF.steel, tint: [[0.1, 0.17, 0.12], [0.34, 0.35, 0.34]][k % 2], ao: [0.55, 1], own: 0.6, inside: 1 };
  P.box(s0 + 0.02, s1 - 0.02, c0 + 0.02, c1 - 0.02, 0.09, h - 0.02, look, 'sScCu');
  const edge = { ...look, tint: look.tint.map((v) => v * (wood ? 0.82 : 0.7)), ao: [0.6, 1] };
  for (const c of [c0, c1 - 0.09]) for (const s of [s0, s1 - 0.09]) P.box(s, s + 0.09, c, c + 0.09, 0, h, edge, 'sScCu');
  for (const y of [0.09, h - 0.1]) {
    P.box(s0, s1, c0, c0 + 0.03, y, y + 0.1, edge, 'cud'); P.box(s0, s1, c1 - 0.03, c1, y, y + 0.1, edge, 'Cud');
    P.box(s0, s0 + 0.03, c0, c1, y, y + 0.1, edge, 'sud'); P.box(s1 - 0.03, s1, c0, c1, y, y + 0.1, edge, 'Sud');
  }
  P.box(s0, s1, c0, c1, h - 0.03, h, look, 'u');
  const word = ['SP1', 'TILES', 'SP1', 'HOSE', 'SEALS', 'SP1'][k % 6], size = Math.min(0.2, (h - 0.35) * 0.4), wide = wordsLong(word, size), ink = { stuff: STUFF.paint, tint: wood ? DARK : WHITE, ao: 0.9, own: 0.5, inside: 1 };
  if (wide < c1 - c0 - 0.24) P.letters(word, [s1 - 0.016, (c0 + c1) / 2 + wide / 2, h * 0.5 - size * 0.4], [0, -1, 0], [0, 0, 1], size, ink);
  if (wide < s1 - s0 - 0.24) P.letters(word, [(s0 + s1) / 2 - wide / 2, c1 - 0.016, h * 0.5 - size * 0.4], [1, 0, 0], [0, 0, 1], size, ink);
}

// ---- the mast ------------------------------------------------------------------------------------

export const MAST = { s: WALK.mastS, c: WALK.mastC, tall: WALK.mast, lamps: [[-0.8, -0.8], [0.8, 0.8]] };

export function mast() {
  const { s, c, tall } = MAST, P = new Part('mast', s, c), w = WALK.mastW - 0.06, g = WALK.grate, rail = 0.03;
  const band = (h) => (Math.floor(h / 8) % 2 === 0 ? RED : WHITE), leg = (h) => ({ stuff: STUFF.steel, tint: band(h + 0.01), ao: 1 });
  const corners = [[-w, -w], [w, -w], [w, w], [-w, w]];
  P.box(s - 1.5, s + 1.5, c - 1.12, c + 1.5, 0, 0.12, { stuff: STUFF.stone, tint: [0.4, 0.41, 0.41], ao: [0.7, 1] }, 'sScCu');   // its footing, a low step
  const step = 2;
  for (let h = 0.1; h < tall - 0.01; h += step) {
    const top = Math.min(tall, h + step);
    corners.forEach(([x, z], i) => {
      const [x2, z2] = corners[(i + 1) % 4], k = Math.round(h / step) % 2;
      P.tube([s + x, c + z, h], [s + x, c + z, top], 0.055, leg(h), 6);
      P.tube([s + x, c + z, top], [s + x2, c + z2, top], 0.03, leg(h), 5);
      if (i !== 0) P.tube([s + (k ? x : x2), c + (k ? z : z2), h], [s + (k ? x2 : x), c + (k ? z2 : z), top], 0.024, leg(h), 5);   // not across the ladder's side
    });
  }
  // the ladder, up the side toward -c, and the hoops round whoever climbs it
  const lc = c - WALK.mastW - 0.02, iron = { stuff: STUFF.steel, tint: [0.62, 0.42, 0.05], ao: 1 };
  for (const x of [-0.24, 0.24]) P.tube([s + x, lc, 0], [s + x, lc, WALK.mastHigh + 1.1], 0.024, iron, 6);
  for (let h = 0.3; h < WALK.mastHigh + 1; h += 0.3) P.tube([s - 0.24, lc, h], [s + 0.24, lc, h], 0.015, iron, 5);
  const hoop = (h) => { let p = null; for (let k = 0; k <= 8; k++) { const a = Math.PI * (k / 8), q = [s - 0.42 * Math.cos(a), lc - 0.88 * Math.sin(a), h]; if (p) P.tube(p, q, 0.012, { ...iron, tint: STEEL }, 4); p = q; } };
  const clear = (h) => [WALK.mastLow, WALK.mastHigh].every((l) => h < l - 0.4 || h > l + 2.1);
  for (let h = 2.6; h < WALK.mastHigh; h += 1.2) if (clear(h)) hoop(h);
  for (const [lo, hi] of [[2.6, WALK.mastLow - 0.5], [WALK.mastLow + 2.2, WALK.mastHigh - 0.5]]) for (const a of [0.3, 0.5, 0.7]) { const x = s - 0.42 * Math.cos(Math.PI * a), z = lc - 0.88 * Math.sin(Math.PI * a); P.tube([x, z, lo], [x, z, hi], 0.01, { ...iron, tint: STEEL }, 4); }
  // the two gratings, each with the ladder's way through it, and their rails
  for (const h of [WALK.mastLow, WALK.mastHigh]) {
    const floor = { stuff: STUFF.grating, tint: STEEL, ao: 1 }, gap = 0.45, z0 = lc - 0.75;
    for (const [a0, a1, b0, b1] of [[-g, -gap, -g, g], [gap, g, -g, g], [-gap, gap, -g, z0 - c], [-gap, gap, lc - c + 0.1, g]]) {
      P.face([s + a0, c + b0, h], [0, b1 - b0, 0], [a1 - a0, 0, 0], floor);
      P.face([s + a0, c + b0, h - 0.04], [a1 - a0, 0, 0], [0, b1 - b0, 0], floor);
    }
    P.box(s - g, s + g, c - g, c - g + 0.06, h - 0.14, h + 0.1, iron, 'cCud'); P.box(s - g, s + g, c + g - 0.06, c + g, h - 0.14, h + 0.1, iron, 'cCud');
    P.box(s - g, s - g + 0.06, c - g, c + g, h - 0.14, h + 0.1, iron, 'sSud'); P.box(s + g - 0.06, s + g, c - g, c + g, h - 0.14, h + 0.1, iron, 'sSud');
    for (const y of [0.55, 1.08]) for (const [a, b] of [[[-g, -g], [g, -g]], [[g, -g], [g, g]], [[g, g], [-g, g]], [[-g, g], [-g, -g]]]) P.tube([s + a[0] * 0.985, c + a[1] * 0.985, h + y], [s + b[0] * 0.985, c + b[1] * 0.985, h + y], rail * 0.8, iron, 6);
    for (const x of [-1, -0.33, 0.33, 1]) for (const z of [-1, 1]) { P.tube([s + x * g * 0.985, c + z * g * 0.985, h], [s + x * g * 0.985, c + z * g * 0.985, h + 1.08], rail * 0.8, iron, 6); P.tube([s + z * g * 0.985, c + x * g * 0.985, h], [s + z * g * 0.985, c + x * g * 0.985, h + 1.08], rail * 0.8, iron, 6); }
    for (const x of [-w, w]) for (const z of [-w, w]) P.tube([s + x, c + z, h - 1.3], [s + Math.sign(x) * g * 0.93, c + Math.sign(z) * g * 0.93, h - 0.1], 0.03, iron, 5);   // its brackets
    // how high it is, on a plate one can read from the ladder's head
    const plate = `${h} M`, size = 0.2, long = wordsLong(plate, size);
    P.box(s - 0.5, s + 0.5, c - WALK.mastW + 0.06, c - WALK.mastW + 0.09, h + 1.45, h + 1.95, { stuff: STUFF.paint, tint: DEEP, ao: 1 }, 'sScCud');
    P.letters(plate, [s + long / 2, c - WALK.mastW + 0.055, h + 1.6], [-1, 0, 0], [0, 0, 1], size, { stuff: STUFF.paint, tint: WHITE, ao: 1 });
  }
  // its head: whips, a dish, the anemometer's arm; lamps for whoever flies by, red, on the corners
  P.tube([s, c, tall], [s, c, tall + 5.5], 0.035, leg(tall - 8), 6);
  P.tube([s - 0.7, c + 0.7, tall], [s - 0.7, c + 0.7, tall + 3.2], 0.015, { stuff: STUFF.steel, tint: WHITE, ao: 1 }, 5);
  P.tube([s, c, tall + 1.2], [s + 1.6, c, tall + 1.2], 0.02, { stuff: STUFF.steel, tint: STEEL, ao: 1 }, 5);
  for (const [x, z] of MAST.lamps) for (const h of [WALK.mastLow - 0.6, WALK.mastHigh - 0.6, tall + 0.1]) P.box(s + x - 0.09, s + x + 0.09, c + z - 0.09, c + z + 0.09, h, h + 0.2, { stuff: STUFF.lamp, tint: [1, 0.05, 0.02], ao: 1, own: 2 }, 'sScCud');
  for (const h of [WALK.mastLow + 2.3, WALK.mastHigh + 2.3]) P.box(s - 0.35, s + 0.35, c - WALK.mastW - 0.12, c - WALK.mastW + 0.02, h, h + 0.07, { stuff: STUFF.lamp, tint: WARM, ao: 1 }, 'sScCud');
  return P;
}

// ---- the deck's ends -----------------------------------------------------------------------------

// One end's wall, from the core's boxes along it: end -1 the antispinward one, 1 the spinward one.
export function endWall(boxes, end) {
  const own = boxes.filter((b) => b.kind === BOX.end).sort((a, b) => a.s - b.s), at = end < 0 ? own[0].s : own[own.length - 1].s, runs = own.filter((b) => Math.abs(b.s - at) < 1).sort((a, b) => a.c0 - b.c0);
  const P = new Part(`wall${end}`, at, 0), half = runs[0].half, tall = runs[0].h1, out = end;   // out: toward the land
  const stone = { stuff: STUFF.stone, tint: [0.56, 0.54, 0.49], ao: [0.7, 1] }, cap = { stuff: STUFF.stone, tint: [0.62, 0.6, 0.55], ao: 1 };
  for (const b of runs) {
    P.box(at - half, at + half, b.c0, b.c1, 0, tall - 0.1, stone, 'sScC');
    P.box(at - half - 0.05, at + half + 0.05, b.c0 - 0.02, b.c1 + 0.02, tall - 0.12, tall, cap, 'sScCud');
    P.box(at - out * half - 0.02, at - out * half + 0.02, b.c0, b.c1, 0.0, 0.22, { stuff: STUFF.paint, tint: YELLOW, own: 1, ao: 0.9 }, out > 0 ? 's' : 'S');   // on the deck's side, the deck's warning along its foot
  }
  const steel = { stuff: STUFF.steel, tint: [0.1, 0.17, 0.2], ao: [0.8, 1] }, words = { stuff: STUFF.paint, tint: WHITE, ao: 1 };
  const gates = end < 0 ? [WALK.gateA0, 0, WALK.gateA1] : [WALK.gateB0, 0, WALK.gateB1];
  gates.forEach((c, k) => {
    for (const side of [-1, 1]) {   // a post each side, a lamp on it
      const p = c + side * (WALK.gate / 2 + 0.16);
      P.box(at - 0.21, at + 0.21, p - 0.21, p + 0.21, 0, 3.7, steel, 'sScCu');
      P.box(at - 0.12, at + 0.12, p - 0.12, p + 0.12, 3.7, 3.98, { stuff: STUFF.lamp, tint: WARM, ao: 1 }, 'sScCu');
    }
    P.box(at - 0.12, at + 0.12, c - WALK.gate / 2, c + WALK.gate / 2, 3.0, 3.62, steel, 'sSud');
    // the way each side leads
    const name = `GATE ${(end < 0 ? 1 : 4) + k}`, size = 0.32, toLand = `${name}  THE LAND`, toDeck = `${name}  FLIGHT DECK`;
    const lay = (text, dir) => { const l = wordsLong(text, size); P.letters(text, [at + dir * 0.125, c + (dir > 0 ? 1 : -1) * (l / 2), 3.15], [0, dir > 0 ? -1 : 1, 0], [0, 0, 1], size, words); };
    lay(toLand, -out);
    lay(toDeck, out);
    // the gate itself, slid back along the wall on the land's side, and its rail
    const leaf = c + WALK.gate / 2 + 0.45, s = at + out * (half + 0.09);
    P.box(Math.min(s, s + out * 0.06), Math.max(s, s + out * 0.06), leaf, leaf + WALK.gate, 0.1, 2.05, { stuff: STUFF.steel, tint: [0.4, 0.42, 0.42], own: 0.6, ao: [0.75, 1] }, 'sScCu');
    P.box(Math.min(s, s + out * 0.08), Math.max(s, s + out * 0.08), c - WALK.gate / 2 - 0.4, leaf + WALK.gate + 0.2, 2.06, 2.13, steel, 'sSud');
  });
  return P;
}

// ---- the deck's paint, for the feet --------------------------------------------------------------

// Flat pieces (deck-view.js, quads: four corners each, the top's two and then the foot's, in the ring's frame), made for the
// air, each a step over the floor and as flat as it is long, laid along the floor's curve: cut into pieces no longer than
// three metres, every corner PAINT over the floor. at: their corners; uv: where each is on its picture; indices: how many the
// shape has. Returns { at, normal, uv, index }, or null for a shape that is not made of such pieces.
export const PAINT = 0.018;   // m: over the deck's plates, which are drawn within 0.010 of the floor
export function onTheFloor(at, uv, indices) {
  const n = at.length / 12, r = RF - PAINT, out = { at: [], normal: [], uv: [], index: [] };
  if (!n || n % 1 || indices !== n * 6) return null;
  for (let q = 0; q < n; q++) {
    const c = [0, 1, 2, 3].map((k) => { const i = q * 4 + k; return [at[i * 3], at[i * 3 + 1], at[i * 3 + 2], uv ? uv[i * 2] : 0, uv ? uv[i * 2 + 1] : 0]; });
    const pieces = (a, b) => Math.max(1, Math.ceil(Math.hypot(c[a][0] - c[b][0], c[a][1] - c[b][1], c[a][2] - c[b][2]) / 3)), nu = pieces(0, 1), nv = pieces(0, 2), first = out.at.length / 3;
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        const u = i / nu, v = j / nv, p = c[0].map((_, k) => (c[0][k] * (1 - u) + c[1][k] * u) * (1 - v) + (c[2][k] * (1 - u) + c[3][k] * u) * v), l = Math.hypot(p[0], p[2]);
        out.at.push((p[0] * r) / l, p[1], (p[2] * r) / l);
        out.normal.push(-p[0] / l, 0, -p[2] / l);
        out.uv.push(p[3], p[4]);
      }
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = first + j * (nu + 1) + i, d = a + nu + 1; out.index.push(a, d, a + 1, d, d + 1, a + 1); }
  }
  return out;
}

// ---- a lift's tube -------------------------------------------------------------------------------

// In the open Ring, where there is no roof for it to come through: four posts and the frames that hold them, from a cage
// round the station on the land, past the yoke's end and along the spoke to under the hub, the car running inside. As the
// core has it: a square of a car and a wall each way about (its spoke's line, OC_WALK_LIFT_C_M), its door toward +c. It
// stands square, not on the floor's curve: its axes are the station's.
export const TUBE = { half: WALK.car / 2 + WALK.shaftWall, top: RF - RING.hub, cage: WALK.carTall + WALK.shaftWall };
export function liftTube() {
  const P = new Part('tube', 0, WALK.liftC), H = TUBE.half, post = 0.13, steel = { stuff: STUFF.steel, tint: [0.44, 0.47, 0.48], ao: 1 }, dark = { ...steel, tint: [0.10, 0.17, 0.20] };
  P.local = (s, c, h) => [s, h, c - WALK.liftC];
  const C = WALK.liftC, bar = (s0, s1, c0, c1, h0, h1, look = steel) => {   // a box, uncut: the tube is straight
    const v = (s, c, h) => P.local(s, c, h), add = (a, b, c, d, n) => { const f = P.n; for (const [q, u, w] of [[a, 0, 0], [b, 1, 0], [c, 1, 1], [d, 0, 1]]) P.vertex(v(...q), n, u, w, look, 1); P.index.push(f, f + 1, f + 2, f, f + 2, f + 3); };
    add([s0, c0, h0], [s0, c1, h0], [s0, c1, h1], [s0, c0, h1], [-1, 0, 0]);
    add([s1, c1, h0], [s1, c0, h0], [s1, c0, h1], [s1, c1, h1], [1, 0, 0]);
    add([s1, c0, h0], [s0, c0, h0], [s0, c0, h1], [s1, c0, h1], [0, 0, -1]);
    add([s0, c1, h0], [s1, c1, h0], [s1, c1, h1], [s0, c1, h1], [0, 0, 1]);
    if (h1 - h0 < 1) { add([s0, c0, h1], [s0, c1, h1], [s1, c1, h1], [s1, c0, h1], [0, 1, 0]); add([s0, c0, h0], [s1, c0, h0], [s1, c1, h0], [s0, c1, h0], [0, -1, 0]); }
  };
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (let h = 0; h < TUBE.top; h += 500) bar(x * H - post, x * H + post, C + z * H - post, C + z * H + post, h, Math.min(TUBE.top, h + 500));
  const frame = (h, thick, look) => {
    for (const z of [-1, 1]) bar(-H, H, C + z * H - thick, C + z * H + thick, h - thick, h + thick, look);
    for (const x of [-1, 1]) bar(x * H - thick, x * H + thick, C - H, C + H, h - thick, h + thick, look);
  };
  for (let h = 12.5, i = 1; h < TUBE.top - 5; h += h < 330 ? 12.5 : 25, i++) {
    frame(h, 0.1);
    if (i % 4 === 0) bar(-0.35, 0.35, C - H - 0.16, C - H - 0.1, h - 0.12, h + 0.12, { stuff: STUFF.lamp, tint: WARM, ao: 1 });
  }
  // the cage at its foot: rails close enough to be a wall, on the three sides with no door; a lintel and jambs on the fourth
  frame(TUBE.cage, 0.16, dark);
  for (let h = 0.25; h < TUBE.cage - 0.2; h += 0.42) { bar(-H, H, C - H - 0.03, C - H + 0.03, h - 0.025, h + 0.025); for (const x of [-1, 1]) bar(x * H - 0.03, x * H + 0.03, C - H, C + H, h - 0.025, h + 0.025); }
  for (let k = 1; k < 4; k++) { const q = -H + (2 * H * k) / 4; bar(q - 0.03, q + 0.03, C - H - 0.04, C - H + 0.04, 0, TUBE.cage); for (const x of [-1, 1]) bar(x * H - 0.04, x * H + 0.04, C + q - 0.03, C + q + 0.03, 0, TUBE.cage); }
  for (const x of [-1, 1]) for (let h = 0.25; h < TUBE.cage - 0.2; h += 0.42) bar(x > 0 ? WALK.door / 2 + 0.12 : -H, x > 0 ? H : -WALK.door / 2 - 0.12, C + H - 0.03, C + H + 0.03, h - 0.025, h + 0.025);
  return P;
}

// ---- the lamps let into the deck -----------------------------------------------------------------

// Cast rings a hand high with a glass in each, at: [{ x, y, z, tint }], places in the ring's frame.
export function lamps(at) {
  const P = new Part('lamps', WALK.hangarS1 + 518, 0), r = 0.17, sides = 10;
  for (const { x, y, z, tint } of at) {
    let s = Math.atan2(x, z) * RF;
    if (s < 0) s += 2 * Math.PI * RF;
    const ring = (rad, h) => Array.from({ length: sides + 1 }, (_, k) => { const a = (k / sides) * 2 * Math.PI; return [s + rad * Math.cos(a), y + rad * Math.sin(a), h]; });
    const cast = { stuff: STUFF.steel, tint: [0.33, 0.3, 0.2], ao: 1 }, glass = { stuff: STUFF.lamp, tint, ao: 1, own: 3 };
    for (const [r0, h0, r1, h1, look] of [[r, 0, r * 0.86, 0.075, cast], [r * 0.86, 0.075, r * 0.58, 0.085, cast], [r * 0.58, 0.085, r * 0.5, 0.125, glass], [r * 0.5, 0.125, 0.001, 0.14, glass]]) {
      const a = ring(r0, h0), b = ring(r1, h1);
      for (let k = 0; k < sides; k++) P.face(a[k + 1], a[k].map((v, i) => v - a[k + 1][i]), b[k + 1].map((v, i) => v - a[k + 1][i]), look);
    }
  }
  return P;
}

// Everything, from the core's boxes (WalkCore.boxes()).
export const yard = (boxes) => [hangar(boxes), mast(), endWall(boxes, -1), endWall(boxes, 1)];
