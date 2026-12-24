// The heads-up readouts: what the core says, in a pilot's units, and two markers on the view — where
// the craft is going and where the Ring is. Text only, drawn by the page; no instruments. MIT.

import { AUTO, PHASES, PH, STANDOFF_M } from './core.js';

export function fmtDistance(m) {
  const a = Math.abs(m);
  if (a >= 1e6) return `${(m / 1000).toFixed(0)} km`;
  if (a >= 1e4) return `${(m / 1000).toFixed(1)} km`;
  if (a >= 1000) return `${(m / 1000).toFixed(2)} km`;
  return `${m.toFixed(0)} m`;
}

export function fmtClock(t) {
  const s = Math.max(0, Math.floor(t)), m = Math.floor(s / 60), h = Math.floor(m / 60);
  if (h > 0) return `${h}:${String(m % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;   // a day's wait for a pass
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

// The mission's clock: from the crew's letting the brakes go, 20 s after the start (orbit_core.cpp, T_GO), and to it before.
export const mission = (t) => (t < 20 ? `T−${fmtClock(Math.ceil(20 - t))}` : `T+${fmtClock(t - 20)}`);

// A number to so many places, never "-0": a readout that rounds to nought reads as nought.
export function fixed(v, digits = 0) {
  const r = Number(v.toFixed(digits));
  return (r === 0 ? 0 : r).toFixed(digits);
}

// orbit_dock.h's OC_DOCK_ENGAGE_M and OC_DOCK_ENGAGE_SPEED, as dock-hud.js's DOCK has them (hud.test.mjs holds
// them equal): the core starts the approach and docking only this near the Ring, passing it this slowly in the
// frame turning with its orbit (oc_auto, dockEngage).
export const REACH = { m: 50000, speed: 50 };
// What stands at the Ring's mark: its name, for low over a town a bare 2,528 km said nothing; and by the hub no number, which would be to
// the wheel's middle, beside the docking's own to the port (650 m and 282, of one thing).
export const ringMark = (s) => (s.ringRange < 3000 ? 'the Ring' : `the Ring · ${fmtDistance(s.ringRange)}`);
export const inReach = (s) => s.ringRange < REACH.m && Math.hypot(s.vrelE, s.vrelN, s.vrelU) < REACH.speed;

// What a pilot on the runway or near it does next, one thing at a time, so that whoever takes the controls for the first time
// is flying by doing what the line says (front.test.mjs flies it so): the brakes, the power, the nose up at the speed the crew
// lifts it at (orbit_core.cpp, OC_PH_ROLL), the gear; and on the way in the gear and the brakes. Empty where nothing is due.
export const LIFT_MS = 95, ROLL_POWER = 0.6;
const DIRECTED = 14, FLARE_M = 22;   // orbit_fd.h's OC_FD_PH_APPROACH: the director's marks are the path's; and how high the nose comes up
// Whether it climbs away, and the wheels are to come up: on its power, or well up and on no way down to the runway. A float in the
// flare is none, nor a foot too high on the path: the line said G there, five metres over the runway, and whoever obeyed it would
// have landed on the craft's belly.
export const climbsAway = (s, hands) => s.vs > 1 && ((hands ? hands.throttle : 1) >= 0.4 || (s.alt > 60 && ![DIRECTED, DIRECTED + 1].includes(Math.round(s.fdPhase))));
export function coach(s, hands, touch = false) {
  if (!hands || s.tas === undefined) return '';
  const power = hands.throttle;
  if (s.onGround > 0.5) {
    // held, the throttle alone does not move the craft: say how to let them go
    if (hands.brake > 0 && (s.tas < 5 || power > 0.1)) return touch ? 'BRAKES: let them go' : 'B: let the brakes go';
    if (power <= 0.1 && s.tas >= 5) return hands.brake > 0 ? '' : touch ? 'BRAKES: slow down' : 'B: brakes, to slow down';
    if (power < ROLL_POWER) return touch ? 'slide THR up for power' : 'hold the = key for power';
    if (s.tas >= LIFT_MS) return touch ? 'pull the stick back: lift the nose' : 'hold S: lift the nose';
    return touch ? `at ${LIFT_MS} m/s, pull the stick back` : `Q E: keep to the centre line · at ${LIFT_MS} m/s, S lifts the nose`;
  }
  if (!(s.alt < 3000)) return '';
  const away = climbsAway(s, hands);
  if (s.gear > 0.5 && away) return touch ? 'GEAR: gear up' : 'G: gear up';
  if (s.gear < 0.5 && s.vs < -1 && s.alt < 700 && s.tas < 160) return touch ? 'GEAR: gear down' : 'G: gear down';
  // on the way down to 17C by hand: who does only this lands (found by flying it so, keys alone)
  if (s.gear > 0.5 && s.tas < 160) {
    if (s.alt < FLARE_M && power < 0.4 && s.tas > 40) return touch ? 'the stick back, a little: let it settle' : 'S, a little: the nose up, and let it settle';
    if (Math.round(s.fdPhase) === DIRECTED) return touch ? 'the stick: keep the white mark on the pink one · THR: the power' : 'W S A D: keep the white mark on the pink one · = −: the power';
  }
  if (s.gear < 0.5 && s.vs > 1) return touch ? 'fly it, or CREW: the crew goes on from here' : 'fly it, or Space: the crew goes on from here';
  return '';
}

// What the craft does by itself when the stick is let go out of the air, by the hold (core.js, SAS), in a person's words.
const LETS_GO = ['it holds still', 'it points the way it goes', 'it points back the way it came', 'it points at the Ring', 'it stays on the port', 'it hovers'];

// What the craft is doing, in a line, and what the pilot can do next: by key, or on a touch screen by
// the button's name. hands: the pilot's (input.js), for what they do next near the ground.
export function status(s, warp, touch = false, hands = null) {
  const auto = Math.round(s.auto), phase = Math.round(s.phase);
  const k = touch
    ? {
      take: 'CREW: take the controls', skip: 'TO ORBIT: skip ahead', approach: 'APPROACH: the crew flies it', faster: 'TIME +: faster', reset: 'RESTART',
      dock: 'DOCK: the crew docks', home: 'RETURN: the crew flies home', help: '',   // HELP is a button there
    }
    : {
      take: 'Space: take the controls', skip: 'O: skip ahead to orbit', approach: 'T: the crew flies the approach', faster: '.: faster', reset: 'Backspace',
      dock: 'P: the crew docks', home: 'R: the crew flies home', help: 'H: the keys',
    };
  if (s.crashed > 0) return { line: 'CRASHED', hint: `${k.reset} to start again` };
  if (auto === AUTO.crew) {
    if (phase === PH.hold) return { line: `CREW · HOLD · brakes off in ${Math.max(0, s.window).toFixed(0)} s`, hint: [k.take, k.skip, k.help].filter(Boolean).join(' · ') };
    if (phase === PH.orbit) {
      // the approach starts only near the Ring, passing it slowly: from an orbit flown up by hand it may be out of reach
      if (inReach(s)) return { line: `CREW · IN ORBIT · the Ring ${fmtDistance(s.ringRange)} ahead`, hint: `${k.take} · ${k.approach}` };
      const passing = Math.hypot(s.vrelE, s.vrelN, s.vrelU);
      return {
        line: `CREW · IN ORBIT · the Ring ${fmtDistance(s.ringRange)} away, passing at ${passing.toFixed(0)} m/s`,
        hint: `out of the approach's reach (${REACH.m / 1000} km, ${REACH.speed} m/s) · ${k.home}`,
      };
    }
    return { line: `CREW · ${PHASES[phase]}`, hint: warp > 1 ? '' : `${k.take} · ${k.faster}` };
  }
  if (auto === AUTO.approach) {
    const held = s.portRange < 5;
    return { line: held ? `APPROACH · HOLDING ${STANDOFF_M} m OFF THE HUB PORT` : `APPROACH · ${fmtDistance(s.portRange)} to the hold point`, hint: held ? `${k.dock} · ${k.take}` : k.take };
  }
  // by the core's own law (OC_AIR_LAW); shorter on a phone, whose line would go into two over the numbers
  const law = s.airLaw > 0.5 ? (touch ? 'it holds' : 'it holds the pitch and bank you leave') : LETS_GO[Math.round(s.sas)];
  return { line: `HAND · let go, and ${law}`, hint: auto === AUTO.off ? coach(s, hands, touch) : '' };
}

