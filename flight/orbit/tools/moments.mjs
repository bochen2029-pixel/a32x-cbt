#!/usr/bin/env node
// moments.mjs: the same moments of the flight, photographed from the same places, on contact sheets; and, given
// the pictures of an earlier build, before beside after. A test says that a number held; only looking says that a
// picture did. Whoever changes what is drawn, or merges those who did, runs this and looks. MIT.
//
//   node flight/orbit/tools/moments.mjs [--page flight/orbit/build-web/index.html] [--out flight/orbit/build/moments/now]
//        [--before <an earlier --out>] [--only name,name] [--tier low|medium|high] [--hud] [--jobs 2] [--gpu] [--browser <path>] [--list]
//
// Writes <out>/<moment>.png, <out>/moments.json (each moment's time and place, the core's hash there, the draw calls and
// the triangles, and how far its pixels moved from the earlier ones), and <out>/sheet-<n>.png, six pictures or three
// pairs to a sheet. The panels and buttons are hidden, for the picture is what is judged, unless --hud. The page is drawn
// in software unless --gpu: a couple of minutes for them all, and the same picture on any machine but for what the page's
// own clock moves (a blinking light). The flight stands still for each picture: the
// core is stepped to the moment and the frames that follow step nothing. Exit 0 when made, 1 when something failed.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { Browser } from '../../../app/tools/chrome.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const orbit = resolve(here, '..');
const SOFTWARE_GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const VIEW = { width: 800, height: 450, deviceScaleFactor: 1, mobile: false };
const LONG = 300_000;   // a first frame in software compiles every shader; nothing here should take longer

// What the moments' lines may call. until() steps the core until a test of its readouts holds: s the flight's, d
// docking's, r the flight home's, k the deck's, a the open Ring's air's, l the autoland's. sunUp() is the sine of the
// Sun's height over the horizon under the craft.
const HELPER = `window.moments = {
  still() {
    const o = window.orbitSketch;
    for (const obj of [o.state, o.ctx.walk && o.ctx.walk.v]) {
      if (!obj || obj.stillNow) continue;
      Object.defineProperty(obj, 'debt', { get: () => 0, set: () => {}, configurable: true });
      Object.defineProperty(obj, 'stillNow', { value: true });
    }
    const h = document.getElementById('help');
    if (h) h.classList.remove('shown');
  },
  until(test, chunk = 50, limit = 4e6) {
    const c = window.orbitSketch.core, f = new Function('s', 'd', 'r', 'k', 'a', 'l', 'return (' + test + ');');
    for (let n = 0; !f(c.s, c.dock || {}, c.ret || {}, c.deck || {}, c.ringAir || {}, c.autoland || {}); n += chunk) {
      if (c.s.crashed > 0) throw new Error('the craft crashed waiting for ' + test);
      if (n >= limit) throw new Error('not reached in ' + limit + ' steps: ' + test);
      c.step(chunk);
    }
  },
  look(view, az = 0, el = 0.2, dist = 70) {
    const o = window.orbitSketch;
    o.state.view = Math.max(0, o.ctx.VIEWS.indexOf(view));
    Object.assign(o.ctx.input.look, { az, el, dist });
  },
  sunUp() {
    const s = window.orbitSketch.core.s, u = [s.siteE, s.siteN, s.siteU + 6371000];
    return (u[0] * s.sunE + u[1] * s.sunN + u[2] * s.sunU) / Math.hypot(...u);
  },
  quiet() { const e = document.getElementById('say'); if (e) e.textContent = ''; },
  // everything on the page but the canvases: what is drawn over the scene in it (the director's cues) stays
  bare() { const e = document.createElement('style'); e.textContent = 'body > :not(canvas), body > * :not(canvas) { visibility: hidden !important; } canvas { visibility: visible !important; }'; document.head.appendChild(e); },
};`;

