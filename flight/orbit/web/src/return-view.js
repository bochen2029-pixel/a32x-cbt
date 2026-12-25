// return-view.js — the flight home, on the page (orbit_return.h). RETURN hands the craft to the crew to
// fly home to KDFW 17C (letting go of the Ring's port first, if docked); RETURN again, while the craft
// waits in orbit for its pass, skips ahead to the de-orbit burn, as TO ORBIT skips the climb. The
// readouts say where the craft is on the way down and how hot it is. What the entry looks like is fx.js's.
// Everything shown comes from the core's readouts; nothing here flies. MIT.

import { DOCK } from './dock-hud.js';
import { fmtDistance, status } from './hud.js';

// The readouts, orbit_return.h's OC_RET_* in its order (a test reads the header to hold the two equal).
export const RET_OUT = [
  'phase', 'event', 'tEvent', 'range', 'cross', 'togo', 'bankCmd', 'alphaCmd', 'miss', 'reversals', 'dv', 'passes',
  'heat', 'heatPeak', 'heatLoad', 'temp', 'glow', 'load', 'loadPeak', 'qbarPeak', 'over', 'glideDev',
  'touched', 'tdSink', 'tdAlong', 'tdOff', 'tdSpeed', 'tdPitch', 'tdT', 'stopped', 'stopAlong', 'stopOff', 'propUsed', 'refused',
  'windE', 'windN', 'reach', 'skipped', 'tdCrab', 'lowered',
];
export const RET_PH = { none: 0, depart: 1, wait: 2, burn: 3, coast: 4, entry: 5, terminal: 6, approach: 7, flare: 8, rollout: 9, stopped: 10 };
export const RET_EV = { none: 0, clear: 1, burn: 2, burnEnd: 3, interface: 4, terminal: 5, touchdown: 6, lower: 7 };
export const LIMITS = { heat: 600000, load: 2.5, qbar: 20000 };   // OC_RET_HEAT_LIMIT, _LOAD_LIMIT, _QBAR_LIMIT
export const NEAR_RING = 9000;   // m, OC_RET_NEAR_RING_M: nearer the Ring's centre the crew backs away first
export const RET_NO = { none: 0, deck: 1, riding: 2 };   // OC_RET_NO_*: why RETURN was refused
const REFUSED = {
  [RET_NO.deck]: 'On the deck: the crew takes off first (7, TAKE OFF), then R from the hold point',
  [RET_NO.riding]: 'Riding with the Ring: the crew flies home from clear of it, or from at rest by it',
};
const SKIP_UNTIL = 60;   // s before the burn: the skip stops, so the turn's end and the burn are seen

// A wait, as a clock reads it: hours and minutes when long, minutes and seconds, seconds.
export function fmtWait(s) {
  if (!(s >= 0)) return '—';
  const t = Math.round(s), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
  if (h > 0) return `${h} h ${String(m).padStart(2, '0')} min`;
  if (m > 0) return `${m}:${String(sec).padStart(2, '0')}`;
  return `${sec} s`;
}

// Where the runway lies off the track (orbit_return.h: + to the left).
export function fmtSide(m) {
  if (Math.abs(m) < 50) return 'dead ahead';
  return `${fmtDistance(Math.abs(m))} ${m > 0 ? 'left' : 'right'}`;
}

// May the flight home start? From orbit, or taken back on the way down; not from the runway, nor on the
// climb to orbit; and, as the core refuses it, not on the Ring's deck (deck: its readouts, when the page
// has them) nor near the Ring moving past it faster than docking would close, riding with the deck.
export function canReturn(s, r, deck) {
  if (s.crashed > 0) return { ok: false, why: 'The craft has crashed' };
  if (deck && deck.onDeck > 0.5) return { ok: false, why: REFUSED[RET_NO.deck] };
  if (s.ringRange < NEAR_RING && Math.hypot(s.vrelE, s.vrelN, s.vrelU) > DOCK.engageSpeed) return { ok: false, why: REFUSED[RET_NO.riding] };
  if (s.peri > 150000) return { ok: true };
  if (r.phase > RET_PH.none && !(s.onGround > 0.5 && r.stopped > 0)) return { ok: true };   // taken back on the way home
  if (s.onGround < 0.5 && s.vs < 0 && s.alt > 20000) return { ok: true };                    // falling from orbit already
  return { ok: false, why: 'The flight home starts in orbit' };
}

