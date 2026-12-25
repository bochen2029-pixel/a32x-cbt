// What the page's part of the sound (sound.js) listens to, and what it makes of it: the page stood in for (sound-stand.mjs), the
// core's own flight, and a stand-in for Web Audio that remembers what it was told. Which moment is played when, and once; from
// which side things come; that the ear of a camera over the craft hears the craft come into the air; that a mute, a hidden page, a
// broken readout and a fault each do what they should and nothing more. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENE } from '../src/scenes-cards.js';
import { SHARED } from '../src/sound-engine.js';
import { LAND_PLAN } from '../src/sound-land.js';
import { MIX_KEYS } from '../src/sound-mix.js';
import { BELLS, bellArc } from '../src/sound-ring.js';
import { WalkCore } from '../src/walk-core.js';
import { reach, voice } from './fake-audio.mjs';
import { AUTO, DECK_PH, WORLD, add, cross, dot, ringPlace, scale, skip, stand, sub, unit } from './sound-stand.mjs';

const names = (L, name) => L.events.filter((e) => e.name === name);
const finite = (L) => L.sent.every(([, v, t]) => Number.isFinite(v) && Number.isFinite(t));
const gate = (L, key) => reach(voice(L.ctx.sound.engine, key), L.ac.destination);
const start = (L, scene, world) => {   // from the runway, where a world may be chosen (not from the deck of the other)
  L.core.m._oc_scene(SCENE.runway);
  L.core.m._oc_world(world);
  assert.equal(L.core.m._oc_scene(scene), 1);
  L.core.read();
  assert.equal(L.core.ringAir.open > 0.5, world === WORLD.open);
};
const on = (L, place, heading = 0) => {   // someone walking there
  const core = new WalkCore(L.core.m), look = { heading, pitch: 0 };
  core.reset(place);
  L.ctx.walk = { v: { on: true, core, look, warp: 1 } };
  return core;
};

test('the flight\'s moments are each played once, as they happen: the drive lit and the wheels up, the wheels down on the runway, the port', { skip }, async () => {
  const L = await stand({ view: 'cockpit' });
  L.watch('ignition', 'shutdown', 'gear', 'touchdown', 'crash', 'pad', 'capture');
  L.fly(70);   // from the brakes to well into the climb
  assert.deepEqual(L.events.map((e) => e.name), ['ignition', 'gear'], 'a take-off');
  assert.equal(L.events[1].args[0], false, 'the wheels go up');
  L.events.length = 0;
  start(L, SCENE.final, WORLD.roofed);
  L.core.auto(AUTO.return);
  L.until((s) => s.alt < 14, 5);
  L.fly(12);
  assert.ok(names(L, 'touchdown').length >= 1 && names(L, 'touchdown')[0].args[1] > 0.5, 'the wheels meet the runway, and chirp');
  assert.equal(names(L, 'crash').length + names(L, 'pad').length, 0);
  const D = await stand({ view: 'cockpit' });
  D.orbit();
  D.core.auto(AUTO.dock);
  D.until(() => D.core.dock.phase === 3 && D.core.dock.gap < 0.6 && D.core.dock.gap > -1, 5);
  D.watch('capture', 'seated', 'release', 'contact', 'crash');
  D.fly(25);
  assert.deepEqual(D.events.map((e) => e.name), ['capture', 'contact', 'seated'], 'at the port: the latches, with the soft contact that goes with them, and then home');
  assert.equal(D.events[0].at, D.events[1].at);
  D.after = (core) => { core.s.crashed = 1; };
  D.fly(1);
  assert.equal(names(D, 'crash').length, 1);
});

