// The tour's plan: the whole loop in one button, for whoever has no stick. Runway, the climb through the
// air, the guidance above it, orbit, the crew's docking at the hub, a look inside the Ring, the autoland down into
// it, and the flight home to a stop on 17C; and a short one, of the approach and the landing alone. Each stage says
// what to command on the way in, how fast time runs and from where to look, what to say, and when it is done. The
// tour is a director, not a pilot: it flies only through the crew's own modes, as a person pressing the buttons
// would. Pure (no page, no drawing), so a test can run it on made-up states. MIT.

import { AL_PH, wavedText, wheelsUp } from './autoland-hud.js';
import { deckNoon } from './autoland-math.js';
import { held } from './autoland-way.js';
import { AUTO } from './core.js';
import { DECK_PH } from './deck-hud.js';
import { DPH } from './dock-hud.js';
import { fmtDistance } from './hud.js';

// orbit_return.h's OC_RET_PH_*, as return-view.js's RET_PH has them (that module draws, so it is not
// imported here; tour.test.mjs holds the two equal to the header)
const AUTO_CREW = 1;   // orbit_core.h's OC_AUTO_CREW

export const RET_PH = { none: 0, depart: 1, wait: 2, burn: 3, coast: 4, entry: 5, terminal: 6, approach: 7, flare: 8, rollout: 9, stopped: 10 };

const km = (m) => (m / 1000).toFixed(m < 100000 ? 1 : 0);
const restart = (s) => (s.touch ? 'RESTART' : 'Backspace');   // a phone has no Backspace: its button

// what the tour reads, from the page's blocks, in one flat record
export function snapshot(core, walking, wall, extra = {}) {
  const s = core.s, d = core.dock || {}, r = core.ret || {}, k = core.deck || {}, a = core.autoland || {}, o = core.ringAir || {};
  return {
    t: s.t, phase: Math.round(s.phase), auto: Math.round(s.auto), crashed: s.crashed > 0.5, onGround: s.onGround > 0.5,
    alt: s.alt, tas: s.tas, mach: s.mach, qbar: s.qbar, g: s.g, vorb: s.vorb, apo: s.apo, peri: s.peri, ringRange: s.ringRange, portRange: s.portRange ?? 1e9,
    docked: d.docked > 0.5, dockPhase: Math.round(d.phase || 0), dockRange: d.range ?? 1e9, closing: d.closing ?? 0,
    retPhase: Math.round(r.phase || 0), dv: r.dv ?? 0, togo: r.togo ?? 0, heat: r.heat ?? 0, heatPeak: r.heatPeak ?? 0,
    load: r.load ?? 0, tdAlong: r.tdAlong ?? 0, tdSink: r.tdSink ?? 0, tdOff: r.tdOff ?? 0, stopAlong: r.stopAlong ?? 0,
    deckPhase: Math.round(k.phase || 0), deckHeight: k.height ?? 0, deckG: k.apparentG ?? 0, nozzle: k.nozzle ?? 0,
    deckAlong: k.along ?? 0, deckSink: k.tdSink ?? 0, deckOff: k.tdOff ?? 0, deckVerdict: Math.round(k.tdVerdict || 0),
    alPhase: Math.round(a.phase || 0), alPad: Math.round(a.pad ?? -1), alToGo: a.toGo ?? 0, alHeight: a.height ?? 0, alSpeed: a.speed ?? 0, alSink: a.sink ?? 0,
    alPull: a.pull ?? 0, alUsed: a.propUsed ?? 0, alWaved: Math.round(a.waved || 0), alWings: held(a)?.air ?? 0, alDrive: held(a)?.drive ?? 0, alSolved: a.solveN ?? 0, open: o.open > 0.5, noon: Number.isFinite(s.sunE) && Number.isFinite(s.ringAxE) ? deckNoon(s) : 0, sigma: o.sigma ?? 0, kPa: (o.pressure ?? 0) / 1000,
    walking, wall, skipping: !!extra.skipping,   // the flight home skipping ahead to its burn (return-view.js)
    touch: !!extra.touch,                        // a touch screen: the buttons' names in the captions
  };
}

