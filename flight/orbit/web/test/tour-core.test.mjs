// The tours flown on the core, without a page: tour-plan.js's stages give their commands to the core as the page would, time
// runs as they ask, and the whole one goes from the runway to orbit, the hub, the Ring's floor, the deck and home to a stop
// on 17C; the short one from the hub to the pad. What the page adds is stood in for here: the walk (on and off), the skip
// ahead to orbit and to the burn (return-view.js), a frame a thirtieth of a second. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AL_NO, AL_PH, AUTOLAND_OUT } from '../src/autoland-hud.js';
import { AUTO, Core, DT, PH } from '../src/core.js';
import { DECK_OUT, DECK_V } from '../src/deck-hud.js';
import { DOCK_OUT } from '../src/dock-hud.js';
import { deckNoon } from '../src/autoland-math.js';
import { inSight, scale, add } from '../src/frames.js';
import { hourOf } from '../src/hours.js';
import { RING_AIR_OUT, WORLD } from '../src/ring-air.js';
import { LANDING, ORDER, RET_PH, TURN, snapshot, tourStep } from '../src/tour-plan.js';

const here = dirname(fileURLToPath(import.meta.url));
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const RET_OUT = [   // orbit_return.h's, as return-view.js has them (that module draws; return.test.mjs holds it to the header)
  'phase', 'event', 'tEvent', 'range', 'cross', 'togo', 'bankCmd', 'alphaCmd', 'miss', 'reversals', 'dv', 'passes', 'heat', 'heatPeak', 'heatLoad', 'temp', 'glow', 'load', 'loadPeak',
  'qbarPeak', 'over', 'glideDev', 'touched', 'tdSink', 'tdAlong', 'tdOff', 'tdSpeed', 'tdPitch', 'tdT', 'stopped', 'stopAlong', 'stopOff', 'propUsed', 'refused', 'windE', 'windN', 'reach', 'skipped', 'tdCrab', 'lowered',
];

// Flies a tour from its first stage to its end. Returns what was seen: the stages, the titles, the views, the watcher's time.
async function fly(first, limit) {
  const core = new Core(await createRequire(import.meta.url)(built)());
  core.reset();
  core.addBlock('ringAir', '_oc_ring_air_out', '_oc_ring_air_out_len', RING_AIR_OUT);
  for (const [key, names] of [['dock', DOCK_OUT], ['deck', DECK_OUT], ['ret', RET_OUT], ['autoland', AUTOLAND_OUT]]) core.addBlock(key, `_oc_${key === 'ret' ? 'return' : key}_out`, `_oc_${key === 'ret' ? 'return' : key}_out_len`, names);
  const seen = { stages: [first], titles: [], views: new Set(), commands: [], touch: null };
  let stage = first, memory = {}, wall = 0, walking = false, warp = 1, skip = null, debt = 0;
  const hour = (name) => { core.m._oc_sky_set_epoch(hourOf(name)); core.m._oc_step(0); };   // as the page has it (sky.js, begin): the Sun is the start point's own
  const give = (c) => {
    seen.commands.push(c);
    const s = core.s;
    if (c === 'reset') { hour('runway'); core.reset(); }
    else if (c === 'world-open') { assert.equal(core.m._oc_world(WORLD.open), WORLD.open, 'the Ring opens, the craft far from it'); core.read(); }
    else if (c === 'dock') { if (core.dock.docked > 0.5) { core.m._oc_undock(); core.read(); } else core.auto(AUTO.dock); }
    else if (c === 'approach') core.auto(AUTO.approach);
    else if (c === 'autoland') core.auto(AUTO.autoland);
    else if (c === 'deck') core.auto(AUTO.deck);
    else if (c === 'takeoff') core.auto(AUTO.takeoff);
    else if (c === 'crew') core.auto(AUTO.crew);
    else if (c === 'orbit') { core.auto(AUTO.crew); skip = 'orbit'; }
    else if (c === 'scene-port') { if (typeof core.m._oc_scene === 'function') core.m._oc_scene(5); hour('port'); core.read(); }
    else if (c === 'return') { if (Math.round(s.auto) === AUTO.return) skip = 'burn'; else core.auto(AUTO.return); }
    else assert.fail(`the tour gave ${c}, which this test does not know`);
  };
  for (; wall < limit; wall += 1 / 30) {
    const out = tourStep(stage, memory, snapshot(core, walking, wall, { skipping: skip === 'burn' }));
    if (out.walk) walking = out.walk !== 'stop';
    out.commands.forEach(give);
    if (out.warp) warp = out.warp;
    if (out.view) seen.views.add(out.view);
    if (out.caption && out.caption.title !== seen.titles.at(-1)) seen.titles.push(out.caption.title);
    if (out.caption) assert.doesNotMatch(out.caption.text, /undefined|NaN|Infinity/, out.caption.title);
    stage = out.stage;
    memory = out.memory;
    if (stage !== seen.stages.at(-1)) seen.stages.push(stage);
    if (!seen.touch && core.deck.onDeck > 0.5) {
      const s = core.s, P = [s.siteE, s.siteN, s.siteU], noon = deckNoon(s);
      seen.touch = { ...core.deck, noon: noon > TURN / 2 ? noon - TURN : noon, sunlit: inSight(add(P, scale([s.sunE, s.sunN, s.sunU], 2e7)), P, 0) };
    }
    if (out.ended) { seen.ended = true; break; }
    if (skip === 'orbit') { core.step(1500); if (core.s.phase >= PH.orbit) skip = null; } else if (skip === 'burn') {
      core.step(1500);
      const r = core.ret, ph = Math.round(r.phase);
      if ((ph !== RET_PH.wait && ph !== RET_PH.depart) || (ph === RET_PH.wait && r.tEvent < 60)) skip = null;
    } else { debt += (warp / 30) / DT; const n = Math.floor(debt); debt -= n; core.step(n); }
    assert.equal(core.s.crashed, 0, `${stage}, ${wall.toFixed(0)} s: crashed`);
  }
  return { ...seen, core, wall };
}
const why = !existsSync(built) && `no module at ${built}: build it first`;

