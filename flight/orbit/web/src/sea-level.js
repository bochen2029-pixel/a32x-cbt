// sea-level.js — the Gulf as the page reckons it, without a browser: where it is, the numbers the core gives of it (orbit_sea.h), and
// the water's height worked out from the very waves the core is solid at. The shader (sea-water.js) writes the same sums; the tests
// hold both to the core. MIT.

import { RE, add, cross, dot, scale, siteAxes, sub, unit } from './frames.js';

// orbit_sea.h's, held equal to it by a test
export const GULF = { lat: 28.79, lon: -94.53, shoreDeg: 320, shoreM: 60000, depth: 150 };
export const SEA_OUT = ['near', 'height', 'over', 'x', 'y', 'most', 'wave', 'waveEta', 'waveAway', 'waveHigh', 'wavePace', 'waveCrest', 'waveFront', 'waveBack', 'waveDraw', 'waveDrawAt', 'waveDrawLong', 'waveBreaks'];
// the great wave's, in the deep and from side to side; and its own length there, m, by the third order (sea.cpp, Run)
export const GREAT = { tall: 110, full: 4500, gone: 11000, bow: 45000, soon: 30, late: 3600 };
export const STEEPNESS = GREAT.tall / GULF.depth;
export const GREAT_LONG = GULF.depth / (Math.sqrt(0.75 * STEEPNESS) * (1 - (5 * STEEPNESS) / 8 + (71 * STEEPNESS * STEEPNESS) / 128));
export const SEA_WAVES = 14, WAVE = { east: 0, north: 1, tall: 2, turns: 3, phase: 4, fields: 5 };
// where the waves are whole and where they are gone (sea.cpp, share): m from the platform; on the way to the shore; east of it; north
export const REACH = { full: 300000, gone: 450000, shoal: 40000, shore: 59500, west: -270000, westFull: -215000, north: 75000, northFull: 40000 };

const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const way = (GULF.shoreDeg * Math.PI) / 180;
export const TO_SHORE = [Math.sin(way), Math.cos(way)];

// The Gulf's level: its axes, Earth-fixed, and a place's m east and north on it.
export const LEVEL = siteAxes(GULF.lat, GULF.lon);
export function onLevel(ecef) { const u = unit(ecef); return [RE * dot(u, LEVEL.east), RE * dot(u, LEVEL.north)]; }

/** A site-frame point, Earth-fixed from the Earth's middle; site: siteAxes of the start. */
export function ecefOf(p, site) { return add(add(scale(site.east, p[0]), scale(site.north, p[1])), scale(site.up, p[2] + RE)); }
/** An Earth-fixed direction in the site's axes. */
export function toSite(v, site) { return [dot(v, site.east), dot(v, site.north), dot(v, site.up)]; }

/** How much of the waves there is at a place on the Gulf's level, 0 to 1. */
export function shareAt(x, y) {
  const off = Math.hypot(x, y), to = x * TO_SHORE[0] + y * TO_SHORE[1], R = REACH;
  if (off >= R.gone || x <= R.west || y >= R.north || to >= R.shore) return 0;
  return (1 - smooth(R.full, R.gone, off)) * (1 - smooth(R.shoal, R.shore, to)) * smooth(R.west, R.westFull, x) * (1 - smooth(R.northFull, R.north, y));
}

// A wave stands up in the mesh where a step from corner to corner is no more of its turn than the first of these, rad, and not at all past the second.
export const CARRIED = [1.2, 2.6];

// ---- the great wave (sea.cpp, greatAt): k, the core's readouts of it ------------------------------------------------
/** A place on the Gulf's level as so many m along the way to the shore, and to the right of that way. */
export const alongShore = (x, y) => [x * TO_SHORE[0] + y * TO_SHORE[1], x * TO_SHORE[1] - y * TO_SHORE[0]];
export function profile(u) {
  const a = Math.exp(-Math.abs(u)), s = (2 * a) / (1 + a * a), s2 = s * s, t2 = 1 - s2, e = STEEPNESS;
  return s2 - 0.75 * e * s2 * t2 + e * e * (0.625 * s2 * t2 - 1.2625 * s2 * s2 * t2);
}
const across = (b) => 1 - smooth(GREAT.full, GREAT.gone, Math.abs(b));
/** How far the crest stands ahead of its middle so far to the right of it, m. */
export const crestAhead = (b) => 15 * Math.sin(b / 377) + 9 * Math.sin(b / 163 + 2) - (b * b) / (2 * GREAT.bow);
const higher = (b) => 1 + 0.045 * Math.sin(b / 510 + 1.1) + 0.03 * Math.sin(b / 211 + 4);
/** Its height at a place so far along and aside, m, and how far on it has carried the water there. */
export function greatAt(k, along, aside) {
  if (!(k && k.wave > 0) || Math.abs(aside) >= GREAT.gone) return [0, 0];
  const x = along - k.waveCrest - crestAhead(aside), u = x / (x > 0 ? k.waveFront : k.waveBack), v = (x - k.waveDrawAt) / k.waveDrawLong, much = across(aside);
  const h = (Math.abs(u) < 9 ? k.waveHigh * higher(aside) * profile(u) : 0) - (Math.abs(v) < 5 ? k.waveDraw / Math.cosh(v) ** 2 : 0);
  return [much * h, (much * k.waveHigh * GREAT_LONG * (1 - Math.tanh(Math.min(9, Math.max(-9, u))))) / GULF.depth];
}

/**
 * The water's height at a place on the Gulf's level and a time, m: waves is the core's block (oc_sea_waves_out). apart: as a mesh
 * whose corners stand so far apart draws it, m. great: the core's readouts at that time, where the great wave is let go.
 */
