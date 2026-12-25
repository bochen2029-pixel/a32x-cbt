#!/usr/bin/env node
// shoot.mjs: pictures of the built page at chosen moments of the flight, for judging the graphics by eye and
// for measuring what a frame draws. Each shot flies the page's own core to a place (window.orbitSketch, the
// handle the page keeps for its tests), holds the flight still there and takes a picture; the line it prints
// gives the time, the height, the speed, the draw calls and the triangles. Needs Playwright and its Chromium
// (NODE_PATH=$(npm root -g) where they are installed globally); draws in software, so a shot takes 5 to 15 s.
// Nothing it writes is committed. The guide has its own (guide/build-guide.mjs), which makes the PDF's. MIT.
//
//   node flight/orbit/web/tools/shoot.mjs --out <folder> [--page flight/orbit/build-web/index.html]
//        [--only name,group*] [--q low|medium|high] [--w 1280 --h 720] [--scale 1] [--list]
//
// Shots that share a session (the same `from`) run in order in one page: the flight home's and the deck's.

import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

// name: { from: the session, at: seconds into the crew's flight it starts at, run: page-side lines, or a list of them with
// { fly: seconds, step: core steps a frame } between: the page then flies that long frame by frame, drawn small, so that
// what the flight leaves behind it (a trail, smoke, a hot brake) has had its time }
const start = (run, extra = {}) => ({ from: 'start', run, ...extra });
const orbit = (run) => ({ from: 'orbit', at: 775, run });
const home = (run) => ({ from: 'home', at: 775, run });
const deck = (run) => ({ from: 'deck', at: 775, run });
export const SHOTS = {
  'runway-front': start("guide.look('chase', 2.45, 0.14, 38);"),
  'runway-rear': start("guide.look('chase', 0.55, 0.16, 38);"),
  'runway-far': start("guide.look('chase', 0.9, 0.1, 130);"),
  'runway-side': start("guide.look('chase', 1.57, 0.04, 40);"),
  'runway-top': start("guide.look('chase', 0.0, 1.2, 45);"),
  roll: { from: 'roll', at: 27, run: [{ fly: 2.4 }, "guide.look('chase', 0.42, 0.1, 58);"] },
  rotate: { from: 'rotate', at: 36, run: [{ fly: 2 }, "guide.look('chase', 0.55, 0.1, 55);"] },
  'rotate-side': { from: 'rotate', at: 36, run: "guide.look('chase', 1.5, 0.05, 60);" },
  mach1: { from: 'mach1', at: 95, run: "guide.until('s.mach > 1.0', 5); guide.look('chase', 0.9, 0.12, 60);" },
  climb10: { from: 'climb', at: 105, run: [{ fly: 5, step: 5 }, "guide.look('chase', 0.35, 0.18, 70);"] },
  'climb10-side': { from: 'climb', at: 105, run: "guide.look('chase', 1.3, 0.05, 160);" },
  high40: { from: 'high', at: 195, run: "guide.look('chase', 0.8, 0.15, 70);" },
  // a hand on the stick, hard: the wing pulled to a high attack in damp air, from the crew's climb
  pull: { from: 'pull', at: 66, run: ["o.core.auto(0); o.core.sas(0);", { fly: 1.6, hands: { pitch: 1, roll: 0, yaw: 0, throttle: 1, tx: 0, ty: 0, tz: 0, gear: false, brake: 0 } }, "guide.look('chase', 0.5, 0.35, 48);"] },
  'pull-front': { from: 'pull', at: 66, run: "guide.look('chase', 2.5, 0.2, 46);" },
  'cockpit-runway': start("guide.look('cockpit');"),
  'cockpit-climb': { from: 'climb', at: 105, run: "guide.look('cockpit');" },
  'cockpit-side': { from: 'climb', at: 105, run: "guide.look('cockpit', -0.7);" },
  // the flyby, as it goes by: on the runway, in the climb, in orbit
  'flyby-roll': { from: 'flyby', at: 34, run: ["guide.look('flyby', 0, 0.2, 70);", { fly: 2.9 }] },
  'flyby-climb': { from: 'flyby2', at: 100, run: ["guide.look('flyby', 0, 0.2, 70);", { fly: 2.7 }] },
  'flyby-orbit': { from: 'flyby3', at: 775, run: ["guide.look('flyby', 0, 0.2, 70);", { fly: 2.8 }] },
  // the open Ring: the hover, and the autoland's last fifty metres down through its air
  'ring-hover': { from: 'ringhover', run: ["o.command('scene-hover');", { fly: 0.6 }, "guide.look('chase', 0.9, 0.08, 45);"] },
  'ring-hover-rear': { from: 'ringhover', run: "guide.look('chase', 0.35, 0.16, 42);" },
  'ring-skin': { from: 'ringland', run: ["o.command('scene-approach'); o.command('autoland'); guide.until('c.ringAir.nozzleHeight < 60', 5, 9e4);", { fly: 0.4 }, "guide.look('chase', 1.2, 0.04, 60);"] },
  'ring-mid': { from: 'ringland', run: ["guide.until('c.ringAir.nozzleHeight < 38', 2, 2e4);", { fly: 0.3 }, "guide.look('chase', 1.2, 0.04, 60);"] },
  'ring-low': { from: 'ringland', run: ["guide.until('c.ringAir.nozzleHeight < 12', 2, 2e4);", { fly: 0.5 }, "guide.look('chase', 1.2, 0.06, 50);"] },
  // thrust vectoring over Dallas: the stick held back past the stall
  'tv-pull': { from: 'tv', run: ["o.command('scene-aerobatics'); o.command('tv');", { fly: 1.1, hands: { pitch: 1, roll: 0, yaw: 0, throttle: 1, tx: 0, ty: 0, tz: 0, gear: false, brake: 0 } }, "guide.look('chase', 0.7, 0.12, 55);"] },
  'tv-stall': { from: 'tv', run: [{ fly: 0.9, hands: { pitch: 1, roll: 0, yaw: 0, throttle: 1, tx: 0, ty: 0, tz: 0, gear: false, brake: 0 } }, "guide.look('chase', 1.3, 0.1, 60);"] },
  'orbit-sun': orbit("guide.look('chase', 0.6, 0.25, 48);"),
  'orbit-front': orbit("guide.look('chase', 2.5, 0.15, 42);"),
  'orbit-below': orbit("guide.look('chase', 0.9, -0.5, 45);"),
  'entry-side': home("window.orbitSketch.command('return'); guide.until('r.phase >= 5 && r.heat > 330000', 50); guide.look('chase', 1.45, 0.05, 60);"),
  'entry-behind': home("guide.look('chase', 0, 0.2, 70);"),
  'entry-below': home("guide.look('chase', 1.9, -0.45, 55);"),
  'cockpit-entry': home("guide.look('cockpit');"),
  final: home("guide.until('r.phase >= 7 && s.alt < 180', 5); guide.look('chase', 2.5, 0.08, 50);"),
  'cockpit-final': home("guide.look('cockpit');"),
  touchdown: home(["guide.until('s.alt < 3.7', 1);", { fly: 1.1, step: 1 }, "guide.look('chase', 2.2, 0.08, 50);"]),
  braking: home([{ fly: 9, step: 5 }, "guide.look('chase', 1.9, 0.05, 30);"]),
  rollout: home("guide.until('r.phase === 10', 20); guide.look('chase', 0.6, 0.12, 45);"),
  'deck-burn': deck("window.orbitSketch.command('deck'); guide.until('k.phase >= 4', 250); guide.until('k.height < 220', 10); guide.look('chase', 0.5, 0.2, 60);"),
  'deck-hover': deck(["guide.until('k.height < 8', 2);", { fly: 1 }, "guide.look('chase', 0.9, 0.08, 45);"]),
  'deck-hover-front': deck("guide.look('chase', 2.4, 0.06, 40);"),
  'deck-down': deck("guide.until('k.phase === 7', 5); guide.until(\"guide.deckFacing('sun') > 0.5\", 25); guide.look('chase', 0.7, 0.16, 45);"),
};