// Whether the skip ahead is done: the burn near, or the waiting over, or nothing to wait for.
export function skipDone(r, auto, AUTO) {
  if (auto !== AUTO.return) return 'handed back';
  const ph = Math.round(r.phase);
  if (ph !== RET_PH.wait && ph !== RET_PH.depart) return 'past the wait';
  const ev = Math.round(r.event);
  if (ph === RET_PH.wait && ev !== RET_EV.burn && ev !== RET_EV.lower) return 'no pass in reach';
  if (ph === RET_PH.wait && r.tEvent < SKIP_UNTIL) return 'the burn is near';
  return null;
}

// The status line while the crew flies home, and what the pilot can do next.
export function returnStatus(r, s, { touch = false, skipping = false } = {}) {
  const ph = Math.round(r.phase);
  const k = touch
    ? { skip: 'RETURN again: skip ahead to the burn', take: 'CREW: take the controls', faster: 'TIME +: faster', done: 'REPLAY: see it again · START AT: somewhere else' }
    : { skip: 'R again: skip ahead to the burn', take: 'Space: take the controls', faster: '.: faster', done: '[: see it again · \\: start somewhere else · Backspace: start again' };
  const togo = fmtDistance(r.togo);
  // within a minute of it there is nothing left to skip (skipDone stops there): the skip is not offered
  const skip = r.tEvent >= SKIP_UNTIL ? `${k.skip} · ` : '';
  switch (ph) {
    case RET_PH.depart: {
      // where the craft is from the Ring and how fast it opens, both the core's; not OC_RET_T_EVENT, which while
      // backing away divides the way still to go by the speed so far, so reads hours at the start of minutes
      const way = s.ringRate > 0.5 ? `, ${s.ringRate.toFixed(0)} m/s` : '';
      return { line: `HOME · LEAVING THE RING · ${fmtDistance(s.ringRange)} out${way}`, hint: skipping ? 'skipping ahead…' : `${k.skip} · ${k.take}` };
    }
    case RET_PH.wait:
      if (Math.round(r.event) === RET_EV.lower) {   // from an orbit far from round: its top lowered first
        if (skipping) return { line: `HOME · SKIPPING · round off in ${fmtWait(r.tEvent)}`, hint: touch ? 'RETURN again: stop skipping' : 'R again: stop skipping' };
        return { line: `HOME · ROUNDING OFF FIRST · in ${fmtWait(r.tEvent)}`, hint: `${skip}${k.take}` };
      }
      if (Math.round(r.event) !== RET_EV.burn) return { line: 'HOME · NO PASS WITHIN REACH YET', hint: `the crew looks again every 10 min · ${k.take}` };
      if (skipping) return { line: `HOME · SKIPPING · the burn in ${fmtWait(r.tEvent)}`, hint: touch ? 'RETURN again: stop skipping' : 'R again: stop skipping' };
      return { line: `HOME · WAITING · the burn in ${fmtWait(r.tEvent)}`, hint: `${skip}${k.take}` };
    case RET_PH.burn:
      return { line: `HOME · DE-ORBIT BURN · ${r.dv.toFixed(0)} m/s`, hint: k.take };
    case RET_PH.coast:
      return { line: `HOME · FALLING TO THE AIR · entry in ${fmtWait(r.tEvent)}`, hint: `${k.take} · ${k.faster}` };
    case RET_PH.entry:
      return { line: `HOME · ENTRY · Mach ${s.mach.toFixed(0)} · ${togo} to go`, hint: `${k.take} · ${k.faster}` };
    case RET_PH.terminal:
      return { line: `HOME · TERMINAL AREA · ${togo} to go`, hint: `${k.take} · ${k.faster}` };
    case RET_PH.approach:
      return { line: `HOME · APPROACH · 17C in ${togo}`, hint: k.take };
    case RET_PH.flare:
      return { line: 'HOME · FLARE', hint: '' };
    case RET_PH.rollout:
      return { line: `HOME · ROLLOUT · ${s.tas.toFixed(0)} m/s`, hint: '' };
    case RET_PH.stopped:
      return { line: `HOME · STOPPED ON 17C · ${fmtDistance(r.stopAlong)} down`, hint: k.done };
    default:
      return null;
  }
}

