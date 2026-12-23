// The first time through Mach 1, in the built page as a person gets it: with time running at fifty times, it comes down to one to
// one of itself before the barrier and no frame jumps it; the words come up with what Mach 1 is there; the chase camera draws
// level, lets go, and both shocks go over it a moment apart; then time runs on as it was set. The V key has a place on the
// ground, and there the caption counts down to the core's own hour. Software drawing, so the picture is small. Build first
// (tools/build.mjs). Skipped without a built page or without Playwright and its Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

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
      const o = window.orbitSketch, b = o.ctx.boom, out = [], strikes = [], was = b.strike;
      b.strike = function (ctx, h) { strikes.push({ t: h.t, which: h.which, dp: h.dp }); return was.call(this, ctx, h); };
      o.state.warp = 50;
      const look = () => {
        const s = o.core.s, k = o.core.boom, d = [0, 1, 2].map((i) => o.ctx.cam[i] - o.ctx.P[i]);
        out.push({ t: s.t, M: k.mach, n: k.crossings, x: k.crossT, running: o.state.running, words: Number(document.getElementById('mach').style.opacity), title: document.getElementById('mach').textContent, far: Math.hypot(...d) });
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
    const up = out.filter((f) => f.words > 0.95);
    assert.ok(up.length > 0 && up[0].t - cross < 0.8 && up[up.length - 1].t - cross < 7, 'the words were late, or stayed');
    assert.match(up[0].title, /MACH 1.*7 455 m up · −33 °C.*310 m\/s here/);
    assert.ok(out.filter((f) => f.t < cross).every((f) => f.words === 0), 'the words came before it');
    // both shocks, once each, the bow's first, within three seconds, and as far apart as a craft going by takes
    const two = strikes.filter((s) => s.t - cross < 5);
    assert.ok(two.length >= 2 && two[0].which === 'bow' && two.some((s) => s.which === 'tail'), JSON.stringify(two));
    const apart = two.find((s) => s.which === 'tail').t - two[0].t;
    assert.ok(two[0].t > cross && two[0].t < cross + 3.2 && apart > 0.02 && apart < 0.9, `${(two[0].t - cross).toFixed(2)} s after Mach 1, ${apart.toFixed(2)} s apart`);
    assert.ok(two.every((s) => s.dp > 300 && s.dp < 6000), 'as hard as a shock 40 m off');
    // the camera fell behind, and is back
    const most = Math.max(...near.map((f) => f.far));
    assert.ok(most > 120 && Math.abs(out[out.length - 1].far - 70) < 3, `it fell ${most.toFixed(0)} m behind and ended ${out[out.length - 1].far.toFixed(0)} m off`);
    assert.ok(seen.warp === 50 && out[out.length - 1].running > 10, `time was not given back: ${out[out.length - 1].running}`);
    assert.deepEqual(errors, []);
    await p.close();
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
      o.command('view');
      await frame(2);
      return { views, note0, note, own: spot.own, h: camera, calm, next: e.nextT, t: o.core.s.t, after: document.getElementById('ground-note').textContent, fov: o.ctx.camera.fov };
    });
    assert.deepEqual(got.views, ['chase', 'cockpit', 'from the Ring', 'from the ground']);
    assert.match(got.note0, /On the ground under the path, \d+(\.\d+)? km from the runway\nthe craft [\d.]+ km away/);
    assert.equal(got.own, 1);
    assert.ok(got.next > got.t + 100, `the boom is due at ${got.next}, minutes on`);
    assert.match(got.note, new RegExp(`its shock waves are on their way: ${Math.floor(got.next - got.t)}`), got.note);
    const r = Math.hypot(got.h[0], got.h[1], got.h[2] + 6371000) - 6371000;
    assert.ok(Math.abs(r - 1.7) < 0.05, `the eye is ${r.toFixed(2)} m up`);
    assert.equal(got.after, '', 'the caption goes with the view');
    assert.equal(got.fov, 60, 'and so does the lens');
    assert.equal(got.calm, true, 'the system\'s wish for less motion is seen');
    assert.deepEqual(errors, []);
  } finally {
    clearTimeout(watchdog);
    await browser.close().catch(() => {});
  }
});
