// Free hands on the page (hands-hud.js, hands-view.js; orbit_tv.h, oc_hands): the switch, the words, the shake, and the eye
// that goes over the top with the craft: held to what it promises on flights flown by the core. MIT.

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { AUTO, Core } from '../src/core.js';
import { bodyAxes, cross, dot, length, scale, sub, unit, add } from '../src/frames.js';
import { Chase, HANDS, KEPT, SHAKES, SWITCHED, buffet, handsFor, handsSay, handsStatus, stall, wantedHands } from '../src/hands-hud.js';
import { challengeOf } from '../src/challenges.js';
import { SCENE } from '../src/scenes-cards.js';
import { Coach } from '../src/tv-coach.js';
import { TV_OUT, tvLines, tvState, tvStatus, wayInBody } from '../src/tv-hud.js';

const file = fileURLToPath(new URL('../../build-wasm/orbit_core.js', import.meta.url));
const noCore = existsSync(file) ? false : 'the WebAssembly core is not built: cmake --build flight/orbit/build-wasm';
const header = readFileSync(new URL('../../core/orbit_tv.h', import.meta.url), 'utf8');
const T = (o = {}) => ({ ...Object.fromEntries(TV_OUT.map((n) => [n, 0])), hands: 1, free: 1, flying: 1, wing: 1, grip: 1, ...o });
const S = (o = {}) => ({ auto: AUTO.off, crashed: 0, onGround: 0, gear: 0, alt: 3000, vs: 0, tas: 200, airLaw: 1, ...o });
const HOLD = { throttle: 0.5, brake: 0 };

test('the hands are free unless it is said otherwise, here or before; and calm on a phone until they are asked for', () => {
  assert.equal(HANDS.core, +header.match(/OC_HANDS_CALM = (\d)/)[1]);
  assert.equal(HANDS.calm, +header.match(/OC_HANDS_EASY = (\d)/)[1]);
  assert.equal(HANDS.free, +header.match(/OC_HANDS_FREE = (\d)/)[1]);
  assert.equal(wantedHands('', null), HANDS.free);
  assert.equal(wantedHands('', null, true), HANDS.calm);
  assert.equal(wantedHands('', 'calm'), HANDS.calm);
  assert.equal(wantedHands('', 'free', true), HANDS.free);
  assert.equal(wantedHands('?hands=calm', 'free'), HANDS.calm);
  assert.equal(wantedHands('?hands=FREE', 'calm', true), HANDS.free);
  assert.equal(wantedHands('?hands=what', 'nonsense'), HANDS.free);
  assert.notEqual(KEPT, 'runway-to-ring.guard');
  assert.ok(SWITCHED[HANDS.free] && SWITCHED[HANDS.calm]);
  assert.equal(handsFor(HANDS.free, 'slalom'), HANDS.free);
  assert.equal(handsFor(HANDS.free, 'glide'), HANDS.calm, 'the glide home on a dry tank is a landing');
  assert.equal(handsFor(HANDS.free, 'glide', true), HANDS.free);
  assert.ok(challengeOf('glide') && challengeOf('slalom'), 'the challenges are called something else now');
});

test('the words say what the stick does now: free, calm while the wheels are down, the wing gone', () => {
  assert.match(handsStatus(T(), S(), HOLD).hint, /S: pull, right round · A D: roll · Q E: rudder · let go: it holds/);
  assert.match(handsStatus(T(), S(), HOLD, { home: true }).hint, /Space: the crew flies home/);
  assert.match(handsStatus(T(), S({ alt: 300, gear: 1, vs: 6 }), HOLD).hint, /G: gear up/);
  assert.match(handsStatus(T({ free: 0 }), S({ alt: 60, gear: 1, vs: 8, tas: 100 }), HOLD).hint, /G: wheels up, and the stick is free/);
  // low over Dallas the line stays as it is, up a metre and down a metre; by the runway it says what is next
  const town = [2, 0, -3, 0.5, -1.5].map((vs) => handsStatus(T(), S({ alt: 84, gear: 0, vs, tas: 150, siteE: 21143, siteN: -14922 }), HOLD).hint);
  assert.equal(new Set(town).size, 1, town.join(' / '));
  assert.match(town[0], /S: pull, right round/);
  assert.match(handsStatus(T(), S({ alt: 300, gear: 0, vs: -4, tas: 120, siteE: 40, siteN: 4200 }), HOLD).hint, /G: gear down/);
  assert.doesNotMatch(handsStatus(T({ free: 0 }), S({ alt: 5, gear: 1, vs: 2.4, tas: 100, fdPhase: 15 }), { throttle: 0.02, brake: 0 }).hint, /wheels up/, 'a float in the flare is no take-off');
  assert.match(handsStatus(T({ wing: 0.9, shake: 0.3 }), S(), HOLD).line, /LETTING GO/);
  const gone = handsStatus(T({ wing: 0.1, shake: 0.9 }), S({ tas: 70 }), { throttle: 0, brake: 0 });
  assert.match(gone.line, /THE WING HAS LET GO/);
  assert.match(gone.hint, /let go: the nose falls, and it flies again/);
  assert.match(handsStatus(T({ wing: 0 }), S({ tas: 20 }), { throttle: 1, brake: 0 }).line, /ON THE DRIVE ALONE/);
  // and nothing where another part has the words: a crew, the mode, the runway, space, calm hands asked for, a wreck
  for (const [t, s] of [[T(), S({ auto: AUTO.crew })], [T({ on: 1, free: 0 }), S()], [T({ free: 0 }), S({ onGround: 1, gear: 1 })], [T({ free: 0 }), S({ alt: 4e5, airLaw: 0 })], [T({ hands: 0, free: 0 }), S()], [T({ hands: 2, free: 0 }), S()], [T(), S({ crashed: 1 })]]) {
    assert.equal(handsStatus(t, s, HOLD), null, JSON.stringify(s));
  }
  for (const touch of [false, true]) for (const wing of [0, 1]) for (const shake of [0, 0.5]) for (const gear of [0, 1]) {
    const w = handsStatus(T({ wing, shake, free: gear ? 0 : 1 }), S({ gear, alt: 500 }), HOLD, { touch, home: true });
    assert.ok(w && w.line.length <= 44 && w.hint.length <= 118, w && `${w.line} | ${w.hint}`);
    if (touch) assert.doesNotMatch(w.hint, /\b(S|W S|A D|Q E|G|Space):/, w.hint);
    if (touch && wing && !shake) assert.ok(w.hint.length <= 46, `${w.hint}: two lines on a phone`);
  }
});

