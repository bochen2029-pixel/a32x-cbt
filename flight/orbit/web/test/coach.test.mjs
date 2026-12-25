// The coach (tv-coach.js): flown on the WebAssembly build's core by a script on keys, each figure is called what it is, with
// its numbers, once and after it is over, at a fast page's rate and at a slow one's; and ordinary flight gets no word.
// ORBIT_CORE names another core. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUTO, Core, START } from '../src/core.js';
import { bodyAxes, dot, unit } from '../src/frames.js';
import { Coach } from '../src/tv-coach.js';
import { TV_OUT } from '../src/tv-hud.js';

const here = dirname(fileURLToPath(import.meta.url));
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const skip = !existsSync(built) && `no WebAssembly core at ${built}`;

// A craft over Dallas (orbit_scene.h's start point) slowed to a speed, the mode on; and a pilot whose every frame is `frame`
// steps long, with the coach listening.
async function aloft(frame) {
  const c = new Core(await createRequire(import.meta.url)(built)());
  c.addBlock('tv', '_oc_tv_out', '_oc_tv_out_len', TV_OUT);
  c.reset(START);
  assert.equal(c.m._oc_scene(1), 1, 'no start point over Dallas');
  c.auto(AUTO.off);
  c.m._oc_tv(1);
  c.read();
  const coach = new Coach(), said = [];
  const nose = () => (Math.asin(dot(bodyAxes([c.s.qw, c.s.qx, c.s.qy, c.s.qz]).fwd, unit([c.s.siteE, c.s.siteN, c.s.siteU + 6371000]))) * 180) / Math.PI;
  const fly = (pitch, roll, yaw, throttle, secs, until) => {
    for (let t = 0; t < secs; t += frame * 0.02) {
      c.controls({ pitch, roll, yaw, throttle, tx: 0, ty: 0, tz: 0, gear: false, brake: 0 });
      c.step(frame);
      const word = coach.feed(c.s, c.tv);
      if (word) said.push(word);
      if (until && until(c.s, c.tv, nose())) return true;
    }
    return !until;
  };
  // slowed by climbing, the throttle well under the weight or it would come to a stand; then level again, and the coach told
  // to forget it
  const slow = (speed) => {
    fly(1, 0, 0, 0.3, 6, (s, t, n) => n > 55 || t.attack > 70);
    fly(0, 0, 0, 0.3, 30, (s) => s.tas < speed + 8);
    fly(-1, 0, 0, 0.9, 6, (s, t, n) => n < 22);
    for (let i = 0; i < 30; i++) fly(Math.abs(nose() - 6) < 2 ? 0 : Math.max(-0.4, Math.min(0.4, (6 - nose()) * 0.06)), 0, 0, c.s.tas < speed ? 1 : 0.3, 0.2);
    coach.reset();
    said.length = 0;
    fly(0, 0, 0, 0.6, 0.5);   // and a moment of level flight for it to begin from
  };
  return { c, coach, frame, fly, slow, said, nose };
}

// Each as a person flies it, on keys: a stick at its stops or let go, by what they see. `turned` adds a rate up as they do.
const turned = (frame, rate, most) => { let deg = 0; return (s, t) => { deg += Math.abs(t[rate]) * 0.02 * frame; return deg > most; }; };
const FIGURES = {
  cobra: [105, ({ fly }) => { fly(1, 0, 0, 0.8, 4, (s, t) => t.attack > 80); fly(0, 0, 0, 0.8, 1.4); fly(-1, 0, 0, 0.9, 4, (s, t, n) => n < 26 && Math.abs(s.roll) < 90); fly(0, 0, 0, 1, 4); },
    /^A (8|9|10|11)\d?° cobra, held for \d\.\d s: \d+ to \d+ m\/s$/],
  somersault: [105, ({ fly, frame }) => { fly(1, 0, 0, 1, 9, turned(frame, 'pitchRate', 335)); fly(0, 0, 0, 1, 5); }, /^A somersault, right over the tail, in [5-8]\.\d s/],
  round: [105, ({ fly, frame }) => { fly(0, 0, 1, 1, 12, turned(frame, 'yawRate', 345)); fly(0, 0, 0, 1, 5); }, /^Once right round the horizon in \d+\.\d s/],
  back: [105, ({ fly, frame }) => { const over = turned(frame, 'pitchRate', 140); fly(1, 0, 0, 1, 9, (s, t, n) => over(s, t) && n < 35); fly(0, 1, 0, 1, 5, (s) => Math.abs(s.roll) < 35); fly(0, 0, 0, 1, 14); },
    /^Back the way you came: the nose round in \d\.\d s, and the craft inside \d{3} m$/],
  roll: [140, ({ fly, frame }) => { fly(0, 1, 0, 0.7, 5, turned(frame, 'rollRate', 335)); fly(0, 0, 0, 0.7, 3); }, /^A roll in [2-4]\.\d s$/],
  rolls: [140, ({ fly, frame }) => { fly(1, 0, 0, 0.7, 2, (s, t, n) => n > 15); fly(0, -1, 0, 0.7, 7, turned(frame, 'rollRate', 694)); fly(0, 0, 0, 0.7, 3); }, /^Two rolls in [4-6]\.\d s$/],
  stand: [105, ({ fly, c }) => { fly(1, 0, 0, c.tv.hover, 5, (s, t, n) => n > 72); fly(0, 0, 0, c.tv.hover, 40, (s, t) => t.hang > 0.5 && s.tas < 3); fly(0, 0, 0, c.tv.hover, 8); fly(0, 0, 0, 1, 4); },
    /^Stood on the thrust for (\d|1\d) s$/],
  slide: [105, ({ fly, c }) => { fly(1, 0, 0, 1, 5, (s, t, n) => n > 72); fly(0, 0, 0, c.tv.hover, 40, (s, t) => t.hang > 0.5 && s.tas < 3); fly(0, 0, 0, 0.27, 9, (s) => s.vs < -15); fly(-1, 0, 0, 1, 6, (s, t, n) => n < 24); fly(0, 0, 0, 1, 9); },
    /^A tail slide: back down on its tail at (1|2)\d m\/s/],
  spin: [100, ({ fly, c, frame }) => { fly(1, 0, 0, 0.35, 5, (s, t) => t.attack > 72); fly(0, 0, 0, 0.35, 1.6); fly(-1, 0, 0, 0.35, 4, (s, t, n) => n < 20); fly(0, 0, 1, 0.35, 16, turned(frame, 'yawRate', 540)); fly(0, 0, 0, 1, 14); },
    /^A flat spin: 1\.\d turns, for \d{3} m of height$/],
  past: [105, ({ fly, frame }) => { fly(0, 0, 1, 1, 4, turned(frame, 'yawRate', 80)); fly(0, 0, 0, 1, 14); }, /^Past the stall: \d\d° of attack, the way turned by \d\d° in \d+\.\d s$/],
};

