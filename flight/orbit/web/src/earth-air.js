// The Earth's air, worked out once into tables: how much sunlight reaches a height from a direction, the light
// scattered more than once, and what the whole sky sheds on level ground. The globe's shaders read the tables
// (earth.js, earth-sky.js), and so does the page itself, to set the exposure and the haze over near things, so
// the picture and what is reckoned about it are one model. No three.js and no browser here: the tests hold the
// tables to a fine reference of the same air. MIT.
//
// The model: Rayleigh scattering by the air (8 km scale height), Mie scattering and a little absorption by haze
// (1.2 km), and ozone's absorption in a layer round 25 km, over a round Earth. Ozone takes the yellow and
// orange out of light that crosses the high air level, which is why the zenith stays blue after sunset. The
// transmittance table is laid out as Bruneton and Neyret's (2008), and the light scattered more than once is
// Hillaire's (2020): the second scattering worked out from each height and Sun, the rest as a geometric series.

import { HM, HR, RA, RE, spanMode, viewSpan } from './air.js';

export const TOP = RA - RE;            // m: the air's top
export const AIR = {
  // Rayleigh's coefficients and ozone's, per metre, at 612, 549 and 464 nm, the wavelengths of a display's own
  // red, green and blue: 1.24062e-6 over the wavelength's fourth power (um), and ozone's cross-section scaled as
  // Bruneton (2017) has it. The usual 680, 550 and 440 nm put red where ozone hardly absorbs, and the sky after
  // sunset came out purple overhead; at these it is blue, with the pink belt over the Earth's shadow below it
  rayleigh: [8.84e-6, 13.66e-6, 26.76e-6],
  ozone: [2.253e-6, 1.859e-6, 0.224e-6],
  // the haze: an optical depth of 0.042 at 549 nm from the ground up, a dry day behind a cold front, a
  // little stronger in the blue as fine haze is; a twentieth of what it stops is absorbed
  mie: [30e-6, 35e-6, 41e-6],
  absorbed: 0.06,
  g: 0.8,                              // its forward lean (Cornette and Shanks's phase function)
  ground: 0.18,                        // the albedo the light scattered more than once comes back up from: sea, land and cloud together
};
export const T_SIZE = [128, 48];       // the transmittance table: directions, heights
export const M_SIZE = [32, 24];        // the multiple scattering's: the Sun's height, the eye's
export const E_SIZE = 96;              // the sky's light on level ground, by the Sun's height
const HTOP = Math.sqrt(TOP * (2 * RE + TOP));   // m: from the ground's horizon to the air's top

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Ozone's share of its densest at height h: a tent from 10 to 40 km.
export function ozoneAt(h) { return Math.max(0, 1 - Math.abs(h - 25000) / 15000); }

// Distance from height h along a ray whose cosine from the vertical is mu, to the air's top.
export function toTop(h, mu) {
  const r = RE + h, disc = (TOP - h) * (2 * RE + TOP + h) + r * r * mu * mu;
  return Math.max(0, -r * mu + Math.sqrt(Math.max(0, disc)));
}
// And to the ground, or -1 where the ray misses it.
export function toGround(h, mu) {
  if (mu >= 0) return -1;
  const r = RE + h, c = h * (2 * RE + h), disc = r * r * mu * mu - c;
  return disc < 0 ? -1 : c / (-r * mu + Math.sqrt(disc));
}
// The cosine from the vertical of the ground's horizon seen from height h.
export function horizonMu(h) { return -Math.sqrt(Math.max(0, h * (2 * RE + h))) / (RE + h); }

// The transmittance to space from a height and a direction, worked out directly in n steps: red, green, blue.
export function transmittanceDirect(h, mu, n = 64, air = AIR) {
  const L = toTop(h, mu), r = RE + h;
  let oR = 0, oM = 0, oO = 0, last = 0;
  for (let i = 0; i < n; i++) {
    // spans growing along the ray for one that climbs; even ones where it grazes the air
    const t1 = L * (mu > 0.1 ? ((i + 1) / n) ** 2 : (i + 1) / n), ds = t1 - last, t = last + ds / 2;
    last = t1;
    const hh = Math.max(0, Math.sqrt(r * r + t * t + 2 * r * t * mu) - RE);
    oR += Math.exp(-hh / HR) * ds;
    oM += Math.exp(-hh / HM) * ds;
    oO += ozoneAt(hh) * ds;
  }
  return [0, 1, 2].map((c) => Math.exp(-(air.rayleigh[c] * oR + air.mie[c] * (1 + air.absorbed) * oM + air.ozone[c] * oO)));
}

