#!/usr/bin/env node
// film.mjs: thirty frames of the whole journey on one contact sheet, each as somebody who touches nothing sees it: the
// page's own camera, its own lens, its own hour. moments.mjs photographs chosen places from chosen angles, to compare one
// build's drawing with another's; this is for looking at the parts together, as one picture: whose white is too white,
// whose black is crushed, what stands badly in its frame. MIT.
//
//   node flight/orbit/tools/film.mjs --out <folder> [--page flight/orbit/build-web/index.html] [--q medium] [--only a,b*]
//        [--w 960 --h 540] [--jobs 2] [--hud] [--before <an earlier --out>] [--extra '&...'] [--do '<JavaScript in the page>'] [--list]
//
// Writes <out>/<frame>.png, <out>/film.json (each frame's time, place, exposure and how its brightness is spread) and
// <out>/sheet.png, six across; with --before, <out>/beside.png too: before over after, three pairs across. The flight is
// flown to each frame by the core and, where something must have had time (a trail, the camera's glide), frame by frame in
// a small picture first. Playwright and its Chromium must be installed (npm root -g); drawn in software. Not committed.

import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

// One page load each, its frames in the order they come: [name, what it is, { until: a test of the readouts to fly the core
// to; live: seconds then flown frame by frame; ui: with what stands over the picture; run: lines run in the page first }].
// s is the flight's readouts, d docking's, r the flight home's, k the deck's, l the autoland's.
export const REELS = [
  { query: '', frames: [
    ['title', 'the page opened cold', { ui: true, keep: true }],
    ['title-late', 'the title, fifteen seconds on', { ui: true, keep: true, until: 's.t >= 15', live: 0.6 }],
  ] },
  { query: 'scene=runway', frames: [
    ['runway', 'on 17C', {}],
    ['roll', 'the take-off roll', { until: 's.t >= 27', live: 1.2 }],
    ['rotate', 'the nose comes up', { until: 's.pitch > 8', live: 0.8 }],
    ['away', 'off the ground', { until: 's.t >= 50', live: 1 }],
    ['climb-60', '60 s', { until: 's.t >= 60', live: 0.6 }],
    ['climb-75', '75 s', { until: 's.t >= 74', live: 0.6 }],
    ['mach1', 'through Mach 1', { until: 's.mach >= 0.97', live: 3.2 }],
    ['climb-120', '120 s', { until: 's.t >= 119', live: 0.6 }],
    ['climb-150', '150 s', { until: 's.t >= 149', live: 0.6 }],
    ['climb-200', '200 s', { until: 's.t >= 199', live: 0.6 }],
  ] },
  { query: 'scene=edge', frames: [['edge', 'the edge of space', { live: 0.6 }]] },
  { query: 'scene=orbit', frames: [
    ['orbit', 'the Ring 25 km ahead', { live: 0.6 }],
    ['night', 'over the night side', { until: 'film.sunUp() < -0.45' }],
  ] },
  { query: 'scene=port', frames: [
    ['port', 'off the hub, from the cockpit', { live: 0.4 }],
    ['port-chase', 'off the hub', { run: 'o.state.view = 0;', live: 0.4 }],
  ] },
  { query: 'scene=approach', frames: [
    ['approach', 'the way into the open Ring', { live: 3.2 }],
    ['approach-1500', '1,500 m to go', { until: 'l.toGo < 1500', live: 0.6 }],
    ['approach-400', '400 m to go', { until: 'l.toGo < 400', live: 0.6 }],
    ['pad', 'down on the pad', { until: 'k.onDeck > 0.5 && k.phase !== 6 && s.auto === 0', live: 0.6 }],
  ] },
  { query: 'scene=hover', frames: [['hover', 'hovering over the deck', { live: 0.4 }]] },
  { query: 'walk=floor', frames: [
    ['walk', 'on the Ring\'s floor, on foot', { live: 0.2 }],
  ] },
  { query: 'scene=deck', frames: [
    ['deck', 'on pad 2', { live: 0.4 }],
    ['out', 'stepped out on the deck', { run: "o.command('walk');", live: 3 }],
  ] },
  { query: 'scene=entry', frames: [
    ['entry', 'the entry begins', { live: 0.4 }],
    ['entry-hot', 'the peak of the heat', { until: 'r.heat > 330000', live: 0.6 }],
  ] },
  { query: 'scene=final', frames: [
    ['final', 'long final', { run: "o.command('return');", live: 0.6 }],
    ['flare', 'over the threshold', { until: 's.alt < 14', live: 0.4 }],
  ] },
  { query: 'scene=aerobatics', frames: [['dallas', 'over Dallas', { live: 0.4 }]] },
];
export const NAMES = REELS.flatMap((r) => r.frames.map(([n]) => n));