// What the shots' lines may call: freeze() holds the page's debt of time at nought so the flight stands still;
// until() steps the core until a test of the readouts holds (s the flight's, d docking's, r the flight home's,
// k the deck's); look() sets the view and the chase camera's place.
const HELPER = `window.guide = {
  freeze() {
    const o = window.orbitSketch;
    const pin = (obj) => { if (!obj || obj.guidePinned) return; Object.defineProperty(obj, 'debt', { get: () => 0, set: () => {}, configurable: true }); Object.defineProperty(obj, 'guidePinned', { value: true }); };
    pin(o.state); if (o.ctx.walk) pin(o.ctx.walk.v);
  },
  until(test, chunk = 50, limit = 4e6) {
    const o = window.orbitSketch, c = o.core, f = new Function('s', 'd', 'r', 'k', 'c', 'return (' + test + ');');
    this.freeze(); let n = 0;
    while (!f(c.s, c.dock || {}, c.ret || {}, c.deck || {}, c)) {
      if (c.s.crashed > 0) throw new Error('the craft crashed waiting for ' + test);
      if (n >= limit) throw new Error('not reached in ' + limit + ' steps: ' + test);
      c.step(chunk); n += chunk;
    }
    return n;
  },
  look(view, az = 0, el = 0.2, dist = 70) { const o = window.orbitSketch; o.state.view = o.ctx.VIEWS.indexOf(view); Object.assign(o.ctx.input.look, { az, el, dist }); },
  deckUp() { const s = window.orbitSketch.core.s; const P = [s.siteE, s.siteN, s.siteU], R = [s.ringE, s.ringN, s.ringU], ax = [s.ringAxE, s.ringAxN, s.ringAxU];
    const rel = P.map((x, i) => x - R[i]), along = rel[0] * ax[0] + rel[1] * ax[1] + rel[2] * ax[2]; const out = rel.map((x, i) => x - along * ax[i]), n = Math.hypot(...out); return out.map((x) => -x / n); },
  deckFacing(what) { const s = window.orbitSketch.core.s, u = this.deckUp(); const v = what === 'sun' ? [s.sunE, s.sunN, s.sunU] : [s.siteE, s.siteN, s.siteU + 6371000]; return (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / Math.hypot(...v); },
  step(n) { this.freeze(); window.orbitSketch.core.step(n); },
  quiet() { const e = document.getElementById('say'); if (e) e.textContent = ''; },
  help(shown) { const e = document.getElementById('help'); if (e) e.classList.toggle('shown', shown); },
  hud(shown) { for (const id of ['hud', 'status', 'tour-caption', 'statusline', 'readouts', 'buttons']) { const e = document.getElementById(id); if (e) e.style.visibility = shown ? '' : 'hidden'; } },
};`;

