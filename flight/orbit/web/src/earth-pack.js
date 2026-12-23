// Packing the globe's maps (data/earth.js): grids of small whole numbers, a byte or less a cell, squeezed by an
// adaptive binary arithmetic coder with what surrounds each cell as its context, and written as base64. The same
// few lines walk a grid whether it is being packed (tools/earth.mjs) or unpacked (the page), with a coder that
// either writes the bit it is given or gives back the bit it reads, so the two cannot come apart. A map of the
// world's heights at 20 km a cell comes to about a third of what a PNG of it would. MIT.
//
// The coder is the textbook one (Witten, Neal and Cleary, 1987) in its two-symbol form; each context keeps two
// running estimates of its next bit, one quick to change and one slow, and codes by their mean.

const fromB64 = (b64) => {
  const bin = typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('binary');
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
};
const toB64 = (bytes) => Buffer.from(bytes).toString('base64');   // packing is node's: the page only unpacks

class Coder {
  constructor(contexts) {
    this.fast = new Uint16Array(contexts).fill(32768);
    this.slow = new Uint16Array(contexts).fill(32768);
    this.lo = 0;
    this.hi = 0xffffffff;
  }

  // Where the range is cut for a context: the share of it, in 65,536ths, that a 1 takes.
  cut(k) {
    const p = Math.max(48, Math.min(65488, (this.fast[k] + this.slow[k]) >> 1)), span = this.hi - this.lo;
    return this.lo + Math.floor(span / 65536) * p;
  }

  learn(k, bit) {
    if (bit) { this.fast[k] += (65535 - this.fast[k]) >> 4; this.slow[k] += (65535 - this.slow[k]) >> 7; }
    else { this.fast[k] -= this.fast[k] >> 4; this.slow[k] -= this.slow[k] >> 7; }
  }
}

export class Writer extends Coder {
  constructor(contexts) { super(contexts); this.out = []; }

  bit(k, b) {
    const mid = this.cut(k);
    if (b) this.hi = mid; else this.lo = mid + 1;
    this.learn(k, b);
    while (((this.lo ^ this.hi) & 0xff000000) === 0) {
      this.out.push(this.hi >>> 24);
      this.lo = (this.lo << 8) >>> 0;
      this.hi = ((this.hi << 8) | 255) >>> 0;
    }
    return b;
  }

  end() { this.out.push(this.lo >>> 24, (this.lo >>> 16) & 255, (this.lo >>> 8) & 255, 255); return new Uint8Array(this.out); }
}

export class Reader extends Coder {
  constructor(contexts, bytes) {
    super(contexts);
    this.bytes = bytes;
    this.at = 0;
    this.x = 0;
    for (let i = 0; i < 4; i++) this.x = ((this.x << 8) | this.next()) >>> 0;
  }

  next() { return this.at < this.bytes.length ? this.bytes[this.at++] : 0; }

  bit(k) {
    const mid = this.cut(k), b = this.x <= mid ? 1 : 0;
    if (b) this.hi = mid; else this.lo = mid + 1;
    this.learn(k, b);
    while (((this.lo ^ this.hi) & 0xff000000) === 0) {
      this.lo = (this.lo << 8) >>> 0;
      this.hi = ((this.hi << 8) | 255) >>> 0;
      this.x = ((this.x << 8) | this.next()) >>> 0;
    }
    return b;
  }
}

// ---- a smooth field: heights, greenness ----------------------------------------------------------------------
// Each cell is guessed from its neighbours to the west and north (the median of west, north and their gradient,
// as JPEG-LS does), and what is coded is how far off the guess is: nought or not, which way, and how much, by
// steps that each learn their own odds in the light of how rough the ground round it is.
const ROUGH = [0, 1, 2, 3, 5, 8, 12, 18, 27, 40, 60, 90];
const STEPS = 20;
const FIELD_CONTEXTS = ROUGH.length * 3 * 3 + ROUGH.length * 3 + ROUGH.length * STEPS + 64;
const roughBin = new Uint8Array(1024);
for (let i = 0, b = 0; i < roughBin.length; i++) { while (b + 1 < ROUGH.length && i >= ROUGH[b + 1]) b++; roughBin[i] = b; }

