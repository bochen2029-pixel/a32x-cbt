// The replay: the tape keeps what the core read out and gives it back, between its marks as smoothly as it was flown; a real
// landing on 17C, one on the deck and a docking are each cut from it with their shots, and every camera stands clear of the
// ground, the Ring and the craft and has the craft in its frame; and on the built page a replay changes nothing in the
// flight, not a bit of it. The flights need the core as WebAssembly, the last test Playwright's Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUTO, Core, HUB_PORT_M, OUT, RING, SAS } from '../src/core.js';
import { DECK_OUT } from '../src/deck-hud.js';
import { DOCK_OUT } from '../src/dock-hud.js';
import { add, bodyAxes, dot, heightOf, length, sub, unit } from '../src/frames.js';
import { AFTER, BEFORE, EVERY, Tape, camera, lastTouch, markOf, placeOf, ringOf, shotsOf, told } from '../src/replay.js';
import { SCENE } from '../src/scenes-cards.js';

const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const noCore = !existsSync(built) && `no module at ${built}: build it first`;
const RET_OUT = readFileSync(join(here, '..', 'src', 'return-view.js'), 'utf8').match(/export const RET_OUT = \[([^\]]+)\]/)[1].match(/\w+/g);

async function core() {
  const c = new Core(await require(built)());
  c.reset();
  c.addBlock('deck', '_oc_deck_out', '_oc_deck_out_len', DECK_OUT);
  c.addBlock('dock', '_oc_dock_out', '_oc_dock_out_len', DOCK_OUT);
  c.addBlock('ret', '_oc_return_out', '_oc_return_out_len', RET_OUT);
  return c;
}
// a core that is only its readouts, to put things in by hand
const paper = () => ({ s: Object.fromEntries(OUT.map((n) => [n, 0])), blocks: [{ key: 'deck', names: ['phase', 'height'] }], deck: { phase: 0, height: 0 } });

test('the tape gives back what was read out: at a mark as it was, between two on the way, and what is counted when it changed', () => {
  const c = paper(), tape = new Tape(c), put = (t, more, deck) => { Object.assign(c.s, { t, qw: 1, ...more }); Object.assign(c.deck, deck); tape.keep(c); };
  put(10, { alt: 100.5, hdg: 350.5, phase: 3 }, { phase: 5, height: 20.25 });
  put(10.04, { alt: 104.5, hdg: 10.5, phase: 4, qw: -Math.SQRT1_2, qz: -Math.SQRT1_2 }, { phase: 6, height: 18.25 });
  put(10.05, { alt: 999 }, {});                             // too soon after: not kept
  const clip = tape.cut(0, 99), into = paper();
  assert.equal(clip.marks.length, 2);
  clip.at(10.02, into);
  assert.ok(Math.abs(into.s.alt - 102.5) < 1e-9 && Math.abs(into.deck.height - 19.25) < 1e-9 && Math.abs(into.s.t - 10.02) < 1e-12);
  assert.equal(into.s.phase, 3, 'a phase is not half of the next');
  assert.equal(into.deck.phase, 5);
  assert.equal(into.s.hdg, 350.5, 'from 350 to 10 degrees is not by way of 180');
  // half way between level and a quarter turn, though it was kept with the other sign: an eighth, and a whole quaternion
  assert.ok(Math.abs(Math.hypot(into.s.qw, into.s.qx, into.s.qy, into.s.qz) - 1) < 1e-12);
  assert.ok(Math.abs((2 * Math.acos(Math.abs(into.s.qw)) * 180) / Math.PI - 45) < 0.1, `${into.s.qw}`);
  clip.at(10.04, into);
  assert.equal(into.s.phase, 4);
  assert.equal(into.s.alt, 104.5);
  // past either end it stands at the end
  assert.equal(clip.at(5, into).s.alt, 100.5);
  assert.equal(clip.at(50, into).s.alt, 104.5);
  // what is kept after does not change a clip, and a clock gone back is a new flight's tape
  put(10.1, { alt: 1 }, {});
  assert.equal(clip.at(10.04, into).s.alt, 104.5);
  put(0.02, { alt: 2 }, {});
  assert.deepEqual(tape.marks.map((m) => m.t), [0.02]);
});

