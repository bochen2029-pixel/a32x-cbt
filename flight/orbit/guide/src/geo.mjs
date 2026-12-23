// geo.mjs: the real map under the flight. The page's own coastlines (web/data/land.js: Natural Earth, public domain),
// as rings of degrees; whether a place is land; and the coasts projected, for the maps. MIT.

import { LAKES, LAND } from '../../web/data/land.js';
import { ringsOf } from '../../web/src/land.js';
import { RE, WE, add, cross, dot, length, scale, sub, unit } from '../../web/src/frames.js';
import { placeEci } from './flight.mjs';
import { n } from './pen.mjs';

const D = Math.PI / 180;
const boxed = (rings) => rings.map((r) => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, y] of r) { if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > d) d = y; } return { r, a, b, c, d }; });
const land = boxed(ringsOf(LAND)), lakes = boxed(ringsOf(LAKES));
// every coast's edges by the band of latitude they cross, so that a place is asked of the few that matter to it
const BAND = 0.25, banded = (set) => { const b = Array.from({ length: 180 / BAND + 1 }, () => []); for (const { r } of set) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if (yi === yj) continue; for (let k = Math.max(0, Math.floor((Math.min(yi, yj) + 90) / BAND)); k <= Math.min(b.length - 1, Math.floor((Math.max(yi, yj) + 90) / BAND)); k++) b[k].push(xi, yi, xj, yj); } return b.map((q) => Float64Array.from(q)); };
const landIn = banded(land), lakesIn = banded(lakes);
const inside = (bands, lat, lon) => {
  const e = bands[Math.min(bands.length - 1, Math.max(0, Math.floor((lat + 90) / BAND)))]; let odd = false;
  for (let i = 0; i < e.length; i += 4) { const yi = e[i + 1], yj = e[i + 3]; if ((yi > lat) !== (yj > lat) && lon < ((e[i + 2] - e[i]) * (lat - yi)) / (yj - yi) + e[i]) odd = !odd; }
  return odd;
};
export const isLand = (lat, lon) => inside(landIn, lat, lon) && !inside(lakesIn, lat, lon);

/** Great-circle metres between two places, degrees. */
export const apart = (la1, lo1, la2, lo2) => { const a = Math.sin(((la2 - la1) * D) / 2) ** 2 + Math.cos(la1 * D) * Math.cos(la2 * D) * Math.sin(((lo2 - lo1) * D) / 2) ** 2; return 2 * RE * Math.asin(Math.min(1, Math.sqrt(a))); };

/** The coasts on a flat map: longitudes across, latitudes up, equal steps for both. box: west, east, south, north. */
export function flatCoasts({ box: [w, e, s, nn], at: [x, y, k], least = 0, set = land }) {
  let d = '';
  for (const { r, a, b, c, d: top } of set) {
    if (b < w || a > e || top < s || c > nn || Math.max(b - a, top - c) * k < least) continue;
    let last = null;
    const pts = r.map(([lo, la]) => [x + (lo - w) * k, y + (nn - la) * k]);
    let seg = '';
    pts.forEach((p, i) => { if (!last || i === pts.length - 1 || Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.45) { seg += `${seg ? 'L' : 'M'}${n(p[0], 1)} ${n(p[1], 1)}`; last = p; } });
    d += `${seg}Z`;
  }
  return d;
}
export const flatLakes = (o) => flatCoasts({ ...o, set: lakes });

/** The coasts on a globe seen from outside along `eye` (a unit vector, Earth-fixed), `up` the way up the page: only the
    near side. Returns the path; R the globe's radius on the page, points. */
export function globeCoasts({ ex, ey, eye, cx, cy, R, turn = 0, least = 1.2 }) {
  let d = '';
  const ct = Math.cos(turn), st = Math.sin(turn);
  for (const { r, a, b, c, d: top } of land) {
    if (((Math.max(b - a, top - c) * D) * R) < least) continue;
    let pen = false, last = null;
    for (const [lo, la] of r) {
      const x0 = Math.cos(la * D) * Math.cos(lo * D), y0 = Math.cos(la * D) * Math.sin(lo * D), z = Math.sin(la * D), p = [ct * x0 - st * y0, st * x0 + ct * y0, z];
      if (dot(p, eye) < 0) { pen = false; continue; }
      const q = [cx + dot(p, ex) * R, cy - dot(p, ey) * R];
      if (pen && last && Math.hypot(q[0] - last[0], q[1] - last[1]) < 0.4) continue;
      d += `${pen ? 'L' : 'M'}${n(q[0], 1)} ${n(q[1], 1)}`; pen = true; last = q;
    }
  }
  return d;
}

/** The plane an orbit lies in, from two of its moments: its normal, and the page's axes, north as nearly up as it goes. */
export function orbitPlane(a, b) {
  const ra = placeEci([a.siteE, a.siteN, a.siteU], a.t), rb = placeEci([b.siteE, b.siteN, b.siteU], b.t), nHat = unit(cross(ra, rb));
  const ey = unit(sub([0, 0, 1], scale(nHat, nHat[2]))), ex = cross(ey, nHat);
  return { nHat, ex, ey };
}
export const eci = (m) => placeEci([m.siteE, m.siteN, m.siteU], m.t);
export { D, RE, WE, add, cross, dot, length, scale, sub, unit };

/** The country round the runway, 300 km each way (web/data/country.js: Natural Earth, public domain): its lakes, towns, rivers and roads as
    lines of [longitude, latitude]; kind 0 is a large river, an interstate. */
export async function homeCountry() {
  const { ORIGIN, UNIT, ...sets } = await import('../../web/data/country.js'), { decodePoints } = await import('../../web/src/land.js'), out = {};
  for (const [name, set] of Object.entries(sets)) {
    if (!set?.points) continue;
    const p = decodePoints(set.points); let i = 0; out[name.toLowerCase()] = set.lengths.map((len, q) => { const l = Array.from({ length: len }, (_, j) => [ORIGIN[0] + p[2 * (i + j)] * UNIT, ORIGIN[1] + p[2 * (i + j) + 1] * UNIT]); i += len; return { kind: set.kinds[q], l }; });
  }
  return out;
}
