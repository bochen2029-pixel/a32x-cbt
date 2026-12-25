// The looking tool: opens the built page in Chromium, drawn in software, puts the craft at each of the places
// below (seconds into the crew's own flight, or anywhere over the globe at any date, which sets the Sun), points
// the chase camera and saves a picture. For judging the Earth and the sky by eye, before and after a change. MIT.
//
//   node tools/look.mjs --out <folder> [--page <index.html>] [--only a,b,land-*] [--q medium] [--w 1280] [--h 720]
//                       [--par 2] [--extra '&...'] [--do '<JavaScript run in the page before the picture>'] [--list]
//
// Anywhere but on the crew's flight the core's readouts are overwritten after each step, in the page only: the
// flight itself stands still. Playwright and its Chromium must be installed (npm root -g). Pictures are not committed.

import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const opt = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const page0 = resolve(opt('page', join(here, '..', '..', 'build-web', 'index.html'))), out = resolve(opt('out', 'look'));
const q = opt('q', 'medium'), W = Number(opt('w', 1280)), H = Number(opt('h', 720)), par = Number(opt('par', 2));
const only = opt('only', '') ? opt('only', '').split(',') : null, extra = opt('extra', ''), first = opt('do', '');
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

// date: UTC; at: seconds of the crew's real flight; place: anywhere (lat, lon, alt m, hdg deg, pitch deg)
export const SHOTS = {
  // the crew's own flight, at the default date (one in the afternoon) or another
  'runway-noon': { date: '2026-11-12T19:00Z', at: 1, look: [0.5, 0.1, 60] },
  'runway-ahead': { date: '2026-11-12T19:00Z', at: 1, look: [0, 0.06, 60] },
  'runway-dusk': { date: '2026-11-12T23:36Z', at: 1, look: [0.9, 0.08, 60] },
  'runway-night': { date: '2026-11-13T02:30Z', at: 1, look: [0.5, 0.12, 60] },
  'runway-dawn': { date: '2026-11-13T12:50Z', at: 1, look: [-1.2, 0.08, 60] },
  '300m': { at: 53, look: [0.5, 0.16, 70] },
  '1km': { at: 63, look: [0.35, 0.3, 70] },
  '3km': { at: 78, look: [0.35, 0.22, 70] },
  '3km-down': { at: 78, look: [0.35, 0.8, 90] },
  '10km': { at: 110, look: [0.35, 0.18, 70] },
  '10km-down': { at: 110, look: [0.6, 0.7, 90] },
  '10km-night': { date: '2026-11-13T02:30Z', at: 110, look: [2.4, 0.3, 70] },
  '30km': { at: 172, look: [0.3, 0.2, 75] },
  '30km-down': { at: 172, look: [0.5, 0.75, 90] },
  '124km': { at: 330, look: [0.25, 0.22, 75] },
  '124km-down': { at: 330, look: [0.25, 0.8, 75] },
  // anywhere: the sky's date sets the Sun; look az 0 is behind the heading
  'land-sahara': { date: '2026-11-12T09:30Z', place: [24.5, 28.5, 5e5, 70], look: [0, 0.34, 70] },
  'land-himalaya': { date: '2026-11-12T04:00Z', place: [25.5, 82, 5e5, 40], look: [0, 0.34, 70] },
  'land-texas': { date: '2026-11-12T19:00Z', place: [30.5, -100, 5e5, 40], look: [0, 0.5, 70] },
  'land-usdown': { date: '2026-11-12T18:00Z', place: [33, -97, 5e5, 90], look: [0, 1.2, 70] },
  'land-europe': { date: '2026-07-01T11:00Z', place: [41, 8, 5e5, 40], look: [0, 0.38, 70] },
  'sea-glint': { date: '2026-11-12T19:40Z', place: [16, -62, 5e5, 238], look: [0, 0.5, 70] },
  'cyclone': { date: '2026-11-12T03:30Z', place: [13.5, 131, 5e5, 45], look: [0, 0.7, 70] },
  'low-pacific': { date: '2026-11-12T21:00Z', place: [40, -150, 5e5, 30], look: [0, 0.6, 70] },
  'andes': { date: '2026-11-12T20:30Z', place: [-22, -73, 5e5, 100], look: [0, 0.5, 70] },
  'alps-low': { date: '2026-11-12T15:20Z', place: [44, 6, 3e5, 40], look: [0, 0.6, 70] },
  'sea-bahamas': { date: '2026-11-12T17:00Z', place: [21, -78, 5e5, 20], look: [0, 0.6, 70] },
  'sea-pacific': { date: '2026-11-12T20:00Z', place: [28, -140, 5e5, 90], look: [0, 0.36, 70] },
  'atlantic-storm': { date: '2026-11-12T14:00Z', place: [40, -35, 5e5, 40], look: [0, 0.45, 70] },
  'terminator': { date: '2026-11-12T23:00Z', place: [28, -88, 5e5, 330], look: [0, 0.42, 70] },
  'terminator-down': { date: '2026-11-12T23:10Z', place: [20, -82, 5e5, 300], look: [0, 0.8, 70] },
  'night-us': { date: '2026-11-13T03:00Z', place: [31, -92, 5e5, 35], look: [0, 0.38, 70] },
  'night-europe': { date: '2026-11-13T22:00Z', place: [38, 6, 5e5, 30], look: [0, 0.38, 70] },
  'night-asia': { date: '2026-11-13T14:00Z', place: [28, 112, 5e5, 45], look: [0, 0.38, 70] },
  'night-nile': { date: '2026-11-13T20:00Z', place: [24, 30, 5e5, 10], look: [0, 0.45, 70] },
  'aurora': { date: '2026-11-13T05:00Z', place: [45, -88, 5e5, 5], look: [0, 0.3, 70] },
  'aurora-south': { date: '2026-11-13T16:00Z', place: [-40, 130, 5e5, 175], look: [0, 0.3, 70] },
  'sunrise-1': { date: '2026-11-13T12:12Z', place: [28, -107, 5e5, 100], look: [0, 0.32, 70] },
  'sunrise-2': { date: '2026-11-13T12:21Z', place: [28, -107, 5e5, 100], look: [0, 0.32, 70] },
  'sunrise-3': { date: '2026-11-13T12:30Z', place: [28, -107, 5e5, 100], look: [0, 0.32, 70] },
  'entry-80km': { date: '2026-11-12T20:30Z', place: [28, -128, 8e4, 75], look: [0, 0.2, 70] },
  'entry-50km': { date: '2026-11-12T20:30Z', place: [31, -112, 5e4, 80], look: [0, 0.22, 70] },
  'desc-20km': { date: '2026-11-12T20:30Z', place: [33.3, -98.2, 2e4, 100], look: [0, 0.3, 70] },
  'desc-6km': { date: '2026-11-12T20:30Z', place: [33.25, -97.3, 6e3, 120], look: [0, 0.24, 70] },
  'final-long': { date: '2026-11-12T20:30Z', place: [33.04, -97.026, 760, 180, -3], look: [0, 0.1, 70] },
  'final-short': { date: '2026-11-12T20:30Z', place: [32.945, -97.026, 180, 180, -3], look: [0, 0.1, 70] },
  'suburbs-150m': { date: '2026-11-12T20:30Z', place: [32.99, -97.05, 150, 200, -2], look: [0.4, 0.12, 70] },
  'suburbs-500m': { date: '2026-11-12T20:30Z', place: [33.0, -97.05, 500, 180, -2], look: [0.4, 0.3, 70] },
  'final-night': { date: '2026-11-13T02:30Z', place: [33.04, -97.026, 760, 180, -3], look: [0, 0.1, 70] },
  'dallas-night-3km': { date: '2026-11-13T02:30Z', place: [32.95, -97.1, 3000, 130], look: [0, 0.3, 70] },
  'dallas-3km': { date: '2026-11-12T20:30Z', place: [32.95, -97.1, 3000, 130], look: [0, 0.3, 70] },
  'dallas-night-30km': { date: '2026-11-13T02:30Z', place: [32.4, -97.4, 30000, 25], look: [0, 0.5, 70] },
  'sky-night': { date: '2026-11-13T06:00Z', place: [28, -88, 5e5, 90], look: [0, -0.25, 70] },
  'dusk-10km': { date: '2026-11-12T23:36Z', place: [32.7, -97.3, 10000, 250], look: [0, 0.1, 70] },
  'dusk-3km': { date: '2026-11-12T23:25Z', place: [32.7, -97.3, 3000, 250], look: [0, 0.12, 70] },
  'above-clouds': { date: '2026-11-12T20:30Z', place: [32.4, -97.6, 4200, 60], look: [0, 0.15, 70] },
  'under-clouds': { date: '2026-11-12T20:30Z', place: [32.4, -97.6, 900, 60], look: [0, 0.05, 70] },
};