// ---- the autoland, as the tours show it ------------------------------------------------------------------------------
// Three places to watch from, as a film is cut: behind the craft from the hub to the path and on to the bridge over it; the
// wing for a third of the way, as it takes the craft from the drive; the pad, by a long lens, as the craft comes down its road;
// and behind it again for the last of it, which the eye rides down to the deck.
export const CUTS = { wing: 2700, pad: 1560, behind: 900 };   // m of floor to the pad where the view changes
export function landingView(s) {
  if (s.alPhase === AL_PH.final) return s.alToGo > CUTS.wing ? 'chase' : s.alToGo > CUTS.pad ? 'from the wing' : s.alToGo > CUTS.behind ? 'from the Ring' : 'chase';
  return s.alPhase >= AL_PH.depart ? 'chase' : null;
}
export function landingWarp(s) {
  switch (s.alPhase) {
    case AL_PH.depart: return 4;
    case AL_PH.capture: return s.alHeight > 1100 ? 5 : 2;   // the coast is long; the push onto the path is worth seeing
    case AL_PH.transfer: return 100;
    default: return 1;
  }
}
// When to ask for it, waiting at the hold point: so that the craft glides in by night, the day comes up on the deck as the wings let go
// of it, and there is most of a minute of day left once it is down. From there it touches after 168 to 210 s, by how the wheel stands as it is
// asked (flown from seven stands of it, LASTS about the middle); the deck's noon is wanted MORNING seconds after the asking, some 15 s after the
// touch, so its sunrise, 35 s before noon, 20 s before the touch. The tours wait with time run faster: a day and a night there are only the Ring's turn, 142 s.
// Where the touch would be by day as it is, the whole tour goes on at once. (The Ring is in the Sun until 3,670 s of its flight, when it
// goes into the Earth's shadow and it is night all the way round: 1,400 s after the touch.)
export const MORNING = 187, TURN = 142, WAITING = 12, LASTS = 188, DAY = 20;
// How long after the deck's noon the touch would be, s, were the autoland asked for now; within DAY of it, it is by day.
export const lightAt = (s) => { const r = (((LASTS - s.noon) % TURN) + TURN) % TURN; return r > TURN / 2 ? r - TURN : r; };
const WAIT_CAPTION = ['Waiting for morning', 'The Ring, 10 km across, turning once in 142 s: that is one g at its floor, and at each turn some fifty seconds of sun over the wall and ninety of night. The craft waits off the hub, on the axis, where nothing weighs anything, for morning on the deck.'];
const atHold = (s) => s.portRange < 6 && s.ringRange < 2000;
export const morningCome = (s, ahead) => { const late = (((ahead - s.noon) % TURN) + TURN) % TURN; return late < 9; };   // just past the moment

