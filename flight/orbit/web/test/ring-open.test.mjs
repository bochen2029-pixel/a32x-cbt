// The open Ring in the built page, in Chromium: drawn when the core says so and only then; the roofed one drawn again,
// part for part, when it says otherwise; and seen from over it, a green and blue land by day that is dark but not black
// by night, with its shadow where the Sun's straight line says, and no pixel anywhere that is not a number. Build first (tools/build.mjs). Skipped without a built
// page or without Playwright and its Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { ROUND, placeAt } from '../src/ring-land.js';
import { sunOver } from '../src/ring-sun.js';

const require = createRequire(import.meta.url);
const page = new URL('../../build-web/index.html', import.meta.url);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { /* not installed here */ }
const why = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

// The page at a tier in a world, the flight standing still, 25 km from the Ring; errors: what it or its shaders complained of.
async function open(browser, query) {
  const p = await browser.newPage({ viewport: { width: 320, height: 180 } }), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 600)); });
  await p.goto(`${page.href}?at=775&res=fixed&${query}&world=roofed`);
  await p.waitForFunction(() => window.orbitSketch || /^Failed/.test((document.querySelector('#status') || {}).textContent || ''), null, { timeout: 240000 });
  await p.evaluate(async () => {
    const o = window.orbitSketch;
    if (!o) throw new Error(document.querySelector('#status').textContent);
    Object.defineProperty(o.state, 'debt', { get: () => 0, set: () => {}, configurable: true });
    window.frames_ = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(() => r())); };
    // what the Ring draws: each mesh's name or material, its triangles or points, sorted
    window.parts = () => {
      const out = [];
      o.ring.body.parent.parent.traverse((m) => { if (m.isMesh || m.isPoints) { const g = m.geometry; out.push(`${m.name || m.material.type} ${g.index ? g.index.count : g.attributes.position.count} ${m.isInstancedMesh ? m.count : 1}`); } });
      return out.sort();
    };
    await window.frames_(2);
  });
  return { p, errors };
}

test('the open world is drawn when the core says so; back in the roofed one the Ring is what it was, part for part', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(browser, 'q=low');
    const r = await p.evaluate(async () => {
      const o = window.orbitSketch, has = (x) => window.parts().some((n) => n.startsWith(x));
      const first = { open: o.core.ringAir.open, land: has('open.'), parts: window.parts() };
      o.command('world');
      await window.frames_(3);
      const second = { open: o.core.ringAir.open, land: has('open.ground') && has('open.walls') && has('open.lamps'), marks: has('deck.floor') && has('deck.lamps') };
      o.command('world');
      await window.frames_(3);
      return { first, second, third: { open: o.core.ringAir.open, land: has('open.'), parts: window.parts() } };
    });
    assert.deepEqual([r.first.open, r.first.land], [0, false], 'the roofed world to begin with, and no open land');
    assert.deepEqual([r.second.open, r.second.land, r.second.marks], [1, true, true], 'the open one, its ground, walls and lamps, and the flight deck in it');
    assert.deepEqual([r.third.open, r.third.land], [0, false], 'and the roofed one again');
    assert.deepEqual(r.third.parts, r.first.parts, 'drawn as it was');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('from over it the land is green, its lakes blue, its night dark but not black, and its shade where the Sun\'s line is cut', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    // a lake's middle; and grass with nothing else for 30 m about it, at one s on both sides of the band
    const lake = [7400, 60], grass = (s, c) => [-30, 0, 30].every((x) => [-30, 0, 30].every((y) => ['meadow', 'park'].includes(placeAt(s + x, c + y).kind)));
    let S = 0;
    while (S < ROUND && !(grass(S, 330) && grass(S, -330))) S += 20;
    assert.ok(S < ROUND, 'grass on both sides somewhere');
    for (const tier of ['low', 'medium']) {
      const { p, errors } = await open(browser, `q=${tier}&world=open`);
      const look = (s, c, sunUp) => p.evaluate(async ({ s, c, sunUp }) => {
        const o = window.orbitSketch, R = 5000, a = s / R, V3 = o.ctx.camera.position.constructor;
        const sun = () => { const q = o.core.s, S = [q.sunE, q.sunN, q.sunU], x = [q.ringRefE, q.ringRefN, q.ringRefU], y = [q.ringAxE, q.ringAxN, q.ringAxU], z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], d = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2]; return [d(S, x), d(S, y), d(S, z)]; };
        // the core on until the Sun stands where asked over the place (the cosine to straight up)
        const up = () => { const d = sun(); return -(d[0] * Math.sin(a) + d[2] * Math.cos(a)); };
        for (let i = 0; i < 200 && Math.abs(up() - sunUp) > 0.03; i++) o.core.step(20);
        if (!window.eye) {
          const was = o.ring.update.bind(o.ring), earth = o.earth.update.bind(o.earth);
          o.ring.update = (rel, y, x, ...rest) => {
            const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
            window.world = (q) => [0, 1, 2].map((i) => x[i] * q[0] + y[i] * q[1] + z[i] * q[2]);
            const e = window.world(window.eye.at);
            for (let i = 0; i < 3; i++) rel[i] = -e[i];
            was(rel, y, x, ...rest);
          };
          o.earth.update = (camera, ...rest) => { camera.up.set(...window.world([0, 1, 0])); camera.lookAt(new V3(...window.world(window.eye.down))); camera.updateMatrixWorld(); o.craft.group.visible = false; earth(camera, ...rest); };
        }
        const r = R - 260;   // the eye 260 m up, looking straight down
        window.eye = { at: [r * Math.sin(a), c, r * Math.cos(a)], down: [Math.sin(a), 0, Math.cos(a)] };
        await window.frames_(3);
        const gl = o.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
        const keep = new Promise((done) => { const render = o.pipeline.render.bind(o.pipeline); o.pipeline.render = (d) => { render(d); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); o.pipeline.render = render; done(); }; });
        await keep;
        let m = [0, 0, 0], n = 0;   // the mean of the middle eighth: 37 m across
        for (let j = Math.floor(h * 0.44); j < h * 0.56; j++) for (let i = Math.floor(w * 0.44); i < w * 0.56; i++) { for (let k = 0; k < 3; k++) m[k] += px[(j * w + i) * 4 + k]; n++; }
        return { rgb: m.map((v) => v / n), sun: sun() };
      }, { s, c, sunUp });
      const water = await look(...lake, 0.85), field = await look(S, 330, 0.85), night = await look(S, 330, -0.8), wnight = await look(...lake, -0.8);
      const [r, g, b] = water.rgb, [R, G, B] = field.rgb;
      assert.ok(b > r + 15 && b >= g, `${tier}: the lake by day ${water.rgb.map((v) => v.toFixed(0))}`);
      assert.ok(G > R + 5 && G > B + 25, `${tier}: a green field by day ${field.rgb.map((v) => v.toFixed(0))}`);
      const sum = (v) => v.rgb[0] + v.rgb[1] + v.rgb[2];
      assert.ok(sum(night) < 0.6 * sum(field) && sum(night) > 15, `${tier}: by night ${night.rgb.map((v) => v.toFixed(0))}, by day ${field.rgb.map((v) => v.toFixed(0))}`);
      assert.ok(sum(wnight) < sum(water), `${tier}: the lake darker by night`);
      // the Sun as high over both sides: the grass under the wall it comes in over is in that wall's shade, the other not
      const side = Math.sign(field.sun[1]), at = (c) => { const a = S / 5000; return sunOver([5000 * Math.sin(a), c, 5000 * Math.cos(a)], field.sun); };
      assert.ok(at(side * 330) < 0.01 && at(-side * 330) > 0.99, `by the straight line, ${at(side * 330)} and ${at(-side * 330)}`);
      const shade = await look(S, side * 330, 0.42), sunlit = await look(S, -side * 330, 0.42);
      assert.ok(sum(shade) < 0.75 * sum(sunlit), `${tier}: under the Sun's wall ${shade.rgb.map((v) => v.toFixed(0))}, across from it ${sunlit.rgb.map((v) => v.toFixed(0))}`);
      assert.deepEqual(errors, []);
      await p.close();
    }
  } finally { await browser.close(); }
});

