// The Milky Way, painted by code: a map in the galaxy's own latitude and longitude, wide and warm toward its centre in
// Sagittarius, thin and blue the other way, broken by clouds of stars and by the dark rift that splits it from Cygnus
// to the centre, with the two Magellanic Clouds and Andromeda in their places. Its shape is this project's sketch of a
// thing everyone has seen; only the directions (the galactic pole and centre, as the IAU fixed them in 1958, for J2000.0)
// and the four outliers' places are facts. No three.js here: the tests read it. MIT.

import { grainAt } from './earth-weather.js';

const D = Math.PI / 180;
const POLE = { ra: 192.85948 * D, dec: 27.12825 * D, l: 122.93192 * D };   // the north galactic pole, and the longitude of the north celestial one
export const HALF = 52;   // deg of galactic latitude the map reaches either side

/** A direction of galactic longitude and latitude (rad) on the axes of J2000.0. */
export function galactic(l, b) {
  const sd = Math.sin(POLE.dec), cd = Math.cos(POLE.dec), dl = POLE.l - l;
  const sinDec = sd * Math.sin(b) + cd * Math.cos(b) * Math.cos(dl), dec = Math.asin(Math.min(1, Math.max(-1, sinDec)));
  const ra = POLE.ra + Math.atan2(Math.cos(b) * Math.sin(dl), cd * Math.sin(b) - sd * Math.cos(b) * Math.cos(dl));
  return [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)];
}

const gauss = (x, s) => Math.exp(-(x * x) / (s * s));
const wrap = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The map: { w, h, data } with four bytes a texel (its light's root, so the faint keeps its steps), longitude 180 to -180 across. */
export function paintMilkyWay(blocks, w = 1536) {
  const h = Math.round((w * 2 * HALF) / 360), data = new Uint8Array(w * h * 4);
  const outliers = [[280.5, -32.9, 3.4, 0.34], [302.8, -44.3, 1.7, 0.24], [121.17, -21.57, 0.9, 0.2]];   // the Large and Small Clouds, Andromeda
  for (let y = 0; y < h; y++) {
    const b = HALF - (2 * HALF * (y + 0.5)) / h;
    for (let x = 0; x < w; x++) {
      const l = 180 - (360 * (x + 0.5)) / w, i = (y * w + x) * 4, L = l * D, B = b * D;
      const p = [Math.cos(B) * Math.cos(L), Math.cos(B) * Math.sin(L), Math.sin(B)];
      const g = (k, o, c) => grainAt(blocks, p[0] * k + o, p[1] * k + 0.37 * o, p[2] * k - o, c);
      const broad = g(0.9, 0.2, 0), mid = g(2.4, 0.6, 1), fine = g(6.5, 0.1, 0), dust = g(1.7, 0.8, 3), wisps = g(5.2, 0.45, 3);
      const mean = b + 1.6 * Math.sin((l + 40) * D) + 2.2 * (mid - 0.5);   // the plane as we see it is not quite flat, nor we quite in it
      const inward = gauss(l, 78), thick = 5.2 + 5.6 * inward;
      let light = (0.16 + 0.62 * inward) * (0.72 * gauss(mean, thick) + 0.28 * Math.exp(-Math.abs(mean) / (2.1 * thick)));
      light += 0.95 * Math.exp(-(Math.hypot(l / 13.5, (b + 1.5) / 8.5) ** 1.5));                          // the bulge
      light += 0.2 * gauss(wrap(l - 78), 11) * gauss(b - 1, 5) + 0.16 * gauss(wrap(l + 74), 13) * gauss(b, 3.6);   // Cygnus, Carina
      light *= 0.74 + 0.24 * broad + 0.1 * mid + 0.1 * fine + 0.2 * (g(23, 0.7, 0) - 0.5) + 0.5 * Math.max(0, g(57, 0.2, 1) - 0.55);   // the grain is stars too faint to part
      // the dark clouds: along the middle, thickest in the rift from Cygnus to the centre, and Taurus's away from it
      const rift = smooth(-34, 8, l) * (1 - smooth(70, 100, l)), lane = gauss(mean - 2.4 * rift, 2.2 + 3.4 * rift);
      const dark = Math.min(1, lane * (0.3 + 0.75 * rift + 0.4 * inward) * smooth(0.34, 0.86, 0.5 * dust + 0.32 * wisps + 0.18 * g(13, 0.9, 3)) * 1.2 + 0.5 * gauss(wrap(l - 170), 16) * gauss(b + 14, 7) * dust);
      light *= 1 - 0.88 * dark;
      const warm = Math.min(1, gauss(l, 46) * gauss(b, 14) + 0.55 * dark);
      let r = light * (0.86 + 0.2 * warm), gr = light * (0.86 - 0.02 * warm), bl = light * (1.0 - 0.36 * warm);
      const glow = 0.12 * light * smooth(0.7, 0.95, g(9, 0.3, 2)) * gauss(b, 5);   // hydrogen's red here and there
      r += glow;
      for (const [ol, ob, s, k] of outliers) { const d = Math.hypot(wrap(l - ol) * Math.cos(B), b - ob) / s; if (d < 3) { const v = k * Math.exp(-d * d) * (0.6 + 0.7 * fine); r += v * 0.9; gr += v * 0.92; bl += v; } }
      // nothing under a floor, eased, so that the drawing can leave the empty sky out (sky.js) without an edge
      const edge = (1 - smooth(HALF - 9, HALF - 1, Math.abs(b))) * smooth(0.04, 0.1, gr);
      data[i] = Math.round(255 * Math.sqrt(Math.min(1, r * edge)));
      data[i + 1] = Math.round(255 * Math.sqrt(Math.min(1, gr * edge)));
      data[i + 2] = Math.round(255 * Math.sqrt(Math.min(1, bl * edge)));
      data[i + 3] = 255;
    }
  }
  return { w, h, data };
}