test('the whole tour flies: runway, orbit, the hub, the floor, down into the open Ring, off it, home to a stop on 17C', { skip: why }, async (t) => {
  const r = await fly('runway', 1500);
  assert.ok(r.ended, `it did not end: ${r.stages.at(-1)} after ${r.wall.toFixed(0)} s`);
  assert.deepEqual(r.stages, ORDER);
  assert.equal(Math.round(r.core.ret.phase), RET_PH.stopped);
  assert.ok(Math.abs(r.core.ret.stopOff) < 23, 'on the runway');
  assert.equal(Math.round(r.touch.tdVerdict), DECK_V.landed, 'and landed on a pad on the way');
  // the page's title gives its length in words: put right there when it changes
  const minutes = ['nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen'][Math.round(r.wall / 60) - 9];
  assert.ok(readFileSync(join(here, '..', 'index.html'), 'utf8').includes(`home again in ${minutes} minutes`), `it takes ${(r.wall / 60).toFixed(1)} minutes, and the title says otherwise`);
  const autoland = Math.round(r.core.autoland.refused) !== AL_NO.built;
  if (autoland) {
    assert.ok(Math.abs(r.touch.noon) < 32 && r.touch.sunlit, `it touches down by day, before the Ring goes into the Earth's shadow: at ${r.touch.tdT.toFixed(0)} s, the deck's noon ${(-r.touch.noon).toFixed(0)} s before`); assert.ok(!r.commands.includes('deck'), 'by the autoland'); for (const v of ['chase', 'cockpit', 'from the Ring']) assert.ok(r.views.has(v), v); assert.ok(r.titles.includes('Into the air')); }
  else assert.ok(r.commands.includes('deck'), 'the autoland not built, by the deck crew');
  t.diagnostic(`${(r.wall / 60).toFixed(1)} minutes, the touch at ${r.touch.tdT.toFixed(0)} s, the deck's noon ${(-r.touch.noon).toFixed(0)} s before it, ${r.touch.sunlit ? 'out of' : 'in'} the Earth's shadow, landed on the Ring by ${autoland ? 'the autoland' : 'the deck crew (the autoland is not built)'}: ${r.titles.join(' · ')}`);
});

test('the short tour flies: the hub, the glide path, the pad', { skip: why }, async (t) => {
  const r = await fly(LANDING[0], 600);
  assert.ok(r.ended, `it did not end: ${r.stages.at(-1)} after ${r.wall.toFixed(0)} s`);
  if (Math.round(r.core.autoland.refused) === AL_NO.built) { assert.deepEqual(r.stages, LANDING); t.diagnostic('the autoland is not built yet: the short tour says so and ends'); return; }
  assert.deepEqual(r.stages, LANDING.slice(0, 2));
  assert.equal(Math.round(r.core.autoland.phase), AL_PH.landed);
  assert.equal(Math.round(r.touch.tdVerdict), DECK_V.landed);
  assert.ok(Math.abs(r.touch.noon) < 30 && r.touch.sunlit, `it touches down by day: the deck's noon ${(-r.touch.noon).toFixed(0)} s before`);
  t.diagnostic(`${r.wall.toFixed(0)} s, the deck's noon ${(-r.touch.noon).toFixed(0)} s before the touch: ${r.titles.join(' · ')}`);
});
