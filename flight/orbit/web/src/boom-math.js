// boom-math.js — the sound barrier on the page, the sums: where the shock waves stand in the air round the craft, what
// condenses in the flow over it, how the moment shakes an eye, and the words for it. No three.js and no browser here, so the
// tests can read all of it. The core (core/boom.cpp) says what reaches the ground; this is the few kilometres that can be
// seen, where the air is as good as uniform.
//
// The shock waves are drawn as what they are: the envelope of the sound the craft has sent out. What left it at a moment
// when it was faster than sound went out square to its Mach cone, along rays at acos(1/M) from its way, and stands now on a
// ring; all those rings together are the front. So a craft that speeds up through Mach 1 makes a flat disc about itself that
// grows outward and folds back into a cone, closed behind by the wave of the first moment, and nobody has to draw that: it
// comes out. One that slows below Mach 1 lets go of its front, which runs on ahead without it. MIT.

import * as Craft from './craft-shape.js';
import { RE, add, cross, dot, length, scale, sub, unit } from './frames.js';

const GAMMA = 1.4, R_AIR = 287.05287;
export const LENGTH = 34.3, NOSE = 16, TAIL = -18.3;   // m: the craft along its axis (craft-shape.js)
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, f) => a + (b - a) * f;
const mix3 = (a, b, f) => [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];

// ---- where the craft has been ---------------------------------------------------------------------

// The craft's way through the last seconds: { t, P (its centre of mass, site frame, m), dir (its way through the air, unit),
// fwd (its nose), mach, a (the speed of sound, m/s), wind (the air's own velocity, m/s) }, asked for at any moment between.
export class Flown {
  constructor({ span = 16, gap = 0.03 } = {}) { Object.assign(this, { span, gap }); this.clear(); }

  clear() { this.s = []; }

  // Time going back, or on by more than the span, starts the way again.
  add(q) {
    const last = this.s[this.s.length - 1];
    if (last && (q.t < last.t || q.t - last.t > this.span)) this.clear();
    else if (last && q.t === last.t) return;
    this.s.push(q);
    // the newest is always kept; the one before it only if it is a gap on from the one before that
    const n = this.s.length;
    if (n >= 3 && this.s[n - 1].t - this.s[n - 3].t < this.gap) this.s.splice(n - 2, 1);
    while (this.s.length > 2 && this.s[1].t < q.t - this.span) this.s.shift();
  }

  get newest() { return this.s[this.s.length - 1] || null; }

  at(t) {
    const s = this.s;
    if (!s.length) return null;
    if (t <= s[0].t) return s[0];
    if (t >= s[s.length - 1].t) return s[s.length - 1];
    let lo = 0, hi = s.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s[m].t <= t) lo = m; else hi = m; }
    const a = s[lo], b = s[hi], f = (t - a.t) / (b.t - a.t);
    return {
      t, P: mix3(a.P, b.P, f), dir: unit(mix3(a.dir, b.dir, f)), fwd: unit(mix3(a.fwd, b.fwd, f)), mach: lerp(a.mach, b.mach, f), a: lerp(a.a, b.a, f),
      wind: mix3(a.wind, b.wind, f),
    };
  }

  // The last stretch of the way flown past Mach 1, from and to: { from, to, begun, ended }, begun and ended true where Mach 1
  // itself was passed there and the way does not merely run out; null if there is none.
  fast() {
    const s = this.s;
    let hi = s.length - 1;
    while (hi >= 0 && s[hi].mach <= 1) hi--;
    if (hi < 0) return null;
    const through = (a, b) => a.t + ((1 - a.mach) / (b.mach - a.mach)) * (b.t - a.t);
    const ended = hi < s.length - 1, to = ended ? through(s[hi], s[hi + 1]) : s[hi].t;
    let lo = hi;
    while (lo > 0 && s[lo - 1].mach > 1) lo--;
    const begun = lo > 0, from = begun ? through(s[lo - 1], s[lo]) : s[lo].t;
    return to > from ? { from, to, begun, ended } : null;
  }
}

