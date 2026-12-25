// Flying by hand inside the Ring, on the page (ring-fly.js): the eye behind the nose by the floor's up, whatever way the nose
// points, over the floor and off the walls and their terraces; the marker the way over the floor; the words and the readouts; and
// the throttle's keys, which ask for nothing once let go. The last tests fly the real core as the page does, with the keys, and need
// it as WebAssembly. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUTO, Core, RING, SAS } from '../src/core.js';
import { DECK_OUT } from '../src/deck-hud.js';
import { add, bodyAxes, cross, dot, length, scale, sub, unit } from '../src/frames.js';
import { RING_AIR_OUT, WORLD } from '../src/ring-air.js';
import { STEPS, STEP_M, STEP_W, LAND } from '../src/ring-land.js';
import { MIDDLE, SPRING, floorEye, floorLines, floorOf, floorStatus, flownInside, goingOver, headingOver, inBand, leftHovering, leverBack, leverForWings, ownWay } from '../src/ring-fly.js';
import { GUARD_OUT } from '../src/guard-hud.js';
import { SCENE } from '../src/scenes-cards.js';

const D2R = Math.PI / 180, near = (a, b, eps, what) => assert.ok(Math.abs(a - b) <= eps, `${what}: ${a} against ${b}`);
const dice = (seed) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

// A Ring anywhere, turned anyhow, and a craft over its floor: angle round it, c along the axis, h up.
function placed(rand, { angle, c, h }) {
  const axis = unit([rand() - 0.5, rand() - 0.5, rand() - 0.5]), ref = unit(cross(axis, [0.3, 0.5, 0.8])), z = cross(ref, axis), o = [rand() * 4e5, rand() * 4e5, rand() * 4e5];
  const out = add(scale(ref, Math.sin(angle)), scale(z, Math.cos(angle)));
  const P = add(o, add(scale(out, RING.floor - h), scale(axis, c)));
  return { P, out, s: { ringE: o[0], ringN: o[1], ringU: o[2], ringAxE: axis[0], ringAxN: axis[1], ringAxU: axis[2], ringRange: length(sub(P, o)), auto: AUTO.off, sas: SAS.hold, crashed: 0, airLaw: 1, throttle: 0.1 } };
}

test('the floor under the craft, wherever the Ring is and however it lies: height, side, and the three ways', () => {
  const rand = dice(7);
  for (let i = 0; i < 200; i++) {
    const at = { angle: rand() * 7, c: (rand() - 0.5) * 900, h: rand() * 370 }, { s, P, out } = placed(rand, at), f = floorOf(s, P);
    near(f.h, at.h, 1e-6, 'height'); near(f.c, at.c, 1e-6, 'side');
    near(dot(f.up, out), -1, 1e-9, 'up is the way to the axis');
    near(dot(f.spin, cross(f.axis, out)), 1, 1e-9, 'the floor moves the way the Ring turns');
    assert.ok(inBand(f));
    const v = goingOver(f, { along: -99, across: 3, vertical: 2 });
    near(dot(v, f.spin), -99, 1e-9, 'along'); near(dot(v, f.axis), 3, 1e-9, 'across'); near(dot(v, f.up), 2, 1e-9, 'up');
  }
});

test('the eye is behind the nose and over it, its up the floor\'s, whichever way the nose points; and stays off the floor, the walls and their terraces', () => {
  const rand = dice(11);
  for (let i = 0; i < 2000; i++) {
    const at = { angle: rand() * 7, c: (rand() - 0.5) * 880, h: 3 + rand() * rand() * 370 }, { s, P } = placed(rand, at), f = floorOf(s, P), heading = rand() * 7;
    const nose = add(scale(f.spin, Math.cos(heading)), scale(f.axis, Math.sin(heading)));
    near(Math.cos(headingOver(f, nose) - heading), 1, 1e-9, 'heading');
    const level = floorEye(s, P, heading, { az: 0, el: 0.2, dist: 70 }), to = sub(level.target, level.eye);
    near(dot(level.up, f.up), 1, 1e-9, 'up');
    // well clear of the walls the eye is straight behind and looks the nose's way: a push along the nose goes into the picture,
    // and one to the right goes right
    if (Math.abs(at.c) < 330) {
      assert.ok(dot(unit(sub(to, scale(f.up, dot(to, f.up)))), nose) > 0.999, 'it looks the way the nose points');
      assert.ok(dot(cross(to, level.up), cross(nose, f.up)) > 0, 'and right is right');
      assert.ok(dot(sub(level.eye, P), nose) < -60, 'from behind');
    }
    const look = { az: (rand() - 0.5) * 7, el: -1.2 + rand() * 2.6, dist: 25 + rand() * 300 }, e = floorOf(s, floorEye(s, P, heading, look).eye);
    if (e.h > RING.floor - RING.rim) continue;
    const side = Math.abs(e.c), step = Math.max(0, Math.min(STEPS, Math.ceil((side - LAND) / STEP_W))) * STEP_M;
    assert.ok(e.h > step + 1 && side < RING.width / 2 - 30, `the eye ${e.h.toFixed(1)} m up, ${side.toFixed(1)} m out, where the terrace is ${step} m`);
  }
  // the nose straight up or down says nothing of a heading: the last one stands
  const { s, P } = placed(rand, { angle: 1, c: 0, h: 50 }), f = floorOf(s, P);
  assert.equal(headingOver(f, f.up, 1.25), 1.25);
});