// What is strange about it and why, in plain words, with the numbers of the moment: a title and a text.
export function landingCaption(s) {
  const pull = `${s.alPull.toFixed(2)} g`, pc = (v) => `${Math.round(v * 100)} %`, air = pc(s.sigma);
  switch (s.alPhase) {
    case AL_PH.transfer: return ['To the approach', 'First to the hold point off the hub. From there the way down is an airliner\'s: a glide, a flare, a landing. Only the runway is the inside of a wheel.'];
    case AL_PH.depart: return ['Out into the wheel', 'A push out from the hub, 5 km over the floor. This Ring has no roof: between the bridges at its spokes\' ends the land lies open to the sky.'];
    case AL_PH.capture:
      if (s.g < 0.15) return ['Weightless', `The craft drifts out as the wheel turns past it, the floor going by at ${Math.abs(s.deckAlong).toFixed(0)} m/s. Out here everything falls together: only what the wheel carries round weighs anything.`];
      return ['Joining the turn', `One long push almost matches the floor: ${Math.abs(s.deckAlong).toFixed(0)} m/s between them now. What goes round with the wheel is pressed to its floor: the craft weighs ${pull}.`];
    case AL_PH.final:
      if (s.alToGo > CUTS.wing) return ['The glide path', 'Three degrees down, as at an airport, and yet the pad is above you: the floor curves up ahead, and the way down curves up with it.'];
      if (s.alToGo > CUTS.pad) return ['Into the air', `The Ring\'s air thickens all the way down: ${air} of the floor\'s here${s.alWings > 0.9 ? `, and that is enough. The wings carry the whole craft, ${pull}, and the drive is still: it glides.` : s.alWings > 0.08 ? `. The wings feel it, and carry ${pc(s.alWings)} of the craft, ${pull}.` : `. The wings begin to feel it. The craft weighs ${pull}.`}`];
      if (s.alSolved > 0) return ['Solved as it is flown', 'The pale road is the rest of the way as the crew has just solved it, a rung for every second. It solves it again from where it really is, in the wind it really has.'];
      return ['From the pad', `${fmtDistance(s.alToGo)} away, and coming down through air that is ${air} of the floor\'s. It goes round slower than the floor does, against the spin, and so weighs less: ${pull}.`];
    case AL_PH.convert:
      if (s.alToGo > 260) return ['Slowing', s.alWings > 0.9 ? `${s.alSpeed.toFixed(0)} m/s, in ${air} of the floor\'s air. The nose comes up and the wings brake the craft, and carry the whole of it still, ${pull}.`
        : `${s.alSpeed.toFixed(0)} m/s, in ${air} of the floor\'s air. The wings let go as it slows, and the drive takes what they leave: ${pc(s.alDrive)} of the craft now, ${pull}.`];
      return ['Onto its jets', `Too slow for wings. The drive points at the floor and has ${pc(s.alDrive)} of the craft now, ${pull}. It sets it down as a jump jet is set down.`];
    case AL_PH.hover: case AL_PH.descend:
      return ['Over the pad', `Standing on the drive at ${pull}, ${wheelsUp({ height: s.alHeight }).toFixed(1)} m up. Seen from the stars, craft and pad go round together at 221 m/s, once in 142 seconds.`];
    case AL_PH.landed: return ['On the Ring', `Down at ${s.deckSink.toFixed(2)} m/s, ${Math.abs(s.deckOff).toFixed(1)} m from the middle of the pad, on ${Math.round(s.alUsed).toLocaleString('en')} kg of propellant. The weight in the legs is the turn, and nothing else.`];
    case AL_PH.waveoff: return ['Waved off', `The crew breaks off: ${wavedText(s.alWaved) || 'off the approach'}. It stops high over the pad, and goes down from there.`];
    default: return ['To the deck', 'Let go of the port, the crew backs off to the hold point, 300 m out along the axis. The way down starts there.'];
  }
}