// ---- the shocks' own numbers, from the core ---------------------------------------------------------

// oc_boom_near's table, at a few distances: the bow shock's jump, Pa, the metres from it to the tail shock, and its lead over
// the nose's Mach line. Asked in between, on the logarithm of the distance.
export const NEAR_AT = [1, 4, 16, 64, 256, 1024, 4096];
export class NearShocks {
  constructor(rows) { this.rows = rows; }   // rows[i] = { dp, length, lead } at NEAR_AT[i]

  at(r) {
    const x = Math.log(clamp(r, NEAR_AT[0], NEAR_AT[NEAR_AT.length - 1]) / NEAR_AT[0]) / Math.log(4), i = Math.min(NEAR_AT.length - 2, Math.floor(x)), f = x - i;
    const a = this.rows[i], b = this.rows[i + 1];
    return { dp: a.dp > 0 && b.dp > 0 ? Math.exp(lerp(Math.log(a.dp), Math.log(b.dp), f)) : lerp(a.dp, b.dp, f), length: lerp(a.length, b.length, f), lead: lerp(a.lead, b.lead, f) };
  }
}
export function nearShocks(core) {
  const m = core.m, p = m._malloc(32), rows = [];
  try {
    for (const r of NEAR_AT) { m._oc_boom_near(r, p); const [dp, len, lead] = m.HEAPF64.subarray(p >> 3, (p >> 3) + 3); rows.push({ dp, length: len, lead }); }
  } finally { m._free(p); }
  return new NearShocks(rows);
}

// ---- the front ------------------------------------------------------------------------------------

// The two directions square to a way: up as far as it goes, and to its right.
export function across(dir, up) {
  let u = sub(up, scale(dir, dot(up, dir)));
  if (length(u) < 1e-3) u = sub([1, 0, 0], scale(dir, dir[0]));
  u = unit(u);
  return { u, r: cross(dir, u) };
}

// Where the sound that left at s.t stands at t: { c, r, n (the share of its normal along the way, 1/M, and across it) }: a ring
// about the way, its middle c, its radius r. which: 'bow' leaves the nose and runs ahead by the shock's lead; 'tail' leaves the
// tail and falls back by what the wave has grown.
export function ringOf(s, t, which, near) {
  const age = Math.max(0, t - s.t), k = 1 / Math.max(s.mach, 1), q = Math.sqrt(Math.max(0, 1 - k * k)), r = s.a * age * q;
  const n = near ? near.at(r) : { dp: 0, length: LENGTH, lead: 0 };
  const off = which === 'bow' ? n.lead : -Math.max(0, n.length - LENGTH - n.lead);
  const from = add(s.P, scale(s.fwd, which === 'bow' ? NOSE : TAIL));
  return { c: add(add(from, scale(s.wind, age)), scale(s.dir, s.a * age * k + off)), r, along: k, out: q, dp: n.dp };
}

// The moments whose rings are drawn, newest first: close together near the craft, where the rings are small and the eye is,
// and near the first moment, where the front closes on the way.
export function moments(from, to, n) {
  const out = [];
  for (let i = 0; i < n; i++) { const x = i / (n - 1); out.push(to - (to - from) * (0.35 * x * x + 0.65 * (1 - Math.cos(Math.PI * x)) / 2)); }
  return out;
}

