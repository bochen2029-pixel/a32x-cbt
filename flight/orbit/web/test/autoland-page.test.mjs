// The autoland on the built page, in Chromium: a made-up approach (rehearsal.mjs) laid over the core's readouts, and what a
// person sees of it. The instrument is up, clear of the page's other parts and of the craft, on a desktop and on a phone
// either way up; the path stands in the sky and its gates light as the craft goes through; the page's own marks and readouts
// draw in; from the cockpit and from the pad there is a view of it; and once down the score. Then the keys: Shift-C asks for
// the autoland and opens the Ring for it, and Shift-0 starts the short tour. Build first (tools/build.mjs). Skipped without a
// built page or without Playwright and its Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const page = new URL('../../build-web/index.html', import.meta.url);
let chromium = null, devices = null;
try { ({ chromium, devices } = require('playwright')); } catch { /* not installed here */ }
const why = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const WAIT = { timeout: 90000, polling: 50 };

// The made-up flight, bundled for the page by flight/web's esbuild, as build.mjs bundles the page.
function rehearsal() {
  const esbuild = createRequire(join(here, '..', '..', '..', 'web', 'package.json'))('esbuild');
  return esbuild.buildSync({ stdin: { contents: "export * from './rehearsal.mjs'; export { airAt } from '../src/ring-air.js'; export { landingCaption, snapshot } from '../src/tour-plan.js';", resolveDir: here, loader: 'js' }, bundle: true, format: 'iife', globalName: 'Rehearsal', write: false }).outputFiles[0].text;
}

