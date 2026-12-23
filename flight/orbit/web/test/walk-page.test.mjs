// The walk in the open world on the built page, in Chromium: Enter on a pad lets the pilot out beside the craft, the craft
// and the deck's things stand in the picture, E at the ladder takes them back aboard with their hands as they left them and
// everything borrowed given back; the hangar's screen is leant in to, run, turned round and comes home; and it starts on
// every tier without a word of complaint. Build first (tools/build.mjs). Skipped without a built page or without Playwright
// and its Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const page = process.env.ORBIT_PAGE ? new URL(`file://${process.env.ORBIT_PAGE}`) : new URL('../../build-web/index.html', import.meta.url);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { /* not installed here */ }
const why = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

async function open(browser, query, size = { width: 640, height: 360 }) {
  const p = await browser.newPage({ viewport: size });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/ReadPixels|GPU stall/.test(m.text()))) errors.push(m.text().slice(0, 300)); });
  await p.goto(`${page.href}?res=fixed&${query}`);
  await p.waitForFunction(() => window.orbitSketch || /^Failed/.test((document.querySelector('#status') || {}).textContent || ''), null, { timeout: 240000 });
  assert.equal(await p.evaluate(() => Boolean(window.orbitSketch)), true, await p.evaluate(() => document.querySelector('#status').textContent));
  await p.evaluate(() => {   // the page's own clock put aside: frames are asked for one at a time
    const o = window.orbitSketch;
    Object.defineProperty(o.state, 'debt', { get: () => 0, set: () => {} });
    window.key = (k, type = 'keydown') => window.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true }));
    window.tap = (k) => { window.key(k); window.key(k, 'keyup'); };
    window.frames = (n, dt = 1 / 30) => { const v = o.ctx.walk.v; for (let i = 0; i < n; i++) if (v.on) { if (i === n - 1) v.hudNext = 0; o.ctx.walk.frame(dt); } };   // its words at the last of them
    window.said = () => document.getElementById('say').textContent;
    window.line = () => document.getElementById('statusline').textContent;
    window.next = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));   // the page's own frames: a command's key is taken up in one
  });
  return { p, errors };
}

test('Enter on a pad lets the pilot out, and E at the ladder takes them back with everything as it was', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(browser, 'q=low&world=open&scene=deck');
    const r = await p.evaluate(async () => {
      const o = window.orbitSketch, ctx = o.ctx;
      await window.next();
      const out = {}, marks = () => ctx.ring.spin.getObjectByName('deck-marks'), shapes = () => marks().children.map((m) => `${m.geometry.uuid} ${m.isInstancedMesh ? m.visible : '-'}`).join('|');
      Object.assign(ctx.input.hands, { trim: 0.21, throttle: 0 });
      out.hands0 = { ...ctx.input.hands };
      out.look0 = { ...ctx.input.look };
      out.shapes0 = shapes();
      out.exposure0 = ctx.renderer.toneMappingExposure;
      window.tap('Enter');
      await window.next();
      out.on = ctx.walk.v.on;
      out.said = window.said();
      const v = ctx.walk.v;
      if (!out.on) return out;
      out.down = Boolean(v.down);
      const high = Math.hypot(v.core.o.eyeX, v.core.o.eyeZ);
      window.frames(1);
      out.line = window.line();
      // down the ladder: the eye comes down from the sill, and any key after half a second is down it at once
      window.frames(100);
      out.landed = v.down === null;
      out.craft = { seen: ctx.craft.group.visible, near: Math.hypot(v.core.o.craftS - v.core.o.s, v.core.o.craftC - v.core.o.c), home: ctx.craft.group.parent === v.stage.scene, yard: v.stage.yard.group.parent === v.stage.scene };
      out.eye = Math.abs(Math.hypot(v.core.o.eyeX, v.core.o.eyeZ) - high) < 0.01;
      out.shapes1 = shapes();
      // away from it with the flight's own keys, which are the throttle's and the stick's
      window.key('w'); window.key('Shift');
      window.frames(75);
      window.key('w', 'keyup'); window.key('Shift', 'keyup');
      out.walked = v.core.o.walked;
      out.flightGoesOn = ctx.core.s.t;
      // a ball thrown: its path and the Earth's
      window.tap('f'); window.frames(3); window.key('g'); window.frames(1); window.key('g', 'keyup'); window.frames(45);
      out.paths = [v.play.flown.n, v.play.earth.n];
      window.tap('x');
      await window.next();
      out.waits = window.said();
      window.tap('Backspace');
      await window.next();
      out.back = window.said();
      window.tap('e');
      window.frames(2);
      out.off = !v.on && !document.body.classList.contains('walking');
      out.aboard = window.said();
      out.hands1 = { ...ctx.input.hands };
      out.look1 = { ...ctx.input.look, dragging: out.look0.dragging };
      out.shapes2 = shapes();
      out.exposure1 = ctx.renderer.toneMappingExposure;
      await window.next();
      out.given = ctx.craft.group.parent !== v.stage.scene && ctx.ring.group.parent !== v.stage.scene;
      return out;
    });
    assert.deepEqual(errors, []);
    assert.equal(r.on, true, `not let out: ${r.said}`);
    assert.match(r.said, /Down on the deck/);
    assert.match(r.line, /^WALK · THE DECK/);
    assert.ok(r.down && r.landed, 'down the ladder');
    assert.ok(r.craft.seen && r.craft.home && r.craft.yard && r.craft.near > 5 && r.craft.near < 14, JSON.stringify(r.craft));
    assert.notEqual(r.shapes1, r.shapes0, 'the deck\'s marks as the feet have them');
    assert.ok(r.walked > 6 && r.flightGoesOn > 3, `${r.walked} m in ${r.flightGoesOn} s`);
    assert.ok(r.paths[0] > 10 && r.paths[1] > 10, `paths of ${r.paths} points`);
    assert.match(r.waits, /keys wait/);
    assert.match(r.back, /ladder/);
    assert.equal(r.off, true);
    assert.match(r.aboard, /as you left it/);
    assert.deepEqual(r.hands1, r.hands0, 'the pilot\'s hands');
    assert.deepEqual(r.look1, r.look0, 'the pilot\'s view');
    assert.equal(r.shapes2, r.shapes0, 'the deck\'s marks as the flight has them');
    assert.equal(r.exposure1, r.exposure0);
    assert.equal(r.given, true, 'the craft and the Ring given back');
  } finally {
    await browser.close();
  }
});

