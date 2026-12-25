// terminal-gas.js — what runs on the hangar's old screen: a gas of particles on a square lattice, and it runs backwards.
//
// It is the HPP lattice gas (Hardy, de Pazzis and Pomeau's; docs/provenance.md, 1h). A cell holds at most four
// particles, one going each way along the lattice, so four bits are all there is to know of it. A step is two things:
//   collide  in a cell of the open tunnel, two particles met head on and alone turn a right angle: east and west become
//            north and south, and north and south become east and west; in a cell of the body, every particle turns
//            straight back the way it came;
//   stream   every particle moves one cell the way it is going. The edges are joined, left to right and top to bottom.
// Each half of a step is undone by one like it. Colliding twice is not colliding at all, and streaming is undone by moving
// every particle back. So a step back is unstream and then collide, nothing is rounded and nothing is lost, and however far it
// has run and however like noise it looks, run back it is what it was, bit for bit. (The second law is not broken here. It
// is only that nobody can turn every molecule of a real gas round at once.)
//
// What it is not is a wind tunnel, only a lattice gas's caricature of one. The model keeps particles, momentum and energy, as a
// gas does, and so carries waves of pressure and streams round a body. But its lattice has four directions and no more: a
// disturbance spreads in squares rather than circles, momentum is kept in every row and column by itself, which no air
// does, and no number read off this screen says anything of how the craft flies. (Three rows of directions more, at sixty
// degrees, are what it takes to make a fluid of one: the FHP gas, ten years later.)
//
// The four directions are kept as four planes of bits, thirty-two cells to a word, so that a step is a few dozen logical
// operations a word. No three.js here, no clock, and no random number but from a seed. MIT.

import { rng } from './paint.js';

export const E = 0, N = 1, W = 2, S = 3;   // the ways: x grows east, y grows down the screen, so north is y less one

