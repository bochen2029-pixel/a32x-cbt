// sound-ring.js — the open Ring's air, by ear: what a drive sounds like that comes down out of a vacuum into fifty metres
// of air, and what a sound does there. Pure: no browser, no audio, nothing kept. How thick the air is anywhere is asked of
// the core (ring-air.js's airAt and its table) and never worked out here. handoff/RING_AIR_SPEC.md, 3.4 and 5.2, is the
// design. MIT.
//
// Four things are physics, and the rest follows from them:
//   how loud    a jet's noise is made by the air round it: its power goes as that air's density (Lighthill), and where it
//               is heard the pressure of a given power goes as the density's square root there again. So the pressure at an
//               ear goes as the square root of the two densities multiplied: nothing while either is in the vacuum, and in
//               ordinary air what it always was.
//   how high    a jet let out into thin air fans out until its pressure meets the air's, and its noise is as low as it is
//               wide. So the roar comes in deep, under hearing almost, and climbs as the air closes round the plume.
//   the deck    sends the sound back up, late by the way there: two sounds a few milliseconds apart, which strengthen
//               some notes and take out others, and the notes move as the craft comes down.
//   the top     of the air sends it back too. A sound cannot go on where there is nothing to carry it, and a surface
//               that cannot hold a pressure returns a wave upside down. The band has no roof, and the sky answers.
// So the air is a floor and a mirror fifty metres apart, and a sound made in it spreads round the band and not up: from
// a few hundred metres on it falls as a line's does, 3 dB each time the distance doubles, not a point's 6. That is why a bell
// can be heard here from a kilometre off.

import { RING } from './core.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const sat = (v) => clamp(v, 0, 1);
const num = (v) => (Number.isFinite(v) ? v : 0);

export const TOP_M = 50;      // m over the floor: where the air ends (ring-air.js's AIR_TOP_M; a test holds them equal)
export const C_OPEN = 340.294;   // m/s: how fast a sound goes in it, fifteen degrees warm (airAt's; held equal likewise)

// ---- where a place is in the Ring ----------------------------------------------------------------

// A point (site frame, m) in the Ring as it stands (s: the core's readouts): h over the floor, y along the axis from the
// Ring's plane, and arc, m round the floor from spoke 0, spinward, as the walk and the land's plan count it. Into out.
export function inRing(p, s, out) {
  const dx = p[0] - s.ringE, dy = p[1] - s.ringN, dz = p[2] - s.ringU, ax = s.ringAxE, ay = s.ringAxN, az = s.ringAxU;
  const y = dx * ax + dy * ay + dz * az, rx = dx - y * ax, ry = dy - y * ay, rz = dz - y * az;
  // the spokes' angle a: a place stands along sin(a) ref + cos(a) (ref x axis)
  const fx = s.ringRefE, fy = s.ringRefN, fz = s.ringRefU;
  const tx = fy * az - fz * ay, ty = fz * ax - fx * az, tz = fx * ay - fy * ax;
  const a = Math.atan2(rx * fx + ry * fy + rz * fz, rx * tx + ry * ty + rz * tz);
  out.h = RING.floor - Math.sqrt(rx * rx + ry * ry + rz * rz);
  out.y = y;
  out.arc = (a < 0 ? a + 2 * Math.PI : a) * RING.floor;
  return out;
}

// The craft's velocity through the Ring's air, which turns with the Ring, site axes: its velocity relative to the Ring
// (the core's vrel, in a frame that does not spin with it) less the spin's at the place. Into out.
export function throughRing(p, s, out) {
  const dx = p[0] - s.ringE, dy = p[1] - s.ringN, dz = p[2] - s.ringU, w = RING.spin, ax = w * s.ringAxE, ay = w * s.ringAxN, az = w * s.ringAxU;
  out[0] = num(s.vrelE) - (ay * dz - az * dy);
  out[1] = num(s.vrelN) - (az * dx - ax * dz);
  out[2] = num(s.vrelU) - (ax * dy - ay * dx);
  return out;
}

// ---- how loud, and how high ------------------------------------------------------------------------

// What the air lets through between a source and an ear, as pressure: sigma at each, the density over sea level's.
export function carry(sigmaAtSource, sigmaAtEar) { return Math.sqrt(Math.max(0, num(sigmaAtSource)) * Math.max(0, num(sigmaAtEar))); }

// The plume's width where its pressure has met the air's, over its width at sea level: the flow of a perfect gas let out
// from its chamber's pressure to the air's without loss, wider the emptier the air. The chamber stands at CHAMBER times
// sea level's pressure and the gas is a hot one, gamma 1.2 (both chosen; the drive is this sketch's fiction).
const CHAMBER = 100, GAMMA = 1.2;
function flowArea(ratio) {   // over the throat's, for a chamber `ratio` times the pressure outside
  const m2 = (2 / (GAMMA - 1)) * (Math.pow(ratio, (GAMMA - 1) / GAMMA) - 1);
  return Math.pow((2 / (GAMMA + 1)) * (1 + ((GAMMA - 1) / 2) * m2), (GAMMA + 1) / (2 * (GAMMA - 1))) / Math.sqrt(m2);
}
const AT_SEA = flowArea(CHAMBER);
export function plumeWidth(sigma) {
  const s = num(sigma);
  return s > 1e-9 ? Math.sqrt(flowArea(CHAMBER / Math.min(1.5, s)) / AT_SEA) : Infinity;
}
// How high its roar is, over the same at sea level: as one over the width. Never under NOTE_LOW: by there it is a
// flutter with no note, and there is next to no air to carry it.
export const NOTE_LOW = 0.16;
export function plumeNote(sigma) { return Math.max(NOTE_LOW, 1 / plumeWidth(sigma)); }

