// The globe's land, painted by code from the packed numbers of data/earth.js: for every cell of a coarse map, what
// the bare ground there looks like, what grows on it at this time of year and how much of the ground it hides, how
// much snow lies, and which way the country slopes. The shader (earth.js) lays its own fine grain between the two
// tones, so a cell half wooded is woods and clearings and not a blend of both. No three.js and no browser here:
// the tests read it. MIT.
//
// The tones are linear reflectances, chosen by this project against the range NASA's Blue Marble gives for each
// kind of country; the bare ground's come from that data itself. The seasons are a plain model of the year's
// temperature by latitude and height, and of leaves and grass that follow it.

import { COVER, GREEN, RELIEF, SOIL_BLUE, SOIL_LIGHT, SOIL_RED } from '../data/earth.js';
import { unpack } from './earth-pack.js';

export const KINDS = ['water', 'needle forest', 'broad evergreen forest', 'broadleaf and mixed forest', 'shrub', 'savanna', 'grass', 'wetland', 'crops', 'town', 'crops among woods', 'ice', 'bare'];
// each kind's tone with its leaves on and off, and how much of the ground a full growth of it hides
const TONES = [
  null,
  { on: [0.011, 0.023, 0.010], off: [0.017, 0.024, 0.014], hides: 0.97 },
  { on: [0.009, 0.026, 0.006], off: [0.012, 0.028, 0.007], hides: 1.0 },
  { on: [0.019, 0.040, 0.010], off: [0.078, 0.055, 0.033], hides: 0.95 },
  { on: [0.062, 0.064, 0.029], off: [0.098, 0.079, 0.044], hides: 0.75 },
  { on: [0.048, 0.063, 0.017], off: [0.125, 0.095, 0.044], hides: 0.9 },
  { on: [0.060, 0.083, 0.023], off: [0.162, 0.126, 0.064], hides: 0.92 },
  { on: [0.014, 0.031, 0.013], off: [0.044, 0.043, 0.025], hides: 0.95 },
  { on: [0.047, 0.087, 0.017], off: [0.146, 0.110, 0.061], hides: 0.9 },
  { on: [0.115, 0.112, 0.107], off: [0.120, 0.114, 0.106], hides: 0.8 },
  { on: [0.036, 0.067, 0.014], off: [0.108, 0.085, 0.047], hides: 0.92 },
  { on: [0.80, 0.86, 0.92], off: [0.80, 0.86, 0.92], hides: 1.0 },
  { on: [0.065, 0.068, 0.034], off: [0.105, 0.086, 0.050], hides: 0.6 },
];
const SHORE = 15, LAND = RELIEF.levels - 2 - SHORE;   // the heights' coding (tools/earth.mjs)

let grids = null;
/** The packed grids, unpacked once: heights (m, the sea's depths to 200 m under nought), kinds, greenness, bare ground's tone. */
export function landGrids() {
  if (grids) return grids;
  const r = unpack(RELIEF), height = new Float32Array(r.length);
  for (let i = 0; i < r.length; i++) height[i] = r[i] > SHORE ? 8000 * ((r[i] - SHORE - 1) / LAND) ** 2 + 1 : -200 * (1 - r[i] / SHORE) ** 2;
  const l = unpack(SOIL_LIGHT), sr = unpack(SOIL_RED), sb = unpack(SOIL_BLUE), soil = new Float32Array(l.length * 3);
  for (let i = 0; i < l.length; i++) {
    const g = 0.6 * (l[i] / (SOIL_LIGHT.levels - 1)) ** 2;
    soil[i * 3] = g * 2 ** ((2 * sr[i]) / (SOIL_RED.levels - 1));
    soil[i * 3 + 1] = g;
    soil[i * 3 + 2] = g * (0.1 + (0.8 * sb[i]) / (SOIL_BLUE.levels - 1));
  }
  grids = {
    height, hw: RELIEF.w, hh: RELIEF.h, kinds: unpack(COVER), kw: COVER.w, kh: COVER.h,
    green: unpack(GREEN), gw: GREEN.w, gh: GREEN.h, soil, sw: SOIL_LIGHT.w, sh: SOIL_LIGHT.h,
  };
  return grids;
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// The day of the year, 1 to 366, of a Julian date.
export function dayOfYear(jd) {
  const d = new Date((jd - 2440587.5) * 86400000);
  return Math.floor((d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000) + 1;
}
// How far into summer a place is, 1 at the height of it to -1 at midwinter, some weeks after the solstices as the
// air's warmth is; and its mean temperature, deg C, by latitude and height: 30 at the equator, 10 at 45 degrees.
export function summer(latDeg, day) { return Math.cos((2 * Math.PI * (day - 206)) / 365.25) * (latDeg >= 0 ? 1 : -1); }
export function temperature(latDeg, heightM, day) {
  const a = Math.abs(latDeg), s = Math.sin((latDeg * Math.PI) / 180);
  const swing = Math.min(20, Math.max(1, (a - 8) * 0.42)) * (latDeg >= 0 ? 1 : 0.45);   // the south's sea keeps its year even
  return 30 - 40 * s * s + swing * summer(latDeg, day) - 0.0065 * Math.max(0, heightM);
}
// Europe's warmth from the North Atlantic: 11 degrees over Norway's coast, nothing by the Urals.
const drift = (lat, lon) => 11 * Math.exp(-(((lat - 60) / 13) ** 2) - ((lon - 2) / 24) ** 2);

// A grid of numbers read between its cells: x wraps round, y stops at the poles. u, v: 0 to 1.
export function readGrid(a, w, h, u, v, n = 1, c = 0) {
  const x = u * w - 0.5, y = Math.min(h - 1, Math.max(0, v * h - 0.5));
  const x0 = Math.floor(x), y0 = Math.min(h - 1, Math.floor(y)), fx = x - x0, fy = y - y0, y1 = Math.min(h - 1, y0 + 1);
  const xa = ((x0 % w) + w) % w, xb = (xa + 1) % w;
  const p = (yy, xx) => a[(yy * w + xx) * n + c];
  return (p(y0, xa) * (1 - fx) + p(y0, xb) * fx) * (1 - fy) + (p(y1, xa) * (1 - fx) + p(y1, xb) * fx) * fy;
}

const enc = new Uint8Array(4097);   // linear to the sRGB byte, by table
for (let i = 0; i <= 4096; i++) { const c = i / 4096; enc[i] = Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)); }
const toByte = (c) => enc[Math.round(4096 * clamp01(c))];