test('the tape is as long as it is: the oldest marks give way, however long the flight', () => {
  const c = paper(), tape = new Tape(c);
  for (let i = 0; i < 4000; i++) { c.s.t = i * EVERY; tape.keep(c); }
  assert.equal(tape.marks.length, 1500);
  assert.ok(tape.marks[0].t > 2499 * EVERY && tape.marks.at(-1).t === 3999 * EVERY);
  assert.equal(tape.cut(0, 1), null, 'gone');
  // a clip is its own: what is kept after it, in the places its marks had on the tape, is not in it
  c.s.alt = 7;
  c.s.t += EVERY;
  tape.keep(c);
  const clip = tape.cut(c.s.t - 2, c.s.t), into = paper();
  c.s.alt = 8;
  for (let i = 0; i < 1600; i++) { c.s.t += EVERY; tape.keep(c); }
  assert.equal(clip.at(clip.to, into).s.alt, 7);
  // whether it saw a thing happen: with marks close on either side and a while before
  const end = c.s.t;
  assert.ok(tape.saw(end - 5));
  assert.ok(!tape.saw(10), 'worn away');
  assert.ok(!tape.saw(end + 0.1), 'not come to yet');
  assert.ok(!tape.saw(tape.marks[0].t + 1), 'no run up to it');
  c.s.t = end + 20;
  tape.keep(c);
  assert.ok(!tape.saw(end + 0.5) && !tape.saw(end + 10), 'skipped over');
});

test('the touch shown is the last there was, and a crash is none', () => {
  const s = { crashed: 0 }, ret = { touched: 1, tdT: 900 }, deck = { tdT: 1200, tdVerdict: 1 }, dock = { cT: 1500, verdict: 1 };
  assert.deepEqual(lastTouch({ s, ret, deck, dock }), { kind: 'port', t: 1500 });
  assert.deepEqual(lastTouch({ s, ret, deck, dock: { cT: 1500, verdict: 2 } }), { kind: 'deck', t: 1200 }, 'a touch the latches refused is no docking');
  assert.deepEqual(lastTouch({ s, ret, deck: { tdT: 1200, tdVerdict: 2 }, dock: { cT: 0 } }), { kind: 'runway', t: 900 }, 'a crash on the deck is no landing');
  assert.equal(lastTouch({ s: { crashed: 1 }, ret, deck, dock }), null);
  assert.equal(lastTouch({ s, ret: { touched: 0, tdT: -1 }, deck: { tdT: -1 }, dock: { cT: 0 } }), null);
});

// each kind flown by its crew with the tape running, to a while after the touch
const FLOWN = {
  runway: [SCENE.final, AUTO.return], deck: [SCENE.hover, AUTO.deck], port: [SCENE.port, AUTO.dock],
};

test('what it says of the touch, on the runway and off it', () => {
  const ret = { tdSink: 1.24, tdAlong: 431.6, tdOff: -2.31 };
  assert.equal(told('runway', { ret }), 'Down on 17C at 1.2 m/s, 432 m past the threshold, 2.3 m off the line');
  for (const off of [{ tdAlong: -80 }, { tdAlong: 4200 }, { tdOff: 60 }]) assert.equal(told('runway', { ret: { ...ret, ...off } }), 'Down on the grass at 1.2 m/s, not on 17C', JSON.stringify(off));
});

