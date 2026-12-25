// autoland-math.js — the autoland's geometry, without a browser: the glide path over the wheel's floor, the gates along
// it, where the eye stands to watch the approach, and the wheel seen from its side for the instrument. All of it in the
// Ring's own turning frame, where the path stands still: x its ref, y its axis, z = x cross y, a point at angle a and r
// from the axis at (r sin a, y, r cos a), a growing the way the Ring turns (orbit_core.h). MIT.
//
// Over the pad: s, metres of the floor's arc to the pad's centre, + spinward, the side the craft comes from; h, metres
// over the floor; c, metres along the axis. The path is a straight line in s and h, so in the wheel it is a spiral.

import { AUTOLAND } from './autoland-hud.js';
import { RING } from './core.js';
import { DECK } from './deck-hud.js';
import { add, cross, dot, length, scale, sub, unit } from './frames.js';

const D2R = Math.PI / 180;
const R = RING.floor, D = RING.deck;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// ---- the path ---------------------------------------------------------------------------------------------

export const SLOPE = Math.tan(AUTOLAND.glide * D2R);
export const FIX_OUT = (AUTOLAND.fix - DECK.hover) / SLOPE;          // m of floor from the pad to under the fix
export const DECIDE_OUT = (AUTOLAND.decide - DECK.hover) / SLOPE;    // and to under the decision point
export const pathHeight = (s) => DECK.hover + Math.max(0, s) * SLOPE;

export const padAngle = (k) => D.angle * D2R + ((k - (D.pads - 1) / 2) * D.padSpacing) / R;

// A point over the pad, in the Ring's frame.
export function overPad(pad, s, h, c = 0) {
  const a = padAngle(pad) + s / R, r = R - h;
  return [Math.sin(a) * r, c, Math.cos(a) * r];
}

// The ways at a point of the Ring's frame: up (to the axis), spinward (the way the floor moves) and along the axis.
export function waysAt(p) {
  const rho = Math.hypot(p[0], p[2]) || 1, sa = p[0] / rho, ca = p[2] / rho;
  return { up: [-sa, 0, -ca], spin: [ca, 0, -sa], axis: [0, 1, 0] };
}

// A gate is one dot of deviation each way (autoland-hud.js, DOT): while the craft's middle goes through them it is
// within a dot of the path. One every 200 m of the path, the fix's and the decision point's in place of any that would
// stand close to them. The last is short of the hover point, where the pad's own marks take over.
export const GATE = { every: 200, w: 20, h: 10, clear: 80 };
export function gateList() {
  const own = [{ s: FIX_OUT, kind: 'fix' }, { s: DECIDE_OUT, kind: 'decide' }], step = GATE.every * Math.cos(AUTOLAND.glide * D2R);
  const list = [...own];
  for (let s = step; s < FIX_OUT; s += step) if (own.every((o) => Math.abs(o.s - s) > GATE.clear)) list.push({ s, kind: 'gate' });
  return list.sort((a, b) => b.s - a.s).map((g) => ({ ...g, h: pathHeight(g.s) }));   // in the order they are flown
}

// A gate's corners in the Ring's frame, square to the path: left and right along the axis, its top toward the axis.
export function gateCorners(pad, g, w = GATE.w, h = GATE.h) {
  const mid = overPad(pad, g.s, g.h), v = waysAt(mid), t = AUTOLAND.glide * D2R;
  const top = add(scale(v.up, Math.cos(t)), scale(v.spin, -Math.sin(t)));   // square to the way down the path
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => add(add(mid, scale(v.axis, (i * w) / 2)), scale(top, (j * h) / 2)));
}