const HOLD = "o.command('approach'); m.until('s.portRange < 5'); m.until('s.t >= 1600');";
const WALK = `const w = o.ctx.walk.v; w.core.put(400, -33); o.core.step(3600); w.core.step(3600);
  w.prev = { ...w.core.o }; w.cur = { ...w.core.o }; w.look = { heading: 0.12, pitch: 0.14 };`;

// One page load each, its moments taken in order: [name, what it is, the page-side lines that bring it about].
export const FLIGHTS = [
  { query: '', moments: [
    ['runway', 'on 17C', "m.look('chase', 0.5, 0.12, 55);"],
    ['cockpit', 'the cockpit on 17C', "m.look('cockpit');"],
    ['rotate', 'rotation', "m.until('s.pitch > 8', 10); m.look('chase', 2.5, 0.08, 60);"],
    ['mach1', 'through Mach 1', "m.until('s.mach >= 1', 1); m.look('chase', 1.2, 0.05, 60);"],
    ['air30', '30 km up', "m.until('s.alt > 30000', 10); m.look('chase', 0.3, 0.12, 70);"],
    ['space', '124 km up', "m.until('s.alt > 124000', 25); m.look('chase', 0.25, 0.22, 75);"],
  ] },
  { query: 'at=775', moments: [
    ['orbit', 'in orbit, the Ring 25 km ahead', "m.look('chase', 0, 0.2, 70);"],
    ['night', 'over the night side', "m.until('moments.sunUp() < -0.45', 50); m.look('chase', 0.8, 0.45, 80);"],
    ['hub', 'at the hold point off the hub', `${HOLD} m.look('chase', 0, 0.2, 70);`],
    ['deck-final', 'the deck landing\'s last burn', "o.command('deck'); m.until('k.phase >= 4', 250); m.until('k.height < 260', 10); m.look('chase', 0, 0.32, 90);"],
    ['deck-pad', 'on the pad', "m.until('k.phase === 7 && s.auto === 0', 10); m.look('chase', 0.1, 0.22, 150);"],
  ] },
  { query: 'at=775', moments: [
    ['entry', 'entry, near the peak of the heat', "o.command('return'); m.until('r.phase >= 5 && r.heat > 330000', 50); m.look('chase', 0.5, 0.1, 70);"],
    ['final', 'final for 17C', "m.until('r.phase >= 7 && s.alt < 450', 10); m.look('chase', 0, 0.12, 70);"],
    ['stopped', 'stopped on 17C', "m.until('r.phase === 10', 50); m.look('chase', 2.4, 0.25, 80);"],
  ] },
  { query: 'at=775&world=open', moments: [
    ['open-far', 'the open Ring from 25 km', "m.look('chase', 0, 0.2, 70);"],
    ['open-hub', 'the open Ring from its hub', `${HOLD} m.look('chase', 0.9, 0.3, 120);`],
  ] },
  { query: 'walk=floor', moments: [['walk', 'on the Ring\'s floor, on foot', WALK]] },
];
export const NAMES = FLIGHTS.flatMap((f) => f.moments.map(([name]) => name));

const settle = (n) => `new Promise((done) => {
  let left = ${n};
  const tick = () => {
    if (--left > 0) { requestAnimationFrame(tick); return; }
    try { window.orbitSketch.renderer.getContext().finish(); } catch (e) { /* no context to wait on */ }
    done(true);
  };
  requestAnimationFrame(tick);
})`;

