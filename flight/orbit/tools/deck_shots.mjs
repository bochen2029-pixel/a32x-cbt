#!/usr/bin/env node
// deck_shots.mjs: the Ring's flight deck photographed: the craft where a landing has it (on final, in the hover, down
// on its pad), the eye anywhere over the deck, the hour of the Ring's turn as asked. For judging the deck by eye, and
// for what a frame of it costs. The page is not touched: the core is flown to the place, held still there, and the eye
// is moved between the frame's own camera and the drawing, as the deck's chase view does it (deck-view.js). MIT.
//
//   NODE_PATH=$(npm root -g) node flight/orbit/tools/deck_shots.mjs --out <folder> [--world open|roofed|both]
//        [--tier low|medium|high|ultra] [--hour day|dusk|night|dark|<degrees>] [--only name,group*] [--w 1280 --h 720]
//        [--scale 1] [--page <index.html>] [--at 's=60,c=-20,h=3,to=0:0:4,fov=50,when=pad'] [--time] [--list]
//
// Hours: day, the Sun up over the deck; dusk, its last light along it; night, the wheel between the deck and the Sun;
// dark, that and the Ring in the Earth's shadow; a number, the Sun's angle round from overhead, spinward positive.
// Prints for each picture the draw calls and the triangles, and with --time the milliseconds a frame takes here (drawn
// in software: only one picture against another means anything).

import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const here = dirname(fileURLToPath(import.meta.url));

// Places are s: metres along the deck from its middle, spinward; c: across, along the Ring's axis; h: over the floor. A
// landing comes from spinward, so the eye behind it stands at the greater s. `pad` in a place counts s from the pad the craft is for;
// `craft`, from the craft itself, h too.
// when: where the landing is: a test of the readouts to run to (k the deck's), or 'pad', down and at rest.
const HEIGHT = (h) => `k.phase >= 4 && k.height < ${h}`;
export const SHOTS = {
  far200: { when: HEIGHT(200), eye: { from: 'craft', s: 78, c: 8, h: 18 }, to: { from: 'pad', s: 0, c: 0, h: 0 }, fov: 55, about: 'behind the craft, 200 m up' },
  at60: { when: HEIGHT(60), eye: { from: 'craft', s: 62, c: 20, h: 12 }, to: { from: 'pad', s: 0, c: 0, h: 14 }, fov: 55, about: 'behind it, 60 m up' },
  at20: { when: HEIGHT(20), eye: { from: 'pad', s: 48, c: 36, h: 6 }, to: { from: 'craft', s: 0, c: 0, h: -5 }, fov: 55, about: 'by the pad, the craft 20 m up' },
  edge: { when: HEIGHT(12), eye: { from: 'pad', s: 26, c: -40, h: 1.9 }, to: { from: 'craft', s: 0, c: 0, h: -1 }, fov: 60, about: 'from the pad\'s edge, a person\'s height up, as it comes down' },
  rest: { when: 'pad', eye: { from: 'pad', s: 42, c: 30, h: 7 }, to: { from: 'pad', s: 0, c: 0, h: 3 }, fov: 50, about: 'at rest, near' },
  low: { when: 'pad', eye: { from: 'pad', s: 30, c: -26, h: 2.6 }, to: { from: 'pad', s: -4, c: 2, h: 4 }, fov: 58, about: 'at rest, low, looking over the deck behind it' },
  feet: { when: 'pad', eye: { from: 'pad', s: 7, c: 6, h: 2 }, to: { from: 'pad', s: -1, c: -1, h: 0.6 }, fov: 60, about: 'two metres high, beside the gear' },
  walk: { when: 'pad', eye: { from: 'pad', s: -34, c: 44, h: 1.7 }, to: { from: 'pad', s: 0, c: 0, h: 4 }, fov: 60, about: 'on foot, by the pad' },
  plates: { when: 'pad', eye: { from: 'pad', s: 52, c: 12, h: 2 }, to: { from: 'pad', s: 58, c: 16, h: 0 }, fov: 60, about: 'the plating under one\'s feet' },
  cockpit: { when: 'pad', view: 'cockpit', about: 'from the cockpit, on the pad' },
  hub: { when: 'pad', eye: { from: 'deck', s: 0, c: 0, h: 4700 }, to: { from: 'deck', s: 0, c: 0, h: 0 }, fov: 22, up: 'spin', about: 'from the hub\'s height, straight down' },
  over: { when: 'pad', eye: { from: 'deck', s: 700, c: 330, h: 260 }, to: { from: 'deck', s: -150, c: -60, h: 0 }, fov: 55, about: 'the whole deck, from over its spinward end' },
  wall: { when: 'pad', eye: { from: 'pad', s: 60, c: 120, h: 12 }, to: { from: 'pad', s: -120, c: -480, h: 40 }, fov: 60, about: 'across the deck to a side wall' },
  back: { when: 'pad', eye: { from: 'pad', s: -90, c: -40, h: 9 }, to: { from: 'pad', s: 60, c: 10, h: 10 }, fov: 60, about: 'from behind the pad, spinward' },
};
const HOURS = { day: 20, dusk: 76, night: 150, dark: 180 };   // degrees round from overhead

