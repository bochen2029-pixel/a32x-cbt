// replay.js — the last landing kept and shown again, without a browser: a tape of everything the core reads out, thirty
// times a second over the last while; what is cut from it round a touchdown; and the shots, each a camera a person might
// have stood behind: on the grass by the runway, riding by the wheels, on the deck, at the hub's face. A replay is only
// looked at: it reads the tape, and the flight waits as it was. replay-view.js plays it. MIT.

import { HUB_PORT_M, OUT, RING } from './core.js';
import { RE, add, bodyAxes, cross, dot, length, scale, sub, unit } from './frames.js';

// ---- the tape ------------------------------------------------------------------------------------------------------

export const EVERY = 1 / 30;        // s of flight between two marks, at the most often
const MARKS = 1500;                 // kept: 50 s at one to one, more with time run faster
const ROUND = new Set(['hdg', 'roll', 'pitch', 'heading', 'yaw', 'angle']);   // degrees that go round

// The names of a core's readouts in the order they are kept: its own, then each block's (Core.addBlock).
const layout = (core) => [{ key: null, names: OUT }, ...core.blocks.map((b) => ({ key: b.key, names: b.names }))];

export class Tape {
  constructor(core) {
    this.parts = layout(core);
    this.size = this.parts.reduce((n, p) => n + p.names.length, 0);
    this.marks = [];          // oldest first: { t, v: every value }
    this.spare = [];
  }

  // Once a frame, as the flight stands: kept if it is time. A clock gone back is a new flight, and an empty tape.
  keep(core) {
    const t = core.s.t, last = this.marks[this.marks.length - 1];
    if (last && t < last.t) { this.spare.push(...this.marks.splice(0)); this.spare.length = Math.min(this.spare.length, MARKS); }
    else if (last && t - last.t < EVERY - 1e-6) return;
    const m = this.marks.length >= MARKS ? this.marks.shift() : this.spare.pop() || { t: 0, v: new Float64Array(this.size) };
    m.t = t;
    let i = 0;
    for (const p of this.parts) { const from = p.key ? core[p.key] : core.s; for (const n of p.names) m.v[i++] = from[n]; }
    this.marks.push(m);
  }

  // Whether it was running as something happened: marks a second and less before t, and right after. Skipped ahead, or at a
  // hundredfold, there is nothing to see of it.
  saw(t) {
    let i = this.marks.length - 1;
    while (i >= 0 && this.marks[i].t > t) i--;
    return i >= 0 && t - this.marks[i].t < 1 && i + 1 < this.marks.length && this.marks[i + 1].t - t < 1 && this.marks[0].t < t - 3;
  }

  // The marks between two times, copied, so that what is kept meanwhile does not wear them away: a clip.
  cut(from, to) {
    const marks = this.marks.filter((m) => m.t >= from && m.t <= to).map((m) => ({ t: m.t, v: m.v.slice() }));
    return marks.length > 1 ? new Clip(this.parts, marks) : null;
  }
}

export class Clip {
  constructor(parts, marks) { Object.assign(this, { parts, marks, from: marks[0].t, to: marks[marks.length - 1].t }); }

  // Everything as it was at t, into into (a core): between two marks what moves is between them, and what is counted (a phase,
  // a mode, yes or no: whole numbers both) stays as it was until it changed.
  at(t, into) {
    const M = this.marks;
    let lo = 0, hi = M.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (M[mid].t <= t) lo = mid; else hi = mid; }
    const a = M[lo], b = M[hi], f = Math.min(1, Math.max(0, (t - a.t) / Math.max(1e-9, b.t - a.t)));
    let i = 0;
    for (const p of this.parts) {
      const to = p.key ? into[p.key] : into.s;
      for (const n of p.names) {
        const x = a.v[i], y = b.v[i++];
        to[n] = x === y || f === 0 ? x : (Number.isInteger(x) && Number.isInteger(y)) || (ROUND.has(n) && Math.abs(y - x) > 180) ? (f < 1 ? x : y) : x + (y - x) * f;
      }
    }
    // the attitude: the same turn may be kept with either sign, and halfway between two is not quite one long
    const s = into.s, q = this.index('qw'), A = a.v.slice(q, q + 4), B = b.v.slice(q, q + 4), way = A.reduce((n, v, k) => n + v * B[k], 0) < 0 ? -1 : 1;
    const m = A.map((v, k) => v + (way * B[k] - v) * f), one = Math.hypot(...m) || 1;
    [s.qw, s.qx, s.qy, s.qz] = Array.from(m, (v) => v / one);
    s.t = a.t + (b.t - a.t) * f;
    return into;
  }

  index(name) { return this.parts[0].names.indexOf(name); }
}

