#!/usr/bin/env node
// walk_shots.mjs: the walk photographed: any place on the Ring's floor, any height and look, any hour of the Ring's
// turn, in either world, at any tier. moments.mjs has one picture of the walk; whoever draws it needs forty. MIT.
//
//   node flight/orbit/tools/walk_shots.mjs [--world open|roofed] [--tier low|medium|high] [--only name,name] [--out folder]
//        [--size 1280x720] [--page index.html] [--time] [--eval '<page-side js run before the shots>'] [--list]
//   ... --at 's=400,c=24,h=1.7,to=20,up=6,hour=day'   one shot from the command line, named by --name
//
// hour: where the Sun stands round the Ring for the one who looks, in degrees from straight overhead, spinward
// positive: day 0, evening and morning at the wall's top, night 180 (it is under the floor, and the other side of
// the wheel is lit). `dark`: in the Earth's shadow as well, when only lamps burn. --time measures frames (the
// median of five, each finished with a read of a pixel), draws and triangles.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { Browser } from '../../../app/tools/chrome.mjs';

const here = dirname(fileURLToPath(import.meta.url)), orbit = resolve(here, '..');
const SOFTWARE_GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const LONG = 600_000;
const HOURS = { day: 0, morning: 50, evening: -50, dusk: -66, dawn: 66, night: 180, dark: 180 };

// name: s, c (m), h the eye over the floor, to: the look round from spinward toward +c (deg), up (deg), hour
export const SHOTS = {
  open: {
    promenade: { s: 400, c: -23, to: 4, up: 7, hour: 'day' },
    'promenade-dusk': { s: 400, c: -23, to: 4, up: 7, hour: 'evening' },
    'promenade-night': { s: 400, c: -23, to: 4, up: 7, hour: 'night' },
    'promenade-dark': { s: 400, c: -23, to: 4, up: 7, hour: 'dark', dark: true },
    street: { s: 1463, c: 190.5, to: 57, up: 6, hour: 'day' },
    'street-night': { s: 1463, c: 190.5, to: 57, up: 6, hour: 'night' },
    arcade: { s: 1540, c: 169, to: 150, up: 3, hour: 'morning' },
    quay: { s: 1500, c: 26, to: 178, up: 5, hour: 'day' },
    'quay-night': { s: 1500, c: 26, to: 178, up: 5, hour: 'night' },
    trees: { s: 6950, c: 262, to: -150, up: 3, hour: 'morning' },
    meadow: { s: 3500, c: 260, to: -30, up: 2, hour: 'morning' },
    water: { s: 6890, c: -300, to: 60, up: 5, hour: 'evening' },
    wall: { s: 5000, c: 410, to: 60, up: 14, hour: 'day' },
    'wall-night': { s: 5000, c: 410, to: 60, up: 14, hour: 'night' },
    deck: { s: 2618, c: 40, to: -6, up: 7, hour: 'day' },
    'deck-night': { s: 2618, c: 40, to: -6, up: 7, hour: 'night' },
    up: { s: 1500, c: 26, to: 0, up: 80, hour: 'night' },
    roof: { s: 1200, c: 120, h: 14, to: 10, up: 3, hour: 'day' },
    'roof-night': { s: 1200, c: 120, h: 14, to: 10, up: 3, hour: 'night' },
    fields: { s: 13000, c: 60, to: 20, up: 6, hour: 'day' },
    round: { s: 18100, c: 60, to: 20, up: 6, hour: 'day' },
    woods: { s: 21800, c: 120, to: 30, up: 6, hour: 'morning' },
  },
  roofed: {
    promenade: { s: 400, c: -36, to: 7, up: 8, hour: 'day' },
    'promenade-dusk': { s: 400, c: -36, to: 7, up: 8, hour: 'evening' },
    'promenade-night': { s: 400, c: -36, to: 7, up: 8, hour: 'night' },
    plaza: { s: 95, c: 70, to: 200, up: 12, hour: 'day' },
    street: { s: 523, c: 120, to: 90, up: 6, hour: 'day' },
    bulkhead: { s: 1500, c: 36, to: 6, up: 9, hour: 'day' },
    wall: { s: 700, c: 480, to: 40, up: 14, hour: 'day' },
    up: { s: 400, c: -36, to: 0, up: 80, hour: 'night' },
    lane: { s: 900, c: 223, to: 180, up: 5, hour: 'morning' },
  },
};

