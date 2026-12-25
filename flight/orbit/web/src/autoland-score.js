// autoland-score.js — what the autoland's instrument reads and where it stands on the screen, and how well an approach was
// flown, without a browser. autoland-panel.js draws them. MIT.

import { AL_PH, AUTOLAND, DOT, WHEELS_M, fmtTime, phaseOf, phaseWords, wheelsUp } from './autoland-hud.js';
import { DECIDE_OUT, FIX_OUT, gateList, leftToGo } from './autoland-math.js';
import { DECK, DECK_V, padName } from './deck-hud.js';
import { fixed, fmtDistance } from './hud.js';
import { AIR_TOP_M } from './ring-air.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), round = Math.round;

// ---- the instrument's readings -----------------------------------------------------------------------------------
export const SPEED_FULL = 90;    // m/s: the speed's bar, end to end
export function readings(s, al, ra) {
  const phase = phaseOf(s, al), onPath = phase === AL_PH.final || phase === AL_PH.convert, slow = al.speed - al.speedRef;
  const up = wheelsUp(al), over = up - AIR_TOP_M, sigma = ra ? ra.sigma : 0;
  const left = s.prop - al.propNeed, coming = phase === AL_PH.depart || phase === AL_PH.capture;
  return {
    phase, ...phaseWords(phase, padName(round(al.pad))),
    toGo: phase === AL_PH.landed ? '' : phase === AL_PH.hover || phase === AL_PH.descend ? `${up.toFixed(1)} m up`
      : phase === AL_PH.depart ? '' : fmtDistance(coming ? leftToGo(al.toGo) : Math.abs(al.toGo)),
    left: phase === AL_PH.depart ? 1e9 : coming ? leftToGo(al.toGo) : Math.max(0, al.toGo),   // m of floor, for the wheel's picture
    time: al.time > 0 ? fmtTime(al.time) : '',
    // the gate as it is seen from behind the craft: to the right and up, in dots; the craft's right wing is toward -axis
    // on the way in there is no path to be on yet: what is felt instead
    meets: !(coming && (Math.abs(al.gs) > 3 * DOT.gs || Math.abs(al.loc) > 3 * DOT.loc)), felt: s.g < 0.02 ? 'weightless' : `pushed at ${s.g.toFixed(2)} g`,
    gate: { x: al.loc / DOT.loc, y: -al.gs / DOT.gs, ok: Math.abs(al.loc) <= DOT.loc && Math.abs(al.gs) <= DOT.gs },
    off: offText(al),
    speed: { value: al.speed, text: fixed(al.speed, 1), share: clamp(al.speed / SPEED_FULL, 0, 1), ref: onPath ? clamp(al.speedRef / SPEED_FULL, 0, 1) : null, ok: !onPath || Math.abs(slow) <= 5 },
    sink: al.sink, height: up,
    // from the hold off the glide path's fix it is reckoned (orbit_autoland.h); a hover begun over the deck has only what is felt
    pull: ((v) => ({ value: v, share: clamp(v, 0, 1) }))(al.pull > 0 || phase < AL_PH.hover ? al.pull : s.g),
    // the air: how much of the floor's there is here, and its pressure; until there is any, how far below it begins
    air: { sigma, text: sigma > 0 && sigma < 0.0995 ? (sigma * 100).toFixed(1) : (sigma * 100).toFixed(0), under: sigma > 0 ? `${(ra.pressure / 1000).toFixed(ra.pressure < 9950 ? 1 : 0)} kPa` : over < 0.5 ? 'at the wheels' : over < 2000 ? `begins ${over.toFixed(0)} m below` : 'far below' },
    // the propellant: what the way in has used, and what there will be in the tank once down, which is to be enough to leave on
    prop: { used: al.propUsed, need: al.propNeed, left, ok: left > AUTOLAND.reserve },
  };
}

