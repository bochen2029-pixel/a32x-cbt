// What the flight does to the air and the light about the craft, as sums: how the drive's exhaust opens out as the
// pressure round it falls, when the air over the wing gives up its water, when a trail forms and how long it lasts,
// how hot surfaces shine and cool, which small thrusters fire for a push or a turn. fx.js draws what this says;
// everything here is a function of the core's readouts and of seeds, with no clock, no unseeded random number and no
// three.js, so the tests read it. MIT.
//
// Where a law is a published one it is named (docs/provenance.md, 1h); what is chosen, for a drive and a craft that
// do not exist, says so.

import { clamp, lerp, smooth } from './craft-mesh.js';
import { BELL, thrusters } from './craft-shape.js';

// A number from 0 to 1 from an index and a seed: the same for the same two, spread evenly.
export function seeded(i, seed = 0) {
  let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(seed + 0x7f4a7c15, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

// ---- the drive's exhaust --------------------------------------------------------------------------------
// The gas leaves the bell at the pressure the bell expands it to, whatever is outside. Into thicker air it is squeezed
// into a column narrower than the mouth; into thinner air it swells past it, and into none it fans out as far as a gas
// can turn. Where the two pressures differ, shocks bounce down the column: the diamonds.

export const GAMMA = 1.25;          // the exhaust's ratio of heats (chosen: a hot, light gas)
export const CHAMBER = 1.4e6;       // Pa, ahead of the throat at full thrust (chosen: the bell then suits the air at 8.5 km)
const G1 = (GAMMA - 1) / 2, TURN = Math.sqrt((GAMMA + 1) / (GAMMA - 1));

// The gas dynamics of a nozzle, as any text has them: the area a stream needs over its throat's at Mach m; the Mach
// number a pressure ratio gives; how far a stream has turned round a corner by Mach m (Prandtl and Meyer), rad.
export const areaAt = (m) => Math.pow((2 / (GAMMA + 1)) * (1 + G1 * m * m), (GAMMA + 1) / (2 * (GAMMA - 1))) / m;
export const machAt = (ratio) => Math.sqrt((Math.pow(ratio, (GAMMA - 1) / GAMMA) - 1) / G1);
export const turnAt = (m) => (m <= 1 ? 0 : TURN * Math.atan(Math.sqrt(m * m - 1) / TURN) - Math.atan(Math.sqrt(m * m - 1)));
export const TURN_MOST = (Math.PI / 2) * (TURN - 1);

export const EXIT_MACH = (() => {   // of the bell: from the area of its mouth over its throat's
  const want = (BELL.exit / BELL.throat) ** 2;
  let lo = 1.0001, hi = 20;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (areaAt(m) < want) lo = m; else hi = m; }
  return (lo + hi) / 2;
})();
const exitRatio = Math.pow(1 + G1 * EXIT_MACH * EXIT_MACH, GAMMA / (GAMMA - 1));   // the chamber's pressure over the mouth's

// The exhaust for a throttle (0 to 1) into air at `pressure` Pa:
//   mach, radius   of the column once it has met the pressure round it, m
//   cell           m between one diamond and the next: 1.306 times the column's width times the root of M^2 - 1 (Pack
//                  after Prandtl)
//   reach          m of the column before the air has mixed into its middle: widths times 4.2 + 1.1 M^2 (Lau, Morris
//                  and Fisher)
//   turn           rad: how far the edge turns outward at the lip; negative, squeezed inward
//   spread         the slope at which the bulk of it widens. In a vacuum the density falls off the axis as a high power
//                  of the cosine (Simons), so the bulk keeps to a third of the angle of its edge
//   diamonds       0 to 1: how strong the shocks are, none where the pressures agree but for what a real bell makes
export function exhaust(throttle, pressure) {
  const t = clamp(throttle, 0, 1), chamber = CHAMBER * t;
  if (t < 0.004) return { mach: 0, radius: 0, cell: 0, reach: 0, turn: 0, spread: 0, diamonds: 0, throttle: 0 };
  const ratio = chamber / Math.max(pressure, 1e-6), choked = Math.pow((GAMMA + 1) / 2, GAMMA / (GAMMA - 1));
  if (ratio < choked * 1.02) return { mach: Math.min(1, machAt(Math.max(1, ratio))), radius: BELL.exit * 0.8, cell: 0, reach: BELL.exit * 6, turn: 0, spread: 0.1, diamonds: 0, throttle: t };
  const mach = machAt(Math.min(ratio, 1e12)), radius = BELL.throat * Math.sqrt(areaAt(mach)), turn = turnAt(mach) - turnAt(EXIT_MACH);
  const off = Math.abs(Math.log(ratio / exitRatio));
  return {
    mach, radius, turn, throttle: t,
    cell: 1.306 * 2 * radius * Math.sqrt(mach * mach - 1),
    reach: 2 * radius * (4.2 + 1.1 * mach * mach),
    spread: Math.tan(0.10 + 0.311 * Math.max(0, turn)),
    diamonds: 0.3 + 0.7 * Math.min(1, off / 0.8),
  };
}

// The jet's outer edge x m down from the mouth, m: it leaves the lip at the angle the gas turns there and bends round to
// run with the column, a third wider than the bulk. Squeezed, the edge is the column's own. Near square to the axis an
// edge has no slope to speak of, so past 77 degrees it is drawn at that.
export function rim(e, x) {
  if (!(e.turn > 0)) return bulk(e, x);
  const end = Math.max(1.02, Math.min(1.35 * e.radius, 60)), slope = Math.tan(Math.min(e.turn, 1.35));
  return end - (end - BELL.exit) * Math.exp((-x * slope) / (end - BELL.exit));
}

// The size the picture needs of it, m: how far down it is worth drawing and how wide its bulk grows by there. Far from
// the air the light is spread too thin to see long before the gas stops. reach: a share of that, for a tier that draws less.
export function plumeBox(e, reach = 1) {
  if (e.throttle === 0) return { length: 0, width: 0 };
  const far = 1 / (1 / (1.6 * e.reach) + 1 / (170 * reach)), length = (6 + far) * (0.45 + 0.55 * e.throttle);
  return { length, width: Math.min(Math.max(bulk(e, length) * 2.1 + 1, 1.1 * rim(e, length)), 60 * reach) };
}
// The bulk's radius x m down from the mouth: from the bell's own to the column's, the way it turns at the lip.
export function bulk(e, x) {
  const to = Math.max(e.radius, 0.45 * BELL.exit), out = BELL.exit + x * e.spread;
  if (to <= BELL.exit) return lerp(BELL.exit, to, smooth(0, Math.max(0.5, e.cell * 0.5), x)) + 0.045 * x;
  return (out * to) / Math.pow(Math.pow(out, 3) + Math.pow(to, 3), 1 / 3) * 1.0 + 0.02 * x;   // the smaller of the two, rounded
}

// How much light the exhaust throws on what is near: in the air most of it comes from the first cells, a lamp close
// behind the mouth; in a vacuum from a longer, thinner one. { power, back (m down from the mouth), size (m) }.
export function plumeLamp(e) {
  if (e.throttle === 0) return { power: 0, back: 0, size: 1 };
  const thin = smooth(3, 40, e.radius);
  return { power: Math.pow(e.throttle, 0.9) * lerp(1, 0.2, thin), back: lerp(3.2, 6, thin), size: lerp(1.6, 4, thin) };
}

// A jet that meets a floor h m below its mouth, in air of the given pressure (Pa): the push it still has there, as a
// pressure over the area it has spread to, blows outward along the floor, and past what holds the grit down it lifts
// it. Without air there is nothing to carry a cloud: the grit flies off flat and is gone. 0 to 1.
export function splash(e, thrust, h, pressure) {
  if (e.throttle === 0 || h > 60) return 0;
  const r = bulk(e, Math.max(0, h)) + 0.09 * Math.max(0, h), push = thrust / (Math.PI * r * r);   // Pa
  return smooth(400, 9000, push) * smooth(1500, 30000, pressure) * smooth(60, 25, h);
}

// ---- water in the air -------------------------------------------------------------------------------------

export const R_AIR = 287.05287, R_VAPOUR = 461.5, CP = 1004.7, LATENT = 2.5e6;

// The pressure of water vapour that saturates air at T kelvin, Pa: Magnus's formula with Sonntag's constants, over
// water, or over ice where that is asked.
export function saturation(T, ice = false) {
  const c = T - 273.15;
  return ice ? 611.2 * Math.exp((22.46 * c) / (272.62 + c)) : 611.2 * Math.exp((17.62 * c) / (243.12 + c));
}

// How damp the air is by height, 0 to 1 of what would saturate it (chosen: a fair autumn day: damp low down, dry at
// five kilometres, damp again under the tropopause, and above it nothing to speak of).
const DAMP = [[0, 0.70], [1500, 0.80], [4500, 0.45], [7000, 0.55], [9000, 0.85], [11000, 0.8], [13000, 0.25], [16000, 0.04], [30000, 0.0]];
export function humidity(alt) {
  if (alt <= 0) return DAMP[0][1];
  for (let i = 0; i < DAMP.length - 1; i++) if (alt < DAMP[i + 1][0]) return lerp(DAMP[i][1], DAMP[i + 1][1], (alt - DAMP[i][0]) / (DAMP[i + 1][0] - DAMP[i][0]));
  return 0;
}

// The water, kg in each cubic metre, that air at T and p, `damp` of the way to saturated, gives up when it is drawn
// down to `ratio` of its pressure at once: it cools as a gas does that no heat reaches, and what is over saturation
// falls out as mist, its own latent heat holding some of it back.
export function condensed(T, p, damp, ratio) {
  if (!(damp > 0) || !(ratio < 1)) return 0;
  const cold = T * Math.pow(Math.max(ratio, 0.02), 2 / 7), ice = cold < 236, dry = (p * Math.max(ratio, 0.02)) / (R_AIR * cold);
  const vapour = (damp * saturation(T, T < 236) * Math.max(ratio, 0.02)) / (R_VAPOUR * cold);   // kg/m3 before any falls out
  const over = (m) => { const t = cold + (LATENT * m) / (dry * CP); return vapour - m - saturation(t, ice) / (R_VAPOUR * t); };
  if (over(0) <= 0) return 0;
  let lo = 0, hi = vapour;
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (over(m) > 0) lo = m; else hi = m; }
  return lo;
}

