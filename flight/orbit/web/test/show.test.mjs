// The display on the page (tv-figures.js, tv-show.js): its figures are the header's, each has a name that is no person's and
// a sentence; the lens keeps the craft in it; and in a browser it begins, is watched from beside the runway, and is taken
// over by a hand on the stick. ORBIT_CORE names another core. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUTO, Core, START } from '../src/core.js';
import { TV_OUT } from '../src/tv-hud.js';
import { CRAFT_M, FIGURES, SHOW, SHOW_NO, SHOW_OUT, captionOf, lensFor, nameOf, refusedText, showStatus, standAt, STAND_M } from '../src/tv-figures.js';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const header = readFileSync(join(here, '..', '..', 'core', 'orbit_show.h'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));

test('its figures, its refusals and its readouts are the header\'s', () => {
  const named = (prefix, lo, hi) => {
    const body = header.slice(header.indexOf(lo), header.indexOf(hi) + hi.length + 6);
    return [...body.matchAll(new RegExp(`\\b${prefix}([A-Z_]+)(?:\\s*=\\s*(\\d+))?`, 'g'))].map((m) => [m[1].toLowerCase(), m[2] === undefined ? null : Number(m[2])]);
  };
  assert.deepEqual(Object.entries(SHOW), named('OC_SHOW_', 'OC_SHOW_NONE = 0', 'OC_SHOW_HOME'));
  assert.deepEqual(Object.entries(SHOW_NO), named('OC_SHOW_NO_', 'OC_SHOW_NO_NONE = 0', 'OC_SHOW_NO_CRAFT'));
  const outs = named('OC_SHOW_', 'OC_SHOW_FIGURE = 0', 'OC_SHOW_WHY,').map(([n]) => n.replace(/_deg$/, '').replace(/_([a-z])/g, (_, c) => c.toUpperCase()));
  assert.deepEqual(SHOW_OUT, outs);
});

const S = (o = {}) => ({ auto: AUTO.show, crashed: 0, tas: 90, alt: 700, vs: 0, ...o }), T = (o = {}) => ({ attack: 95, rollRate: 170, ...o });
const W = (o = {}) => ({ figure: SHOW.cobra, setting: 0, number: 3, of: 9, turned: 120, line: 180.3, centreE: 0, centreN: -1900, ...o });

