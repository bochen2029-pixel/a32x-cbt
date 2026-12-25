// The walk's near world in the built page, in Chromium: every one of its shaders compiles, at medium and at high; it is
// there within its reach and the land from the air past it; the Sun's shadow of a tree lies on the paving where the
// Sun's line through the crown says, and goes when the Sun does; by night the lamps are lit; and the walk over, the Ring
// is the flight's again and the picture as bright as it was. Build first (tools/build.mjs). Skipped without a built page
// or without Playwright and its Chromium. MIT.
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

// Stand the walker's eye h over the floor at (s, c), the Sun `hour` degrees round from overhead, looking `to`, `up`
const HELPER = `window.at = async ({ s, c, h = 1.7, to = 0, up = 0, hour = 0 }) => {
  const o = window.orbitSketch, w = o.ctx.walk.v, TAU = 2 * Math.PI, fr = o.ctx.frames, th = s / 5000;
  Object.defineProperty(w, 'debt', { get: () => 0, set: () => {}, configurable: true });
  const sun = () => { const S = o.core.s, x = [S.ringRefE, S.ringRefN, S.ringRefU], z = fr.cross(x, [S.ringAxE, S.ringAxN, S.ringAxU]), d = [S.sunE, S.sunN, S.sunU]; return Math.atan2(fr.dot(d, x), fr.dot(d, z)); };
  const turn = (((sun() - th - Math.PI - hour * Math.PI / 180) % TAU) + TAU) % TAU;
  o.core.step(Math.round(turn / 0.0443 / 0.02));
  const r = 5000 - h, at = { ...w.core.o, where: 2, s, c, upTheta: th, eyeX: r * Math.sin(th), eyeY: c, eyeZ: r * Math.cos(th), feltS: 0, feltC: 0, feltH: -9.81 };
  w.prev = at; w.cur = { ...at }; w.lean = null; w.look = { heading: to * Math.PI / 180, pitch: up * Math.PI / 180 };
  if (w.world.jump) w.world.jump();
  for (let i = 0; i < 3; i++) await new Promise((r2) => requestAnimationFrame(() => r2()));
  // the picture, small: [r, g, b] by row from the top
  const cv = document.createElement('canvas'); cv.width = 32; cv.height = 18;
  const x = cv.getContext('2d'); o.ctx.walk.frame(0); x.drawImage(o.renderer.domElement, 0, 0, 32, 18);
  const p = x.getImageData(0, 0, 32, 18).data, mean = (y0, y1) => { let t = 0; for (let i = y0 * 32; i < y1 * 32; i++) t += (p[i * 4] + p[i * 4 + 1] + p[i * 4 + 2]) / 3; return t / ((y1 - y0) * 32); };
  return { all: mean(0, 18), foot: mean(12, 18), light: Boolean(w.world.near) && w.world.near.now, exposure: o.renderer.toneMappingExposure };
};`;

async function walk(browser, query) {
  const p = await browser.newPage({ viewport: { width: 320, height: 180 } }), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 900)); });
  await p.goto(`${page.href}?res=fixed&walk=floor&world=open&${query}`, { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch || /^Failed/.test((document.querySelector('#status') || {}).textContent || ''), null, { timeout: 240000 });
  await p.evaluate(HELPER);
  return { p, errors };
}

test('the near world stands about the walker at medium and at high, lit by the Sun and, when it has gone, by its lamps', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    for (const q of ['medium', 'high']) {
      const { p, errors } = await walk(browser, `q=${q}`);
      const day = await p.evaluate(() => window.at({ s: 1500, c: 26, to: 178, up: -4, hour: 0 }));
      const has = await p.evaluate(async () => {
        const N0 = window.orbitSketch.ctx.walk.v.world.near, back = N0.giveBack.bind(N0);
        let hole = null;
        N0.giveBack = () => { hole = N0.far.light.uNearM.value.toArray(); back(); };   // as it is while the frame is drawn
        // the two slices of the picture: what of the Ring each has
        const W0 = window.orbitSketch.ctx.walk.v.world, ring = window.orbitSketch.ring, whole = W0.scene.onAfterRender, slices = [], there = () => [ring.open.ground.levels.every((m) => m.visible), ring.open.trees.mesh.visible, ring.body.visible];
        W0.scene.onAfterRender = (r, s, c) => { if (c === W0.camera) slices.push([c.near < 1, ...there()]); whole(r, s, c); };
        window.orbitSketch.ctx.walk.frame(0);
        W0.scene.onAfterRender = whole;
        slices.push(['after', ...there()]);
        N0.giveBack = back;
        const N = window.orbitSketch.ctx.walk.v.world.near, L = window.orbitSketch.ring.open.light, drawn = [];
        N.group.traverse((m) => { if (m.isMesh && m.visible && (m.geometry.instanceCount ?? 1) > 0) drawn.push(m.name); });
        return { slices, drawn: [...new Set(drawn)], shades: N.shades.uniforms.uShades.value, hole, after: L.uNearM.value.toArray(), waiting: N.busy, houses: N.town.built.size };
      });
      for (const part of ['near.ground', 'near.water', 'near.house', 'near.quays', 'near.lamp', 'near.folk', 'near.grass']) assert.ok(has.drawn.includes(part), `${q}: no ${part} (${has.drawn.join(' ')})`);
      assert.ok(has.shades >= 2 && !has.waiting && has.houses > 3, `${q}: ${JSON.stringify(has)}`);
      assert.ok(has.hole && has.hole[0] > 100 && has.hole[1] > 30, 'the land from the air leaves a hole for it while a frame is drawn');
      assert.deepEqual(has.after, [0, 0, 0, 0], 'and is whole again after');
      assert.deepEqual(has.slices, [[false, true, true, true], [true, false, false, false], ['after', true, true, true]], 'the far slice has the Ring, the near one what stands by the walker, and after them all is there again');
      const night = await p.evaluate(() => window.at({ s: 1500, c: 26, to: 178, up: -4, hour: 180 }));
      const off = await p.evaluate(() => window.orbitSketch.ctx.walk.v.world.near.shades.uniforms.uShades.value);
      assert.equal(off, 0, 'no Sun, no shadow maps');
      assert.ok(day.light.vis > 0.9 && day.light.sunUp > 0.8 && night.light.vis === 0 && night.light.sunUp < -0.8, 'the Sun is overhead, then underfoot');
      assert.ok(day.foot > night.foot * 1.25 && night.foot > 12, `${q}: the paving by day ${day.foot.toFixed(0)}, by night ${night.foot.toFixed(0)}: darker, and not dark`);
      assert.ok(night.exposure > day.exposure * 1.2, 'the eye opens at night');
      assert.deepEqual(errors, [], q);
      await p.close();
    }
  } finally { await browser.close(); }
});