test('who is flying inside: a person in the hold or on the deck in either world, on the wings in the open one; never a crew', () => {
  const rand = dice(3), { s, P } = placed(rand, { angle: 2, c: 10, h: 25 }), f = floorOf(s, P), d = { onDeck: 0, along: -90, across: 0 }, open = { open: 1 }, roofed = { open: 0 };
  assert.ok(flownInside(s, d, open, f) && !flownInside(s, d, roofed, f));
  assert.ok(flownInside({ ...s, sas: SAS.deck }, d, roofed, f) && flownInside(s, { ...d, onDeck: 1 }, roofed, f));
  assert.ok(!flownInside({ ...s, auto: AUTO.deck }, d, open, f) && !flownInside({ ...s, crashed: 1 }, d, open, f) && !flownInside(s, d, open, f, true));
  const high = placed(rand, { angle: 2, c: 10, h: 900 });
  assert.ok(!flownInside(high.s, d, open, floorOf(high.s, high.P)));
  assert.ok(ownWay(s, d) && !ownWay({ ...s, sas: SAS.deck }, d) && ownWay({ ...s, sas: SAS.deck }, { onDeck: 1, along: -30, across: 0 }) && !ownWay({ ...s, sas: SAS.deck }, { onDeck: 1, along: 0, across: 0 }));
});

test('the throttle\'s keys and the screen\'s lever spring back in the hold; a real lever, an approach and what else set it do not', () => {
  const lever = (by, at, held = false) => ({ hands: { throttle: at }, throttleBy: by, throttleHeld: held, throttleWas: at });
  for (const by of ['keys', 'screen']) {
    const i = lever(by, 1);
    let n = 0;
    while (leverBack(i, 0.05)) n++;
    assert.equal(i.hands.throttle, MIDDLE);
    assert.equal(i.throttleWas, MIDDLE, 'not taken for another hand\'s');
    near(n * 0.05, MIDDLE / SPRING, 0.051, `${by}: the seconds it takes`);
    assert.ok(!leverBack(lever(by, 1, true), 0.05), 'held, it is the pilot\'s');
    assert.ok(!leverBack(lever(by, 0.3), 0.05, { approach: true }), 'on an approach it sets the sink');
  }
  assert.ok(!leverBack(lever('lever', 0.9), 0.05) && !leverBack(lever('lever', 0), 0.05, { onDeck: true }), 'a real lever is where it stands');
  assert.ok(!leverBack(lever(null, 0.9), 0.05), 'set by the page, it means it');
  assert.ok(leverBack(lever(null, 0), 0.05, { onDeck: true }), 'on the deck, shut, it goes to the middle: from there = lifts off at once');
  // off the hold at speed: the drive as it stands, not half of it
  const hands = { throttle: 0.5 }, s = { auto: AUTO.off, sas: SAS.deck, ringRange: 5000, throttle: 0.17 };
  assert.ok(leverForWings(s, { onDeck: 0 }, hands) && hands.throttle === 0.17);
  for (const [t, e] of [[{ ...s, sas: SAS.hold }, { onDeck: 0 }], [{ ...s, auto: AUTO.deck }, { onDeck: 0 }], [s, { onDeck: 1 }], [{ ...s, ringRange: 9000 }, { onDeck: 0 }]]) assert.ok(!leverForWings(t, e, { throttle: 0.5 }));
});

