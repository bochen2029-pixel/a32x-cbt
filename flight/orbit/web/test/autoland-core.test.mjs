// The autoland on the page against the core's own flight of it: the road drawn is the road flown; the eye keeps the craft in the
// free part of the screen from the hub to the pad; what the instrument says holds the craft up accounts for its weight; what was
// foreseen at the fix is what comes; a person on the page's cues, on the keys, gets down; and pads and the wave-off do what the page says. Where the core has
// no autoland built yet (it refuses, OC_AL_NO_BUILT) there is nothing to hold it to, and that is said. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AL_NO, AL_PH, AUTOLAND_OUT, byHand, phaseOf } from '../src/autoland-hud.js';
import { FIX_OUT, approachEye, leftToGo, overPad, ringFrame, velocityOver, wheelView } from '../src/autoland-math.js';
import { Flown, lensFor, offCentre, placePanel } from '../src/autoland-score.js';
import { Foretold, HeldBy, Ways, held, on, readWay } from '../src/autoland-way.js';
import { AUTO, Core, PH, RING, SAS } from '../src/core.js';
import { DECK_OUT, DECK_V } from '../src/deck-hud.js';
import { DOCK_OUT } from '../src/dock-hud.js';
import { cross, dot, length, sub, unit } from '../src/frames.js';
import { RING_AIR_OUT, WIND_SEED, WINDS, WORLD } from '../src/ring-air.js';
import { SCENE } from '../src/scenes-cards.js';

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

// What the page draws of the ways the autoland solves, held to the flight: every way it takes up is kept, and the craft's own track; and
// then where each way had the craft some seconds on, against where it was. As the page does it: Ways, asked at every frame.
class Drawn {
  constructor() { this.ways = new Ways(); this.taken = []; this.track = []; this.first = 0; }

  see(core) {
    const { s, autoland: al } = core, coming = Math.round(al.phase) < AL_PH.final;
    if (this.ways.see(al, s.t, () => readWay(core))) {
      this.taken.push(this.ways.way);
      const r = readWay(core)[0];
      this.first = Math.max(this.first, Math.hypot(r.s - al.toGo, r.h - al.height, r.c - al.loc));
    }
    if (!coming) this.track.push({ t: s.t, s: al.toGo, h: al.height, c: al.loc });
  }

  // How far off the ways were `ahead` seconds on: the middling and the most, up or across, and along; m.
  off(ahead) {
    const T = this.track, t0 = T[0].t, dt = T[1].t - t0, end = T[T.length - 1].t - 0.1, side = [], along = [];
    for (const w of this.taken) {
      const t = w.taken + ahead;
      if (w.taken < t0 || t > end) continue;
      const p = on(w, t), q = T[Math.round((t - t0) / dt)];
      side.push(Math.hypot(p.h - q.h, p.c - q.c));
      along.push(Math.abs(p.s - q.s));
    }
    const of = (v) => { v.sort((x, y) => x - y); return { middling: v[v.length >> 1], most: v[v.length - 1], n: v.length }; };
    return { side: of(side), along: of(along) };
  }
}