// A window with less than this, CSS px, has the craft's place under the whole list of numbers: a laptop's browser on a 768 or 864
// px screen leaves the page 640 to 730 (measured at the ten start points: the list hid the craft at four of them).
export const ROOM = { w: 1500, h: 820 };
const NUMBERS = 'runway-to-ring.numbers';
function remembered() { try { return { all: true, few: false }[window.localStorage.getItem(NUMBERS)] ?? null; } catch { return null; } }

export class Hud {
  constructor(root) {
    this.root = root;
    this.lines = root.querySelector('#readouts');
    this.top = root.querySelector('#statusline');
    this.hint = root.querySelector('#hint');
    this.fpm = root.querySelector('#fpm');
    this.tgt = root.querySelector('#target');
    this.tgtLabel = root.querySelector('#target-label');
    this.next = 0;
    this.all = remembered();   // every number, or the few; null: by the window (ROOM)
    this.touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    // on a touch screen the buttons used most sit under the thumbs; MORE opens the rest, and any of
    // them, pressed, closes it again
    const buttons = root.querySelector('#buttons'), more = root.querySelector('#btn-more');
    if (!buttons) return;
    const open = (on) => {
      if (!more) return;
      buttons.classList.toggle('open', on);
      more.setAttribute('aria-expanded', String(on));
      more.textContent = on ? 'LESS' : 'MORE';
    };
    if (more) more.addEventListener('click', () => open(!buttons.classList.contains('open')));
    // Every button, the features' too (added after this, and stopping their clicks where they land), is seen
    // here on the way down, before its own handler: any but MORE closes MORE. Clicked by a mouse or a finger it
    // keeps no focus, or the next Enter, the walk's key, would press it again; pressed from the keyboard
    // (detail 0) it keeps it, as a keyboard's user expects.
    buttons.addEventListener('click', (e) => {
      const b = e.target && e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      if (e.detail > 0) b.blur();
      if (b !== more) open(false);
    }, true);
  }

