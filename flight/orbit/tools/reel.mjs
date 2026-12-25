#!/usr/bin/env node
// reel.mjs: the page as it moves. A picture drawn in software takes a second or more, so a camera looked at live there is
// not the camera anybody will see; here the page is given a clock of its own, so many frames a second whatever they cost,
// and runs by itself on that: its flight, its glides, its words. Every so many of those frames is kept. MIT.
//
//   node flight/orbit/tools/reel.mjs --out <folder> [--query 'scene=runway'] [--from 0 --to 36] [--every 1] [--fps 25] [--w 640 --h 360]
//        [--q medium] [--hud] [--do '<JavaScript in the page, before the first frame>'] [--film] [--page <index.html>]
//
// from, to: s of the page's time; every: s between the pictures kept. Writes <out>/<seconds>.png and <out>/strip.png; with
// --film (and ffmpeg on the machine) keeps every frame, and makes <out>/reel.mp4 of them. Playwright must be installed. Not committed.

import { execFileSync, execSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const opt = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; }, has = (n) => process.argv.includes(`--${n}`);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }
const out = resolve(opt('out', 'reel')), fps = Number(opt('fps', 25)), from = Number(opt('from', 0)), to = Number(opt('to', 10)), film = has('film'), every = film ? 1 / fps : Number(opt('every', 1));
mkdirSync(out, { recursive: true });
for (const f of readdirSync(out)) if (/^\d.*\.png$/.test(f)) rmSync(join(out, f));

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const big = { width: Number(opt('w', 640)), height: Number(opt('h', 360)) }, p = await browser.newPage({ viewport: big });
p.setDefaultTimeout(600000);
p.on('pageerror', (e) => console.log(`! ${e.message.slice(0, 400)}`));
await p.addInitScript((step) => {   // a frame is drawn when it is asked for, and is `step` ms after the one before
  const raf = window.requestAnimationFrame.bind(window);
  let t = 0, waiting = [], left = Infinity, done = null;
  performance.now = () => t;
  window.requestAnimationFrame = (f) => { waiting.push(f); return waiting.length; };
  const tick = () => { if (left > 0 && waiting.length) { left--; t += step; const now = waiting; waiting = []; for (const f of now) f(t); if (left === 0 && done) { done(); done = null; } } raf(tick); };
  raf(tick);
  window.reel = { run: (n) => new Promise((ok) => { left = n; done = ok; }), hold: () => { left = 0; }, time: () => t };
}, 1000 / fps);
await p.goto(`${pathToFileURL(resolve(opt('page', join(here, '..', 'build-web', 'index.html')))).href}?q=${opt('q', 'medium')}&res=fixed${opt('query', '') ? `&${opt('query', '')}` : ''}`);
await p.waitForFunction(() => window.orbitSketch, null, { polling: 100 });
await p.evaluate(({ hud, first }) => {
  window.reel.hold();
  if (!hud) { const e = document.createElement('style'); e.textContent = 'body > :not(canvas), body > * :not(canvas) { visibility: hidden !important; } #hud canvas { visibility: hidden !important; }'; document.head.append(e); }
  if (first) new Function('o', first)(window.orbitSketch);
}, { hud: has('hud'), first: opt('do', '') });
const t0 = await p.evaluate(() => window.reel.time() / 1000), kept = [];
let at = 0;
for (let due = from; due <= to + 1e-6; due += every) {
  const n = Math.round((due - at) * fps);
  if (n > 0) {
    if (n > 3) { await p.setViewportSize({ width: 160, height: 90 }); await p.evaluate((k) => window.reel.run(k), n - 2); await p.setViewportSize(big); await p.evaluate(() => window.reel.run(2)); } else await p.evaluate((k) => window.reel.run(k), n);
  } else if (at === 0) await p.evaluate(() => window.reel.run(2));
  at = due;
  const file = join(out, `${due.toFixed(2).padStart(6, '0')}.png`);
  await p.evaluate(() => new Promise((ok) => { const gl = window.orbitSketch.renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); ok(); }));
  writeFileSync(file, await p.screenshot({ type: 'png', timeout: 600000 }));
  kept.push([file, await p.evaluate(() => { const o = window.orbitSketch, s = o.core.s; return `t ${s.t.toFixed(1)}  fov ${o.ctx.camera.fov.toFixed(0)}  ${(s.tas).toFixed(0)} m/s`; })]);
  if (!film) console.log(`${due.toFixed(1)} s: ${kept.at(-1)[1]}`);
}
console.log(`from ${t0.toFixed(1)} s of the page's own time`);
if (film) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-pattern_type', 'glob', '-i', join(out, '*.png'), '-c:v', 'libx264', '-crf', '17', '-pix_fmt', 'yuv420p', join(out, 'reel.mp4')], { stdio: 'inherit' });
else {
  const across = 5, w = 384, h = Math.round((w * big.height) / big.width), s = await browser.newPage({ viewport: { width: across * (w + 6) + 6, height: Math.ceil(kept.length / across) * (h + 20) + 6 } }), { readFileSync } = await import('node:fs');
  await s.setContent(`<style>body{margin:6px 0 0 6px;background:#0b0d11;color:#aeb8c4;font:12px/18px system-ui;display:grid;grid-template-columns:repeat(${across},${w}px);gap:2px 6px}img{width:${w}px;height:${h}px;display:block}</style>${kept.map(([f, t]) => `<div><img src="data:image/png;base64,${readFileSync(f).toString('base64')}">${t}</div>`).join('')}`);
  await s.screenshot({ path: join(out, 'strip.png') });
}
await browser.close();