test('each figure is called what it is, once, when it is over; at fifty frames a second and at ten', { skip, timeout: 240000 }, async () => {
  for (const frame of [1, 5]) {
    for (const [name, [speed, fly, says]] of Object.entries(FIGURES)) {
      const pilot = await aloft(frame);
      pilot.slow(speed);
      fly(pilot);
      const own = pilot.said.filter((w) => says.test(w));
      if (process.env.HEAR) console.log(`${50 / frame} a second  ${pilot.said.join('  |  ')}`);
      assert.equal(own.length, 1, `${name}, ${50 / frame} frames a second: said ${JSON.stringify(pilot.said)}`);
      assert.ok(pilot.said.length <= 2, `${name}: too much said, ${JSON.stringify(pilot.said)}`);
    }
  }
});

test('ordinary flight gets no word, nor the way back, nor a gap in time', { skip, timeout: 120000 }, async () => {
  const pilot = await aloft(2);
  pilot.slow(140);
  for (let i = 0; i < 6; i++) { pilot.fly(0.3, 0.2, 0, 0.7, 1.2); pilot.fly(-0.3, -0.2, 0, 0.7, 1.2); pilot.fly(0, 0, 0, 0.6, 1.5); }
  assert.deepEqual(pilot.said, []);
  // switched off past the stall, on the drive and with the throttle shut, when it is a long dive: the way back is not the
  // pilot's figure
  for (const throttle of [0.9, 0]) {
    pilot.c.m._oc_tv(1);
    pilot.slow(105);
    pilot.fly(1, 0, 0, 0.9, 5, (s, t) => t.attack > 80);
    pilot.c.m._oc_tv(0);
    let secs = 0;
    pilot.fly(0, 0, 0, throttle, 40, (s, t) => { if (t.back > 0.5 && t.attack < 20) secs += 0.04; return t.flying < 0.5; });
    assert.ok(pilot.c.tv.flying < 0.5 && (throttle > 0 || secs > 2), `flying ${pilot.c.tv.flying}, ${secs.toFixed(1)} s of the way back unstalled`);
    assert.deepEqual(pilot.said, []);
  }
  // a cobra with a second and a half of it not seen: nothing is said of the half that was
  const gap = await aloft(1);
  gap.slow(105);
  gap.fly(1, 0, 0, 0.8, 4, (s, t) => t.attack > 70);
  gap.c.step(75);
  assert.ok(gap.c.tv.attack > 70, `not past the stall after the gap: ${gap.c.tv.attack}`);
  gap.fly(-1, 0, 0, 0.9, 4, (s, t, n) => n < 26 && Math.abs(s.roll) < 90);
  gap.fly(0, 0, 0, 1, 4);
  assert.deepEqual(gap.said, []);
});

test('in orbit the craft turned right over is no figure: there is nothing there to stall in', { skip, timeout: 60000 }, async () => {
  const pilot = await aloft(1);
  assert.equal(pilot.c.m._oc_scene(4), 1, 'no start point in orbit');
  pilot.c.auto(AUTO.off);
  pilot.c.m._oc_tv(1);
  pilot.c.read();
  pilot.fly(0, 0, 0, 0.5, 1);
  let most = 0;
  assert.ok(pilot.fly(1, 0, 0, 0.5, 12, (s, t) => { most = Math.max(most, t.attack); return most > 150 && t.attack < 20; }), 'not once round');
  pilot.fly(0, 0, 0, 0.5, 4);
  assert.ok(pilot.c.tv.flying > 0.5 && pilot.c.tv.attack < 27, `flying ${pilot.c.tv.flying}, the nose ${pilot.c.tv.attack} from the way`);
  assert.deepEqual(pilot.said, []);
});