// Kinds with the shore's carried a few cells out over the water, so that a coast finer than the cells never shows a
// cell's want of land.
function spread(kinds, w, h, passes) {
  let from = kinds;
  for (let p = 0; p < passes; p++) {
    const to = from.slice();
    for (let y = 1; y < h - 1; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (from[i]) continue;
        const l = y * w + ((x + w - 1) % w), r = y * w + ((x + 1) % w);
        const k = from[l] || from[r] || from[i - w] || from[i + w];
        if (k) to[i] = k === 9 || k === 11 ? (from[r] || k) : k;
      }
    }
    from = to;
  }
  return from;
}

/**
 * The land painted on a map w texels round, half as many from pole to pole, for a day of the year. Two pictures of
 * four bytes a texel: ground (the bare ground's tone, sRGB; how much snow or ice lies, linear) and growth (what grows
 * on it, sRGB; how much of the ground it hides).
 */
export function paintLand(w = 2048, day = 316) {
  const G = landGrids(), h = w >> 1, ground = new Uint8Array(w * h * 4), growth = new Uint8Array(w * h * 4);
  const kinds = spread(G.kinds, G.kw, G.kh, 3), kx = G.kw / w, ky = G.kh / h;
  // the greenness carried out over the water with the kinds
  const green = new Float32Array(G.green.length);
  for (let y = 0; y < G.gh; y++) {
    for (let x = 0; x < G.gw; x++) {
      const i = y * G.gw + x;
      let g = G.green[i];
      if (!g && y > 1 && y < G.gh - 2) g = Math.max(G.green[y * G.gw + ((x + 1) % G.gw)], G.green[y * G.gw + ((x + G.gw - 1) % G.gw)], G.green[i - G.gw], G.green[i + G.gw]) * (G.height[i] < 0 ? 1 : 0);
      green[i] = (g / (GREEN.levels - 1)) * 0.92;
    }
  }
  // where each column of the map falls between a grid's cells, once for all rows
  const across = (gw) => {
    const a = new Int32Array(w), b = new Int32Array(w), f = new Float32Array(w);
    for (let x = 0; x < w; x++) { const p = ((x + 0.5) / w) * gw - 0.5, k = Math.floor(p); a[x] = (k + gw) % gw; b[x] = (k + 1) % gw; f[x] = p - k; }
    return { a, b, f };
  };
  const A = across(G.gw), H = across(G.hw), S = across(G.sw), K = new Int32Array(w);
  for (let x = 0; x < w; x++) K[x] = Math.floor((x + 0.5) * kx);
  const down = (v, gh) => { const p = Math.min(gh - 1, Math.max(0, v * gh - 0.5)), k = Math.min(gh - 2, Math.floor(p)); return [k, p - k]; };
  const row = (grid, gw, k, f, X, x) => { const p = k * gw, q = p + gw, a = grid[p + X.a[x]], b = grid[p + X.b[x]], c = grid[q + X.a[x]], d = grid[q + X.b[x]], t = X.f[x]; return (a + (b - a) * t) * (1 - f) + (c + (d - c) * t) * f; };
  for (let y = 0; y < h; y++) {
    const v = (y + 0.5) / h, lat = 90 - 180 * v, su = summer(lat, day), a = Math.abs(lat);
    const Ky = Math.min(G.kh - 1, Math.floor((y + 0.5) * ky)) * G.kw, [gy, gf] = down(v, G.gh), [hy, hf] = down(v, G.hh), [sy, sf] = down(v, G.sh), warm = temperature(lat, 0, day);
    // leaves and grass: full through the summer half of the year, off in the winter's, more so far from the equator
    const turn = smooth(18, 40, a), leaf = 1 - turn * smooth(0.35, -0.75, su), grass = leaf ** 1.4;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, k = kinds[Ky + K[x]];
      if (!k) continue;
      const T = TONES[k], g = row(green, G.gw, gy, gf, A, x), ht = Math.max(0, row(G.height, G.hw, hy, hf, H, x));
      const keep = k === 1 || k === 2 ? 1 : k === 6 || k === 8 || k === 10 ? grass : leaf;
      const p = sy * G.sw, q = p + G.sw, sa = S.a[x], sb = S.b[x], t = S.f[x];
      for (let c = 0; c < 3; c++) {
        growth[i + c] = toByte(T.off[c] + (T.on[c] - T.off[c]) * keep);
        const m = G.soil[(p + sa) * 3 + c], n = G.soil[(p + sb) * 3 + c], o = G.soil[(q + sa) * 3 + c], r = G.soil[(q + sb) * 3 + c];
        ground[i + c] = toByte((m + (n - m) * t) * (1 - sf) + (o + (r - o) * t) * sf);
      }
      growth[i + 3] = Math.round(255 * (k === 9 ? 0.8 : k === 11 ? 0 : clamp01((g - 0.07) / 0.55) * T.hides));
      // snow: where the month is well under freezing and there is water to fall; high dry country keeps bare
      let snow = 1;
      if (k !== 11) {
        const lon = (360 * (x + 0.5)) / w - 180, dry = 1 - smooth(0.1, 0.34, g);
        snow = smooth(-2 - 21 * dry, -12 - 25 * dry, warm - 0.0065 * ht + (lat > 30 && lon > -40 && lon < 65 ? drift(lat, lon) : 0));
      }
      ground[i + 3] = Math.round(255 * snow);
    }
  }
  return { w, h, ground, growth };
}