const HELPER = `window.shots = {
  state: null,
  still() {
    const o = window.orbitSketch;
    if (o.state.stillNow) return;
    Object.defineProperty(o.state, 'debt', { get: () => 0, set: () => {}, configurable: true });
    Object.defineProperty(o.state, 'stillNow', { value: true });
  },
  until(test, chunk = 10, limit = 6e6) {
    const c = window.orbitSketch.core, f = new Function('s', 'k', 'l', 'return (' + test + ');');
    for (let n = 0; !f(c.s, c.deck || {}, c.autoland || {}); n += chunk) {
      if (c.s.crashed > 0) throw new Error('the craft crashed waiting for ' + test);
      if (n >= limit) throw new Error('not reached: ' + test);
      c.step(chunk);
    }
  },
  axes(s) {
    const x = [s.ringRefE, s.ringRefN, s.ringRefU], y = [s.ringAxE, s.ringAxN, s.ringAxU];
    return { x, y, z: [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], o: [s.ringE, s.ringN, s.ringU] };
  },
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  // the Sun's angle round from over the deck's middle, degrees, spinward positive; and whether the Earth is in its way
  sun() {
    const s = window.orbitSketch.core.s, A = this.axes(s), S = [s.sunE, s.sunN, s.sunU], x = this.dot(S, A.x), z = this.dot(S, A.z), a = Math.PI / 6;
    const up = -(Math.sin(a) * x + Math.cos(a) * z), spin = Math.cos(a) * x - Math.sin(a) * z;
    const P = [s.ringE, s.ringN, s.ringU + 6371000], along = this.dot(P, S), off = Math.sqrt(Math.max(0, this.dot(P, P) - along * along));
    return { round: Math.atan2(spin, up) * 180 / Math.PI, axial: this.dot(S, A.y), dark: along < 0 && off < 6371000 };
  },
  place(p) {   // { from, s, c, h } to the site frame
    const o = window.orbitSketch, s = o.core.s, A = this.axes(s), d = o.core.deck;
    let base = 0, c = p.c, h = p.h;
    const pad = Math.max(0, Math.round(d.pad)), padS = (pad - 1) * 400;
    if (p.from === 'pad') base = padS;
    if (p.from === 'craft') { base = d.sectorS; c += d.c; h += d.height; }
    const a = Math.PI / 6 + (base + p.s) / 5000, r = 5000 - h, q = [r * Math.sin(a), c, r * Math.cos(a)];
    return { at: [0, 1, 2].map((i) => A.o[i] + q[0] * A.x[i] + q[1] * A.y[i] + q[2] * A.z[i]), up: [0, 1, 2].map((i) => -Math.sin(a) * A.x[i] - Math.cos(a) * A.z[i]), spin: [0, 1, 2].map((i) => Math.cos(a) * A.x[i] - Math.sin(a) * A.z[i]) };
  },
  // The eye put in between the frame's own camera and its drawing: main.js hands the features the frame by Object.assign,
  // whose last word is sunSite.
  hook() {
    const o = window.orbitSketch, ctx = o.ctx, me = this, fr = ctx.frames;
    if (this.hooked) return;
    this.hooked = true;
    let sunSite = ctx.sunSite;
    Object.defineProperty(ctx, 'sunSite', { configurable: true, enumerable: true, get: () => sunSite, set(v) {
      sunSite = v;
      const w = me.shot;
      if (!w || !w.eye) return;
      const E = me.place(w.eye), T = me.place(w.to), shift = fr.three(fr.sub(ctx.cam, E.at)), cam = ctx.camera;
      for (const obj of [ctx.craft.group, ctx.ring.group, ctx.airport.group]) { obj.position.x += shift[0]; obj.position.y += shift[1]; obj.position.z += shift[2]; }
      ctx.cam = E.at;
      ctx.rel = (p) => fr.three(fr.sub(p, E.at));
      cam.up.set(...fr.three(w.up === 'spin' ? E.spin : E.up));
      const t = ctx.rel(T.at);
      cam.fov = w.fov || 60;
      cam.updateProjectionMatrix();
      cam.lookAt(t[0], t[1], t[2]);
      cam.updateMatrixWorld();
    } });
  },
  bare() { const e = document.createElement('style'); e.textContent = 'body > :not(canvas), body > * :not(canvas) { visibility: hidden !important; } #view { visibility: visible !important; } #hud canvas { visibility: hidden !important; }'; document.head.appendChild(e); },
};`;