const HELPER = `window.film = {
  still() {
    const o = window.orbitSketch;
    for (const obj of [o.state, o.ctx.walk && o.ctx.walk.v]) {
      if (!obj || obj.stillNow) continue;
      Object.defineProperty(obj, 'debt', { get: () => 0, set: () => {}, configurable: true });
      Object.defineProperty(obj, 'stillNow', { value: true });
    }
  },
  until(test, chunk = 25, limit = 4e6) {
    const c = window.orbitSketch.core, f = new Function('s', 'd', 'r', 'k', 'l', 'return (' + test + ');');
    for (let n = 0; !f(c.s, c.dock || {}, c.ret || {}, c.deck || {}, c.autoland || {}); n += chunk) {
      if (c.s.crashed > 0) throw new Error('the craft crashed waiting for ' + test);
      if (n >= limit) throw new Error('not reached in ' + limit + ' steps: ' + test);
      c.step(chunk);
    }
  },
  sunUp() { const s = window.orbitSketch.core.s, u = [s.siteE, s.siteN, s.siteU + 6371000]; return (u[0] * s.sunE + u[1] * s.sunN + u[2] * s.sunU) / Math.hypot(...u); },
  ui(shown) {
    let e = document.getElementById('film-bare');
    if (!e) { e = document.createElement('style'); e.id = 'film-bare'; document.head.appendChild(e); }
    e.textContent = shown ? '' : 'body > :not(canvas), body > * :not(canvas) { visibility: hidden !important; } canvas { visibility: visible !important; } #hud canvas { visibility: hidden !important; }';
  },
  // what is said away, and what fades for somebody who only watches (front-view.js, quiet) faded, however soon after the start this is
  quiet() { const e = document.getElementById('say'), c = window.orbitSketch.ctx; if (e) e.textContent = ''; if (c.front && Math.round(c.s.auto) !== 0) { c.front.touchedAt = -1e9; c.quiet = 1; } },
  // so many frames drawn, and the last of them waited for
  frames(n) { return new Promise((done) => { const tick = () => { if (--n > 0) requestAnimationFrame(tick); else { const gl = window.orbitSketch.renderer.getContext(), px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); done(true); } }; requestAnimationFrame(tick); }); },
  // seconds of flight, two steps a frame, drawn
  async live(seconds) {
    const o = window.orbitSketch, w = o.ctx.walk && o.ctx.walk.v;
    for (let i = 0; i < Math.round(seconds * 25); i++) { o.core.step(2); if (w && w.on && w.core && w.core.step) w.core.step(2); await new Promise((d) => requestAnimationFrame(d)); }
  },
  about() {
    const o = window.orbitSketch, s = o.core.s, e = o.earth.uniforms, c = o.ctx.cam || [0, 0, 0], p = o.perf ? o.perf() : {};
    return { t: s.t, alt: s.alt, mach: s.mach, view: o.ctx.VIEWS[o.state.view], fov: o.ctx.camera.fov, gain: e.uGain.value, exposure: o.renderer.toneMappingExposure, eye: c.map((x) => Math.round(x)), sun: this.sunUp(), calls: p.calls, triangles: p.triangles };
  },
};`;