test('the words: on the wheels, on the wings and adrift, by the floor, one thing to do at a time, and none wider than the page', () => {
  const s = { airLaw: 1, throttle: 0.1, sas: SAS.hold }, ra = { inside: 1, sigma: 0.97, pitch: 4.24, bank: -3.6, wind: 0 };
  const wings = (o, a = ra) => floorStatus(s, { onDeck: 0, along: -99, across: 0, vertical: 0.3, height: 26.4, c: -1, ...o }, a);
  assert.equal(wings({}).line, 'HAND · ON THE WINGS IN THE RING · 26 m over the floor · 99 m/s');
  assert.match(wings({}).hint, /A D bank.*6: the hover/);
  assert.match(wings({ along: -60 }).hint, /needs 75 m\/s against the spin/);
  assert.match(wings({ along: 99 }).hint, /against the spin/, 'with the spin it is heavy, and the wing does not carry it');
  assert.match(wings({ height: 42 }).hint, /W: lower/);
  assert.match(wings({ height: 6, vertical: -3 }).hint, /S: nose up/);
  assert.match(wings({ height: 120, vertical: -3.2 }, { ...ra, inside: 0 }).line, /INSIDE THE RING · 120 m over the floor · -3\.2 m\/s/);
  const wheels = (o, more = {}) => floorStatus({ ...s, ...more }, { onDeck: 1, along: -40, across: 0, vertical: 0, height: 2.95, c: 0, ...o }, ra);
  assert.match(wheels({}).line, /ON ITS WHEELS · 40 m\/s/);
  assert.match(wheels({}).hint, /at 80 m\/s, S lifts/);
  assert.match(wheels({ along: -85 }).hint, /hold S/);
  assert.match(wheels({ along: 40 }).hint, /turn against the spin/);
  assert.match(wheels({}, { throttle: 0 }).hint, /B: brakes/);
  const lines = floorLines(s, { onDeck: 0, along: -99, across: 3, vertical: -0.04, height: 26.4, c: -480 }, { ...ra, wind: 3, windAlong: 9, windAcross: 12 });
  assert.match(lines[0], /26\.4 m under it   \+0\.0 m\/s   99 m\/s against the spin   480 m from the middle/);
  assert.match(lines[1], /pitch \+4\.2°  bank -3\.6° over the floor   the air 97 %/);
  assert.match(lines[2], /wind 15 m\/s/);
  for (const l of [...lines, ...floorLines(s, { onDeck: 0, along: 135, across: 3, vertical: -10.4, height: 326.4, c: -480 }, ra)]) assert.ok(l.length <= 88, l);
  for (const l of floorLines(s, { onDeck: 0, along: 135, across: 3, vertical: -10.4, height: 326.4, c: -480 }, ra, true)) assert.ok(l.length <= 30, l);
  assert.deepEqual(floorLines(s, { onDeck: 1 }, ra), [], 'on the deck its own lines have it');
});

// ---- with the real core, as the page flies it -----------------------------------------------------------------------

const built = resolve(process.env.ORBIT_CORE || join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'build-wasm', 'orbit_core.js'));
const noCore = !existsSync(built) && `no module at ${built}: build it first`;

// On pad 2 in the open Ring, and the throttle's keys as input.js reads them, the page's features after it: a frame is 1/50 s.
async function onThePad() {
  const core = new Core(await createRequire(import.meta.url)(built)());
  core.reset();
  core.addBlock('ringAir', '_oc_ring_air_out', '_oc_ring_air_out_len', RING_AIR_OUT);
  core.addBlock('deck', '_oc_deck_out', '_oc_deck_out_len', DECK_OUT);
  core.m._oc_world(WORLD.open);
  assert.equal(core.m._oc_scene(SCENE.deck), 1);
  if (core.read() && core.ringAir.open !== 1) core.m._oc_world(WORLD.open);
  core.auto(AUTO.off);
  core.sas(SAS.deck);
  const input = { hands: { pitch: 0, roll: 0, yaw: 0, throttle: 0, tx: 0, ty: 0, tz: 0, gear: true, brake: 0 }, throttleBy: null, throttleHeld: false, throttleWas: 0 };
  const fly = (seconds, rate = 0, stick = {}) => {
    for (let i = 0; i < seconds * 50; i++) {
      Object.assign(input.hands, { pitch: 0, roll: 0, yaw: 0 }, stick);
      if (rate !== 0) { input.hands.throttle = Math.min(1, Math.max(0, input.hands.throttle + rate * 0.02)); input.throttleBy = 'keys'; }
      input.throttleHeld = rate !== 0;
      core.controls(input.hands);
      core.step(1);
      leverBack(input, 0.02, { onDeck: core.deck.onDeck > 0.5 });
    }
    return core.deck;
  };
  return { core, input, fly };
}

test('= held for a second lifts the craft off its pad, and let go it hovers there; − sets it down again', { skip: noCore }, async () => {
  const { core, fly } = await onThePad();
  fly(1);
  assert.equal(core.deck.onDeck, 1, 'nothing asked, it stays down');
  fly(1.2, 0.6);
  assert.equal(core.deck.onDeck, 0, 'off the pad');
  fly(8);
  const h = core.deck.height;
  assert.ok(h > 6 && h < 30, `hovering at ${h} m`);
  fly(60);
  near(core.deck.height, h, 0.1, 'and a minute on, no hand on it');
  assert.equal(core.s.crashed, 0);
  for (let i = 0; i < 40 && core.deck.onDeck < 0.5; i++) fly(1, -0.6);
  assert.equal(core.deck.onDeck, 1);
  assert.ok(core.deck.tdSink < 0.5, `down at ${core.deck.tdSink} m/s`);
});