// ---- what is worth showing again ------------------------------------------------------------------------------------

// The last touch the readouts know of: { kind, t }: 'runway', 'deck' or 'port'; or null. Those that ended the flight are not
// landings.
export function lastTouch({ s, ret, deck, dock }) {
  if (s.crashed > 0) return null;
  const all = [];
  if (ret && ret.touched > 0.5 && ret.tdT > 0) all.push({ kind: 'runway', t: ret.tdT });
  if (deck && deck.tdT > 0 && Math.round(deck.tdVerdict) !== 2) all.push({ kind: 'deck', t: deck.tdT });   // DECK_V.crashed
  if (dock && dock.cT > 0 && Math.round(dock.verdict) === 1) all.push({ kind: 'port', t: dock.cT });       // VERDICT.captured
  return all.reduce((best, x) => (!best || x.t > best.t ? x : best), null);
}

// The shots of each kind, round the touch at nought: a camera, from when to when (s), and how fast it is shown.
const SHOTS = {
  runway: [['verge', -6.5, 1.6, 1], ['wheels', -1.3, 1.3, 0.28], ['behind', -0.4, 7, 1]],
  deck: [['beside', -8, 1, 1], ['legs', -1.6, 1, 0.3], ['crane', -5, 4.5, 1]],
  port: [['port', -11, 1.5, 1.6], ['probe', -2.2, 1.2, 0.5], ['along', -6, 5, 1.6]],
};
export const BEFORE = 11, AFTER = 7;   // s of flight a clip wants on either side of the touch
export function shotsOf(kind, touch, clip) {
  return SHOTS[kind].map(([cam, from, to, speed]) => ({ cam, from: Math.max(clip.from, touch + from), to: Math.min(clip.to, touch + to), speed })).filter((x) => x.to - x.from > 0.4);
}

// ---- the cameras ----------------------------------------------------------------------------------------------------

const D = Math.PI / 180;
export const placeOf = (s) => [s.siteE, s.siteN, s.siteU];
const axesOf = (s) => bodyAxes([s.qw, s.qx, s.qy, s.qz]);
const upAt = (p) => unit(add(p, [0, 0, RE]));
// a long lens on what is far and a wide one on what is near: the craft (22 m long) filling a good part of the frame
const lens = (eye, at, wide = 26) => Math.min(62, Math.max(7, (2 * Math.atan(wide / Math.max(6, length(sub(at, eye))))) / D * 0.86));

// The Ring's turning axes: x its reference, y along the axis, z their cross; and a place in them, as metres round the floor
// from an angle, along the axis, and up from the floor.
export function ringOf(s) {
  const x = [s.ringRefE, s.ringRefN, s.ringRefU], y = [s.ringAxE, s.ringAxN, s.ringAxU], z = cross(x, y), R = [s.ringE, s.ringN, s.ringU];
  const out = (th) => add(scale(x, Math.sin(th)), scale(z, Math.cos(th))), spin = (th) => sub(scale(x, Math.cos(th)), scale(z, Math.sin(th)));
  return {
    x, y, z, R, out, spin,
    put: (th, c, h) => add(R, add(scale(out(th), RING.floor - h), scale(y, c))),
    of: (p) => { const d = sub(p, R), a = dot(d, x), b = dot(d, z); return { th: Math.atan2(a, b), c: dot(d, y), h: RING.floor - Math.hypot(a, b) }; },
  };
}

// What stands still for a clip: where the touch was, which way the craft went, and which side the Sun is on. s: the readouts at
// the touch.
export function markOf(kind, s, before) {
  const P = placeOf(s), sun = [s.sunE, s.sunN, s.sunU];
  if (kind === 'runway') {
    const up = upAt(P), gone = sub(P, placeOf(before)), way = unit(sub(gone, scale(up, dot(gone, up)))), side = cross(way, up);
    return { P, up, way, side: scale(side, dot(sun, side) >= 0 ? 1 : -1) };
  }
  const r = ringOf(s);
  if (kind === 'deck') { const at = r.of(P); return { at, side: dot(sun, r.y) >= 0 ? 1 : -1 }; }
  return { side: dot(sun, r.z) >= 0 ? 1 : -1 };   // docked, the craft's roof is to the Ring's reference (dock.cpp): seen from over a wing
}

