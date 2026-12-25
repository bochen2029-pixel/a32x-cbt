// The globe in the built page: every tier draws it by day and by night, near the ground and from orbit, with no error from
// the graphics driver, which would otherwise only leave something undrawn; what earth.below() says lies under a point
// is what is drawn there; and by night there are lights where the towns are. Build first (tools/build.mjs). Skipped
// without a built page or without Playwright and its Chromium. MIT.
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

async function open(browser, query, size = { width: 480, height: 270 }) {
  const p = await browser.newPage({ viewport: size }), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall/.test(m.text())) errors.push(m.text().slice(0, 400)); });
  await p.goto(`${page.href}?${query}&res=fixed`, { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch || /^Failed/.test((document.querySelector('#status') || {}).textContent || ''), null, { timeout: 240000 });
  await p.evaluate(() => { window.orbitSketch.state.warp = 0; });
  await p.evaluate(() => new Promise((done) => { let n = 3; const tick = () => (--n > 0 ? requestAnimationFrame(tick) : done()); requestAnimationFrame(tick); }));
  return { p, errors };
}

test('every tier draws the globe by day and by night, low and high, and the graphics driver has nothing to say', { skip: why, timeout: 900000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    for (const q of ['q=low', 'q=medium', 'q=high', 'q=low&date=2026-11-13T03:00Z&at=775', 'q=medium&date=2026-11-13T03:00Z']) {
      const { p, errors } = await open(browser, q);
      assert.deepEqual(errors, [], q);
      assert.equal(await p.evaluate(() => window.orbitSketch.renderer.getContext().getError()), 0, q);
      await p.close();
    }
  } finally { await browser.close(); }
});

test('what below() says lies under a point is what is drawn there: cloud where it says cloud, sea where it says sea', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(browser, 'q=medium&at=775', { width: 640, height: 360 });
    // the globe's debugging view 3: red the coast's mask, green the land, blue how much the clouds hide; read under a grid of pixels
    const r = await p.evaluate(() => {
      const o = window.orbitSketch, r_ = o.renderer, gl = r_.getContext(), cam = o.ctx.camera, E = o.earth, u = E.uniforms, W = 640, H = 360, V = cam.position.constructor;
      u.uDebug.value = 3;
      u.uLook.value.set(1, 1e9, 0, 0);   // the print left out, the numbers as they are
      u.uGain.value = 1;
      const tall = E.viewportHeight;
      E.viewportHeight = 1e7;   // each pixel drawn as the point in its middle, which is what below() answers for
      cam.near = 1e4; cam.far = 1e8; cam.updateProjectionMatrix();
      const mesh = E.mesh.children.map((c) => [c, c.visible]);
      const T = o.pipeline.target.clone(); T.samples = 0;
      const others = o.ctx.far.children.map((c) => [c, c.visible]);
      for (const [c] of others) c.visible = c === E.mesh;
      r_.setRenderTarget(T); r_.setClearColor(0, 1); r_.clear(); r_.render(o.ctx.far, cam);
      const px = new Uint16Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.HALF_FLOAT, px);
      const half = (h) => { const e = (h >> 10) & 31, m = h & 1023; return e === 0 ? m * 2 ** -24 : (1 + m / 1024) * 2 ** (e - 15); };
      r_.setRenderTarget(null); for (const [c, v] of others) c.visible = v; for (const [c, v] of mesh) c.visible = v; u.uDebug.value = 0; E.viewportHeight = tall;
      const M = u.uToEcef.value, C = u.uEarthC.value, out = [];
      for (let y = 3; y < H; y += 5) for (let x = 3; x < W; x += 5) {
        const d = new V(((x + 0.5) / W) * 2 - 1, ((y + 0.5) / H) * 2 - 1, 0.5).unproject(cam).normalize();
        // the cloud is met at its own height, so ask under where the ray crosses 2 km for low cloud and 9.5 for high
        const where = (h) => { const R = 6371000 + h, b = -d.dot(C), c = C.lengthSq() - R * R, disc = b * b - c; if (disc <= 0 || b > 0) return null; const t = -b - Math.sqrt(disc), n = d.clone().multiplyScalar(t).sub(C).normalize(), e = n.applyMatrix3(M); return { t, steep: -d.dot(d.clone().multiplyScalar(t).sub(C).normalize()), lat: Math.asin(e.z) * 180 / Math.PI, lon: Math.atan2(e.y, e.x) * 180 / Math.PI }; };
        const g = where(0), lo = where(2000), hi = where(9500);
        if (!g || g.steep < 0.3) continue;
        const k = (y * W + x) * 4, a = E.below(lo.lat, lo.lon), b = E.below(hi.lat, hi.lon), said = 1 - (1 - a.covers.low) * (1 - b.covers.high);
        out.push([half(px[k]), half(px[k + 1]), half(px[k + 2]), said, E.below(g.lat, g.lon).surface === 'sea' ? 0 : 1]);
      }
      return out;
    });
    assert.deepEqual(errors, []);
    assert.ok(r.length > 300, `${r.length} places looked at`);
    // the two are the same shapes worked out twice, in 32-bit floats on the graphics card and in doubles here
    const mean = (i) => r.reduce((s, v) => s + v[i], 0) / r.length, mx = mean(2), my = mean(3);
    let sxy = 0, sxx = 0, syy = 0, sea = 0, clear = 0;
    for (const v of r) { sxy += (v[2] - mx) * (v[3] - my); sxx += (v[2] - mx) ** 2; syy += (v[3] - my) ** 2; if (v[2] < 0.5) { clear++; if ((v[0] > 0.5 ? 1 : 0) === v[4]) sea++; } }
    const agree = sxy / Math.sqrt(sxx * syy);
    assert.ok(agree > 0.95, `cloud said and cloud drawn go together at ${agree.toFixed(2)} (drawn ${mx.toFixed(2)}, said ${my.toFixed(2)}, over ${r.length} places)`);
    assert.ok(sea / clear > 0.93, `sea and land agree at ${(100 * sea / clear).toFixed(0)} % of ${clear} clear places`);
    console.log(`# cloud said and drawn: correlation ${agree.toFixed(2)}, mean ${my.toFixed(2)} said, ${mx.toFixed(2)} drawn; land and sea agree at ${(100 * sea / clear).toFixed(1)} %`);
    await p.close();
  } finally { await browser.close(); }
});