// Where the craft is from the path, in words: a tenth of a metre while it is near, what is within half a metre left out.
export function offText(al) {
  const m = (v) => Math.abs(v).toFixed(Math.abs(v) < 9.95 ? 1 : 0);
  const off = [Math.abs(al.gs) < 0.5 ? '' : `${m(al.gs)} m ${al.gs > 0 ? 'high' : 'low'}`, Math.abs(al.loc) < 0.5 ? '' : `${m(al.loc)} m ${al.loc > 0 ? 'left' : 'right'}`].filter(Boolean);
  return off.length ? off.join('  ') : 'on the path';
}
// And for a person flying it, which way to go to be on it: they read "7 m right" as an order.
export function goText(al) {
  const m = (v) => Math.abs(v).toFixed(Math.abs(v) < 9.95 ? 1 : 0);
  const go = [Math.abs(al.gs) < 0.5 ? '' : `${al.gs > 0 ? '↓' : '↑'} ${m(al.gs)} m`, Math.abs(al.loc) < 0.5 ? '' : `${al.loc > 0 ? '→' : '←'} ${m(al.loc)} m`].filter(Boolean);
  return go.length ? go.join('   ') : 'on the path';
}

// How far through its present phase the approach is, 0 to 1, for the row of phases.
export function through(phase, al) {
  switch (phase) {
    case AL_PH.capture: return clamp(1 - Math.max(0, al.height - AUTOLAND.fix) / 4400, 0, 1);
    case AL_PH.final: return clamp((FIX_OUT - al.toGo) / (FIX_OUT - DECIDE_OUT), 0, 1);
    case AL_PH.convert: return clamp(1 - al.toGo / DECIDE_OUT, 0, 1);
    case AL_PH.hover: return 0.5;
    case AL_PH.descend: return clamp(1 - wheelsUp(al) / (DECK.hover - WHEELS_M), 0, 1);
    default: return 1;
  }
}

// ---- where it stands -----------------------------------------------------------------------------------------------
// At the foot of a desktop's screen, in its middle or as near it as the readouts and the buttons leave; on a phone held up,
// over the stick and the throttle; on its side, at the left under the status line. free is what is left for the view: the eye
// is aimed so that the craft and the pad are in the middle of that, and the panel is never in it. W, H: the window; top: the
// status line's foot; low: the top of what stands at the foot of the screen (a phone's stick, a desktop's nothing); left,
// right: what the page's other parts leave at its sides; told: the foot of the tour's words over the view, where there are any.
export const SIZE = { most: 660, least: 500, h: 168, tall: 164 };
export function placePanel(W, H, { top = 60, low = H - 12, under = low, left = 0, right = W, told = 0, touch = false } = {}) {
  const seen = Math.max(top, told);
  if (touch && W > H) {   // under: the foot of what is free beside it, which on a phone on its side is lower than the stick's top
    const w = Math.min(336, W * 0.45), x = 12, y = top + 2, h = clamp(low - y - 6, 112, 136);
    return { kind: 'side', x, y, w, h, free: { x: x + w + 8, y: seen, w: Math.max(80, right - x - w - 16), h: Math.max(40, under - seen) } };
  }
  if (touch || W < 620) {
    const w = Math.min(W - 24, 460), h = SIZE.tall, x = (W - w) / 2, y = Math.max(top + 8, low - h - 8);
    return { kind: 'tall', x, y, w, h, free: { x: 0, y: seen, w: W, h: Math.max(40, y - seen) } };
  }
  const from = Math.max(12, left + 14), to = Math.min(W - 12, right - 14), room = Math.max(330, to - from), wide = room >= SIZE.least;
  const w = Math.min(SIZE.most, room), h = wide ? SIZE.h : SIZE.tall, x = clamp((W - w) / 2, from, Math.max(from, to - w)), y = low - h;
  return { kind: wide ? 'wide' : 'tall', x, y, w, h, free: { x: 0, y: seen, w: W, h: Math.max(40, y - seen) } };
}