test('over the Ring\'s deck: the gear on the plating once, and in the open Ring the roar comes with the plume into the air though the chase view looks down from over it', { skip }, async () => {
  for (const world of [WORLD.roofed, WORLD.open]) {
    const L = await stand({ view: 'chase' });
    L.orbit();
    L.core.m._oc_world(world);
    L.core.auto(AUTO.deck);
    const d = L.core.deck;
    L.until(() => d.phase >= DECK_PH.glide && d.height < 75, 5);
    L.watch('pad', 'swivelStop', 'touchdown', 'shutdown');
    let first = NaN;
    for (let k = 0; k < 90 * 60 && !(d.onDeck > 0.5 && L.core.s.throttle < 0.003); k++) {
      L.frame();
      const m = L.ctx.sound.targets;
      if (Number.isNaN(first) && m.out * (m.roar + m.wash) > 0) first = d.height;
    }
    L.fly(1);
    assert.ok(d.onDeck > 0.5 && !(L.core.s.crashed > 0));
    assert.equal(names(L, 'pad').length, 1); assert.equal(names(L, 'touchdown').length, 0); assert.equal(names(L, 'shutdown').length, 1);
    if (world === WORLD.open) assert.ok(first > 45 && first < 55, `first heard outside with the craft ${first.toFixed(1)} m up`);
    else assert.ok(Number.isNaN(first), `heard outside in the vacuum, ${first} m up`);
  }
});

test('the drive is heard from where it is, and what stands on the Ring\'s floor from its own side, from a camera and on foot', { skip }, async () => {
  const L = await stand({ view: 'chase' });
  L.until((s) => s.t > 20, 10);
  const beside = (side) => (s, axes, P, up) => { const eye = add(P, scale([1, 0, 0], side * -70)); return { eye, target: add(eye, [0, 1, 0]), up }; };   // 70 m west of it or east, looking north
  L.eye = beside(1); L.fly(0.1); assert.ok(L.ctx.sound.targets.outX > 0.9, 'to the east, on the right');
  L.eye = beside(-1); L.fly(0.1); assert.ok(L.ctx.sound.targets.outX < -0.9);

  start(L, SCENE.deck, WORLD.open);
  const fall = LAND_PLAN.falls.find((f) => f.c > 300 && LAND_PLAN.falls.every((g) => g === f || Math.abs(g.s - f.s) > 700 || g.c < 0)), c = fall.c - 140;
  // spinward ahead, the axis is on the right: so is the fall
  const looking = (way) => (s) => { const q = ringPlace(s, fall.s, c, 4); return { eye: q.p, target: add(q.p, scale(q.spinward, way)), up: q.up }; };
  const pan = () => { L.ctx.sound.engine.ac.currentTime += 1; L.fly(0.05); return L.ctx.sound.targets.fallsPan; };
  L.eye = looking(1); assert.ok(pan() > 0.3, 'from a camera facing spinward');
  L.eye = looking(-1); assert.ok(pan() < -0.3, 'and the other way');
  const walk = on(L, 2);
  walk.put(fall.s, c);
  const look = L.ctx.walk.v.look;
  look.heading = 0; assert.ok(pan() > 0.3, 'on foot, facing spinward');
  look.heading = Math.PI; assert.ok(pan() < -0.3, 'and turned round');
});

test('the bells tell the Ring\'s time: each as the Sun stands over its spoke\'s foot, once a turn, and from its own side', { skip }, async () => {
  const L = await stand({ view: 'chase' });
  start(L, SCENE.deck, WORLD.open);
  L.watch('bell');
  L.eye = (s) => { const q = ringPlace(s, 2618, 0, 4); return { eye: q.p, target: add(q.p, q.axis), up: q.up }; };   // on the deck, looking along the axis: the band runs off to both sides
  const seen = [], sides = new Set();
  for (let k = 0; k < 1450; k++) {   // a turn and a little, a tenth of a second at a time
    const n = L.events.length;
    L.frame(0.1);
    for (const e of L.events.slice(n)) {
      const s = L.core.s, k_ = BELLS.findIndex((b) => Math.abs(b.hz / BELLS[0].hz - e.args[0]) < 1e-9), q = ringPlace(s, bellArc(k_), -150, 0), sun = [s.sunE, s.sunN, s.sunU];
      const flat = unit(sub(sun, scale(q.axis, dot(sun, q.axis)))), view = L.ctx.camera.matrixWorldInverse.elements, way = unit(sub(q.p, L.ctx.cam));
      const x = view[0] * way[0] + view[4] * way[2] - view[8] * way[1];   // to the camera's right
      seen.push(k_);
      assert.ok(dot(flat, q.up) > Math.cos((1.5 * Math.PI) / 180), `bell ${k_}: the Sun ${((Math.acos(dot(flat, q.up)) * 180) / Math.PI).toFixed(1)} degrees from overhead`);
      assert.ok(Math.abs(x) > 0.3 && Math.sign(e.args[2]) === Math.sign(x), `bell ${k_}: from the wrong side`);
      sides.add(Math.sign(x));
    }
  }
  // the two on the far side of the wheel are thirteen kilometres off, and too faint
  assert.deepEqual([...new Set(seen)].sort(), [0, 1, 2, 5]);
  assert.ok(seen.length <= 5 && sides.size === 2, `${seen.length} strokes in a turn and a little`);
});