// Where a height and a direction lie in the transmittance table, 0 to 1 each way: by the distance to the air's
// top against the least and greatest it can be from there, and by the distance to the horizon.
export function transmittanceUV(h, mu) {
  const hh = clamp(h, 0, TOP), rho = Math.sqrt(hh * (2 * RE + hh));
  const d = toTop(hh, mu), least = TOP - hh, most = rho + HTOP;
  return [clamp((d - least) / (most - least), 0, 1), rho / HTOP];
}

class Table {
  constructor(w, h) { this.w = w; this.h = h; this.data = new Float32Array(w * h * 4); }

  // bilinear, at texel centres, clamped at the edges: as the GPU reads it
  at(u, v, out) {
    const { w, h, data } = this;
    const x = clamp(u, 0, 1) * (w - 1), y = clamp(v, 0, 1) * (h - 1);
    const x0 = Math.min(w - 2, Math.floor(x)), y0 = Math.min(Math.max(0, h - 2), Math.floor(y)), fx = x - x0, fy = h > 1 ? y - y0 : 0;
    const a = (y0 * w + x0) * 4, b = h > 1 ? a + w * 4 : a;
    for (let c = 0; c < 3; c++) out[c] = (data[a + c] * (1 - fx) + data[a + 4 + c] * fx) * (1 - fy) + (data[b + c] * (1 - fx) + data[b + 4 + c] * fx) * fy;
    return out;
  }
}

// The Sun's height as the multiple scattering's and the ground light's tables take it: finer near the horizon,
// where the light changes fastest. mu from -0.34 (20 degrees down, where the last of the twilight goes) to 1.
const SUN_LOW = -0.34;
export function sunU(mu) {
  const s = clamp(mu, SUN_LOW, 1);
  return s < 0 ? 0.4 * (1 - Math.sqrt(-s / -SUN_LOW)) : 0.4 + 0.6 * Math.sqrt(s);
}
export function sunOfU(u) { return u < 0.4 ? SUN_LOW * (1 - u / 0.4) ** 2 : ((u - 0.4) / 0.6) ** 2; }

export class AirTables {
  constructor(air = AIR) {
    this.air = air;
    this.transmittance = new Table(...T_SIZE);
    this.multiple = new Table(...M_SIZE);
    this.ground = new Table(E_SIZE, 1);
    this.t3 = new Float64Array(3);
    this.m3 = new Float64Array(3);
    this.buildTransmittance();
    this.buildMultiple();
    this.buildGround();
  }

  buildTransmittance() {
    const [w, h] = T_SIZE, { data } = this.transmittance;
    for (let j = 0; j < h; j++) {
      const rho = (j / (h - 1)) * HTOP, r = Math.sqrt(rho * rho + RE * RE), alt = clamp(r - RE, 0, TOP);
      const least = TOP - alt, most = rho + HTOP;
      for (let i = 0; i < w; i++) {
        const d = least + (i / (w - 1)) * (most - least);
        const mu = d <= 0 ? 1 : clamp((HTOP * HTOP - rho * rho - d * d) / (2 * r * d), -1, 1);
        const T = transmittanceDirect(alt, mu, 40, this.air), k = (j * w + i) * 4;
        data[k] = T[0]; data[k + 1] = T[1]; data[k + 2] = T[2]; data[k + 3] = 1;
      }
    }
  }

  // Sunlight's share left at height h with the Sun at cosine mu from the vertical, the Earth's shadow and the
  // width of the Sun's disc as it sets counted.
  sun(h, mu, out = this.t3) {
    const hh = clamp(h, 0, TOP), [u, v] = transmittanceUV(hh, mu);
    this.transmittance.at(u, v, out);
    const s = sunShare(hh, mu);
    out[0] *= s; out[1] *= s; out[2] *= s;
    return out;
  }

