// What lives and moves on the open Ring's land, by ear (sound-life.js): the drawing's own trams, launches, sheep and flocks heard
// from where they are, and birds in the trees that are there. Stated as what a walker should meet, on the land's own plan. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RING } from '../src/core.js';
import { DECK_S0, DECK_S1, TRAM_C, wrapS } from '../src/ring-land.js';
import { TRAM_MS, boats, sheep, trams } from '../src/ring-moves.js';
import { chirring, lifeHeard, newLife, ringLife, singing, sunAt } from '../src/sound-life.js';
import { LAND_PLAN } from '../src/sound-land.js';
import { arcTo, sunSpoke } from '../src/sound-ring.js';
import { CUES, Engine } from '../src/sound.js';
import { fakeAudio } from './fake-audio.mjs';
import { SCENE } from '../src/scenes-cards.js';
import { WORLD, dot, ringPlace, skip, stand } from './sound-stand.mjs';

const near = (a, b, tol, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} is not ${b} within ${tol}`);
const life = ringLife(), SPINWARD = [0, 1], NOON = { height: 1, rising: 0 }, DAWN = { height: 0.2, rising: 1 }, NIGHT = { height: -0.8, rising: 0 };
const hear = (t, s, c, { h = 1.7, right = SPINWARD, sky = NOON, dt = 1 / 60 } = {}) => lifeHeard(life, t - dt, t, s, c, h, right, LAND_PLAN.kindAt, sky, newLife());
// the middle of a wood, by the plan
const WOOD = (() => { for (let s = 4000; s < 30000; s += 37) for (const c of [-250, 250]) if ([0, 1, 2, 3, 4, 5, 6, 7].every((k) => LAND_PLAN.kindAt(s + 45 * Math.cos(k), c + 45 * Math.sin(k)) === 'wood')) return [s, c]; throw new Error('no wood'); })();
// every call in `seconds` from t0, at one place
function calls(t0, seconds, s, c, o = {}) { const out = []; for (let k = 1; k <= seconds * 20; k++) out.push(...hear(t0 + k / 20, s, c, { dt: 1 / 20, ...o }).calls.map((q) => ({ t: t0 + k / 20, ...q }))); return out; }

test('a tram goes by where the drawing has it: loudest beside the walker, from its own side, higher as it comes and lower as it goes', () => {
  // stand at the +c wall's foot, a little ahead of a tram that is well clear of the deck
  const t0 = 300, [m, side, way] = trams(t0).find(([x, w]) => w > 0 && x > 9000 && x < 20000), s = wrapS(m + 420), c = TRAM_C - 5, got = [];
  for (let k = 0; k <= 400; k++) got.push(hear(t0 + k / 10, s, c));
  const at = got.reduce((b, g, k) => (g.tram > got[b].tram ? k : b), 0), when = 420 / TRAM_MS;
  near(at / 10, when, 0.3, 's to its passing');
  assert.ok(got[at].tram > 0.9 && got[0].tram < 0.1 && got[400].tram < 0.1);
  assert.ok(got[Math.round(10 * when)].tramPan > 0.75, 'the axis is on the right, facing spinward, and so is the wall');
  near(got[0].tramRate, 1 / (1 - TRAM_MS / 340.294), 1e-3, 'coming'); near(got[400].tramRate, 1 / (1 + TRAM_MS / 340.294), 1e-3, 'going');
  assert.equal(side * way, 1);
});

test('under the flight deck they are not heard', () => {
  for (let t = 0; t < 900; t += 7) for (const [m] of trams(t)) if (m > DECK_S0 + 5 && m < DECK_S1 - 5) {
    const l = hear(t, m, TRAM_C);
    assert.ok(l.tram < 0.35, `one under the deck at ${m.toFixed(0)}`);
    return;
  }
  assert.fail('none went under it');
});

test('a launch is heard from where it lies on the water', () => {
  const t = 1234, b = boats()[4], [s, c] = b.at(t);
  assert.ok(hear(t, s, c - 6).launch > 0.8 && hear(t, s, c - 6).launchPan > 0.6 && hear(t, s, c + 6).launchPan < -0.6);
  assert.equal(hear(t, 2618, 0).launch, 0, 'none on the flight deck');
});

test('birds sing where there are trees: each from its own, with its own song every time, most of them at dawn and hardly one at night', () => {
  const [s, c] = WOOD, dawn = calls(500, 60, s, c, { sky: DAWN }), noon = calls(500, 60, s, c), night = calls(500, 60, s, c, { sky: NIGHT }), songs = (l) => l.filter((q) => q.what === 'song');
  assert.ok(songs(dawn).length > 1.5 * songs(noon).length && songs(noon).length > 5 * songs(night).length, `${songs(dawn).length}, ${songs(noon).length}, ${songs(night).length} songs in a minute`);
  const by = new Map();
  for (const q of songs(dawn)) { const was = by.get(q.own); if (was) { near(q.d, was.d, 1e-9); near(q.pan, was.pan, 1e-9); } by.set(q.own, q); }
  assert.ok(by.size > 5 && by.size < songs(dawn).length, `${by.size} birds, ${songs(dawn).length} songs`);
  assert.deepEqual(calls(500, 20, s, c, { sky: DAWN }), calls(500, 20, s, c, { sky: DAWN }), 'the same walk meets the same birds');
  assert.equal(songs(calls(500, 60, 2618, 0, { sky: DAWN })).length, 0, 'not on the flight deck');
  assert.ok(singing(0.2, 1) > singing(0.9, 0) && singing(-0.5, 0) < 0.1);
});

test('a sheep is heard from where it grazes, now and then; at night there are crickets in the grass and none in the street', () => {
  const [ps, pc] = sheep()[3], got = calls(900, 142, ps + 8, pc).filter((q) => q.what === 'sheep'), flock = sheep().filter(([a, b]) => Math.hypot(arcTo(ps + 8, a), b - pc) < 170);
  assert.ok(got.length > 4 && got.length < 40, `${got.length} calls in a turn of the wheel from ${flock.length} sheep`);
  for (const q of got) assert.ok(flock.some(([a, b]) => Math.abs(Math.hypot(arcTo(ps + 8, a), b - pc) - q.d) < 1e-6), 'from no sheep there is');
  assert.ok(hear(900, ps, pc, { sky: NIGHT }).crickets > 0.9 && hear(900, ps, pc).crickets === 0);
  let street = null;
  for (let s = 4000; s < 31000 && !street; s += 9) for (let c = -400; c <= 400; c += 25) if (LAND_PLAN.kindAt(s, c) === 'town') street = [s, c];
  assert.equal(hear(900, ...street, { sky: NIGHT }).crickets, 0, 'in the street');
  assert.equal(chirring(0), 0);
});

test('nothing calls for time not lived through, and the drawing\'s own life is the same life', () => {
  const [s, c] = WOOD;
  assert.equal(lifeHeard(life, 100, 160, s, c, 1.7, SPINWARD, LAND_PLAN.kindAt, DAWN, newLife()).calls.length, 0);
  assert.equal(lifeHeard(life, NaN, 160, s, c, 1.7, SPINWARD, LAND_PLAN.kindAt, DAWN, newLife()).calls.length, 0);
  assert.equal(lifeHeard(life, 170, 160, s, c, 1.7, SPINWARD, LAND_PLAN.kindAt, DAWN, newLife()).calls.length, 0);
  const place = (a, b) => [RING.floor * Math.sin(a / RING.floor), b, RING.floor * Math.cos(a / RING.floor)], drawn = ringLife({ boats: life.boats, sheep: life.sheep.map(([a, b, turn]) => ({ p: place(a, b), a: turn })), flocks: null });
  drawn.sheep.forEach(([a, b], k) => { near(arcTo(a, life.sheep[k][0]), 0, 1e-6); near(b, life.sheep[k][1], 1e-9); });
  assert.equal(drawn.flocks.length, life.flocks.length);
});

test('dawn is when the core\'s own Sun comes up over the floor there, and it climbs from then to overhead', { skip }, async () => {
  const L = await stand({ view: 'chase' }), sky = {};
  L.core.m._oc_world(WORLD.open); assert.equal(L.core.m._oc_scene(SCENE.deck), 1); L.core.read();
  let risen = 0;
  for (const arc of [700, 9000, 21000]) {
    let was = NaN;
    for (let k = 0; k < 150; k++) {
      L.core.step(50);
      const s = L.core.s, q = ringPlace(s, arc, 0, 0), sun = [s.sunE, s.sunN, s.sunU], along = dot(sun, q.axis), up = dot(sun, q.up) / Math.sqrt(1 - along * along);
      sunAt(sunSpoke(s), arc, sky);
      near(sky.height, up, 1e-6, 'its height');
      if (!Number.isNaN(was) && Math.abs(up) < 0.95) { assert.equal(sky.rising, up > was ? 1 : 0, `at ${arc} m, ${up.toFixed(2)} after ${was.toFixed(2)}`); if (sky.rising && was < 0 && up >= 0) risen++; }
      was = up;
    }
  }
  assert.ok(risen >= 3, `${risen} dawns`);
});

test('and the page plays them: a turn of the wheel in a wood is full of birds, one on the flight deck has none; each call in numbers only', { skip }, async () => {
  const L = await stand({ view: 'chase' });
  L.core.m._oc_world(WORLD.open); assert.equal(L.core.m._oc_scene(SCENE.deck), 1); L.core.read();
  L.watch('sing', 'cry', 'bleat');
  for (let k = 0; k < 1420; k++) L.frame(0.1);
  assert.equal(L.events.filter((e) => e.name === 'sing').length, 0);
  // the camera stood in the wood
  L.eye = (s) => { const q = ringPlace(s, WOOD[0], WOOD[1], 1.7); return { eye: q.p, target: [q.p[0] + q.spinward[0], q.p[1] + q.spinward[1], q.p[2] + q.spinward[2]], up: q.up }; };
  for (let k = 0; k < 1420; k++) L.frame(0.1);
  assert.ok(L.events.filter((e) => e.name === 'sing').length > 40, `${L.events.length} calls`);
  assert.ok(L.sent.every(([, v, t]) => Number.isFinite(v) && Number.isFinite(t)));
  const { ac, sent } = fakeAudio(), e = new Engine(ac);
  for (let k = 0; k < 60; k++) for (const n of ['sing', 'cry', 'bleat']) CUES[n](e, 1, { whose: k / 60, distance: 5 + 9 * k, pan: Math.sin(k) });
  assert.ok(sent.length > 500 && sent.every(([, v, t]) => Number.isFinite(v) && Number.isFinite(t)));
});
