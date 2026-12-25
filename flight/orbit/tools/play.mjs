#!/usr/bin/env node
// play.mjs: the built page played by real keys, a real mouse and real touches, in the flight's own time, for whoever wants to
// play a change before handing it over. Drawn in software a frame takes a second or so, and the page steps a tenth of a second
// at most in one: a key held for a second would be held for a tenth of a second of flight. Here the page's clock is this tool's:
// a key held for a second is held for sixty frames, however long a picture takes, and a frame nobody looks at is worked out and
// not painted (about a millisecond at any tier). window.orbitSketch is read, to know what really happened; never to steer. MIT.
//
//   NODE_PATH=$(npm root -g) node flight/orbit/tools/play.mjs [--port 9400] [--q low|medium|high|ultra] [--size 1366x641]
//        [--query '?scene=deck'] [--device 'iPhone 13'] [--side] [--page <index.html>] [--out <folder for pictures>]
//
// It opens the page and answers on the port: a piece of JavaScript posted to it runs with the hands below in scope (play()'s,
// and p, the Playwright page; S, kept from one piece to the next; log), and what it logs or returns comes back.
//
//   curl -s --data-binary @- localhost:9400 <<'EOF'
//   await start(2); await tap('`'); await tap('z'); await hold('s', 3);
//   log(await line()); return await shot('loop');
//   EOF
//
// Or from a script or a test: import { play } from '.../tools/play.mjs', then the same hands. Two or three at once, on ports of
// their own, share four cores well. Wants Playwright and its Chromium.

import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const PAGE = resolve(here, '..', 'build-web', 'index.html'), OUT = resolve(here, '..', 'build', 'play');
const FRAME = 1000 / 60, LONG = 600000;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];

// The page's clock, put in before any of its scripts: its own while it loads, then this tool's.
const CLOCK = () => {
  const now0 = performance.now.bind(performance), raf0 = window.requestAnimationFrame.bind(window), later = window.setTimeout.bind(window);
  let now = 0, id = 0, queue = [], mine = false;
  performance.now = () => (mine ? now : now0());
  window.requestAnimationFrame = (f) => {
    if (!mine) return raf0((t) => { if (mine) queue.push([++id, f]); else f(t); });
    queue.push([++id, f]);
    return id;
  };
  window.cancelAnimationFrame = (i) => { queue = queue.filter(([k]) => k !== i); };
  window.playClock = {
    later, draws: true, reflects: false, reflected: 0,
    take() { now = now0(); mine = true; },
    run(n, ms, draw) {   // n frames of the page, ms apart; draw: whether they are painted
      this.draws = draw;
      for (let i = 0; i < n; i++) { now += ms; const q = queue; queue = []; for (const [, f] of q) f(now); }
      this.draws = true;
    },
  };
};

// Once the page is up: undrawn frames work everything out and paint nothing, the reflected sky among it (it is painted when a
// picture is wanted); and what the page says is kept, for a word on the screen lasts three seconds.
const READY = () => {
  const o = window.orbitSketch, R = o.renderer, pl = o.pipeline, C = window.playClock;
  const render = R.render.bind(R), whole = pl.render.bind(pl), clear = R.clear.bind(R), clearDepth = R.clearDepth.bind(R);
  let inside = false;
  const mirror = () => { const t = R.getRenderTarget(); return !!t && (t.isWebGLCubeRenderTarget || (t.texture && t.texture.name === 'PMREM.cubeUv')); };
  const passed = () => { if (inside && !C.draws) return true; if (!mirror()) return false; if (!C.draws && !C.reflects) return true; C.reflected++; return false; };
  R.render = (...a) => { if (!passed()) render(...a); };
  R.clear = (...a) => { if (!(inside && !C.draws) && !(mirror() && !C.draws && !C.reflects)) clear(...a); };
  R.clearDepth = () => { if (!(inside && !C.draws)) clearDepth(); };
  pl.render = (draw) => {
    inside = true;
    try { if (C.draws) whole(draw); else { pl.eye = null; R.info.reset(); draw(); } } finally { inside = false; }
  };
  C.take();
  C.said = [];
  for (const sel of ['#say', '#hint', '#tour-caption']) {
    const e = document.querySelector(sel);
    let was = '';
    if (e) new MutationObserver(() => { const t = e.textContent; if (t && t !== was) C.said.push([Number(o.core.s.t.toFixed(1)), sel, t]); was = t; }).observe(e, { childList: true, characterData: true, subtree: true });
  }
};

