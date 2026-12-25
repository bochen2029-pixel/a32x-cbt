// The effects in the built page: at every tier every shader of theirs compiles, seen from outside and from within, which
// a flight that never pulls hard or never comes home would not show; and flown, the drive lights, the trail is laid, the
// wing pulled hard streams, an entry burns, and in a frame that is not the flight's nothing bends the light. Build first
// (tools/build.mjs). Skipped without a built page or without Playwright and its Chromium. MIT.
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

async function open(browser, query) {
  const p = await browser.newPage({ viewport: { width: 160, height: 90 } }), said = [];
  p.on('pageerror', (e) => said.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' || /THREE\./.test(m.text())) said.push(m.text().slice(0, 700)); });
  await p.goto(`${page.href}?res=fixed&${query}`, { timeout: 300000 });
  await p.waitForFunction(() => window.orbitSketch || /^Failed/.test((document.querySelector('#status') || {}).textContent || ''), null, { timeout: 300000 });
  await p.evaluate(() => {
    const o = window.orbitSketch;
    Object.defineProperty(o.state, 'debt', { get: () => 0, set: () => {} });   // the flight goes when the test says
    window.frame_ = () => new Promise((d) => requestAnimationFrame(() => requestAnimationFrame(d)));
    window.fly = async (seconds, k = 2) => { for (let i = 0; i < Math.round((seconds * 50) / k); i++) { o.core.step(k); await new Promise((d) => requestAnimationFrame(d)); } };
  });
  return { p, said };
}

test('every effect\'s shader compiles at every tier, from outside and from within', { skip: why, timeout: 900000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    for (const q of ['low', 'medium', 'high', 'ultra']) {
      const { p, said } = await open(browser, `q=${q}&at=30`);
      const drawn = await p.evaluate(async () => {
        const o = window.orbitSketch, fx = o.ctx.fx, names = [];
        await window.frame_();
        for (const [name, part] of Object.entries(fx.parts)) {
          if (!part) continue;
          const all = part.volume ? [part.volume.outside, part.volume.inside] : [part.mesh.material];
          for (const m of all) {   // drawn on its own into nothing much: what is asked is whether it compiles
            const scene = part.mesh.parent, was = part.mesh.material, v = part.mesh.visible;
            part.mesh.material = m;
            Object.defineProperty(part.mesh, 'visible', { get: () => true, set: () => {}, configurable: true });
            o.renderer.compile(scene, o.ctx.camera);
            await window.frame_();
            Object.defineProperty(part.mesh, 'visible', { value: v, writable: true, configurable: true, enumerable: true });
            part.mesh.material = was;
            names.push(name);
          }
        }
        return names;
      });
      assert.deepEqual(said, [], `at ${q}, having drawn ${drawn}`);
      assert.ok(drawn.length >= (q === 'low' ? 9 : 11), `${q}: ${drawn}`);
      await p.close();
    }
  } finally {
    await browser.close();
  }
});

test('flown, the effects come when the flight calls for them and go when it does not', { skip: why, timeout: 900000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  const now = (p) => p.evaluate(async () => {
    await window.frame_();
    const o = window.orbitSketch, f = o.ctx.fx, out = { t: o.core.s.t, bent: o.pipeline.output.material.uniforms.uBent.value, skinMeshes: 0 };
    for (const [k, v] of Object.entries(f.parts)) out[k] = Boolean(v && v.mesh.visible);
    o.craft.body.traverse((m) => { if (m.isSkinnedMesh) out.skinMeshes++; });
    out.trail = f.trails[0].points.length;
    out.gear = o.craft.state.gear;
    out.tiles = f.skin[2];
    out.elevon = [...o.craft.state.elevon];
    return out;
  });
  try {
    const { p, said } = await open(browser, 'q=medium');
    let s = await now(p);
    assert.ok(!s.plumes && !s.sheath && !s.mist && !s.ports && s.bent === 0 && s.gear === 1, `waiting on the runway: ${JSON.stringify(s)}`);
    assert.equal(s.skinMeshes, 1, 'the whole craft is one mesh');
    await p.evaluate(() => { window.orbitSketch.core.step(1400); });
    s = await now(p);
    assert.ok(s.plumes && s.haze && s.bent === 1 && !s.sheath, `on the roll: ${JSON.stringify(s)}`);
    await p.evaluate(async () => { const o = window.orbitSketch; while (o.core.s.t < 101) o.core.step(50); await window.fly(4, 10); });
    s = await now(p);
    assert.ok(s.gear === 0 && s.trail > 8 && s.ribbons, `a trail at 10 km: ${JSON.stringify(s)}`);
    // the flyby: its own lens and its own place, and the chase camera's own again after it
    const lens = await p.evaluate(async () => {
      const o = window.orbitSketch, v = o.ctx.VIEWS.indexOf('flyby'), out = {};
      o.state.view = v;
      await window.fly(1.5, 1);
      out.fov = o.ctx.camera.fov; out.far = o.craft.group.position.length();
      o.state.view = 0;
      await window.frame_();
      out.back = o.ctx.camera.fov; out.chase = o.craft.group.position.length();
      return out;
    });
    assert.ok(lens.fov < 50 && lens.far > 60 && lens.back === 60 && Math.abs(lens.chase - 70) < 8, JSON.stringify(lens));
    await p.evaluate(async () => { const o = window.orbitSketch; while (o.core.s.t < 330) o.core.step(100); await window.frame_(); });
    s = await now(p);
    assert.ok(s.plumes && s.bent === 0 && !s.mist && s.trail === 0, `above the air: ${JSON.stringify(s)}`);
    assert.deepEqual(said, []);
    await p.close();
    // the wing pulled hard in damp air
    const b = await open(browser, 'q=medium&at=66');
    await b.p.evaluate(async () => {
      const o = window.orbitSketch;
      o.core.auto(0);
      for (let i = 0; i < 40; i++) {   // the stick held back against the page, which reads its own each frame
        o.core.controls({ pitch: 1, roll: 0, yaw: 0, throttle: 1, tx: 0, ty: 0, tz: 0, gear: false, brake: 0 });
        o.core.step(2);
        await new Promise((d) => requestAnimationFrame(d));
      }
    });
    s = await now(b.p);
    assert.ok(s.mist && s.ribbons, `pulled hard: ${JSON.stringify(s)}`);
    assert.deepEqual(b.said, []);
    await b.p.close();
    // coming home
    const c = await open(browser, 'q=low&at=775');
    await c.p.evaluate(() => { const o = window.orbitSketch; o.command('return'); while (!(o.core.ret.phase >= 5 && o.core.ret.heat > 330000)) o.core.step(50); });
    s = await now(c.p);
    assert.ok(s.sheath && !s.plumes && s.tiles > 1000, `the entry: ${JSON.stringify(s)}`);
    await c.p.evaluate(() => { const o = window.orbitSketch; while (o.core.s.alt > 20000) o.core.step(50); });
    s = await now(c.p);
    assert.ok(!s.sheath && s.tiles < 700, `below it: ${JSON.stringify(s)}`);
    assert.deepEqual(c.said, []);
  } finally {
    await browser.close();
  }
});
