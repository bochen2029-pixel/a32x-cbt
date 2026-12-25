// What lies under a point: sea or land and how high, and whether a cloud stands over it and to what height. The same
// shapes the globe's shader draws (earth-cloud.js's lowAt and highAt, earth-cumulus.js's heap), worked out on the
// processor for one place at a time, so that whatever moves over the ground or the cloud tops (a shock's ring, a
// shadow, the mist when the craft is inside a cloud) can meet them where they are seen. Pure: the same place in the same
// day's weather gives the same answer, and nothing is kept. No three.js here. MIT.
//
//   const under = below(world, latDeg, lonDeg)   // earth.below(lat, lon) in the page, with the page's own weather
//   under.surface   'sea', 'land' or 'ice'
//   under.height    how high the country is there, m over the sea: for telling mountain from plain only, for the globe is
//                   drawn as a smooth sphere and its ground is met at 0
//   under.cloud     null under a clear sky, else { layer: 'low' or 'high', base, top (m), cover (0 to 1, how much it hides) },
//                   the highest that hides a tenth or more
//   under.covers    { low, high }: how much each layer hides there, 0 to 1
//   under.top       the height of the first thing drawn that is met on the way down, m over the sphere: the cloud's top, or 0

import { landGrids, readGrid } from './earth-map.js';
import { FAIR, LAYERS, STREETS, grainAt } from './earth-weather.js';

const D = Math.PI / 180, RE = 6371000;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
// earth-ground.js's TURN, by columns: a place in the noise block turned, so that its grid never shows
const turn = ([x, y, z]) => [0.36 * x - 0.8 * y + 0.48 * z, 0.48 * x + 0.6 * y + 0.64 * z, -0.8 * x + 0.6 * z];

/** The unit vector, Earth-fixed, of a latitude and longitude. */
export function direction(lat, lon) { const c = Math.cos(lat * D); return [c * Math.cos(lon * D), c * Math.sin(lon * D), Math.sin(lat * D)]; }

// The weather's four numbers at a place, 0 to 1 each.
export function weatherAt(world, lat, lon) {
  const { w, h, data } = world.weather, u = (((lon + 180) % 360) + 360) % 360 / 360, v = (90 - lat) / 180;
  return [0, 1, 2, 3].map((c) => readGrid(data, w, h, u, v, 4, c) / 255);
}

// How far low cloud stands over the bare share of the sky (earth-cloud.js, lowAt): over nought, there is some.
export function lowAt(world, e, w) {
  if (w[0] < 0.01) return -1;
  const q = e.map((c) => c * RE), s = world.start, off = Math.hypot(q[0] - s[0] * RE, q[1] - s[1] * RE, q[2] - s[2] * RE);
  const open = smooth(FAIR.clear, FAIR.clear * 1.7, off), at = (p, k, o, c) => grainAt(world.blocks, p[0] / k + o[0], p[1] / k + o[1], p[2] / k + o[2], c);
  const g = STREETS.along, on = STREETS.drawn * (q[0] * g[0] + q[1] * g[1] + q[2] * g[2]), s_ = q.map((v, i) => v - g[i] * on);   // drawn out along the wind
  const A = [0, 1, 2].map((c) => at(s_, 98000, [0.13, 0.13, 0.13], c)), t = turn(q), [grain, b] = [0, 2].map((c) => at(t, 11500, A.map((a) => 0.09 * a), c));
  const share = w[0] * mix(0.3 + 1.4 * A[1], 1, Math.max(w[1], smooth(0.55, 0.95, w[0])));
  let n = 0.36 * A[0] + 0.1 * A[2] + 0.4 * b + 0.14 * grain;
  if (w[1] > 0.05) {
    const cells = at(q, 170000, A.map((a) => 0.41 + 0.08 * (a - 0.5)), 2), rings = 0.6 * (1 - cells) + 0.26 * b + 0.14 * grain, sheet = 0.46 * cells + 0.16 * A[2] + 0.24 * b + 0.14 * A[0];
    n = w[1] < 0.5 ? mix(n, rings, 2 * w[1]) : mix(rings, sheet, 2 * w[1] - 1);
  }
  return clamp01((n - 0.5) * 1.8 + 0.5) - 1 + share - 0.6 * (1 - open);
}
// And high cloud (highAt), but for the fibres in it that are seen from under it: they take away as much as they add.
export function highAt(world, e, w) {
  if (w[2] < 0.02) return -1;
  const q = e.map((c) => c * RE), at = (x, y, z, c) => grainAt(world.blocks, x, y, z, c);
  const A = [0, 1, 2].map((c) => at(q[0] / 640000 + 0.6, q[1] / 640000 + 0.6, (q[2] * 1.7) / 640000 + 0.6, c));
  const b = at((q[0] + 15000 * (A[0] - 0.5)) / 163000, (q[1] + 15000 * (A[1] - 0.5)) / 163000, ((q[2] + 15000 * (A[2] - 0.5)) * 4.6) / 163000, 1);
  const wisps = 0.5 * (clamp01((0.6 * A[0] + 0.4 * b - 0.5) * 1.5 + 0.5) - 1 + w[2]);
  if (w[3] < 0.02) return wisps;
  const t = turn(q), c = at(t[0] / 74000 + 0.05 * A[0], t[1] / 74000 + 0.05 * A[1], t[2] / 74000 + 0.05 * A[2], 2);
  return Math.max(wisps, clamp01((0.35 * A[2] + 0.65 * c - 0.5) * 1.5 + 0.5) - 1 + Math.min(1, w[3] * 1.15));
}
const lowCover = (h) => (h <= 0 ? 0 : 1 - Math.exp(-h * (4 + 26 * h)));
const highCover = (h, storm) => (h <= 0 ? 0 : 1 - Math.exp(-h * mix(1.9 + 1.5 * h, 9 + 14 * h, smooth(0.05, 0.4, storm))));