export function heightAt(waves, x, y, t, apart = 0, great = null) {
  const much = shareAt(x, y), [lifted, carried] = great ? greatAt(great, ...alongShore(x, y)) : [0, 0];
  if (much <= 0) return lifted;
  x -= TO_SHORE[0] * carried;
  y -= TO_SHORE[1] * carried;
  let c = 0, s = 0, ck = 0, sk = 0;
  for (let i = 0; i < waves.length; i += WAVE.fields) {
    const kx = waves[i], ky = waves[i + 1], k = Math.hypot(kx, ky), a = waves[i + 2] * (1 - smooth(CARRIED[0], CARRIED[1], k * apart)), at = kx * x + ky * y - waves[i + 3] * t + waves[i + 4], ac = a * Math.cos(at), as = a * Math.sin(at);
    c += ac; s += as; ck += k * ac; sk += k * as;
  }
  return lifted + much * (c + 0.5 * much * (c * ck - s * sk));
}

/**
 * The level's frame at the eye, for a mesh laid out round the point under it: up, and two level ways, site axes; what a step along
 * each is on the Gulf's level (the columns of a 2 by 2); the eye's own place there; and its height. cam: the eye, site frame.
 */
export function frameAt(cam, site) {
  const e = ecefOf(cam, site), up = unit(e), n = Math.sqrt(dot(e, e));
  const one = unit(sub(LEVEL.east, scale(up, dot(LEVEL.east, up)))), two = cross(up, one);
  return {
    up: toSite(up, site), one: toSite(one, site), two: toSite(two, site), high: n - RE,
    east: toSite(LEVEL.east, site), north: toSite(LEVEL.north, site), upward: toSite(LEVEL.up, site),
    turn: [dot(one, LEVEL.east), dot(one, LEVEL.north), dot(two, LEVEL.east), dot(two, LEVEL.north)],
    at: onLevel(e),
  };
}

/**
 * The fan of rings the water is drawn on (sea-water.js): its first ring and its last, m, for an eye so high; how far out ring j of `out` lies;
 * and how far apart its corners stand there, half: the fan's half width, rad.
 */
export const FANS = { low: [96, 180], medium: [192, 320], high: [256, 448], ultra: [384, 640] };   // by tier: its steps, round and out
export function fanFor(high) { const h = Math.max(1, high); return [Math.max(0.4, 0.06 * h), Math.min(60000, 1.12 * Math.sqrt(2 * RE * h) + 6000)]; }
export function ringAt(j, out, [first, last]) { return first * (last / first) ** (j / out); }
export function apartAt(r, [first, last], half, around, out) { return r * Math.max(Math.log(last / first) / out, (2 * half) / around); }

/** The waves as the shader takes them: the way each goes, how tall it is, and its phase under the eye now, worked out in doubles. */
export function phasesAt(waves, at, t, out) {
  const n = waves.length / WAVE.fields, turn = 2 * Math.PI;
  for (let i = 0; i < n; i++) {
    const w = i * WAVE.fields, p = waves[w] * at[0] + waves[w + 1] * at[1] - waves[w + 3] * t + waves[w + 4];
    out[i * 4] = waves[w]; out[i * 4 + 1] = waves[w + 1]; out[i * 4 + 2] = waves[w + 2]; out[i * 4 + 3] = p - turn * Math.floor(p / turn);
  }
  return out;
}

// The small waves, which are paint: shorter than any the core has, each some four fifths of the last's length, fanned out either side of the
// wind, all of the same steepness, as a wind's short waves are; in the core's layout. Not solid, so no mesh stands up by them.
export function ripples(n = 14, longest = 26, wind = 340, steep = 0.05, seed = 0.618034) {
  const out = new Float64Array(n * WAVE.fields);
  for (let i = 0; i < n; i++) {
    const k = (2 * Math.PI) / (longest * 0.803 ** i), fan = ((i * seed * 2.3) % 1) * 2 - 1, a = ((wind + 62 * fan * (0.55 + (0.45 * i) / n)) * Math.PI) / 180;
    out.set([k * Math.sin(a), k * Math.cos(a), steep / k, Math.sqrt(9.80665 * k), 2 * Math.PI * ((i * seed + 0.17) % 1)], i * WAVE.fields);
  }
  return out;
}

// The great wave asked for by hand: so many seconds from the platform, or taken away if it is on its way; and what is said. k: the core's
// readouts of the sea; letGo: takes those seconds, or nought, to the core, and gives back whether it took them.
export const COMING_S = 120;
export function waveAsked(k, letGo, say, hdg = null) {
  if (!(k.near > 0)) say('No sea here: START AT has the Gulf');
  else if (k.wave > 0) { letGo(0); say('The great wave is gone. The sea lies as it did'); }
  else if (letGo(COMING_S)) say(`The great wave: 111 metres of water, two minutes from the platform${hdg === null ? '' : `. It comes ${waveFrom(hdg)}`}`);
}
// Where to look for it, for a craft that goes the way hdg, degrees: it comes in from the open sea, square to the shore.
export function waveFrom(hdg) {
  const from = (Math.atan2(-TO_SHORE[0], -TO_SHORE[1]) * 180) / Math.PI, off = ((((from - hdg) % 360) + 540) % 360) - 180, a = Math.abs(off);
  return a < 25 ? 'from straight ahead' : a > 155 ? 'from behind you' : `from ${a < 65 ? 'ahead, on ' : a > 115 ? 'behind, on ' : ''}your ${off > 0 ? 'right' : 'left'}`;
}
