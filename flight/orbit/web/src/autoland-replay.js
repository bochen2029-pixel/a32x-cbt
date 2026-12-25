// autoland-replay.js — the landing seen again, without a browser: a tape of the readouts, kept from the fix until a few
// seconds after the touch and read back at any moment of it; and the film cut from it, five cameras one after another, each
// with where it stands, what it is pointed at and how fast the flight runs while it is on. The core stands still meanwhile:
// nothing here is flown twice. autoland-view.js runs it. MIT.

import { AL_PH } from './autoland-hud.js';
import { FIX_OUT, gateList, overPad, padAngle, pathHeight, ringFrame, standEye, waysAt } from './autoland-math.js';
import { RING } from './core.js';
import { add, cross, dot, length, scale, sub, unit } from './frames.js';

const R = RING.floor, D2R = Math.PI / 180;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// ---- the tape ----------------------------------------------------------------------------------------------------------
// Every readout the page has, the core's and its features' blocks', as often as frames come but no closer than EVERY_S.
export const EVERY_S = 0.06, KEEP_S = 420;
const FRAME = ['ringE', 'ringN', 'ringU', 'ringAxE', 'ringAxN', 'ringAxU', 'ringRefE', 'ringRefN', 'ringRefU'];

export class Tape {
  constructor() { this.clear(); }

  clear() { this.rows = []; this.fields = null; this.blocks = -1; }

  get from() { return this.rows.length ? this.rows[0][this.t] : 0; }
  get to() { return this.rows.length ? this.rows[this.rows.length - 1][this.t] : 0; }
  get length() { return this.to - this.from; }

  // A row of it, from the core as it is now. A flight whose clock has gone back is another flight.
  take(core) {
    if (this.blocks !== core.blocks.length) {
      this.clear();
      this.blocks = core.blocks.length;
      this.fields = [[core.s, 's'], ...core.blocks.map((b) => [core[b.key], b.key])].flatMap(([from, key]) => Object.keys(from).map((name) => ({ key, name })));
      const at = (key, name) => this.fields.findIndex((f) => f.key === key && f.name === name);
      this.t = at('s', 't');
      this.q = ['qw', 'qx', 'qy', 'qz'].map((n) => at('s', n));
      this.frame = FRAME.map((n) => at('s', n));
      this.place = ['siteE', 'siteN', 'siteU'].map((n) => at('s', n));
      this.col = Object.fromEntries([['toGo', 'autoland'], ['phase', 'autoland'], ['height', 'autoland'], ['pad', 'autoland'], ['onDeck', 'deck'], ['tdT', 'deck']].map(([n, k]) => [n, at(k, n)]));
    }
    const last = this.rows[this.rows.length - 1], t = core.s.t;
    if (last && t < last[this.t]) this.rows.length = 0;
    else if (last && t - last[this.t] < EVERY_S - 1e-6) return;
    this.rows.push(Float64Array.from(this.fields, ({ key, name }) => (key === 's' ? core.s : core[key])[name]));
    if (this.length > KEEP_S) this.rows.shift();
  }

  // The rows either side of a moment, and how far between them it is.
  find(t) {
    let lo = 0, hi = this.rows.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (this.rows[mid][this.t] <= t) lo = mid; else hi = mid; }
    const a = this.rows[lo], b = this.rows[hi], gap = b[this.t] - a[this.t];
    return { i: lo, a, b, f: gap > 0 ? clamp((t - a[this.t]) / gap, 0, 1) : 0 };
  }

  // The flight as it was at t, written over the core's readouts. What moves is read off the straight line between two rows, the
  // craft's place in the wheel's own frame, where its way is nearly one: among the stars it goes round with the floor, and rows
  // half a second apart, on a slow page or in fast time, would have it a foot off.
  // What jumps (a phase, a flag, an angle past 360, a distance that wraps round the wheel) holds until the row it changes in:
  // it is told by its step, many times those before and after it.
  put(t, core) {
    const n = this.rows.length;
    if (!n) return;
    const { i, a, b, f } = this.find(t), before = this.rows[Math.max(0, i - 1)], after = this.rows[Math.min(n - 1, i + 2)];
    this.fields.forEach(({ key, name }, k) => {
      const x = a[k], y = b[k], step = Math.abs(y - x), about = Math.abs(x - before[k]) + Math.abs(after[k] - y);
      const jumps = step > 0 && (Number.isInteger(x) && Number.isInteger(y) || (step > 0.5 && step > 8 * about));
      (key === 's' ? core.s : core[key])[name] = jumps ? (f < 1 ? x : y) : x + (y - x) * f;
    });
    // the attitude: the shorter way round, and whole
    const same = this.q.reduce((s, k) => s + a[k] * b[k], 0) < 0 ? -1 : 1, q = this.q.map((k) => a[k] + (same * b[k] - a[k]) * f), size = Math.hypot(...q) || 1;
    ['qw', 'qx', 'qy', 'qz'].forEach((name, j) => { core.s[name] = q[j] / size; });
    const wheel = (row) => ringFrame(Object.fromEntries(FRAME.map((name, j) => [name, row[this.frame[j]]]))), at = (row) => wheel(row).place(this.place.map((k) => row[k]));
    const p = at(a), to = at(b), y = unit([core.s.ringAxE, core.s.ringAxN, core.s.ringAxU]), x0 = [core.s.ringRefE, core.s.ringRefN, core.s.ringRefU], x = unit(sub(x0, scale(y, dot(x0, y))));
    Object.assign(core.s, { ringAxE: y[0], ringAxN: y[1], ringAxU: y[2], ringRefE: x[0], ringRefN: x[1], ringRefU: x[2] });
    [core.s.siteE, core.s.siteN, core.s.siteU] = ringFrame(core.s).point(p.map((v, j) => v + (to[j] - v) * f));
    core.s.t = a[this.t] + (b[this.t] - a[this.t]) * f;
  }

  // When the craft was first this near the pad on the path, m of floor; or first under this height over it. Null if never.
  when({ toGo = null, height = null }) {
    const { col, t } = this;
    for (const row of this.rows) {
      const phase = Math.round(row[col.phase]);
      if (row[col.onDeck] > 0.5) return toGo === null && height !== null ? row[t] : null;
      if (phase === AL_PH.depart || phase === AL_PH.transfer || (phase === AL_PH.capture && row[col.toGo] > FIX_OUT + 60)) continue;
      if (row[col.toGo] < -200) continue;                          // still coming round to it
      if (toGo !== null ? row[col.toGo] <= toGo : row[col.height] <= height && row[col.toGo] < 60) return row[t];
    }
    return null;
  }

  // When it touched, or null.
  get touch() { const { col } = this, last = this.rows[this.rows.length - 1]; return last && last[col.onDeck] > 0.5 && last[col.tdT] >= this.from ? last[col.tdT] : null; }
}