/** What lies under a place. world: { weather (paintWeather's map), blocks (noiseBlocks), start (the start's direction) }. */
export function below(world, lat, longitude) {
  const G = landGrids(), lon = ((((longitude + 180) % 360) + 360) % 360) - 180, u = (lon + 180) / 360, v = (90 - lat) / 180;
  const kind = G.kinds[Math.min(G.kh - 1, Math.floor(v * G.kh)) * G.kw + Math.min(G.kw - 1, Math.floor(u * G.kw))];
  const surface = kind === 0 ? 'sea' : kind === 11 ? 'ice' : 'land', height = surface === 'sea' ? 0 : Math.max(0, readGrid(G.height, G.hw, G.hh, u, v));
  const e = direction(lat, lon), w = weatherAt(world, lat, lon), hh = highAt(world, e, w), hl = lowAt(world, e, w);
  const covers = { low: lowCover(hl), high: highCover(hh, w[3]) };
  let cloud = null;
  if (covers.high >= 0.1) cloud = { layer: 'high', base: w[3] > 0.3 ? 1200 : LAYERS.high - 700, top: LAYERS.high + 2500 * smooth(0.3, 0.9, w[3]), cover: covers.high };
  else if (covers.low >= 0.1) cloud = { layer: 'low', base: FAIR.base, top: heapTop(hl), cover: covers.low };
  return { surface, height, cloud, covers, top: cloud ? cloud.top : 0 };
}

// How tall a heap stands where the flat cloud's h is (earth-cumulus.js's dome, before its billows are taken off).
export function heapTop(h) { return FAIR.base + (FAIR.top - FAIR.base) * Math.sqrt(Math.max(0.003, clamp01((Math.min(h * 1.75, 1) - 0.05) / 0.92))); }   // the merest scrap has some 80 m to it

/** How thick a heap of cumulus is at a height (m) over a place, 0 clear to 1: whether the eye is in the cloud. */
export function insideCloud(world, lat, lon, z) {
  if (z < FAIR.base || z > FAIR.top) return 0;
  const e = direction(lat, lon), h = lowAt(world, e, weatherAt(world, lat, lon));
  if (h <= 0) return 0;
  const t = (z - FAIR.base) / (FAIR.top - FAIR.base), q = e.map((c) => c * (RE + z * 1.35));
  const billow = grainAt(world.blocks, q[0] / 3900, q[1] / 3900, q[2] / 3900, 2);
  const body = Math.min(h * 1.75, 1) - 0.92 * t * t - 0.05 + 0.4 * (billow - 0.62) * (0.35 + 0.65 * t);
  return smooth(0, 0.16, body) * smooth(0, 0.05, t);
}