const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

function playwright() {
  for (const from of [import.meta.url, ...(process.env.NODE_PATH || '').split(':').filter(Boolean).map((p) => `${p}/`)]) {
    try { return createRequire(from)('playwright'); } catch { /* not there */ }
  }
  throw new Error('Playwright is not installed: set NODE_PATH=$(npm root -g)');
}

export async function shoot({ page, out, names, q = 'medium', width = 1280, height = 720, scale = 1, log = console.log, shots = SHOTS, extra = '' }) {
  mkdirSync(out, { recursive: true });
  const browser = await playwright().chromium.launch({ args: ARGS });
  const sessions = new Map(), taken = {};
  // each session's shots in their order as far as the last one wanted: those before it are flown through, not pictured
  for (const n of names) sessions.set(shots[n].from, []);
  for (const [k, list] of sessions) {
    const all = Object.keys(shots).filter((n) => shots[n].from === k), last = Math.max(...names.map((n) => all.indexOf(n)));
    list.push(...all.slice(0, last + 1));
  }
  try {
    for (const list of sessions.values()) {
      const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale }), errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/ReadPixels/.test(m.text())) errors.push(m.text().slice(0, 1500)); });
      const at = shots[list[0]].at;
      await p.goto(`${pathToFileURL(page).href}?q=${q}&res=fixed${at ? `&at=${at}` : ''}${extra}`, { timeout: 300000 });
      await p.waitForFunction(() => window.orbitSketch || /^Failed/.test((document.querySelector('#status') || {}).textContent || ''), null, { timeout: 300000 });
      const failed = await p.evaluate(() => { const e = document.getElementById('status'); return e && e.className === 'failed' ? e.textContent : ''; });
      if (failed) { log(`the page failed to start: ${failed}\n${errors.join('\n')}`); await p.close(); continue; }
      await p.evaluate(HELPER);
      await p.evaluate(() => { window.guide.freeze(); window.guide.help(false); window.guide.hud(false); });
      for (const n of list) {
        const t = Date.now();
        try {
          for (const step of [].concat(shots[n].run || [])) {
            if (typeof step === 'string') { await p.evaluate(`(async () => { const o = window.orbitSketch; ${step} })()`); continue; }
            await p.setViewportSize({ width: 128, height: 72 });
            await p.evaluate(async ({ fly, step: k = 2, hands = null }) => {
              const o = window.orbitSketch;
              for (let i = 0; i < Math.round((fly * 50) / k); i++) {
                if (hands) Object.assign(o.ctx.input.hands, hands);
                if (hands) o.core.controls(o.ctx.input.hands);
                o.core.step(k);
                await new Promise((done) => requestAnimationFrame(done));
              }
            }, step);
            await p.setViewportSize({ width, height });
          }
          if (!names.includes(n)) continue;
          await p.evaluate(() => { window.guide.quiet(); window.guide.hud(false); });
          const info = await p.evaluate((frames) => new Promise((done) => {
            let left = frames;
            const tick = () => {
              if (--left > 0) { requestAnimationFrame(tick); return; }
              const o = window.orbitSketch, s = o.core.s, i = o.renderer.info.render;
              done({ t: s.t, alt: s.alt, mach: s.mach, throttle: s.throttle, calls: i.calls, triangles: i.triangles });
            };
            requestAnimationFrame(tick);
          }), shots[n].frames || 3);
          writeFileSync(join(out, `${n}.png`), await p.screenshot({ type: 'png', timeout: 300000 }));
          taken[n] = info;
          log(`${n}: t ${info.t.toFixed(1)} s, ${(info.alt / 1000).toFixed(2)} km, Mach ${info.mach.toFixed(2)}, throttle ${info.throttle.toFixed(2)}; ${info.calls} calls, ${info.triangles} triangles (${((Date.now() - t) / 1000).toFixed(0)} s)`);
        } catch (e) { log(`${n}: FAILED ${e.message.slice(0, 600)}`); }
      }
      if (errors.length) log(`the page said: ${[...new Set(errors)].slice(0, 6).join('\n').slice(0, 4000)}`);
      await p.close();
    }
  } finally {
    await browser.close();
  }
  return taken;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
  if (process.argv.includes('--list')) { for (const [n, s] of Object.entries(SHOTS)) console.log(`${n.padEnd(18)} ${s.from}${s.at ? `, from ${s.at} s` : ''}`); process.exit(0); }
  let shots = SHOTS;
  if (arg('shots')) shots = { ...SHOTS, ...(await import(pathToFileURL(resolve(arg('shots'))).href)).SHOTS };
  const only = arg('only', '').split(',').filter(Boolean);
  const names = Object.keys(shots).filter((n) => !only.length || only.some((o) => n === o || (o.endsWith('*') && n.startsWith(o.slice(0, -1)))));
  if (!names.length) { console.error('no such shot; --list names them'); process.exit(2); }
  const taken = await shoot({
    page: resolve(arg('page', join(here, '..', '..', 'build-web', 'index.html'))), out: resolve(arg('out', join(here, '..', '..', 'build-web', 'shots'))),
    names, q: arg('q', 'medium'), width: Number(arg('w', 1280)), height: Number(arg('h', 720)), scale: Number(arg('scale', 1)), shots, extra: arg('extra', ''),
  });
  process.exit(Object.keys(taken).length === names.length ? 0 : 1);
}
