// Where the Earth's air is sampled along a ray, without a browser, so the tests can hold the samples to a fine
// reference of the same model. MIT.
//
// Along a view ray the air is sampled at points packed toward where it is densest. Looking up or along
// from low down, that is near the eye; looking down from above most of the haze (its scale height, 1.2 km, the ray
// ending on the ground), it is near the ground, at the far end. Packed the first way
// from 500 km, the bottom 19 km of a nadir path got one sample and the haze (Mie, 1.2 km scale height)
// came out at 0.007 of its value. The sky's table (earth-sky.js) writes the same lines as viewSpan in its shader, and
// earth-air.js's ray() calls it.

export const RE = 6371000, RA = RE + 100000;
export const HR = 8000, HM = 1200;

// The ith of n spans of a view ray from t0 to t0 + L: its middle and its length, m. mode: 'eye' packs the
// samples toward the eye (low down, looking up or along); 'ground' toward the far end (from above most of
// the air, the ray ending on the ground); 'limb' toward the ray's lowest point tc (from above most of the
// air, a ray along the limb that misses the ground: the chord split at tc, each half packed toward it).
// A boolean is the old form: true 'ground', false 'eye'.
export function viewSpan(i, n, t0, L, mode, tc = 0) {
  if (mode === 'limb') {
    const h = n >> 1, first = i < h, m = first ? h : n - h, k = first ? i : i - h;
    const s0 = k / m, s1 = (k + 1) / m, A = first ? t0 : tc, Lh = first ? tc - t0 : t0 + L - tc;
    const a0 = first ? 1 - (1 - s0) * (1 - s0) : s0 * s0, a1 = first ? 1 - (1 - s1) * (1 - s1) : s1 * s1;
    return { t: A + Lh * 0.5 * (a0 + a1), ds: Lh * (a1 - a0) };
  }
  const deep = mode === true || mode === 'ground';
  const s0 = i / n, s1 = (i + 1) / n;
  const a0 = deep ? 1 - (1 - s0) * (1 - s0) : s0 * s0, a1 = deep ? 1 - (1 - s1) * (1 - s1) : s1 * s1;
  return { t: t0 + L * 0.5 * (a0 + a1), ds: L * (a1 - a0) };
}

// Which way a ray's samples are packed: alt the eye's height, or the air's top where the ray comes in from above it;
// ground whether it ends there; from t0 to t1, its lowest point at tc.
export function spanMode(alt, ground, t0, t1, tc) { return ground ? (alt > HM ? 'ground' : 'eye') : tc > t0 && tc < t1 ? 'limb' : 'eye'; }

// Rayleigh's and Mie's optical depths (in units of their sea-level densities times metres) along a ray
// from a point at height alt, its direction's cosine from the local vertical mu (1 up, -1 down), to the
// top of the air or to the ground, in n samples placed as the shader places them (or, where `nearEye`,
// all packed near the eye, as they were); n = 0: a fine reference of the same model.
export function opticalDepth(alt, mu, n, nearEye = false) {
  const o = [0, RE + alt], d = [Math.sqrt(Math.max(0, 1 - mu * mu)), mu];
  const b = o[0] * d[0] + o[1] * d[1];
  const cE = alt * (2 * RE + alt), discE = b * b - cE;
  const tEarth = b < 0 && discE > 0 ? cE / (-b + Math.sqrt(discE)) : -1;
  const discA = b * b - ((RE + alt) ** 2 - RA * RA);
  if (discA <= 0) return { rayleigh: 0, mie: 0, ground: false };
  const t0 = Math.max(0, -b - Math.sqrt(discA));
  const t1 = tEarth > 0 ? tEarth : -b + Math.sqrt(discA);
  const L = t1 - t0, tc = -b;
  const mode = nearEye ? 'eye' : spanMode(alt, tEarth > 0, t0, t1, tc);
  const steps = n || 20000;
  let rayleigh = 0, mie = 0;
  for (let i = 0; i < steps; i++) {
    const { t, ds } = n ? viewSpan(i, n, t0, L, mode, tc) : { t: t0 + L * (i + 0.5) / steps, ds: L / steps };
    const h = Math.max(0, Math.hypot(o[0] + d[0] * t, o[1] + d[1] * t) - RE);
    rayleigh += Math.exp(-h / HR) * ds;
    mie += Math.exp(-h / HM) * ds;
  }
  return { rayleigh, mie, ground: tEarth > 0 };
}