// The craft in the Ring's frame, from the readouts: its place and its velocity there, and the site's axes to it and back.
// s: the core's readouts (site frame); d: the deck's (its velocity against the floor).
export function ringFrame(s) {
  const y = [s.ringAxE, s.ringAxN, s.ringAxU], x = [s.ringRefE, s.ringRefN, s.ringRefU], z = cross(x, y), o = [s.ringE, s.ringN, s.ringU];
  return {
    toRing: (v) => [dot(v, x), dot(v, y), dot(v, z)],
    fromRing: (v) => add(add(scale(x, v[0]), scale(y, v[1])), scale(z, v[2])),
    place: (p) => { const q = sub(p, o); return [dot(q, x), dot(q, y), dot(q, z)]; },
    point: (p) => add(o, add(add(scale(x, p[0]), scale(y, p[1])), scale(z, p[2]))),
  };
}
// Seconds until the Sun next stands highest over the deck: the Ring's turn has it over the floor's horizon for 71 s of 142, and over
// the wall and on the deck for some 52 of them on the sketch's date (none in the Earth's shadow). s: the core's readouts.
export function deckNoon(s) {
  const q = ringFrame(s).toRing([s.sunE, s.sunN, s.sunU]), turn = Math.atan2(-q[0], -q[2]) - D.angle * D2R, whole = 2 * Math.PI;
  return (((turn % whole) + whole) % whole) / RING.spin;   // in the Ring's frame the Sun goes round against the spin
}
export function velocityOver(p, d) {
  const v = waysAt(p);
  return add(add(scale(v.spin, d.along), scale(v.axis, d.across)), scale(v.up, d.vertical));
}

// ---- the eye ------------------------------------------------------------------------------------------------
// Behind the craft on its way over the wheel and above it, its up the wheel's: the floor lies level under the view and
// rises ahead, over the pad and on round. The view is aimed between the craft and the pad, so that both are in it: far
// out the pad stands above the craft, up the curve of the floor, and it comes down to meet it. As the craft slows to its
// hover the pad would go behind it: the eye swings out to one side, so that the craft stands right of the pad and clear of
// the page's readouts, and over the pad sinks to a few metres over the deck, to watch the legs meet it. Worked out from where
// the craft is and nothing else, so that it is the same at any frame rate; look (the drag and the wheel, input.js) turns it
// round the craft.
export const EYE = { back: 78, rise: 15, near: 66, high: 13, low: 5, swing: 38 * D2R, share: 0.42, most: 16 * D2R, coming: 5 * D2R, craft: 7.5 * D2R };

// place, velocity: the craft's, in the Ring's frame; pad: the pad's number; toGo: m of floor to it; aspect: the picture's, a
// narrow one swinging less. off: { right, up }, the angles from the picture's middle to the middle of what is free of panels,
// where the craft and the pad are to be, room: half the height of what is free, as an angle: where it is too low for both, the
// craft is the one kept in it, whole. Returns the eye, a point to look at and the up, all in the Ring's frame.
export function approachEye({ place, velocity, pad, toGo, aspect = 1.6, off = { right: 0, up: 0 }, room = 1 }, look = { az: 0, el: 0.2, dist: 70 }) {
  const v = waysAt(place), height = R - Math.hypot(place[0], place[2]);
  // the way it is going, over the wheel; near a hover, the way it came: against the spin
  const going = add(velocity, scale(v.spin, -25)), level = sub(going, scale(v.up, dot(going, v.up)));
  const ahead = unit(length(level) > 1 ? level : scale(v.spin, -1)), wide = cross(ahead, v.up);
  const near = 1 - smooth(160, 720, Math.abs(toGo)), down = near * (1 - smooth(DECK.gate - 2, DECK.hover + 4, height));   // 0 on the path, 1 by the pad; and down on it
  const az = look.az - EYE.swing * near * clamp(aspect / 1.3, 0.55, 1), zoom = clamp(look.dist / 70, 0.36, 12);
  const dist = mix(Math.hypot(EYE.back, EYE.rise), EYE.near, near) * zoom;
  // over the craft by an angle: the path's, a little more as it swings out; and low over the deck at the end
  const over = Math.atan2(EYE.rise, EYE.back) + 0.05 * near, low = Math.asin(clamp((EYE.low - height) / dist, -0.9, 0.9));
  const el = clamp(mix(over, low, down) + (look.el - 0.2), -1.3, 1.45);
  const back = sub(scale(wide, Math.sin(az)), scale(ahead, Math.cos(az)));
  let eye = add(place, add(scale(back, dist * Math.cos(el)), scale(v.up, dist * Math.sin(el))));
  const floor = R - Math.hypot(eye[0], eye[2]);
  if (height < 1000 && floor < 1.6) eye = add(eye, scale(waysAt(eye).up, 1.6 - floor));   // never under the floor
  const toCraft = unit(sub(add(place, scale(v.up, 1.5)), eye)), toPad = unit(sub(overPad(pad < 0 ? 1 : pad, 0, 2), eye));
  const apart = Math.acos(clamp(dot(toCraft, toPad), -1, 1));
  // looked at from the front or the side the pad has no place in the view: the craft alone
  // on the way in from the hub the craft is on its tail or its side, and long in the view: it is kept nearer the middle
  const coming = smooth(3800, 6500, leftToGo(toGo)) * (1 - near);   // by the pad, a hair past its middle is not a whole turn to go
  const most = Math.max(0, Math.min(mix(EYE.most, EYE.coming, coming), room - EYE.craft));
  const share = Math.min(EYE.share, most / Math.max(apart, 1e-6)) * smooth(0.2, 0.9, Math.cos(look.az)) * (1 - smooth(1.4, 2.2, apart));
  const way = aside(unit(add(scale(toCraft, 1 - share), scale(toPad, share))), v.up, off);
  return { eye, target: add(eye, scale(way, 100)), up: v.up, ahead, near, down };
}