// The stages, in order. enter: commands to give, the warp, the view, the walk ('hatch' is the walk command
// itself; 'floor' puts the walker on the floor; 'stop' brings them back aboard). warp(s): the warp while in
// the stage, if it changes with the state. text(s, m): the caption. next(s, m): the stage after, when due.
// m is the stage's memory: what it has seen (the highest q, where it crossed Mach 1) and when it began.
export const STAGES = {
  runway: {
    enter: { commands: ['reset', 'world-open'], warp: 1, view: 'chase' },   // the open Ring, which the autoland flies into: it opens only while the craft is far
    title: 'KDFW, runway 17C',
    act(s, m) {   // the start has the crew flying; if it does not, ask for it once (CREW toggles, so never twice)
      if (m.wall > 0.5 && s.auto !== AUTO_CREW && !m.crewAsked) { m.crewAsked = true; return ['crew']; }
      return [];
    },
    text(s, m) {
      if (s.t < 20 || !m.wall) return 'Sixty tonnes, half of it propellant. One thing here is made up: an engine four times as thrifty as the best rocket\'s. The crew lets the brakes go in a moment.';
      if (s.onGround) return s.tas < 90 ? `Rolling, ${s.tas.toFixed(0)} m/s: at 95 the nose comes up.` : 'The nose comes up.';
      return `Airborne, and turning east, the way the Earth turns, for the help of it: ${km(s.alt)} km up.`;
    },
    warp: (s) => (s.t > 3 && s.t < 17 ? 2 : 1),   // the crew's twenty seconds at the brakes are long for whoever only watches
    // not on the step that gives the reset: that step's state is from before it, wherever the tour was started
    // (in orbit it is high and moving, and the tour went on to the climb with the craft parked on the runway)
    next: (s, m) => (m.wall > 0 && !s.onGround && s.alt > 1500 ? 'climb' : null),
  },
  climb: {
    enter: { warp: 2 },
    title: 'Through the air',
    text(s, m) {
      const push = (q) => `${(q / 9806.65).toFixed(1)} tonnes on a square metre`, at = `Mach ${s.mach.toFixed(2)}, ${km(s.alt)} km up.`;
      if (m.qMax > 20000 && s.qbar < 0.8 * m.qMax) return `${at}${m.mach1 ? ` It went through the speed of sound at ${km(m.mach1)} km.` : ''} The air thins, and the most it pushed back, ${push(m.qMax)}, is behind it.`;
      return `${at} The air is thick here, and at this speed it pushes back: ${push(s.qbar)}.`;
    },
    watch(s, m) {
      m.qMax = Math.max(m.qMax || 0, s.qbar);
      if (!m.mach1 && s.mach >= 1) m.mach1 = s.alt;
    },
    next: (s) => (s.alt > 30000 && s.qbar < 1000 ? 'space' : null),
  },
  space: {
    enter: { warp: 25 },
    title: 'Above the air',
    text: (s) => `The sky is black. High enough is soon done; to stay up takes speed, 7.6 km/s for a round orbit at 500 km: ${(s.vorb / 1000).toFixed(1)} so far, ${km(s.alt)} km up.`,
    next: (s) => (s.phase >= 6 ? 'orbit' : null),
  },
  orbit: {
    enter: { warp: 1 },
    title: 'In orbit',
    text: (s) => `The engine is off, and it falls round the Earth at ${(s.vorb / 1000).toFixed(2)} km/s, once in 94 minutes. The Ring waits ${km(s.ringRange)} km ahead.`,
    next: (s, m) => (m.wall > 8 ? 'dock' : null),
  },
  dock: {
    enter: { commands: ['dock'], warp: 100 },
    title: 'To the Ring',
    warp: (s) => (s.dockRange > 2500 ? 100 : s.dockRange > 400 ? 25 : s.dockRange > 60 ? 10 : s.docked ? 2 : 4),   // the last three hundred metres are five minutes: here, three quarters of one. Docked, no faster: the way down would miss its daylight
    view: (s) => (s.dockRange < 700 && !s.docked ? 'from the Ring' : null),
    text(s) {
      switch (s.dockPhase) {
        case DPH.align: return 'Lining up with the hub\'s port, which turns with the Ring at 2.5° a second: the crew turns with it.';
        case DPH.close: return `Into the port, slower than a walk: ${s.dockRange.toFixed(s.dockRange < 20 ? 1 : 0)} m to go, at ${Math.abs(s.closing).toFixed(1)} m/s.`;
        case DPH.captured: return 'Caught: the latches draw the craft in.';
        case DPH.docked: return 'Docked. The craft rides the Ring now, turning with it.';
        default: return `On its small thrusters, to a point 300 m in front of the wheel's hub: ${s.dockRange > 2000 ? km(s.dockRange) + ' km' : s.dockRange.toFixed(0) + ' m'} to go.`;
      }
    },
    watch(s, m) { if (s.docked && m.dockedAt === undefined) m.dockedAt = m.wall; },
    next: (s, m) => (m.dockedAt !== undefined && m.wall > m.dockedAt + 4 ? 'aboard' : null),
  },
  aboard: {
    enter: { walk: 'hatch' },
    title: 'Aboard: the hub',
    text: () => 'Here by the axis the turning is hardly felt: everything weighs a thirtieth of what it does at home. The lifts go down to the floor, five kilometres below.',
    next: (s, m) => (m.wall > 9 ? 'floor' : null),
  },
  floor: {
    enter: { walk: 'floor' },
    title: 'The floor, 5 km from the axis',
    text: () => 'Down here the turning, once in 142 s, presses you to the floor as hard as the Earth would. The land rises ahead and behind, and meets itself ten kilometres overhead.',
    next: (s, m) => (m.wall > 15 ? 'deck' : null),
  },
  // Back aboard and let go of the port, to the hold point; and there, when it will come down by daylight, the autoland: out into
  // the wheel, onto the glide path and down it to a pad. Should the core refuse it, the deck crew lands, by its plan of least
  // propellant, and the tour goes on.
  deck: {
    enter: { walk: 'stop', view: 'chase', commands: ['dock', 'approach'], warp: 100 },
    title: (s, m) => (byDeckCrew(s) ? 'The flight deck' : !m.asked && atHold(s) ? WAIT_CAPTION[0] : landingCaption(s)[0]),
    act(s, m) {
      if (!m.asked) {
        if (atHold(s) && m.heldAt === undefined) { m.heldAt = m.wall; m.light = Math.abs(lightAt(s)) <= DAY; }   // by day as it is: on at once
        if (m.light || (m.heldAt !== undefined ? m.wall > m.heldAt + 6 && morningCome(s, MORNING) || m.wall > m.heldAt + 20 : m.wall > 40)) { m.asked = m.wall; return ['autoland']; }
      } else if (m.wall > m.asked + 1.5 && !m.crew && s.auto !== AUTO.autoland && s.deckPhase !== DECK_PH.landed) { m.crew = true; return ['deck']; }
      return [];
    },
    warp: (s, m) => (!m.asked ? (atHold(s) ? WAITING : 100) : !byDeckCrew(s) ? landingWarp(s) : s.deckPhase === DECK_PH.glide ? 5 : s.deckPhase === DECK_PH.hover || s.deckPhase === DECK_PH.descend ? 2 : s.deckPhase === DECK_PH.landed ? 1 : 100),
    view: (s) => (byDeckCrew(s) ? null : landingView(s)),
    text(s, m) {
      if (!byDeckCrew(s)) return !m.asked && atHold(s) ? WAIT_CAPTION[1] : landingCaption(s)[1];
      switch (s.deckPhase) {
        case DECK_PH.glide: return `The final burn, down onto a runway that is the inside of a wheel: ${Math.abs(s.deckAlong).toFixed(0)} m/s against the deck, the drive swivelled ${s.nozzle.toFixed(0)}° down as the weight comes on: ${s.deckG.toFixed(2)} g.`;
        case DECK_PH.hover: return `Zero-zero over the pad, ${s.deckHeight.toFixed(0)} m up, at the Ring's one g.`;
        case DECK_PH.descend: return `Down onto the pad: ${s.deckHeight.toFixed(1)} m.`;
        case DECK_PH.landed: return `On the pad. Sinking ${s.deckSink.toFixed(2)} m/s at the touch, ${Math.abs(s.deckOff).toFixed(1)} m from its centre; held down by the spin alone.`;
        case DECK_PH.wait: return 'Coasting, weightless, while the deck turns below at 221 m/s and the pad comes round.';
        default: return 'Letting go of the port, the crew flies out over the flight deck, the open sector of the band between two spokes.';
      }
    },
    watch(s, m) { if (s.deckPhase === DECK_PH.landed && m.landedAt === undefined && m.wall > 1) m.landedAt = m.wall; },
    next: (s, m) => (m.landedAt !== undefined && m.wall > m.landedAt + 11 ? 'liftoff' : null),
  },
  liftoff: {
    enter: { commands: ['takeoff'], warp: 2 },
    title: 'Off the deck',
    warp: (s) => (s.deckPhase === DECK_PH.lift || s.deckPhase === DECK_PH.climb ? 2 : 50),
    text(s) {
      if (s.deckPhase === DECK_PH.lift) return 'Straight up off the pad.';
      if (s.deckPhase === DECK_PH.climb) return 'Up and out of the wheel, shedding the floor\'s speed, and its weight with it.';
      return 'Coasting in to the hold point off the hub, to fly home from there.';
    },
    watch(s, m) { if (s.deckPhase >= DECK_PH.lift) m.seen = true; },
    next: (s, m) => (m.seen && s.deckPhase !== DECK_PH.lift && s.deckPhase !== DECK_PH.climb && s.deckPhase !== DECK_PH.coast && s.deckPhase !== DECK_PH.arrive && m.wall > 2 ? 'home' : null),
  },
  home: {
    enter: { walk: 'stop', view: 'chase', commands: ['return'], warp: 100 },
    title: 'The way home',
    warp: (s) => (s.retPhase === RET_PH.burn ? 10 : 100),
    text(s) {
      switch (s.retPhase) {
        case RET_PH.none: return 'The crew takes the craft home, from the Ring to 17C.';   // the stage's first frame, before RETURN has been given
        case RET_PH.depart: return 'The crew backs away from the Ring on the small thrusters.';
        case RET_PH.wait: return 'The Earth turns under the orbit: the crew waits for the round that passes over Dallas. Skipping ahead to it.';
        case RET_PH.burn: return `Tail first, the engine takes off ${s.dv.toFixed(0)} m/s, no more: enough for the far side of the orbit to dip into the air.`;
        default: return `Falling toward the air, half a world from home: ${km(s.alt)} km.`;
      }
    },
    // Once the plan is made, skip the wait, as RETURN pressed again does. If the skip was not taken (the
    // plan made a frame late), ask again 3 s on; never while it skips, where a second press would stop it.
    act(s, m) {
      if (s.retPhase === RET_PH.wait && !s.skipping && (m.skipAt === undefined || m.wall - m.skipAt > 3)) { m.skipAt = m.wall; return ['return']; }
      return [];
    },
    next: (s) => (s.retPhase >= RET_PH.entry ? 'entry' : null),
  },
  entry: {
    enter: { warp: 25 },
    title: 'Entry',
    text: (s) => `Into the air at ${(s.tas / 1000).toFixed(1)} km/s, ${km(s.alt)} km up, belly first. It glows: ${(s.heat / 1000).toFixed(0)} kW on each square metre of the nose. The crew banks it this way and that, to come down neither short nor long.`,
    next: (s) => (s.retPhase >= RET_PH.terminal ? 'land' : null),
  },
  land: {
    enter: { warp: 10 },
    title: 'KDFW, 17C',
    warp: (s) => (s.retPhase <= RET_PH.terminal ? (s.alt > 4000 ? 25 : 10) : s.retPhase === RET_PH.approach ? (s.alt > 200 ? 4 : 2) : 1),
    text(s) {
      if (s.retPhase <= RET_PH.terminal) return `An aeroplane again, and gliding: ${km(s.togo)} km to go, ${km(s.alt)} km up, Mach ${s.mach.toFixed(2)}.`;
      if (s.retPhase === RET_PH.approach) return `On the way down to runway 17C, where it began: ${s.tas.toFixed(0)} m/s, ${s.alt.toFixed(0)} m up.`;
      if (s.retPhase === RET_PH.flare) return 'The nose comes up, and the ground takes it.';
      return `Down ${s.tdAlong.toFixed(0)} m past the threshold, ${Math.abs(s.tdOff).toFixed(2)} m off the line, sinking ${s.tdSink.toFixed(2)} m/s.`;
    },
    next: (s) => (s.retPhase === RET_PH.stopped ? 'done' : null),
  },
  done: {
    enter: { warp: 1 },
    title: 'Home',
    text: (s) => `Stopped on 17C, ${km(s.stopAlong)} km down the runway: from the runway to the Ring and back. ${restart(s)} starts again.`,
    next: (s, m) => (m.wall > 15 ? 'end' : null),
  },
};