function playwright() {
  try { return require('playwright'); } catch { return require(join(execSync('npm root -g').toString().trim(), 'playwright')); }
}

async function reel(browser, { query, frames }, o) {
  const wanted = frames.map(([n]) => o.want(n)), last = wanted.lastIndexOf(true), made = [];
  if (last < 0) return made;
  const page = await browser.newPage({ viewport: { width: o.w, height: o.h } }), errors = [];
  page.setDefaultTimeout(600000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 600)); });
  await page.goto(`${pathToFileURL(o.page).href}?q=${o.q}&res=fixed${query ? `&${query}` : ''}${o.extra}`.replace('?q=', '?q='), { timeout: 600000 });
  await page.waitForFunction(() => window.orbitSketch || document.getElementById('status')?.className === 'failed', null, { timeout: 600000 });
  const failed = await page.evaluate(() => { const e = document.getElementById('status'); return e && e.className === 'failed' ? e.textContent : ''; });
  if (failed) throw new Error(`the page failed to start: ${failed}`);
  await page.evaluate(HELPER);
  await page.evaluate(() => window.film.still());
  if (o.run) await page.evaluate(`(() => { const o = window.orbitSketch; ${o.run}; })()`);
  for (let i = 0; i <= last; i++) {
    const [name, about, f] = frames[i], t0 = Date.now();
    if (f.run) await page.evaluate(`(() => { const o = window.orbitSketch; ${f.run} })()`);
    if (f.until) await page.evaluate((t) => window.film.until(t), f.until);
    if (f.live) {
      await page.setViewportSize({ width: 192, height: 108 });
      await page.evaluate((s) => window.film.live(s), f.live);
      await page.setViewportSize({ width: o.w, height: o.h });
    }
    if (!wanted[i]) continue;
    await page.evaluate((shown) => { window.film.ui(shown); if (!shown) window.film.quiet(); }, Boolean(f.ui || o.hud));
    await page.evaluate(() => window.film.frames(3));
    writeFileSync(join(o.out, `${name}.png`), await page.screenshot({ type: 'png', timeout: 600000 }));
    const at = await page.evaluate(() => window.film.about());
    made.push({ name, about, ...at });
    o.log(`  ${name.padEnd(14)} t ${at.t.toFixed(1)} s, ${(at.alt / 1000).toFixed(2)} km, ${at.view}, fov ${at.fov.toFixed(0)}, gain ${at.gain.toFixed(2)} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  }
  await page.close();
  if (errors.length) o.log(`  the page said, ${query || 'cold'}: ${[...new Set(errors)].slice(0, 4).join(' | ').slice(0, 1500)}`);
  return made;
}

const uri = (file) => `data:image/png;base64,${readFileSync(file).toString('base64')}`;
const words = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// The frames on one sheet, and how each one's brightness is spread: the share of it near black and near white, its middle
// and its colour's strength, by which a frame that does not belong among the others is found in numbers as well.
async function sheet(browser, cells, across, wide, file) {
  const high = Math.round((wide * 9) / 16), page = await browser.newPage({ viewport: { width: across * (wide + 6) + 6, height: Math.ceil(cells.length / across) * (high + 22) + 6 } });
  await page.setContent(`<style>body{margin:6px 0 0 6px;background:#0b0d11;color:#aeb8c4;font:12px/20px system-ui;display:grid;grid-template-columns:repeat(${across},${wide}px);gap:2px 6px}img{width:${wide}px;height:${high}px;display:block;object-fit:cover}</style>`
    + cells.map((c) => `<div>${c.file && existsSync(c.file) ? `<img src="${uri(c.file)}">` : `<div style="height:${high}px;background:#171b21"></div>`}${words(c.text)}</div>`).join(''));
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  const spread = await page.evaluate(() => [...document.images].map((img) => {
    const c = document.createElement('canvas'); c.width = 320; c.height = 180;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0, 320, 180);
    const d = x.getImageData(0, 0, 320, 180).data, l = []; let sat = 0;
    for (let i = 0; i < d.length; i += 4) { l.push(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]); const m = Math.max(d[i], d[i + 1], d[i + 2]); sat += m ? (m - Math.min(d[i], d[i + 1], d[i + 2])) / m : 0; }
    l.sort((a, b) => a - b);
    const q = (p) => Math.round(l[Math.floor(p * (l.length - 1))]);
    return { p1: q(0.01), p10: q(0.1), p50: q(0.5), p90: q(0.9), p99: q(0.99), black: l.filter((v) => v < 6).length / l.length, white: l.filter((v) => v > 248).length / l.length, colour: sat / l.length };
  }));
  await page.screenshot({ path: file, type: 'png' });
  await page.close();
  return spread;
}