async function open(browser, query, options) {
  const context = await browser.newContext(options), p = await context.newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(page.href + query, { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch || /^Failed/.test((document.querySelector('#status') || {}).textContent || ''), null, { timeout: 240000 });
  assert.ok(!/^Failed/.test(await p.$eval('#status', (e) => e.textContent)), `${query}: ${await p.$eval('#status', (e) => e.textContent)}`);
  await p.waitForFunction(() => window.orbitSketch.core.s.t > 0, null, WAIT);
  return { p, context, errors };
}

// The core's readouts from here on the made-up flight's at window.at, seconds from the fix; the core itself stands still.
async function lay(p) {
  await p.addScriptTag({ content: rehearsal() });
  await p.evaluate(() => {
    const o = window.orbitSketch, core = o.core, read = core.read.bind(core), sigmaAt = (h) => Rehearsal.airAt(core, h).sigma;
    Object.defineProperty(o.state, 'debt', { get: () => 0, set: () => {}, configurable: true });
    document.getElementById('help').classList.remove('shown');
    window.at = 2;
    core.read = () => { read(); if (window.at !== null) Rehearsal.overlay(core, Rehearsal.rehearse(window.at, { sigmaAt })); return core.s; };
  });
  await p.waitForFunction(() => document.getElementById('autoland-panel').style.display === 'block' && window.orbitSketch.ctx.autoland.share === 1, null, WAIT);
}
// The panel placed for what the page shows now, the tour's words or none, and the lens and the aim gone over to what suits it.
const settled = async (p, told) => {
  await p.evaluate(() => { window.orbitSketch.ctx.autoland.placedAt = -1e9; });
  await frames(p, 2);
  await p.waitForFunction((told) => {
    const a = window.orbitSketch.ctx.autoland, to = a.placed, words = document.getElementById('tour-caption').classList.contains('shown');
    return words === told && to.W === innerWidth && a.aim && Math.abs(a.aim.lens - to.lens) < 0.2 && ['right', 'up', 'room'].every((k) => Math.abs(a.aim[k] - to.off[k]) < 0.003);
  }, told, WAIT);
  await frames(p, 2);
};
const frames = (p, n) => p.evaluate((n) => new Promise((done) => { let k = n; const f = () => (--k > 0 ? requestAnimationFrame(f) : done(true)); requestAnimationFrame(f); }), n);

// What of the page the panel lies over, and where the craft and the pad are on the screen.
const look = (p) => p.evaluate(() => {
  const o = window.orbitSketch, a = o.ctx.autoland, P = document.getElementById('autoland-panel').getBoundingClientRect(), hits = [];
  const seen = (e) => { const c = getComputedStyle(e), r = e.getBoundingClientRect(); return c.display !== 'none' && c.visibility !== 'hidden' && Number(c.opacity) > 0 && r.width > 1 && r.height > 1 ? r : null; };
  for (const e of [...document.querySelectorAll('#top, #readouts, #stick, #throttle, #buttons button, #tour-caption')]) { const r = seen(e); if (r && r.left < P.right - 1 && r.right > P.left + 1 && r.top < P.bottom - 1 && r.bottom > P.top + 1) hits.push(e.id || e.textContent); }
  const s = o.core.s, at = (q) => a.screen(o.ctx, q), c = at([s.siteE, s.siteN, s.siteU]) || [-1, -1], over = [];
  for (const e of [...document.querySelectorAll('#top, #readouts, #stick, #throttle, #buttons button, #tour-caption')]) { const r = seen(e); if (r && c[0] > r.left && c[0] < r.right && c[1] > r.top && c[1] < r.bottom) over.push(e.id || e.textContent); }
  return {
    over,
    hits, panel: [P.left, P.top, P.right, P.bottom].map(Math.round), craft: at([s.siteE, s.siteN, s.siteU]), path: a.path.group.visible, approach: document.body.classList.contains('approach'),
    marks: ['fpm', 'target'].map((id) => getComputedStyle(document.getElementById(id)).display), label: document.getElementById('al-pad').textContent, labelShown: document.getElementById('al-pad').style.display !== 'none',
    readouts: Math.round(document.getElementById('readouts').getBoundingClientRect().height), inside: P.left >= 0 && P.top >= 0 && P.right <= innerWidth && P.bottom <= innerHeight, fov: o.ctx.camera.fov, status: document.getElementById('statusline').textContent,
  };
});
const clear = (v, what) => {
  assert.deepEqual(v.hits, [], `${what}: the panel lies over`);
  assert.ok(v.inside, `${what}: the panel at ${v.panel}`);
  assert.deepEqual(v.over, [], `${what}: over the craft`);
  assert.ok(v.craft && !(v.craft[0] > v.panel[0] && v.craft[0] < v.panel[2] && v.craft[1] > v.panel[1] && v.craft[1] < v.panel[3]), `${what}: the craft at ${v.craft}, the panel at ${v.panel}`);
};

test('a made-up approach on a desktop: the instrument, the gates, the three views, the score, the keys', { skip: why, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, context, errors } = await open(browser, '?q=low&at=775&world=open', { viewport: { width: 1000, height: 640 } });
    assert.equal(await p.$eval('#btn-world', (e) => e.getAttribute('aria-pressed')), 'true', 'OPEN RING lit in the open world');
    await lay(p);
    for (const t of [2, 40, 60]) {
      await p.evaluate((t) => { window.at = t; }, t);
      await frames(p, 3);
      const v = await look(p);
      clear(v, `${t} s`);
      assert.ok(v.path && v.approach, 'the path is in the sky');
      assert.deepEqual(v.marks, ['none', 'none'], 'the orbit\'s marks give way');
      assert.ok(v.readouts < 40, `the readouts drawn in to a line, ${v.readouts} px`);
      assert.equal(v.label, 'PAD 2');
      if (t < 50) assert.ok(v.labelShown && /^AUTOLAND · FINAL · pad 2/.test(v.status), v.status);
    }
    // flown through frame by frame, every gate between there and here lights as gone through
    await p.evaluate(() => { window.at = 2; window.orbitSketch.ctx.autoland.flown.fresh(); });
    await frames(p, 2);
    for (let t = 4; t < 97; t += 3) { await p.evaluate((t) => { window.at = t; }, t); await frames(p, 1); }
    const lit = await p.evaluate(() => [...window.orbitSketch.ctx.autoland.flown.through]);
    assert.ok(lit.filter((x) => x === 1).length >= 14 && !lit.includes(2), JSON.stringify(lit));
    // down: the score
    await p.evaluate(() => { window.at = Rehearsal.LAND.touchAt() + 1; });
    await p.waitForFunction(() => window.orbitSketch.ctx.autoland.score, null, WAIT);
    assert.ok(await p.evaluate(() => window.orbitSketch.ctx.autoland.score.score) > 90);
    // the other two views, back on the way down
    await p.evaluate(() => { window.at = 20; });
    await frames(p, 2);
    const chase = await p.evaluate(() => window.orbitSketch.ctx.cam);
    await p.keyboard.press('v');
    await p.waitForFunction(() => window.orbitSketch.state.view === 1, null, WAIT);
    await frames(p, 2);
    assert.equal(await p.$eval('#al-way', (e) => e.style.display), 'block', 'in the cockpit, the way the craft is going');
    await p.keyboard.press('v');
    await p.waitForFunction(() => window.orbitSketch.state.view === 2, null, WAIT);
    await frames(p, 2);
    const far = await p.evaluate(() => ({ free: window.orbitSketch.ctx.autoland.placed.panel.free, cam: window.orbitSketch.ctx.cam, fov: window.orbitSketch.ctx.camera.fov, craft: window.orbitSketch.ctx.autoland.screen(window.orbitSketch.ctx, [window.orbitSketch.core.s.siteE, window.orbitSketch.core.s.siteN, window.orbitSketch.core.s.siteU]) }));
    assert.ok(Math.hypot(...far.cam.map((x, i) => x - chase[i])) > 1200, 'from beside the pad');
    const mid = [far.free.x + far.free.w / 2, far.free.y + far.free.h / 2];
    assert.ok(far.fov < 20 && Math.abs(far.craft[0] - mid[0]) < 30 && Math.abs(far.craft[1] - mid[1]) < 30, `by a long lens, the craft in the middle of what is free: ${JSON.stringify(far)}`);
    // on through whatever views others have that show something from here (view-math.js, worthSeeing), and round to the first
    for (let view = await p.evaluate(() => window.orbitSketch.state.view); view !== 0;) {
      await p.keyboard.press('v');
      await p.waitForFunction((was) => window.orbitSketch.state.view !== was, view, WAIT);
      view = await p.evaluate(() => window.orbitSketch.state.view);
      assert.notEqual(await p.evaluate(() => window.orbitSketch.ctx.VIEWS[window.orbitSketch.state.view]), 'from the ground', 'a Texan sky, from inside the Ring');
    }
    // off the approach, the page is as it was
    await p.evaluate(() => { window.at = null; window.orbitSketch.core.read(); });
    await p.waitForFunction(() => !document.body.classList.contains('approach') && document.getElementById('autoland-panel').style.display === 'none', null, WAIT);
    assert.equal(await p.evaluate(() => window.orbitSketch.ctx.camera.fov), 60);
    assert.deepEqual(errors, []);
    await context.close();
  } finally { await browser.close(); }
});

