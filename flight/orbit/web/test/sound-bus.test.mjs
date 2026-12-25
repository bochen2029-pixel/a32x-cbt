// Another part's voice in the sound (sound-bus.js): it joins by name, plays on a bus of its own, and has everything the
// mix keeps sounding step back while it does. Stated as what the ear should meet, on a stand-in for Web Audio; what
// the ducking does to real samples is measured in sound-render.test.mjs. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TAKES, joinSound, joined, leaveAll, taken } from '../src/sound-bus.js';
import { LEVEL, mix, newInputs, newMix } from '../src/sound-mix.js';
import { Engine } from '../src/sound.js';
import { fakeAudio, reach, voice } from './fake-audio.mjs';

const run = (over = {}) => mix(Object.assign(newInputs(), over), newMix());
const KEY = { crackle: 'crack', plasmaCrackle: 'plasCrack' };
// quiet the console's error for a refusal that is meant, and count it
function errors(f) {
  const was = console.error, said = [];
  console.error = (...a) => said.push(a.join(' '));
  try { f(); } finally { console.error = was; }
  return said;
}

test('a voice joins once, by its name, and what it cannot take is refused out loud', () => {
  leaveAll();
  assert.ok(joinSound({ name: 'boom', takes: ['boom', 'nwave'] }));
  assert.ok(taken('boom') && taken('nwave') && !taken('transonic'));
  const said = errors(() => {
    assert.equal(joinSound({ name: 'boom' }), false, 'a second of the same name');
    assert.equal(joinSound({}), false, 'no name');
    assert.equal(joinSound(null), false);
    assert.equal(joinSound({ name: 'x', takes: ['roar'] }), false, 'the roar is not to be had');
  });
  assert.equal(said.length, 4, 'each refusal said');
  assert.equal(joined().length, 1);
  leaveAll();
  assert.ok(TAKES.every((k) => !taken(k)));
});

test('a bus reaches the ear by every way the craft\'s own sounds have, and in vacuum a camera outside hears only what the voice brings to the ear itself', () => {
  const { ac } = fakeAudio(), e = new Engine(ac), bus = e.bus('boom');
  e.apply(run({ thr: 1, onGround: 0, rho: 0.8, tas: 300, mach: 0.9, qbar: 36000 }), 0, true);
  for (const way of ['hull', 'body', 'cabin', 'skin', 'ear']) assert.ok(reach(bus[way], ac.destination) > 0, `${way} in the cockpit`);
  assert.ok(reach(bus.at([0, 0, 1]), ac.destination) > 0, 'from behind');
  e.apply(run({ thr: 1, onGround: 0, rho: 0, tas: 7600, outside: 1, heard: 1, delay: 0.2, path: 70 }), 1, true);
  for (const way of ['hull', 'body', 'cabin', 'skin']) assert.equal(reach(bus[way], ac.destination), 0, `${way} outside in vacuum`);
  assert.ok(reach(bus.ear, ac.destination) > 0, 'what the voice itself says has reached the ear');
  // a crash ends it with everything else
  e.apply(run({ thr: 0, crashed: 1 }), 2, true);
  for (const way of ['hull', 'body', 'cabin', 'skin', 'ear']) assert.equal(reach(bus[way], ac.destination), 0, `${way} after a crash`);
  bus.level(0.5, 0.01);
  for (const way of ['hull', 'body', 'cabin', 'skin', 'ear']) assert.equal(bus[way].gain.value, 0.5, 'the whole bus has one level');
  bus.level(NaN);
  for (const way of ['hull', 'body', 'cabin', 'skin', 'ear']) assert.equal(bus[way].gain.value, 1, 'what is not a level is as it was made');
});

test('while a voice has the rest step back, everything the mix keeps sounding does, and the moments and the voice do not', () => {
  const { ac, sent } = fakeAudio(), e = new Engine(ac), bus = e.bus('boom');
  e.ring();
  e.openAir();
  // everything at once: every voice led to something, so that every one is joined to its loops
  const m = run({ thr: 0.8, nozzle: 60, nozzleRate: 5, onGround: 0, rho: 1, tas: 300, mach: 0.5, qbar: 36000, alpha: 25, rcs: 0.5, heat: 0.5 });
  for (const k of Object.keys(LEVEL)) m[KEY[k] || k] = 0.5;
  for (const k of ['ring', 'place', 'placeAboard', 'out', 'jetAboard']) m[k] = 1;
  e.apply(m, 0, true);
  for (const k of Object.keys(LEVEL)) if (k !== 'joint') assert.ok(reach(voice(e, KEY[k] || k), ac.destination) > 0, `${k} sounds`);
  for (const p of e.ducked) p.value = 0;   // all the way down
  for (const k of Object.keys(LEVEL)) {
    if (k === 'joint') continue;           // a moment: one knock at each joint
    const v = voice(e, KEY[k] || k);
    assert.ok(v, `the voice ${k}`);
    assert.equal(reach(v, ac.destination), 0, `${k} does not step back`);
  }
  for (const [name, node] of [['a knock', e.strikes[0].f], ['a thump', e.thumps[0].g], ['the hull', bus.hull], ['the ear', bus.ear]]) {
    for (const s of e.strikes) s.g.gain.value = 1;
    for (const s of e.thumps) s.g.gain.value = 1;
    assert.ok(reach(node, ac.destination) > 0, `${name} steps back too`);
  }
  // and what it is told: down by the depth at once, held, back; a second one takes over from the first
  sent.length = 0;
  bus.duck({ t: 5, depth: 12, attack: 0.03, hold: 0.4, release: 0.9 });
  assert.equal(sent.length, 2 * e.ducked.length);
  const [, down, t0] = sent[0], [, up, t1] = sent[1];
  assert.ok(Math.abs(20 * Math.log10(down) + 12) < 1e-9 && t0 === 5 && up === 1 && Math.abs(t1 - 5.43) < 1e-9, `${down} at ${t0}, ${up} at ${t1}`);
  assert.ok(e.ducked.every((p) => p.value === 1), 'and it comes back');
  bus.duck({ depth: NaN, hold: 'x', t: 6 });   // what is not a number gets its default
  assert.ok(sent.every(([, v, t]) => Number.isFinite(v) && Number.isFinite(t)));
});

test('the rumble round Mach 1 is the mix\'s own until a voice takes it', () => {
  const at = { onGround: 0, gear: 0, qbar: 20000, mach: 1, tas: 300 };
  assert.ok(run(at).windLow > 1.4 * run({ ...at, barrier: 0 }).windLow);
  assert.equal(run({ ...at, barrier: 0 }).windLow, run({ ...at, mach: 3, barrier: 0 }).windLow, 'the air\'s own rumble stays, whatever the Mach number');
});