// The page's side: the walk held still, and the eye stood where it is wanted at the hour asked.
const HELPER = `window.shots = {
  still() {
    const o = window.orbitSketch;
    for (const obj of [o.state, o.ctx.walk.v]) Object.defineProperty(obj, 'debt', { get: () => 0, set: () => {}, configurable: true });
    document.getElementById('help')?.classList.remove('shown');
    const e = document.createElement('style');
    e.textContent = 'body > :not(canvas), body > * :not(canvas) { visibility: hidden !important; } #view { visibility: visible !important; }';
    document.head.appendChild(e);
  },
  sun() {   // toward it, the Ring's frame, and whether the Earth lets it by
    const o = window.orbitSketch, s = o.core.s, fr = o.ctx.frames, x = [s.ringRefE, s.ringRefN, s.ringRefU], y = [s.ringAxE, s.ringAxN, s.ringAxU], z = fr.cross(x, y);
    const d = [s.sunE, s.sunN, s.sunU], R = [s.ringE, s.ringN, s.ringU];
    return { d: [fr.dot(d, x), fr.dot(d, y), fr.dot(d, z)], lit: fr.inSight(fr.add(R, fr.scale(d, 2e7)), R, 0) };
  },
  stand({ s, c, h = 1.7, to = 0, up = 0, hour = 0, dark = false }) {
    const o = window.orbitSketch, w = o.ctx.walk.v, W = 0.0443, TAU = 2 * Math.PI, th = s / 5000;
    for (let n = 0; this.sun().lit === dark; n++) { if (n > 700) throw new Error('no ' + (dark ? 'shadow' : 'sunlight') + ' in 7000 s'); o.core.step(500); }
    const d = this.sun().d, now = Math.atan2(d[0], d[2]) - th - Math.PI, turn = (((now - hour * Math.PI / 180) % TAU) + TAU) % TAU;
    o.core.step(Math.round(turn / W / 0.02));
    if (w.world.floorAt) h += w.world.floorAt(s, c);
    const r = 5000 - h, base = { ...w.core.o };
    const at = { ...base, where: 2, s: ((s % 31415.9265) + 31415.9265) % 31415.9265, c, h: h - 1.7, theta: th, upTheta: th, eyeX: r * Math.sin(th), eyeY: c, eyeZ: r * Math.cos(th),
      feltS: 0, feltC: 0, feltH: -9.81, r, ground: 1, speed: 0 };
    w.prev = at; w.cur = { ...at }; w.lean = null;
    w.look = { heading: to * Math.PI / 180, pitch: up * Math.PI / 180 };
    if (w.world.jump) w.world.jump();   // the near world built at once, not over the frames that follow
    return { sun: this.sun() };
  },
  // frames until the near world has nothing left to build, and two more
  settle(least = 3) {
    const o = window.orbitSketch, world = o.ctx.walk.v.world;
    return new Promise((done) => {
      let left = least, n = 0;
      const tick = () => {
        n++;
        if (world.busy && world.busy() && n < 400) left = least; else left--;
        if (left > 0) { requestAnimationFrame(tick); return; }
        o.renderer.getContext().finish();
        done(n);
      };
      requestAnimationFrame(tick);
    });
  },
  async time(n = 5) {   // ms a frame, the median of n, each waited for by reading a pixel back
    const o = window.orbitSketch, gl = o.renderer.getContext(), px = new Uint8Array(4), out = [];
    for (let i = 0; i < n + 1; i++) {
      const t0 = performance.now();
      o.ctx.now = t0; o.ctx.dt = 0.016;
      o.ctx.walk.frame(0.016);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      if (i > 0) out.push(performance.now() - t0);
    }
    out.sort((a, b) => a - b);
    return out[Math.floor(out.length / 2)];
  },
};`;