  // Hillaire's table: at each height and Sun, the light scattered twice and more, as an even glow, for sunlight
  // of 1: the second scattering gathered over every direction, over one less what one scattering hands on.
  buildMultiple() {
    const [w, h] = M_SIZE, A = this.air, DIRS = 48, STEPS = 16;
    const T = new Float64Array(3);
    const dirs = [];
    for (let k = 0; k < DIRS; k++) {   // even over the sphere, a golden spiral
      const z = 1 - (2 * k + 1) / DIRS, a = k * 2.399963229728653, q = Math.sqrt(1 - z * z);
      dirs.push([q * Math.cos(a), z, q * Math.sin(a)]);
    }
    for (let j = 0; j < h; j++) {
      const alt = clamp(heightOfV(j / (h - 1)), 1, TOP - 1), r = RE + alt;
      for (let i = 0; i < w; i++) {
        const mus = sunOfU(i / (w - 1)), sx = Math.sqrt(Math.max(0, 1 - mus * mus));
        const second = [0, 0, 0], handed = [0, 0, 0];
        for (const d of dirs) {
          const mu = d[1], hit = toGround(alt, mu), L = hit > 0 ? hit : toTop(alt, mu);
          const through = [1, 1, 1];
          let last = 0;
          for (let s = 0; s < STEPS; s++) {
            const t1 = L * ((s + 1) / STEPS) ** 1.5, ds = t1 - last, t = last + ds / 2;
            last = t1;
            const rr = Math.sqrt(r * r + t * t + 2 * r * t * mu), hh = Math.max(0, rr - RE);
            const muS = (d[0] * t * sx + (r + mu * t) * mus) / rr;
            this.sun(hh, muS, T);
            const dR = Math.exp(-hh / HR), dM = Math.exp(-hh / HM), dO = ozoneAt(hh);
            for (let c = 0; c < 3; c++) {
              const scat = A.rayleigh[c] * dR + A.mie[c] * dM, ext = scat + A.mie[c] * A.absorbed * dM + A.ozone[c] * dO;
              const step = Math.exp(-ext * ds), share = ext > 1e-12 ? (through[c] * (1 - step)) / ext : through[c] * ds;
              second[c] += (scat * share * T[c]) / (4 * Math.PI);
              handed[c] += scat * share;
              through[c] *= step;
            }
          }
          if (hit > 0) {   // the ground under it, lit by the same Sun
            const muG = (d[0] * L * sx + (r + mu * L) * mus) / RE;
            this.sun(0, muG, T);
            for (let c = 0; c < 3; c++) second[c] += (through[c] * T[c] * Math.max(0, muG) * A.ground) / Math.PI;
          }
        }
        const k = (j * w + i) * 4;
        for (let c = 0; c < 3; c++) this.multiple.data[k + c] = second[c] / DIRS / (1 - Math.min(0.95, handed[c] / DIRS));
        this.multiple.data[k + 3] = 1;
      }
    }
  }

  glow(h, mus, out = this.m3) { return this.multiple.at(sunU(mus), vOfHeight(h), out); }

  // Light along a ray from height h, for sunlight of 1 at the air's top: `up` is the ray's cosine from the
  // vertical, `mus` the Sun's, `nu` the ray's from the Sun. n steps; the ground's own light is not in it.
  // Returns [r, g, b] and, in `through`, what share of what lies behind comes through.
  ray(h, up, mus, nu, n = 24, through = [1, 1, 1]) {
    const A = this.air, r0 = RE + h, out = [0, 0, 0];
    through[0] = through[1] = through[2] = 1;
    let start = 0, alt = h;
    if (h > TOP) {   // from above the air: where the ray comes into it, if it does
      const b = r0 * up, disc = b * b - (h - TOP) * (r0 + RE + TOP);
      if (b >= 0 || disc <= 0) return out;
      start = -b - Math.sqrt(disc);
      alt = TOP;
    }
    const mu = start > 0 ? clamp((r0 * up + start) / (RE + alt), -1, 1) : up;
    const hit = toGround(alt, mu), L = hit > 0 ? hit : toTop(alt, mu), r = RE + alt;
    // the Sun's direction against the ray's: cos of the Sun's height at distance t along the whole ray
    const phR = (3 / (16 * Math.PI)) * (1 + nu * nu), phM = miePhase(nu, A.g);
    const spans = raySpans(alt, mu, L, hit > 0, n), T = new Float64Array(3), M = new Float64Array(3);
    for (const { t, ds } of spans) {
      const rr = Math.sqrt(r * r + t * t + 2 * r * t * mu), hh = Math.max(0, rr - RE);
      const muS = clamp((r0 * mus + (start + t) * nu) / rr, -1, 1);
      this.sun(hh, muS, T);
      this.glow(hh, muS, M);
      const dR = Math.exp(-hh / HR), dM = Math.exp(-hh / HM), dO = ozoneAt(hh);
      for (let c = 0; c < 3; c++) {
        const sR = A.rayleigh[c] * dR, sM = A.mie[c] * dM, ext = sR + sM * (1 + A.absorbed) + A.ozone[c] * dO;
        const step = Math.exp(-ext * ds), share = ext > 1e-12 ? (through[c] * (1 - step)) / ext : through[c] * ds;
        out[c] += share * (T[c] * (sR * phR + sM * phM) + (sR + sM) * M[c]);
        through[c] *= step;
      }
    }
    return out;
  }

