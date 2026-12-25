// Pictures and films of the Gulf (src/sea.js): the built page at its start point, flown on by the core for so many seconds, seen from wherever
// one likes, still by still or thirty a second. Drawn in software, so keep it small. Playwright and its Chromium must be installed. MIT.
//
//   node tools/gulf.mjs --out <folder> [--page <index.html>] [--only a,b] [--q medium] [--w 960] [--h 540] [--par 2] [--list]
//   node tools/gulf.mjs --out <folder> --film <shot> [--secs 4] [--fps 15]      frames <shot>-0000.png on, for ffmpeg
//
// A shot is { at: seconds after the start point's own moment, look: [round, up, m off] for the chase view, or eye: how to place it (below), do: a line run in
// the page first }. eye: { from: [m east, north and up of the platform, or of the craft where of: 'craft'; along, aside and up where of: 'rig'], to: the same, of }. MIT.

import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const opt = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const page0 = resolve(opt('page', join(here, '..', '..', 'build-web', 'index.html'))), out = resolve(opt('out', 'gulf'));
const q = opt('q', 'medium'), W = Number(opt('w', 960)), H = Number(opt('h', 540)), par = Number(opt('par', 2)), only = opt('only', '') ? opt('only', '').split(',') : null, extra = opt('extra', '');
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

const wave = (left) => ({ do: `o.ctx.sea.letGo(o.ctx, ${left + 60}); o.core.sas(0)`, at: 60 }), AM = '&date=2026-11-12T10:20Z';   // let go a minute sooner, for it to have risen
export const SHOTS = {
  start: { at: 0 },
  'start-5': { at: 5 },
  side: { at: 2, look: [1.5, 0.06, 45] },
  front: { at: 2, look: [2.7, 0.1, 50] },
  above: { at: 2, look: [0.4, 0.9, 120] },
  cockpit: { at: 3, view: 'cockpit' },
  low: { at: 2, eye: { of: 'craft', from: [-60, 40, -44], to: [120, -120, -40] } },
  still: { at: 2, eye: { of: 'craft', from: [300, 200, -46], to: [0, 0, -10] } },
  high: { at: 2, do: 'high(600)', look: [0.3, 0.25, 70] },
  higher: { at: 2, do: 'high(2500)', look: [0.3, 0.35, 70] },
  highest: { at: 2, do: 'high(4200)', look: [0.3, 0.35, 70] },
  // the platform
  rig: { at: 0, eye: { from: [-150, 210, 46], to: [-10, 10, 44] } },
  'rig-sea': { at: 0, eye: { from: [170, -140, 12], to: [0, 0, 40] } },
  'rig-deck': { at: 0, eye: { of: 'rig', from: [-22, 21, 43.5], to: [-75, -14, 38] } },
  'rig-house': { at: 0, eye: { of: 'rig', from: [-72, 24, 44], to: [-10, -4, 46] } },
  'rig-under': { at: 0, eye: { of: 'rig', from: [70, 5, 9], to: [-60, -3, 16] } },
  'rig-air': { at: 0, eye: { of: 'rig', from: [-150, 120, 130], to: [-10, 0, 35] } },
  'rig-far': { at: 0, eye: { from: [900, 1200, 60], to: [0, 0, 40], fov: 25 } },
  'rig-am': { at: 0, query: AM, eye: { from: [-190, 90, 30], to: [0, 0, 44] } },
  'rig-dusk': { at: 0, query: '&date=2026-11-12T20:05Z', eye: { from: [-170, 190, 40], to: [-5, 5, 46] } },
  // the great wave, from where the platform's deck is to be: so many seconds before it is there; by the evening's light and by the morning's
  'wave-far': { ...wave(200), eye: { from: [0, 0, 36], to: [643, -766, 34], fov: 40 } },
  'wave-60': { ...wave(60), eye: { from: [0, 0, 36], to: [643, -766, 60] } },
  'wave-15': { ...wave(15), eye: { from: [0, 0, 36], to: [643, -766, 160] } },
  'wave-60-am': { ...wave(60), query: AM, eye: { from: [0, 0, 36], to: [643, -766, 60] } },
  'wave-15-am': { ...wave(15), query: AM, eye: { from: [0, 0, 36], to: [643, -766, 160] } },
  'wave-face': { ...wave(8), query: AM, eye: { from: [-120, -100, 60], to: [400, -300, 60] } },
  'wave-along': { ...wave(6), query: AM, eye: { from: [900, 760, 150], to: [100, -500, 60] } },
  'wave-over': { ...wave(3), eye: { from: [60, -60, 190], to: [-400, 600, 0] } },
  'rig-wave-20': { ...wave(20), query: AM, eye: { of: 'rig', from: [-20, 25, 44], to: [-200, -20, 62] } },
  'rig-wave-8': { ...wave(8), query: AM, eye: { of: 'rig', from: [60, 190, 60], to: [-100, -20, 55] } },
  'rig-wave-down': { ...wave(21), query: AM, eye: { of: 'rig', from: [-130, 150, 14], to: [-30, 0, 14] } },
  'rig-gone': { do: 'o.ctx.sea.letGo(o.ctx, 34); o.core.sas(0)', at: 60, eye: { of: 'rig', from: [-160, 130, 40], to: [0, 0, 14] } },
  'wave-high': { ...wave(60), eye: { from: [-2500, -500, 1200], to: [1500, -2200, 0] } },
};