  // s: readouts; view: { warp (a number, or 'MAX' while skipping), view, hands: the pilot's }; marks: screen
  // points (null when behind) for velocity and Ring; more: { extra: lines a feature adds, status: a feature's
  // { line, hint } in place of the flight's }
  draw(s, view, marks, now, more = {}) {
    this.place(this.fpm, marks.velocity);
    this.place(this.tgt, marks.ring);
    if (marks.ring) this.tgtLabel.textContent = ringMark(s);
    if (now < this.next) return;
    this.next = now + 100;
    const st = more.status || status(s, view.warp, this.touch, view.hands);
    const extra = more.extra || [];
    this.top.textContent = st.line;
    // TIME − at one to one stops time: nothing moves, and the hint says why and how to go on
    this.hint.textContent = view.warp === 0 ? `paused · ${this.touch ? 'TIME +' : '.'}: time runs again` : st.hint;
    const phone = window.innerWidth < 560 || (this.touch && window.innerHeight < 480);   // either way up
    this.lines.textContent = this.everything() ? readouts(s, view, phone, extra) : few(s, view, extra);
    this.mark();
  }

  // In the list's corner, what the key, or a click on it, would show.
  mark() {
    const mark = `${this.touch ? '' : '\' '}${this.everything() ? 'fewer' : 'more'}`;
    if (this.lines.dataset.more !== mark) this.lines.dataset.more = mark;
  }

  // Whether every number is listed: as the pilot last chose, or else where the window has room for them clear of the craft.
  everything() { return this.all ?? (window.innerWidth >= ROOM.w && window.innerHeight >= ROOM.h); }

  // The other list, and kept for the next visit. Returns what to say.
  numbers() {
    this.all = !this.everything();
    this.next = 0;
    try { window.localStorage.setItem(NUMBERS, this.all ? 'all' : 'few'); } catch { /* nothing to remember it in */ }
    return this.all ? 'Every number' : 'The few numbers you fly by';
  }