test('the hangar\'s screen: E leans in, Space runs it, R turns it round, and it comes home to the letters', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(browser, 'q=medium&world=open&walk=craft');
    const r = await p.evaluate(() => {
      const v = window.orbitSketch.ctx.walk.v, out = {}, gas = v.terminal.screen.gas, start = gas.copy();
      window.frames(100);
      v.core.put(2042.1, 138.2);
      v.look.heading = Math.PI;
      window.frames(2);
      out.hint = document.getElementById('hint').textContent;
      window.key('e'); window.frames(12); window.key('e', 'keyup'); window.frames(14);   // held a while: once is once
      out.reading = [v.readingOn, v.reading];
      const s0 = v.core.o.s;
      window.key('w'); window.tap(' '); window.frames(120); window.key('w', 'keyup');
      out.stood = Math.abs(v.core.o.s - s0) < 0.01 && v.core.o.jumps === 0;
      out.ran = gas.steps;
      out.scattered = !gas.same(start);
      window.tap('r');
      let n = 0;
      while (gas.steps > 0 && n++ < 600) window.frames(1);
      window.frames(1);
      out.home = [gas.steps, gas.same(start), v.terminal.screen.way];
      out.status = window.line();
      window.tap(' '); window.frames(30); window.tap('Escape'); window.frames(30);
      out.left = [v.readingOn, v.reading];
      const far = gas.steps;
      window.frames(30);
      out.goesOn = gas.steps > far;
      return out;
    });
    assert.deepEqual(errors, []);
    assert.match(r.hint, /look at the screen/);
    assert.deepEqual(r.reading, [true, 1]);
    assert.ok(r.ran > 200 && r.scattered, `${r.ran} steps`);
    assert.equal(r.stood, true, 'leant in, the walker\'s keys are the screen\'s');
    assert.deepEqual(r.home, [0, true, 0], 'home, and stopped there');
    assert.match(r.status, /HOME, TO THE LAST BIT/);
    assert.deepEqual(r.left, [false, 0]);
    assert.equal(r.goesOn, true, 'it runs on while nobody looks');
  } finally {
    await browser.close();
  }
});

test('the open walk starts on every tier, and on a phone', { skip: why, timeout: 900000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    for (const [q, size] of [['q=low', { width: 390, height: 664 }], ['q=high', { width: 640, height: 360 }]]) {
      const { p, errors } = await open(browser, `${q}&world=open&walk=craft`, size);
      const r = await p.evaluate(() => { window.frames(100); const v = window.orbitSketch.ctx.walk.v; v.core.put(2090, 116); window.frames(3); return [v.on, window.line()]; });
      assert.deepEqual(errors, [], q);
      assert.equal(r[0], true, q);
      assert.match(r[1], /^WALK · THE HANGAR/, q);
      await p.close();
    }
  } finally {
    await browser.close();
  }
});
