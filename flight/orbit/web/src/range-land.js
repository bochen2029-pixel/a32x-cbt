// The Range as the page knows it (core/orbit_range.h): read from the core, so that what is drawn is what is met. The coarse table, once; the net's
// corners near the eye, piece by piece as it comes; the Way through; and which squares of ground to draw how finely from where the eye is. No
// three.js here: the tests read it. MIT.

import { RE, siteAxes } from './frames.js';

export const RANGE = { lat: 37.5, lon: -105.5, half: 32768, out: 31000, net: 4, tile: 32, table: 2048, cell: 32, top: 3600, units: 8 };   // orbit_range.h's and range_plan.h's; a test reads the headers
export const WAY = ['x', 'y', 'z', 'floor', 'rim', 'along', 'hx', 'hy'];

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const here = siteAxes(RANGE.lat, RANGE.lon);

/** The Range's own map against the site frame of a start point: places there and back, and its axes as the page draws. */
export function mapFrom(lat0, lon0) {
  const s = siteAxes(lat0, lon0), seen = (v) => [dot(v, s.east), dot(v, s.north), dot(v, s.up)];
  const E = seen(here.east), N = seen(here.north), U = seen(here.up);
  return {
    E, N, U,
    // a point of the site frame: m east and north on the Range's map, and m over the sphere
    of(p) {
      const q = [p[0], p[1], p[2] + RE], r = Math.sqrt(dot(q, q)), k = RE / r;
      return [dot(q, E) * k, dot(q, N) * k, r - RE, dot(q, U) > 0];
    },
    // and back
    at(x, y, h) {
      const z = Math.sqrt(RE * RE - x * x - y * y), k = (RE + h) / RE;
      return [0, 1, 2].map((i) => (E[i] * x + N[i] * y + U[i] * z) * k - (i === 2 ? RE : 0));
    },
  };
}

export class RangeLand {
  constructor(core) {
    this.m = core.m;
    for (const f of ['_oc_range_table', '_oc_range_tile', '_oc_range_way_out', '_oc_range_height']) if (typeof this.m[f] !== 'function') throw new Error(`the flight core has no ${f}: rebuild it`);
    const n = RANGE.table;
    this.table = new Int16Array(this.m.HEAPF64.buffer, this.m._oc_range_table(), n * n).slice();   // its own copy: the graphics card is sent it whole
    const at = this.m._oc_range_way_out() / 8, len = this.m._oc_range_way_out_len(), H = this.m.HEAPF64;
    if (len % WAY.length) throw new Error('the core and the page do not tell the Way alike: rebuild one of them');
    this.way = Array.from({ length: len / WAY.length }, (_, i) => Object.fromEntries(WAY.map((k, j) => [k, H[at + i * WAY.length + j]])));
    this.pyramid();
  }

  /** The corners of one piece of the net, 33 a side, two numbers each: the ground, and the ground without what is finer than the table. */
  tile(i, j) { return new Float32Array(this.m.HEAPF64.buffer, this.m._oc_range_tile(i, j), (RANGE.tile + 1) ** 2 * 2); }

  /** The table's height at a place of the map, m, between its places in a straight line: for whatever wants no more than that. */
  rough(x, y) {
    const n = RANGE.table, u = (x + RANGE.half) / RANGE.cell, v = (y + RANGE.half) / RANGE.cell;
    if (u < 0 || v < 0 || u >= n - 1 || v >= n - 1) return 0;
    const i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, a = this.table, k = j * n + i;
    return ((a[k] * (1 - s) + a[k + 1] * s) * (1 - t) + (a[k + n] * (1 - s) + a[k + n + 1] * s) * t) / RANGE.units;
  }

  /** The very ground at a latitude and a longitude, m: the core's own answer. */
  height(lat, lon) { return this.m._oc_range_height(lat, lon); }

  // The least and the most the ground is in every square of the tree: level 0 is 4 cells of the table a side, 128 m, each next one twice that.
  pyramid() {
    const n = RANGE.table, a = this.table;
    this.low = [];
    this.high = [];
    for (let level = 0, m = n / 4; m >= 1; level++, m /= 2) {
      const lo = new Int16Array(m * m), hi = new Int16Array(m * m);
      for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
        let l = 32767, h = 0;
        if (level === 0) {
          for (let q = j * 4; q <= Math.min(n - 1, j * 4 + 4); q++) for (let p = i * 4, k = q * n + p; p <= Math.min(n - 1, i * 4 + 4); p++, k++) { const v = a[k]; if (v < l) l = v; if (v > h) h = v; }
        } else {
          const L = this.low[level - 1], M = this.high[level - 1], w = 2 * m;
          for (const k of [2 * j * w + 2 * i, 2 * j * w + 2 * i + 1, (2 * j + 1) * w + 2 * i, (2 * j + 1) * w + 2 * i + 1]) { if (L[k] < l) l = L[k]; if (M[k] > h) h = M[k]; }
        }
        lo[j * m + i] = l;
        hi[j * m + i] = h;
      }
      this.low.push(lo);
      this.high.push(hi);
    }
    this.levels = this.low.length;
  }
}

export const SQUARES = 32;              // to a side of every piece drawn, whatever its size
export const FINE = 3;                  // the levels under this one are drawn from the net's own corners, those from it on from the table
export const sizeOf = (level) => SQUARES * RANGE.net * 2 ** level;   // m

/**
 * What to draw from an eye at (x, y, h) of the map: the squares of a quadtree, each as fine as its nearness asks. near: a square is cut in four
 * while it is nearer than so many times its size. fine(level, i, j): whether the net's corners there are at hand. seen(x, y, size, low, high): whether
 * the view has any of it. into(x, y, level, nearest, low, high) takes each.
 */
export function choose(land, eye, near, fine, seen, into) {
  const visit = (level, i, j) => {
    const size = sizeOf(level), x = i * size - RANGE.half, y = j * size - RANGE.half, m = RANGE.table / 4 / 2 ** level;
    const low = land.low[level][j * m + i] / RANGE.units - 30, high = land.high[level][j * m + i] / RANGE.units + 30;   // and what is finer than the table
    if (high <= 30) return;                                    // the plain: the globe draws it
    if (!seen(x, y, size, low, high)) return;
    const dx = Math.max(x - eye[0], 0, eye[0] - x - size), dy = Math.max(y - eye[1], 0, eye[1] - y - size), dz = Math.max(low - eye[2], 0, eye[2] - high);
    const off = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (level > 0 && off < near * size && (level > FINE || fine(level - 1, i, j))) {
      for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) visit(level - 1, 2 * i + a, 2 * j + b);
      return;
    }
    into(x, y, level, off, low, high);
  };
  visit(land.levels - 1, 0, 0);
}