const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
function playwright() {
  for (const from of [import.meta.url, ...(process.env.NODE_PATH || '').split(':').filter(Boolean).map((p) => `${p}/`)]) {
    try { return createRequire(from)('playwright'); } catch { /* not there */ }
  }
  throw new Error('Playwright is not installed: set NODE_PATH=$(npm root -g)');
}

const LONG = 300000;
// One page, one world, one tier, one hour: the landing flown so that it comes down at that hour, its shots in turn.
async function session(browser, { page, world, tier, hour, names, shots, out, w, h, scale, time, log }) {
  const p = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale }), errors = [], made = [];
  p.setDefaultTimeout(LONG);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' || /THREE|WebGL|shader/i.test(m.text()) && !/ReadPixels/.test(m.text())) errors.push(m.text().slice(0, 3000)); });
  await p.goto(`${pathToFileURL(page).href}?q=${tier}&res=fixed&at=775&world=${world}`, { timeout: LONG });
  await p.waitForFunction(() => window.orbitSketch || /^Failed/.test((document.querySelector('#status') || {}).textContent || ''), null, { timeout: LONG });
  const failed = await p.evaluate(() => { const e = document.getElementById('status'); return e && e.className === 'failed' ? e.textContent : ''; });
  if (failed) throw new Error(`the page failed to start: ${failed}\n${errors.join('\n')}`);
  await p.evaluate(HELPER);
  const want = hour in HOURS ? HOURS[hour] : Number(hour), dark = hour === 'dark';
  await p.evaluate(() => { const m = window.shots; m.still(); m.bare(); m.hook(); window.orbitSketch.command('approach'); m.until('s.portRange < 5', 50); });
  // the wait at the hold point that brings the touch down at the hour asked for: a landing takes the same time from there each time
  const wait = await p.evaluate(({ want, dark }) => {
    const o = window.orbitSketch, m = window.shots, c = o.core, turn = 360 / (2 * Math.PI / 0.0443), LANDING = 112;
    const off = (a) => ((a % 360) + 540) % 360 - 180;
    for (let n = 0; n < 60000; n++) {   // up to a hundred minutes: once round the Earth
      const S = m.sun(), then = S.round + turn * LANDING;   // over the deck the Sun goes spinward, 2.5 degrees a second
      if (Math.abs(off(then - want)) < 2.5 && S.dark === dark) { o.command('deck'); return { t: c.s.t, S }; }
      c.step(25);
    }
    throw new Error('no such hour in one turn round the Earth');
  }, { want, dark });
  void wait;
  for (const n of names) {
    const shot = shots[n], started = Date.now();
    try {
      await p.evaluate((x) => {
        const o = window.orbitSketch, m = window.shots;
        if (x.when === 'pad') m.until('k.phase === 7 && s.auto === 0', 10); else if (x.when) m.until(x.when, 2);
        m.shot = x;
        o.state.view = x.view ? o.ctx.VIEWS.indexOf(x.view) : 99;   // no view of the page's own: its chase eye, which the hook then moves
        Object.assign(o.ctx.input.look, { az: x.view ? 0 : 0.5, el: 0.2, dist: 70 });
        if (x.view) { o.ctx.camera.fov = 60; o.ctx.camera.updateProjectionMatrix(); }
        const e = document.getElementById('say'); if (e) e.textContent = '';
        const help = document.getElementById('help'); if (help) help.classList.remove('shown');
      }, shot);
      if (shot.run) await p.evaluate(`(() => { const o = window.orbitSketch, m = window.shots; ${shot.run} })()`);
      const info = await p.evaluate(({ frames, time }) => new Promise((done) => {
        const o = window.orbitSketch, gl = o.renderer.getContext(), px = new Uint8Array(4), wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        let left = frames, t0 = 0, n = 0;
        const tick = () => {
          if (--left > 0) { requestAnimationFrame(tick); return; }
          if (time && n < time) { wait(); const now = performance.now(); if (n === 0) t0 = now; n++; window.shotMs = (now - t0) / Math.max(1, n - 1); requestAnimationFrame(tick); return; }
          wait();
          const s = o.core.s, k = o.core.deck, i = o.renderer.info.render, S = window.shots.sun();
          done({ t: s.t, height: k.height, pad: k.pad, calls: i.calls, triangles: i.triangles, sun: S.round, dark: S.dark, ms: time ? window.shotMs : null });
        };
        requestAnimationFrame(tick);
      }), { frames: 3, time: time ? 6 : 0 });
      const file = join(out, `${n}-${world}-${tier}-${hour}.png`);
      writeFileSync(file, await p.screenshot({ type: 'png', timeout: LONG }));
      made.push({ name: n, world, tier, hour, ...info });
      log(`${n} ${world} ${tier} ${hour}: t ${info.t.toFixed(0)} s, ${info.height.toFixed(1)} m over pad ${info.pad + 1}, the Sun ${info.sun.toFixed(0)}° round${info.dark ? ', behind the Earth' : ''}; ${info.calls} draws, ${Math.round(info.triangles / 1000)} k triangles${info.ms ? `, ${info.ms.toFixed(0)} ms` : ''} (${((Date.now() - started) / 1000).toFixed(0)} s)`);
    } catch (e) { log(`${n} ${world} ${tier} ${hour}: FAILED ${e.message.slice(0, 800)}`); }
  }
  if (errors.length) log(`the page said: ${[...new Set(errors)].slice(0, 5).join('\n').slice(0, 5000)}`);
  await p.close();
  return made;
}