test('W flies it the way its nose points and D to its right, in the picture the eye makes of it', { skip: noCore }, async () => {
  for (const turn of [0, 4, 11]) {   // the nose as it lay, and turned aside, and right about; each from a full tank, for a hover empties it in three minutes and a half
    const { core, fly } = await onThePad();
    fly(1); fly(1.2, 0.6); fly(6);
    assert.equal(core.deck.onDeck, 0);
    fly(turn, 0, { yaw: 1 }); fly(3);
    const nose = () => bodyAxes([core.s.qw, core.s.qx, core.s.qy, core.s.qz]).fwd, P = () => [core.s.siteE, core.s.siteN, core.s.siteU];
    for (const [stick, way] of [[{ pitch: -1 }, 'ahead'], [{ roll: 1 }, 'right'], [{ pitch: 1 }, 'back'], [{ roll: -1 }, 'left']]) {
      fly(3, 0, stick);
      const f = floorOf(core.s, P()), v = goingOver(f, core.deck), eye = floorEye(core.s, P(), headingOver(f, nose()), { az: 0, el: 0.2, dist: 70 });
      const to = sub(eye.target, eye.eye), ahead = unit(sub(to, scale(f.up, dot(to, f.up)))), right = cross(ahead, f.up);
      const got = [dot(v, ahead), dot(v, right)], want = { ahead: [1, 0], right: [0, 1], back: [-1, 0], left: [0, -1] }[way], speed = length(v);
      assert.ok(speed > 3 && (got[0] * want[0] + got[1] * want[1]) / speed > 0.97, `${way}: ${got.map((x) => x.toFixed(1))} m/s into the picture and to its right, turned ${turn} s`);
      fly(14);
      assert.ok(length(goingOver(f, core.deck)) < 0.3, 'let go, it stops');
    }
    assert.equal(core.s.crashed, 0);
  }
});

test('given back by the guard in a hover, the lever is in its middle; given back otherwise, it is left alone', () => {
  const s = { auto: AUTO.off, crashed: 0 };
  assert.ok(leftHovering({ flown: true, sas: SAS.hold }, { flown: false, sas: SAS.deck }, s));
  assert.ok(!leftHovering({ flown: true, sas: SAS.deck }, { flown: false, sas: SAS.deck }, s), 'in the hold already, the pilot\'s lever is the pilot\'s');
  assert.ok(!leftHovering({ flown: true, sas: SAS.hold }, { flown: false, sas: SAS.hold }, s), 'on the wings');
  assert.ok(!leftHovering({ flown: false, sas: SAS.hold }, { flown: false, sas: SAS.deck }, s), 'the pilot asked for the hold');
  assert.ok(!leftHovering({ flown: true, sas: SAS.hold }, { flown: true, sas: SAS.deck }, s), 'it still has it');
  assert.ok(!leftHovering({ flown: true, sas: SAS.hold }, { flown: false, sas: SAS.deck }, { ...s, crashed: 1 }) && !leftHovering({ flown: true, sas: SAS.hold }, { flown: false, sas: SAS.deck }, { ...s, auto: AUTO.deck }));
});

test('off the hover with the drive shut, the guard catches the craft over the floor, and the page leaves it hovering', { skip: noCore }, async () => {
  const { core, input, fly } = await onThePad();
  core.addBlock('guard', '_oc_guard_out', '_oc_guard_out_len', GUARD_OUT);
  core.m._oc_guard(1);
  fly(1); fly(1.2, 0.6); fly(8);
  assert.equal(core.deck.onDeck, 0);
  core.sas(SAS.hold);
  let was = { flown: false, sas: SAS.hold }, caught = 0, left = 0;
  for (let i = 0; i < 50 * 40; i++) {
    if (Math.round(core.s.sas) !== SAS.deck) input.hands.throttle = 0;
    core.controls(input.hands);
    core.step(1);
    const now = { flown: core.guard.flying > 0.5, sas: Math.round(core.s.sas) };
    caught += now.flown && !was.flown;
    if (leftHovering(was, now, core.s)) { input.hands.throttle = MIDDLE; left++; }
    was = now;
  }
  assert.equal(core.s.crashed, 0);
  assert.ok(caught >= 1 && left === 1, `caught ${caught} times, left hovering ${left}`);
  assert.ok(core.deck.height > 6 && Math.abs(core.deck.vertical) < 0.1 && Math.round(core.s.sas) === SAS.deck, `${core.deck.height} m up, ${core.deck.vertical} m/s`);
});
