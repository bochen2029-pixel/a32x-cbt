// The place, heard, and what the craft says to its pilot: the land about the ear (sound-land.js) against made-up country, and
// the alerts (sound-alerts.js) against made-up flying. Stated as what the ear should meet. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateAirport } from '../../../web/src/airport-layout.js';
import { AUTO, Core, START } from '../src/core.js';
import { ilsDeviation, ilsGeometry } from '../src/fd-hud.js';
import { SCENE } from '../src/scenes-cards.js';
import { ALERTS, GAP, HELD, ORDER, PROP_LAST, PROP_LOW, SAYINGS, TIMES, needleOf, newWatch, watchFor } from '../src/sound-alerts.js';
import { KINDS, POOL, SPOKE_S } from '../src/ring-land.js';
import { LAND_PLAN, LEAFY, landHeard, newPlace, shares } from '../src/sound-land.js';
import { Engine } from '../src/sound.js';
import { fakeAudio } from './fake-audio.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const skip = !existsSync(built) && `no module at ${built}: build it first`;
const near = (a, b, tol, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} is not ${b} within ${tol}`);
const FACING = { spinward: [0, 1], back: [0, -1] };   // the right hand, facing spinward: toward +c
const all = (kind) => ({ kindAt: () => kind, waterAt: () => -2000, falls: [] });
const hear = (plan, s = 1000, c = 0, h = 1.7, right = FACING.spinward, breeze = 1.1) => ({ ...landHeard(plan, s, c, h, right, breeze, newPlace()) });

test('in the middle of a wood it is all leaves, in a street all town, and in a field hardly either', () => {
  const wood = hear(all('wood')), town = hear(all('town')), meadow = hear(all('meadow'));
  assert.ok(wood.leaves > 0.85 && wood.town === 0);   // not quite all: past the rim walls there is no ground
  assert.ok(town.town > 0.75 && town.leaves < 0.5);
  assert.ok(meadow.leaves < 0.45 && meadow.town === 0 && meadow.water === 0);
  near(wood.leavesPan, 0, 1e-9, 'from all round');
  assert.ok(hear(all('wood'), 1000, 0, 1.7, FACING.spinward, 0.4).leaves < 0.3 * wood.leaves, 'a still hour, still leaves');
  assert.ok(hear(all('wood'), 1000, 0, 30).leaves < wood.leaves, 'fainter from thirty metres up');
  assert.ok(Object.values(LEAFY).every((v) => v > 0 && v <= 1));
});

test('a wood on one side is heard from that side, and from the other when the listener turns round', () => {
  const plan = { kindAt: (s, c) => (c > 20 ? 'wood' : 'meadow'), waterAt: () => -2000, falls: [] };
  const a = hear(plan), b = hear(plan, 1000, 0, 1.7, FACING.back);
  assert.ok(a.leavesPan > 0.3 && near(a.leavesPan, -b.leavesPan, 1e-9) === undefined, `${a.leavesPan}`);
});

test('in a sheet of air what is far away counts for more: a town half a kilometre off all round is most of its murmur, a wood\'s leaves not', () => {
  const town = shares(10), leaves = shares(31), sum = (l, from) => l.slice(from).reduce((a, b) => a + b, 0);
  near(sum(town, 0), 1, 1e-12); near(sum(leaves, 0), 1, 1e-12);
  assert.ok(sum(town, 5) > 0.45 && sum(leaves, 5) < 0.15, `${sum(town, 5).toFixed(2)}, ${sum(leaves, 5).toFixed(2)}`);
  // with nothing lost on the way, each ring past the air's depth is twice as wide and counts twice
  const free = shares(0);
  near(free[7] / free[6], 2, 0.01); near(free[1] / free[0], 1, 0.01, 'and near by all alike');
});

test('water: full at its edge, 3 dB less each time it is twice as far, from the side it is on', () => {
  const plan = { kindAt: () => 'meadow', waterAt: (s, c) => 15 - Math.abs(c), falls: [] };   // a canal down the middle
  const at = (d) => hear(plan, 1000, 15 + d);
  assert.ok(at(2).water > 0.95);
  near(20 * Math.log10(at(16).water / at(32).water), 3.01, 0.15);
  assert.ok(at(20).waterPan < -0.5 && hear(plan, 1000, -35).waterPan > 0.5, 'on +c, facing spinward, it is on the left');
  assert.ok(at(450).water < 0.05);
});

test('a fall is heard a long way along the open band, louder as it is nearer, and from its side', () => {
  const plan = { kindAt: () => 'meadow', waterAt: () => -2000, falls: [{ s: 1000, c: 440, w: 9 }] };
  const near1 = hear(plan, 1000, 432), far = hear(plan, 1000, 0), farther = hear(plan, 1900, 0);
  assert.ok(near1.falls > 0.9 && far.falls < near1.falls && farther.falls < far.falls && farther.falls > 0.005, `${near1.falls}, ${far.falls}, ${farther.falls}`);
  assert.ok(far.fallsPan > 0.5);
});

test('the Ring\'s own land sounds as it is drawn: its woods of leaves, its towns of streets, its lakes of water, the walls\' falls at their feet', () => {
  const woods = [], towns = [], lakes = [];
  for (let s = 4000; s < 31000; s += 130) for (const c of [-300, -150, 150, 300]) {
    const kind = LAND_PLAN.kindAt(s, c);
    if (kind === 'wood') woods.push(hear(LAND_PLAN, s, c)); else if (kind === 'town') towns.push(hear(LAND_PLAN, s, c)); else if (kind === 'water') lakes.push(hear(LAND_PLAN, s, c));
  }
  const mean = (list, k) => list.reduce((a, b) => a + b[k], 0) / list.length;
  assert.ok(woods.length > 20 && towns.length > 10 && lakes.length > 5, `${woods.length} woods, ${towns.length} streets, ${lakes.length} on the water`);
  assert.ok(mean(woods, 'leaves') > 1.6 * mean(towns, 'leaves') && mean(towns, 'town') > 3 * mean(woods, 'town'), 'leaves in the woods, streets in the towns');
  assert.ok(mean(lakes, 'water') > 2 * mean(towns, 'water'));
  assert.ok(hear(LAND_PLAN, SPOKE_S + 64, POOL.c - 6).falls > 0.8, 'at the foot of a fall by a spoke');
  // in the middle of the flight deck nothing grows and nothing runs: what is heard is a way off
  const deck = hear(LAND_PLAN, 2618, 0);
  assert.ok(deck.leaves < 0.1 && deck.water < 0.1 && deck.town > 0.05 && deck.town < 0.5 && deck.falls > 0 && deck.falls < 0.2, JSON.stringify(deck));
  for (const k of Object.keys(LEAFY)) assert.ok(KINDS.includes(k), `${k} is no kind of ground the plan has`);
});

// ---- the alerts ------------------------------------------------------------------------------------

const LEVEL = { t: 0, onGround: 0, gear: 1, alt: 1500, vs: 0, tas: 130, alpha: 6, qbar: 9000, mach: 0.4, prop: 6000 };
// fly for `seconds` with what `at(t)` says; what is said, and when
function fly(seconds, at, flying = () => true, watch = newWatch()) {
  const out = [];
  let t = watch.t >= 0 ? watch.t : 0;
  const end = t + seconds;
  for (; t < end; t += 0.02) {
    const { deck = null, tv = null, dots = NaN, ...s } = at(t);
    const said = watchFor(watch, { ...LEVEL, ...s, t }, { deck, tv, dots }, flying(t));
    if (said) out.push([Number(t.toFixed(2)), said]);
  }
  return { out, watch };
}

test('ordinary flying is quiet, and a crew is never spoken to', () => {
  assert.deepEqual(fly(120, () => ({})).out, []);
  const awful = () => ({ gear: 0, alt: 60, vs: -4, alpha: 35, prop: 100, dots: 3 });
  assert.deepEqual(fly(60, awful, () => false).out, []);
});

test('wheels up on short final: said once at once, again only if nothing is done, three times at most', () => {
  const { out } = fly(90, (t) => ({ gear: 0, alt: 160 - t, vs: -3, tas: 120 }));
  assert.deepEqual(out.map(([, w]) => w), ['gear', 'gear', 'gear']);
  assert.ok(out[0][0] < 1 && out[1][0] - out[0][0] >= ALERTS.gear.again && out[2][0] - out[1][0] >= 2 * ALERTS.gear.again, JSON.stringify(out));
  assert.deepEqual(fly(20, (t) => ({ gear: t > 0.4 ? 1 : 0, alt: 150, vs: -3 })).out, [], 'the wheels already on their way');
  assert.deepEqual(fly(20, () => ({ gear: 0, alt: 150, vs: 8, tas: 140 })).out, [], 'climbing away from a take-off');
  // over the Ring's deck, by its own height
  const deck = { height: 25, vertical: -1.5, sectorS: 40 };
  assert.equal(fly(3, () => ({ gear: 0, alt: 500000, vs: 0, tas: 7600, qbar: 0, mach: 27, deck })).out[0][1], 'gear');
  assert.equal(TIMES, 3);
});

test('the wing past its angle: a growl, but not in an entry, nor when the pilot has asked for it', () => {
  assert.equal(fly(3, () => ({ alpha: 27 })).out[0][1], 'attack');
  assert.deepEqual(fly(20, () => ({ alpha: 40, mach: 20, qbar: 5000 })).out, [], 'an entry flies at forty degrees');
  assert.deepEqual(fly(20, () => ({ alpha: 40, qbar: 20 })).out, [], 'no air, no stall');
  assert.deepEqual(fly(20, () => ({ alpha: 60, tv: { on: 1, attack: 60 } })).out, [], 'thrust vectoring is for that');
  assert.deepEqual(fly(6, (t) => ({ alpha: t % 1 < 0.3 ? 25 : 10 })).out, [], 'a gust\'s moment');
});

test('the glide path: nothing until it has been held; then lost, low or high by its own tune, and again after it is found and lost', () => {
  assert.deepEqual(fly(30, () => ({ dots: 2.2 })).out, [], 'never on it');
  const { out } = fly(60, (t) => ({ dots: t < 10 ? 0.2 : t < 14 ? -2 : t < 30 ? 0.1 : 2 }));
  assert.equal(out[0][1], 'path low'); assert.ok(out[0][0] > 10 + ALERTS.path.hold - 0.1 && out[0][0] < 12.5);
  assert.ok(out.slice(1).every(([t, w]) => w === 'path high' && t > 30), JSON.stringify(out));
});

test('the path followed is the one shown: the ILS to 17C, on it and off it, and none on the ground, near it, or with the director\'s display off', () => {
  const field = ilsGeometry(validateAirport(JSON.parse(readFileSync(join(here, '..', '..', '..', 'web', 'data', 'kdfw.json'), 'utf8'))), '17C', START);
  // d metres short of the threshold on the course, the wheels so many dots off the three degrees
  const at = (d, dots, over = {}) => {
    const deg = field.glideDeg * (1 + 0.12 * dots), alt = 3 + (d + field.gpip) * Math.tan((deg * Math.PI) / 180);
    const P = [field.threshold[0] - field.course[0] * d, field.threshold[1] - field.course[1] * d, alt];
    return needleOf({ onGround: 0, fdOn: 1, crashed: 0, hdg: field.headingDeg, alt, ...over }, P, null, field);
  };
  near(at(8000, 0), 0, 0.01); near(at(8000, 1.6), 1.6, 0.02); near(at(5000, -1.6), -1.6, 0.02);
  assert.ok(Number.isNaN(at(8000, 0, { onGround: 1 })) && Number.isNaN(at(8000, 0, { fdOn: 0 })) && Number.isNaN(at(800, 0)), 'on the ground, the display off, over the fence');
  assert.ok(Number.isNaN(at(8000, 0, { hdg: field.headingDeg + 180 })), 'taking off the other way');
  assert.ok(Number.isNaN(needleOf({ onGround: 0, fdOn: 1, alt: 500 }, null, null, null)), 'nothing to follow');
  // and the Ring's own path, when the autoland shows one: five metres a dot, to its last twenty-five
  const al = { fdValid: 1, toGo: 900, height: 80, gs: -9 };
  near(needleOf({ onGround: 0 }, null, al, field), -1.8, 1e-12);
  assert.ok(Number.isNaN(needleOf({ onGround: 0 }, null, { ...al, height: 20 }, field)));
});

test('the long final flown by hand and let go of: level flight goes through the path, and the pilot is told it is too high, three times', { skip }, async () => {
  const core = new Core(await createRequire(import.meta.url)(built)());
  core.reset(START);
  assert.equal(core.m._oc_scene(SCENE.final), 1);
  core.read();
  const field = ilsGeometry(validateAirport(JSON.parse(readFileSync(join(here, '..', '..', '..', 'web', 'data', 'kdfw.json'), 'utf8'))), '17C', START), watch = newWatch(), out = [];
  const hands = { pitch: 0, roll: 0, yaw: 0, throttle: core.s.throttle, tx: 0, ty: 0, tz: 0, gear: true, brake: 0 };
  let held = NaN;
  for (let i = 0; i < 75 * 50; i++) {
    core.controls(hands);
    const s = core.step(1), P = [s.siteE, s.siteN, s.siteU], dots = needleOf(s, P, null, field), said = watchFor(watch, s, { deck: null, tv: null, dots }, Math.round(s.auto) === AUTO.off);
    near(dots, ilsDeviation(field, P, s.alt).gs.dots, 1e-12, 'the needle shown');
    if (Math.abs(dots) < HELD) held = s.t;
    if (said) out.push([s.t - held, said, dots]);
  }
  assert.deepEqual(out.map(([, w]) => w), ['path high', 'path high', 'path high']);
  assert.ok(out[0][2] > 1.6 && out[0][2] < 2, `first said ${out[0][2].toFixed(2)} dots high`);
});

test('propellant: once when it is down to a flight home\'s, once at the last of it, and never again', () => {
  const { out } = fly(600, (t) => ({ prop: 2000 - 3 * t }));
  assert.deepEqual(out.map(([, w]) => w), ['prop', 'prop last']);
  near(out[0][0], (2000 - PROP_LOW) / 3 + ALERTS.prop.hold, 0.2); near(out[1][0], (2000 - PROP_LAST) / 3 + ALERTS.prop.hold, 0.2);
  // and once however often the clock is run fast past it, or the sound put off and on; a new flight says it anew
  const low = (over = {}) => ({ prop: 1400, ...over }), { out: first, watch } = fly(5, () => low());
  assert.equal(first.length, 1);
  for (let k = 0; k < 6; k++) { watchFor(watch, { ...LEVEL, ...low(), t: watch.t + 40 }, { deck: null, tv: null, dots: NaN }, true); assert.deepEqual(fly(5, () => low(), () => true, watch).out, [], `after gap ${k + 1}`); }
  watchFor(watch, { ...LEVEL, ...low(), t: 0 }, { deck: null, tv: null, dots: NaN }, true);
  assert.equal(fly(5, () => low(), () => true, watch).out.length, 1);
});

test('two reasons at once: the one that kills soonest first, never both together; a restart forgets', () => {
  const { out, watch } = fly(6, () => ({ gear: 0, alt: 80, vs: -4, alpha: 27, prop: 1000 }));
  assert.equal(out[0][1], 'gear');
  for (let i = 1; i < out.length; i++) assert.ok(out[i][0] - out[i - 1][0] >= GAP - 1e-6, JSON.stringify(out));
  assert.ok(new Set(out.map(([, w]) => w)).size >= 3, 'each in its turn');
  watchFor(watch, { ...LEVEL, t: 0 }, { deck: null, tv: null, dots: NaN }, true);
  assert.equal(watch.gear.said, 0, 'time went back: a new flight');
  assert.deepEqual(ORDER, ['gear', 'attack', 'path', 'prop']);
});

test('each has a tune of its own, over in under a second and a quarter, and plays with numbers only', () => {
  const { ac, sent } = fakeAudio(), e = new Engine(ac), tunes = new Set();
  for (const [name, list] of Object.entries(SAYINGS)) {
    const end = Math.max(...list.map((y) => y.at + y.for));
    assert.ok(end < 1.25, `${name}: ${end} s`);
    tunes.add(list.map((y) => `${Math.round(12 * Math.log2(y.from / 110))}>${Math.round(12 * Math.log2(y.to / 110))}`).join(' '));
    sent.length = 0;
    e.speak(1, name);
    assert.ok(sent.length > 6 && sent.every(([, v, t]) => Number.isFinite(v) && Number.isFinite(t)), name);
  }
  assert.equal(tunes.size, Object.keys(SAYINGS).length, 'no two alike');
});
