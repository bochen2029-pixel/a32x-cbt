// The autoland on the page against the core's own flight of it: the path drawn is the path flown, to the centimetre; the eye
// keeps the craft in the free part of the screen from the hub to the pad; the crew's approach scores as well as it should;
// a person on the page's cues, on the keys, gets down; and pads and the wave-off do what the page says. Where the core has
// no autoland built yet (it refuses, OC_AL_NO_BUILT) there is nothing to hold it to, and that is said. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AL_NO, AL_PH, AUTOLAND_OUT, byHand, phaseOf } from '../src/autoland-hud.js';
import { FIX_OUT, approachEye, gateList, leftToGo, overPad, pathHeight, ringFrame, velocityOver, wheelView } from '../src/autoland-math.js';
import { Flown, lensFor, offCentre, placePanel } from '../src/autoland-score.js';
import { AUTO, Core, PH, RING, SAS } from '../src/core.js';
import { DECK_OUT, DECK_V } from '../src/deck-hud.js';
import { DOCK_OUT } from '../src/dock-hud.js';
import { cross, dot, length, sub, unit } from '../src/frames.js';
import { RING_AIR_OUT, WORLD } from '../src/ring-air.js';

const here = dirname(fileURLToPath(import.meta.url));
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));

// A core at the hold point off the hub's port, the Ring open, the autoland asked for.
async function engaged() {
  const core = new Core(await createRequire(import.meta.url)(built)());
  let s = core.reset();
  core.addBlock('ringAir', '_oc_ring_air_out', '_oc_ring_air_out_len', RING_AIR_OUT);
  core.addBlock('autoland', '_oc_autoland_out', '_oc_autoland_out_len', AUTOLAND_OUT);
  core.addBlock('deck', '_oc_deck_out', '_oc_deck_out_len', DECK_OUT);
  core.addBlock('dock', '_oc_dock_out', '_oc_dock_out_len', DOCK_OUT);
  core.m._oc_world(WORLD.open);
  while (s.phase !== PH.orbit && s.t < 1500) s = core.step(250);
  core.auto(AUTO.approach);
  while (s.portRange > 5 && s.t < 4000) s = core.step(100);
  assert.ok(s.portRange < 5, 'at the hold point');
  core.auto(AUTO.autoland);
  s = core.read();
  return { core, s, al: core.autoland, d: core.deck, none: Math.round(core.autoland.refused) === AL_NO.built };
}
const why = !existsSync(built) && `no module at ${built}: build it first`;
const NONE = 'the core\'s autoland is not built yet: it refuses, and says so';
const craftIn = (s) => { const F = ringFrame(s); return { F, place: F.place([s.siteE, s.siteN, s.siteU]) }; };

test('the path drawn is the path the core flies, the eye keeps the craft in the picture, and the crew\'s approach scores', { skip: why }, async (t) => {
  const { core, al, d, none } = await engaged();
  if (none) { t.skip(NONE); return; }
  assert.equal(core.s.auto, AUTO.autoland);
  const W = 1280, H = 720, panel = placePanel(W, H, { top: 66, left: 262 }), lens = lensFor(H, panel.free), off = offCentre(W, H, panel.free, lens), k = H / 2 / Math.tan((lens * Math.PI) / 360);
  const flown = new Flown(), seen = new Set(), t0 = core.s.t;
  let worst = 0, place0 = 0, turn = 0, was = null, on = 0;
  while (!(al.phase === AL_PH.landed && d.onDeck > 0.5) && core.s.t - t0 < 700 && !core.s.crashed) {
    const s = core.step(5), phase = Math.round(al.phase), { place } = craftIn(s);
    seen.add(phase);
    if (phase === AL_PH.final || phase === AL_PH.convert) {
      on++;
      worst = Math.max(worst, Math.abs(al.height - pathHeight(al.toGo) - al.gs));
      place0 = Math.max(place0, length(sub(place, overPad(Math.round(al.pad), al.toGo, al.height, al.loc))));
    }
    if (phase >= AL_PH.capture) flown.see(al, false);
    if (phase >= AL_PH.capture) {
      const e = approachEye({ place, velocity: velocityOver(place, d), pad: Math.round(al.pad), toGo: al.toGo, aspect: W / H, off, room: off.room }), f = unit(sub(e.target, e.eye)), right = unit(cross(f, e.up)), up = cross(right, f), q = sub(place, e.eye), z = dot(q, f);
      const at = [W / 2 + (dot(q, right) / z) * k, H / 2 - (dot(q, up) / z) * k];
      assert.ok(z > 0 && at[0] > 0 && at[0] < W && at[1] > panel.free.y && at[1] < panel.y, `phase ${phase}, ${al.toGo.toFixed(0)} m to go: the craft at ${at.map(Math.round)}`);
      if (was) turn = Math.max(turn, (Math.acos(Math.min(1, dot(f, was))) * 180) / Math.PI / 0.1);   // against the wheel: its frame
      was = f;
      const left = phase === AL_PH.capture ? leftToGo(al.toGo) : Math.max(0, al.toGo), v = wheelView(left, al.height, 290, 86), p = v.at(left, al.height);
      assert.ok(p[0] >= -1 && p[0] <= 291 && p[1] >= -1 && p[1] <= 87, `in the wheel's picture at ${p.map(Math.round)}`);
    }
  }
  for (const p of [AL_PH.depart, AL_PH.capture, AL_PH.final, AL_PH.convert, AL_PH.descend, AL_PH.landed]) assert.ok(seen.has(p), `phase ${p} flown`);
  assert.ok(on > 300 && worst < 0.01 && place0 < 0.02, `over ${on} looks, the path ${worst.toFixed(4)} m from the core's, the craft's place ${place0.toFixed(4)} m from the readouts'`);
  assert.ok(turn < 12, `the eye turns with the wheel, at most ${turn.toFixed(1)} degrees a second against it`);
  assert.equal(Math.round(d.tdVerdict), DECK_V.landed);
  const r = flown.result(d);
  assert.equal(r.gates.flown, gateList().length, 'every gate flown, the fix\'s own too');
  assert.equal(r.gates.clean, gateList().length);
  assert.ok(r.score >= 90, `the crew's approach scores ${r.score}: ${r.say}`);
  t.diagnostic(`${(core.s.t - t0).toFixed(0)} s, ${al.propUsed.toFixed(0)} kg, down at ${d.tdSink.toFixed(2)} m/s, ${d.tdOff.toFixed(2)} m off; scored ${r.score}, at most ${r.worst.dots.toFixed(2)} dots off`);
});

