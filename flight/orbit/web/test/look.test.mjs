// The first frame and the light it is taken by (opening.js, hours.js, airfield-plan.js): whatever the window's shape, the
// craft is whole in the picture and the Sun and the city are in it where there is room; the eye never lurches and never
// goes under the ground, and ends behind the craft; the runway begins at sunrise and the Ring's start points by day; the craft stands
// on concrete. The hours are asked of the core, as WebAssembly. No browser. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boards, chevrons, pavement, within } from '../src/airfield-plan.js';
import { morning } from '../src/airfield-math.js';
import { AUTO, Core, START } from '../src/core.js';
import { AHEAD, crewLook, landedLook, lookBetween } from '../src/crew-shots.js';
import { RE, add, cross, dot, inSight, scale, sub, unit } from '../src/frames.js';
import { CORE, HOURS, hourOf, startOf } from '../src/hours.js';
import { OPENING, REST, eased, lensBetween, openingPose, openingShare } from '../src/opening.js';
import { CARDS, SCENE } from '../src/scenes-cards.js';
import { DEFAULT_EPOCH, parseDate } from '../src/sky-model.js';

const here = dirname(fileURLToPath(import.meta.url));
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const why = !existsSync(built) && `no module at ${built}: build it first`;
const D = Math.PI / 180, P = [0, 0, 3.3], CITY = [21187, -14883, 0];   // the craft on its wheels at the threshold; downtown Dallas
const NOSE = [[0, -15.5, 3], [0, 17.8, 3.5], [9, 14.5, 2.8], [-9, 14.5, 2.8], [3.4, 15, 8.2], [-3.4, 15, 8.2], [0, -8, 0], [-3.5, 5, 0]];   // its nose, its ducts, its wings' and its fins' tips, its wheels: m east, north and up
const SHAPES = [[1920, 1080], [2560, 1080], [1280, 800], [1024, 768], [900, 900], [768, 1024], [390, 844], [360, 640], [844, 390]];

// Where a point stands in the picture: x and y from 0 to 1, from its top left; null behind the eye.
function inPicture(pose, aspect, p) {
  const f = unit(sub(pose.target, pose.eye)), r = unit(cross(f, pose.up)), u = cross(r, f), v = sub(p, pose.eye), z = dot(v, f), h = Math.tan((pose.fov * D) / 2);
  return z <= 0 ? null : [0.5 + dot(v, r) / z / h / aspect / 2, 0.5 - dot(v, u) / z / h / 2];
}

test('the first frame: the craft whole in it at any shape of window, the Sun and the city where there is room for them', () => {
  const sun = scale([Math.sin(112 * D), Math.cos(112 * D), Math.tan(1.5 * D)], 1e6);
  for (const [w, h] of SHAPES) for (const t of [0, 5, 10, 15, 20]) {
    const pose = openingPose(t, P, w / h), name = `${w} x ${h} at ${t} s`;
    for (const q of NOSE) { const [x, y] = inPicture(pose, w / h, add([P[0], P[1], 0], q)); assert.ok(x > 0.02 && x < 0.98 && y > 0.1 && y < 0.9, `${name}: ${q} stands at ${x.toFixed(2)}, ${y.toFixed(2)}`); }
    const far = inPicture(pose, w / h, add(pose.eye, [Math.sin(125 * D) * 9e3, Math.cos(125 * D) * 9e3, 0]));
    assert.ok(far[1] > 0.45 && far[1] < 0.7, `${name}: the horizon at ${far[1].toFixed(2)}`);
    if (w / h > 1.5) {
      const s = inPicture(pose, w / h, sun), c = inPicture(pose, w / h, CITY), tail = Math.min(...NOSE.map((q) => inPicture(pose, w / h, add([P[0], P[1], 0], q))[0]));
      assert.ok(s[0] > 0.08 && s[0] < 0.4, `${name}: the Sun at ${s[0].toFixed(2)}`);
      assert.ok(c[0] > s[0] + 0.1 && c[0] < tail, `${name}: the city at ${c[0].toFixed(2)}, the craft from ${tail.toFixed(2)}`);
    } else if (w / h < 0.8) { const s = inPicture(pose, w / h, sun); assert.ok(s && s[0] > 0.1 && s[0] < 0.95, `${name}: the Sun ${s}`); }
  }
});

test('the eye drifts at a walk, keeps over the grass, and turns after the craft as it goes', () => {
  for (const aspect of [16 / 9, 0.46]) {
    let was = openingPose(0, P, aspect);
    for (let t = 0.1; t < OPENING.stays; t += 0.1) {
      const gone = Math.max(0, t - 20), at = [0, -0.5 * 6.8 * gone * gone, P[2]], pose = openingPose(t, at, aspect, P), moved = Math.hypot(...sub(pose.eye, was.eye)) / 0.1;
      assert.ok(moved < 1.2, `${moved.toFixed(2)} m/s at ${t.toFixed(1)} s`);
      assert.ok(pose.eye[2] >= 1.8, 'fx.js would lift it');
      const [x, y] = inPicture(pose, aspect, at);
      assert.ok(x > 0.2 && x < 0.8 && y > 0.35 && y < 0.75, `${aspect.toFixed(2)}: the craft at ${x.toFixed(2)}, ${y.toFixed(2)}, ${t.toFixed(1)} s`);
      was = pose;
    }
  }
});