// Whether it is the deck crew's landing the tour is showing, the autoland having been refused.
function byDeckCrew(s) { return s.alPhase === AL_PH.none && (s.auto === AUTO.deck || s.deckPhase !== DECK_PH.none); }

// The short tour: the approach and the landing alone. It starts at the hold point off the hub's port, where there is a start
// point for that (scenes.js); without one it skips to orbit, and the autoland goes the long way.
Object.assign(STAGES, {
  port: {
    enter: { commands: ['reset', 'world-open', 'scene-port'], view: 'chase' },
    title: (s, m) => (s.ringRange > 10000 && m.wall > 1 ? 'To the Ring' : WAIT_CAPTION[0]),   // the first step's state is from before the start point
    warp: (s) => (s.ringRange < 2000 ? WAITING : 1),   // the Ring's turn seen, while the deck's morning comes round
    act(s, m) {
      if (m.wall > 1 && s.ringRange > 10000 && s.phase < 6 && !m.skipped) { m.skipped = true; return ['orbit']; }
      return [];
    },
    text: (s, m) => (s.ringRange > 10000 && m.wall > 1 ? 'On the way to the Ring.' : WAIT_CAPTION[1]),
    next: (s, m) => (m.wall > 0 && (s.ringRange < 2000 && (m.wall > 8 && morningCome(s, MORNING) || m.wall > 24) || s.phase >= 6 && s.ringRange > 10000 && s.ringRange < 50000) ? 'approach' : null),
  },
  approach: {
    enter: { commands: ['autoland'], view: 'chase' },
    title: (s) => (s.alPhase === AL_PH.none ? WAIT_CAPTION : landingCaption(s))[0],
    warp: landingWarp,
    view: landingView,
    text: (s) => (s.alPhase === AL_PH.none ? WAIT_CAPTION : landingCaption(s))[1],
    watch(s, m) {
      if (s.alPhase === AL_PH.landed && m.landedAt === undefined && m.wall > 1) m.landedAt = m.wall;
      if (s.auto === AUTO.autoland) m.flown = true;
    },
    next: (s, m) => (m.landedAt !== undefined && m.wall > m.landedAt + 14 ? 'end' : !m.flown && m.wall > 3 ? 'refused' : null),
  },
  refused: {
    enter: { warp: 1 },
    title: 'The autoland was refused',
    text: () => 'The core would not take it from here, and says why above. The whole tour (TOUR) goes on without it.',
    next: (s, m) => (m.wall > 8 ? 'end' : null),
  },
});