// The lens for what is free: the page's own, or wider where that is too low to hold the craft and the pad, 14 degrees either
// side of its middle at the fix, and room about them. Degrees, up the picture's whole height.
export const LENS = { own: 60, most: 84, half: 17 };
export function lensFor(H, free) {
  const need = (Math.tan((LENS.half * Math.PI) / 180) * H) / (0.88 * free.h);
  return clamp((Math.atan(need) * 360) / Math.PI, LENS.own, LENS.most);
}

// The angles, right and up, from the middle of the screen to the middle of what is free of it, for a camera of this field, and
// half its height as one (room).
export function offCentre(W, H, free, fovDeg) {
  const t = Math.tan((fovDeg * Math.PI) / 360), cx = free.x + free.w / 2 - W / 2, cy = H / 2 - (free.y + free.h / 2);
  return { right: Math.atan((cx / (H / 2)) * t), up: Math.atan((cy / (H / 2)) * t), room: Math.atan((free.h / H) * t) };
}

// ---- how it was flown --------------------------------------------------------------------------------------------------
// The approach judged by place, not by time: how far off the path, the pad's line and the schedule the craft was at every
// ten metres of the way, each read off the straight line between the two frames either side, so that it comes to the same
// however fast the frames come. The part a person flew is judged alone, where there is one.
export const EVERY_M = 10, LAST_M = 40, FAST_DOT = 5;   // m, m, m/s: a dot of speed
export const PARTS = { path: 60, sink: 14, drift: 8, off: 12, tilt: 6 };

export class Flown {
  constructor() { this.gates = gateList(); this.fresh(); }

  fresh() {
    this.at = [];              // { s, gs, loc, fast, hand }
    this.through = this.gates.map(() => 0);   // 1 through, 2 outside
    this.last = null;
    this.next = null;          // the next place to judge, m to go
  }

  // A frame's place on the path. Returns the gates flown since the last: [{ i, ok }]. Going round again starts afresh.
  see(al, hand = false) {
    const now = { s: al.toGo, gs: al.gs, loc: al.loc, fast: al.speed - al.speedRef, hand }, was = this.last, out = [];
    if (!was || now.s > was.s + 400) {   // the first look, or back up the path: an approach begins here
      this.fresh();
      this.last = now;
      this.next = Math.floor(Math.min(now.s, FIX_OUT) / EVERY_M) * EVERY_M;
      return out;
    }
    if (was.s <= now.s) return out;      // drifting back: judged once
    const between = (s) => { const f = (was.s - s) / (was.s - now.s); return { s, gs: was.gs + f * (now.gs - was.gs), loc: was.loc + f * (now.loc - was.loc), fast: was.fast + f * (now.fast - was.fast), hand }; };
    for (; this.next >= Math.max(now.s, LAST_M); this.next -= EVERY_M) if (this.next <= was.s) this.at.push(between(this.next));
    this.gates.forEach((g, i) => {
      if (this.through[i] || !(was.s > g.s && now.s <= g.s)) return;
      const p = between(g.s), ok = Math.abs(p.gs) <= DOT.gs && Math.abs(p.loc) <= DOT.loc;
      this.through[i] = ok ? 1 : 2;
      out.push({ i, ok });
    });
    this.last = now;
    return out;
  }