test('the craft speaks when a person flies it with the wheels up on short final, once; not to a crew, and not when the sound is off', { skip }, async () => {
  const wheelsUp = (auto) => (core) => Object.assign(core.s, { gear: 0, alt: 110, vs: -3, onGround: 0, tas: 120, qbar: 8000, mach: 0.36, alpha: 6, auto });
  for (const [auto, muted, want] of [[0, false, ['gear']], [AUTO.return, false, []], [0, true, []]]) {
    const L = await stand({ view: 'cockpit' });
    L.watch('speak');
    L.after = wheelsUp(auto);
    if (muted) L.ctx.sound.mute(true);
    L.fly(3);
    assert.deepEqual(names(L, 'speak').map((e) => e.args[0]), want);
  }
});

test('muted, nothing is let through, the pilot\'s alerts among it; a hidden page is a silent one, and wakes when it is seen again', { skip }, async () => {
  const L = await stand({ view: 'cockpit' }), e = L.ctx.sound.engine;
  L.fly(0.2);
  assert.ok(e.master.gain.value > 0 && e.ui.gain.value > 0);
  L.ctx.sound.mute(true);
  assert.equal(e.master.gain.value, 0); assert.equal(e.ui.gain.value, 0);
  assert.equal(L.ctx.sound.state, 'muted');
  L.ctx.sound.mute(false);
  L.fly(0.2);
  assert.ok(e.master.gain.value > 0 && e.ui.gain.value > 0, 'and back');
  globalThis.document.hidden = true; L.fire('visibilitychange');
  assert.equal(L.ac.state, 'suspended');
  L.fire('keydown', { key: 'x' });
  assert.equal(L.ac.state, 'suspended', 'nothing wakes it while it is hidden');
  globalThis.document.hidden = false; L.fire('visibilitychange');
  assert.equal(L.ac.state, 'running');
  L.ctx.sound.mute(true);
  globalThis.document.hidden = true; L.fire('visibilitychange'); globalThis.document.hidden = false; L.fire('visibilitychange');
  assert.equal(L.ac.state, 'suspended', 'muted, it stays asleep');
});