// What a mist of that much water hides, for each metre looked through: three halves of its water over its drops'
// radius (large drops against light's wavelength). The drops are chosen at 0.8 of a micrometre, young and small.
export const DROP = 0.8e-6;
export const veil = (water) => (1.5 * water) / (1000 * DROP);

// The suction over the wing at an attack, as shares of the dynamic pressure: in the leading edges' vortices, whose
// cores are the lowest pressure anywhere on a delta; over the whole of the upper side; and in the wake that takes its
// place when the vortices have burst (chosen to the size of measurements on slender deltas; nothing here is fitted).
export function suction(alphaDeg) {
  const a = (clamp(Math.abs(alphaDeg), 0, 180) * Math.PI) / 180, s = Math.sin(a), c = Math.max(0, Math.cos(a));
  return { core: 40 * s * s * (0.25 + 0.75 * c), sheet: 2.4 * s * Math.sqrt(c + 0.02), wake: 1.15 * s * s };
}

// How much of the vortices has burst by an attack, where the core does not say: none to 28 degrees, all by 55 (chosen,
// after where slender deltas' bursting reaches their apex).
export const burstAt = (alphaDeg) => smooth(28, 55, Math.abs(alphaDeg));

// The mist over the wing: { core, sheet, wake }, each what it hides a metre. air: { T, p, damp }; burst 0 to 1, or null.
export function leeMist(alphaDeg, qbar, air, burst = null) {
  const s = suction(alphaDeg), b = burst ?? burstAt(alphaDeg), most = 0.86;   // no pull takes more than this of the pressure
  const at = (cp) => veil(condensed(air.T, air.p, air.damp, 1 - Math.min(most, (cp * qbar) / air.p)));
  const windward = alphaDeg > 0 ? 1 : 0;
  return { core: at(s.core) * (1 - 0.85 * b) * windward, sheet: at(s.sheet) * (1 - b) * windward, wake: at(s.wake) * smooth(20, 45, alphaDeg), burst: b };
}

