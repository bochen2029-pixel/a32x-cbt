// relief.mjs: the Earth as every map in the book draws it, whatever its projection: the coast, the country that is bare, and
// contours, as on the craft's own skin. Heights are NOAA's and greenness NASA's, by the page's own grids (web/src/earth-map.js),
// the coasts Natural Earth's (geo.mjs). Asked a place at a time, and traced into lines (trace.mjs). MIT.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { landGrids, readGrid } from '../../web/src/earth-map.js';
import { thin } from './chart.mjs';
import { isLand } from './geo.mjs';
import { fill, line, stroke } from './pen.mjs';
import { trace } from './trace.mjs';

const here = dirname(fileURLToPath(import.meta.url)), g = landGrids(), u = (lo) => (((lo + 180) / 360) % 1 + 1) % 1, v = (la) => (90 - la) / 180;
/** m over the sea, under it negative; and how green, 0 bare to 1. */
export const heightAt = (la, lo) => readGrid(g.height, g.hw, g.hh, u(lo), v(la));
export const greenAt = (la, lo) => readGrid(g.green, g.gw, g.gh, u(lo), v(la)) / GREENEST;
const GREENEST = g.green.reduce((a, b) => (b > a ? b : a), 0);
export const LEVELS = [500, 1000, 1500, 2000, 3000];

const kept = join(here, '..', 'out', 'maps.json'), mine = createHash('sha256').update(['relief.mjs', 'trace.mjs', 'geo.mjs'].map((f) => readFileSync(join(here, f), 'utf8')).join('')).update(readFileSync(join(here, '..', '..', 'web', 'data', 'earth.js'))).update(readFileSync(join(here, '..', '..', 'web', 'data', 'land.js'))).digest('hex').slice(0, 16);
let book = null;
/** What was worked out once is kept beside the book (out/maps.json): by a name and whatever it was worked out from. */
export function remember(name, from, make) {
  if (!book) { book = existsSync(kept) ? JSON.parse(readFileSync(kept, 'utf8')) : {}; if (book.mine !== mine) book = { mine }; }
  const mark = createHash('sha256').update(JSON.stringify(from)).digest('hex').slice(0, 16);
  if (book[name]?.mark !== mark) { book[name] = { mark, got: make() }; mkdirSync(dirname(kept), { recursive: true }); writeFileSync(kept, JSON.stringify(book)); }
  return book[name].got;
}
const near = (loops, d) => loops.map((l) => l.map((p) => p.map((q) => Math.round(q * d) / d)));

/** The land over a sheet of (a, b): where(a, b) gives [lat, lon] or null off the Earth. a, b: [from, to, steps]; round: how finely kept. */
export function survey(where, a, b, { round = 1000, levels = LEVELS } = {}) {
  const ask = (f) => (p, q) => { const w = where(p, q); return Boolean(w) && f(w[0], w[1]); }, coarse = ([s, e, m]) => [s, e, Math.max(8, Math.round(m * 0.6))], sheet = { u: a, v: b }, rough = { u: coarse(a), v: coarse(b), close: 5 };
  return {
    land: near(trace(ask(isLand), sheet), round), bare: near(trace(ask((la, lo) => greenAt(la, lo) < 0.34 && isLand(la, lo)), rough), round),
    high: levels.map((h) => near(trace(ask((la, lo) => heightAt(la, lo) > h && isLand(la, lo)), rough), round)),
  };
}
/** Those lines through a projection, on the page. */
export function lay(S, to, { tol = 0.14, coast = 0.55, dim = 1, c = '#cfe9d6' } = {}) {
  const way = (loops, t = tol) => loops.map((l) => thin(l.map((p) => to(p[0], p[1])), t)).filter((l) => l.length > 3).map((l) => line(l, true)).join(''), land = way(S.land), out = [];
  out.push(fill(land, { c: '#2f5b48', o: 0.95 * dim, rule: 'evenodd' }));
  const bare = way(S.bare, tol * 1.6); if (bare) out.push(fill(bare, { c: '#a98c5c', o: 0.42 * dim, rule: 'evenodd' }));
  for (const h of S.high) { const d = way(h, tol * 1.6); if (d) out.push(fill(d, { c: '#f2e6cf', o: 0.085 * dim, rule: 'evenodd' }), stroke(d, { w: 0.28, c: '#e9f3e6', o: 0.42 * dim })); }
  out.push(stroke(land, { w: coast, c, o: 0.9 * dim }));
  return out.join('');
}

/** The near side of the globe with its middle under `eye`: axes ex (right on the page), ey (up it), nHat (toward the eye), Earth-fixed unit
    vectors; its lines as (x, y) in Earth radii, kept by name. */
export function globeOf(name, { ex, ey, nHat }) {
  const at = (x, y) => { const r2 = x * x + y * y; if (r2 >= 0.99999) return null; const z = Math.sqrt(1 - r2), p = [0, 1, 2].map((i) => ex[i] * x + ey[i] * y + nHat[i] * z); return [(Math.asin(p[2]) * 180) / Math.PI, (Math.atan2(p[1], p[0]) * 180) / Math.PI]; };
  return remember(name, [ex, ey, nHat].map((v) => v.map((q) => Math.round(q * 1e4) / 1e4)), () => survey(at, [-1, 1, 320], [-1, 1, 320], { round: 2000 }));
}