// The front as a grid: rings by around. Fills pos (site frame less origin), nor, dp and age; returns how many rings.
// rim: 1 on the ring where the front is widest and folds, falling off a ring or two to either side.
export function frontGrid(flown, t, which, near, up, origin, rings, around, out) {
  const f = flown.fast();
  if (!f) return 0;
  const ts = moments(f.from, Math.min(f.to, t), rings), all = ts.map((te) => { const s = flown.at(te); return { s, g: ringOf(s, t, which, near) }; });
  let widest = 0, i = 0;
  all.forEach(({ g }, k) => { if (g.r > all[widest].g.r) widest = k; });
  const folds = f.begun && widest > 0 && widest < rings - 1;
  for (let k = 0; k < rings; k++) {
    const { s, g } = all[k], { u, r } = across(s.dir, up), rim = folds ? Math.exp(-0.5 * (k - widest) ** 2) : 0;
    for (let j = 0; j < around; j++, i++) {
      const a = (j / (around - 1)) * 2 * Math.PI, c = Math.cos(a), w = Math.sin(a);
      const e = [c * u[0] + w * r[0], c * u[1] + w * r[1], c * u[2] + w * r[2]];
      for (let d = 0; d < 3; d++) {
        out.pos[3 * i + d] = g.c[d] + e[d] * g.r - origin[d];
        out.nor[3 * i + d] = s.dir[d] * g.along + e[d] * g.out;
      }
      out.dp[i] = g.dp;
      out.age[i] = t - ts[k];
      if (out.rim) out.rim[i] = rim;
    }
  }
  return rings;
}

// Where the front folds, its widest ring: { c, r, u, v (across the way), dp }; null if it has none, begun faster than sound. On
// it the rays run together, and the wave is a focus's few times stronger (three, chosen: docs/provenance.md, 1h).
export function widest(flown, t, which, near, up) {
  const f = flown.fast();
  if (!f || !f.begun) return null;
  const end = Math.min(f.to, t), r = (te) => ringOf(flown.at(te), t, which, near).r;
  let lo = f.from, hi = end;
  for (let i = 0; i < 40; i++) { const a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3; if (r(a) > r(b)) hi = b; else lo = a; }
  const s = flown.at((lo + hi) / 2), g = ringOf(s, t, which, near), { u, r: v } = across(s.dir, up);
  return g.r > 0.5 ? { c: g.c, r: g.r, u, v, dp: 3 * g.dp } : null;
}

// The front over a place that itself may move. Sound that left at te is there at te + way / a. Off the cone that hour stands
// still, at its least, for a moment inside the way flown past Mach 1: all that left about then is there at once, the shock.
// (The first moment's own sound may be there sooner: it is no shock, the craft was no faster than it.) Returns how long ago
// that hour was (s; below 0, how soon yet), its pressure there, how far off the way, and when it left; null where no such
// moment is: the place is outside the front's widest ring, or square ahead.
export function gone(flown, C, t, which, near) {
  const f = flown.fast();
  if (!f) return null;
  const end = which === 'bow' ? NOSE : TAIL, arrive = (te) => {
    const s = flown.at(te), d = sub(C, add(add(s.P, scale(s.fwd, end)), scale(s.wind, t - te)));
    return te + length(d) / s.a;
  };
  const ts = moments(f.from, Math.min(f.to, t), 60).reverse(), x = ts.map(arrive);
  let at = -1;
  for (let i = 1; i < ts.length - 1; i++) if (x[i] <= x[i - 1] && x[i] < x[i + 1]) at = i;   // the latest, if there were two
  if (at < 0) return null;
  let lo = ts[at - 1], hi = ts[at + 1];
  for (let i = 0; i < 30; i++) { const a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3; if (arrive(a) < arrive(b)) hi = b; else lo = a; }
  const te = (lo + hi) / 2, s = flown.at(te), d = sub(C, add(s.P, scale(s.wind, t - te))), along = dot(d, s.dir), r = Math.sqrt(Math.max(0, dot(d, d) - along * along));
  const n = near.at(r), ahead = which === 'bow' ? n.lead : -Math.max(0, n.length - LENGTH - n.lead);
  return { ago: t - arrive(te) + ahead / (s.a * Math.max(1, s.mach)), dp: n.dp, r, left: te };
}