// A wing tip's vortex: its core's pull goes with the square of the lift it carries over its speed, so with load and
// slow flight: 0 to 1 of the pressure (chosen: a core 0.25 m in radius holding a fifth of the lift's circulation).
export function tipPull(loadG, mass, rho, tas, p, span = 18) {
  if (!(tas > 30) || !(rho > 1e-4)) return 0;
  const circulation = (Math.abs(loadG) * 9.80665 * mass) / (rho * tas * span * 0.785), v = (0.2 * circulation) / (2 * Math.PI * 0.25);
  return Math.min(0.8, (0.87 * rho * v * v) / p);
}

// The trail. Where the exhaust's water mixes into cold air it passes through saturation if the air is cold enough:
// Schmidt and Appleman's criterion, the threshold by Schumann's fit. The drive is taken to burn like hydrogen: 8.94 kg
// of water and 120 MJ to the kilogram (chosen; it is a fiction). forms: 0 to 1 through a few degrees; lasts: s, long
// where the air is near saturated over ice, seconds where it is dry.
export function contrail(T, p, damp) {
  const slope = (8.94 * CP * p) / (0.622 * 120e6 * 0.7), x = Math.log(Math.max(slope - 0.053, 0.01));   // Pa/K
  const limit = 273.15 - 46.46 + 9.43 * x + 0.72 * x * x;
  const forms = smooth(limit + 1, limit - 5, T) * smooth(6000, 16000, p);
  const wet = damp * (T < 236 ? 1 : saturation(T) / saturation(T, true));
  return { forms, lasts: forms > 0 ? lerp(3, 75, smooth(0.25, 0.95, wet)) : 0, limit };
}