test('it goes over to the page\'s own camera without a jerk, sooner for whoever takes the craft', () => {
  const lasts = (how) => { let k = 1, t = 0; while (k > 0 && t < 60) { const next = openingShare(k, 0.02, how); assert.ok(next <= k); k = next; t += 0.02; } return t; };
  assert.ok(lasts({ held: true, taken: false }) >= 60, 'kept while it is held');
  assert.ok(Math.abs(lasts({ held: false, taken: false }) - OPENING.after) < 0.05 && Math.abs(lasts({ held: true, taken: true }) - OPENING.taken) < 0.05);
  assert.deepEqual([eased(0), eased(1)], [0, 1]);
  for (let k = 0; k < 1; k += 0.01) assert.ok(eased(k + 0.01) >= eased(k));
  assert.ok(eased(0.01) < 1e-4 && 1 - eased(0.99) < 1e-4, 'at rest at either end');
  assert.ok(Math.abs(lensBetween(60, 26, 0) - 60) < 1e-9 && Math.abs(lensBetween(60, 26, 1) - 26) < 1e-9);
  const main = readFileSync(join(here, '..', 'src', 'main.js'), 'utf8');
  assert.ok(main.includes(`Object.assign(input.look, { az: ${REST.az}, el: ${REST.el}, dist: ${REST.dist} })`), 'where a start again puts the page\'s own');
});

test('each start has its hour, a date in the address holds for all, and an address for one moment keeps the core\'s', () => {
  assert.equal(hourOf('runway'), parseDate(HOURS.runway));
  assert.ok(Math.abs(parseDate(CORE) - DEFAULT_EPOCH) < 1e-6 && Math.abs(hourOf('deck') - DEFAULT_EPOCH) < 1e-6 && Math.abs(hourOf('no such') - DEFAULT_EPOCH) < 1e-6);
  for (const name of Object.keys(HOURS)) assert.ok(name in SCENE && hourOf(name) !== null, name);
  assert.deepEqual(['', '?q=low', '?scene=deck', '?at=0'].map(startOf), ['runway', 'runway', 'runway', 'runway']);
  assert.deepEqual(['?at=775', '?walk=floor', '?q=low&at=3&bare'].map(startOf), [null, null, null]);
});

test('the runway begins at sunrise, and the Ring\'s start points by day, as the core has the Sun', { skip: why }, async () => {
  const core = new Core(await createRequire(import.meta.url)(built)());
  core.reset();
  const begin = (name) => { core.m._oc_scene(SCENE[name]); assert.equal(core.m._oc_sky_set_epoch(hourOf(name)), 1); core.m._oc_step(0); return core.read(); };
  const el = (s) => { const at = [s.siteE, s.siteN, s.siteU + RE]; return Math.asin(dot(unit(at), [s.sunE, s.sunN, s.sunU])) / D; };
  const start = begin('runway'), az = (Math.atan2(start.sunE, start.sunN) / D + 360) % 360;
  assert.ok(el(start) > 0.5 && el(start) < 2.5, `the Sun ${el(start).toFixed(1)} degrees up on the runway`);
  assert.ok(Math.abs(az - 112) < 1.5, `in the ${az.toFixed(1)}: the framing test's own`);
  assert.ok(morning(start.sunU, start.sunE).mist > 0.9);
  for (const name of ['port', 'approach', 'hover', 'deck']) {
    const s = begin(name), ring = [s.ringE, s.ringN, s.ringU], sun = [s.sunE, s.sunN, s.sunU], off = Math.acos(Math.abs(dot(sun, [s.ringAxE, s.ringAxN, s.ringAxU]))) / D;
    assert.ok(inSight(add(ring, scale(sun, 2e7)), ring, 0), `${name}: the Ring in the Earth's shadow`);
    assert.ok(off > 60, `${name}: the Sun ${off.toFixed(0)} degrees from the Ring's axis, too near it to reach the deck over the wall`);
  }
  // the entry begins with the Sun about to rise ahead of it, or just risen; the ways home to Dallas an hour or so before its sunset
  const e = begin('entry'), dip = Math.acos(RE / (RE + e.alt)) / D;
  assert.ok(el(e) + dip > -2 && el(e) + dip < 6, `the Sun ${(el(e) + dip).toFixed(1)} degrees over the horizon the entry sees`);
  for (const name of ['aerobatics', 'final', 'glide']) { const h = el(begin(name)); assert.ok(h > 4 && h < 12, `${name}: the Sun ${h.toFixed(1)} degrees up`); }
  // and the crew's whole flight from the runway's sunrise meets the Ring by day, with an hour of it to spare for the tours
  begin('runway');
  let s = core.step(Math.round(800 / 0.02));
  for (; s.t < 3500; s = core.step(1500)) { const ring = [s.ringE, s.ringN, s.ringU]; assert.ok(inSight(add(ring, scale([s.sunE, s.sunN, s.sunU], 2e7)), ring, 0), `the Ring in the shadow at ${s.t.toFixed(0)} s`); }
  core.m._oc_sky_set_epoch(DEFAULT_EPOCH);
});