// The trace of the front on level ground, h below: for the ground's ring of dust. A moment's rays to the ground, each with
// where and when it struck: { x, y (metres ahead of the craft's place then and to its right), t }, or null for one that
// never comes down. around: the ray's angle about the way, from straight down, + right.
export function strikes(s, h, around, up) {
  const { u, r } = across(s.dir, up), k = 1 / s.mach, q = Math.sqrt(1 - k * k), c = -Math.cos(around), w = Math.sin(around);
  const n = add(scale(s.dir, k), scale(add(scale(u, c), scale(r, w)), q)), down = -dot(n, up);
  if (!(s.mach > 1) || down <= 0.02) return null;
  const way = h / down;
  return { p: add(add(add(s.P, scale(s.fwd, NOSE)), scale(n, way)), scale(s.wind, way / s.a)), t: s.t + way / s.a, way };
}

// ---- the light through it ---------------------------------------------------------------------------

// How a shock bends light: the air's index of refraction is 1 + 2.77e-4 times its density over sea level's, and across a weak
// shock the density steps by dp / (gamma p). A ray that crosses the sheet at an angle i from its normal turns by that step
// times tan i: a hundred-thousandth of a radian, a hundredth of a pixel. MAGNIFIED is how many times stronger it is drawn.
export const MAGNIFIED = 400;
export const indexStep = (dp, p, rho) => 2.77e-4 * (rho / 1.225) * (dp / (GAMMA * p));

// ---- the vapour -------------------------------------------------------------------------------------

// Water over Texas on a damp spring day, chosen: 7.5 g to a kilogram of air at the ground, 70 % of what air at 15 C holds,
// falling by e in 2.2 km as the water vapour of the air does; above 12 km next to none.
export const WET = { q0: 0.0075, fall: 2200, top: 12000 };
export const water = (z) => (z > WET.top ? 3e-6 : WET.q0 * Math.exp(-Math.max(0, z) / WET.fall));   // kg/kg
// what air at T and p can hold: Magnus's formula, over water
export const holds = (T, p) => { const c = T - 273.15, e = 611.2 * Math.exp((17.62 * c) / (243.12 + c)); return p > 1.2 * e ? (0.622 * e) / (p - e) : 1; };

// The flow over the wings goes faster than the craft: past Mach 0.8 there is a pocket of it past Mach 1, and near Mach 1 it
// reaches 1.3 (chosen, as wind-tunnel pictures of wings have it). It cools by the energy it gains, (1 + 0.2 M^2) / (1 + 0.2 Ml^2):
// 25 to 35 degrees. What the cold cannot hold comes out as a mist, warming the air a little as it does. Returns the cold air's
// temperature, the liquid, kg/m3, and mist, how much of the light a metre of it takes out (its extinction, 1/m).
export function condense(z, mach, T, p, q = water(z)) {
  const Ml = mach < 0.8 ? mach : mach < 1 ? 0.95 + 1.85 * (mach - 0.8) : 1.32 + 0.6 * (mach - 1);
  const cool = (1 + 0.2 * mach * mach) / (1 + 0.2 * Ml * Ml), Tc = T * cool, pc = p * Math.pow(cool, 3.5), LCP = 2.5e6 / 1005;
  const short = q - holds(Tc, pc);
  if (!(short > 0)) return { T: Tc, liquid: 0, mist: 0, dew: q / holds(T, p) };
  let lo = Tc, hi = Tc + LCP * q;   // where the heat it gives up leaves it: T + L/c q_s(T) kept
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (m - Tc > LCP * (q - holds(m, pc))) hi = m; else lo = m; }
  // it has thirty milliseconds over the wing: near saturation few drops start, at three times it they all do (chosen)
  const share = smooth(1, 3, q / holds(Tc, pc)), rho = pc / (R_AIR * lo), liquid = rho * (q - holds(lo, pc)) * share;
  return { T: lo, liquid, mist: (1.5 * liquid) / (1000 * 2e-6), dew: q / holds(T, p) };   // drops of two microns' radius
}