// A person: looks five times a second, holds a key or does not, and moves the throttle toward what the sink wanted asks.
function person(core) {
  const h = { pitch: 0, roll: 0, yaw: 0, throttle: 0.5, tx: 0, ty: 0, tz: 0, gear: true, brake: 0 }, { autoland: al, deck: d } = core;
  let next = 0;
  const lever = (v) => 0.5 + (Math.abs(v) < 0.05 ? 0 : Math.sign(v) * (0.12 + (0.88 * Math.min(8, Math.abs(v))) / 8)) / 2;
  h.throttle = lever(d.vertical);   // as the page hands the craft over (autoland-view.js, take)
  return () => {
    if (core.s.t >= next) {
      next = core.s.t + 0.2;
      h.pitch = -(al.fdAlong - d.along) > 1 ? -1 : 0;
      const side = al.fdAcross - d.across;
      h.roll = side > 0.6 ? -1 : side < -0.6 ? 1 : 0;
      h.throttle += Math.max(-0.12, Math.min(0.12, lever(al.fdVertical) - h.throttle));
    }
    core.controls(h);
  };
}

test('a person on the page\'s cues, on the keys, flies it from the fix down to the pad', { skip: why }, async (t) => {
  const { core, al, d, none } = await engaged();
  if (none) { t.skip(NONE); return; }
  while (!(Math.round(al.phase) === AL_PH.final && al.toGo < FIX_OUT - 100) && core.s.t < 4000) core.step(10);
  core.auto(AUTO.off);
  core.sas(SAS.deck);
  assert.ok(byHand(core.s, al), 'the cues are there for them');
  const hands = person(core), flown = new Flown(), phases = new Set(), t0 = core.s.t;
  while (!(d.onDeck > 0.5) && core.s.t - t0 < 260 && !core.s.crashed) {
    hands();
    core.step(1);
    if (byHand(core.s, al)) { flown.see(al, true); phases.add(phaseOf(core.s, al)); }
  }
  assert.equal(core.s.crashed, 0);
  const r = flown.result(d);
  assert.ok(r && r.own && r.score > 70, `scored ${r && r.score}`);
  for (const p of [AL_PH.final, AL_PH.convert, AL_PH.descend]) assert.ok(phases.has(p), `phase ${p} on the instrument`);
  t.diagnostic(`down at ${d.tdSink.toFixed(2)} m/s, ${d.tdOff.toFixed(2)} m from the centre; scored ${r.score}, ${r.gates.clean} of ${r.gates.flown} gates: ${r.say}`);
});

test('handed back part of the way down, the autoland takes it from there; asked again on the way in it changes pads, and on the final waves off', { skip: why }, async (t) => {
  const { core, al, d, none } = await engaged();
  if (none || typeof core.m._oc_autoland_pad !== 'function') { t.skip(NONE); return; }
  while (Math.round(al.phase) !== AL_PH.capture && core.s.t < 4000) core.step(10);
  const next = (Math.round(al.pad) + 1) % RING.deck.pads;
  assert.equal(core.m._oc_autoland_pad(next), next);
  while (Math.round(al.phase) !== AL_PH.final && core.s.t < 4000 && !core.s.crashed) core.step(10);
  assert.equal(Math.round(al.pad), next, 'to the pad asked for');
  while (al.toGo > 2600) core.step(10);
  core.auto(AUTO.off);
  core.sas(SAS.deck);
  const hands = person(core);
  for (let i = 0; i < 250; i++) { hands(); core.step(1); }
  core.auto(AUTO.autoland);
  assert.equal(core.s.auto, AUTO.autoland, `refused ${al.refused}`);
  assert.equal(Math.round(al.phase), AL_PH.final, 'on the path from there');
  while (al.toGo > 1500) core.step(10);
  assert.equal(core.m._oc_autoland_waveoff(), 1);
  core.read();
  assert.equal(Math.round(al.phase), AL_PH.waveoff);
  const t0 = core.s.t;
  while (!(d.onDeck > 0.5) && core.s.t - t0 < 400 && !core.s.crashed) core.step(25);
  assert.equal(Math.round(d.tdVerdict), DECK_V.landed);
  assert.equal(Math.round(d.tdPad), next);
});