test('every figure has a name for what it is, a sentence, and somewhere to be watched from', () => {
  for (const [key, f] of Object.entries(SHOW)) {
    if (key === 'none') continue;
    const cap = captionOf(S(), T(), W({ figure: f }));
    assert.ok(cap.title.length > 3 && cap.text.length > 15 && !/NaN|undefined/.test(cap.text), `${key}: ${JSON.stringify(cap)}`);
    assert.ok(['field', 'chase'].includes(FIGURES[f].from), key);
    assert.ok(!/['’]s /.test(cap.title), `${cap.title}: a figure is called what it is, not whose`);
    assert.equal(captionOf(S(), T(), W({ figure: f, setting: 1 })).title, 'Next');
    assert.match(showStatus(S(), W({ figure: f })).line, new RegExp(`^DISPLAY · ${nameOf(f).toUpperCase()}`));
  }
  assert.equal(captionOf(S({ auto: AUTO.off }), T(), W()), null);
  assert.equal(showStatus(S({ auto: AUTO.crew }), W()), null);
  assert.match(showStatus(S(), W()).line, /3 of 9$/);
  assert.ok(!/Space|F4|\bV\b/.test(showStatus(S(), W(), true).hint + refusedText(SHOW_NO.high, true)), 'no key named to a phone');
  for (const [key, no] of Object.entries(SHOW_NO)) assert.equal(refusedText(no) !== '', key !== 'none', key);
});

test('the lens holds the craft a quarter of the screen long, and one stands beside the runway', () => {
  for (const d of [150, 600, 1500, 2100]) {
    const across = (2 * Math.atan(CRAFT_M / 2 / d) * 180) / Math.PI;
    assert.ok(Math.abs(across / lensFor(d) - 0.25) < 0.02, `${d} m: ${(across / lensFor(d)).toFixed(2)} of the screen`);
  }
  assert.ok(lensFor(1) <= 48 && lensFor(1e6) >= 3.2);
  const [e, n] = standAt(W());
  // a runway heading 180.3 through (0, -1900): to its east or west by STAND_M.aside, and short of its middle
  const h = (180.3 * Math.PI) / 180, off = [e, n + 1900], along = off[0] * Math.sin(h) + off[1] * Math.cos(h), aside = Math.hypot(...off.map((v, i) => v - along * [Math.sin(h), Math.cos(h)][i]));
  assert.ok(Math.abs(aside - STAND_M.aside) < 1e-6 && Math.abs(along + STAND_M.along) < 1e-6, `${aside}, ${along}`);
});

test('flown on the page\'s own core, the captions follow the figures and the numbers in them are true', { skip: !existsSync(built) && `no WebAssembly core at ${built}`, timeout: 120000 }, async () => {
  const c = new Core(await require(built)());
  c.addBlock('tv', '_oc_tv_out', '_oc_tv_out_len', TV_OUT);
  c.addBlock('show', '_oc_show_out', '_oc_show_out_len', SHOW_OUT);
  c.reset(START);
  c.auto(AUTO.show);
  assert.equal(Math.round(c.s.auto), AUTO.show);
  const seen = [], attacks = [];
  for (let i = 0; i < 50 * 300 && Math.round(c.s.auto) === AUTO.show; i += 5) {
    c.step(5);
    if (Math.round(c.s.auto) !== AUTO.show) break;
    const cap = captionOf(c.s, c.tv, c.show);
    assert.ok(cap && !/NaN|undefined/.test(cap.text), JSON.stringify(cap));
    if (cap.title !== 'Next' && seen[seen.length - 1] !== cap.title) seen.push(cap.title);
    if (cap.title === 'The cobra') attacks.push(Number(cap.text.match(/(\d+)° of attack/)[1]));
  }
  assert.deepEqual(seen, Object.values(SHOW).filter((f) => f !== SHOW.none && f !== SHOW.home).map(nameOf));
  assert.ok(Math.max(...attacks) > 90, `${Math.max(...attacks)}`);
  assert.equal(Math.round(c.s.auto), AUTO.return, 'and then home');
});

const page = new URL('../../build-web/index.html', import.meta.url);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { /* not installed here */ }
const why = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;

test('in a browser: SHOW begins it, seen from beside the runway; a hand on the stick has the craft; and refused, it says how', { skip: why, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const p = await (await browser.newContext({ viewport: { width: 760, height: 460 } })).newPage(), errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    const WAIT = { timeout: 90000, polling: 50 }, wait = (f) => p.waitForFunction(f, null, WAIT);
    await p.goto(`${page.href}?q=low`, { timeout: 240000 });
    await p.waitForFunction(() => window.orbitSketch && window.orbitSketch.core.s.t > 0, null, { timeout: 240000 });
    await p.click('#btn-show');
    await wait(() => Math.round(window.orbitSketch.core.s.auto) === 8 && /The take-off/.test(document.getElementById('show-caption').textContent) && document.getElementById('show-caption').classList.contains('shown'));
    await wait(() => window.orbitSketch.ctx.camera.fov < 20);   // the long lens
    const eye = await p.evaluate(() => { const { ctx, core } = window.orbitSketch; return { off: Math.hypot(ctx.cam[0] - core.show.centreE, ctx.cam[1] - core.show.centreN), up: ctx.cam[2], far: Math.hypot(ctx.cam[0] - ctx.P[0], ctx.cam[1] - ctx.P[1], ctx.cam[2] - ctx.P[2]) }; });
    assert.ok(eye.off < 600 && eye.up > 2 && eye.up < 30 && eye.far > 300, JSON.stringify(eye));
    // on, by the core's own step, into the cobra; then a hand on the stick
    await p.evaluate(() => { const c = window.orbitSketch.core; let n = 0; while (!(Math.round(c.show.figure) === 4 && c.show.setting < 0.5 && c.tv.attack > 60) && n++ < 20000) c.step(1); });
    await wait(() => window.orbitSketch.ctx.camera.fov === 60);   // from behind the craft, on the page's own lens
    await p.keyboard.down('d');
    await wait(() => Math.round(window.orbitSketch.core.s.auto) === 0);
    await p.keyboard.up('d');
    const got = await p.evaluate(() => ({ on: window.orbitSketch.core.tv.on, flying: window.orbitSketch.core.tv.flying, lever: window.orbitSketch.ctx.input.hands.throttle }));
    assert.ok(got.on === 1 && got.flying === 1 && got.lever > 0.3, JSON.stringify(got));
    await wait(() => !document.getElementById('show-caption').classList.contains('shown'));
    // in orbit it is refused, with the way to have it; asked again it starts from the runway
    await p.evaluate(() => { const o = window.orbitSketch; o.core.m._oc_scene(4); o.core.read(); });
    await wait(() => window.orbitSketch.core.s.alt > 3e5);
    await p.keyboard.press('F4');
    await wait(() => /flown low over the field/.test(document.getElementById('say').textContent));
    assert.notEqual(await p.evaluate(() => Math.round(window.orbitSketch.core.s.auto)), 8);
    await p.keyboard.press('F4');
    await wait(() => Math.round(window.orbitSketch.core.s.auto) === 8 && window.orbitSketch.core.s.alt < 10);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