export async function shoot({ page = join(here, '..', 'build-web', 'index.html'), out, worlds = ['open'], tiers = ['medium'], hours = ['night'], names = Object.keys(SHOTS), shots = SHOTS, w = 1280, h = 720, scale = 1, jobs = 2, time = false, log = console.log }) {
  mkdirSync(out, { recursive: true });
  const queue = worlds.flatMap((world) => tiers.flatMap((tier) => hours.map((hour) => ({ world, tier, hour })))), made = [];
  await Promise.all(Array.from({ length: Math.min(time ? 1 : jobs, queue.length) }, async () => {
    const browser = await playwright().chromium.launch({ args: ARGS });
    try {
      for (let q; (q = queue.shift());) {
        try { made.push(...await session(browser, { page: resolve(page), out, names, shots, w, h, scale, time, log, ...q })); } catch (e) { log(`${q.world} ${q.tier} ${q.hour}: FAILED ${e.message.slice(0, 3000)}`); }
      }
    } finally { await browser.close(); }
  }));
  return made;
}

// 's=60,c=-20,h=3,to=0:0:4,fov=50,when=pad': an eye of one's own, counted from the pad (from=deck|craft for another base)
function own(text) {
  const o = Object.fromEntries(text.split(',').map((x) => x.split('='))), from = o.from || 'pad', to = (o.to || '0:0:3').split(':').map(Number);
  return { when: !o.when || o.when === 'pad' ? 'pad' : HEIGHT(Number(o.when)), eye: { from, s: Number(o.s), c: Number(o.c || 0), h: Number(o.h || 2) }, to: { from: o.tofrom || from, s: to[0], c: to[1], h: to[2] }, fov: Number(o.fov || 60), about: text };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values: v } = parseArgs({ options: {
    page: { type: 'string' }, out: { type: 'string', default: join(here, '..', 'build', 'deck-shots') }, world: { type: 'string', default: 'open' }, tier: { type: 'string', default: 'medium' },
    hour: { type: 'string', default: 'night' }, only: { type: 'string' }, w: { type: 'string', default: '1280' }, h: { type: 'string', default: '720' }, scale: { type: 'string', default: '1' },
    jobs: { type: 'string', default: '2' }, at: { type: 'string' }, name: { type: 'string', default: 'own' }, time: { type: 'boolean', default: false }, list: { type: 'boolean', default: false },
  } });
  if (v.list) { for (const [n, s] of Object.entries(SHOTS)) console.log(`${n.padEnd(10)} ${s.about}`); process.exit(0); }
  const shots = v.at ? { [v.name]: own(v.at) } : SHOTS, only = v.only && !v.at ? v.only.split(',') : null;
  // in the order the landing meets them
  const names = Object.keys(shots).filter((n) => !only || only.some((x) => x === n || (x.endsWith('*') && n.startsWith(x.slice(0, -1)))));
  if (!names.length) { console.error('no such shot; --list names them'); process.exit(2); }
  const worlds = v.world === 'both' ? ['open', 'roofed'] : v.world.split(',');
  const made = await shoot({ page: v.page, out: resolve(v.out), worlds, tiers: v.tier.split(','), hours: v.hour.split(','), names, shots, w: Number(v.w), h: Number(v.h), scale: Number(v.scale), jobs: Number(v.jobs), time: v.time });
  writeFileSync(join(resolve(v.out), 'shots.json'), `${JSON.stringify(made, null, 1)}\n`);
  process.exit(made.length === names.length * worlds.length * v.tier.split(',').length * v.hour.split(',').length ? 0 : 1);
}