// When there is a cone at all, and how far it reaches out from the craft: from the first pocket at Mach 0.90, growing as Mach 1
// nears and the pocket spreads, to its widest there, while the shock that ends it walks back along the wing, from its shoulder
// to two thirds of the way at Mach 1 and the trailing edge just past it, where the cloud is blown off by Mach 1.06.
export function coneShape(mach) {
  const on = smooth(0.90, 0.965, mach) * (1 - smooth(1.012, 1.06, mach)), near = clamp(1 - Math.abs(mach - 1) / 0.1, 0, 1);
  return { on, wide: 10.5 + 7 * near * near, sweep: lerp(0.05, 0.45, smooth(0.985, 1.05, mach)), shock: -1.5 - 7.5 * smooth(0.92, 1.0, mach) - 5.5 * smooth(1.0, 1.045, mach) };   // m, how wide at the back; how far the back leans; where on the craft it is, m ahead of its middle
}

// The craft as the cloud's shader takes it, read off the shape that is drawn. Each metre from the nose: the body's middle, up
// from the centreline, its half depth and half width, and the wing's half span; past the tail, the two bells.
export const SECTIONS = 36, WING_Y = -0.6;   // m: the wing's plate
export function sections() {
  return Array.from({ length: SECTIONS }, (_, i) => {
    const x = NOSE - i;
    if (x < Craft.MOUTH) return [0, 0, 0, 0];
    if (x < Craft.TAIL) return [Craft.ENGINES[1].y, Craft.BELL.exit, Craft.ENGINES[1].z + Craft.BELL.exit, 0];
    const h = Craft.surfaces(x, 0);
    return [(h.top + h.bottom) / 2, (h.top - h.bottom) / 2, Craft.fuselageWidth(x), Craft.halfSpan(x)];
  });
}
// Its fins as flat plates, each by its square, its own way up, its foot and its edges' x at foot and tip: the leading edge as the
// straight line it is over most of its height, without the curve it leaves the back by.
export function finPlates() {
  const lead = [Craft.finLeading(0.42) + (Craft.finLeading(0.42) - Craft.finLeading(1)) * (0.42 / 0.58), Craft.finLeading(1)], trail = [Craft.finTrailing(0), Craft.finTrailing(1)];
  return [-1, 1].map((side) => {
    const c = Math.cos(Craft.FIN.cant), s = Math.sin(Craft.FIN.cant) * side;
    return { n: [0, -s, c], up: [0, c, s], root: [0, Craft.FIN.foot[0], Craft.FIN.foot[1] * side], height: Craft.FIN.height, lead, trail };
  });
}

// ---- the shake --------------------------------------------------------------------------------------

