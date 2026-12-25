// Flies the lap of the open Ring on the page itself, by the pilot's controls alone, and photographs it on the way.
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
const opt = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const page0 = resolve(opt('page')), out = resolve(opt('out')), q = opt('q', 'high'), W = Number(opt('w', 1280)), H = Number(opt('h', 720)), dpr = Number(opt('dpr', 1));
const stops = opt('stops', '300,900,3000,5400,9000,14500,17000,24000,29500').split(',').map(Number), extra = opt('extra', ''), show = process.argv.includes('--hud');
const { chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: dpr });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto(`${pathToFileURL(page0).href}?q=${q}&res=fixed&world=open&scene=deck${extra}`, { timeout: 180000 });
await p.waitForFunction(() => window.orbitSketch, null, { timeout: 180000 });
await p.evaluate((show) => {
  const o = window.orbitSketch, c = o.core, m = c.m;
  Object.defineProperty(o.state, 'debt', { get: () => 0, set: () => {}, configurable: true });
  if (!show) for (const id of ['hud', 'status', 'tour-caption', 'help', 'buttons', 'touch']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], D = Math.PI / 180, R = 5000;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const L = (window.lap = { leg: 'turn', way: 0, was: null, trim: 0, n: 0, log: [] });
  window.floor = () => {   // the craft's attitude over the floor, from what the page is given
    const s = c.s, rel = [s.siteE - s.ringE, s.siteN - s.ringN, s.siteU - s.ringU], ax = [s.ringAxE, s.ringAxN, s.ringAxU], y = dot(rel, ax), lat = rel.map((v, i) => v - ax[i] * y), rho = Math.hypot(...lat), up = lat.map((v) => -v / rho);
    const { qw: w, qx: x, qy: yy, qz: z } = s, fwd = [1 - 2 * (yy * yy + z * z), 2 * (x * yy + w * z), 2 * (x * z - w * yy)], right = [2 * (x * yy - w * z), 1 - 2 * (x * x + z * z), 2 * (yy * z + w * x)], down = [2 * (x * z + w * yy), 2 * (yy * z - w * x), 1 - 2 * (x * x + yy * yy)];
    return { pitch: Math.asin(clamp(dot(fwd, up), -1, 1)), roll: Math.atan2(-dot(right, up), -dot(down, up)) };
  };
  // the pilot: test_ring_air.cpp's once_round_on_the_wings, by the stick
  window.fly = (until) => {
    for (let k = 0; k < 60000; k++) {
      c.read(); const d = c.deck, s = c.s, f = window.floor();
      if (s.crashed) return 'crashed';
      if (L.leg === 'turn' && L.n % 100 === 0) L.log.push([L.n, +d.height.toFixed(1), +d.heading.toFixed(0), +d.vertical.toFixed(1), d.onDeck, +s.throttle.toFixed(2), +d.nozzle.toFixed(0), s.sas]);
      const v = -d.along, h = d.height, climb = d.vertical, cc = d.c, cd = d.across;
      if (L.was === null) L.was = d.sectorS;
      let step = d.sectorS - L.was; if (step > Math.PI * R) step -= 2 * Math.PI * R; if (step < -Math.PI * R) step += 2 * Math.PI * R; L.way -= step; L.was = d.sectorS;
      const left = 2 * Math.PI * R - L.way;
      let pitch = 0, thr = 0, brake = 0, bank = 0, pedal = 0, gear = 1;
      if (L.leg === 'turn') {   // the pad's craft lies nose spinward: taxied round is a long way; the hold turns it
        if (L.n === 0) m._oc_sas(5); const head = Math.abs(d.heading);
        if (L.n < 200) m._oc_controls(0, 0, 0, 0.75, 0, 0, 0, 1, 0); else if (!L.turned && head < 176) m._oc_controls(0, 0, head > 165 ? 0.3 : 1, 0.5, 0, 0, 0, 1, 0); else { L.turned = 1; m._oc_controls(0, 0, 0, 0, 0, 0, 0, 1, 1); }
        L.n++; if (L.turned && d.onDeck > 0.5 && L.n > 600) { L.leg = 'roll'; m._oc_sas(0); L.way = 0; }
        m._oc_step(1); continue;
      }
      if (L.leg === 'roll') { thr = 0.5; pitch = v > 78 ? 6 * D : 0; pedal = clamp(0.02 * cc + 0.1 * cd, -1, 1); if (d.onDeck < 0.5 && h > 5) L.leg = 'round'; }
      else if (L.leg === 'round' || L.leg === 'down') {
        const want = L.leg === 'down' ? -clamp(0.25 + 0.2 * (h - 4.5), 0.25, 2) : clamp(0.2 * ((left < 1500 ? 12 : 28) - h), -2, 3);
        L.trim = clamp(L.trim + (want - climb) * (L.leg === 'down' ? 0.0003 : 0.00008), -0.05, 0.14);
        pitch = clamp(0.05 + L.trim + (L.leg === 'down' ? 0.03 : 0.02) * (want - climb), -0.05, 0.125);
        thr = L.leg === 'down' && h < 6 ? 0 : clamp(0.025 + 0.02 * ((left < 2500 ? 82 : 100) - v), 0, 0.4);
        const pull = (0.0443 * (R - h) - v) ** 2 / (R - h); bank = -Math.atan2(clamp(-0.08 * cc - 0.45 * cd, -1.2, 1.2), pull); gear = h < 6 || left < 4000 ? 1 : 0;
        if (left < 150) L.leg = 'down'; if (L.leg === 'down' && d.onDeck > 0.5) L.leg = 'stop';
      } else { brake = f.pitch < 0.03 ? 1 : 0; pedal = clamp(0.02 * cc + 0.1 * cd, -1, 1); if (v < 0.02) return 'stopped'; }
      m._oc_controls(clamp((pitch - f.pitch) * 12, -1, 1), L.leg === 'round' || L.leg === 'down' ? clamp((bank - f.roll) * 4, -1, 1) : 0, pedal, thr, 0, 0, 0, gear, brake);
      m._oc_step(1);
      if (L.leg !== 'turn' && L.way >= until) return L.leg;
    }
    return 'too long';
  };
}, show);
const settle = (n) => p.evaluate((n) => new Promise((done) => { let left = n; const tick = () => (--left > 0 ? requestAnimationFrame(tick) : done()); requestAnimationFrame(tick); }), n);
for (const at of stops) {
  const t = Date.now(), leg = await p.evaluate((at) => window.fly(at), at);
  const s = await p.evaluate(() => { const c = window.orbitSketch.core; c.read(); const f = window.floor(); return { way: window.lap.way, h: c.deck.height, v: -c.deck.along, c: c.deck.c, pitch: f.pitch * 57.3, roll: f.roll * 57.3, on: c.deck.onDeck, g: c.s.g, law: c.s.airLaw, sas: c.s.sas }; });
  const look = opt('look', ''); if (look) await p.evaluate((l) => Object.assign(window.orbitSketch.ctx.input.look, { az: l[0], el: l[1], dist: l[2] }), look.split(',').map(Number));
  await settle(3); await settle(3);
  writeFileSync(join(out, `lap-${String(at).padStart(5, '0')}.png`), await p.screenshot({ timeout: 180000 }));
  console.log(`${at} m: ${leg}; way ${s.way.toFixed(0)}, ${s.h.toFixed(1)} m up at ${s.v.toFixed(1)} m/s, c ${s.c.toFixed(1)}, pitch ${s.pitch.toFixed(1)}, roll ${s.roll.toFixed(1)}, ${s.g.toFixed(2)} g; ${((Date.now() - t) / 1000).toFixed(0)} s`);
  if (process.argv.includes('--log')) console.log(JSON.stringify(await p.evaluate(() => [window.lap.log, window.orbitSketch.core.dock])));
  if (leg === 'crashed' || leg === 'too long') break;
}
if (errs.length) console.log('ERRORS', [...new Set(errs)].slice(0, 4).join(' | '));
await browser.close();