async function main() {
  const opt = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
  if (process.argv.includes('--help')) { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).slice(0, 14).join('\n')); return 0; }
  if (process.argv.includes('--list')) { for (const r of REELS) for (const [n, about] of r.frames) console.log(n.padEnd(16), about.padEnd(36), r.query || 'cold'); return 0; }
  const only = opt('only', '') ? opt('only', '').split(',') : null;
  const o = {
    page: resolve(opt('page', join(here, '..', 'build-web', 'index.html'))), out: resolve(opt('out', 'film')), q: opt('q', 'medium'), w: Number(opt('w', 960)), h: Number(opt('h', 540)),
    extra: opt('extra', ''), run: opt('do', ''), hud: process.argv.includes('--hud'), log: console.log,
    want: (n) => !only || only.some((x) => (x.endsWith('*') ? n.startsWith(x.slice(0, -1)) : n === x)),
  };
  if (!existsSync(o.page)) throw new Error(`no page at ${o.page}: build it first (README, Build and test)`);
  mkdirSync(o.out, { recursive: true });
  const { chromium } = playwright(), queue = REELS.filter((r) => r.frames.some(([n]) => o.want(n))), made = [], failed = [], t0 = Date.now();
  await Promise.all(Array.from({ length: Math.min(Number(opt('jobs', 2)), queue.length) }, async () => {
    const browser = await chromium.launch({ args: ARGS });
    try { for (let r; (r = queue.shift());) try { made.push(...await reel(browser, r, o)); } catch (e) { failed.push(`${r.frames.map(([n]) => n).join(', ')}: ${e.message.slice(0, 500)}`); } } finally { await browser.close(); }
  }));
  made.sort((a, b) => NAMES.indexOf(a.name) - NAMES.indexOf(b.name));
  const browser = await chromium.launch({ args: ARGS });
  try {
    if (made.length) {
      const spread = await sheet(browser, made.map((x) => ({ file: join(o.out, `${x.name}.png`), text: `${x.name}: ${x.about}` })), Math.min(6, made.length), 420, join(o.out, 'sheet.png'));
      made.forEach((x, i) => { x.spread = spread[i]; });
      writeFileSync(join(o.out, 'film.json'), `${JSON.stringify(made, null, 1)}\n`);
      for (const x of made) o.log(`  ${x.name.padEnd(14)} dark ${String(x.spread.p1).padStart(3)} ${String(x.spread.p10).padStart(3)}  middle ${String(x.spread.p50).padStart(3)}  bright ${String(x.spread.p90).padStart(3)} ${String(x.spread.p99).padStart(3)}  colour ${x.spread.colour.toFixed(2)}`);
      const before = opt('before', '');
      if (before) await sheet(browser, made.flatMap((x) => [{ file: join(resolve(before), `${x.name}.png`), text: `${x.name}, before` }, { file: join(o.out, `${x.name}.png`), text: `${x.name}, now` }]), 4, 620, join(o.out, 'beside.png'));
    }
  } finally { await browser.close(); }
  for (const f of failed) console.error(`failed: ${f}`);
  o.log(`${made.length} frames, ${((Date.now() - t0) / 1000).toFixed(0)} s: ${join(o.out, 'sheet.png')}`);
  return failed.length ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().then((c) => { process.exitCode = c; }, (e) => { console.error(e.message); process.exitCode = 1; });
