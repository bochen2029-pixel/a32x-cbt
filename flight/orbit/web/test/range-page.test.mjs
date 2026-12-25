// The Range on the built page: ?scene=range begins in the mouth of its valley at its own hour, the mountains are drawn there at every tier without a
// word from the shader compiler, what is drawn stands where the core has it, the eye is never in the ground, and elsewhere there is nothing
// of it. Build first (tools/build.mjs). Skipped without a built page or without Playwright and its Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { hourOf } from '../src/hours.js';

const require = createRequire(import.meta.url), page = new URL('../../build-web/index.html', import.meta.url);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { /* not installed here */ }
const skip = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

async function open(browser, query, size = { width: 480, height: 270 }) {
  const p = await browser.newPage({ viewport: size }), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /shader|WebGL: INVALID|THREE/i.test(m.text()))) errors.push(m.text().slice(0, 400)); });
  await p.goto(`${page.href}?res=fixed&${query}`, { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch && window.orbitSketch.ctx.range && window.orbitSketch.ctx.cam, null, { timeout: 240000 });
  return { p, errors };
}
const frames = (p, n = 3) => p.evaluate(async (k) => { for (let i = 0; i < k; i++) await new Promise((d) => requestAnimationFrame(d)); }, n);

test('?scene=range begins in the mouth of the valley in its morning, the mountains there', { skip, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    for (const q of ['low', 'medium']) {
      const { p, errors } = await open(browser, `q=${q}&scene=range`);
      await frames(p);
      const a = await p.evaluate(() => {
        const o = window.orbitSketch, c = o.ctx, s = o.core.s, eye = c.range.map.of(c.cam), at = c.range.map.of(c.P);
        return { eye, at, over: at[2] - c.groundUnder(c.P), count: c.range.view.count, on: c.range.view.on, tas: s.tas, auto: Math.round(s.auto), jd: o.core.sky.jd - s.t / 86400, status: document.getElementById('status').textContent };
      });
      assert.ok(Math.hypot(a.at[0] - 13050, a.at[1] + 13060) < 3000 && a.over > 150 && a.over < 260, JSON.stringify(a));
      assert.ok(a.tas > 190 && a.tas < 210 && a.auto === 0);
      assert.ok(Math.abs(a.jd - hourOf('range')) < 2e-5);
      assert.ok(a.on && a.count.pieces > 40 && a.count.pieces < 700 && a.count.made > 100, JSON.stringify(a.count));
      assert.doesNotMatch(a.status, /Failed|cannot/);
      // the picture: the walls to the left and the right are not sky, and the sky over the valley is
      const px = await p.evaluate(async () => {
        const o = window.orbitSketch, gl = o.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, out = {};
        await new Promise((d) => requestAnimationFrame(d));
        return new Promise((d) => { const was = o.gpuTime.end.bind(o.gpuTime); o.gpuTime.end = () => { was(); o.gpuTime.end = was; const b = new Uint8Array(4); for (const [k, x, y] of [['left', 0.04, 0.62], ['right', 0.96, 0.62], ['sky', 0.5, 0.96], ['floor', 0.12, 0.2]]) { gl.readPixels(Math.floor(x * w), Math.floor(y * h), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); out[k] = Array.from(b.slice(0, 3)); } d(out); }; });
      });
      const blue = (c) => c[2] - c[0];
      assert.ok(blue(px.sky) > 25, `the sky is ${px.sky}`);
      assert.ok(blue(px.left) < blue(px.sky) - 20 && blue(px.right) < blue(px.sky) - 20, `the walls are ${px.left} and ${px.right} under a sky of ${px.sky}`);
      assert.ok(blue(px.floor) < 5, `the valley's floor is ${px.floor}`);
      assert.deepEqual(errors, [], q);
      await p.close();
    }
  } finally { await browser.close(); }
});

test('the eye is kept out of the ground, however low the craft and however the view is turned', { skip, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(browser, 'q=low&scene=range');
    const least = await p.evaluate(async () => {
      const o = window.orbitSketch, c = o.ctx;
      let low = 1e9;
      for (let k = 0; k < 24; k++) {
        c.input.look.az = k * 0.7;
        c.input.look.el = -0.9 + 0.1 * (k % 9);
        c.input.look.dist = 60 + 40 * (k % 12);
        await new Promise((d) => requestAnimationFrame(d));
        await new Promise((d) => requestAnimationFrame(d));
        low = Math.min(low, c.range.map.of(c.cam)[2] - c.groundUnder(c.cam));
      }
      return low;
    });
    assert.ok(least > 2, `${least.toFixed(2)} m over the ground at the least`);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('over Dallas there is nothing of it', { skip, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(browser, 'q=low&scene=final');
    await frames(p);
    assert.ok(await p.evaluate(() => { const v = window.orbitSketch.ctx.range.view; return !v || !v.on; }));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