// Where a camera is and what it looks at, the craft as it is now: { eye, target, up, fov }, in the site's frame. t: s from
// the touch.
export function camera(cam, s, mark, t) {
  const P = placeOf(s), a = axesOf(s), up = scale(a.down, -1);
  switch (cam) {
    case 'verge': {     // a person on the grass, past where it touches, turning to follow it
      const eye = add(add(mark.P, scale(mark.way, 118)), add(scale(mark.side, 46), scale(mark.up, -0.9))), at = add(P, scale(up, 0.6));
      return { eye, target: at, up: mark.up, fov: lens(eye, at) };
    }
    case 'wheels': {    // riding alongside, low, by the main wheels
      const eye = add(P, add(add(scale(a.fwd, -8.5), scale(mark.side, 13.5)), scale(mark.up, -0.4)));
      return { eye, target: add(P, add(scale(a.fwd, -1.5), scale(up, -1.4))), up: mark.up, fov: 44 };
    }
    case 'behind': {    // following it down the runway
      const eye = add(P, add(scale(mark.way, -46), scale(mark.up, 8)));
      return { eye, target: add(P, scale(mark.way, 26)), up: mark.up, fov: 48 };
    }
    case 'beside': {    // on the deck beside the pad, looking up at it coming down
      const r = ringOf(s), th = mark.at.th + 41 / RING.floor, eye = r.put(th, mark.at.c + 33 * mark.side, 2.3), at = add(P, scale(up, -0.4));
      return { eye, target: at, up: scale(r.out(th), -1), fov: Math.max(24, lens(eye, at, 21)) };
    }
    case 'legs': {      // under the wing, where the legs take it
      const r = ringOf(s), th = r.of(P).th;
      return { eye: add(P, add(add(scale(a.fwd, -10), scale(r.y, 12 * mark.side)), scale(up, -1.1))), target: add(P, scale(up, -1.5)), up: scale(r.out(th), -1), fov: 42 };
    }
    case 'crane': {     // from over it, going round
      const r = ringOf(s), now = r.of(P), k = (0.9 + 0.11 * t) * mark.side;
      const eye = add(P, add(add(scale(r.spin(now.th), 37 * Math.cos(k)), scale(r.y, 37 * Math.sin(k))), scale(r.out(now.th), -15)));
      return { eye, target: add(P, scale(up, -0.5)), up: scale(r.out(now.th), -1), fov: 46 };
    }
    case 'port': {      // from the hub's face, beside the port, the nose coming at it
      const r = ringOf(s), face = add(r.R, scale(r.y, -HUB_PORT_M)), eye = add(face, add(add(scale(r.x, 9), scale(r.z, 13 * mark.side)), scale(r.y, 1.5))), at = add(P, scale(a.fwd, 7));
      return { eye, target: at, up: r.x, fov: Math.max(30, lens(eye, at, 22)) };
    }
    case 'probe': {     // over the pilot's shoulder, on the probe
      const r = ringOf(s);
      return { eye: add(P, add(add(scale(a.fwd, 7), scale(up, 5)), scale(r.z, 6.5 * mark.side))), target: add(P, scale(a.fwd, 21)), up: r.x, fov: 46 };
    }
    default: {          // 'along': the whole craft from the side, against the Earth or the stars
      const r = ringOf(s), out = unit(add(scale(r.x, 0.5), scale(r.z, mark.side)));
      return { eye: add(P, add(scale(out, 48), scale(r.y, -16))), target: add(P, scale(a.fwd, 6)), up: r.x, fov: 40 };
    }
  }
}

// What the caption says of the touch, from the readouts at its end.
export function told(kind, { ret, deck, dock }) {
  const on = kind === 'runway' && ret.tdAlong >= 0 && ret.tdAlong <= 4085 && Math.abs(ret.tdOff) <= 23;   // 13,400 by 150 ft
  if (kind === 'runway' && !on) return `Down on the grass at ${ret.tdSink.toFixed(1)} m/s, not on 17C`;
  if (kind === 'runway') return `Down on 17C at ${ret.tdSink.toFixed(1)} m/s, ${ret.tdAlong.toFixed(0)} m past the threshold, ${Math.abs(ret.tdOff).toFixed(1)} m off the line`;
  if (kind === 'deck') return `Down on pad ${Math.round(deck.tdPad) + 1} at ${deck.tdSink.toFixed(2)} m/s, ${deck.tdOff.toFixed(1)} m from its middle`;
  return `Docked at ${dock.cSpeed.toFixed(2)} m/s, ${(dock.cOffset * 100).toFixed(0)} cm off the middle`;
}