test('on a phone, upright and on its side, the instrument is clear of the stick, the throttle, the buttons and the craft', { skip: why, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, context, errors } = await open(browser, '?q=low&at=775&world=open', { ...devices['iPhone 13'], deviceScaleFactor: 1 });
    await lay(p);
    // the tour's words at every moment of the approach, in three lines at the most under their title: more would come down over the pad
    const lines = await p.evaluate(() => {
      const o = window.orbitSketch, e = document.getElementById('tour-caption'), most = { n: 0, text: '' }, at = window.at;
      document.body.classList.add('touring', 'landing', 'approach');
      e.innerHTML = '<b>T</b><span></span>';
      const words = e.lastChild, line = parseFloat(getComputedStyle(e).lineHeight);
      for (let t = -120; t < Rehearsal.LAND.touchAt() + 2; t += 1) {
        window.at = t;
        o.core.read();
        words.textContent = Rehearsal.landingCaption(Rehearsal.snapshot(o.core, false, 0))[1];
        const n = Math.round(words.getBoundingClientRect().height / line);
        if (n > most.n) Object.assign(most, { n, text: words.textContent });
      }
      document.body.classList.remove('touring', 'landing');
      e.innerHTML = '';
      window.at = at;
      return most;
    });
    assert.ok(lines.n > 1 && lines.n <= 3, `${lines.n} lines: ${lines.text}`);
    for (const [w, h] of [[390, 664], [750, 342]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.evaluate(() => { window.orbitSketch.ctx.autoland.placedAt = -1e9; });
      for (const t of [2, 60]) {
        await p.evaluate((t) => { window.at = t; }, t);
        await settled(p, false);
        clear(await look(p), `${w} by ${h}, ${t} s`);
        // and with the tour's words over it, as long as they come
        await p.evaluate(() => {
          const e = document.getElementById('tour-caption');
          e.innerHTML = '<b>From the cockpit</b>The craft comes in against the spin, so it goes round slower than the floor and weighs less: 0.47 g. The slower it goes over the floor, the faster it goes round with it, and its weight grows to one g.';
          e.classList.add('shown');
          document.body.classList.add('touring', 'landing');
          window.orbitSketch.ctx.autoland.placedAt = -1e9;
        });
        await p.waitForFunction(() => { const e = document.getElementById('tour-caption'); return Number(getComputedStyle(e).opacity) > 0.9; }, null, WAIT);
        await settled(p, true);
        clear(await look(p), `${w} by ${h}, ${t} s, with the tour's words`);
        await p.evaluate(() => { document.getElementById('tour-caption').classList.remove('shown'); document.body.classList.remove('touring', 'landing'); });
        await p.waitForFunction(() => Number(getComputedStyle(document.getElementById('tour-caption')).opacity) < 0.02, null, WAIT);
      }
    }
    assert.deepEqual(errors, []);
    await context.close();
  } finally { await browser.close(); }
});