// The readouts' lines for the flight home: where the runway is, the heat and the load, the guidance; the
// landing's numbers once down. narrow: a phone's width.
export function returnHud(r, s, narrow = false) {
  const ph = Math.round(r.phase), lines = [];
  const flying = ph > RET_PH.none;
  if (!flying && !(r.touched > 0)) return lines;
  const kw = (w) => `${(w / 1000).toFixed(0)} kW/m²`;
  if (flying && ph < RET_PH.rollout) {
    const where = ph <= RET_PH.coast ? `runway ${fmtSide(r.cross)} of the pass` : ph >= RET_PH.approach ? `${Math.abs(r.cross).toFixed(1)} m off the line` : `runway ${fmtSide(r.cross)}`;
    const side = Math.abs(r.cross) < 50 ? 'ahead' : `${fmtDistance(Math.abs(r.cross))} ${r.cross > 0 ? 'L' : 'R'}`;
    if (narrow) lines.push(`HOME ${fmtDistance(r.range)}  ${side}`);
    else lines.push(`HOME ${fmtDistance(r.range).padStart(9)} to KDFW 17C   ${where}   path to go ${fmtDistance(r.togo)}`);
  }
  if (r.heatPeak > 1000 || r.loadPeak > 0.05) {
    const over = r.heat > LIMITS.heat * 0.85 ? ' !' : '';
    if (narrow) lines.push(`HEAT ${(r.heat / 1000).toFixed(0)} kW${over}  ${r.temp.toFixed(0)} K`);
    else lines.push(`HEAT ${kw(r.heat)}${over} (peak ${kw(r.heatPeak)})   ${(r.heatLoad / 1e6).toFixed(0)} MJ/m²   skin ${r.temp.toFixed(0)} K   LOAD ${r.load.toFixed(2)} g (peak ${r.loadPeak.toFixed(2)})`);
  }
  if (!narrow && (ph === RET_PH.coast || ph === RET_PH.entry)) {
    const miss = r.miss >= 0 ? `+${fmtDistance(r.miss)}` : `−${fmtDistance(-r.miss)}`;
    lines.push(`GUIDE bank ${r.bankCmd >= 0 ? 'R' : 'L'} ${Math.abs(r.bankCmd).toFixed(0)}°   α ${r.alphaCmd.toFixed(0)}°   ${Math.round(r.reversals)} reversals   gate ${miss}`);
  }
  if (!narrow && ph === RET_PH.wait && Math.round(r.event) === RET_EV.lower) {
    lines.push(`PLAN first round the orbit off: ${r.dv.toFixed(0)} m/s at its lowest point in ${fmtWait(r.tEvent)}, then a pass`);
  }
  if (!narrow && (ph === RET_PH.wait || ph === RET_PH.depart) && Math.round(r.event) === RET_EV.burn) {
    const margin = r.skipped > 0 ? ` (${Math.round(r.skipped)} short of margin)` : '';
    lines.push(`PLAN de-orbit ${r.dv.toFixed(0)} m/s in ${fmtWait(r.tEvent)}   ${Math.round(r.passes)} passes let go${margin}   reach ${fmtDistance(r.reach)}`);
  }
  if (ph === RET_PH.approach || ph === RET_PH.flare) {
    const dev = r.glideDev;
    lines.push(`GLIDE ${Math.abs(dev).toFixed(0)} m ${dev >= 0 ? 'above' : 'below'} the 3° path`);
  }
  const wind = Math.hypot(r.windE || 0, r.windN || 0);
  if (!narrow && ph >= RET_PH.terminal && ph <= RET_PH.flare && wind > 0.5) {   // the wind the crew has worked out: where it blows from
    const from = Math.round(((Math.atan2(-r.windE, -r.windN) * 180) / Math.PI + 360) % 360);
    lines.push(`WIND ${String(from).padStart(3, '0')}° ${wind.toFixed(0)} m/s, as the crew reckons it from air data`);
  }
  if (r.touched > 0) {
    const off = `${Math.abs(r.tdOff).toFixed(1)} m ${r.tdOff >= 0 ? 'right' : 'left'}`;
    const along = r.tdAlong < 0 ? `${fmtDistance(-r.tdAlong)} short of the runway` : `${r.tdAlong.toFixed(0)} m past the threshold`;
    if (narrow) lines.push(`DOWN ${r.tdAlong < 0 ? `${fmtDistance(-r.tdAlong)} short` : `${r.tdAlong.toFixed(0)} m`}  ${Math.abs(r.tdOff).toFixed(1)} ${r.tdOff >= 0 ? 'R' : 'L'}  ${r.tdSink.toFixed(1)} m/s`);
    else lines.push(`DOWN ${along}, ${off} of the line, sinking ${r.tdSink.toFixed(2)} m/s${r.stopped > 0 ? `   stopped at ${fmtDistance(r.stopAlong)}` : ''}`);
  }
  return lines;
}