// ---- the cameras ----------------------------------------------------------------------------------------------------------
// Each is given the craft, { place, fwd, right, up } in the Ring's frame, and the pad, and returns { eye, target, up, fov } in
// it, as autoland-math.js's eyes are.

// The lens for the craft to fill `fills` of the picture's height across its wings, between two bounds, degrees.
const lens = (away, fills, long, wide) => clamp((2 * Math.atan((9 * fills) / Math.max(away, 1))) / D2R, long, wide);

// A camera's lens on a screen of this shape (width over height): wider up and down on a phone held upright, or a craft that
// fills a wide picture would be cut off at both ends.
export const lensOn = (fov, aspect) => Math.min(Math.max(fov, 84), (2 * Math.atan(Math.tan((fov * D2R) / 2) * Math.max(1, 1.45 / aspect) ** 0.75)) / D2R);

// Where the open Ring's bridge on the way in stands: m of floor from the pad. The pads are between two spokes, and the craft
// comes from spinward, under the next one's yoke.
export function bridgeOut(pad) {
  const step = (2 * Math.PI) / RING.spokes, a = padAngle(pad), next = Math.ceil(a / step - 1e-9) * step;
  return (next - a) * R;
}

// Under the bridge's near edge, well to one side: the craft comes in from far down the wheel, passes below and goes on to the
// pad. (From near the line over it the eye would have to spin on its heel.)
export const BRIDGE = { under: 3, side: 95, edge: 4, fills: 11, long: 42, wide: 64, over: 0.24 };
export function bridgeEye(craft, pad) {
  const eye = overPad(pad, bridgeOut(pad) + RING.yoke.half + BRIDGE.edge, R - RING.yoke.r1 - BRIDGE.under, BRIDGE.side), up = waysAt(eye).up, way = sub(craft.place, eye), away = length(way);
  // the craft in the lower part of the picture while it is far, for the wheel to stand over it
  return { eye, target: add(craft.place, scale(up, BRIDGE.over * Math.max(0, away - 150))), up, fov: lens(away, BRIDGE.fills, BRIDGE.long, BRIDGE.wide) };
}

// Riding on the craft, off the left wing's tip, behind and a little above: the wing, the nose, and the gates coming.
export const WING = { aft: 17, out: 13.5, up: 4.6, ahead: 70, fov: 60 };
export function wingEye(craft) {
  const at = (f, r, u) => add(craft.place, add(add(scale(craft.fwd, f), scale(craft.right, r)), scale(craft.up, u)));
  return { eye: at(-WING.aft, -WING.out, WING.up), target: at(WING.ahead, 6, -7), up: craft.up, fov: WING.fov };
}

