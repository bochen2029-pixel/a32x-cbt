// The first time through Mach 1, in the built page as a person gets it: with time running at fifty times, it comes down to one to
// one of itself before the barrier and no frame jumps it; the Mach number counts up, the instruments step back, and the words
// strike with what Mach 1 is there; the chase camera eases out, falls behind, the craft goes across its picture, and the four
// shocks go over it one after another, nose to tail; then time runs on as it was set. A pilot's low pass is the same, and hits
// the ground. The V key has a place on the ground, and there the caption counts down to the core's own hour. Software drawing, so the
// picture is small. Build first (tools/build.mjs). Skipped without a built page or without Playwright and its Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crewLook } from '../src/crew-shots.js';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { lowPass } from '../tools/boom-pilot.mjs';

const require = createRequire(import.meta.url);
const page = new URL('../../build-web/index.html', import.meta.url);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { /* not installed here */ }
const why = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

async function open(browser, query, options = {}) {
  const p = await browser.newPage({ viewport: { width: 480, height: 270 }, ...options }), errors = [];
  p.setDefaultTimeout(240000);
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(`${page.href}?q=low&res=fixed&${query}`, { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch, null, { timeout: 240000 });
  return { p, errors };
}

test('the first crossing: time held at one to one, the words, the shocks over the camera, and time given back', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  const watchdog = setTimeout(() => { browser.close().catch(() => {}); }, 580000);
  try {
    const { p, errors } = await open(browser, 'at=70');
    // every drawn frame from here to a dozen seconds past Mach 1, as it was
    const seen = await p.evaluate(() => new Promise((done) => {
      const o = window.orbitSketch, b = o.ctx.boom, out = [], strikes = [], was = b.strike, title = document.getElementById('mach'), hud = document.getElementById('hud');
      b.strike = function (ctx, h) { strikes.push({ t: h.t, which: h.which, dp: h.dp }); return was.call(this, ctx, h); };
      o.state.warp = 50;
      const look = () => {
        const s = o.core.s, k = o.core.boom, d = [0, 1, 2].map((i) => o.ctx.cam[i] - o.ctx.P[i]), at = o.ctx.camera.position.clone().set(...o.ctx.rel(o.ctx.P)).project(o.ctx.camera);
        out.push({
          t: s.t, M: k.mach, n: k.crossings, x: k.crossT, running: o.state.running, words: Number(title.style.opacity), title: title.firstChild?.textContent || '', line: title.lastChild?.textContent || '', far: Math.hypot(...d),
          across: at.x, hush: hud.classList.contains('hush'), s: { auto: s.auto, phase: s.phase, alt: s.alt, vorb: s.vorb },
        });
        if (k.crossings > 0 && s.t > k.crossT + 12) done({ out, strikes, warp: o.state.warp }); else requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    }));
    const { out, strikes } = seen, at = out.find((f) => f.n > 0), cross = at.x, near = out.filter((f) => f.t > cross - 3 && f.t < cross + 7);
    console.log(`  ${out.length} frames; Mach 1 at ${cross.toFixed(2)} s; ${strikes.map((s) => `the ${s.which} shock ${(s.t - cross).toFixed(2)} s after, ${s.dp.toFixed(0)} Pa`).join('; ')}`);
    assert.ok(out[2].running > 10, `at the start time ran at ${out[2].running}`);
    assert.ok(near.every((f) => f.running === 1), `about Mach 1 it ran at ${[...new Set(near.map((f) => f.running))]}`);
    for (let i = 1; i < near.length; i++) assert.ok(near[i].t - near[i - 1].t < 0.3, `a frame of ${(near[i].t - near[i - 1].t).toFixed(2)} s`);
    assert.ok(out.filter((f) => f.M > 0.9 && f.M < 1).every((f) => f.running <= 1), 'the buffet was hurried');
    // before it the number counts up; the words come with it and not before, one line and then the next
    const before = out.filter((f) => f.t < cross && f.words > 0.5), up = out.filter((f) => f.title === 'MACH 1' && f.words > 0.95);
    assert.ok(before.length > 5 && before.every((f) => /^0\.9\d\d$/.test(f.title)), `before it: ${[...new Set(before.map((f) => f.title))].slice(-3)}`);
    assert.ok(up.length > 0 && up[0].t >= cross && up[0].t - cross < 0.5 && up[up.length - 1].t - cross < 7, 'the words were early, late, or stayed');
    assert.deepEqual([...new Set(up.map((f) => f.line).filter(Boolean))], ['7,455 m up, −33 °C', 'sound goes 310 m/s here, 340 at the runway']);
    // the instruments step back for it, and are back
    assert.ok(out.filter((f) => f.t > cross && f.t < cross + 4).every((f) => f.hush) && !out[out.length - 1].hush, 'the instruments stayed, or did not come back');
    // the four shocks go over the camera, nose to tail, once each, within three seconds, as a craft going by takes
    const own = strikes.filter((s) => s.t - cross < 5).sort((a, b) => a.t - b.t);
    assert.deepEqual(own.map((s) => s.which), ['bow', 'canopy', 'wing', 'tail'], JSON.stringify(own));
    const apart = own[3].t - own[0].t;
    assert.ok(own[0].t > cross && own[0].t < cross + 3.2 && apart > 0.1 && apart < 0.9, `${(own[0].t - cross).toFixed(2)} s after Mach 1, ${apart.toFixed(2)} s apart`);
    assert.ok([own[0], own[3]].every((s) => s.dp > 300 && s.dp < 6000) && own[1].dp < own[0].dp && own[2].dp < own[0].dp, 'as hard as shocks 50 m off, and the inner two less');
    // the craft goes across the picture, from the side it was led on to the other; and the camera falls behind, and is back
    const pass = out.filter((f) => f.t > own[0].t - 0.6 && f.t < own[3].t + 0.7), xs = pass.map((f) => f.across);
    assert.ok(Math.max(...xs) - Math.min(...xs) > 0.35 && Math.max(...xs.map(Math.abs)) < 1, `it went ${Math.min(...xs).toFixed(2)} to ${Math.max(...xs).toFixed(2)} across the picture's half`);
    const most = Math.max(...near.map((f) => f.far)), last = out[out.length - 1], own_ = crewLook(last.s).dist;   // back where the crew's own shot has it (crew-shots.js)
    assert.ok(most > 100 && Math.abs(last.far - own_) < 3, `it fell ${most.toFixed(0)} m behind and ended ${last.far.toFixed(0)} m off, for ${own_.toFixed(0)}`);
    assert.ok(seen.warp === 50 && out[out.length - 1].running > 10, `time was not given back: ${out[out.length - 1].running}`);
    assert.deepEqual(errors, []);
    await p.close();
  } finally {
    clearTimeout(watchdog);
    await browser.close().catch(() => {});
  }
});

// A pilot low over the fields, watched from the ground: silence and a count while the craft goes by; then, at the core's hour, the
// boom: the picture jolts, the words say what it was, the dust is up; and the horizon was in the picture all the while.
test('a low pass from the ground: the horizon, the count, and the boom at the core\'s hour', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  const watchdog = setTimeout(() => { browser.close().catch(() => {}); }, 580000);
  try {
    const { p, errors } = await open(browser, '');
    const got = await p.evaluate(async (pilot) => {
      const o = window.orbitSketch, s = o.core.s, b = o.ctx.boom, frame = () => new Promise((done) => requestAnimationFrame(() => done())), out = [], hits = [], was = b.strike;
      o.state.warp = 0;
      b.strike = function (ctx, h) { hits.push({ t: h.t, dp: h.dp, which: h.which }); return was.call(this, ctx, h); };
      const fly = (0, eval)(`(${pilot})`)(o.core, o.ctx.input.hands, { alt: 300, hdg: 150 });
      while (s.t < 200 && o.core.boom.mach < 1.03) fly(5);
      for (let i = 0; i < 3; i++) { fly(5); await frame(); }
      o.state.view = o.ctx.VIEWS.indexOf('from the ground');
      let due = 0;
      for (let i = 0; i < 160; i++) {
        fly(i < 14 ? 20 : 5);
        await frame();
        const h = b.heard, up = o.ctx.camera.position.clone().set(0, 0, -1).applyQuaternion(o.ctx.camera.quaternion), tilt = (Math.asin(up.dot(up.clone().set(...[0, 1, 0]))) * 180) / Math.PI;
        if (h && h.waiting > 0) due = h.nextT;
        out.push({ t: s.t, note: document.getElementById('ground-note').textContent, title: document.getElementById('mach').firstChild?.textContent || '', words: Number(document.getElementById('mach').style.opacity), tilt, fov: o.ctx.camera.fov, hush: document.getElementById('hud').classList.contains('hush'), turn: document.getElementById('hud').style.transform, struck: Boolean(b.struck && b.struck.group.visible), heard: h ? h.lastT : 0, blows: b.blows.length });
        if (h && h.lastT > 0 && s.t > h.lastT + 1.5) break;
      }
      return { out, hits, due, last: b.heard, off: Math.hypot(b.spot.p[0] - o.ctx.P[0], b.spot.p[1] - o.ctx.P[1]) };
    }, lowPass.toString());
    const { out, last } = got, hour = last.lastT, before = out.filter((f) => f.t < hour), after = out.filter((f) => f.t > hour + 0.15);
    console.log(`  the boom at ${hour.toFixed(2)} s, ${last.lastDp.toFixed(0)} Pa, ${(1000 * last.lastDur).toFixed(0)} ms; the lens ${Math.min(...out.map((f) => f.fov)).toFixed(0)} to ${Math.max(...out.map((f) => f.fov)).toFixed(0)} degrees`);
    assert.ok(hour > 0 && Math.abs(got.due - hour) < 1e-9, `due at ${got.due}, heard at ${hour}`);
    // while the craft is low and near the horizon is in the picture, an eighth of the way up or more
    assert.ok(before.filter((f) => hour - f.t < 4).every((f) => f.tilt - f.fov / 2 < -0.08 * f.fov), 'the horizon left the picture');
    assert.ok(before.filter((f) => hour - f.t < 3 && hour - f.t > 0.2).every((f) => new RegExp(`^boom in ${Math.floor(hour - f.t)}`).test(f.note) || Math.abs(hour - f.t - Number(f.note.match(/boom in ([\d.]+)/)?.[1])) < 0.11), 'the count is not to the core\'s hour');
    assert.ok(before.every((f) => f.title !== 'SONIC BOOM' || f.words === 0) && after.some((f) => f.title === 'SONIC BOOM' && f.words > 0.9), 'the words came early, or not');
    // not a tremor before it; then the picture's jolt, and none of the instruments', which are not there
    assert.ok(before.filter((f) => hour - f.t < 3).every((f) => f.blows === 0 && f.hush) && after.some((f) => f.blows > 0) && out.every((f) => f.turn === ''), 'it shook before it was struck, or the instruments did');
    assert.ok(after.every((f) => f.struck) && got.hits.filter((h) => h.which === 'bow').length === 1 && Math.abs(got.hits[0].t - hour) < 1e-9, 'the ground did not jump');
    assert.deepEqual(errors, []);
  } finally {
    clearTimeout(watchdog);
    await browser.close().catch(() => {});
  }
});