// What is said of a touchdown on 17C by hand, once: how it went, before its numbers. Nothing of one beside the runway, or far off
// along it. Soft, firm and hard are an airliner's: 1.5 m/s is a good landing, 3 a firm one.
export function touchText(r) {
  if (!(r.touched > 0) || Math.abs(r.tdOff) > 30 || r.tdAlong < -60 || r.tdAlong > 3400) return '';
  const how = r.tdSink < 1.5 ? 'Down, and softly' : r.tdSink < 3 ? 'Down, firmly' : 'Down, and hard', off = Math.abs(r.tdOff);
  return `${how}: ${r.tdSink.toFixed(1)} m/s, ${r.tdAlong.toFixed(0)} m past the threshold, ${off < 1.5 ? 'on the line' : `${off.toFixed(0)} m ${r.tdOff >= 0 ? 'right' : 'left'} of the line`}`;
}

// ---- the feature (features.js) ------------------------------------------------------------------

const AT_DOCK = 0;   // orbit_dock.h: OC_DOCK_DOCKED, the first of the docking's readouts

function docked(core) {
  if (core.dock && typeof core.dock.docked === 'number') return core.dock.docked > 0.5;
  const m = core.m;
  if (typeof m._oc_dock_out !== 'function') return false;
  return m.HEAPF64[m._oc_dock_out() / 8 + AT_DOCK] > 0.5;
}

// Whether a flight home is under way, kept as the core's flight director keeps it (fd.cpp, F.home): the crew
// flying home sets it, the crew to orbit clears it, and so does a take-off again after the flight home's
// rollout. A pilot who took the controls on the way home and hands them back (Space) gives them to the crew
// flying home, which picks the flight up from wherever the craft is; the crew to orbit would climb away.
export function homewardNext(was, { auto, phase, t, lastT, onGround, alt, lastPhase }, AUTO) {
  if (t < lastT) return { home: false, phase: RET_PH.none };   // started again
  if (auto === AUTO.return) return { home: true, phase };
  if (auto === AUTO.crew) return { home: false, phase: RET_PH.none };
  if (was && lastPhase >= RET_PH.rollout && !(onGround > 0.5) && alt > 20) return { home: false, phase: RET_PH.none };
  return { home: was, phase: lastPhase };
}