const INIT = `(cfg) => {
  const o = window.orbitSketch, c = o.core, s = c.s;
  const pin = (obj) => { Object.defineProperty(obj, 'debt', { get: () => 0, set: () => {}, configurable: true }); };
  pin(o.state);
  const D = Math.PI / 180, RE = 6371000, LA = 32.91569901, LO = -97.02600098;
  const axes = (la, lo) => { la *= D; lo *= D; const up = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)], east = [-Math.sin(lo), Math.cos(lo), 0];
    return { up, east, north: [up[1] * east[2] - up[2] * east[1], up[2] * east[0] - up[0] * east[2], up[0] * east[1] - up[1] * east[0]] }; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const site = axes(LA, LO);
  const toSite = (v) => [dot(v, site.east), dot(v, site.north), dot(v, site.up)];
  if (cfg.place) {
    const [lat, lon, alt, hdg, pitch = 0] = cfg.place, a = axes(lat, lon);
    const r = a.up.map((x) => x * (RE + alt)), p = toSite(r); p[2] -= RE;
    const h = hdg * D, th = pitch * D;
    const lev = [0, 1, 2].map((i) => Math.sin(h) * a.east[i] + Math.cos(h) * a.north[i]);
    const fwd = [0, 1, 2].map((i) => Math.cos(th) * lev[i] + Math.sin(th) * a.up[i]);
    const down = [0, 1, 2].map((i) => Math.sin(th) * lev[i] - Math.cos(th) * a.up[i]);
    const right = [down[1] * fwd[2] - down[2] * fwd[1], down[2] * fwd[0] - down[0] * fwd[2], down[0] * fwd[1] - down[1] * fwd[0]];
    const F = toSite(fwd), R = toSite(right), DN = toSite(down);
    // the quaternion of the matrix whose columns are F, R, DN
    const m00 = F[0], m01 = R[0], m02 = DN[0], m10 = F[1], m11 = R[1], m12 = DN[1], m20 = F[2], m21 = R[2], m22 = DN[2];
    const tr = m00 + m11 + m22; let w, x, y, z;
    if (tr > 0) { const S = Math.sqrt(tr + 1) * 2; w = S / 4; x = (m21 - m12) / S; y = (m02 - m20) / S; z = (m10 - m01) / S; }
    else if (m00 > m11 && m00 > m22) { const S = Math.sqrt(1 + m00 - m11 - m22) * 2; w = (m21 - m12) / S; x = S / 4; y = (m01 + m10) / S; z = (m02 + m20) / S; }
    else if (m11 > m22) { const S = Math.sqrt(1 + m11 - m00 - m22) * 2; w = (m02 - m20) / S; x = (m01 + m10) / S; y = S / 4; z = (m12 + m21) / S; }
    else { const S = Math.sqrt(1 + m22 - m00 - m11) * 2; w = (m10 - m01) / S; x = (m02 + m20) / S; y = (m12 + m21) / S; z = S / 4; }
    const over = { siteE: p[0], siteN: p[1], siteU: p[2], qw: w, qx: x, qy: y, qz: z, alt, lat, lon, hdg, onGround: 0, throttle: cfg.throttle ?? 0, tas: alt > 1e5 ? 7600 : 220, qbar: 0, gear: alt < 1000 ? 1 : 0 };
    const read = c.read.bind(c);
    c.read = () => { const st = read(); Object.assign(st, over); return st; };
    c.read();
  }
  const L = cfg.look || [0, 0.2, 70];
  o.state.view = 0;
  o.state.heading = null;
  Object.assign(o.ctx.input.look, { az: L[0], el: L[1], dist: L[2] });
  if (cfg.fov) o.ctx.camera.fov = cfg.fov;
  for (const id of ['hud', 'status', 'tour-caption', 'help']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; }
}`;
const settle = `(n) => new Promise((done) => { let left = n; const tick = () => { if (--left > 0) requestAnimationFrame(tick); else { const gl = window.orbitSketch.renderer.getContext(); const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); done(true); } }; requestAnimationFrame(tick); })`;