// Opens the page and returns the hands. q: a tier, or 'auto' for the page's own choice; size: [w, h]; device: one of Playwright's,
// a phone, and side to turn it; query as in the address.
export async function play({ page = PAGE, query = '', q = 'low', size = [1366, 641], device = null, side = false, out = OUT, browser = null } = {}) {
  const { chromium, devices } = require('playwright');
  if (!existsSync(page)) throw new Error(`no page at ${page}: build it first (web/tools/build.mjs)`);
  const own = !browser;
  browser ||= await chromium.launch({ args: ARGS });
  let options = { viewport: { width: size[0], height: size[1] } };
  if (device) {
    if (!devices[device]) throw new Error(`Playwright knows no ${device}`);
    const v = devices[device].viewport;
    options = { ...devices[device], deviceScaleFactor: 1, ...(side ? { viewport: { width: v.height, height: v.width } } : {}) };
  }
  const context = await browser.newContext(options), p = await context.newPage(), cdp = await context.newCDPSession(p), faults = [];
  p.setDefaultTimeout(LONG);
  p.on('pageerror', (e) => faults.push(e.message));
  await p.addInitScript(CLOCK);

  const run = async (sec) => { for (let n = Math.max(1, Math.round((sec * 1000) / FRAME)); n > 0; n -= 30) await p.evaluate(([k, ms]) => window.playClock.run(k, ms, false), [Math.min(30, n), FRAME]); };
  const hands = {
    p, context,
    async open(address = query) {
      const more = q === 'auto' ? '' : `${address.includes('?') ? '&' : '?'}q=${q}&res=fixed`;
      await p.goto(`${pathToFileURL(page).href}${address}${more}`, { timeout: LONG });
      for (const end = Date.now() + LONG; ;) {
        const at = await p.evaluate(() => { const e = document.querySelector('#status'); return window.orbitSketch ? 'up' : e && e.className === 'failed' ? e.textContent : ''; });
        if (at === 'up') break;
        if (at || Date.now() > end) throw new Error(at || 'the page did not start');
        await new Promise((done) => setTimeout(done, 100));
      }
      await p.evaluate(READY);
      await run(0.1);
    },
    run,                                                                       // sec of the page's time, unpainted
    down: (key) => p.keyboard.down(key), up: (key) => p.keyboard.up(key),
    async tap(key, sec = 0.08) { await p.keyboard.down(key); await run(sec); await p.keyboard.up(key); await run(0.05); },
    async hold(keys, sec) {                                                    // one, or several at once; the keyboard repeats the last, as they do
      const all = [].concat(keys);
      for (const k of all) await p.keyboard.down(k);
      for (let left = sec; left > 1e-6; left -= 0.25) { await run(Math.min(0.25, left)); if (left > 0.25) await p.keyboard.down(all.at(-1)); }
      for (const k of all) await p.keyboard.up(k);
    },
    async press(selector) {                                                    // a button, by the mouse or on a phone by a thumb
      const at = await p.evaluate((s) => { const e = document.querySelector(s), r = e && e.getBoundingClientRect(); return r && r.width ? [r.left + r.width / 2, r.top + r.height / 2] : null; }, selector);
      if (!at) return false;
      if (device) await p.touchscreen.tap(...at); else await p.mouse.click(...at);
      await run(0.15);
      return true;
    },
    async drag(dx, dy = 0) {                                                   // the mouse, across the view: looks about
      const { width, height } = p.viewportSize();
      await p.mouse.move(width * 0.45, height * 0.6);
      await p.mouse.down();
      for (let i = 1; i <= 6; i++) { await p.mouse.move(width * 0.45 + (dx * i) / 6, height * 0.6 + (dy * i) / 6); await run(0.03); }
      await p.mouse.up();
    },
    // a thumb that stays down and moves: thumb('touchStart', x, y), 'touchMove', and 'touchEnd'
    thumb: (type, x = 0, y = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] }),
    async start(place) { await p.keyboard.press('\\'); await run(0.2); await p.keyboard.press(String(place)); await run(0.6); },   // START AT, by a card's number
    // the page's time passes until a test holds: an expression of o (orbitSketch), s (the readouts), c (the core); at most sec
    async until(test, sec = 60, step = 0.25) {
      for (let t = 0; t < sec; t += step) {
        if (await p.evaluate((src) => { const o = window.orbitSketch; return !!new Function('o', 's', 'c', `return (${src})`)(o, o.core.s, o.core); }, test)) return true;
        await run(step);
      }
      return false;
    },
    line: () => p.evaluate(() => ['#statusline', '#hint', '#say', '#readouts'].map((q0) => document.querySelector(q0).textContent).filter(Boolean).join(' | ')),
    said: () => p.evaluate(() => window.playClock.said.splice(0)),             // [t, where, words] since last asked
    truth: () => p.evaluate(() => { const o = window.orbitSketch, s = o.core.s; return { t: s.t, auto: s.auto, crashed: s.crashed, alt: s.alt, tas: s.tas, vs: s.vs, g: s.g, prop: s.prop, ring: s.ringRange, warp: o.state.warp, view: o.ctx.VIEWS[o.state.view] }; }),
    // What of the craft the page's panels hide, 0 to 1, and which: its box on the screen under each panel's. (Panels drawn in a
    // canvas over the whole view are not counted: look at a picture for those.)
    covered: () => p.evaluate(() => {
      const o = window.orbitSketch, c = o.ctx, out = { share: 0, by: [] };
      if (!c.axes || !o.craft.group.visible) return out;
      const v = c.camera.position.clone(), xs = [], ys = [], go = (a, b, k) => a.map((x, i) => x + b[i] * k);
      for (const [f, r] of [[18, 0], [-15, -11], [-15, 11]]) for (const d of [-4, 3]) {
        v.set(...c.rel(go(go(go(c.P, c.axes.fwd, f), c.axes.right, r), c.axes.down, d))).project(c.camera);
        xs.push(((v.x + 1) / 2) * innerWidth); ys.push(((1 - v.y) / 2) * innerHeight);
      }
      const [l, t, r, b] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      for (const e of document.querySelectorAll('#hud > :not(canvas, .mark, #buttons, #touch, #say), #hud .group')) {
        const q0 = e.getBoundingClientRect(), look = getComputedStyle(e);
        if (look.display === 'none' || look.visibility === 'hidden' || Number(look.opacity) < 0.05) continue;
        const a = (Math.max(0, Math.min(r, q0.right) - Math.max(l, q0.left)) * Math.max(0, Math.min(b, q0.bottom) - Math.max(t, q0.top))) / ((r - l) * (b - t));
        if (a > 0) { out.share += a; out.by.push(e.id || e.dataset.group); }
      }
      return out;
    }),
    // a picture, the reflections brought up to date first; no time passes. Returns its file.
    async shot(name = 'play', { reflect = true } = {}) {
      await p.evaluate((mirrors) => {
        const C = window.playClock, was = C.reflected;
        if (mirrors && window.orbitSketch.quality.settings.envMap) { C.reflects = true; for (let i = 0; i < 60 && C.reflected === was; i++) C.run(1, 1e-3, false); C.reflects = false; }
        C.run(1, 1e-3, true);
      }, reflect);
      mkdirSync(out, { recursive: true });
      const file = join(out, `${name}.png`), { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(file, Buffer.from(data, 'base64'));
      return file;
    },
    // n pictures, sec apart, and the sheet they are put on
    async strip(name, n, sec, cols = 3) {
      const files = [];
      for (let i = 0; i < n; i++) { if (i) await run(sec); files.push(await hands.shot(`${name}-${i}`, { reflect: i % 3 === 0 })); }
      return hands.sheet(name, files, cols);
    },
    async sheet(name, files, cols = 3, width = 640) {   // pictures on one sheet, a JPEG
      const s = await browser.newPage({ viewport: { width: cols * (width + 4) + 4, height: 400 } });
      await s.setContent(`<body style="margin:4px;background:#222;display:grid;grid-template-columns:repeat(${cols},${width}px);gap:4px">${files.map((f) => `<img style="width:100%" src="data:image/png;base64,${readFileSync(f).toString('base64')}">`).join('')}`);
      const file = join(out, `${name}.jpg`);
      await s.screenshot({ path: file, type: 'jpeg', quality: 88, fullPage: true });
      await s.close();
      return file;
    },
    faults: () => faults.splice(0),                                            // what the page threw since last asked
    async close() { await context.close(); if (own) await browser.close(); },
  };
  await hands.open();
  return hands;
}