/**
 * The country's shape on the heights' own grid, four bytes a cell: its slope east and north (127.5 level, and the
 * root of the slope either way, 0.06 at the ends), its height (the root of the share of 8 km), and in the last on
 * land how much of the cell is tilled, at sea how shallow it is.
 */
export const STEEPEST = 0.06;
export function paintShape() {
  const G = landGrids(), { hw: w, hh: h, height } = G, out = new Uint8Array(w * h * 4);
  const kx = G.kw / w, ky = G.kh / h, cell = (Math.PI * 6371000) / h;
  const put = (s) => Math.round(127.5 + 127.5 * Math.sign(s) * Math.sqrt(Math.min(1, Math.abs(s) / STEEPEST)));
  for (let y = 0; y < h; y++) {
    const lat = Math.PI * (0.5 - (y + 0.5) / h), up = Math.max(0, y - 1) * w, dn = Math.min(h - 1, y + 1) * w, wide = 2 * cell * Math.max(0.1, Math.cos(lat));
    for (let x = 0; x < w; x++) {
      const i = y * w + x, l = Math.max(0, height[y * w + ((x + w - 1) % w)]), r = Math.max(0, height[y * w + ((x + 1) % w)]);
      out[i * 4] = put((r - l) / wide);
      out[i * 4 + 1] = put((Math.max(0, height[up + x]) - Math.max(0, height[dn + x])) / (2 * cell));
      out[i * 4 + 2] = Math.round(255 * Math.sqrt(Math.min(1, Math.max(0, height[i]) / 8000)));
      if (height[i] <= 0) { out[i * 4 + 3] = Math.round(255 * (1 - Math.sqrt(Math.min(1, -height[i] / 200)))); continue; }
      let tilled = 0, n = 0;
      for (let v = Math.floor(y * ky); v < Math.ceil((y + 1) * ky); v++) for (let u = Math.floor(x * kx); u < Math.ceil((x + 1) * kx); u++) { const k = G.kinds[v * G.kw + (u % G.kw)]; tilled += k === 8 ? 1 : k === 10 ? 0.6 : 0; n++; }
      out[i * 4 + 3] = Math.round((255 * tilled) / n);
    }
  }
  return { w, h, data: out };
}