test('the craft stands on concrete, the chevrons lie on the overrun, and the boards count the thousands down beside it', () => {
  const paved = pavement(START.lat, START.lon), on = (e, n) => paved.some((p) => within(p, e, n));
  for (const [e, n] of [[0, -8], [3.5, 5], [-3.5, 5], [9, 14], [-9, 14], [0, 18]]) assert.ok(on(e, n), `${e}, ${n} is grass`);
  assert.ok(!on(60, 60) && !on(0, 200) && !on(-60, -800), 'there is grass left');
  const over = paved.filter((p) => p.kind === 'overrun' && p.runway === '17C');
  for (const [e, n] of chevrons(START.lat, START.lon)) assert.ok(over.some((p) => within(p, e, n, 0.01)), `a chevron at ${e.toFixed(1)}, ${n.toFixed(1)}`);
  const all = boards(START.lat, START.lon);
  assert.ok(all.length >= 11 && all.every((b) => !on(b.e, b.n)));
  for (const b of all) assert.ok(Math.abs(Math.hypot(b.e + 21.4, b.n + 4084.3) / 304.8 - b.digit) < 0.02, `board ${b.digit}`);
});

test('the mist is the morning\'s: there at sunrise, gone by ten and at night\'s end of the day', () => {
  const at = (deg, east) => morning(Math.sin(deg * D), east);
  assert.ok(at(2, 0.9).mist > 0.9 && at(15, 0.7).mist === 0 && at(38, -0.2).mist === 0 && at(2, -0.9).mist === 0);
  assert.ok(at(2, 0.9).damp > 0.9 && at(38, -0.2).damp < 0.2);
});

test('the crew\'s shots go round the craft slowly all the way up, over the ground, and end in orbit with the Ring beside it', { skip: why }, async () => {
  const core = new Core(await createRequire(import.meta.url)(built)());
  let s = core.reset(), was = null, most = 0;
  assert.equal(crewLook(s), null, 'while the brakes are on the opening has the picture');
  for (; s.phase < 6; s = core.step(5)) {
    const look = crewLook(s);
    if (!look) continue;
    if (was) most = Math.max(most, Math.abs(look.az - was.az) / 0.1, Math.abs(look.el - was.el) / 0.1);
    assert.ok(look.dist > 40 && look.dist < 90 && s.alt + 2 + look.dist * Math.sin(look.el) > 4, `${JSON.stringify(look)} at ${s.t.toFixed(1)} s`);
    was = look;
  }
  assert.ok(most < 0.13, `${(most / D).toFixed(1)} degrees a second`);
  const end = crewLook(core.step(500));
  // the Ring, 25 km ahead, is 22 degrees across: to one side of the middle of the picture by half of that, and whole in it
  const across = (Math.atan(5000 / 25000) * 180) / Math.PI, aside = (Math.abs(end.az) * 180) / Math.PI;
  assert.ok(aside > 0.8 * across && aside + across < 45 && end.dist < 80, `in orbit ${JSON.stringify(end)}, the Ring ${aside.toFixed(1)} degrees to the side`);
  assert.deepEqual(CARDS.find((c) => c.scene === SCENE.orbit).look, AHEAD, 'and the start point in orbit is that shot');
  // nobody's but a crew's
  assert.equal(crewLook({ ...s, auto: AUTO.off }), null);
  assert.equal(crewLook({ ...s, auto: AUTO.dock }), null);
  const own = { az: 0, el: 0.2, dist: 70, dragging: false };
  assert.equal(lookBetween(own, null, 1), own);
  assert.deepEqual(lookBetween(own, { az: 1, el: 0, dist: 50 }, 0.5), { az: 0.5, el: 0.1, dist: 60, dragging: false });
  // down on a pad it comes in, from where it stood, and then goes slowly round, at under six degrees a second and in the end half of one
  assert.equal(landedLook(own, 0), own);
  for (let t = 0; t < 14; t += 0.1) { const a = landedLook(own, t), b = landedLook(own, t + 0.1); assert.ok(b.dist <= a.dist && b.dist > 35 && Math.abs(b.az - a.az) / 0.1 < 6 * D, `${t}`); }
  for (const t of [30, 45]) assert.ok(Math.abs((landedLook(own, t + 1).az - landedLook(own, t).az) / D - 0.5) < 0.01, `${t} s`);
  assert.deepEqual(landedLook(own, 80), landedLook(own, 300), 'and then stands');
  assert.equal(landedLook(own, 20, 0.6).dist, own.dist, 'from no nearer on a narrow screen, which would cut the craft off');
});