test('every camera has the craft in its frame and stands clear of it, the ground and the Ring', { skip: noCore }, async () => {
  const c = await core();
  for (const [kind, [scene, mode]] of Object.entries(FLOWN)) {
    c.m._oc_scene(scene);
    c.read();
    c.auto(mode);
    const tape = new Tape(c), from = c.s.t, had = lastTouch(c);
    let touch = null;
    while (c.s.t < from + 900 && !(touch && c.s.t > touch.t + AFTER + 1)) { c.step(1); tape.keep(c); const now = lastTouch(c); if (now && now.t !== (had ? had.t : -1)) touch = now; }
    assert.ok(touch && touch.kind === kind, `${kind}: no touch`);
    const clip = tape.cut(touch.t - BEFORE, touch.t + AFTER), shots = shotsOf(kind, touch.t, clip), into = await core(), s = into.s;
    assert.ok(clip.to - clip.from > BEFORE + AFTER - 0.2, `${kind}: ${(clip.to - clip.from).toFixed(1)} s`);
    assert.equal(shots.length, 3);
    // between marks it is where the core had it: the craft's place at each step of the clip, against the same flight again
    assert.match(told(kind, c), kind === 'runway' ? /^Down on 17C at 0\.\d m\/s, 4\d\d m past/ : kind === 'deck' ? /^Down on pad 2 at 0\.\d\d m\/s/ : /^Docked at 0\.\d\d m\/s/);
    clip.at(touch.t - 0.2, into);
    const before = { ...s };
    clip.at(touch.t, into);
    const mark = markOf(kind, s, before);
    let watched = 0;
    for (const shot of shots) {
      assert.ok(shot.from >= clip.from && shot.to <= clip.to && shot.from < touch.t && shot.to > touch.t, `${kind}, ${shot.cam}: ${shot.from - touch.t} to ${shot.to - touch.t}`);
      watched += (shot.to - shot.from) / shot.speed;
      let last = null;
      for (let t = shot.from; t <= shot.to; t += 0.05) {
        clip.at(t, into);
        const cam = camera(shot.cam, s, mark, t - touch.t), P = placeOf(s), to = sub(cam.target, cam.eye), at = sub(P, cam.eye), say = `${kind}, ${shot.cam}, ${(t - touch.t).toFixed(2)} s`;
        for (const v of [...cam.eye, ...cam.target, ...cam.up, cam.fov]) assert.ok(Number.isFinite(v), say);
        assert.ok(cam.fov >= 7 && cam.fov <= 62, `${say}: ${cam.fov} degrees`);
        const a = bodyAxes([s.qw, s.qx, s.qy, s.qz]);
        // some of it near the middle, from its tail to the probe out in front of its nose
        const off = Math.min(...[-8, -4, 0, 4, 8, 13, 18].map((x) => (Math.acos(Math.min(1, dot(unit(to), unit(add(at, a.fwd.map((v) => v * x)))))) * 180) / Math.PI));
        assert.ok(off < cam.fov * 0.3, `${say}: the craft ${off.toFixed(0)} degrees off the middle of ${cam.fov.toFixed(0)}`);
        assert.ok(Math.abs(dot(unit(to), cam.up)) < 0.98 && Math.abs(length(cam.up) - 1) < 1e-6, `${say}: looking along its own up`);
        // outside the craft: 22 m long and 18 m across, and not behind its own wing
        const b = scaleOff(at, a);
        assert.ok(Math.abs(b.fwd) > 14 || Math.abs(b.right) > 9.5 || Math.abs(b.down) > 2.6, `${say}: inside the craft, ${JSON.stringify(b)}`);
        if (kind === 'runway') assert.ok(heightOf(cam.eye) > 1, `${say}: ${heightOf(cam.eye).toFixed(1)} m up`);
        else {
          const r = ringOf(s).of(cam.eye);
          if (kind === 'deck') assert.ok(r.h > 1 && r.h < 60 && Math.abs(r.c) < RING.width / 2 - 20, `${say}: ${r.h.toFixed(1)} m over the floor`);
          else assert.ok(r.c < -HUB_PORT_M + 3, `${say}: in the hub, or behind it`);
        }
        // and it does not jump: no camera moves against the craft by more than its flight does
        if (last) assert.ok(length(sub(sub(cam.eye, P), last)) < 8, `${say}: jumps ${length(sub(sub(cam.eye, P), last)).toFixed(1)} m`);
        last = sub(cam.eye, P);
      }
    }
    assert.ok(watched > 15 && watched < 32, `${kind}: ${watched.toFixed(0)} s to watch`);
  }
});
const scaleOff = (at, a) => ({ fwd: -dot(at, a.fwd), right: -dot(at, a.right), down: -dot(at, a.down) });

test('between its marks the tape is the flight: a landing kept thirty times a second, asked for at every step', { skip: noCore }, async () => {
  const c = await core(), into = await core();
  c.m._oc_scene(SCENE.hover);
  c.read();
  c.auto(AUTO.deck);
  const tape = new Tape(c), seen = [];
  for (let i = 0; i < 900; i++) { c.step(1); tape.keep(c); const r = ringOf(c.s).of(placeOf(c.s)); seen.push([c.s.t, r.th * RING.floor, r.c, r.h, c.s.throttle]); }
  const clip = tape.cut(0, 1e9);
  let worst = 0;
  for (const [t, along, over, h] of seen) {
    if (t < clip.from || t > clip.to) continue;
    const r = ringOf(clip.at(t, into).s).of(placeOf(into.s));
    worst = Math.max(worst, Math.hypot(r.th * RING.floor - along, r.c - over, r.h - h));
  }
  // the chord of 1/25 s at the deck's 221 m/s round the hub, against its arc: v^2 t^2 / 8 R, 2 mm; and the marks' own steps
  assert.ok(worst < 0.01, `${(worst * 1000).toFixed(1)} mm off at the worst`);
});

// ---- on the built page ----------------------------------------------------------------------------------------------

const page = new URL('../../build-web/index.html', import.meta.url);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { /* not installed here */ }
const noPage = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;
const WAIT = { timeout: 60000, polling: 50 };

