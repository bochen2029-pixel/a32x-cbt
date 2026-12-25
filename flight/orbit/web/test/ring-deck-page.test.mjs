// The flight deck in the built page, in Chromium: drawn in either world, in a few dozen draws, with no complaint from a shader at any tier;
// its pad's floods up for the craft that lands there and not for another, the craft lit by them, its crew behind the fence until the
// drive stops and at the craft a minute later; the plating bright under a lamp and dark between. Build first (tools/build.mjs).
// Skipped without a built page or without Playwright and its Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const page = new URL('../../build-web/index.html', import.meta.url);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { /* not installed here */ }
const why = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

async function open(browser, query, size = { width: 320, height: 180 }) {
  const p = await browser.newPage({ viewport: size }), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' || /THREE/.test(m.text())) errors.push(m.text().slice(0, 900)); });
  await p.goto(`${page.href}?at=775&res=fixed&${query}`);
  await p.waitForFunction(() => window.orbitSketch || /^Failed/.test((document.querySelector('#status') || {}).textContent || ''), null, { timeout: 240000 });
  await p.evaluate(async () => {
    const o = window.orbitSketch;
    if (!o) throw new Error(document.querySelector('#status').textContent);
    Object.defineProperty(o.state, 'debt', { get: () => 0, set: () => {}, configurable: true });
    window.frames_ = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(() => r())); };
    window.until_ = (test) => { const f = new Function('s', 'k', `return (${test});`), c = o.core; for (let n = 0; !f(c.s, c.deck); n++) { if (c.s.crashed > 0 || n > 4e5) throw new Error(`not reached: ${test}`); c.step(10); } };
    // the deck's meshes by name, and whether each is drawn
    window.deck_ = () => Object.fromEntries(o.ring.deck.group.children.flatMap((m) => (m.isGroup ? m.children : [m])).map((m) => [m.name, { on: m.visible && m.parent.visible, n: m.geometry.instanceCount ?? 1 }]));
    await window.frames_(2);
  });
  return { p, errors };
}