export class Gas {
  // w cells across, a multiple of 32, by h down; solid(x, y): whether a cell is the body's
  constructor(w, h, solid = () => false) {
    if (w % 32 || w < 32 || h < 1) throw new Error(`the gas is ${w} by ${h}: its width goes by 32s`);
    Object.assign(this, { w, h, row: w / 32, steps: 0 });
    this.planes = Array.from({ length: 4 }, () => new Int32Array(this.row * h));
    this.body = new Int32Array(this.row * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (solid(x, y)) this.body[y * this.row + (x >> 5)] |= 1 << (x & 31);
    this.spare = new Int32Array(this.row);
  }

  solid(x, y) { return ((this.body[y * this.row + (x >> 5)] >>> (x & 31)) & 1) === 1; }
  get(x, y) { let c = 0; for (let k = 0; k < 4; k++) c |= ((this.planes[k][y * this.row + (x >> 5)] >>> (x & 31)) & 1) << k; return c; }
  set(x, y, bits) {
    const i = y * this.row + (x >> 5), m = 1 << (x & 31);
    for (let k = 0; k < 4; k++) { if ((bits >> k) & 1) this.planes[k][i] |= m; else this.planes[k][i] &= ~m; }
  }

  collide() {
    const [e, n, w, s] = this.planes, body = this.body;
    for (let i = 0; i < e.length; i++) {
      const a = e[i], b = n[i], c = w[i], d = s[i], wall = body[i];
      const turn = ((a & c & ~b & ~d) | (b & d & ~a & ~c)) & ~wall;   // a head-on pair, and nothing else, in the open
      const across = (a ^ c) & wall, down = (b ^ d) & wall;           // in the body, the two of a line change places
      e[i] = a ^ turn ^ across;
      w[i] = c ^ turn ^ across;
      n[i] = b ^ turn ^ down;
      s[i] = d ^ turn ^ down;
    }
  }

  // Every particle one cell on (way 1) or back (way -1).
  stream(way) {
    this.along(this.planes[E], way);
    this.along(this.planes[W], -way);
    this.down(this.planes[N], -way);
    this.down(this.planes[S], way);
  }
  // A plane moved one cell along its rows, the ends joined.
  along(p, way) {
    const r = this.row;
    for (let y = 0, i = 0; y < this.h; y++, i += r) {
      if (way > 0) {
        let carry = p[i + r - 1] >>> 31;
        for (let k = i; k < i + r; k++) { const v = p[k]; p[k] = (v << 1) | carry; carry = v >>> 31; }
      } else {
        let carry = p[i] & 1;
        for (let k = i + r - 1; k >= i; k--) { const v = p[k]; p[k] = (v >>> 1) | (carry << 31); carry = v & 1; }
      }
    }
  }
  // A plane moved one row down, or up, the ends joined.
  down(p, way) {
    const r = this.row, last = (this.h - 1) * r;
    if (way > 0) { this.spare.set(p.subarray(last)); p.copyWithin(r, 0, last); p.set(this.spare, 0); }
    else { this.spare.set(p.subarray(0, r)); p.copyWithin(0, r); p.set(this.spare, last); }
  }

  forward() { this.collide(); this.stream(1); this.steps++; }
  back() { this.stream(-1); this.collide(); this.steps--; }
  // n steps on, or, n under nought, back.
  run(n) { for (; n > 0; n--) this.forward(); for (; n < 0; n++) this.back(); }

  // Particles, and their momentum along x and y: what each goes on being, but for what the body turns back.
  count() {
    let n = 0;
    for (const p of this.planes) for (let i = 0; i < p.length; i++) n += ones(p[i]);
    return n;
  }
  momentum() {
    const m = this.planes.map((p) => { let n = 0; for (let i = 0; i < p.length; i++) n += ones(p[i]); return n; });
    return [m[E] - m[W], m[S] - m[N]];
  }

  copy() { return this.planes.map((p) => p.slice()); }
  same(planes) { return this.planes.every((p, k) => p.every((v, i) => v === planes[k][i])); }
}

function ones(v) {
  v -= (v >>> 1) & 0x55555555;
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}

// ---- how the hangar's begins --------------------------------------------------------------------

export const TUNNEL = { w: 288, h: 176 };
export const LETTERS = 'SP1';

// The body in the tunnel: the craft from above, its nose into the stream, from its own numbers (craft-shape.js's halfSpan:
// the half-width of its plan at x, m, nose ahead). at: the nose, cells; long: cells from nose to tail.
export function planform(halfSpan, { nose, tail }, { x = 118, y = TUNNEL.h / 2, long = 150 } = {}) {
  const k = (nose - tail) / long;   // m a cell
  return (cx, cy) => { const back = cx + 0.5 - x; return back >= 0 && back <= long && Math.abs(cy + 0.5 - y) * k < halfSpan(nose - back * k); };
}

// The gas it begins with: the letters, thick with particles going every way, and a thin gas everywhere else that drifts
// toward the body. The seed is the hangar's own: it always begins the same.
export function begin(gas, glyph, { seed = 1961, thin = 0.075, drift = 0.055, thick = 0.62 } = {}) {
  const r = rng(seed), size = 7, high = 7 * size, wide = LETTERS.length * 6 * size - size, x0 = 4, y0 = Math.round((gas.h - high) / 2);
  const inked = (x, y) => {
    const u = Math.floor((x - x0) / size), v = Math.floor((y - y0) / size);
    if (x < x0 || x >= x0 + wide || v < 0 || v > 6) return false;
    const letter = Math.floor(u / 6), col = u % 6;
    return col < 5 && ((glyph(LETTERS[letter])[v] >> (4 - col)) & 1) === 1;
  };
  for (const p of gas.planes) p.fill(0);
  for (let y = 0; y < gas.h; y++) {
    for (let x = 0; x < gas.w; x++) {
      const on = inked(x, y), roll = [r(), r(), r(), r()];   // four each time, wherever it falls: the seed's order is the lattice's
      if (gas.solid(x, y)) continue;
      let c = 0;
      for (let k = 0; k < 4; k++) if (roll[k] < (on ? thick : k === E ? thin + drift : k === W ? thin - drift : thin)) c |= 1 << k;
      if (c) gas.set(x, y, c);
    }
  }
  gas.steps = 0;
  return gas;
}
