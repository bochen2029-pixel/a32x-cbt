// The tour's plan, run on made-up states: every stage is reached in order, each gives the commands a
// person would press, time runs fast where nothing happens and slow where something does, and a crash or
// the end stops it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AL_PH, AL_WO } from '../src/autoland-hud.js';
import { AUTO } from '../src/core.js';
import { CUTS, DAY, LANDING, LASTS, MORNING, ORDER, RET_PH, STAGES, TURN, landingCaption, landingView, landingWarp, lightAt, morningCome, snapshot, tourStep } from '../src/tour-plan.js';
import { DECK_PH } from '../src/deck-hud.js';
import { DPH } from '../src/dock-hud.js';
import { LAND, rehearse } from './rehearsal.mjs';

const header = readFileSync(new URL('../../core/orbit_return.h', import.meta.url), 'utf8');

test('the return\'s phases are orbit_return.h\'s', () => {
  for (const [k, v] of Object.entries(RET_PH)) {
    const m = header.match(new RegExp(`OC_RET_PH_${k.toUpperCase()}\\s*=\\s*(\\d+)`));
    assert.ok(m, `OC_RET_PH_${k.toUpperCase()} in the header`);
    assert.equal(Number(m[1]), v, k);
  }
});

const base = {
  t: 0, phase: 0, auto: 1, crashed: false, onGround: true, alt: 0, tas: 0, mach: 0, qbar: 0, g: 1, vorb: 400, apo: 0, peri: 0,
  ringRange: 25000, portRange: 25000, docked: false, dockPhase: 0, dockRange: 25000, closing: 0, retPhase: 0, dv: 0, togo: 0, heat: 0,
  heatPeak: 0, load: 0, tdAlong: 0, tdSink: 0, tdOff: 0, stopAlong: 0, walking: false, wall: 0,
  deckPhase: 0, deckHeight: 0, deckG: 0, nozzle: 0, deckAlong: 0, deckSink: 0, deckOff: 0, deckVerdict: 0,
  alPhase: 0, alPad: -1, alToGo: 0, alHeight: 0, alSpeed: 0, alSink: 0, alPull: 0, alUsed: 0, alWaved: 0, open: true, sigma: 0, kPa: 0, noon: MORNING,
};

// A tour driven by a script of states; returns every step's output.
function drive(script) {
  let stage = 'runway', memory = {};
  const outs = [];
  for (const s of script) {
    const o = tourStep(stage, memory, { ...base, ...s });
    outs.push(o);
    stage = o.stage; memory = o.memory;
    if (o.ended) break;
  }
  return outs;
}

test('the stages run in the order of the loop', () => {
  assert.deepEqual(ORDER, ['runway', 'climb', 'space', 'orbit', 'dock', 'aboard', 'floor', 'deck', 'liftoff', 'home', 'entry', 'land', 'done']);
  for (const k of ORDER) assert.equal(typeof STAGES[k].next, 'function', k);
});