test('a readout that is not a number for a moment is a moment\'s loss: every one of them in turn, on the take-off roll and in a hard turn', { skip }, async () => {
  const L = await stand({ view: 'chase' }), e = L.ctx.sound.engine;
  L.until((s) => s.t > 24 && s.tas > 30, 5);
  const keys = Object.keys(L.core.s).filter((k) => typeof L.core.s[k] === 'number');
  assert.ok(keys.length > 60);
  L.after = null;
  // its state is set back each time, so that the roll goes on for as long as this takes
  const roll = (core) => Object.assign(core.s, { onGround: 1, tas: 80, mach: 0.24, qbar: 3900, gear: 1, crashed: 0, alt: 0, g: 1 });
  L.after = roll; L.fly(0.2);
  for (const k of keys) {
    L.after = (core) => { roll(core); core.s[k] = NaN; };
    L.fly(0.05);
    L.after = roll;
    L.fly(0.3);
    for (const m of MIX_KEYS) assert.ok(Number.isFinite(L.ctx.sound.targets[m]), `${m} after ${k}`);
  }
  assert.ok(finite(L), 'the instrument is only ever told numbers');
  L.watch('bump', 'creak');
  L.fly(1);
  assert.ok(names(L, 'bump').length > 10, 'the joints are still under the wheels');
  assert.ok(L.ctx.sound.targets.roar > 0.3 && L.ctx.sound.targets.roll > 0.3 && L.ctx.sound.targets.out > 0.3, 'and everything else is as it was');
  // and the load factor gone for a second and a half, then a hard turn: the airframe groans, in numbers
  const turn = (core) => Object.assign(core.s, { onGround: 0, alt: 3000, tas: 220, mach: 0.67, qbar: 22000, g: 3 + 1.4 * Math.sin(3 * core.s.t), crashed: 0 });
  L.after = (core) => { turn(core); core.s.g = NaN; }; L.fly(1.5);
  L.after = turn; L.fly(12);
  assert.ok(names(L, 'creak').length > 3 && finite(L));
  assert.equal(L.ctx.sound.state, 'running'); assert.deepEqual(L.said, []);
});

test('a fault in the sound is said and does not stop the flight; after the third the sound is off and says why', { skip }, async () => {
  const L = await stand({ view: 'cockpit' }), e = L.ctx.sound.engine, was = console.error, apply = e.apply.bind(e);
  L.fly(0.1);
  console.error = () => {};
  try {
    e.apply = () => { throw new Error('a broken string'); };
    L.frame();
    assert.match(L.said.join(), /fault.*a broken string/);
    e.apply = apply;
    L.fly(0.5);
    assert.equal(L.ctx.sound.state, 'running', 'one is got over');
    e.apply = () => { throw new Error('a broken string'); };
    const t = L.core.s.t;
    L.fly(1);
    assert.ok(L.core.s.t > t + 0.9, 'the flight goes on');
    assert.match(L.ctx.sound.state, /failed: a broken string/); assert.match(L.said.at(-1), /No sound: a broken string/);
    assert.ok(!L.ctx.sound.on && L.ac.state === 'suspended' && L.said.length === 2, 'said once each');
  } finally { console.error = was; }
});

