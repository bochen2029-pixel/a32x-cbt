// The first shot and the hours on the built page: it opens on the long lens with the Sun low; whoever takes the craft has
// the eye behind it at the page's own lens in two seconds or so; a start point begins at its own hour, and a start again at the
// runway's; near things are lit by the globe's own Sun; and the field about the start draws at every tier without a word from the
// shader compiler. Build first (tools/build.mjs). Skipped without a built page or without Playwright and its Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { hourOf } from '../src/hours.js';
import { OPENING } from '../src/opening.js';

const require = createRequire(import.meta.url), page = new URL('../../build-web/index.html', import.meta.url);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { /* not installed here */ }
const skip = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], WAIT = { timeout: 120000, polling: 50 };

async function open(browser, query, size = { width: 480, height: 270 }) {
  const p = await browser.newPage({ viewport: size }), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /shader|WebGL: INVALID|THREE/i.test(m.text()))) errors.push(m.text().slice(0, 400)); });
  await p.goto(`${page.href}?res=fixed&${query}`, { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch && window.orbitSketch.ctx.opening && window.orbitSketch.ctx.cam, null, { timeout: 240000 });
  return { p, errors };
}
const now = (p) => p.evaluate(() => {
  const o = window.orbitSketch, s = o.core.s, c = o.ctx, L = c.near.children.find((x) => x.isDirectionalLight);
  return { t: s.t, share: c.opening.share, fov: c.camera.fov, far: Math.hypot(...c.cam.map((x, i) => x - c.P[i])), east: c.cam[0] - c.P[0], jd: o.core.sky.jd - s.t / 86400, sunU: s.sunU, sun: [L.color.r * L.intensity, L.color.g * L.intensity, L.color.b * L.intensity], mist: Boolean(c.airfield.mist && c.airfield.mist.visible) };
});

test('it opens on the first shot, and whoever takes the craft is soon behind it', { skip, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(browser, 'q=low');
    const a = await now(p);
    assert.equal(a.share, 1);
    assert.ok(a.fov > 20 && a.fov < 32 && a.far > 90 && a.east < -40, `through ${a.fov.toFixed(0)} degrees from ${a.far.toFixed(0)} m, ${a.east.toFixed(0)} m east`);
    assert.ok(Math.abs(a.jd - hourOf('runway')) < 2e-5, 'at the runway\'s hour');
    // the light on near things: the Sun's as the air lets it through, red and faint, as the globe's
    assert.ok(a.sun[0] > 2 * a.sun[1] && a.sun[1] > 2 * a.sun[2], `the Sun on the craft ${a.sun.map((x) => x.toFixed(2))}`);
    await p.keyboard.press(' ');
    const from = Date.now();
    await p.waitForFunction(() => window.orbitSketch.ctx.opening.share === 0, null, WAIT);
    const b = await now(p);
    assert.ok(Math.abs(b.fov - 60) < 0.01 && Math.abs(b.far - 70) < 3 && Math.abs(b.east) < 3, `through ${b.fov.toFixed(0)} degrees from ${b.far.toFixed(0)} m, ${b.east.toFixed(0)} m east`);
    assert.ok(Date.now() - from < (OPENING.taken + 25) * 1000);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('each start point begins at its own hour, and starting again on the runway at the runway\'s', { skip, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(browser, 'q=low&scene=deck');
    assert.ok(Math.abs((await now(p)).jd - hourOf('deck')) < 2e-5, 'the deck\'s');
    for (const name of ['final', 'runway', 'hover']) {
      await p.evaluate((n) => window.orbitSketch.command(`scene-${n}`), name);
      await p.evaluate(() => new Promise((d) => requestAnimationFrame(() => requestAnimationFrame(d))));
      const x = await now(p);
      assert.ok(Math.abs(x.jd - hourOf(name)) < 2e-5, `${name}'s: ${((x.jd - hourOf(name)) * 24).toFixed(2)} h off`);
      if (name === 'runway') assert.equal(x.share, 1, 'and the first shot again');
    }
    // a date in the address holds whatever is chosen
    const other = await open(browser, 'q=low&date=2026-12-24T03:00Z&scene=deck'), jd = (await now(other.p)).jd;
    await other.p.evaluate(() => window.orbitSketch.command('scene-final'));
    await other.p.evaluate(() => new Promise((d) => requestAnimationFrame(() => requestAnimationFrame(d))));
    assert.ok(Math.abs((await now(other.p)).jd - jd) < 2e-5 && Math.abs(jd - 2461398.625) < 2e-5);
    assert.deepEqual([...errors, ...other.errors], []);
  } finally { await browser.close(); }
});

test('the field about the start draws at every tier', { skip, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    for (const [q, least] of [['medium', 15000], ['ultra', 60000]]) {
      const { p, errors } = await open(browser, `q=${q}&scene=runway`, { width: 320, height: 180 });
      await p.evaluate(() => new Promise((d) => requestAnimationFrame(() => requestAnimationFrame(d))));
      const drawn = await p.evaluate(() => { const f = window.orbitSketch.ctx.airfield; return { grass: f.grass.visible, damp: f.damp.visible, mist: Boolean(f.mist && f.mist.visible), tufts: f.grass.geometry.instanceCount }; });
      assert.ok(drawn.grass && drawn.damp && drawn.mist && drawn.tufts > least, `${q}: ${JSON.stringify(drawn)}`);
      assert.deepEqual(errors, []);
      await p.close();
    }
  } finally { await browser.close(); }
});

test('while a crew flies and nobody touches anything, the buttons and the numbers give way to the picture', { skip, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(browser, 'q=low&scene=orbit', { width: 960, height: 540 });
    const seen = () => p.evaluate(() => ({ quiet: document.body.classList.contains('quiet'), auto: Math.round(window.orbitSketch.core.s.auto), buttons: Number(getComputedStyle(document.querySelector('#buttons')).opacity) }));
    await p.evaluate(() => { if (Math.round(window.orbitSketch.core.s.auto) === 0) window.orbitSketch.command('crew'); });
    await p.waitForFunction(() => document.body.classList.contains('quiet') && Number(getComputedStyle(document.querySelector('#buttons')).opacity) < 0.05, null, WAIT);
    assert.ok((await seen()).auto > 0, 'a crew has it');
    await p.mouse.move(300, 200);
    await p.waitForFunction(() => !document.body.classList.contains('quiet') && Number(getComputedStyle(document.querySelector('#buttons')).opacity) > 0.95, null, WAIT);
    // a person flying keeps every one of them, however still their hands
    await p.keyboard.press(' ');
    await p.waitForFunction(() => Math.round(window.orbitSketch.core.s.auto) === 0, null, WAIT);
    await p.evaluate(() => new Promise((d) => setTimeout(d, 8000)));
    const by = await seen();
    assert.ok(!by.quiet && by.buttons > 0.95, JSON.stringify(by));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
