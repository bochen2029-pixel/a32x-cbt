// The new parts' names on the page are their headers': each block's readouts in the header's order, each enum and each
// number, so that a part changed on one side alone fails here and not in flight. The air's table on the page is the
// core's own function, and no other file of the page holds its formula. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AL_NO, AL_PH, AL_WO, AUTOLAND, AUTOLAND_OUT, refusedText } from '../src/autoland-hud.js';
import { BOOM_OUT } from '../src/boom-hud.js';
import { AUTO, Core } from '../src/core.js';
import { GUARD_DO, GUARD_NO, GUARD_OUT, SHOW_S, doingText } from '../src/guard-hud.js';
import { AIR, AIR_PLATEAU_M, AIR_TOP_M, RING_AIR_OUT, WORLD, WORLD_CLEAR_M, airAt, airTable, sigmaIn } from '../src/ring-air.js';
import { SCENE } from '../src/scenes-cards.js';
import { TV_NO, TV_OUT, whyText } from '../src/tv-hud.js';

const here = dirname(fileURLToPath(import.meta.url));
const read = (name) => readFileSync(join(here, '..', '..', 'core', name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const camel = (n) => n.toLowerCase().replace(/_([a-z])/g, (_, c) => c.toUpperCase());

// the readouts of a header's enum, in its order: from its first name to its count, units dropped
function outOf(header, prefix, first, count) {
  const h = read(header), body = h.slice(h.indexOf(`${first} = 0`), h.indexOf(count));
  const names = [...body.matchAll(new RegExp(`\\b(${prefix}[A-Z_]+)\\b`, 'g'))].map((m) => m[1]);
  return names.map((n) => camel(n.slice(prefix.length).replace(/_(DEG|M)$/, '')));
}
const enumOf = (header, prefix) => Object.fromEntries([...read(header).matchAll(new RegExp(`\\b${prefix}([A-Z_]+)\\s*=\\s*(\\d+)`, 'g'))].map((m) => [camel(m[1]), Number(m[2])]));
const define = (header, name) => Number(read(header).match(new RegExp(`#define ${name}\\s+([0-9.]+)`))[1]);

test('the open Ring\'s air: its readouts, its fields and its numbers are orbit_ring_air.h\'s', () => {
  assert.deepEqual(RING_AIR_OUT, outOf('orbit_ring_air.h', 'OC_RA_', 'OC_RA_OPEN', 'OC_RA_COUNT'));
  assert.deepEqual(Object.keys(AIR), outOf('orbit_ring_air.h', 'OC_AIR_', 'OC_AIR_RHO', 'OC_AIR_FIELDS'));
  assert.deepEqual(Object.values(AIR), [0, 1, 2, 3, 4]);
  assert.deepEqual(WORLD, enumOf('orbit_ring_air.h', 'OC_WORLD_'));
  assert.equal(AIR_TOP_M, define('orbit_ring_air.h', 'OC_AIR_TOP_M'));
  assert.equal(AIR_PLATEAU_M, define('orbit_ring_air.h', 'OC_AIR_PLATEAU_M'));
  assert.equal(WORLD_CLEAR_M, define('orbit_ring_air.h', 'OC_WORLD_CLEAR_M'));
});

test('the autoland: its readouts, its numbers and its names are orbit_autoland.h\'s, and every refusal has words', () => {
  const h = 'orbit_autoland.h';
  assert.deepEqual(AUTOLAND_OUT, outOf(h, 'OC_AL_', 'OC_AL_PHASE', 'OC_AL_COUNT'));
  assert.deepEqual(AL_PH, enumOf(h, 'OC_AL_PH_'));
  assert.deepEqual(AL_NO, enumOf(h, 'OC_AL_NO_'));
  assert.deepEqual(AL_WO, enumOf(h, 'OC_AL_WO_'));
  assert.deepEqual(AUTOLAND, {
    glide: define(h, 'OC_AL_GLIDE_DEG'), fix: define(h, 'OC_AL_FIX_M'), decide: define(h, 'OC_AL_DECIDE_M'), fixSpeed: define(h, 'OC_AL_FIX_SPEED'),
    decideSpeed: define(h, 'OC_AL_DECIDE_SPEED'), reserve: define(h, 'OC_AL_RESERVE_KG'),
  });
  for (let no = 1; no <= AL_NO.built; no++) assert.ok(refusedText(no).length > 10, `refusal ${no} says nothing`);
});

test('thrust vectoring: its readouts and its names are orbit_tv.h\'s, and every reason has words', () => {
  assert.deepEqual(TV_OUT, outOf('orbit_tv.h', 'OC_TV_', 'OC_TV_ON', 'OC_TV_COUNT'));
  assert.deepEqual(TV_NO, enumOf('orbit_tv.h', 'OC_TV_NO_'));
  for (const [name, no] of Object.entries(TV_NO)) assert.equal(whyText(no) !== '', name !== 'none', name);
});

test('the guard: its readouts, its names and its numbers are orbit_guard.h\'s, and all it does has words', () => {
  const h = 'orbit_guard.h';
  assert.deepEqual(GUARD_OUT, outOf(h, 'OC_GUARD_', 'OC_GUARD_ON', 'OC_GUARD_COUNT'));
  assert.deepEqual(GUARD_NO, enumOf(h, 'OC_GUARD_NO_'));
  assert.deepEqual(GUARD_DO, enumOf(h, 'OC_GUARD_DO_'));
  assert.equal(SHOW_S, define(h, 'OC_GUARD_SHOW_S'));
  for (const [name, doing] of Object.entries(GUARD_DO)) assert.equal(doingText(doing) !== '', name !== 'none', name);
});

test('the sound barrier\'s readouts and the scenes are their headers\'', () => {
  assert.deepEqual(BOOM_OUT, outOf('orbit_boom.h', 'OC_BOOM_', 'OC_BOOM_MACH', 'OC_BOOM_COUNT'));
  const { count, ...there } = enumOf('orbit_scene.h', 'OC_SCENE_');
  assert.deepEqual(SCENE, there);
  assert.equal(Object.keys(SCENE).length, Object.values(SCENE).length);
});

test('the air on the page is the core\'s: the table reads as the function does, and no file of the page has its formula', { skip: !existsSync(built) && `no module at ${built}: build it first` }, async () => {
  const core = new Core(await createRequire(import.meta.url)(built)());
  core.reset();
  assert.equal(airAt(core, 0).rho, 1.225);
  assert.equal(airAt(core, 0).pressure, 101325);
  assert.equal(airAt(core, AIR_TOP_M).sigma, 0);
  assert.equal(airAt(core, 10, 501).sigma, 0, 'past the wall');
  const table = airTable(core);
  let worst = 0;
  for (let h = 0; h <= 60; h += 0.013) worst = Math.max(worst, Math.abs(sigmaIn(table, h) - airAt(core, h).sigma));
  assert.ok(worst < 2e-4, `the table is ${worst} off the core's air`);
  assert.equal(sigmaIn(table, -2), 1);
  assert.equal(sigmaIn(table, NaN), 0);
  for (const f of readdirSync(join(here, '..', 'src'))) {
    const src = readFileSync(join(here, '..', 'src', f), 'utf8');
    assert.ok(!/8429|8430|0\.01688|OC_AIR_SKIN|air_?skin/i.test(src), `${f} has numbers of the air's own formula`);
  }
});

test('the core refuses the autoland on the page as it does in the core, and says why', { skip: !existsSync(built) && `no module at ${built}: build it first` }, async () => {
  const core = new Core(await createRequire(import.meta.url)(built)());
  core.reset();
  core.addBlock('autoland', '_oc_autoland_out', '_oc_autoland_out_len', AUTOLAND_OUT);
  core.addBlock('ringAir', '_oc_ring_air_out', '_oc_ring_air_out_len', RING_AIR_OUT);
  core.addBlock('tv', '_oc_tv_out', '_oc_tv_out_len', TV_OUT);
  core.addBlock('boom', '_oc_boom_out', '_oc_boom_out_len', BOOM_OUT);
  const hash = core.hash();
  core.auto(AUTO.autoland);
  assert.equal(core.s.auto, AUTO.crew);
  assert.equal(core.autoland.refused, AL_NO.roofed);
  assert.equal(core.hash(), hash);
  assert.equal(core.m._oc_world(WORLD.open), WORLD.open);
  core.read();
  assert.equal(core.ringAir.open, 1);
});
