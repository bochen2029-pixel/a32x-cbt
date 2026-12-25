// Flies the page by real key presses, as a person does, and photographs it.
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
export const opt = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
export async function open(extra = '&scene=deck', { q = 'low', w = 960, h = 540 } = {}) {
  const { chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'));
  const out = resolve(opt('out', 'keys')); mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await browser.newPage({ viewport: { width: w, height: h } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  await p.goto(`${pathToFileURL(resolve(opt('page'))).href}?q=${q}&res=fixed&world=open${extra}`, { timeout: 180000 });
  await p.waitForFunction(() => window.orbitSketch, null, { timeout: 180000 });
  const read = () => p.evaluate(() => {
    const o = window.orbitSketch, c = o.core, s = c.s, d = c.deck, ra = c.ringAir, cam = o.ctx.cam, D = 57.29578;
    const v = o.ctx.camera, f = o.ctx.rel ? null : null;
    // where the nose, 60 m ahead of the craft, is on the screen beside the craft itself
    const at = (p) => { const r = o.ctx.rel(p), q = v.position.clone().set(r[0], r[1], r[2]); q.project(v); return [((q.x + 1) / 2) * innerWidth, ((1 - q.y) / 2) * innerHeight].map(Math.round); };
    const P = o.ctx.P, a = o.ctx.axes; const plus = (k, w) => P.map((x, i) => x + w[i] * k);
    return { t: +s.t.toFixed(1), auto: s.auto, sas: s.sas, on: d.onDeck, h: +d.height.toFixed(1), along: +d.along.toFixed(1), across: +d.across.toFixed(1), up: +d.vertical.toFixed(2), s: +d.s.toFixed(0), c: +d.c.toFixed(1), head: +d.heading.toFixed(0), pitch: +(ra.pitch ?? 0).toFixed(1), bank: +(ra.bank ?? 0).toFixed(1), thr: +s.throttle.toFixed(2), crashed: s.crashed, craft: at(P), nose: at(plus(12, a.fwd)), right: at(plus(9, a.right)), az: +o.ctx.input.look.az.toFixed(2), line: document.getElementById('statusline').textContent, hint: document.getElementById('hint').textContent, warp: o.state.warp };
  });
  const until = async (test, most = 60000) => { const t0 = Date.now(); for (;;) { const r = await read(); if (test(r) || r.crashed || Date.now() - t0 > most) return r; await p.waitForTimeout(40); } };
  const shot = async (name) => writeFileSync(join(out, `${name}.png`), await p.screenshot({ timeout: 180000 }));
  return { p, browser, read, until, shot, errs };
}