// ---- heat ---------------------------------------------------------------------------------------------------

// A hot surface's light in red, green and blue by Planck's law (Wien's end of it, good to a thousandth under 4,000 K),
// scaled so that red at 1,500 K is 1, about a white wall in the Sun. craft-skin.js has the same in its shader.
const WAVES = [0.61, 0.55, 0.465];   // micrometres
const RED = Math.pow(WAVES[0], 5) * Math.exp(14388 / (WAVES[0] * 1500));
export function hotLight(T) {
  return T < 700 ? [0, 0, 0] : WAVES.map((l) => RED * Math.pow(l, -5) * Math.exp(-14388 / (l * T)));
}

// A surface that takes the heat that would hold it at `to` kelvin and shines away its own: its temperature dt seconds
// on. By the fourth powers, so it heats fast and cools slowly; hold is the heat its skin stores, J/m2/K (chosen: a
// tile's glaze and the first millimetres under it).
export const SIGMA = 5.670374e-8, HOLD = 9000;
export function follow(T, to, dt, hold = HOLD) {
  let left = Math.min(dt, 3600);
  while (left > 0) {
    const h = Math.min(left, 0.5), k = (0.85 * SIGMA * (T * T + to * to) * (T + to)) / hold;   // the fourth powers' difference over the first's
    T = to + (T - to) / (1 + k * h);
    left -= h;
  }
  return T;
}

// The glowing air round the craft in an entry. The heating says how much of it there is and the speed how hot: at
// 7.8 km/s the gas behind the shock is some 6,000 K, its light a pinkish white, at half that a dull orange (chosen,
// from what crews and cameras have seen). heat: W/m2; speed: m/s. { strength 0..1, core, edge: colours }.
export function sheath(heat, speed) {
  const strength = smooth(0.16, 0.74, Math.sqrt(Math.max(0, heat) / 6e5)), hot = smooth(2500, 7600, speed);
  return {
    strength,
    core: [1.0, lerp(0.34, 0.56, hot), lerp(0.06, 0.20, hot)],
    edge: [lerp(0.85, 1.0, hot), lerp(0.10, 0.17, hot), lerp(0.012, 0.035, hot)],
  };
}

