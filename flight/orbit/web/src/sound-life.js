// sound-life.js — what lives and moves on the open Ring's land, by ear. The trams, the launches, the sheep and the flocks are the
// drawing's own (ring-moves.js): where one is seen, there it is heard. The birds that sing are too small to be drawn: one here and
// there among trees, always the same one in the same tree with the same song. Everything comes from the flight's clock and a
// place's own number, and nothing from chance, so that a walk walked again is met by the same birds. Pure: no browser, no audio,
// nothing kept but the caller's. MIT.
//
// The Ring turns in 142 seconds, and in that time the Sun goes once round the sky of whoever stands in it. So there is a dawn
// every two minutes and twenty-two seconds, and the birds sing it up; and a night, a minute and eleven seconds long, of crickets.

import { RING } from './core.js';
import { DECK_S0, DECK_S1, TRAM_C, wrapS } from './ring-land.js';
import { TRAM_MS, boats, flocks, sheep, trams } from './ring-moves.js';
import { C_OPEN, arcTo, inBand } from './sound-ring.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const TAU = 2 * Math.PI;

// A place's own numbers: for the integers a, b and a use k, evenly between 0 and 1, the same every time.
export function own(a, b, k) {
  let h = (Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul((k | 0) + 11, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h = Math.imul(h ^ (h >>> 16), 1597334677);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

// Where the Sun stands for someone at arc on the floor: sun, the spoke it is over (sound-ring.js, sunSpoke). Height: the sine of its
// height, 1 overhead, 0 at the rim's edge, under 0 beneath the floor; and rising: 1 while it climbs. The Ring carries a place spinward, so the Sun comes from
// ahead of the spin and goes behind.
export function sunAt(sun, arc, out) {
  const a = arcTo((sun * TAU * RING.floor) / RING.spokes, arc) / RING.floor;   // rad, how far spinward of the place under the Sun
  out.height = Math.cos(a);
  out.rising = a < 0 ? 1 : 0;
  return out;
}
// How many of the birds sing, 0..1: nearly all at dawn, half through the day, next to none at night. And how much the crickets do.
export function singing(height, rising) { return height < -0.12 ? 0.03 : rising && height < 0.6 ? 0.95 : 0.5; }
export function chirring(height) { return clamp((-0.05 - height) / 0.3, 0, 1); }

// ---- who is about ------------------------------------------------------------------------------------

const TREE_M = 23, SONG_M = 95;                                        // m: one place for a bird in each square this wide; and how far one is listened for
const PERCHES = { wood: 0.55, orchard: 0.45, garden: 0.4, park: 0.4, terrace: 0.2, heath: 0.1, town: 0.08 };   // how often there is one there
const GRASSY = new Set(['meadow', 'field', 'heath', 'park', 'garden', 'orchard', 'wood', 'terrace']);   // where a cricket lives
const FLOCK_M = 420, FOLD_M = 170;                                       // m: how far a flock is listened for, and a sheep
export const TRAM_NEAR = 7, LAUNCH_NEAR = 5, CALL_NEAR = 7;              // m: how near each is at its loudest

// The Ring's own life: the launches and the sheep of the drawing (ring-life.js's Life: making them again is a tenth of a second's
// work), or, without one, made here.
export function ringLife(drawn = null) {
  if (!drawn) return { boats: boats(), sheep: sheep(), flocks: flocks() };
  return { boats: drawn.boats, sheep: drawn.sheep.map(({ p }) => [wrapS(Math.atan2(p[0], p[2]) * RING.floor), p[1]]), flocks: drawn.flocks || flocks() };
}
export function newLife() { return { tram: 0, tramPan: 0, tramRate: 1, launch: 0, launchPan: 0, crickets: 0, calls: [] }; }

// What is heard of it between the moments t0 and t1 (s of the flight's clock) by an ear at (s, c), h over the floor, whose right hand points along
// `right` = [spinward, +c]. life: ringLife's; kindAt(s, c): the land's; sky: sunAt's, for the ear's own place. Into out: the nearest tram and the
// nearest launch, how near (0..1, by the band's own law), from which side (-1..1) and, for the tram, how much higher it sounds for coming (its Doppler);
// how much the crickets chirr; and the calls that begin between t0 and t1: [{ what: 'song', 'flock' or 'sheep', own (0..1, whose), d: m, pan, at: 0..1 of the way from t0 to t1 }].
export function lifeHeard(life, t0, t1, s, c, h, right, kindAt, sky, out) {
  const up2 = Math.max(0, h - 1.7) ** 2, far = (ds, dc) => Math.sqrt(ds * ds + dc * dc + up2), side = (ds, dc, d) => clamp((ds * right[0] + dc * right[1]) / Math.max(d, 2), -1, 1);
  out.calls.length = 0;

  let near = Infinity;
  out.tram = 0; out.tramPan = 0; out.tramRate = 1;
  for (const [m, wall, way] of trams(t1)) {
    if (m > DECK_S0 - 8 && m < DECK_S1 + 8) continue;                    // under the deck
    const ds = arcTo(s, m), dc = wall * TRAM_C - c, d = far(ds, dc);
    if (d >= near || d > 2500) continue;
    near = d;
    out.tram = inBand(d, TRAM_NEAR);
    out.tramPan = 0.85 * side(ds, dc, d);
    out.tramRate = 1 / (1 + (way * TRAM_MS * (ds / Math.max(d, 1))) / C_OPEN);   // going away from the ear when ds and way agree
  }
  near = Infinity;
  out.launch = 0; out.launchPan = 0;
  for (const b of life.boats) {
    const [bs, bc] = b.at(t1), ds = arcTo(s, bs), dc = bc - c;
    if (Math.abs(ds) > 600) continue;
    const d = far(ds, dc);
    if (d < near) { near = d; out.launch = inBand(d, LAUNCH_NEAR); out.launchPan = 0.85 * side(ds, dc, d); }
  }

  // a call is due as often as whose it is has it, by the flight's clock: at most one from each in a frame, none when time has jumped
  const due = (every, from) => { const k = Math.floor((t1 + from) / every); return k > Math.floor((t0 + from) / every) ? k : 0; };
  const call = (what, whose, ds, dc, d, every, from) => { const k = Math.floor((t1 + from) / every), when = k * every - from; out.calls.push({ what, own: whose, d, pan: 0.85 * side(ds, dc, d), at: clamp((when - t0) / Math.max(1e-6, t1 - t0), 0, 1) }); };
  out.crickets = sky.height < 0 && GRASSY.has(kindAt(wrapS(s), c)) ? chirring(sky.height) / (1 + up2 / 400) : 0;
  if (!(t1 > t0) || t1 - t0 > 1) return out;

  const many = singing(sky.height, sky.rising), i0 = Math.floor((s - SONG_M) / TREE_M), i1 = Math.floor((s + SONG_M) / TREE_M), j0 = Math.floor((c - SONG_M) / TREE_M), j1 = Math.floor((c + SONG_M) / TREE_M);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const every = 4 + 8 * own(i, j, 1), from = every * own(i, j, 2), k = due(every, from);
    if (!k || own(i, j, 3) > PERCHES.wood || own(i + 7919 * (k % 977), j, 4) > many) continue;
    const bs = (i + own(i, j, 5)) * TREE_M, bc = (j + own(i, j, 6)) * TREE_M, ds = bs - s, dc = bc - c, d = Math.max(4, Math.hypot(ds, dc, 6 - h));
    if (d > SONG_M || Math.abs(bc) > RING.width / 2 || own(i, j, 3) > (PERCHES[kindAt(wrapS(bs), bc)] || 0)) continue;
    call('song', own(i, j, 7), ds, dc, d, every, from);
  }
  life.flocks.forEach((f, i) => {
    if (sky.height < -0.1) return;                                         // roosting
    const every = 5 + 6 * own(i, 3, 1), from = every * own(i, 3, 2);
    if (!due(every, from)) return;
    const u = f.from + f.way * ((t1 * 8.5) / f.R - 0.25), ds = arcTo(s, f.s + f.R * Math.cos(u)), dc = f.c + 0.8 * f.R * Math.sin(u) - c, d = Math.hypot(ds, dc, f.up - h);   // as ring-life.js flies them
    if (d < FLOCK_M) call('flock', own(i, 3, 3), ds, dc, d, every, from);
  });
  life.sheep.forEach(([ps, pc], i) => {
    const every = 50 + 110 * own(i, 9, 1), from = every * own(i, 9, 2);
    if (!due(every, from)) return;
    const ds = arcTo(s, ps), dc = pc - c, d = far(ds, dc);
    if (d < FOLD_M) call('sheep', own(i, 9, 3), ds, dc, d, every, from);
  });
  return out;
}