// The way the picture's middle is to look, for mid to lie in the middle of what is free of panels: off's angles from it.
export function aside(mid, up, off) {
  const right = unit(cross(mid, up)), top = cross(right, mid);
  return unit(sub(sub(mid, scale(right, Math.tan(off.right))), scale(top, Math.tan(off.up))));
}

// From the deck, beside the way in and past the pad: a person's height up, watching the craft come down the wheel toward them
// through its gates, near by the lens while it is far, and then over the pad, which comes into the picture before it. look.az
// walks the eye round the pad.
export const STAND = { across: 28, past: 66, up: 2.4, fills: 5.5, wide: 58, long: 5, pad: 39, both: 0.52 };
export function standEye({ place, pad, side = -1, off = { right: 0, up: 0 } }, look = { az: 0, el: 0.2, dist: 70 }) {
  const p = pad < 0 ? 1 : pad, a = Math.atan2(STAND.across * side, -STAND.past) + look.az, far = Math.hypot(STAND.across, STAND.past) * clamp(look.dist / 70, 0.7, 6);
  const eye = overPad(p, far * Math.cos(a), STAND.up + Math.max(0, look.el - 0.2) * far, far * Math.sin(a)), up = waysAt(overPad(p, 0, 0)).up;
  const v = waysAt(place), craft = sub(add(place, scale(v.up, 1)), eye), away = length(craft), middle = sub(overPad(p, 0, 1), eye);
  // the lens for the craft alone, and as it comes near, one that has the pad's middle in the picture too, looked at between them
  const pull = smooth(720, 330, away), alone = (2 * Math.atan((9 * STAND.fills) / away)) / D2R, fov = clamp(Math.max(alone, mix(alone, STAND.pad, pull)), STAND.long, STAND.wide);
  const to = add(scale(unit(craft), 1 - pull * (1 - STAND.both)), scale(unit(middle), pull * (1 - STAND.both)));
  // off: as tangents of the picture's own height, since the lens changes; the craft is in the middle of what is free by any
  const half = Math.tan((fov * D2R) / 2);
  return { eye, target: add(eye, scale(aside(unit(to), up, { right: Math.atan(off.right * half), up: Math.atan(off.up * half) }), 100)), up, fov };
}

// The cockpit's eye follows the pad down as it sinks under the nose, by up to `most`: what a pilot does with their neck.
// fwd, up: the craft's own, in any one frame, and toPad the way to the pad there. Returns the way to look.
export const NECK = { most: 24 * D2R, rest: 0.12 };
export function cockpitLook(fwd, up, toPad, toGo) {
  const rest = Math.atan(NECK.rest);                                                        // main.js's own look, a little under the nose
  const under = Math.atan2(-dot(toPad, up), dot(toPad, fwd));                               // the pad, under the nose
  const want = clamp(under - 6 * D2R, rest, NECK.most), a = mix(rest, want, 1 - smooth(150, 900, Math.abs(toGo)));
  return add(scale(fwd, Math.cos(a)), scale(up, -Math.sin(a)));
}