export const LANDING = ['port', 'approach', 'refused'];
export const ORDER = Object.keys(STAGES).filter((k) => !LANDING.includes(k));

// One step of the tour: given its stage and memory and the state, what to do this frame. Returns
// { stage, memory, commands, warp, view, walk, caption, ended }. A crash ends the tour with the reason.
export function tourStep(stage, memory, s) {
  const out = { stage, memory, commands: [], warp: null, view: null, walk: null, caption: null, ended: false };
  if (s.crashed) return { ...out, ended: true, caption: { title: 'The tour ends', text: `The craft crashed: ${restart(s)} starts again.` } };
  let st = STAGES[stage];
  if (!memory.entered) {
    memory.entered = true;
    if (memory.since === undefined) memory.since = s.wall;   // the stage's clock runs from when it was due
    const e = st.enter || {};
    out.commands.push(...(e.commands || []));
    if (e.warp) out.warp = e.warp;
    if (e.view) out.view = e.view;
    if (e.walk) out.walk = e.walk;
  }
  memory.wall = s.wall - memory.since;
  if (st.watch) st.watch(s, memory);
  if (st.act) out.commands.push(...st.act(s, memory));
  if (st.warp) { const w = st.warp(s, memory); if (w) out.warp = w; }
  if (st.view) { const v = st.view(s, memory); if (v) out.view = v; }
  out.caption = { title: typeof st.title === 'function' ? st.title(s, memory) : st.title, text: st.text(s, memory) };
  const nx = st.next(s, memory);
  if (nx === 'end') return { ...out, ended: true };
  if (nx) { out.stage = nx; out.memory = { since: s.wall }; }
  return out;
}