// ---- on a port -----------------------------------------------------------------------------------------------------------

async function serve() {
  const { values: v } = parseArgs({ options: { port: { type: 'string', default: '9400' }, q: { type: 'string', default: 'low' }, size: { type: 'string', default: '1366x641' }, query: { type: 'string', default: '' },
    device: { type: 'string' }, side: { type: 'boolean', default: false }, page: { type: 'string', default: PAGE }, out: { type: 'string', default: OUT } } });
  const size = v.size.split('x').map(Number);
  if (size.length !== 2 || !size.every((x) => x > 0)) throw new Error(`--size wants a width and a height, 1366x641, not ${v.size}`);
  const hands = await play({ ...v, page: resolve(v.page), out: resolve(v.out), size, device: v.device || null });
  const Piece = Object.getPrototypeOf(async () => {}).constructor, S = {};
  let last = Promise.resolve();
  createServer((ask, answer) => {
    let body = '';
    ask.on('data', (d) => { body += d; });
    ask.on('end', () => {
      last = last.then(async () => {
        const said = [], log = (...a) => said.push(a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' '));
        try {
          const back = await new Piece('S', 'log', ...Object.keys(hands), body)(S, log, ...Object.values(hands));
          if (back !== undefined) log(back);
        } catch (e) { log(`failed: ${e.stack || e}`); }
        for (const f of hands.faults()) log(`the page threw: ${f}`);
        answer.end(`${said.join('\n')}\n`);
      });
    });
  }).listen(Number(v.port), '127.0.0.1', () => console.log(`playing: post to http://127.0.0.1:${v.port}/ ; pictures in ${resolve(v.out)}`));
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) serve().catch((e) => { console.error(e.message || e); process.exit(1); });