test('the road drawn is the road flown, the eye keeps the craft in the picture, and what was foreseen at the fix is what comes', { skip: why }, async (t) => {
  const { core, al, d, none } = await engaged();
  if (none) { t.skip(NONE); return; }
  assert.equal(core.s.auto, AUTO.autoland);
  const W = 1280, H = 720, panel = placePanel(W, H, { top: 66, left: 262 }), lens = lensFor(H, panel.free), off = offCentre(W, H, panel.free, lens), k = H / 2 / Math.tan((lens * Math.PI) / 360);
  const drawn = new Drawn(), heldBy = new HeldBy(), foretold = new Foretold(), seen = new Set(), t0 = core.s.t, sums = [];
  let place0 = 0, turn = 0, was = null, last = null, lift = null, alone = 0, fix = null, spread = 0;
  while (!(al.phase === AL_PH.landed && d.onDeck > 0.5) && core.s.t - t0 < 700 && !core.s.crashed) {
    const s = core.step(5), phase = Math.round(al.phase), { place } = craftIn(s);
    seen.add(phase);
    if (phase === AL_PH.capture && drawn.ways.way) last = drawn.ways.way;
    drawn.see(core); heldBy.see(al, s.t); foretold.see(al, s.t);
    if (phase >= AL_PH.final && phase <= AL_PH.descend) {
      if (!fix) { const r = last.rows[0]; fix = { t: r.at - s.t, m: Math.hypot(on(last, s.t).s - al.toGo, on(last, s.t).h - al.height, on(last, s.t).c - al.loc) }; }
      place0 = Math.max(place0, length(sub(place, overPad(Math.round(al.pad), al.toGo, al.height, al.loc))));
      spread = Math.max(spread, al.touchSpread);
      // what holds it up, against what it weighs there and what it is speeding up by
      const net = al.upAir + al.upDrive + al.upRcs - al.pull * 9.80665;
      if (lift) { lift.gave += (net + lift.net) / 2 * (s.t - lift.last); lift.net = net; lift.last = s.t; }
      if (al.height < 3.4) lift = null;   // the legs on the deck: it bears some of it now
      if (lift && s.t - lift.t >= 1 - 1e-6) { sums.push(Math.abs(lift.gave - (d.vertical - lift.v)) / (s.t - lift.t)); lift = null; }
      if (!lift && al.height >= 3.4) lift = { t: s.t, last: s.t, v: d.vertical, net, gave: 0 };
      if (held(al) && held(al).air > 0.9) alone += 0.1;
    }
    if (phase >= AL_PH.capture) {
      const e = approachEye({ place, velocity: velocityOver(place, d), pad: Math.round(al.pad), toGo: al.toGo, aspect: W / H, off, room: off.room }), f = unit(sub(e.target, e.eye)), right = unit(cross(f, e.up)), up = cross(right, f), q = sub(place, e.eye), z = dot(q, f), k1 = k / e.lens;
      const at = [W / 2 + (dot(q, right) / z) * k1, H / 2 - (dot(q, up) / z) * k1];
      assert.ok(z > 0 && at[0] > 0 && at[0] < W && at[1] > panel.free.y && at[1] < panel.y, `phase ${phase}, ${al.toGo.toFixed(0)} m to go: the craft at ${at.map(Math.round)}`);
      if (was) turn = Math.max(turn, (Math.acos(Math.min(1, dot(f, was))) * 180) / Math.PI / 0.1);   // against the wheel: its frame
      was = f;
      const left = phase === AL_PH.capture ? leftToGo(al.toGo) : Math.max(0, al.toGo), v = wheelView(left, al.height, 290, 86), p = v.at(left, al.height);
      assert.ok(p[0] >= -1 && p[0] <= 291 && p[1] >= -1 && p[1] <= 87, `in the wheel's picture at ${p.map(Math.round)}`);
    }
  }
  for (const p of [AL_PH.depart, AL_PH.capture, AL_PH.final, AL_PH.convert, AL_PH.descend, AL_PH.landed]) assert.ok(seen.has(p), `phase ${p} flown`);
  assert.equal(Math.round(d.tdVerdict), DECK_V.landed);
  // the road: from the craft, in the wheel's own frame; and where it has the craft in a second and in five, there the craft is
  const one = drawn.off(1), five = drawn.off(5), many = drawn.off(20);
  assert.ok(five.side.n > 200, `${five.side.n} ways looked back on`);
  assert.ok(drawn.first < 0.1 && place0 < 0.02, `a way begins ${drawn.first.toFixed(3)} m from the craft, whose place is ${place0.toFixed(4)} m from the readouts'`);
  assert.ok(one.side.most < 0.5 && one.along.most < 1 && five.side.middling < 0.2 && five.side.most < 1 && five.along.most < 3, JSON.stringify({ one, five }));
  assert.ok(fix.m < 25, `at the fix it is ${fix.m.toFixed(1)} m from where the road began while it fell out to it`);
  assert.ok(turn < 12, `the eye turns with the wheel, at most ${turn.toFixed(1)} degrees a second against it`);
  // who holds it up: all of the weight is accounted for, and the wings have it alone for half of the way
  const worst = Math.max(...sums);
  assert.ok(sums.length > 50 && worst < 0.15, `what holds it up and what it weighs differ by ${worst.toFixed(2)} m/s2`);
  assert.ok(alone > 25, `the wings alone for ${alone.toFixed(0)} s`);
  // foreseen at the fix, and as it came
  const r = foretold.result(al, d, heldBy);
  assert.ok(r.n > 250 && Math.abs(r.first.in - r.came.in) < 2.5 && Math.abs(r.first.sink - r.came.sink) < 0.1 && Math.abs(r.first.off - r.came.off) < spread, JSON.stringify(r.first) + JSON.stringify(r.came));
  assert.match(r.say, /^The wings carried it from [23]\.\d+ km out to \d+ m, and the drive set it down$/);
  const m = (x) => `${x.side.middling.toFixed(2)} m aside and ${x.along.middling.toFixed(1)} along, ${x.side.most.toFixed(1)} and ${x.along.most.toFixed(1)} at the most`;
  t.diagnostic(`${(core.s.t - t0).toFixed(0)} s, ${al.propUsed.toFixed(0)} kg, down at ${d.tdSink.toFixed(2)} m/s, ${d.tdOff.toFixed(2)} m off; foreseen at the fix in ${r.first.in.toFixed(1)} s at ${r.first.sink.toFixed(2)} m/s, it came in ${r.came.in.toFixed(1)} s; solved ${r.n} times`);
  t.diagnostic(`of the ways it solved, a second on: ${m(one)}; five: ${m(five)}; twenty: ${m(many)}; the wings alone for ${alone.toFixed(0)} s; ${r.say}`);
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

// The core stepped until something is so, for ten minutes of flight at the most: a flight gone another way is a failure that says so.
async function until(core, so, what) {
  const t0 = core.s.t;
  while (!so() && core.s.t - t0 < 600 && !core.s.crashed) core.step(10);
  assert.ok(so(), `${what}: after ${(core.s.t - t0).toFixed(0)} s the autoland is at phase ${core.autoland.phase}, ${core.autoland.toGo.toFixed(0)} m to go, auto ${core.s.auto}, refused ${core.autoland.refused}`);
}

test('handed back part of the way down, the autoland takes it from there; asked again on the way in it changes pads, and on the final waves off', { skip: why }, async (t) => {
  const { core, al, d, none } = await engaged();
  if (none || typeof core.m._oc_autoland_pad !== 'function') { t.skip(NONE); return; }
  while (Math.round(al.phase) !== AL_PH.capture && core.s.t < 4000) core.step(10);
  const next = (Math.round(al.pad) + 1) % RING.deck.pads;
  assert.equal(core.m._oc_autoland_pad(next), next);
  while (Math.round(al.phase) !== AL_PH.final && core.s.t < 4000 && !core.s.crashed) core.step(10);
  assert.equal(Math.round(al.pad), next, 'to the pad asked for');
  await until(core, () => al.toGo <= 2600, 'on the final to 2.6 km');
  core.auto(AUTO.off);
  core.sas(SAS.deck);
  const hands = person(core);
  for (let i = 0; i < 250; i++) { hands(); core.step(1); }
  core.auto(AUTO.autoland);
  assert.equal(core.s.auto, AUTO.autoland, `refused ${al.refused}`);
  assert.equal(Math.round(al.phase), AL_PH.final, 'on the path from there');
  await until(core, () => al.toGo <= 1500, 'on down to 1.5 km');
  assert.equal(core.m._oc_autoland_waveoff(), 1);
  core.read();
  assert.equal(Math.round(al.phase), AL_PH.waveoff);
  const t0 = core.s.t;
  while (!(d.onDeck > 0.5) && core.s.t - t0 < 400 && !core.s.crashed) core.step(25);
  assert.equal(Math.round(d.tdVerdict), DECK_V.landed);
  assert.equal(Math.round(d.tdPad), next);
});

test('in every wind the page offers the autoland comes down as softly, and in a fresh one so does a person on the cues', { skip: why }, async (t) => {
  const { core, al, d, none } = await engaged();
  if (none || core.m._oc_scene(SCENE.approach) !== 1) { t.skip(NONE); return; }
  const said = [];
  for (const [w, hand] of [[1, false], [2, false], [3, false], [2, true]]) {
    core.m._oc_scene(SCENE.approach);   // a new flight each, and no wind until it is asked for
    core.m._oc_ring_wind(WIND_SEED, WINDS[w].strength);
    core.read();
    if (hand) { core.auto(AUTO.off); core.sas(SAS.deck); }
    const hands = hand ? person(core) : null, flown = new Flown(), drawn = new Drawn(), t0 = core.s.t;
    let met = 0, above = 0;
    while (!(d.onDeck > 0.5) && core.s.t - t0 < 300 && !core.s.crashed) {
      if (hands) hands();
      core.step(1);
      const v = Math.hypot(core.ringAir.windAlong, core.ringAir.windAcross);
      if (core.ringAir.inside > 0.5) met = Math.max(met, v); else above = Math.max(above, v);
      if (!hand) drawn.see(core); else if (byHand(core.s, al)) flown.see(al, hand);
    }
    assert.equal(core.s.crashed, 0, `${WINDS[w].name}, ${hand ? 'by hand' : 'the autoland'}`);
    assert.equal(above, 0, 'none over the layer');
    assert.ok(met > 2 * WINDS[w].strength, `${WINDS[w].name}: it met ${met.toFixed(1)} m/s`);
    assert.ok(d.tdSink < (hand ? 1 : 0.5) && d.tdOff < (hand ? 15 : 1.5), `${WINDS[w].name}, ${hand ? 'by hand' : 'the autoland'}: ${d.tdSink} m/s, ${d.tdOff} m off`);
    if (hand) { const r = flown.result(d); assert.ok(r.score >= 70, `${WINDS[w].name}, by hand: scored ${r.score}`); said.push(`${WINDS[w].name} by hand (${met.toFixed(1)} m/s met): ${d.tdSink.toFixed(2)} m/s, ${d.tdOff.toFixed(2)} m off, scored ${r.score}`); continue; }
    // the wind changes its mind for it, and the road with it: true for the next seconds, and only a plan for those after
    const one = drawn.off(1), five = drawn.off(5);
    assert.ok(one.side.most < 1 && one.along.most < 1.5 && five.side.middling < 0.6 && five.side.most < 6, `${WINDS[w].name}: ${JSON.stringify({ one, five })}`);
    said.push(`${WINDS[w].name} (${met.toFixed(1)} m/s met): ${d.tdSink.toFixed(2)} m/s, ${d.tdOff.toFixed(2)} m off, its road ${one.side.most.toFixed(1)} m out at the most a second on, ${five.side.middling.toFixed(2)} five seconds on, ${five.side.most.toFixed(1)} at the most`);
  }
  t.diagnostic(said.join('; '));
});