test('a landing at low in the open Ring: the pad\'s floods, the crew, the light on the plating', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(browser, 'q=low&world=open');
    const r = await p.evaluate(async () => {
      const o = window.orbitSketch, D = () => o.ring.deck.deck, out = {};
      o.command('approach'); window.until_('s.portRange < 5');
      await window.frames_(2);
      out.waiting = D().uPad.value.toArray();
      o.command('deck'); window.until_('k.phase >= 4 && k.height < 30');
      await window.frames_(3);
      const pad = Math.round(o.core.deck.pad), crew = () => o.ring.deck.life.sets.people, own = (n) => { const a = crew().at.aPlace.array, out = []; for (let i = 0; i < n; i++) { const x = a[i * 3], z = a[i * 3 + 2], s = (Math.atan2(x, z) - Math.PI / 6) * 5000 - (pad - 1) * 400; out.push(Math.hypot(s, a[i * 3 + 1])); } return out; };
      out.pad = pad;
      out.coming = { pads: D().uPad.value.toArray(), yours: D().uYours.value.toArray(), fire: D().uFireLight.value[0].z, crew: own(9), strike: o.ring.deck.strike.uStrike.value.w };
      window.until_('k.phase === 7 && s.auto === 0'); window.until_('s.t - k.tdT > 2');
      await window.frames_(3);
      const u = o.craft.uniforms;
      out.down = { yours: D().uYours.value.toArray(), hot: D().uHot.value.toArray(), steam: o.ring.deck.strike.uSteam.value.w, crew: own(9), floods: o.craft.lamps.slice(2).map((l) => l.colour.x), sun: u.uSunIn.value };
      const t0 = o.core.s.t; window.until_(`s.t > ${t0 + 66}`);
      // the crew walk in by the clock: a few frames of it, as a person watching would have
      for (let i = 0; i < 24; i++) { o.core.step(150); await window.frames_(1); }
      out.later = { crew: own(9), hot: D().uHot.value.toArray() };
      const R = o.renderer; await window.frames_(1); R.info.autoReset = false; R.info.reset(); await window.frames_(1); out.calls = R.info.render.calls; R.info.autoReset = true;
      out.parts = window.deck_();
      return out;
    });
    assert.ok(r.waiting.every((v) => Math.abs(v - r.waiting[0]) < 1e-6 && v < 0.4), `the floods banked low while no one comes: ${r.waiting}`);
    r.coming.pads.forEach((v, k) => assert.ok(k === r.pad ? v > 0.95 : v < 0.4, `the pad's floods up and the others' not: ${r.coming.pads}`));
    assert.ok(r.coming.yours[0] === r.pad && r.coming.yours[1] > 0.95 && r.coming.fire > 20 && r.coming.strike > 0.1, JSON.stringify(r.coming));
    assert.ok(r.coming.crew.every((d) => d > 38) && r.down.crew.every((d) => d > 38), `everyone behind the fence while the drive is lit, and 2 s after: ${r.coming.crew.map((d) => d.toFixed(0))}`);
    assert.ok(Math.max(...r.down.hot) > 0.5 && r.down.steam > 0.3, 'the grating hot, and steaming');
    assert.ok(r.later.crew.filter((d) => d < 26).length >= 8, `at the craft: ${r.later.crew.map((d) => d.toFixed(0))}`);
    assert.ok(Math.max(...r.later.hot) < 0.4 * Math.max(...r.down.hot), 'the grating cooler');
    for (const n of ['deck.floor', 'deck.walls', 'deck.built', 'deck.lamps', 'deck.moving', 'deck.people', 'deck.spray']) assert.ok(r.parts[n], `${n} is there`);
    assert.ok(r.calls < 75, `${r.calls} draws a frame`);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

for (const [tier, world] of [['medium', 'open'], ['medium', 'roofed'], ['ultra', 'open']]) {
  test(`at ${tier}, the ${world} Ring's deck: no shader complains, the plating is bright under the floods and dark without them`, { skip: why, timeout: 600000 }, async () => {
    const browser = await chromium.launch({ args: ARGS });
    try {
      const { p, errors } = await open(browser, `q=${tier}&world=${world}`, { width: 256, height: 144 });
      const r = await p.evaluate(async () => {
        const o = window.orbitSketch, R = o.renderer, gl = R.getContext(), out = {};
        o.command('approach'); window.until_('s.portRange < 5'); o.command('deck'); window.until_('k.phase === 7 && s.auto === 0');
        // to the Ring's own night: the Sun under the deck
        const up = () => { const s = o.core.s, a = Math.PI / 6, y = [s.ringAxE, s.ringAxN, s.ringAxU], x = [s.ringRefE, s.ringRefN, s.ringRefU], z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; return -(Math.sin(a) * (x[0] * s.sunE + x[1] * s.sunN + x[2] * s.sunU) + Math.cos(a) * (z[0] * s.sunE + z[1] * s.sunN + z[2] * s.sunU)); };
        for (let n = 0; up() > -0.5 && n < 400; n++) o.core.step(25);
        Object.assign(o.ctx.input.look, { az: Math.PI, el: 0.62, dist: 62 });   // down on the plating, the city's lights out of the picture
        await window.frames_(3);
        // the picture's lower middle, plating near the pad, as bytes
        const mean = async () => { await window.frames_(2); return new Promise((done) => requestAnimationFrame(() => { const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, n = Math.floor(w * 0.5), m = Math.floor(h * 0.2), px = new Uint8Array(n * m * 4); R.setRenderTarget(null); gl.readPixels(Math.floor(w * 0.25), Math.floor(h * 0.12), n, m, gl.RGBA, gl.UNSIGNED_BYTE, px); let t = 0; for (let i = 0; i < px.length; i += 4) t += px[i] + px[i + 1] + px[i + 2]; done(t / (px.length / 4) / 3); })); };
        void mean;
        const shot = async () => { const c = document.createElement('canvas'); c.width = 64; c.height = 36; let t = 0; await new Promise((done) => requestAnimationFrame(() => { c.getContext('2d').drawImage(R.domElement, 0, 0, 64, 36); done(); })); const d = c.getContext('2d').getImageData(12, 22, 40, 11).data; for (let i = 0; i < d.length; i += 4) t += d[i] + d[i + 1] + d[i + 2]; return t / (d.length / 4) / 3; };
        out.lit = await shot();
        const u = o.ring.deck.deck.uPad.value, set = u.set.bind(u);
        u.set = () => u; set(0, 0, 0);
        await window.frames_(3);
        out.dark = await shot();
        out.parts = window.deck_();
        out.shade = o.ring.deck.shade ? [o.ring.deck.shade.size, o.ring.deck.shade.drawn] : null;
        return out;
      });
      assert.ok(r.lit > 1.5 * r.dark && r.dark > 3, `under the floods ${r.lit.toFixed(0)} of 255, without them ${r.dark.toFixed(0)}`);
      assert.equal(Boolean(r.parts['deck.shafts']), world === 'open', 'shafts of light where there is air to see them by, and not in a vacuum');
      assert.equal(r.shade[1], false, 'no shadows drawn from a Sun under the deck');
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}