test('the whole loop, stage by stage, with the commands a person would give', () => {
  let w = 0;
  const at = (s) => ({ ...s, wall: (w += 1) });
  const outs = drive([
    at({ t: 0 }),                                                              // runway: reset, crew
    at({ t: 25, tas: 60 }),
    at({ t: 45, onGround: false, alt: 1600, tas: 120 }),                       // -> climb
    at({ t: 60, onGround: false, alt: 5000, mach: 1.05, qbar: 36000 }),
    at({ t: 120, onGround: false, alt: 31000, mach: 4, qbar: 900 }),           // -> space
    at({ t: 600, onGround: false, alt: 400000, phase: 5 }),
    at({ t: 760, onGround: false, alt: 500000, phase: 6, apo: 501000, peri: 500000 }),   // -> orbit
    { ...base, onGround: false, phase: 6, wall: (w += 9) },                   // 9 s later -> dock
    at({ onGround: false, phase: 6, dockRange: 20000 }),                       // dock: the command, 100x
    at({ onGround: false, phase: 6, dockRange: 1000 }),
    at({ onGround: false, phase: 6, dockRange: 100, dockPhase: DPH.close }),
    at({ onGround: false, phase: 6, dockRange: 10, dockPhase: DPH.close }),
    at({ onGround: false, phase: 6, dockRange: 0, dockPhase: DPH.docked, docked: true }),
    { ...base, onGround: false, phase: 6, docked: true, dockPhase: DPH.docked, wall: (w += 5) },   // -> aboard
    { ...base, docked: true, walking: true, wall: (w += 1) },                  // aboard: the walk at the hatch
    { ...base, docked: true, walking: true, wall: (w += 10) },                 // -> floor
    { ...base, docked: true, walking: true, wall: (w += 1) },                  // floor
    { ...base, docked: true, walking: true, wall: (w += 16) },                 // -> deck
    at({ onGround: false, auto: AUTO.dock }),                                  // deck: back aboard, let go, to the hold point: this step's state is from before them
    at({ onGround: false, auto: AUTO.approach, ringRange: 650, portRange: 3, noon: 10 }),   // there, and it is not yet time
    { ...base, onGround: false, auto: AUTO.approach, ringRange: 650, portRange: 1, noon: MORNING - 2, wall: (w += 8) },   // the light right: AUTOLAND
    at({ onGround: false, auto: AUTO.autoland, alPhase: AL_PH.capture, alHeight: 2400, deckAlong: -154, g: 0 }),
    at({ onGround: false, auto: AUTO.autoland, alPhase: AL_PH.final, alToGo: 3100, alPull: 0.4 }),
    at({ onGround: false, auto: AUTO.autoland, alPhase: AL_PH.convert, alToGo: 300, alPull: 0.75, alSpeed: 28, sigma: 0.4, kPa: 40 }),
    at({ onGround: false, auto: AUTO.autoland, alPhase: AL_PH.descend, alHeight: 6, alSink: 1.6 }),
    at({ auto: AUTO.off, alPhase: AL_PH.landed, deckPhase: DECK_PH.landed, deckSink: 0.3, deckOff: 0.9, alUsed: 1415 }),
    { ...base, auto: AUTO.off, alPhase: AL_PH.landed, deckPhase: DECK_PH.landed, wall: (w += 12) },                  // -> liftoff
    at({ onGround: false, deckPhase: DECK_PH.lift }),                          // TAKE OFF
    at({ onGround: false, deckPhase: DECK_PH.climb }),
    at({ onGround: false, deckPhase: DECK_PH.coast }),
    at({ onGround: false, deckPhase: DECK_PH.none }),                          // at the hold point -> home
    at({ onGround: false, retPhase: RET_PH.depart }),                          // home: aboard, RETURN
    at({ onGround: false, retPhase: RET_PH.wait }),                            // the plan made: skip
    at({ onGround: false, retPhase: RET_PH.wait }),                            // not twice
    at({ onGround: false, retPhase: RET_PH.burn, dv: 125 }),
    at({ onGround: false, retPhase: RET_PH.coast }),
    at({ onGround: false, retPhase: RET_PH.entry, alt: 119000, tas: 7500 }),  // -> entry
    at({ onGround: false, retPhase: RET_PH.entry, alt: 70000, tas: 6700, heat: 358000, heatPeak: 358000 }),
    at({ onGround: false, retPhase: RET_PH.terminal, alt: 25000 }),            // -> land
    at({ onGround: false, retPhase: RET_PH.approach, alt: 500 }),
    at({ onGround: false, retPhase: RET_PH.flare, alt: 10 }),
    at({ retPhase: RET_PH.rollout, tdAlong: 432, tdSink: 0.74, tdOff: -0.07 }),
    at({ retPhase: RET_PH.stopped, stopAlong: 2121 }),                         // -> done
    { ...base, retPhase: RET_PH.stopped, wall: (w += 1) },
    { ...base, retPhase: RET_PH.stopped, wall: (w += 16) },                    // -> the end
  ]);
  const stages = [...new Set(outs.map((o) => o.stage))];
  assert.deepEqual(stages, ORDER);
  assert.equal(outs.at(-1).ended, true);
  const cmds = outs.flatMap((o) => o.commands);
  assert.deepEqual(cmds, ['reset', 'world-open', 'dock', 'dock', 'approach', 'autoland', 'takeoff', 'return', 'return'],
    'reset (the crew flies from the start) and the Ring opened while it is far, DOCK, P to let go, APPROACH, AUTOLAND, TAKE OFF, RETURN, and RETURN once more to skip the wait');
  const walks = outs.map((o) => o.walk).filter(Boolean);
  assert.deepEqual(walks, ['hatch', 'floor', 'stop', 'stop']);
  // time: fast far out, slow at the capture and the touchdown
  const warpAt = (stage, i = 0) => outs.filter((o) => o.stage === stage && o.warp)[i]?.warp;
  assert.equal(outs[0].warp, 1);
  const dockWarps = outs.slice(8, 13).map((o) => o.warp);
  assert.deepEqual(dockWarps, [100, 25, 10, 4, 2]);
  assert.equal(outs[10].view, 'from the Ring', 'the last of the approach seen from the Ring');
  assert.ok(warpAt('land') >= 1);
  assert.equal(outs[41].warp, 1, 'the touchdown at one to one');
  // the autoland: the wait for morning, the coast fast, one to one from the fix to the pad, and each part of it told
  assert.equal(outs[19].warp, 12, 'the wheel turning while it waits');
  assert.match(outs[19].caption.text, /for morning on the deck/);
  assert.equal(outs[21].warp, 5, 'the coast at 5x');
  assert.match(outs[21].caption.text, /the floor going by at 154 m\/s/);
  assert.equal(outs[22].warp, 1, 'the final at one to one');
  assert.match(outs[22].caption.text, /the pad is above you/);
  assert.match(outs[23].caption.text, /40 % of the floor's, 40 kPa/);
  assert.equal(outs[25].caption.title, 'On the Ring');
  assert.match(outs[25].caption.text, /Down at 0\.30 m\/s, 0\.9 m from the middle of the pad, on 1,415 kg/);
  assert.equal(outs[27].warp, 2, 'off the deck at 2x');
  // captions say what is happening, with the numbers of the moment
  assert.match(outs[3].caption.text, /Mach 1\.05/);
  assert.match(outs[6].caption.text, /round orbit at 500 km/);
  assert.match(outs[34].caption.text, /125 m\/s/);
  assert.match(outs[37].caption.text, /358 kW/);
  assert.match(outs[41].caption.text, /432 m past the threshold/);
});

test('the autoland refused, the deck crew lands instead and the tour goes on: asked for once', () => {
  let stage = 'deck', memory = { since: 0 };
  const step = (s) => { const o = tourStep(stage, memory, { ...base, onGround: false, ...s }); stage = o.stage; memory = o.memory; return o; };
  const held = { auto: AUTO.approach, ringRange: 650, portRange: 2 };
  assert.deepEqual(step({ auto: AUTO.dock, wall: 0 }).commands, ['dock', 'approach']);
  assert.deepEqual(step({ ...held, noon: 10, wall: 2 }).commands, [], 'at the hold point, by night');
  assert.deepEqual(step({ ...held, noon: MORNING - 3, wall: 9 }).commands, ['autoland']);
  assert.deepEqual(step({ ...held, wall: 10 }).commands, [], 'a moment for it to be taken');
  assert.deepEqual(step({ ...held, wall: 11 }).commands, ['deck']);
  assert.deepEqual(step({ ...held, wall: 12 }).commands, []);
  const glide = step({ auto: AUTO.deck, deckPhase: DECK_PH.glide, deckAlong: -120, nozzle: 45, deckG: 0.4, wall: 60 });
  assert.equal(glide.warp, 5);
  assert.equal(glide.caption.title, 'The flight deck');
  assert.match(glide.caption.text, /inside of a wheel: 120 m\/s against the deck, the drive swivelled 45° down/);
  step({ auto: AUTO.off, deckPhase: DECK_PH.landed, deckSink: 0.3, deckOff: 0.9, wall: 90 });
  assert.equal(step({ auto: AUTO.off, deckPhase: DECK_PH.landed, wall: 102 }).stage, 'liftoff');
  // taken, the deck crew is never asked
  stage = 'deck'; memory = { since: 0 };
  step({ auto: AUTO.dock, wall: 0 });
  assert.deepEqual(step({ ...held, noon: 10, wall: 1 }).commands, []);
  assert.deepEqual(step({ ...held, noon: MORNING, wall: 8 }).commands, ['autoland']);
  assert.deepEqual([9, 10, 15].flatMap((wall) => step({ auto: AUTO.autoland, alPhase: AL_PH.depart, wall }).commands), []);
  // and should it never come to the hold point, it is asked for all the same
  stage = 'deck'; memory = { since: 0 };
  step({ auto: AUTO.dock, wall: 0 });
  assert.deepEqual([20, 39, 41].flatMap((wall) => step({ auto: AUTO.approach, ringRange: 900, portRange: 400, wall }).commands), ['autoland']);
});

test('the approach is watched from behind, from the cockpit and from the pad, each long enough to read what is said of it', () => {
  const seen = [];
  for (let s = 3400; s > 0; s -= 10) { const v = landingView({ ...base, alPhase: s > 763 ? AL_PH.final : AL_PH.convert, alToGo: s }); if (v !== seen.at(-1)) seen.push(v); }
  assert.deepEqual(seen, ['chase', 'cockpit', 'from the Ring', 'chase']);
  assert.ok(CUTS.behind > 763, 'behind it again before the decision point');
  // by the made-up flight, which goes down the path at the header's speeds: no more than 20 letters a second to read
  let on = null, since = 0, longest = 0;
  for (let t = 0; t < LAND.touchAt(); t += 0.1) {
    const r = rehearse(t, { sigmaAt: (h) => Math.max(0, 1 - h / 50) }), a = r.autoland;
    const c = landingCaption({ ...base, alPhase: a.phase, alToGo: a.toGo, alHeight: a.height, alSpeed: a.speed, alSink: a.sink, alPull: a.pull, sigma: r.ringAir.sigma, kPa: r.ringAir.pressure / 1000 });
    if (c[0] !== on) { if (on && on !== 'The decision point') assert.ok(longest / (t - since) < 20, `${on}: ${longest} letters in ${(t - since).toFixed(1)} s`); on = c[0]; since = t; longest = 0; }
    longest = Math.max(longest, c[1].length);
  }
  assert.equal(landingView({ ...base, alPhase: AL_PH.transfer }), null, 'and no view asked for on the way to the hold point');
  for (const p of [AL_PH.final, AL_PH.convert, AL_PH.hover, AL_PH.descend, AL_PH.landed]) assert.equal(landingWarp({ ...base, alPhase: p }), 1);
});

test('the tours ask for the autoland when it will come down in daylight, and never wait long for it', () => {
  assert.ok(morningCome({ noon: MORNING }, MORNING) && morningCome({ noon: MORNING - 8 }, MORNING) && !morningCome({ noon: MORNING + 1 }, MORNING) && !morningCome({ noon: MORNING - 30 }, MORNING));
  assert.ok(morningCome({ noon: MORNING % TURN }, MORNING), 'whichever turn of the Ring it is');
  // a turn of the Ring goes by, at the pace each waits at, within the wait allowed; and past that it is asked for whatever the light
  const held = { ...base, ringRange: 650, portRange: 2, noon: 100 };
  assert.ok(TURN / STAGES.port.warp(held, { wall: 5 }) < 24 - 8, 'the short tour');
  assert.equal(STAGES.port.next(held, { wall: 9 }), null);
  assert.equal(STAGES.port.next(held, { wall: 25 }), 'approach');
  assert.ok(TURN / STAGES.deck.warp(held, { wall: 5 }) < 20 - 6, 'the whole one');
  assert.deepEqual(STAGES.deck.act(held, { wall: 12, heldAt: 4 }), []);
  assert.deepEqual(STAGES.deck.act(held, { wall: 25, heldAt: 4 }), ['autoland']);
  // where it would come down by day as it is, the whole tour does not wait
  assert.equal(lightAt({ noon: LASTS - TURN }), 0, 'at noon');
  assert.equal(lightAt({ noon: LASTS - TURN + 20 }), -20, 'in the forenoon');
  assert.equal(lightAt({ noon: LASTS - TURN - 20 }), 20, 'in the afternoon');
  assert.deepEqual(STAGES.deck.act({ ...held, noon: LASTS - TURN + DAY - 1 }, { wall: 3 }), ['autoland']);
  assert.deepEqual(STAGES.deck.act({ ...held, noon: LASTS - TURN + DAY + 3 }, { wall: 3 }), []);
});

test('every part of the autoland has a title and words, whole at any moment, none longer than a caption holds', () => {
  const titles = new Set();
  for (const alPhase of Object.values(AL_PH)) for (const alToGo of [3400, 2000, 1000, 400, 20, 0]) for (const [alHeight, sigma] of [[4000, 0], [190, 0], [52, 0], [41, 0.3], [20, 1], [3, 1]]) for (const g of [0, 0.6]) {
    const [title, text] = landingCaption({ ...base, alPhase, alToGo, alHeight, sigma, kPa: 101.3 * sigma, g, alPull: 0.5, alSpeed: 40, alWaved: AL_WO.line });
    titles.add(title);
    assert.ok(title.length > 3 && text.length > 5 && text.length < 260, `${title}: ${text.length}`);
    assert.doesNotMatch(text, /undefined|NaN|Infinity|-0/);
  }
  assert.ok(titles.size >= 12, [...titles].join(', '));
});

test('the short tour: the hub, the approach, the pad, and it ends; refused, it says so', () => {
  assert.deepEqual(LANDING, ['port', 'approach', 'refused']);
  for (const k of LANDING) assert.equal(typeof STAGES[k].next, 'function', k);
  const run = (script) => { let stage = 'port', memory = {}; const outs = []; for (const s of script) { const o = tourStep(stage, memory, { ...base, onGround: false, ...s }); outs.push(o); stage = o.stage; memory = o.memory; if (o.ended) break; } return outs; };
  const outs = run([
    { t: 900, ringRange: 7e6, wall: 0 }, { ringRange: 650, wall: 1 }, { ringRange: 650, wall: 10 },
    { ringRange: 650, auto: AUTO.approach, wall: 10.1 }, { ringRange: 700, auto: AUTO.autoland, alPhase: AL_PH.depart, wall: 11 },
    { auto: AUTO.autoland, alPhase: AL_PH.capture, alHeight: 3000, wall: 20 }, { auto: AUTO.autoland, alPhase: AL_PH.final, alToGo: 2000, wall: 50 },
    { auto: AUTO.off, alPhase: AL_PH.landed, wall: 120 }, { auto: AUTO.off, alPhase: AL_PH.landed, wall: 135 },
  ]);
  assert.deepEqual(outs.flatMap((o) => o.commands), ['reset', 'world-open', 'scene-port', 'autoland']);
  assert.equal(outs[6].view, 'cockpit');
  assert.equal(outs.at(-1).ended, true);
  // no start point at the hub: up to orbit first, by the skip, and the autoland from there
  const far = run([{ ringRange: 7e6, wall: 0 }, { ringRange: 7e6, wall: 2 }, { ringRange: 7e6, wall: 3 }, { ringRange: 25000, phase: 6, wall: 6 }, { ringRange: 25000, phase: 6, wall: 7 }]);
  assert.deepEqual(far.flatMap((o) => o.commands), ['reset', 'world-open', 'scene-port', 'orbit', 'autoland']);
  const no = run([{ ringRange: 650, wall: 0 }, { ringRange: 650, wall: 10 }, { ringRange: 650, wall: 11, auto: AUTO.approach }, { ringRange: 650, wall: 15, auto: AUTO.approach }, { wall: 16 }, { wall: 26 }]);
  assert.equal(no.at(-2).caption.title, 'The autoland was refused');
  assert.equal(no.at(-1).ended, true);
});

test('what the tour reads of the autoland is the page\'s blocks\' own', () => {
  const core = { s: { ...base }, autoland: { phase: 4, pad: 1, toGo: 1300, height: 88, speed: 56, sink: 2.9, pull: 0.55, propUsed: 612, waved: 0 }, ringAir: { open: 1, sigma: 0.25, pressure: 25331 } };
  const s = snapshot(core, false, 3);
  assert.deepEqual([s.alPhase, s.alPad, s.alToGo, s.alHeight, s.alSpeed, s.alSink, s.alPull, s.alUsed, s.open, s.sigma, s.kPa], [4, 1, 1300, 88, 56, 2.9, 0.55, 612, true, 0.25, 25.331]);
  assert.equal(snapshot({ s: { ...base } }, false, 0).alPhase, 0, 'a core without the part');
});

test('if the start leaves no crew flying, the tour asks for it, once: CREW toggles', () => {
  const outs = drive([{ t: 0, wall: 0 }, { t: 0, auto: 0, wall: 1 }, { t: 0, auto: 0, wall: 2 }, { t: 1, auto: 1, wall: 3 }]);
  assert.deepEqual(outs.flatMap((o) => o.commands), ['reset', 'world-open', 'crew']);
});

test('the skip of the wait is asked again if it was not taken, and never while it is skipping', () => {
  const home = (s, wall) => ({ ...s, onGround: false, retPhase: RET_PH.wait, wall });
  let stage = 'home', memory = { since: 0 };
  const step = (s) => { const o = tourStep(stage, memory, { ...base, ...s }); stage = o.stage; memory = o.memory; return o.commands; };
  assert.deepEqual(step(home({}, 0)), ['return', 'return'], 'RETURN on the way in, and the skip at once');
  assert.deepEqual(step(home({}, 1)), [], 'not again within 3 s');
  assert.deepEqual(step(home({}, 4)), ['return'], 'not taken: asked again');
  assert.deepEqual(step(home({ skipping: true }, 9)), [], 'skipping: never a second press, which would stop it');
});

test('a crash ends the tour and says so', () => {
  const outs = drive([{ t: 0 }, { t: 50, crashed: true, wall: 1 }]);
  assert.equal(outs.at(-1).ended, true);
  assert.match(outs.at(-1).caption.text, /crashed: Backspace starts again/);
  // a phone has no Backspace: the captions name its button
  assert.match(drive([{ t: 0, touch: true }, { t: 50, crashed: true, wall: 1, touch: true }]).at(-1).caption.text, /crashed: RESTART starts again/);
  assert.match(STAGES.done.text({ ...base, stopAlong: 2121, touch: true }), /RESTART starts again\.$/);
});

test('started anywhere, the tour starts on the runway: its reset first, and the captions the runway\'s', () => {
  // started in orbit: the first step's state is from before the reset it gives, high and fast; the runway's
  // next stage must wait for the state after it (2026-11-21's play-test: the tour went straight on to the
  // climb, "Mach 0.00 at 0.0 km", with the craft parked on the runway, and at twice the time)
  const outs = drive([
    { onGround: false, alt: 500000, t: 2000, tas: 7600, phase: 6, wall: 0 },
    { t: 0, wall: 0.02 },
    { t: 5, wall: 1 },
  ]);
  assert.deepEqual(outs.map((o) => o.stage), ['runway', 'runway', 'runway']);
  assert.deepEqual(outs[0].commands, ['reset', 'world-open']);
  assert.equal(outs[0].warp, 1);
  for (const o of outs) assert.match(o.caption.text, /^Sixty tonnes/);
});

test('the climb remembers Mach 1 and the most dynamic pressure', () => {
  let stage = 'climb', memory = {};
  const outs = [];
  for (const s of [
    { onGround: false, alt: 4000, mach: 0.9, qbar: 36600, wall: 1 },
    { onGround: false, alt: 7000, mach: 1.01, qbar: 30000, wall: 2 },
    { onGround: false, alt: 12000, mach: 1.6, qbar: 20000, wall: 3 },
  ]) {
    const o = tourStep(stage, memory, { ...base, ...s });
    outs.push(o);
    stage = o.stage; memory = o.memory;
  }
  const last = outs.at(-1).caption.text;
  assert.match(last, /through the speed of sound at 7\.0 km/);
  assert.match(last, /3\.7 tonnes on a square metre, is behind it/);   // 36.6 kPa
});

test('the way out and the way home are told to somebody who has never flown: no unit or name that wants explaining', () => {
  const told = ORDER.filter((k) => k !== 'deck').flatMap((k) => [
    {}, { t: 25, tas: 60 }, { onGround: false, alt: 9000, mach: 1.2, qbar: 20000, vorb: 1400, retPhase: RET_PH.burn, dv: 125 }, { onGround: false, dockPhase: DPH.close, dockRange: 120, closing: 1, retPhase: RET_PH.wait },
    { onGround: false, dockPhase: DPH.captured, retPhase: RET_PH.entry, tas: 7500, alt: 80000, heat: 358000 }, { onGround: false, retPhase: RET_PH.approach, alt: 500, tas: 110 }, { retPhase: RET_PH.flare },
  ].map((x) => [k, STAGES[k].text({ ...base, ...x }, { wall: 1, qMax: 36600, mach1: 7000 })]));
  for (const [k, text] of told) {
    assert.doesNotMatch(text, /kPa|kW\/m|specific impulse|explicit guidance|dynamic pressure|drogue|probe|\b090\b|undefined|NaN/, `${k}: ${text}`);
    assert.ok(text.length < 230, `${k}: ${text.length} letters`);
  }
  assert.ok(told.length > 60);
});

test('what only waits goes by quickly: the crew\'s count at the brakes, the last of the docking, the glide home', () => {
  const warp = (stage, x) => STAGES[stage].warp({ ...base, ...x }, {});
  assert.deepEqual([0, 2, 10, 18, 40].map((t) => warp('runway', { t })), [1, 1, 2, 1, 1], 'and the brakes go at one to one');
  // 300 m to the port at 1 m/s and then slower (orbit_dock.h) are 290 s of flight; watched, under a minute
  assert.deepEqual([290, 100, 59, 5].map((dockRange) => warp('dock', { dockRange })), [10, 10, 4, 4]);
  assert.deepEqual([[RET_PH.terminal, 25000], [RET_PH.terminal, 3000], [RET_PH.approach, 600], [RET_PH.approach, 100], [RET_PH.flare, 10]].map(([retPhase, alt]) => warp('land', { retPhase, alt })), [25, 10, 4, 2, 1]);
});

test('the way home\'s first frame, before RETURN has been given, says what comes and not that it is falling', () => {
  assert.equal(STAGES.home.text({ ...base, retPhase: RET_PH.none, alt: 499000 }), 'The crew takes the craft home, from the Ring to 17C.');
  assert.match(STAGES.home.text({ ...base, retPhase: RET_PH.coast, alt: 300000 }), /^Falling toward the air/);
});