test('in the page nothing is made at one go, what will be wanted is asked for on the way, and a moment is never set for a time gone by', { skip }, async () => {
  const L = await stand({ view: 'cockpit', wait: true }), now = SHARED.now, made = [];
  SHARED.done.clear(); SHARED.queue.length = 0;          // whatever other tests have had made
  SHARED.now = (name) => { made.push(name); return now.call(SHARED, name); };
  try {
    L.orbit();
    L.core.m._oc_world(WORLD.open);
    L.fly(0.1);
    assert.ok(L.core.s.ringRange < 300000 && L.core.s.ringRange > 1000);
    for (const what of [/^hall's answer/, /^leaves$/, /^wheel$/]) assert.ok(SHARED.queue.some((n) => what.test(n)), `${what} is asked for with the Ring ${(L.core.s.ringRange / 1000).toFixed(0)} km off`);
    L.core.auto(AUTO.deck);
    const d = L.core.deck;
    L.until(() => d.phase === DECK_PH.descend && d.height < 6, 5);
    const e = L.ctx.sound.engine, open = e.openAir.bind(e);
    let stalls = 0;
    e.openAir = (...a) => { if (d.onDeck > 0.5 && !stalls++) L.ac.currentTime += 0.2; return open(...a); };   // as if building something held the page up as it touches
    const late = [];
    for (const name of ['pad', 'strike', 'thump', 'shutdown', 'swivelStop']) { const f = e[name].bind(e); e[name] = (at, ...a) => { if (at < L.ac.currentTime) late.push(name); return f(at, ...a); }; }
    L.watch('pad');
    L.fly(20);
    assert.ok(names(L, 'pad').length === 1 && stalls > 0);
    assert.deepEqual(late, []);
    on(L, 0); L.fly(1);   // into the hub's lobby
    assert.deepEqual(made, []);
  } finally { SHARED.now = now; }
});

test('the wheel is heard turning in every place inside it, and the open band\'s own sounds whatever view the walk was begun from', { skip }, async () => {
  const L = await stand({ view: 'from the ground' });
  start(L, SCENE.deck, WORLD.roofed);
  on(L, 0); L.fly(0.5);
  L.ctx.walk.v.on = false;                               // aboard again, in a frame that the walk still drew: the sound's own turn comes before the flight's
  for (const f of L.raf.splice(0)) f(L.ctx.now + 16);
  L.fly(0.5);
  assert.deepEqual([...L.ctx.sound.engine.asked], ['hub'], 'back in the flight, no other room is made for a frame that nobody has drawn yet');
  for (const place of [0, 1, 2]) { on(L, place); L.fly(0.5); assert.ok(gate(L, 'turning') > 0, `place ${place}`); }
  L.watch('bell');
  L.fly(30);
  assert.equal(names(L, 'bell').length, 0, 'under the roof there are no bells');
  start(L, SCENE.deck, WORLD.open);
  L.ctx.sound.engine.ext.gain.value = 0;                 // as the sound barrier's part leaves it for a listener on the ground
  const walk = on(L, 2);
  walk.put(3700, 260);
  L.fly(6);
  for (const k of ['leaves', 'water', 'wheel', 'eyeWind']) assert.ok(gate(L, k) > 0, `the place's ${k}`);
});

test('a climb out of the air by the mast: a rung every thirty centimetres, the place thinning away below, and then one\'s own breath and heart, faster as the breath goes, and the way back down into the air', { skip }, async () => {
  const L = await stand({ view: 'chase' });
  start(L, SCENE.deck, WORLD.open);
  L.watch('step', 'breathe', 'heart');
  const w = on(L, 2), still = { fwd: 0, right: 0, heading: 0, pitch: 0, run: false, jump: false, use: false };
  w.put(2024, 174.4);
  w.controls(still); w.step(1); w.controls({ ...still, use: true }); w.step(1); w.controls(still); w.step(1);
  assert.equal(w.o.climbing, 1);
  L.after = () => { w.controls({ ...still, fwd: 1 }); w.step(1); };
  const place = () => L.ctx.sound.targets.place * L.ctx.sound.targets.wheel;
  for (let k = 0; k < 20 * 50; k++) L.frame(0.02);
  const low = place(), rungs = names(L, 'step');
  assert.ok(rungs.every((e) => e.args[0] === 'rung') && Math.abs(rungs.length - w.o.h / 0.3) < 3, `${rungs.length} rungs in ${w.o.h.toFixed(1)} m`);
  assert.equal(names(L, 'breathe').length + names(L, 'heart').length, 0, 'in good air nobody hears themselves');
  while (w.o.breath > 0.3) L.frame(0.02);
  assert.ok(w.o.sigma < 0.1 && place() < 0.3 * low, `the place at ${(place() / low).toFixed(2)} of itself, ${w.o.h.toFixed(0)} m up`);
  const n = names(L, 'heart').length, beats = names(L, 'heart').map((e) => e.at), pace = (a, b) => (beats.slice(a, b).at(-1) - beats[a]) / (beats.slice(a, b).length - 1);
  assert.ok(n > 8 && names(L, 'breathe').length > 4 && pace(n - 5, n) < 0.8 * pace(0, 5), `${n} beats, from ${pace(0, 5).toFixed(2)} s apart to ${pace(n - 5, n).toFixed(2)}`);
  for (let k = 0; k < 60 * 50 && !(w.o.breath > 0.98 && w.o.h < 32); k++) L.frame(0.02);
  const quiet = names(L, 'heart').length;
  assert.ok(w.o.breath > 0.98, 'down again, and breathing');
  for (let k = 0; k < 50; k++) L.frame(0.02);
  assert.ok(names(L, 'heart').length <= quiet + 1, 'and no longer heard');
});