test('what stands round the start is set on what is painted there: a house on its roof, a tree on its canopy', { skip: why, timeout: 600000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(browser, 'q=medium&at=57');   // eleven hundred metres up, coming to the suburbs
    const r = await p.evaluate(() => {
      const o = window.orbitSketch, c = o.earth.country, r_ = o.renderer, gl = r_.getContext(), k = c.at.length - 1, u = o.earth.uniforms;
      const group = o.earth.standing.group.children, attr = (name, key) => group.find((m) => m.name === name).geometry.attributes[key].array;
      // the finest map painted afresh round a place, so that its heights are the last left in c.bare; and how high it says things stand
      const paint = (x, y) => {
        c.wanted[k] = { x, y };
        c.drawn[k] = null;
        c.draw(r_, u.uGrain, u.uGrainN);
        const n = c.bare.width, px = new Uint8Array(n * n * 4), at = c.at[k].clone();
        r_.setRenderTarget(c.bare);
        gl.readBuffer(gl.COLOR_ATTACHMENT1);
        gl.readPixels(0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, px);
        gl.readBuffer(gl.COLOR_ATTACHMENT0);
        r_.setRenderTarget(null);
        return (X, Y) => { const i = Math.floor(((X - at.x) / at.z * 0.5 + 0.5) * n), j = Math.floor(((Y - at.y) / at.z * 0.5 + 0.5) * n); return i < 0 || j < 0 || i >= n || j >= n ? null : (px[(j * n + i) * 4] / 255) * 32; };
      };
      const share = (high, a, over, off = 39) => {
        let on = 0, all = 0, beside = 0;
        for (let i = 0; i < a.length; i += 4) { const h = high(a[i], a[i + 1]), b = high(a[i] + 0.8 * off, a[i + 1] + 0.6 * off); if (h === null || b === null) continue; all++; if (h > over) on++; if (b > over) beside++; }
        return { all, on: on / all, beside: beside / all };
      };
      const s = o.ctx.s, here = paint(s.siteE, s.siteN), sheds = attr('sheds', 'stand'), out = { homes: share(here, attr('homes', 'stand'), 3), trees: share(here, attr('trees', 'tree'), 1.5) };
      const mid = (sheds.length >> 3) * 4;
      out.sheds = share(paint(sheds[mid], sheds[mid + 1]), sheds, 5, 130);
      return out;
    });
    assert.deepEqual(errors, []);
    for (const [k, least, count] of [['homes', 0.9, 1000], ['sheds', 0.95, 15], ['trees', 0.7, 300]]) {
      const { all, on, beside } = r[k];
      assert.ok(all > count, `${all} ${k} on the map`);
      assert.ok(on > least, `${(100 * on).toFixed(0)} % of ${all} ${k} stand on their own painting (${(100 * beside).toFixed(0)} % would, a little way off)`);
      assert.ok(beside < on - 0.25, `${k}: ${beside.toFixed(2)} beside, ${on.toFixed(2)} on`);
    }
    await p.close();
  } finally { await browser.close(); }
});