// ---- the floor and the mirror ----------------------------------------------------------------------

// What each gives back of the pressure that meets it: the deck's plating most (hard and flat), a runway and open ground
// less (chosen); the top of the air all but a fiftieth, upside down: a mirror for the notes these echoes are left (sound-rooms.js, SKY_DB).
export const GIVES_BACK = { deck: 0.8, ground: 0.45, sky: -0.98 };

// The ways a sound has from a source hs over the floor to an ear he over it, `range` m apart: straight, by the floor and
// by the top of the air, whose images stand 4 hs he and 4 (top - hs)(top - he) further off in the square. Into out, six
// numbers: for the floor and then the top, m further than the straight way, and the share of the straight sound's
// pressure that comes by it. Without a top (the Earth's air) that way is shut; so is any way from or to where there is
// no air.
export function mirrors(range, hs, he, top, gives, out) {
  const r = Math.max(1, num(range)), a = Math.max(0, num(hs)), b = Math.max(0, num(he));
  const floor = Math.sqrt(r * r + 4 * a * b);
  out[0] = floor - r;
  out[1] = gives * (r / floor);
  if (top > 0 && a < top && b < top) {
    const sky = Math.sqrt(r * r + 4 * (top - a) * (top - b));
    out[2] = sky - r;
    out[3] = GIVES_BACK.sky * (r / sky);
  } else { out[2] = 0; out[3] = 0; }
  return out;
}

// How a sound falls with its distance in the open Ring, over its level at `near` m: a point's fall, 1 / d, until it has
// filled the air from the floor to the top, then a line's, 1 / sqrt(d), since what goes up comes back.
export function inBand(d, near = 1) {
  const x = Math.max(near, num(d)), turn = Math.max(near, TOP_M);
  return x <= turn ? near / x : (near / turn) * Math.sqrt(turn / x);
}

// ---- the plume on the deck -------------------------------------------------------------------------

// The drive's flow striking the plating in air: from about thirty metres of the nozzle's height it begins to tear the
// air along the deck as well as round itself, most at the touch. 0..1 by that height, m.
export function washAt(nozzleHeight) { const t = sat((30 - num(nozzleHeight)) / 26); return t * t * (3 - 2 * t); }

// ---- the breeze ------------------------------------------------------------------------------------

// What air moves over the floor, m/s, at t s and arc m round it: BREEZE on the mean, coming and going in slow puffs that run
// along the band (three waves of unlike lengths, chosen). For what the leaves do when no other part of the page says.
export const BREEZE = 1.1;
export function breezeAt(t, arc) {
  const x = num(t), s = num(arc);
  return BREEZE * Math.max(0.12, 1 + 0.42 * Math.sin(0.27 * x - s / 160) + 0.3 * Math.sin(0.113 * x - s / 430 + 1.7) + 0.24 * Math.sin(0.71 * x - s / 57 + 0.6));
}

// ---- the wheel's own clock ---------------------------------------------------------------------------

// The Ring turns in 142 s, and in that time the Sun goes round the sky of anyone standing in it. The bells tell that
// time: one stands at each spoke's foot, and each is struck once a turn, as the Sun stands over the middle of its own piece of the
// floor. So they are struck one after another round the wheel, a sixth of a turn apart, 23.6 s, and what is heard from
// any one place is the nearest at its time, then the next, fainter and later, going away round the band: the wheel
// heard turning. Each has its own note (BELLS), the six of them a scale of five and its octave, with no semitone in it, so that any
// two sound well together.
export const BELLS = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2].map((ratio, k) => ({ spoke: k, hz: 196 * ratio }));   // the lowest a G (chosen)
// The spoke, as a real number 0 to 6, whose foot the Sun stands over now: over the floor at angle a the Sun is highest
// where it is opposite, seen up past the hub. sun: toward it, site axes; s: the core's readouts.
export function sunSpoke(s) {
  const ax = s.ringAxE, ay = s.ringAxN, az = s.ringAxU, fx = s.ringRefE, fy = s.ringRefN, fz = s.ringRefU;
  const tx = fy * az - fz * ay, ty = fz * ax - fx * az, tz = fx * ay - fy * ax;
  const a = Math.atan2(-(s.sunE * fx + s.sunN * fy + s.sunU * fz), -(s.sunE * tx + s.sunN * ty + s.sunU * tz));   // the floor's outward way there is away from the Sun
  return (((a / (2 * Math.PI)) * RING.spokes) % RING.spokes + RING.spokes) % RING.spokes;
}
// The bells struck between two moments: the spokes the Sun has come over from `was` to `now` (sunSpoke's), into out (an
// array), at most one unless the clock ran fast: then none, for that time was not lived through.
export function bellsStruck(was, now, out) {
  out.length = 0;
  if (!Number.isFinite(was) || !Number.isFinite(now)) return out;
  let d = now - was;
  if (d > RING.spokes / 2) d -= RING.spokes;
  if (d < -RING.spokes / 2) d += RING.spokes;
  if (Math.abs(d) > 0.2 || d === 0) return out;   // 5 s of the wheel's turning in one frame
  const lo = Math.min(was, was + d), hi = Math.max(was, was + d);
  for (let k = Math.ceil(lo); k <= hi; k++) if (k > lo || d < 0) out.push(((k % RING.spokes) + RING.spokes) % RING.spokes);
  return out;
}
// How far round the floor from arc a to arc b, the short way, m: spinward positive.
export function arcTo(a, b) {
  const round = 2 * Math.PI * RING.floor, d = (((b - a) % round) + round) % round;
  return d > round / 2 ? d - round : d;
}
export const BELL_C = -150;   // m along the axis: across the plaza from the lift, which comes down at +48
export const bellArc = (k) => (k * 2 * Math.PI * RING.floor) / RING.spokes;