// How far the camera closes down for the fire of an entry, as a share of its daylight exposure: a camera set for
// sunlit cloud would show the glow as a pale veil, and one set for the glow shows a dark craft in a fire (chosen).
export const stopDown = (strength) => 1 - 0.58 * smooth(0.05, 0.9, strength);

// The wheels' brakes, by their heat (craft-motion.js, 0 to 1): how hot, K.
export const brakeTemp = (heat) => 300 + 900 * clamp(heat, 0, 1);

// The smoke of a wheel spun up from rest at a touchdown: by the energy the rubber takes, which goes with the square of
// the speed it is spun to, and by how hard it is pressed. 0 to 1.
export const tyreSmoke = (speed, sink) => smooth(20, 95, speed) * (0.55 + 0.45 * smooth(0.1, 2, sink));

// ---- the small thrusters --------------------------------------------------------------------------------------
// Twenty ports and six things to do with them. For each of the twelve ways (a push or a turn, either way) the mix of
// ports is found once: none pushing backwards, together giving that and nothing else, as near as may be with least
// effort. A command is a sum of ways, and so its mix is the same sum: no port ever fires against what is asked.

const AXES = 6;
function portEffects(list) {   // each port's push and turn on the craft, the turn over 10 m so the two weigh alike
  return list.map(({ p, d }) => [-d[0], -d[1], -d[2], -(p[1] * d[2] - p[2] * d[1]) / 3, -(p[2] * d[0] - p[0] * d[2]) / 13, -(p[0] * d[1] - p[1] * d[0]) / 13]);
}
function mixFor(effects, axis, sign) {
  const n = effects.length, u = new Float64Array(n), r = new Float64Array(AXES), rate = 0.05;
  for (let it = 0; it < 4000; it++) {   // down the slope of the squared miss, never below nought
    for (let a = 0; a < AXES; a++) { let s = a === axis ? -sign : 0; for (let i = 0; i < n; i++) s += effects[i][a] * u[i]; r[a] = s; }
    for (let i = 0; i < n; i++) { let g = 0.002 * u[i]; for (let a = 0; a < AXES; a++) g += effects[i][a] * r[a]; u[i] = Math.max(0, u[i] - rate * g); }
  }
  const most = Math.max(...u, 1e-9);
  return Array.from(u, (v) => (v < 0.02 * most ? 0 : v / most));
}
let mixes = null;
export function thrusterMixes() {
  if (!mixes) { const e = portEffects(thrusters()); mixes = Array.from({ length: AXES }, (_, a) => [mixFor(e, a, 1), mixFor(e, a, -1)]); }
  return mixes;
}

// How hard each port fires, 0 to 1. push: shares along the craft's own drawing axes (forward, up, right); turn: shares
// about them, right-handed (forward: right wing down; up: nose left; right: nose up).
export function portsFor(push, turn) {
  const m = thrusterMixes(), out = new Float32Array(m[0][0].length);
  [...push, ...turn].forEach((v, a) => { const k = Math.abs(v), w = m[a][v >= 0 ? 0 : 1]; if (k > 0.004) for (let i = 0; i < out.length; i++) out[i] += k * w[i]; });
  for (let i = 0; i < out.length; i++) out[i] = Math.min(1, out[i]);
  return out;
}

// Whether a port asked for `share` of its push is open at time t: they are valves, open or shut, and give a share by the
// part of each `period` they are open. Each port has a phase of its own, so they do not all bark together.
export function valve(share, t, port, period = 0.16) {
  return share > 0.995 || (share > 0.02 && ((t / period + seeded(port, 9)) % 1 + 1) % 1 < Math.max(0.18, share));
}