test('free hands are not the mode: its line, its readouts and its lamp are for the key alone', () => {
  assert.equal(tvState(T()), 'off');
  assert.equal(tvStatus(T(), S()), null);
  assert.deepEqual(tvLines(T(), S()), []);
  assert.equal(tvState(T({ on: 1, free: 0 })), 'flies');
  assert.equal(handsSay({ free: false }, { free: true }), 'The stick is free: hold S for a loop, D for a roll');
  assert.equal(handsSay({ free: true }, { free: true }), '');
  assert.equal(stall(T({ wing: 0.1 }), S({ auto: AUTO.crew })), '');
});

test('the picture shakes as the wing lets go, no further than a hand would, and the same each time', () => {
  assert.deepEqual(buffet(12, 0), [0, 0]);
  let most = 0, sum = 0;
  for (let t = 0; t < 20; t += 1 / 60) { const [a, b] = buffet(t, 1); most = Math.max(most, Math.hypot(a, b)); sum += b; }
  assert.ok(most > 0.5 * SHAKES && most < 1.3 * SHAKES, `${most}`);
  assert.ok(Math.abs(sum / 1200) < 0.1 * SHAKES, 'it leans');
  assert.deepEqual(buffet(3.21, 0.5), buffet(3.21, 0.5));
});

// ---- the eye ------------------------------------------------------------------------------------------------

const D = Math.PI / 180;
async function overDallas() {
  const c = new Core(await createRequire(import.meta.url)(file)());
  c.addBlock('tv', '_oc_tv_out', '_oc_tv_out_len', TV_OUT);
  c.reset();
  assert.equal(c.m._oc_scene(SCENE.aerobatics), 1);
  c.m._oc_hands(HANDS.free);
  c.read();
  return c;
}
// The flight a frame at a time with these keys, and the eye with it: at each, what it sees.
function* seen(c, keys, frames, fps = 60) {
  const chase = new Chase();
  let heading = null, owed = 0;
  for (let n = 0; n < frames; n++) {
    const h = keys(c.s, n / fps);
    c.m._oc_controls(h.pitch || 0, h.roll || 0, h.yaw || 0, h.throttle ?? 0.12, 0, 0, 0, 0, 0);
    owed += 50 / fps;
    const steps = Math.floor(owed + 1e-9);
    owed -= steps;
    c.m._oc_step(steps);
    c.read();
    const s = c.s, axes = bodyAxes([s.qw, s.qx, s.qy, s.qz]), up = unit([s.siteE, s.siteN, s.siteU + 6371000]), w = wayInBody(s.alpha, s.beta);
    const way = unit(add(add(scale(axes.fwd, w[0]), scale(axes.right, w[1])), scale(axes.down, w[2])));
    heading = heading || unit(sub(axes.fwd, scale(up, dot(axes.fwd, up))));
    const was = chase.dir ? { dir: chase.dir, up: chase.up } : null;
    chase.step(way, scale(axes.down, -1), up, 1 / fps, heading);
    yield { s, axes, up, way, chase, was, t: n / fps };
  }
}
const apart = (a, b) => Math.atan2(length(cross(a, b)), dot(a, b)) / D;