test('the keys: Shift-C asks for the autoland, the Ring opened for it or left as it was; Shift-0 starts the short tour', { skip: why, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, context, errors } = await open(browser, '?q=low&at=775&world=roofed', { viewport: { width: 640, height: 400 } });
    await p.evaluate(() => { window.said = []; new MutationObserver(() => { const t = document.querySelector('#say').textContent; if (t) window.said.push(t); }).observe(document.querySelector('#say'), { childList: true, characterData: true, subtree: true }); });
    const world = () => p.evaluate(() => window.orbitSketch.core.ringAir.open);
    assert.equal(await world(), 0);
    await p.keyboard.press('Shift+C');
    await p.waitForFunction(() => window.said.length > 0, null, WAIT);
    const [auto, said] = await p.evaluate(() => [Math.round(window.orbitSketch.core.s.auto), window.said.at(-1)]);
    if (auto === 7) { assert.match(said, /^The Ring is open\. Autoland to /); assert.equal(await world(), 1); }
    else { assert.match(said, /not built yet/); assert.equal(await world(), 0, 'refused, the Ring is as it was'); }
    await p.keyboard.press('Shift+0');
    await p.waitForFunction(() => document.querySelector('#tour-caption').classList.contains('shown') && document.querySelector('#btn-tour-landing').getAttribute('aria-pressed') === 'true', null, WAIT);
    await p.waitForFunction(() => window.orbitSketch.core.ringAir.open === 1, null, WAIT);
    assert.equal(await p.$eval('#btn-tour', (e) => e.getAttribute('aria-pressed')), 'false');
    await p.keyboard.press('Shift+0');
    await p.waitForFunction(() => !document.querySelector('#tour-caption').classList.contains('shown'), null, WAIT);
    assert.deepEqual(errors, []);
    await context.close();
  } finally { await browser.close(); }
});