// A number from 0 to 1, the same for the same whole numbers: every random thing here is drawn from it.
export function draw(seed, i, j = 0) {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(i + 0x7ed55d16, 0xc2b2ae35) ^ Math.imul(j + 0x165667b1, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

// The hull's own low modes, chosen for a body this long: it bends up and down and side to side, the wings flap, the whole
// twists; how fast (Hz), how damped, and what each does to an eye in it: turned (rad) and shifted (m) for each g.
export const MODES = [
  { f: 4.7, damp: 0.05, pitch: 0.014, yaw: 0, roll: 0, x: 0, y: 0.030, z: 0 },
  { f: 6.1, damp: 0.05, pitch: 0, yaw: 0.010, roll: 0.003, x: 0.018, y: 0, z: 0 },
  { f: 9.3, damp: 0.04, pitch: 0.010, yaw: 0, roll: 0.004, x: 0, y: 0.012, z: 0.006 },
  { f: 13.8, damp: 0.04, pitch: 0.002, yaw: 0.003, roll: 0.014, x: 0.004, y: 0.003, z: 0 },
  { f: 21.0, damp: 0.03, pitch: 0.005, yaw: 0.004, roll: 0.003, x: 0.002, y: 0.004, z: 0 },
];
const KEYS = ['pitch', 'yaw', 'roll', 'x', 'y', 'z'];
export const SHAKE_MOST = { turn: 0.045, shift: 0.30 };   // rad, m: it never goes past these, whatever comes
export const CALM = 0.12;                                // the share left for someone whose system asks for less motion

// The shake at t: a random one, g rms, in the modes, and blows: { t, g }, each struck at its moment and ringing down. It is a
// function of t and what is put in alone, so a flight looked at again shakes the same.
export function shake(t, { rms = 0, blows = [], calm = false, seed = 7 } = {}) {
  const o = { pitch: 0, yaw: 0, roll: 0, x: 0, y: 0, z: 0 };
  MODES.forEach((m, i) => {
    let a = 0;
    if (rms > 0) {   // noise as narrow as the mode is: five tones across its width, their phases drawn
      for (let k = 0; k < 5; k++) a += Math.sin(2 * Math.PI * (m.f * (1 + 2.2 * m.damp * (k - 2 + 0.6 * (draw(seed, i, k) - 0.5))) * t + draw(seed, i, 10 + k)));
      a *= rms * Math.sqrt(2 / 5);
    }
    for (const b of blows) {
      const age = t - b.t;
      if (age < 0 || age > 6) continue;
      const w = 2 * Math.PI * m.f, side = draw(seed, i, Math.round(b.t * 50)) < 0.5 ? -1 : 1;
      a += b.g * side * Math.exp(-m.damp * w * age) * Math.sin(w * age);
    }
    for (const k of KEYS) o[k] += a * m[k];
  });
  for (const k of KEYS) {
    const most = k.length > 1 ? SHAKE_MOST.turn : SHAKE_MOST.shift;
    o[k] = most * Math.tanh(o[k] / most) * (calm ? CALM : 1);
  }
  return o;
}

// How hard a pressure jump strikes, as the shake's blows count: by the root of it, as the ear and the chest have it; 2.5 kPa,
// a craft going over at 300 m, is 2.6 g; 50 Pa, one 15 km up, a third of one.
export const blowOf = (pa) => 0.052 * Math.sqrt(Math.max(0, pa));

// ---- the words --------------------------------------------------------------------------------------

const thousands = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ' ');
// At the first crossing: Mach 1, and what it is made of there.
export function machWords(b) {
  const kmh = b.crossTas * 3.6, c = b.crossTemp - 273.15;
  return {
    title: b.crossUp > 0.5 ? 'MACH 1' : 'BACK BELOW MACH 1',
    lines: [`${thousands(b.crossAlt)} m up · ${c < 0 ? '−' : ''}${Math.abs(c).toFixed(0)} °C`, `sound goes ${b.crossTas.toFixed(0)} m/s here, ${thousands(kmh)} km/h · at the runway 340 m/s`],
  };
}

// The readouts' lines near and past Mach 1: the sound barrier's own instruments.
export function boomLines(b, s, narrow = false) {
  const out = [];
  if (!(b.mach > 0.8) || s.alt > 90000 || s.onGround > 0.5) return out;
  const c = b.temp - 273.15, air = `sound ${b.sound.toFixed(0)} m/s at ${c < 0 ? '−' : ''}${Math.abs(c).toFixed(0)} °C`;
  const cone = b.mach > 1 ? `cone ${b.cone.toFixed(0)}°` : `Mach 1 in ${(b.sound - b.tas).toFixed(0)} m/s`;
  out.push(narrow ? `${cone}  a ${b.sound.toFixed(0)}` : `SOUND ${cone}   ${air}${b.buffet > 0.02 ? `   buffet ${b.buffetG.toFixed(2)} g` : ''}`);
  if (b.mach > 1 && !narrow) {
    if (b.reaches > 0.5) out.push(`BOOM  ${b.groundDp.toFixed(0)} Pa on the ground ${(b.groundRange / 1000).toFixed(0)} km on, in ${Math.max(0, b.groundT - s.t).toFixed(0)} s   heard ${(b.carpetLeft / 1000).toFixed(0)} km left to ${(b.carpetRight / 1000).toFixed(0)} right`);
    else out.push(b.effective > 0 ? `BOOM  bent away before the ground (it would take Mach ${b.cutoff.toFixed(2)} level)` : 'BOOM  the shocks go up and forward: nothing comes down');
  }
  return out;
}

// ---- the ground --------------------------------------------------------------------------------------

export const heightOver = (p) => length([p[0], p[1], p[2] + RE]) - RE;