test('a tree\'s shadow lies where the Sun\'s line through it says, and the walk over, the page is as it was', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await walk(browser, 'q=medium');
    const r = await p.evaluate(async () => {
      const o = window.orbitSketch, w = o.ctx.walk.v;
      await window.at({ s: 700, c: -26, hour: 8, up: -30 });
      const N = w.world.near, s0 = N.at.s, c0 = N.at.c, d = w.world.sky.sun, e = N.inverse.elements, sun = [0, 1, 2].map((i) => e[i] * d[0] + e[4 + i] * d[1] + e[8 + i] * d[2]);
      // from the crown's middle down the Sun's line to the ground: a place in its shade
      const drop = (t) => { const y = t.y + t.h * 0.6; return [t.x - (sun[0] * y) / sun[1], t.z - (sun[2] * y) / sun[1]]; };
      const paved = (x, z) => N.place.waysNear(s0 + x, 4).some((q) => (q.kind === 'quay' || q.kind === 'street') && N.place.offWay(q, s0 + x, c0 + z) < -1);
      const housed = (x, z) => N.place.housesNear(s0 + x, c0 + z, 9).length > 0;
      const shade = N.trees.list.filter((t) => t.h > 7).map(drop).filter(([x, z]) => paved(x, z)).sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0];
      const cv = document.createElement('canvas'); cv.width = 24; cv.height = 24;
      const look = async (x, z) => {   // straight down at that place from 3 m, a small picture's middle
        await window.at({ s: s0 + x, c: c0 + z, h: 3, up: -89.9, hour: 8 });
        const g = cv.getContext('2d'), c = o.renderer.domElement;
        o.ctx.walk.frame(0);
        g.drawImage(c, c.width / 2 - 20, c.height / 2 - 20, 40, 40, 0, 0, 24, 24);
        const q = g.getImageData(0, 0, 24, 24).data;
        let t = 0;
        for (let i = 0; i < q.length; i += 4) t += (q[i] + q[i + 1] + q[i + 2]) / 3;
        return t / 576;
      };
      const trees = N.trees.list.slice(), clearOf = (x, z) => trees.every((t) => { const [a, b] = drop(t); return Math.hypot(a - x, b - z) > t.h * 0.8; });
      let open = null;
      for (let k = 0; k < 4000 && !open; k++) { const x = -50 + (k % 80) * 1.25, z = -40 + Math.floor(k / 80) * 1.6; if (paved(x, z) && clearOf(x, z) && !housed(x, z)) open = [x, z]; }
      const dark = shade ? await look(shade[0], shade[1]) : -1, bright = open ? await look(open[0], open[1]) : -1;
      const before = w.saved.exposure;
      o.ctx.walk.stop();
      for (let i = 0; i < 2; i++) await new Promise((r2) => requestAnimationFrame(() => r2()));
      return { dark, bright, open, shade, hole: o.ring.open.light.uNearM.value.toArray(), exposure: o.renderer.toneMappingExposure, before, home: o.ring.group.parent !== w.world.scene };
    });
    assert.ok(r.open && r.shade, 'a place in the open, and one under a crown');
    assert.ok(r.bright > r.dark * 1.5, `the paving in the open ${r.bright.toFixed(0)}, under the crown's shadow ${r.dark.toFixed(0)}`);
    assert.equal(r.exposure, r.before, 'the picture is as bright as before the walk');
    assert.ok(r.home, 'the Ring is in the flight\'s scene again');
    assert.deepEqual(r.hole, [0, 0, 0, 0], 'and whole');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
