// The world's weather on the day of the flight, made up from a seed: which parts of the sky are clouded, by what,
// and how high. A coarse map of the globe, worked out once on the processor; the shader (earth.js) gives it its
// billows and fibres from the noise blocks (earth-noise.js). It is nobody's forecast and no real day, but it is
// laid out as the Earth's weather is: clusters of tall storms along the belt where the trade winds meet, small
// cumulus over the trade-wind seas and sheets of low cloud over the cold water at the oceans' eastern sides, clear
// deserts, and through the middle latitudes a procession of lows, each with its comma of cloud wound into its
// centre and a front trailing toward the equator; now and then a tropical cyclone with an eye. Around the start
// the day is fair, as a launch waits for: small cumulus only. No three.js here: the tests, and whatever wants to
// know what lies under a point (cloudAt, below), read it. MIT.
//
// Four numbers a cell, each a byte: how much of the sky low cloud covers; what kind it is, from separate puffs (0)
// to a sheet in cells (255); how much high cloud covers, cirrus and the anvils of storms; and how strongly it storms.

import { landGrids } from './earth-map.js';
import { rand3 } from './earth-noise.js';

const D = Math.PI / 180, RE = 6371000;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const bump = (x, at, wide) => Math.exp(-(((x - at) / wide) ** 2));
const dir = (lat, lon) => [Math.cos(lat * D) * Math.cos(lon * D), Math.cos(lat * D) * Math.sin(lon * D), Math.sin(lat * D)];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// The heights the two layers are drawn at, m, and the fair-weather cumulus round the start: base and tallest top.
export const LAYERS = { low: 2000, high: 9500 };
// The way the low cloud's streets are drawn out, Earth-fixed, by three times: over the start from the south-south-east,
// as its wind mostly blows; over the rest of the globe wherever that way lies along the ground.
export const STREETS = { along: [-0.3729, 0.5385, 0.7556], drawn: 0.68 };
export const FAIR = { base: 1250, top: 2650, clear: 9000, near: 5.5e5, far: 1.5e6 };

/** The day's lows and cyclones: where, how wide, how far wound, which way. */
export function storms(seed = 1974, day = 316) {
  const r = rand3(seed), out = [];
  for (const [side, n] of [[1, 11], [-1, 13]]) {   // the middle latitudes' lows, spaced round the world
    for (let i = 0; i < n; i++) {
      const lon = ((i + 0.75 * (r(i, side, 1) - 0.5)) / n) * 360 - 180, lat = side * (46 + 15 * r(i, side, 2));
      out.push({ lat, lon, radius: (0.8 + 1.0 * r(i, side, 3)) * 1e6, wind: 1.7 + 1.9 * r(i, side, 4), age: 0.35 + 0.65 * r(i, side, 5),
        curl: 0.55 + 1.15 * r(i, side, 6), lean: 0.9 * (r(i, side, 7) - 0.5), broad: 0.6 + 0.75 * r(i, side, 8), tropical: false });
    }
  }
  // tropical cyclones, in the season's oceans: the north's late in its year, the south's early
  const north = 0.5 + 0.5 * Math.cos((2 * Math.PI * (day - 255)) / 365.25);
  for (const [lat, lon, when] of [[17, 136, north], [15.5, -128, north], [-15, 74, 1 - north], [24, -47, north]]) {
    const i = out.length;
    if (when > 0.3) out.push({ lat: lat + 3 * (r(i, 7, 1) - 0.5), lon: lon + 6 * (r(i, 7, 2) - 0.5), radius: (4.6 + 2 * r(i, 7, 3)) * 1e5, wind: 5.2, age: 1, tropical: true });
  }
  for (const s of out) {
    s.at = dir(s.lat, s.lon);
    s.hand = s.lat >= 0 ? 1 : -1;   // counter-clockwise in the north
    const e = [-Math.sin(s.lon * D), Math.cos(s.lon * D), 0];
    s.east = e;
    s.north = cross(s.at, e);
    s.turn = 2 * Math.PI * r(out.indexOf(s), 9, 9);
  }
  return out;
}