  // The score, once down: d is the deck's readouts, whose touchdown it is. Null with too little of the path flown to say.
  result(d) {
    const own = this.at.some((p) => p.hand), at = own ? this.at.filter((p) => p.hand) : this.at;
    if (at.length < 20) return null;
    const dots = (p) => Math.max(Math.abs(p.gs) / DOT.gs, Math.abs(p.loc) / DOT.loc, Math.abs(p.fast) / FAST_DOT);
    const path = at.reduce((a, p) => a + clamp(1 - (dots(p) / 2) ** 2, 0, 1), 0) / at.length;
    const most = (f) => at.reduce((a, p) => (Math.abs(f(p)) > Math.abs(a.v) ? { v: f(p), s: p.s } : a), { v: 0, s: at[0].s });
    // a touch: nearly all of it inside what the deck calls good, then down to nothing at what the gear takes
    const touch = (x, good, none) => (x <= good ? 1 - (0.12 * x) / good : 0.88 * clamp(1 - (x - good) / (none - good), 0, 1));
    const crashed = round(d.tdVerdict) === DECK_V.crashed;
    const got = {
      path: path * PARTS.path,
      sink: PARTS.sink * touch(d.tdSink, DECK.tolSink, DECK.crashSink), drift: PARTS.drift * touch(d.tdDrift, DECK.tolDrift, DECK.crashDrift),
      off: PARTS.off * touch(d.tdOff, DECK.tolOff, 25), tilt: PARTS.tilt * touch(d.tdTilt, DECK.tolTilt, DECK.crashTilt),
    };
    const flown = this.through.filter((g) => g > 0).length, clean = this.through.filter((g) => g === 1).length;
    const r = {
      own, from: at[0].s, at, gates: { flown, clean, each: [...this.through] }, got, crashed,
      worst: { gs: most((p) => p.gs), loc: most((p) => p.loc), fast: most((p) => p.fast), dots: Math.max(...at.map(dots)) },
      score: crashed ? 0 : round(Object.values(got).reduce((a, b) => a + b, 0)),
      touch: { sink: d.tdSink, drift: d.tdDrift, off: d.tdOff, tilt: d.tdTilt },
    };
    return { ...r, say: verdict(r) };
  }
}

// What cost the most, in words, with what to do about it; or, where nothing cost much, that.
export function verdict(r) {
  const lost = { path: PARTS.path - r.got.path, sink: PARTS.sink - r.got.sink, drift: PARTS.drift - r.got.drift, off: PARTS.off - r.got.off, tilt: PARTS.tilt - r.got.tilt };
  const worst = Object.entries(lost).sort((a, b) => b[1] - a[1])[0], w = r.worst, at = (x) => fmtDistance(x.s);
  if (r.crashed) return 'Down past what the gear takes';
  const far = Math.max(Math.abs(w.gs.v), Math.abs(w.loc.v));
  if (worst[1] < 3) return far < 1 ? 'On the path all the way, and down softly' : `Never more than ${Math.ceil(far)} m from the path, and down softly`;
  switch (worst[0]) {
    case 'sink': return `Down at ${r.touch.sink.toFixed(1)} m/s where ${DECK.tolSink} is soft: less sink over the last few metres`;
    case 'drift': return `Drifting ${r.touch.drift.toFixed(1)} m/s at the touch: let the stick go, and let it settle, before the last metres`;
    case 'off': return `${r.touch.off.toFixed(0)} m from the pad's centre: bring it over the middle in the hover, then down`;
    case 'tilt': return `${r.touch.tilt.toFixed(0)}° off level at the touch: let it settle before the last metres`;
    default: {
      const up = Math.abs(w.gs.v) / DOT.gs, side = Math.abs(w.loc.v) / DOT.loc, fast = Math.abs(w.fast.v) / FAST_DOT;
      if (up >= side && up >= fast) return w.gs.v > 0 ? `${w.gs.v.toFixed(0)} m high at ${at(w.gs)}: a little more sink, sooner` : `${-w.gs.v.toFixed(0)} m low at ${at(w.gs)}: a little less sink, sooner`;
      if (side >= fast) return `${Math.abs(w.loc.v).toFixed(0)} m to the ${w.loc.v > 0 ? 'left' : 'right'} at ${at(w.loc)}: a touch across, and wait for it`;
      return w.fast.v > 0 ? `${w.fast.v.toFixed(0)} m/s fast at ${at(w.fast)}: let it slow sooner` : `${-w.fast.v.toFixed(0)} m/s slow at ${at(w.fast)}: hold the speed longer`;
    }
  }
}