export async function shoot({ world, tier, shots, out, size, pagePath, time = false, evaluate = '', log = console.log, browserPath }) {
  mkdirSync(out, { recursive: true });
  const [width, height] = size.split('x').map(Number);
  const browser = await Browser.launch({ browser: browserPath, args: SOFTWARE_GL });
  const made = [];
  try {
    const page = await browser.page(), errors = [];
    await page.send('Runtime.enable');
    page.on('Runtime.exceptionThrown', (e) => errors.push(e.exceptionDetails?.exception?.description ?? e.exceptionDetails?.text));
    // a shader that does not compile ends the run: nothing after it is worth the wait
    let broken;
    const failed = new Promise((_, no) => { broken = no; });
    failed.catch(() => {});
    page.on('Runtime.consoleAPICalled', (e) => {
      const text = e.args.map((a) => a.value ?? a.description ?? '').join(' ');
      if (/GPU stall/.test(text)) return;
      if (e.type === 'error' || e.type === 'warning' || e.type === 'log') log(`  [${e.type}] ${text.slice(0, 1800)}`);
      if (/Shader Error/.test(text)) broken(new Error('a shader does not compile'));
    });
    await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, LONG);
    await page.goto(`${pathToFileURL(pagePath).href}?q=${tier}&res=fixed&walk=floor${world === 'open' ? '&world=open' : ''}`, LONG);
    for (const end = Date.now() + LONG; ;) {
      const state = await page.evaluate("window.orbitSketch ? 'up' : document.getElementById('status')?.className === 'failed' ? document.getElementById('status').textContent : ''", LONG);
      if (state === 'up') break;
      if (state) throw new Error(`the page failed to start: ${state}`);
      if (Date.now() > end) throw new Error('the page did not start');
      await new Promise((done) => setTimeout(done, 250));
    }
    await page.evaluate(`${HELPER} shots.still(); ${evaluate}`, LONG);
    for (const [name, shot] of Object.entries(shots)) {
      const t0 = Date.now(), hour = typeof shot.hour === 'string' ? HOURS[shot.hour] : shot.hour ?? 0;
      await Promise.race([page.evaluate(`shots.stand(${JSON.stringify({ ...shot, hour })})`, LONG), failed]);
      const frames = await Promise.race([page.evaluate('shots.settle()', LONG), failed]);
      const { data } = await page.send('Page.captureScreenshot', { format: 'png' }, LONG);
      const file = join(out, `${name}.png`);
      writeFileSync(file, Buffer.from(data, 'base64'));
      const at = await page.evaluate('(() => { const p = window.orbitSketch.perf ? window.orbitSketch.perf() : {}; return { calls: p.calls, triangles: p.triangles }; })()', LONG);
      if (time) at.ms = await page.evaluate('shots.time()', LONG);
      made.push({ name, ...at });
      log(`  ${name}: ${at.calls} draws, ${Math.round(at.triangles / 1000)} k triangles${time ? `, ${at.ms.toFixed(0)} ms` : ''} (${frames} frames, ${((Date.now() - t0) / 1000).toFixed(1)} s)`);
      if (errors.length) throw new Error(`the page threw: ${errors.join('; ')}`);
    }
  } finally { await browser.close(); }
  return made;
}

async function main() {
  const { values: v } = parseArgs({ options: {
    world: { type: 'string', default: 'open' }, tier: { type: 'string', default: 'medium' }, only: { type: 'string' }, out: { type: 'string', default: join(orbit, 'build', 'walk-shots') },
    size: { type: 'string', default: '1280x720' }, page: { type: 'string', default: join(orbit, 'build-web', 'index.html') }, time: { type: 'boolean', default: false },
    eval: { type: 'string', default: '' }, at: { type: 'string' }, name: { type: 'string', default: 'shot' }, list: { type: 'boolean', default: false }, browser: { type: 'string' },
  } });
  const all = SHOTS[v.world];
  if (!all) throw new Error('--world is open or roofed');
  if (v.list) { for (const [n, x] of Object.entries(all)) console.log(`${n.padEnd(18)} ${JSON.stringify(x)}`); return 0; }
  let shots = all;
  if (v.at) shots = { [v.name]: Object.fromEntries(v.at.split(',').map((p) => { const [k, x] = p.split('='); return [k, k === 'hour' && x in HOURS ? x : k === 'dark' ? x !== '0' : Number(x)]; })) };
  else if (v.only) {
    const want = v.only.split(','), wrong = want.filter((n) => !all[n]);
    if (wrong.length) throw new Error(`no such shot: ${wrong.join(', ')} (--list has them)`);
    shots = Object.fromEntries(want.map((n) => [n, all[n]]));
  }
  const made = await shoot({ world: v.world, tier: v.tier, shots, out: resolve(v.out), size: v.size, pagePath: resolve(v.page), time: v.time, evaluate: v.eval, browserPath: v.browser });
  writeFileSync(join(resolve(v.out), 'shots.json'), `${JSON.stringify(made, null, 1)}\n`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then((code) => { process.exitCode = code; }, (e) => { console.error(e.message); process.exitCode = 1; });
}