test('over the top of a loop the eye goes with the craft: no jump, and the craft the same way up in the picture', { skip: noCore }, async () => {
  const c = await overDallas();
  let jump = 0, off = 0, tipped = 0, upside = 0, rolled = 0, last = null;
  for (const k of seen(c, (s, t) => ({ pitch: t > 0.5 && t < 21 ? 1 : 0 }), 60 * 26)) {
    if (k.was) jump = Math.max(jump, apart(k.was.dir, k.chase.dir), apart(k.was.up, k.chase.up));
    if (k.t > 1.5) off = Math.max(off, apart(k.chase.dir, k.way));
    if (k.t < 21) tipped = Math.max(tipped, apart(k.chase.up, scale(k.axes.down, -1)));
    if (dot(k.chase.up, k.up) < -0.9) upside++;
    last = k;
  }
  void rolled;
  assert.ok(jump < 1.5, `${jump.toFixed(2)} degrees from one frame to the next`);
  assert.ok(off < 10, `it looks ${off.toFixed(0)} degrees off the way the craft goes`);
  assert.ok(tipped < 45, `the craft lies ${tipped.toFixed(0)} degrees over in the picture`);
  assert.ok(upside > 60, `the world is never seen upside down: ${upside} frames`);
  assert.ok(apart(last.chase.up, last.up) < 25 && dot(last.chase.up, last.up) > 0.9, 'out of the loop it is not upright');
});

test('a roll turns the craft, not the world; and from half a loop, or a split S, the picture comes upright again', { skip: noCore }, async () => {
  let c = await overDallas(), lean = 0;
  for (const k of seen(c, (s, t) => ({ roll: t < 4 ? 1 : 0 }), 60 * 5)) lean = Math.max(lean, apart(k.chase.up, k.up));
  assert.ok(lean < 12, `the horizon leans ${lean.toFixed(0)} degrees in a roll`);
  for (const [what, keys, secs] of [['half a loop', (s, t) => ({ pitch: t < 10.5 ? 1 : 0 }), 15], ['a split S', (s, t) => ({ roll: t < 0.95 ? 1 : 0, pitch: t > 1.3 && t < 11 ? 1 : 0 }), 14]]) {
    c = await overDallas();
    let jump = 0, last = null;
    for (const k of seen(c, keys, 60 * secs)) { if (k.was) jump = Math.max(jump, apart(k.was.dir, k.chase.dir), apart(k.was.up, k.chase.up)); last = k; }
    const flat = unit(sub(last.up, scale(last.chase.dir, dot(last.up, last.chase.dir))));
    assert.ok(apart(last.chase.up, flat) < 8, `${what}: it still leans ${apart(last.chase.up, flat).toFixed(0)} degrees`);
    assert.ok(jump < 3.2, `${what}: ${jump.toFixed(1)} degrees from one frame to the next`);
  }
});

test('straight up, straight down and stopped, the eye stands; and it goes back to where the page has it', () => {
  const up = [0, 0, 1], north = [0, 1, 0], k = new Chase();
  for (const way of [[0, 0, 1], [0, 0, -1], [0, 1e-9, 1], [0, -1, 0], north]) for (let i = 0; i < 400; i++) {
    k.step(unit(way), up, up, 1 / 60, north);
    assert.ok([...k.dir, ...k.up].every(Number.isFinite) && Math.abs(length(k.up) - 1) < 1e-6 && Math.abs(dot(k.up, k.dir)) < 1e-6);
  }
  assert.ok(k.level(north, up), 'it never came back');
  const { dir } = k;
  k.step([1, 0, 0], up, up, 0, north);
  assert.deepEqual(k.dir, dir, 'with the flight stopped it moves');
  const at = k.eye([10, 20, 3000], { az: 0, el: 0, dist: 60 });
  assert.ok(Math.abs(length(sub(at.eye, [10, 20, 3000])) - 60) < 1e-9 && at.eye[1] < 20, 'not behind it');
});

test('the coach has a word for a loop on the wing, and none for a pull', { skip: noCore }, async () => {
  const fly = async (keys, secs) => {
    const c = await overDallas(), coach = new Coach(), said = [];
    for (let i = 0; i < secs * 25; i++) { const h = keys(i / 25); c.m._oc_controls(h.pitch || 0, h.roll || 0, 0, 0.12, 0, 0, 0, 0, 0); c.m._oc_step(2); c.read(); const w = coach.feed(c.s, c.tv); if (w) said.push(w); }
    return said;
  };
  const loop = await fly((t) => ({ pitch: t > 1 && t < 22 ? 1 : 0 }), 26);
  assert.equal(loop.length, 1, loop.join(' | '));
  assert.match(loop[0], /^A loop: 1\d\d\d m high, in 2\d s$/);
  assert.deepEqual(await fly((t) => ({ pitch: t > 1 && t < 5 ? 1 : 0 }), 9), []);
  assert.match((await fly((t) => ({ roll: t > 1 && t < 3 ? 1 : 0 }), 6))[0], /^A roll in/);
});
