// crew-shots.js — where the chase camera stands while a crew flies and nobody has touched the view. For a pilot it is behind
// the craft, square on, because that is what one flies by; for somebody watching that is the dullest place there is. So it
// goes with the flight: low by the wing on the runway, toward the Sun; round behind as the craft turns east into the light;
// then ever further off its shoulder as the horizon falls away and bends; and in orbit nearly behind again, but so far to one
// side that the Ring, dead ahead, stands beside the craft and not behind it. A function of the readouts and nothing else, so that the same moment has the same picture and
// nothing jumps when time runs fast. Plain numbers; opening-view.js places the eye by them. MIT.

import { AUTO, PH } from './core.js';
import { smooth } from './opening.js';

// By height, m: how far round the craft, radians (over nought looks to its right), how far over it, how far off, m.
const UP = [
  [0, -0.56, 0.075, 50], [120, -0.50, 0.060, 52], [1100, 0.10, 0.105, 58], [5000, 0.34, 0.135, 62], [16000, 0.46, 0.120, 64],
  [45000, 0.58, 0.115, 68], [110000, 0.74, 0.135, 74], [300000, 0.95, 0.175, 82],
];
// The way home, by the height again: the fire of it from off the shoulder, the runway past the wing's tip.
const DOWN = [[0, -0.62, 0.070, 48], [60, -0.52, 0.080, 52], [900, -0.36, 0.110, 60], [9000, 0.30, 0.160, 68], [40000, 0.52, 0.175, 76], [90000, 0.60, 0.180, 80], [400000, 0.60, 0.150, 78]];

function byHeight(keys, alt) {
  const h = Math.log(Math.max(0, alt) + 60);   // evenly by the height's logarithm: the ground goes by fast, space slowly
  let i = 0;
  while (i < keys.length - 2 && h > Math.log(keys[i + 1][0] + 60)) i++;
  const a = keys[i], b = keys[i + 1], t = smooth(Math.log(a[0] + 60), Math.log(b[0] + 60), h);
  return { az: a[1] + (b[1] - a[1]) * t, el: a[2] + (b[2] - a[2]) * t, dist: a[3] + (b[3] - a[3]) * t };
}
const toward = (a, b, k) => ({ az: a.az + (b.az - a.az) * k, el: a.el + (b.el - a.el) * k, dist: a.dist + (b.dist - a.dist) * k });
export const AHEAD = { az: -0.2, el: 0.1, dist: 64 };   // in orbit, with the Ring ahead, 22 degrees across from 25 km: the craft at its left, the morning's Sun over its right

/** The look round the craft while a crew flies, or null where the page's own does: s the flight's readouts. */
export function crewLook(s) {
  const auto = Math.round(s.auto);
  if (auto === AUTO.crew && Math.round(s.phase) !== PH.hold) return toward(byHeight(UP, s.alt), AHEAD, smooth(6900, 7560, s.vorb));
  if (auto === AUTO.return && !(s.ringRange < 60000)) return byHeight(DOWN, s.alt);
  return null;
}
/** So much of it, from the page's own: k from 0 to 1. */
export const lookBetween = (own, crew, k) => (crew && k > 0 ? { ...own, ...toward({ az: own.az, el: own.el, dist: own.dist }, crew, k) } : own);

/**
 * Down on a pad, the eye that watched the legs meet it from across the plating comes in to the craft and lower, over ten seconds, and out
 * toward its flank; and then goes slowly back round behind it, half a degree a second for forty seconds. The deck's trucks come in from the
 * other side (ring-deck-crew.js) and leave that way open to the craft all the while: much further round to its nose, and one of them stands
 * before it from the eighth second on (autoland.test.mjs). own: the look round it; since: s of flight since the touch; wide: the
 * width that is free of the page's panels, over the picture's height: a narrow one would lose the craft's ends from nearer by, and there it only
 * goes round.
 */
export const LANDED = { out: 0.33, lower: 0.012, nearer: 0.36, round: 0.5 * (Math.PI / 180), from: 9, roundFor: 40 };
export function landedLook(own, since, wide = 1.6) {
  const k = smooth(1.2, 11, since), x = Math.min(LANDED.roundFor, Math.max(0, since - LANDED.from)), round = LANDED.round * (x - 3 * (1 - Math.exp(-x / 3)));   // begun gently
  return k > 0 ? { ...own, az: own.az - LANDED.out * k + round, el: own.el - LANDED.lower * k, dist: own.dist * (1 - LANDED.nearer * k * smooth(0.9, 1.5, wide)) } : own;
}