  place(el, p) {
    if (!p) { el.style.display = 'none'; return; }
    el.style.display = 'block';
    el.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px)`;
  }
}

// The few numbers a person flies by, in words: how fast, how high and which way, the power and what is left, and near the Ring
// how far it is. Of the features' lines only what no display on the view shows: how a landing went, and a lever that stands
// elsewhere than the throttle.
const KEPT = /^(DOWN|THR) /;
export function few(s, view, extra = []) {
  const warp = typeof view.warp !== 'number' ? view.warp : view.warp === 0 ? '0× paused' : `${view.warp}×`;
  const brakes = view.hands && view.hands.brake > 0 && s.onGround > 0.5 && Math.round(s.auto) === AUTO.off;
  const vs = Math.round(s.vs), way = vs === 0 ? 'level' : `${vs > 0 ? 'climbing' : 'sinking'} ${Math.abs(vs)} m/s`;
  const lines = [`${mission(s.t)}   TIME ${warp}   VIEW ${view.view}`];
  if (s.ringRange < 2e5) {
    const rate = Number(fixed(s.ringRate, 1));
    lines.push(`RING    ${fmtDistance(s.ringRange)}${rate === 0 ? '' : `   ${rate < 0 ? 'closing' : 'opening'} ${Math.abs(rate).toFixed(1)} m/s`}   ${s.g.toFixed(1)} g`);
  } else {
    lines.push(s.alt < 1e5 ? `SPEED   ${s.tas.toFixed(0)} m/s   Mach ${s.mach.toFixed(2)}   ${s.g.toFixed(1)} g` : `SPEED   ${(s.vorb / 1000).toFixed(2)} km/s   ${s.g.toFixed(1)} g`,
      `HEIGHT  ${fmtDistance(s.alt)}   ${way}`);
    if (s.alt >= 1e5) lines.push(`ORBIT   ${s.apo > 1e9 ? 'none: it would leave the Earth' : s.peri > 1e5 ? `${fmtDistance(s.peri)} to ${fmtDistance(s.apo)} up` : s.vs < 0 ? 'none: on the way down' : `not yet: it would top out at ${fmtDistance(s.apo)}`}`);
  }
  lines.push(`POWER   ${(s.throttle * 100).toFixed(0)}%   propellant ${((s.prop / 30000) * 100).toFixed(0)}%${s.gear > 0.5 ? '   gear DOWN' : ''}${brakes ? '   BRAKES' : ''}`);
  return [...lines, ...extra.filter((l) => KEPT.test(l))].join('\n');
}

// The readouts' text: the flight's lines, then the features' (extra). narrow: a phone's, the same shorter. The
// brakes are the pilot's own, shown while they hold the craft on the ground, as the gear is the core's.
export function readouts(s, view, narrow = false, extra = []) {
  const vs = Number(fixed(s.vs)) >= 0 ? `+${fixed(s.vs)}` : fixed(s.vs);
  const warp = typeof view.warp !== 'number' ? view.warp : view.warp === 0 ? '0× paused' : `${view.warp}×`;
  const brakes = view.hands && view.hands.brake > 0 && s.onGround > 0.5 && Math.round(s.auto) === AUTO.off;
  const peri = s.peri < -1e5 ? 'below ground' : fmtDistance(s.peri);
  const apo = s.apo > 1e9 ? 'escape' : fmtDistance(s.apo);
  const rate = s.ringRate <= 0 ? `closing ${(-s.ringRate).toFixed(1)} m/s` : `opening ${s.ringRate.toFixed(1)} m/s`;
  const vrel = Math.hypot(s.vrelE, s.vrelN, s.vrelU);
  if (narrow) {
    return [
      `${mission(s.t)}  ${warp}  ${view.view}`,
      `ALT ${fmtDistance(s.alt)}  VS ${vs}`,
      `SPD ${s.tas.toFixed(0)} m/s  M ${s.mach.toFixed(1)}`,
      `APO ${apo}  PER ${peri}`,
      `THR ${(s.throttle * 100).toFixed(0)}%  PROP ${((s.prop / 30000) * 100).toFixed(0)}%  ${s.g.toFixed(1)} g${brakes ? '  BRAKES' : ''}`,
      `RING ${fmtDistance(s.ringRange)}  ${s.ringRate <= 0 ? '−' : '+'}${Math.abs(s.ringRate).toFixed(0)} m/s`,
      ...extra,
    ].join('\n');
  }
  return [
    `${mission(s.t)}   WARP ${warp}   VIEW ${view.view}`,
    `ALT  ${fmtDistance(s.alt).padStart(9)}   VS ${vs} m/s`,
    `SPD  ${s.tas.toFixed(0).padStart(5)} m/s air   M ${s.mach.toFixed(2)}   q ${(s.qbar / 1000).toFixed(1)} kPa`,
    `ATT  pitch ${fixed(s.pitch, 1)}°  bank ${fixed(s.roll, 1)}°  hdg ${s.hdg.toFixed(0).padStart(3, '0')}°`,
    `AERO α ${fixed(s.alpha, 1)}°  β ${fixed(s.beta, 1)}°  ${s.g.toFixed(2)} g`,
    `ORB  ${s.vorb.toFixed(0)} m/s   apo ${apo}   peri ${peri}   inc ${s.inc.toFixed(1)}°`,
    `ENG  thrust ${(s.throttle * 100).toFixed(0)}%   propellant ${(s.prop / 1000).toFixed(2)} t (${((s.prop / 30000) * 100).toFixed(0)}%)   gear ${s.gear > 0.5 ? 'DOWN' : 'up'}${brakes ? '   BRAKES' : ''}`,
    `RING ${fmtDistance(s.ringRange)}   ${rate}   rel ${vrel.toFixed(1)} m/s`,
    ...extra,
  ].join('\n');
}