// Whether one of the open Ring's yokes, the bridges across the band at its spokes' ends, stands between two points of the
// Ring's frame: each a beam from wall to wall, as thick as it is deep, cut here by the plane square to the axis.
export function behindYoke(from, to) {
  for (let j = 0; j < RING.spokes; j++) {
    const a = (j / RING.spokes) * 2 * Math.PI, across = (p) => p[0] * Math.cos(a) - p[2] * Math.sin(a), out = (p) => p[0] * Math.sin(a) + p[2] * Math.cos(a);
    let t0 = 0, t1 = 1;
    for (const [p, q, lo, hi] of [[across(from), across(to), -RING.yoke.half, RING.yoke.half], [out(from), out(to), RING.yoke.r0, RING.yoke.r1]]) {
      if (Math.abs(q - p) < 1e-9) { if (p < lo || p > hi) t1 = -1; continue; }
      const u = (lo - p) / (q - p), v = (hi - p) / (q - p);
      t0 = Math.max(t0, Math.min(u, v));
      t1 = Math.min(t1, Math.max(u, v));
    }
    if (t0 < t1) return true;
  }
  return false;
}

// ---- the wheel from its side ------------------------------------------------------------------------------------
// How much of the wheel is left to go round before the pad, m of floor: on the way in from the hub the craft passes the pad,
// or not, and the wheel brings it round again; the core's toGo is the nearer way.
export const ROUND = 2 * Math.PI * R;
export const leftToGo = (toGo) => ((toGo % ROUND) + ROUND) % ROUND;

// The instrument's picture: the Ring from its side, to scale, the pad at the lower right and the way in from the upper left,
// in a box w by h pixels. It holds the arc of the floor there is still to go and the craft over it, and no more: the whole
// wheel while the craft comes out from the hub, forty degrees of it at the fix, and at the end the pad, the air over it and
// the craft coming down. The same scale both ways, always. s: m of floor left to go (leftToGo, on the way in); height: the
// craft's over it.
export function wheelView(s, height, w, h, { air = 74, edge = 5 } = {}) {
  const arc = clamp(s, 0, ROUND), past = mix(34, 0.10 * Math.min(arc, FIX_OUT), smooth(300, 1500, arc)), more = mix(40, 0.07 * arc, smooth(100, 900, arc));
  // the box about the arc from a little past the pad to a little behind the craft, x to the left of the pad and y over it, m
  const to = Math.min(arc + more, ROUND - past) / R;
  let x1 = 0, y1 = 0;
  const x0 = R * Math.sin(Math.min(past / R, Math.PI / 2)), take = (a, up) => { x1 = Math.max(x1, (R - up) * Math.sin(a)); y1 = Math.max(y1, R - (R - up) * Math.cos(a)); };
  for (let i = 0; i <= 48; i++) take((to * i) / 48, 0);
  if (to > Math.PI / 2) take(Math.PI / 2, 0);
  if (to > Math.PI) take(Math.PI, 0);
  take(arc / R, height);
  take(0, air);
  const right = Math.max(x0, to > Math.PI ? -R * Math.sin(Math.min(to, 1.5 * Math.PI)) : 0);   // round past the far side, its other half
  const k = Math.min((w - 2 * edge) / (x1 + right), (h - 2 * edge) / y1);                       // px a metre
  const ox = w - edge - right * k - Math.max(0, (w - 2 * edge - (x1 + right) * k) / 2), oy = h - edge;
  const at = (q, up) => { const a = q / R, r = R - up; return [ox - r * Math.sin(a) * k, oy - (R - r * Math.cos(a)) * k]; };
  // the ends of what is to be drawn of the floor: past the box's edges, or the whole of it
  const full = to > 0.5 * Math.PI, reach = Math.min(R * 1.4, (w / k) * 1.05);
  return { k, at, from: full ? -ROUND / 2 : -reach, to: full ? ROUND / 2 : reach, whole: full };
}

// Points along the wheel at one height over its floor (or the path's own, for h null), for a polyline of the picture.
export function arcOf(view, from, to, h, n = 56) {
  return Array.from({ length: n + 1 }, (_, i) => { const s = from + ((to - from) * i) / n; return view.at(s, h === null ? pathHeight(s) : h); });
}