async function flightOf(browser, flight, { pagePath, out, tier, hud, want, log }) {
  const page = await browser.page();
  const errors = [], made = [];
  await page.send('Runtime.enable');
  page.on('Runtime.exceptionThrown', (e) => errors.push(e.exceptionDetails?.exception?.description ?? e.exceptionDetails?.text));
  await page.send('Emulation.setDeviceMetricsOverride', VIEW, LONG);
  await page.goto(`${pathToFileURL(pagePath).href}?q=${tier}&res=fixed${flight.query ? `&${flight.query}` : ''}`, LONG);
  for (const end = Date.now() + LONG; ;) {
    const state = await page.evaluate("window.orbitSketch ? 'up' : document.getElementById('status')?.className === 'failed' ? document.getElementById('status').textContent : ''", LONG);
    if (state === 'up') break;
    if (state) throw new Error(`the page failed to start: ${state}`);
    if (Date.now() > end) throw new Error('the page did not start');
    await new Promise((done) => setTimeout(done, 250));
  }
  await page.evaluate(`${HELPER} moments.still(); ${hud ? '' : 'moments.bare();'}`, LONG);
  for (const [name, about, run] of flight.moments) {
    const started = Date.now();
    await page.evaluate(`(() => { const o = window.orbitSketch, m = window.moments; ${run} m.quiet(); })()`, LONG);
    if (!want(name)) continue;
    await page.evaluate(settle(3), LONG);
    const { data } = await page.send('Page.captureScreenshot', { format: 'png' }, LONG);
    writeFileSync(join(out, `${name}.png`), Buffer.from(data, 'base64'));
    const at = await page.evaluate(`(() => {
      const o = window.orbitSketch, s = o.core.s, p = o.perf ? o.perf() : {};
      return { t: s.t, alt: s.alt, mach: s.mach, hash: o.core.hash(), calls: p.calls, triangles: p.triangles };
    })()`, LONG);
    made.push({ name, about, ...at });
    log(`  ${name}: t ${at.t.toFixed(1)} s, ${(at.alt / 1000).toFixed(1)} km; ${at.calls} draws, ${Math.round(at.triangles / 1000)} k triangles (${((Date.now() - started) / 1000).toFixed(0)} s)`);
  }
  await page.close?.();
  if (errors.length) throw new Error(`the page threw: ${errors.join('; ')}`);
  return made;
}

