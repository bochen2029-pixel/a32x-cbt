// The open Ring from outside and from afar. Thin things thin out instead of breaking up; its rims have few lamps, and one flash
// that runs round them the way the wheel turns; its numbers are read the right way round from where they are seen; and in the
// built page, from 25 km out on the axis, the half that has day is green and the half that has night is lit, gold. The last is
// skipped without a built page (tools/build.mjs) or without Playwright and its Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { RING } from '../src/core.js';
import { LEAST_PX, drawn, lights, reads } from '../src/ring-plan.js';
import { SETTINGS } from '../src/quality.js';

test('a girder hides as much of what is behind it however far off it is, and is never too thin to be drawn whole', () => {
  for (const half of [0.55, 1.3, 9]) for (const px of [0.001, 0.4, 2, 12, 55]) {
    const d = drawn(half, px);
    assert.ok(Math.abs(d.half * d.cover - half) < 1e-9, `${half} m a side at ${px} m a pixel hides ${d.half * d.cover}`);
    assert.ok(2 * d.half >= LEAST_PX * px - 1e-9, `and is ${(2 * d.half / px).toFixed(2)} pixels wide`);
    assert.ok(d.cover <= 1 && (2 * half < LEAST_PX * px || d.cover === 1), 'near to it is drawn as it stands');
  }
});

test('the open Ring\'s rims have a lamp to each ten degrees, and a flash that runs round them once in its period, spinward', () => {
  for (const tier of ['low', 'medium', 'high']) {
    const all = lights(SETTINGS[tier].ring, true).spin, rim = all.filter((l) => { const r = Math.hypot(l.p[0], l.p[2]); return r > RING.rim && r < RING.rim + 10; });
    assert.equal(rim.filter((l) => !l.blink).length, 72, `${tier}: steady lamps on the two rims`);
    assert.ok(all.length < 0.5 * lights(SETTINGS[tier].ring).spin.length, `${tier}: ${all.length} lamps in all, fewer than half the roofed Ring's`);
    const run = rim.filter((l) => l.blink && l.p[1] < 0), T = run[0].blink[0];
    const lit = (t) => run.filter((l) => ((t / T + l.blink[1]) % 1) < l.blink[2]).map((l) => Math.atan2(l.p[0], l.p[2]));   // as glow.js has it
    let turned = 0, last = null;
    for (let t = 0; t < T; t += T / 72) {
      const on = lit(t);
      assert.ok(on.length >= 1 && on.length <= 2, `${on.length} of the run lit at once`);
      const a = Math.atan2(on.reduce((x, v) => x + Math.sin(v), 0), on.reduce((x, v) => x + Math.cos(v), 0));
      if (last !== null) turned += Math.atan2(Math.sin(a - last), Math.cos(a - last));
      last = a;
    }
    assert.ok(Math.abs(turned - 2 * Math.PI) < 0.35, `${tier}: it has gone ${((turned * 180) / Math.PI).toFixed(0)} degrees, spinward`);
  }
});

test('the hull\'s numbers read from left to right for someone outside with their tops up', () => {
  // at angle 0 of the wheel spinward is +x; each face with the way it looks and the way its figures' tops point (ring-hull.js)
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  for (const [name, n, top] of [['hull, the far edge', [0, 0, 1], [0, -1, 0]], ['hull, the port\'s edge', [0, 0, 1], [0, 1, 0]], ['the far face', [0, 1, 0], [0, 0, -1]], ['the port\'s face', [0, -1, 0], [0, 0, -1]]]) {
    const look = n.map((v) => -v), right = cross(look, top);   // whoever looks along look with top up has this to the right
    assert.equal(reads(n, top) * right[0], 1, `${name}: the next figure is to the right`);
  }
});

const require = createRequire(import.meta.url);
const page = new URL('../../build-web/index.html', import.meta.url);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { /* not installed here */ }
const why = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;

test('from 25 km the wheel is green where it is day in there, and gold where it is night', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    for (const tier of ['low', 'medium']) {
      const p = await browser.newPage({ viewport: { width: 800, height: 450 } }), errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 600)); });
      await p.goto(`${page.href}?at=775&res=fixed&q=${tier}&world=open`);
      await p.waitForFunction(() => window.orbitSketch || /^Failed/.test((document.querySelector('#status') || {}).textContent || ''), null, { timeout: 240000 });
      const seen = await p.evaluate(async ({ rim, hull }) => {
        const o = window.orbitSketch, V3 = o.ctx.camera.position.constructor, OUT = 25000;
        Object.defineProperty(o.state, 'debt', { get: () => 0, set: () => {}, configurable: true });
        const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(() => r())); };
        const was = o.ring.update.bind(o.ring), earth = o.earth.update.bind(o.earth);
        let world = null, cam = null;
        o.ring.update = (rel, y, x, ...rest) => {   // the eye out on the axis, on the port's side
          const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
          world = (q) => [0, 1, 2].map((i) => x[i] * q[0] + y[i] * q[1] + z[i] * q[2]);
          const e = world([0, -OUT, 0]);
          for (let i = 0; i < 3; i++) rel[i] = -e[i];
          was(rel, y, x, ...rest);
        };
        o.earth.update = (camera, ...rest) => { cam = camera; camera.up.set(...world([0, 0, 1])); camera.lookAt(new V3(...world([0, 1, 0]))); camera.updateMatrixWorld(); o.craft.group.visible = false; earth(camera, ...rest); };
        await frames(4);
        const gl = o.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
        await new Promise((done) => { const render = o.pipeline.render.bind(o.pipeline); o.pipeline.render = (d) => { render(d); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); o.pipeline.render = render; done(); }; });
        // Each pixel of the near rim wall's outer half, where the look goes through its glass to the land, by the hour inside: up from the floor is toward the axis
        const S = o.ring.sunLocal, k = (h / 2) / Math.tan((cam.fov * Math.PI) / 360) / (OUT - 500), r0 = (rim + 0.45 * (hull - rim)) * k, r1 = (hull - 45) * k;
        const day = [0, 0, 0, 0], night = [0, 0, 0, 0];   // seen from the port's side with z up, +x is to the right
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
          const u = i + 0.5 - w / 2, v = j + 0.5 - h / 2, r = Math.hypot(u, v);
          if (r < r0 || r > r1) continue;
          const up = -((u * S.x + v * S.z) / r), to = up > 0.6 ? day : up < -0.6 ? night : null;
          if (to) { for (let c = 0; c < 3; c++) to[c] += px[(j * w + i) * 4 + c]; to[3]++; }
        }
        return { day: day.slice(0, 3).map((v) => v / day[3]), night: night.slice(0, 3).map((v) => v / night[3]), n: [day[3], night[3]] };
      }, { rim: RING.rim, hull: RING.hull });
      const say = (v) => v.map((x) => x.toFixed(0)).join(' ');
      assert.ok(seen.n[0] > 100 && seen.n[1] > 100, `${tier}: ${seen.n} pixels of each`);
      assert.ok(seen.day[1] > seen.day[0] + 6 && seen.day[1] > seen.day[2] + 12 && seen.day[1] > 95, `${tier}: by day green, and bright: ${say(seen.day)}`);
      assert.ok(seen.night[0] > seen.night[1] + 6 && seen.night[1] > seen.night[2] + 10 && seen.night[0] > 95, `${tier}: by night gold, and bright: ${say(seen.night)}`);
      assert.deepEqual(errors, []);
      await p.close();
    }
  } finally { await browser.close(); }
});