export const ret = {
  name: 'ret',
  skipping: false,
  announce: false,
  engagedAt: 0,
  homeward: false,
  homePhase: 0,
  lastT: 0,

  init(ctx) {
    this.r = ctx.core.addBlock('ret', '_oc_return_out', '_oc_return_out_len', RET_OUT);
    this.touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  },

  command(c, ctx) {
    const s = ctx.core.s, r = this.r, auto = Math.round(s.auto);
    const waiting = auto === ctx.AUTO.return && (Math.round(r.phase) === RET_PH.wait || Math.round(r.phase) === RET_PH.depart);
    if (c === 'orbit' && waiting) c = 'return';   // TO ORBIT, in orbit flying home: the same skip ahead
    // the controls handed back on the way home go to the crew flying home (homewardNext); refused there (the
    // deck, riding with the Ring), the page's own CREW goes on as before
    if ((c === 'crew' || c === 'return') && auto === ctx.AUTO.off && this.homeward && !docked(ctx.core)) {   // docked: RETURN lets go first, below
      ctx.core.auto(ctx.AUTO.return);
      ctx.core.read();
      if (Math.round(ctx.core.s.auto) === ctx.AUTO.return) {
        this.skipping = false;
        ctx.say('The crew has it: home to KDFW 17C from here');
        return true;
      }
      if (c === 'crew') return false;
    }
    if (c !== 'return') return false;
    if (waiting) {
      if (this.skipping) { this.skipping = false; ctx.say('Stopped skipping'); return true; }
      if (!this.announce && skipDone(r, auto, ctx.AUTO) === 'no pass in reach') { ctx.say('No pass within reach yet: nothing to skip to'); return true; }
      this.skipping = true;
      ctx.say('Skipping ahead to the de-orbit burn…');
      return true;
    }
    if (auto === ctx.AUTO.return && Math.round(r.phase) === RET_PH.stopped) { ctx.say(`Home, stopped on 17C: ${this.touch ? 'RESTART' : 'Backspace'} starts again`); return true; }
    if (auto === ctx.AUTO.return) { ctx.say(`The crew is flying home: ${this.touch ? 'CREW' : 'Space'} takes the controls`); return true; }
    const may = canReturn(s, r, ctx.core.deck);
    if (!may.ok) { ctx.say(may.why); return true; }
    let words = 'The crew flies home to KDFW 17C';
    if (docked(ctx.core)) {
      ctx.core.m._oc_undock();
      words = 'Undocking: the crew backs away from the Ring, then flies home';
    }
    ctx.core.auto(ctx.AUTO.return);
    ctx.core.read();
    if (Math.round(ctx.core.s.auto) !== ctx.AUTO.return) { ctx.say(REFUSED[Math.round(r.refused)] || 'The flight home cannot start here'); return true; }
    ctx.say(words);
    this.skipping = false;
    this.announce = Math.round(r.phase) === RET_PH.wait;   // the plan is made on the core's next step: say it then
    this.engagedAt = ctx.core.s.t;
    return true;
  },

  update(ctx) {
    const core = ctx.core, r = this.r, s = core.s;
    if (r.tdT !== this.saidTd) {
      if (r.tdT > 0 && this.saidTd !== undefined && Math.round(s.auto) === ctx.AUTO.off && touchText(r)) ctx.say(touchText(r));
      this.saidTd = r.tdT;
    }
    const h = homewardNext(this.homeward, {
      auto: Math.round(s.auto), phase: Math.round(r.phase), t: s.t, lastT: this.lastT, onGround: s.onGround, alt: s.alt, lastPhase: this.homePhase,
    }, ctx.AUTO);
    this.homeward = h.home;
    this.homePhase = h.phase;
    this.lastT = s.t;
    if (this.announce && core.s.t > this.engagedAt && Math.round(r.phase) === RET_PH.wait && Math.round(core.s.auto) === ctx.AUTO.return) {
      this.announce = false;
      if (Math.round(r.event) === RET_EV.burn) ctx.say(`The crew flies home to KDFW 17C: the de-orbit burn in ${fmtWait(r.tEvent)}`);
      else if (Math.round(r.event) === RET_EV.lower) ctx.say(`No pass soon from an orbit this far from round: the crew lowers its top first, in ${fmtWait(r.tEvent)}`);
      else ctx.say('No pass within reach from this orbit yet: the crew waits and looks again');
    } else if (Math.round(r.phase) !== RET_PH.wait) this.announce = false;
    if (this.skipping) {
      // Step the core fast, within half the frame's time (14 to 60 ms), until the burn is near.
      const until = performance.now() + Math.min(60, Math.max(14, 500 * (ctx.dt || 0)));
      let why = skipDone(r, Math.round(core.s.auto), ctx.AUTO);
      while (!why && performance.now() < until) {
        core.step(500);
        why = skipDone(r, Math.round(core.s.auto), ctx.AUTO);
      }
      if (why) {
        this.skipping = false;
        ctx.state.warp = 1;
        ctx.state.debt = 0;
        if (why === 'the burn is near') ctx.say(`The de-orbit burn in ${fmtWait(r.tEvent)}`);
        else if (why === 'no pass in reach') ctx.say('No pass within reach yet');
      }
    }
  },

  hud(ctx) {
    const narrow = typeof window !== 'undefined' && window.innerWidth < 560;
    return returnHud(this.r, ctx.core.s, narrow);
  },

  status(ctx) {
    const auto = Math.round(ctx.core.s.auto);
    // stopped after a landing by hand: what is next is not the take-off's first line, B, but to see it again; until the power comes up
    if (auto === ctx.AUTO.off && this.r.stopped > 0.5 && ctx.core.s.tas < 2 && ctx.input.hands.throttle < 0.1 && touchText(this.r)) return returnStatus({ ...this.r, phase: RET_PH.stopped }, ctx.core.s, { touch: this.touch });
    if (auto === ctx.AUTO.off && this.homeward) {   // the pilot flying home: the hand's own line, and how to hand it back
      const own = status(ctx.core.s, ctx.state.warp, this.touch, ctx.input.hands);
      return { line: own.line, hint: own.hint.replace('goes on from here', 'flies home from here') || `${this.touch ? 'CREW' : 'Space'}: the crew flies home from here` };
    }
    if (auto !== ctx.AUTO.return) return null;
    return returnStatus(this.r, ctx.core.s, { touch: this.touch, skipping: this.skipping });
  },
};