const HELPER = `(cfg) => {
  const o = window.orbitSketch, c = o.core, RE = 6371000;
  if (!o.gulf) {
    Object.defineProperty(o.state, 'debt', { get: () => 0, set: () => {}, configurable: true });   // the flight stands still but for what is asked of it
    for (const id of ['hud', 'status', 'tour-caption', 'help', 'say', 'buttons']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; }
    const e = document.createElement('style'); e.textContent = 'body > :not(canvas), body > * :not(canvas) { visibility: hidden !important; } canvas { visibility: visible !important; }'; document.head.append(e);
    const D = Math.PI / 180, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const axes = (la, lo) => { la *= D; lo *= D; const up = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)], east = [-Math.sin(lo), Math.cos(lo), 0]; return { up, east, north: [up[1] * east[2] - up[2] * east[1], up[2] * east[0] - up[0] * east[2], up[0] * east[1] - up[1] * east[0]] }; };
    const site = axes(32.91569901, -97.02600098), gulf = axes(28.79, -94.53), toSite = (v) => [dot(v, site.east), dot(v, site.north), dot(v, site.up)];
    // a place so many m east and north of the platform, and up, or of the craft along the level there, site frame
    // of: 'rig': so many m along the way to the shore from the platform's middle, to the right of that, and up
    const place = (p, of) => {
      if (of === 'rig') { const w = 320 * D; p = [p[0] * Math.sin(w) + p[1] * Math.cos(w), p[0] * Math.cos(w) - p[1] * Math.sin(w), p[2]]; }
      const s = c.s, craft = [s.siteE, s.siteN, s.siteU];
      if (of === 'craft') { const e0 = [0, 1, 2].map((i) => site.east[i] * craft[0] + site.north[i] * craft[1] + site.up[i] * (craft[2] + RE)), r = Math.hypot(...e0), lat = Math.asin(e0[2] / r) / D, lon = Math.atan2(e0[1], e0[0]) / D, a = axes(lat, lon);
        return craft.map((v, i) => v + p[0] * toSite(a.east)[i] + p[1] * toSite(a.north)[i] + p[2] * toSite(a.up)[i]); }
      const h = Math.sqrt(RE * RE - p[0] * p[0] - p[1] * p[1]), n = [0, 1, 2].map((i) => (gulf.up[i] * h + gulf.east[i] * p[0] + gulf.north[i] * p[1]) / RE), at = toSite(n.map((v) => v * (RE + p[2])));
      return [at[0], at[1], at[2] - RE];
    };
    const upAt = (p) => { const e = [p[0], p[1], p[2] + RE], n = Math.hypot(...e); return e.map((v) => v / n); };
    o.gulf = { place, upAt, eye: null,
      high(h) { const read = c.read.bind(c); c.read = () => { const s = read(), u = upAt([s.siteE, s.siteN, s.siteU]), by = h - s.alt; Object.assign(s, { siteE: s.siteE + u[0] * by, siteN: s.siteN + u[1] * by, siteU: s.siteU + u[2] * by, alt: h }); return s; }; c.read(); } };
    // the last word on where the eye is
    const f = o.features || null, sea = o.ctx.sea;
    if (sea) { const was = sea.pose.bind(sea); sea.pose = (ctx, base, a) => { const g = o.gulf.eye; if (!g) return was(ctx, base, a); const eye = place(g.from, g.of), target = place(g.to, g.of); return { eye, target, up: upAt(eye), ...(g.fov ? { fov: g.fov } : {}) }; }; }
  }
  if (cfg.do) new Function('high', 'o', 'c', 'gulf', cfg.do)((h) => o.gulf.high(h), o, c, o.gulf);
  if (cfg.step > 0) c.step(Math.round(cfg.step * 50)); else c.read();
  o.gulf.eye = cfg.eye || null;
  o.state.view = Math.max(0, o.ctx.VIEWS.indexOf(cfg.view || 'chase'));
  o.state.heading = null; o.state.cut = true;
  const L = cfg.look || [0, 0.13, 58];
  Object.assign(o.ctx.input.look, { az: L[0], el: L[1], dist: L[2] });
}`;
const settle = '(n) => new Promise((done) => { let left = n; const tick = () => { if (--left > 0) requestAnimationFrame(tick); else { const gl = window.orbitSketch.renderer.getContext(), px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); done(true); } }; requestAnimationFrame(tick); })';