function walkField(c, w, h, levels, v, packing) {
  const Z = 0, S = ROUGH.length * 9, M = S + ROUGH.length * 3, E = M + ROUGH.length * STEPS;
  let last = 0;   // how the last cell's guess fared: 0 right, 1 low, 2 high
  for (let y = 0; y < h; y++) {
    const row = y * w, up = row - w;
    for (let x = 0; x < w; x++) {
      const i = row + x;
      const N = y > 0 ? v[up + x] : x > 0 ? v[i - 1] : 0, W = x > 0 ? v[i - 1] : N;
      const NW = y > 0 && x > 0 ? v[up + x - 1] : N, NE = y > 0 ? v[up + (x + 1 < w ? x + 1 : 0)] : N, WW = x > 1 ? v[i - 2] : W;
      const lo = Math.min(W, N), hi = Math.max(W, N), g = W + N - NW;
      let guess = NW >= hi ? lo : NW <= lo ? hi : g;
      guess = (3 * guess + ((W + NE + 1) >> 1) + 2) >> 2;
      const rough = roughBin[Math.min(1023, Math.abs(W - NW) + Math.abs(N - NW) + Math.abs(NE - N) + (Math.abs(W - WW) >> 1))];
      const flat = (N === W ? 1 : 0) + (N === NE ? 1 : 0);
      let d = packing ? v[i] - guess : 0;
      if (c.bit(Z + (rough * 3 + flat) * 3 + last, d === 0 ? 1 : 0)) { last = 0; if (!packing) v[i] = guess; continue; }
      const low = guess === 0 ? 0 : guess === levels - 1 ? 1 : c.bit(S + rough * 3 + last, d < 0 ? 1 : 0);
      let m = packing ? Math.abs(d) - 1 : 0, k = 0;
      while (k < STEPS && c.bit(M + rough * STEPS + k, packing ? (m > k ? 1 : 0) : 0)) k++;
      if (k === STEPS) {   // a cliff: the rest as a plain number, five bits' length first
        let rest = packing ? m - STEPS : 0, n = 0;
        while (n < 9 && c.bit(E + n, packing ? (rest >= (1 << (n + 1)) - 1 ? 1 : 0) : 0)) n++;
        const base = (1 << n) - 1;
        let bits = packing ? rest - base : 0, got = 0;
        for (let b = n - 1; b >= 0; b--) got |= c.bit(E + 16 + n * 4 + Math.min(3, n - 1 - b), (bits >> b) & 1) << b;
        k = STEPS + base + got;
      }
      m = k + 1;
      last = low ? 1 : 2;
      if (!packing) v[i] = guess + (low ? -m : m);
    }
  }
}

// ---- a map of kinds: the land's cover ------------------------------------------------------------------------
// Each cell is first asked whether it is as the one to its west, then the one to its north, then the one between
// them, and only then named, bit by bit, among the kinds, in the light of its neighbours' kinds.
function walkKinds(c, w, h, levels, v, packing) {
  const bits = Math.ceil(Math.log2(levels)), tree = 1 << bits;
  const same = 0, base = 81 * levels;
  for (let y = 0; y < h; y++) {
    const row = y * w, up = row - w;
    for (let x = 0; x < w; x++) {
      const i = row + x;
      const N = y > 0 ? v[up + x] : 0, W = x > 0 ? v[i - 1] : N, NW = y > 0 && x > 0 ? v[up + x - 1] : N, NE = y > 0 ? v[up + (x + 1 < w ? x + 1 : 0)] : N;
      const NN = y > 1 ? v[up - w + x] : N, WW = x > 1 ? v[i - 2] : W;
      const alike = (W === N ? 1 : 0) + (W === NW ? 1 : 0) + (N === NE ? 1 : 0) + (N === NW ? 1 : 0);
      const run = (WW === W ? 1 : 0) + (NN === N ? 1 : 0);
      const ctx = same + (alike * 3 + run) * 5;
      if (c.bit(ctx * levels + W, packing ? (v[i] === W ? 1 : 0) : 0)) { if (!packing) v[i] = W; continue; }
      if (N !== W && c.bit((ctx + 1) * levels + N, packing ? (v[i] === N ? 1 : 0) : 0)) { if (!packing) v[i] = N; continue; }
      if (NE !== W && NE !== N && c.bit((ctx + 2) * levels + NE, packing ? (v[i] === NE ? 1 : 0) : 0)) { if (!packing) v[i] = NE; continue; }
      let node = 1;
      for (let b = bits - 1; b >= 0; b--) node = (node << 1) | c.bit(base + W * tree + node, packing ? (v[i] >> b) & 1 : 0);
      if (!packing) v[i] = node - tree;
    }
  }
}
const kindContexts = (levels) => 81 * levels + levels * (1 << Math.ceil(Math.log2(levels)));

/** A grid of w by h whole numbers under `levels`, packed: base64. kinds: names rather than amounts. */
export function pack(values, w, h, levels, kinds = false) {
  if (values.length !== w * h) throw new Error(`pack: ${values.length} values for ${w} by ${h}`);
  for (const v of values) if (!(v >= 0 && v < levels)) throw new Error(`pack: ${v} is not under ${levels}`);
  const c = new Writer(kinds ? kindContexts(levels) : FIELD_CONTEXTS);
  (kinds ? walkKinds : walkField)(c, w, h, levels, values, true);
  return toB64(c.end());
}

/** And unpacked: a Uint8Array of w times h. Refuses a grid that does not come out as it went in. */
export function unpack({ w, h, levels, kinds = false, data, sum }) {
  const v = new Uint8Array(w * h);
  const c = new Reader(kinds ? kindContexts(levels) : FIELD_CONTEXTS, fromB64(data));
  (kinds ? walkKinds : walkField)(c, w, h, levels, v, false);
  if (sum !== undefined && sumOf(v) !== sum) throw new Error('the globe\'s data did not unpack: the page is damaged');
  return v;
}

// A check on the whole grid: Fletcher's, over bytes.
export function sumOf(v) {
  let a = 1, b = 0;
  for (let i = 0; i < v.length; i++) { a = (a + v[i]) % 65521; b = (b + a) % 65521; }
  return b * 65536 + a;
}