async function main() {
  if (process.argv.includes('--list')) {
    for (const [n, c] of Object.entries(SHOTS)) console.log(n.padEnd(18), c.place ? `over ${c.place[0]}, ${c.place[1]} at ${c.place[2] / 1000} km` : `${c.at} s into the crew's flight`, c.date || 'at the default date');
    return;
  }
  let chromium;
  try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }
  mkdirSync(out, { recursive: true });
  const names = Object.keys(SHOTS).filter((n) => !only || only.some((o) => (o.endsWith('*') ? n.startsWith(o.slice(0, -1)) : n === o)));
  const queue = [...names];
  const browser = await chromium.launch({ args: ARGS });
  const t0 = Date.now();
  const worker = async () => {
    while (queue.length) {
      const name = queue.shift(), cfg = SHOTS[name], t = Date.now();
      const p = await browser.newPage({ viewport: { width: W, height: H } });
      const errs = [];
      p.on('pageerror', (e) => errs.push(e.message));
      p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall/.test(m.text())) errs.push(m.text().slice(0, 1500)); });
      try {
        // (an `at` of any kind leaves out the page's title screen)
        const url = `${pathToFileURL(page0).href}?q=${q}&res=fixed${cfg.date ? `&date=${cfg.date}` : ''}&at=${cfg.at || 1}${extra}`;
        await p.goto(url, { timeout: 180000 });
        await p.waitForFunction(() => window.orbitSketch || /^Failed/.test((document.querySelector('#status') || {}).textContent || ''), null, { timeout: 180000 });
        const st = await p.$eval('#status', (e) => e.textContent);
        if (/^Failed/.test(st)) throw new Error(st);
        await p.evaluate(`(${INIT})(${JSON.stringify(cfg)})`);
        if (first) await p.evaluate(`(() => { const o = window.orbitSketch; ${first}; })()`);
        await p.evaluate(`(${settle})(${cfg.frames || 4})`);
        writeFileSync(join(out, `${name}.png`), await p.screenshot({ timeout: 120000 }));
        console.log(`${name} ${((Date.now() - t) / 1000).toFixed(1)} s${errs.length ? `  ! ${[...new Set(errs)].slice(0, 3).join(' | ')}` : ''}`);
      } catch (e) { console.log(`${name} FAILED ${e.message.slice(0, 600)} ${[...new Set(errs)].slice(0, 3).join(' | ')}`); }
      await p.close();
    }
  };
  await Promise.all(Array.from({ length: par }, worker));
  await browser.close();
  console.log(`${names.length} shots, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
main();