async function open(browser, cfg) {
  const p = await browser.newPage({ viewport: { width: W, height: H } }), errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall/.test(m.text())) errs.push(m.text().slice(0, 2500)); });
  await p.goto(`${pathToFileURL(page0).href}?q=${cfg.q || q}&res=fixed&scene=${cfg.scene || 'gulf'}&guard=off${cfg.query || ''}${extra}`, { timeout: 180000 });
  await p.waitForFunction(() => window.orbitSketch || /^Failed/.test((document.querySelector('#status') || {}).textContent || ''), null, { timeout: 180000 });
  const st = await p.$eval('#status', (e) => e.textContent);
  if (/^Failed/.test(st)) throw new Error(st);
  return { p, errs };
}

async function main() {
  if (process.argv.includes('--list')) { for (const [n, c] of Object.entries(SHOTS)) console.log(n.padEnd(14), JSON.stringify(c)); return; }
  let chromium;
  try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ARGS }), t0 = Date.now(), film = opt('film', '');
  if (film) {
    const cfg = SHOTS[film], fps = Number(opt('fps', 15)), n = Math.round(Number(opt('secs', 4)) * fps);
    const part = async (k) => {   // so many pages, each a share of the frames
      const { p, errs } = await open(browser, cfg);
      for (let i = k, first = true; i < n; i += par, first = false) {
        const along = cfg.eye2 ? { eye: { ...cfg.eye, from: cfg.eye.from.map((v, j) => v + (cfg.eye2.from[j] - v) * (i / (n - 1))), to: cfg.eye.to.map((v, j) => v + (cfg.eye2.to[j] - v) * (i / (n - 1))) } } : {};
        await p.evaluate(`(${HELPER})(${JSON.stringify({ ...cfg, ...along, do: first ? cfg.do : '', step: first ? (cfg.at || 0) + i / fps : par / fps })})`);
        await p.evaluate(`(${settle})(${first ? 4 : 2})`);
        writeFileSync(join(out, `${film}-${String(i).padStart(4, '0')}.png`), await p.screenshot({ timeout: 120000 }));
      }
      if (errs.length) console.log(`  ! ${[...new Set(errs)].slice(0, 3).join(' | ')}`);
    };
    await Promise.all(Array.from({ length: par }, (_, k) => part(k)));
    console.log(`${n} frames, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  } else {
    const queue = Object.keys(SHOTS).filter((n) => !only || only.some((x) => (x.endsWith('*') ? n.startsWith(x.slice(0, -1)) : x === n)));
    await Promise.all(Array.from({ length: Math.min(par, queue.length) }, async () => {
      for (let name; (name = queue.shift());) {
        const t = Date.now();
        try {
          const { p, errs } = await open(browser, SHOTS[name]);
          await p.evaluate(`(${HELPER})(${JSON.stringify({ ...SHOTS[name], step: SHOTS[name].at || 0 })})`);
          await p.evaluate(`(${settle})(4)`);
          writeFileSync(join(out, `${name}.png`), await p.screenshot({ timeout: 120000 }));
          console.log(`${name} ${((Date.now() - t) / 1000).toFixed(1)} s${errs.length ? `  ! ${[...new Set(errs)].slice(0, 3).join(' | ')}` : ''}`);
          await p.close();
        } catch (e) { console.log(`${name} FAILED ${e.message.slice(0, 900)}`); }
      }
    }));
  }
  await browser.close();
}
main();