// Past a gate, a wing's length to the side of the way through it: the gate and the craft coming are in one picture, and when it
// is nearly at the gate the eye stays where it looks, so that the craft comes through and is gone by.
export const GATE_EYE = { near: 1000, past: 38, side: 15.5, down: 3.5, stop: 75, fills: 6, long: 38, wide: 58, gate: 0.42 };
const gateS = gateList().filter((g) => g.kind === 'gate').reduce((a, g) => (Math.abs(g.s - GATE_EYE.near) < Math.abs(a - GATE_EYE.near) ? g.s : a), 1e9);
export function gateEye(craft, pad) {
  const s = gateS - GATE_EYE.past, eye = overPad(pad, s, pathHeight(s) - GATE_EYE.down, GATE_EYE.side), v = waysAt(eye);
  const before = Math.max(GATE_EYE.stop, dot(sub(craft.place, eye), v.spin)), stopped = overPad(pad, s + before, pathHeight(s + before));
  const to = sub(before > GATE_EYE.stop ? craft.place : stopped, eye), gate = sub(overPad(pad, gateS, pathHeight(gateS)), eye);
  const way = add(scale(unit(to), 1 - GATE_EYE.gate), scale(unit(gate), GATE_EYE.gate));   // between the two
  return { eye, target: add(eye, scale(way, 100)), up: v.up, fov: lens(length(to), GATE_EYE.fills, GATE_EYE.long, GATE_EYE.wide) };
}

// Low on the deck, before the nose and to one side, for the last of it.
export const TOUCH_EYE = { before: 27, side: 19, up: 1.25, fov: 46 };
export function touchEye(craft, pad) {
  const eye = overPad(pad, -TOUCH_EYE.before, TOUCH_EYE.up, TOUCH_EYE.side), up = waysAt(eye).up;
  return { eye, target: add(craft.place, scale(waysAt(craft.place).up, -0.6)), up, fov: TOUCH_EYE.fov };
}

// ---- the film ----------------------------------------------------------------------------------------------------------------
// Where each camera is on, by the way left to the pad, m, and how fast the flight runs in it. The last runs slower than it was
// flown: a touch at a quarter of a metre a second is over before it is seen.
export const AFTER_S = 3.5;           // s of the flight kept after the touch, and shown
const LEAST_S = 3;                    // s: a shot shorter than this is left out, and its neighbour runs on
// calm: for whoever has asked for less motion, the two that stand still on the deck.
export function cutFilm(tape, { calm = false } = {}) {
  const touch = tape.touch;
  if (touch === null) return null;
  const pad = Math.round(tape.rows[tape.rows.length - 1][tape.col.pad]), bridge = bridgeOut(pad), low = tape.when({ height: 9 }) ?? touch - 5;
  const marks = [
    { name: 'FROM THE BRIDGE', eye: bridgeEye, rate: 1.25, until: tape.when({ toGo: bridge - 330 }) },
    { name: 'FROM THE WING', eye: wingEye, rate: 1, until: tape.when({ toGo: 1420 }) },
    { name: 'AT A GATE', eye: gateEye, rate: 1, until: tape.when({ toGo: gateS - GATE_EYE.past - 12 }) },
    { name: 'FROM THE PAD', eye: (craft, p) => standEye({ place: craft.place, pad: p }), rate: 2.5, until: low },
    { name: 'THE TOUCH', eye: touchEye, rate: 0.6, until: Math.min(tape.to, touch + AFTER_S) },
  ];
  const shots = [], begin = Math.max(tape.from, tape.when({ toGo: FIX_OUT + 40 }) ?? tape.from);
  let at = begin;
  for (const m of calm ? marks.slice(-2) : marks) {
    if (m.until === null || m.until - at < LEAST_S) continue;     // not in this flight: taken up nearer than that
    shots.push({ name: m.name, eye: m.eye, rate: m.rate, from: at, to: m.until });
    at = m.until;
  }
  if (!shots.length) return null;
  shots[shots.length - 1].to = Math.min(tape.to, touch + AFTER_S);
  let clock = 0;
  for (const s of shots) { s.at = clock; clock += (s.to - s.from) / s.rate; }
  return { pad, shots, length: clock };
}

// The film at `clock` seconds of the watcher's time: the shot, and the moment of the flight in it. Null once it is over.
export function filmAt(film, clock) {
  const i = film.shots.findIndex((s) => clock < s.at + (s.to - s.from) / s.rate);
  if (i < 0) return null;
  const s = film.shots[i];
  return { i, shot: s, t: s.from + Math.max(0, clock - s.at) * s.rate };
}

// The craft in the Ring's frame, as the cameras want it: F is ringFrame's, P its place and axes its body's in the site's.
export function craftIn(F, P, axes) {
  const fwd = F.toRing(axes.fwd), right = F.toRing(axes.right);
  return { place: F.place(P), fwd, right, up: cross(right, fwd) };
}

// Where a point is in a pose's picture, W by H: pixels, or null behind it. For the tests, which hold the craft in the picture.
export function inPicture({ eye, target, up, fov }, p, W, H) {
  const f = unit(sub(target, eye)), right = unit(cross(f, up)), top = cross(right, f), d = sub(p, eye), z = dot(d, f), k = H / 2 / Math.tan((fov * D2R) / 2);
  return z <= 0 ? null : [W / 2 + (dot(d, right) / z) * k, H / 2 - (dot(d, top) / z) * k];
}