test('every pixel is a number, from the valley all the way round the wheel, by day and by night', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(browser, 'q=medium&world=open');
    const bad = await p.evaluate(async () => {
      const o = window.orbitSketch, V3 = o.ctx.camera.position.constructor, R = 5000, out = [];
      const P = (s, c, h) => [(R - h) * Math.sin(s / R), c, (R - h) * Math.cos(s / R)];
      let eye = null, world = null;
      const was = o.ring.update.bind(o.ring), earth = o.earth.update.bind(o.earth);
      o.ring.update = (rel, y, x, ...rest) => {
        const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
        world = (q) => [0, 1, 2].map((i) => x[i] * q[0] + y[i] * q[1] + z[i] * q[2]);
        const e = world(eye.at);
        for (let i = 0; i < 3; i++) rel[i] = -e[i];
        was(rel, y, x, ...rest);
      };
      o.earth.update = (camera, ...rest) => {
        const l = Math.hypot(eye.at[0], eye.at[2]);
        camera.up.set(...world([-eye.at[0] / l, 0, -eye.at[2] / l]));
        camera.lookAt(new V3(...world([0, 1, 2].map((i) => eye.to[i] - eye.at[i]))));
        camera.updateMatrixWorld();
        o.craft.group.visible = false;
        earth(camera, ...rest);
      };
      // along the band from four places, low and high; and at a wall from 60 m off
      const looks = [[6180, -160, 26, 6900, -40, 60], [1700, 90, 45, 1100, -40, 100], [17000, 0, 200, 16000, 0, 300], [24000, 200, 8, 24900, 100, 90], [9000, 400, 30, 9080, 470, 120], [4300, 0, 60, 3500, 0, 10]];
      for (let turn = 0; turn < 2; turn++) {
        for (const [s, c, h, s1, c1, h1] of looks) {
          eye = { at: P(s, c, h), to: P(s1, c1, h1) };
          await window.frames_(3);
          const t = o.pipeline.target, px = new Uint16Array(t.width * t.height * 4);
          o.renderer.readRenderTargetPixels(t, 0, 0, t.width, t.height, px);
          let n = 0, lit = 0;
          for (let i = 0; i < px.length; i += 4) { for (let k = 0; k < 3; k++) if ((px[i + k] & 0x7c00) === 0x7c00) { n++; break; } if (px[i] > 0x2000) lit++; }   // no number, or none a half can hold
          out.push({ s, turn, n, lit: lit / (t.width * t.height) });
        }
        o.core.step(3500);   // half a turn on: night where it was day
      }
      return out;
    });
    for (const b of bad) {
      assert.ok(b.lit > 0.2, `the picture was read: ${(100 * b.lit).toFixed(0)} % of it lit from s ${b.s}`);
      assert.equal(b.n, 0, `${b.n} pixels that are no number, from s ${b.s}, turn ${b.turn}`);
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