test('on the page: after a landing it is offered, plays from outside with the panels away, and the flight is the same to the bit', { skip: noPage, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const p = await browser.newPage({ viewport: { width: 640, height: 400 } }), errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    const until = (fn, arg) => p.waitForFunction(fn, arg, WAIT), frames = (n) => p.evaluate((k) => new Promise((done) => { const f = (i) => (i <= 0 ? done() : requestAnimationFrame(() => f(i - 1))); f(k); }), n);
    await p.goto(`${page.href}?q=low&scene=hover`, { timeout: 240000 });
    await until(() => window.orbitSketch && window.orbitSketch.ctx.replay.tape);
    // nothing to show yet: said, and no button
    assert.equal(await p.$eval('#btn-replay', (b) => b.hidden), true);
    await p.keyboard.press('[');
    await until(() => /^Nothing to show again yet/.test(document.querySelector('#say').textContent));
    // let down with the throttle shut, the frames keeping the tape as they do; then a while on the deck
    await p.keyboard.press('x');
    await until(() => window.orbitSketch.core.deck.onDeck > 0.5);
    await until(() => !document.querySelector('#btn-replay').hidden && window.orbitSketch.ctx.replay.touch.clip);
    await p.evaluate(() => { window.orbitSketch.ctx.input.hands.throttle = 0.4; window.orbitSketch.state.warp = 0; });
    await frames(4);
    const film = () => p.evaluate(() => window.orbitSketch.ctx.autoland.film.tape.rows.length);
    await p.evaluate(() => { window.readBefore = window.orbitSketch.core.read; });
    const filmed = await film();
    assert.ok(filmed > 5, 'the approach\'s film has kept this landing too');
    const was = await p.evaluate(() => { const o = window.orbitSketch; return { hash: o.core.hash(), t: o.core.s.t, view: o.state.view, hands: JSON.stringify(o.ctx.input.hands), fov: o.ctx.camera.fov, s: JSON.stringify(o.core.s) }; });
    await p.keyboard.press('[');
    await until(() => document.body.classList.contains('replaying'));
    await frames(3);
    const playing = await p.evaluate(() => { const o = window.orbitSketch, r = o.ctx.replay.playing; return { kind: r.kind, shots: r.shots.length, back: o.core.s.t < r.touch, words: document.querySelector('#replay p').innerText, panels: getComputedStyle(document.querySelector('#readouts')).visibility }; });
    assert.equal(playing.kind, 'deck');
    assert.ok(playing.shots >= 2 && playing.back, 'the readouts are the tape\'s, from before the touch');
    assert.match(playing.words, /^REPLAY\s*Down on pad 2 at 0\.\d\d m\/s, 0\.0 m from its middle/);
    assert.equal(playing.panels, 'hidden');
    // the last shot, run to its end: it goes back by itself
    await p.evaluate(() => { const r = window.orbitSketch.ctx.replay.playing; r.i = r.shots.length - 1; r.t = r.shots[r.i].to - 0.3; });
    await until(() => !document.body.classList.contains('replaying'));
    await frames(4);
    const now = () => p.evaluate(() => { const o = window.orbitSketch; return { hash: o.core.hash(), t: o.core.s.t, view: o.state.view, hands: JSON.stringify(o.ctx.input.hands), fov: o.ctx.camera.fov, s: JSON.stringify(o.core.s) }; });
    const same = async (what) => {   // to the bit, but for the lens: the approach's eases back to the page's by itself (autoland-view.js)
      const is = await now();
      assert.ok(Math.abs(is.fov - was.fov) < 1, `the lens: ${is.fov}, and ${was.fov} before`);
      assert.deepEqual({ ...is, fov: was.fov }, was, what);
    };
    await same('the flight as it stood: the state, the readouts, the hands, the view');
    assert.ok(await p.evaluate(() => window.orbitSketch.core.read === window.readBefore), 'and the readouts as whoever had a hand on them left them: the approach\'s film did, and never moved again after this one');
    assert.ok(await film() >= filmed, 'and its tape: this replay, taken for a flight, had wound it back');
    // and the other way about: after the film, this one is still there
    await p.keyboard.press('Shift+V');
    await until(() => window.orbitSketch.ctx.autoland.film.on);
    await frames(3);
    await p.keyboard.press('Escape');
    await until(() => !window.orbitSketch.ctx.autoland.film.on);
    await frames(6);
    assert.equal(await p.$eval('#btn-replay', (b) => b.hidden), false, 'offered still, after the film');
    await same('and after the film');
    // and a key ends one, doing nothing else: O would skip to orbit
    await p.click('#btn-replay');
    await until(() => document.body.classList.contains('replaying'));
    await frames(2);
    await p.keyboard.press('o');
    await until(() => !document.body.classList.contains('replaying'));
    await frames(4);
    await same('and after a key');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