  // The sky's light on level ground, for sunlight of 1: the whole sky's radiance times its height's sine.
  buildGround() {
    const EL = 10, AZ = 8;
    for (let i = 0; i < E_SIZE; i++) {
      const mus = sunOfU(i / (E_SIZE - 1)), sx = Math.sqrt(Math.max(0, 1 - mus * mus)), sum = [0, 0, 0];
      for (let a = 0; a < EL; a++) {
        const s = Math.sqrt((a + 0.5) / EL), c = Math.sqrt(1 - s * s);   // even shares of the ground's light: cos^2 spaced
        for (let b = 0; b < AZ; b++) {
          const az = ((b + 0.5) / AZ) * Math.PI, L = this.ray(2, s, mus, c * Math.cos(az) * sx + s * mus, 12);
          for (let k = 0; k < 3; k++) sum[k] += L[k];
        }
      }
      for (let k = 0; k < 3; k++) this.ground.data[i * 4 + k] = (sum[k] / (EL * AZ)) * Math.PI;
      this.ground.data[i * 4 + 3] = 1;
    }
  }

  skyLight(mus, out = [0, 0, 0]) { return this.ground.at(sunU(mus), 0, out); }
}

// How much of the Sun's disc clears the ground's horizon from height h: 1 above it, 0 below, eased over its
// width (0.2666 degrees either side), so the Earth's shadow has the soft edge the Sun's size gives it.
export function sunShare(h, mu) {
  const mh = horizonMu(h), half = 0.004654 * Math.sqrt(Math.max(1e-6, 1 - mh * mh));
  const x = clamp((mu - mh + half) / (2 * half), 0, 1);
  return x * x * (3 - 2 * x);
}

export function miePhase(nu, g) {   // Cornette and Shanks
  return ((3 / (8 * Math.PI)) * ((1 - g * g) * (1 + nu * nu))) / ((2 + g * g) * Math.pow(Math.max(1e-6, 1 + g * g - 2 * g * nu), 1.5));
}

// The multiple scattering's heights: finer low down.
export function vOfHeight(h) { return Math.sqrt(clamp(h, 0, TOP) / TOP); }
export function heightOfV(v) { return v * v * TOP; }

// The spans of a ray through the air, packed toward where the air is densest along it (air.js): `t` each span's middle,
// `ds` its length. The sky's table (earth-sky.js) places its samples by the same lines.
export function raySpans(h, mu, L, ground, n) {
  const low = -(RE + h) * mu, mode = spanMode(h, ground, 0, L, low), out = [];
  for (let i = 0; i < n; i++) out.push(viewSpan(i, n, 0, L, mode, low));
  return out;
}

let shared = null;
/** The page's one set of tables, made on first use. */
export function airTables() { return shared || (shared = new AirTables()); }