test('from the ground: V has a place there, the caption counts to the core\'s hour; and less motion is less', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  const watchdog = setTimeout(() => { browser.close().catch(() => {}); }, 580000);
  try {
    const { p, errors } = await open(browser, 'at=205', { reducedMotion: 'reduce' });   // past Mach 2, 44 km up: its shocks have begun to come down
    const got = await p.evaluate(async () => {
      const o = window.orbitSketch, frame = (n) => new Promise((done) => { let k = n; const f = () => (--k > 0 ? requestAnimationFrame(f) : done()); requestAnimationFrame(f); });
      o.state.warp = 0;
      const views = [];
      for (let i = 0; i < 5; i++) { views.push(o.ctx.VIEWS[o.state.view]); if (o.ctx.VIEWS[o.state.view] === 'from the ground') break; o.command('view'); }
      await frame(2);
      const note0 = document.getElementById('ground-note').textContent, spot = o.ctx.boom.spot, calm = o.ctx.boom.calm;
      for (let i = 0; i < 60 && !(o.ctx.boom.heard && o.ctx.boom.heard.waiting > 0); i++) { o.core.step(25); await frame(1); }
      await frame(2);
      const e = o.ctx.boom.heard, note = document.getElementById('ground-note').textContent, camera = [...o.ctx.cam];
      const after0 = o.ctx.camera.fov;
      o.command('view');
      await frame(2);
      const cleared = document.getElementById('ground-note').textContent;
      for (let i = 0; i < 5 && o.ctx.VIEWS[o.state.view] !== 'chase'; i++) o.command('view');   // past the flyby, whose lens is a long one too
      await frame(2);
      return { long: after0, cleared, views, note0, note, own: spot.own, h: camera, calm, next: e.nextT, t: o.core.s.t, after: document.getElementById('ground-note').textContent, fov: o.ctx.camera.fov };
    });
    assert.deepEqual(got.views, ['chase', 'cockpit', 'from the ground'], 'the Ring, thousands of kilometres off, is passed over');
    assert.match(got.note0, /On the ground under the path, \d+(\.\d+)? km from the runway\nthe craft [\d.]+ km away, Mach \d/);
    assert.equal(got.own, 1);
    assert.ok(got.next > got.t + 100, `the boom is due at ${got.next}, minutes on`);
    assert.match(got.note, new RegExp(`^boom in ${Math.floor((got.next - got.t) / 60)} min ${Math.floor((got.next - got.t) % 60)} s`), got.note);
    const r = Math.hypot(got.h[0], got.h[1], got.h[2] + 6371000) - 6371000;
    assert.ok(Math.abs(r - 1.7) < 0.05, `the eye is ${r.toFixed(2)} m up`);
    assert.equal(got.cleared, '', 'the caption goes with the view');
    assert.ok(got.long < 30, `a long lens on the ground: ${got.long}`);
    assert.equal(got.fov, 60, 'and so does the lens');
    assert.equal(got.calm, true, 'the system\'s wish for less motion is seen');
    assert.deepEqual(errors, []);
  } finally {
    clearTimeout(watchdog);
    await browser.close().catch(() => {});
  }
});