// The noise block's red, green, blue or alpha at a point, 0..1, read between its texels as the GPU does.
export function grainAt(blocks, x, y, z, c = 0) {
  const { n, grain } = blocks, X = x * n - 0.5, Y = y * n - 0.5, Z = z * n - 0.5;
  const x0 = Math.floor(X), y0 = Math.floor(Y), z0 = Math.floor(Z), fx = X - x0, fy = Y - y0, fz = Z - z0;
  const w = (v) => ((v % n) + n) % n, xa = w(x0), xb = w(x0 + 1), ya = w(y0) * n, yb = w(y0 + 1) * n, za = w(z0) * n * n, zb = w(z0 + 1) * n * n;
  const p = (i) => grain[i * 4 + c];
  const a = (p(za + ya + xa) * (1 - fx) + p(za + ya + xb) * fx) * (1 - fy) + (p(za + yb + xa) * (1 - fx) + p(za + yb + xb) * fx) * fy;
  const b = (p(zb + ya + xa) * (1 - fx) + p(zb + ya + xb) * fx) * (1 - fy) + (p(zb + yb + xa) * (1 - fx) + p(zb + yb + xb) * fx) * fy;
  return (a * (1 - fz) + b * fz) / 255;
}

/** The weather's map: { w, h, data } with four bytes a cell. start: [lat, lon] of the fair day, or null. */
export function paintWeather({ w = 1024, seed = 1974, day = 316, blocks, start = null }) {
  const h = w >> 1, data = new Uint8Array(w * h * 4), G = landGrids(), all = storms(seed, day);
  const here = start ? dir(start[0], start[1]) : null;
  const belt = 6 + 7 * Math.cos((2 * Math.PI * (day - 215)) / 365.25);   // where the trades meet follows the Sun
  const off = seed * 0.137, { n, grain } = blocks, mask = n - 1, n2 = n * n;
  if (n & mask) throw new Error('the noise block\'s side must be a power of two');
  const N = (x, y, z, c) => {   // grainAt, for speed: the block's side a power of two
    const X = x * n - 0.5, Y = y * n - 0.5, Z = z * n - 0.5, x0 = Math.floor(X), y0 = Math.floor(Y), z0 = Math.floor(Z);
    const fx = X - x0, fy = Y - y0, fz = Z - z0, xa = x0 & mask, xb = (x0 + 1) & mask, ya = (y0 & mask) * n, yb = ((y0 + 1) & mask) * n, za = (z0 & mask) * n2, zb = ((z0 + 1) & mask) * n2;
    const A = grain[((za + ya + xa) << 2) + c], B = grain[((za + ya + xb) << 2) + c], C = grain[((za + yb + xa) << 2) + c], D2 = grain[((za + yb + xb) << 2) + c];
    const E = grain[((zb + ya + xa) << 2) + c], F = grain[((zb + ya + xb) << 2) + c], H = grain[((zb + yb + xa) << 2) + c], I = grain[((zb + yb + xb) << 2) + c];
    const lo = (A + (B - A) * fx) * (1 - fy) + (C + (D2 - C) * fx) * fy, hi = (E + (F - E) * fx) * (1 - fy) + (H + (I - H) * fx) * fy;
    return (lo + (hi - lo) * fz) / 255;
  };
  for (const s of all) { s.reach = ((s.tropical ? 1.6 : 2.5) * s.radius) / RE; s.least = Math.cos(s.reach); }
  const cosLon = new Float64Array(w), sinLon = new Float64Array(w);
  for (let x = 0; x < w; x++) { const lon = ((x + 0.5) / w) * 2 * Math.PI - Math.PI; cosLon[x] = Math.cos(lon); sinLon[x] = Math.sin(lon); }
  for (let y = 0; y < h; y++) {
    const lat = 90 - (180 * (y + 0.5)) / h, a = Math.abs(lat), cl = Math.cos(lat * D), sl = Math.sin(lat * D), v = (y + 0.5) / h;
    const tropics = bump(lat, belt, 6.5), trades = bump(a, 20, 9), west = smooth(30, 44, a) * (1 - smooth(68, 80, a)), far = smooth(-36, -50, lat), rains = 0.5 * bump(lat, belt - 9, 8), polar = 0.4 * smooth(62, 72, a);
    const deck = smooth(8, 15, a) * (1 - smooth(28, 38, a)), hy = Math.min(G.hh - 1, Math.floor(v * G.hh)) * G.hw;
    const round = all.filter((s) => Math.abs(s.lat - lat) * D < s.reach);   // the lows this row can lie near
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w, i = (y * w + x) * 4, qx = cl * cosLon[x], qy = cl * sinLon[x], qz = sl;
      let px = qx, py = qy, pz = qz;
      // wound round each low it lies near, the more the nearer: what was a patch of cloud becomes a spiral of it
      let low = 0, high = 0, storm = 0, eye = 0, clear = 0;
      for (let j = 0; j < round.length; j++) {
        const s = round[j], k = s.at, c = qx * k[0] + qy * k[1] + qz * k[2];
        if (c < s.least) continue;
        const d = (Math.acos(Math.min(1, c)) * RE) / s.radius;
        const ang = s.hand * s.wind * Math.exp(-d * d * (s.tropical ? 2.2 : 1.5)) * s.age, ca = Math.cos(ang), sa = Math.sin(ang), kd = (k[0] * px + k[1] * py + k[2] * pz) * (1 - ca);
        const tx = px * ca + (k[1] * pz - k[2] * py) * sa + k[0] * kd, ty = py * ca + (k[2] * px - k[0] * pz) * sa + k[1] * kd, tz = pz * ca + (k[0] * py - k[1] * px) * sa + k[2] * kd;
        px = tx; py = ty; pz = tz;
        const ex = qx * s.east[0] + qy * s.east[1], ny = (qx * s.north[0] + qy * s.north[1] + qz * s.north[2]) * s.hand, th = Math.atan2(ny, ex);   // the south's seen in a mirror
        const wob = 0.8 * (N(qx * 2.3 + off, qy * 2.3, qz * 2.3, 1) - 0.5) + 0.35 * (N(qx * 7.1, qy * 7.1 + off, qz * 7.1, 0) - 0.5);
        if (s.tropical) {
          // rain bands wound tight, a wall of tall cloud, and an eye
          const arm = 0.5 + 0.5 * Math.cos(2 * (th + 3.4 * Math.log(d + 0.12)) + s.turn), body = 1 - smooth(0.55, 1.45, d + wob * 0.5);
          high = Math.max(high, body * (d < 0.62 ? 1 : 0.35 + 0.65 * arm));
          low = Math.max(low, body * (0.45 + 0.55 * arm));
          storm = Math.max(storm, body * smooth(0.09, 0.18, d) * (0.5 + 0.5 * arm));
          eye = Math.max(eye, 1 - smooth(0.055, 0.125, d));   // some 45 km across the clear of it: a big one, so that the coarsest map can hold it
        } else {
          // the comma: a head wrapped round the centre's poleward side, and a tail, the cold front, trailing away
          // toward the equator and the west; behind it dry air and small showers, before it a shield of high cloud
          const ph = th + s.curl * Math.log(d + 0.07) + 0.5 * wob + s.lean, wrap = Math.atan2(Math.sin(ph + 1.35), Math.cos(ph + 1.35));
          const wide = Math.max(0.1, s.broad * (0.62 - 0.21 * d) * (1 + 0.9 * wob)), arm = Math.exp(-((wrap / wide) ** 2)), fade = 1 - smooth(1.3, 2.45, d + wob);
          const ahead = clamp01(Math.exp(-(((wrap - 0.6) / 0.7) ** 2))) * fade * smooth(0.1, 0.45, d);
          low = Math.max(low, arm * fade);
          high = Math.max(high, 0.8 * ahead, 0.7 * arm * fade);
          clear = Math.max(clear, Math.exp(-(((wrap + 0.95) / 0.5) ** 2)) * fade * smooth(0.15, 0.5, d));
        }
      }
      const broad = N(px * 1.1 + 0.2 + off, py * 1.1, pz * 1.1 - 0.2, 0), mid = N(px * 3.2 + 0.5, py * 3.2 + off, pz * 3.2, 1), fine = N(px * 7.5 + 0.9, py * 7.5, pz * 7.5 + off, 0);
      const mix = 0.5 * broad + 0.32 * mid + 0.18 * fine;
      // the land under it: dry country has a clear sky; the open sea west of a warm shore a sheet of low cloud
      const hx = Math.min(G.hw - 1, Math.floor(u * G.hw)), land = G.height[hy + hx] > 0 ? 1 : 0;
      const dry = land * (1 - smooth(1.5, 6.5, G.green[hy + hx]));
      let cold = 0;
      if (!land && deck > 0) {
        for (let k = 1; k <= 12; k++) if (G.height[hy + ((hx + k * 10) % G.hw)] > 0) { cold = 1 - k / 13; break; }   // how near a shore lies to the east
        for (let k = 2; k <= 14 && cold > 0; k += 2) if (G.height[hy + ((hx + G.hw - k * 10) % G.hw)] > 0) cold = 0;       // and none to the west
        cold = cold ** 0.7 * deck * smooth(0.12, 0.5, broad * 0.6 + mid * 0.4);
      }
      // how much low cloud: little over the deserts and the trades, more through the westerlies and the far south
      let share = 0.27 + 0.2 * tropics - 0.02 * trades + 0.18 * west + 0.16 * far - 0.25 * dry + 0.5 * cold - 0.06 * land;
      share *= 0.12 + 1.5 * smooth(0.27, 0.78, mix);
      share = Math.max(share * (1 - 0.8 * clear), low * (0.7 + 0.32 * mid), 0.44 * clear * (1 - land));
      let sheet = clamp01(cold * 1.35 + 0.5 * west * smooth(0.45, 0.8, mix) + low * 0.8 + polar);
      // the cold air behind a front, out over the warmer sea, boils into open cells: rings of cloud round clear middles
      if (!land) sheet += (0.5 - sheet) * clear * (1 - low);
      // the belt's storms, in clusters, each with its anvil; and cirrus drawn out along the winds elsewhere
      const cluster = tropics * smooth(0.55, 0.85, 0.6 * mid + 0.4 * fine) + rains * land * (1 - dry) * smooth(0.62, 0.9, 0.7 * mid + 0.3 * fine);
      storm = Math.max(storm, cluster);
      let veil = 0.08 + 0.55 * smooth(0.55, 0.95, N(px * 1.7 + 1.4, py * 1.7, pz * 1.7 + off, 1)) * (0.4 + 0.6 * west) + 0.35 * tropics * mid;
      veil = Math.max(veil * (1 - 0.6 * dry), high, Math.min(1, 1.25 * cluster));
      // the fair day round the start
      if (here) {
        const d = Math.acos(Math.min(1, qx * here[0] + qy * here[1] + qz * here[2])) * RE;
        if (d < FAIR.far + 2e5) {
          const fair = 1 - smooth(FAIR.near, FAIR.far, d + 3e5 * (mid - 0.5));
          // in bands a few hundred kilometres wide with clear country between them, and some always in sight of the field
          const g = STREETS.along, on = 0.62 * (qx * g[0] + qy * g[1] + qz * g[2]), bx = qx - g[0] * on, by = qy - g[1] * on, bz = qz - g[2] * on;
          const band = 0.62 * N(bx * 5.2 + 0.31, by * 5.2 + off, bz * 5.2, 0) + 0.38 * N(bx * 11.5, by * 11.5 + off, bz * 11.5 + 0.4, 1);
          share = share * (1 - fair) + fair * Math.max(0.03 + 0.42 * smooth(0.4, 0.78, band), 0.235 * Math.exp(-((d / 1.3e5) ** 2)));
          sheet *= 1 - fair;
          storm *= 1 - fair;
          veil = veil * (1 - fair) + fair * 0.16 * smooth(0.5, 0.95, broad);
        }
      }
      data[i] = Math.round(255 * clamp01(share * (1 - eye)));
      data[i + 1] = Math.round(255 * sheet);
      data[i + 2] = Math.round(255 * clamp01(veil * (1 - eye)));
      data[i + 3] = Math.round(255 * clamp01(storm * (1 - eye)));
    }
  }
  return { w, h, data };
}