// The exposure of the natural light, as an eye or a camera sets its own: 1 by day, more as the view darkens, so
// that a dusk that is a three-hundredth of noon reads as dusk and not as black. The view's brightness is the
// weighted mean of the air's and the ground's light along a few rays fixed to the horizon round the way the eye
// looks, each weighing less the farther it lies off that way, so it moves smoothly as the view turns. It is worked
// out afresh from where the eye is and what it looks at, with nothing remembered: the same place looks the same. Three
// more rays go through the air over the horizon where the Sun is or will be, so that the band of dawn along the limb,
// too thin for the others to meet, closes the eye before it burns out.
export const EXPOSE = { day: 0.075, low: 1.3, power: 0.72, most: 900, least: 0.85, albedo: 0.18, width: 0.62 };
export function exposure(tables, alt, up, sun, fwd, k = EXPOSE) {
  const h = Math.max(0.5, alt), dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const mus = clamp(dot3(up, sun), -1, 1), fu = dot3(fwd, up);
  let flat = fwd.map((x, i) => x - fu * up[i]), n = Math.hypot(...flat);
  if (n < 1e-4) { flat = Math.abs(up[1]) < 0.9 ? [0 - up[1] * up[0], 1 - up[1] * up[1], 0 - up[1] * up[2]] : [1 - up[0] * up[0], -up[0] * up[1], -up[0] * up[2]]; n = Math.hypot(...flat); }
  flat = flat.map((x) => x / n);
  const side = [flat[1] * up[2] - flat[2] * up[1], flat[2] * up[0] - flat[0] * up[2], flat[0] * up[1] - flat[1] * up[0]];
  const mh = horizonMu(h), limb = Math.acos(mh);   // the horizon's angle from the zenith
  const rises = h > 20000 ? [-1.1 * Math.min(1, 20000 / h) - 0.01, 0.02, 0.18, 0.5] : [-0.6, -0.12, -0.02, 0.05, 0.3];   // rad below the horizon
  let sum = 0, all = 0;
  const through = [1, 1, 1], T = [0, 0, 0], E = [0, 0, 0];
  const look = (az, rise, share) => {
    const ca = Math.cos(az), sa = Math.sin(az), z = Math.min(Math.PI, Math.max(0, limb + rise)), mu = Math.cos(z), s = Math.sin(z);
    const d = flat.map((x, i) => (x * ca + side[i] * sa) * s + up[i] * mu), off = Math.acos(clamp(dot3(d, fwd), -1, 1)) / k.width, w = Math.exp(-off * off);
    const nu = clamp(dot3(d, sun), -1, 1), L = tables.ray(h, mu, mus, Math.min(nu, 0.94), 6, through);   // the Sun's own glow does not close the eye
    let lum = 0.2126 * L[0] + 0.7152 * L[1] + 0.0722 * L[2];
    const hit = groundAt(h, mu);
    if (hit > 0) {
      const muG = clamp(((RE + h) * mus + hit * nu) / RE, -1, 1);
      tables.sun(0, muG, T); tables.skyLight(muG, E);
      lum += (through[1] * k.albedo * (T[1] * Math.max(0, muG) + E[1])) / Math.PI;
    }
    sum += share * w * lum; all += share * w;
  };
  for (const az of [-0.6, 0, 0.6]) for (const rise of rises) look(az, rise, 1);
  // from orbit, through the lowest 6, 14 and 30 km; from low down, a little over the horizon
  const sf = sun.map((x, i) => x - mus * up[i]), to = Math.atan2(dot3(side, sf), dot3(flat, sf)), lean = clamp(to, -1.3, 1.3);
  for (const km of [6, 14, 30]) look(lean, h > 20000 ? -(km * 1000) / Math.max(4e5, (RE + h) * -mh) : -km / 110, 0.5);
  const mean = sum / Math.max(1e-9, all);
  // under the air's thick part a clear day is taken a third brighter, for the ground's sake: from above it the clouds are the subject
  const day = k.day * (1 + (k.low - 1) * clamp((14000 - h) / 11000, 0, 1));
  return clamp((day / Math.max(1e-12, mean)) ** k.power, k.least, k.most);
}
// How far along a ray from any height the ground is, or -1.
export function groundAt(h, mu) {
  if (mu >= 0) return -1;
  const r = RE + h, disc = r * r * mu * mu - h * (2 * RE + h);
  return disc < 0 ? -1 : (h * (2 * RE + h)) / (-r * mu + Math.sqrt(disc));
}

// Half floats, for tables a GPU filters: IEEE binary16, rounded to nearest, with subnormals.
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
export function toHalf(v) {
  f32[0] = Math.min(65504, Math.max(-65504, Number.isFinite(v) ? v : 0));
  const x = u32[0], sign = (x >>> 16) & 0x8000, e = (x >>> 23) & 255, m = x & 0x7fffff;
  if (e < 103) return sign;                                   // too small for a subnormal
  if (e < 113) return sign | ((((m | 0x800000) >>> (125 - e)) + 1) >>> 1);
  return sign | ((((e - 112) << 10) + (((m >>> 12) + 1) >>> 1)) & 0xffff);
}
export function halfBytes(table) {
  const out = new Uint16Array(table.data.length);
  for (let i = 0; i < out.length; i++) out[i] = toHalf(table.data[i]);
  return out;
}