const uri = (file) => `data:image/png;base64,${readFileSync(file).toString('base64')}`;
const words = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// The pictures on sheets, two across: six moments to a sheet, or three before beside after. Returns how far each
// moment's pixels moved: the mean change of a channel, 0 to 255.
async function sheets(browser, made, { out, before, log }) {
  const page = await browser.page();
  const cells = made.flatMap((x) => {
    const old = before && existsSync(join(before, `${x.name}.png`)) ? join(before, `${x.name}.png`) : null;
    const now = { src: uri(join(out, `${x.name}.png`)), text: `${x.name}: ${x.about}` };
    return before ? [old ? { src: uri(old), text: `${x.name}, before` } : { src: '', text: `${x.name}: new` }, now] : [now];
  });
  const moved = {};
  for (let i = 0, n = 1; i < cells.length; i += 6, n++) {
    const six = cells.slice(i, i + 6), high = Math.ceil(six.length / 2) * (VIEW.height + 26) + 12;
    await page.send('Emulation.setDeviceMetricsOverride', { width: 2 * VIEW.width + 24, height: high, deviceScaleFactor: 1, mobile: false }, LONG);
    await page.goto('about:blank', LONG);
    await page.evaluate(`document.body.innerHTML = ${JSON.stringify(`<style>html{overflow:hidden}body{margin:8px;background:#0b0e13;color:#cfd8e3;font:13px/22px system-ui;display:grid;grid-template-columns:repeat(2,${VIEW.width}px);gap:4px 8px}img{width:${VIEW.width}px;height:${VIEW.height}px;display:block;background:#1a2028}</style>`
      + six.map((c) => `<div>${c.src ? `<img src="${c.src}">` : `<div style="height:${VIEW.height}px;background:#1a2028"></div>`}${words(c.text)}</div>`).join(''))}`, LONG);
    await page.evaluate('Promise.all([...document.images].map((i) => i.decode()))', LONG);
    if (before) {
      for (const [k, d] of Object.entries(await page.evaluate(`(() => {
        const px = (img) => { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
        const cells = [...document.body.children].filter((e) => e.tagName === 'DIV'), out = {};
        for (let i = 0; i + 1 < cells.length; i += 2) {
          const a = cells[i].querySelector('img'), b = cells[i + 1].querySelector('img');
          if (!a || !b || a.naturalWidth !== b.naturalWidth) continue;
          const p = px(a), q = px(b);
          let sum = 0;
          for (let j = 0; j < p.length; j++) if (j % 4 < 3) sum += Math.abs(p[j] - q[j]);
          out[cells[i + 1].textContent.split(':')[0]] = sum / (0.75 * p.length);
        }
        return out;
      })()`, LONG))) moved[k] = d;
    }
    const { data } = await page.send('Page.captureScreenshot', { format: 'png' }, LONG);
    writeFileSync(join(out, `sheet-${n}.png`), Buffer.from(data, 'base64'));
    log(`  ${join(out, `sheet-${n}.png`)}`);
  }
  return moved;
}

async function main() {
  const { values: v } = parseArgs({ options: {
    page: { type: 'string', default: join(orbit, 'build-web', 'index.html') }, out: { type: 'string', default: join(orbit, 'build', 'moments', 'now') },
    before: { type: 'string' }, only: { type: 'string' }, tier: { type: 'string', default: 'medium' }, jobs: { type: 'string', default: '2' },
    hud: { type: 'boolean', default: false }, gpu: { type: 'boolean', default: false }, browser: { type: 'string' }, list: { type: 'boolean', default: false },
  } });
  if (v.list) { for (const f of FLIGHTS) for (const [name, about] of f.moments) console.log(`${name.padEnd(12)} ${about}`); return 0; }
  const only = v.only ? v.only.split(',') : null, wrong = (only || []).filter((n) => !NAMES.includes(n));
  if (wrong.length) throw new Error(`no such moment: ${wrong.join(', ')} (--list has them)`);
  if (!existsSync(v.page)) throw new Error(`no page at ${v.page}: build it first (README, Build and test)`);
  if (v.before && !existsSync(v.before)) throw new Error(`no earlier pictures at ${v.before}`);
  const out = resolve(v.out), want = (n) => !only || only.includes(n);
  mkdirSync(out, { recursive: true });
  const queue = FLIGHTS.filter((f) => f.moments.some(([n]) => want(n))), made = [], failed = [];
  await Promise.all(Array.from({ length: Math.min(Number(v.jobs) || 1, queue.length) }, async () => {
    const browser = await Browser.launch({ browser: v.browser, args: v.gpu ? [] : SOFTWARE_GL });
    try {
      for (let f; (f = queue.shift());) {
        try { made.push(...await flightOf(browser, f, { pagePath: resolve(v.page), out, tier: v.tier, hud: v.hud, want, log: console.log })); }
        catch (e) { failed.push(`${f.moments.map(([n]) => n).join(', ')}: ${e.message}`); }
      }
    } finally { await browser.close(); }
  }));
  made.sort((a, b) => NAMES.indexOf(a.name) - NAMES.indexOf(b.name));
  if (made.length) {
    const browser = await Browser.launch({ browser: v.browser, args: SOFTWARE_GL });
    try {
      const moved = await sheets(browser, made, { out, before: v.before && resolve(v.before), log: console.log });
      for (const x of made) if (x.name in moved) { x.moved = moved[x.name]; console.log(`  ${x.name.padEnd(12)} moved ${x.moved.toFixed(1)} of 255`); }
    } finally { await browser.close(); }
    writeFileSync(join(out, 'moments.json'), `${JSON.stringify(made, null, 1)}\n`);
  }
  for (const f of failed) console.error(`failed: ${f}`);
  return failed.length ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then((code) => { process.exitCode = code; }, (e) => { console.error(e.message); process.exitCode = 1; });
}