// The GLSL every shader that reads the tables shares: the same layout as the functions above, read at texel
// centres. uAirT, uAirM, uAirE: the transmittance, the multiple scattering and the ground's sky light.
const f = (v) => { const s = String(v); return /[.e]/.test(s) ? s : `${s}.0`; };
const vec = (a) => `vec3(${a.map(f).join(', ')})`;
export const AIR_GLSL = /* glsl */ `
  uniform sampler2D uAirT;
  uniform sampler2D uAirM;
  uniform sampler2D uAirE;
  const float AIR_TOP = ${f(TOP)};
  const float AIR_H = ${f(Number(HTOP.toFixed(1)))};
  const vec3 AIR_R = ${vec(AIR.rayleigh)};
  const vec3 AIR_M = ${vec(AIR.mie)};
  const vec3 AIR_MX = ${vec(AIR.mie.map((m) => Number((m * (1 + AIR.absorbed)).toPrecision(6))))};
  const vec3 AIR_O = ${vec(AIR.ozone)};
  const float AIR_G = ${f(AIR.g)};
  float airTop(float h, float mu) {   // the distance to the air's top
    float r = RE + h;
    return max(0.0, -r * mu + sqrt(max(0.0, (AIR_TOP - h) * (2.0 * RE + AIR_TOP + h) + r * r * mu * mu)));
  }
  // the share of light from space that reaches height h from cosine mu; above the air, all of it
  vec3 airT(float h, float mu) {
    float a = clamp(h, 0.0, AIR_TOP), rho = sqrt(a * (2.0 * RE + a));
    float least = AIR_TOP - a, most = rho + AIR_H;
    vec2 uv = vec2(clamp((airTop(a, mu) - least) / (most - least), 0.0, 1.0), rho / AIR_H);
    return textureLod(uAirT, uv * vec2(${f((T_SIZE[0] - 1) / T_SIZE[0])}, ${f((T_SIZE[1] - 1) / T_SIZE[1])}) + vec2(${f(0.5 / T_SIZE[0])}, ${f(0.5 / T_SIZE[1])}), 0.0).rgb;
  }
  float airSunShare(float h, float mu) {   // the Sun's disc clear of the horizon at height h
    float r = RE + h, mh = -sqrt(max(0.0, h * (2.0 * RE + h))) / r, hw = 0.004654 * sqrt(max(1e-6, 1.0 - mh * mh));
    return smoothstep(-hw, hw, mu - mh);
  }
  vec3 airSun(float h, float mu) { return airT(h, mu) * airSunShare(max(h, 0.0), mu); }
  float airSunU(float mu) { float s = clamp(mu, ${f(SUN_LOW)}, 1.0); return s < 0.0 ? 0.4 * (1.0 - sqrt(s / ${f(SUN_LOW)})) : 0.4 + 0.6 * sqrt(s); }
  vec3 airGlow(float h, float mus) {
    vec2 uv = vec2(airSunU(mus), sqrt(clamp(h, 0.0, AIR_TOP) / AIR_TOP));
    return textureLod(uAirM, uv * vec2(${f((M_SIZE[0] - 1) / M_SIZE[0])}, ${f((M_SIZE[1] - 1) / M_SIZE[1])}) + vec2(${f(0.5 / M_SIZE[0])}, ${f(0.5 / M_SIZE[1])}), 0.0).rgb;
  }
  vec3 airSky(float mus) { return textureLod(uAirE, vec2(airSunU(mus) * ${f((E_SIZE - 1) / E_SIZE)} + ${f(0.5 / E_SIZE)}, 0.5), 0.0).rgb; }
  float airPhaseR(float nu) { return 0.0596831 * (1.0 + nu * nu); }
  float airPhaseM(float nu) {
    return 0.1193662 * ((1.0 - AIR_G * AIR_G) * (1.0 + nu * nu)) / ((2.0 + AIR_G * AIR_G) * pow(max(1e-6, 1.0 + AIR_G * AIR_G - 2.0 * AIR_G * nu), 1.5));
  }
`;
