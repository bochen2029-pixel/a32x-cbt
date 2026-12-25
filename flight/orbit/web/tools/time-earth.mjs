// What the Earth costs: the far scene (the sky, the stars, the globe and its clouds) drawn alone at 1,440 x 810 at
// the tier's own size, timed by the wall clock between one-pixel reads from a framebuffer of this script's own,
// which wait for all that came before. In software, on whatever processor this is: for setting two builds of the
// page, or two tiers, against each other, not for how fast a graphics card is. MIT.
//
//   node tools/time-earth.mjs --pages before=<index.html>,after=<index.html> [--tiers low,medium,high] [--n 5]
//                             [--places runway,climb,orbit,cloud,high]

import { createRequire } from 'node:module';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'));
const opt = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const pages = opt('pages', '').split(',').map((p) => { const [n, f] = p.split('='); return [n, resolve(f)]; });
const tiers = opt('tiers', 'low,medium,high').split(','), N = Number(opt('n', 5));
const PLACES = { runway: { at: 1 }, climb: { at: 110 }, orbit: { at: 775 }, cloud: { at: 78 }, high: { at: 172 } };
const places = opt('places', 'runway,climb,orbit').split(',');
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const MEASURE = `(n) => {
  const o = window.orbitSketch, r = o.renderer, gl = r.getContext(), cam = o.ctx.camera;
  const fb = gl.createFramebuffer(), tx = gl.createTexture(), px = new Uint8Array(4);
  gl.bindTexture(gl.TEXTURE_2D, tx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const sync = () => { const was = gl.getParameter(gl.FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, was); };
  r.resetState();
  const T = [];
  for (let k = 0; k < n + 1; k++) {
    if (o.earth.dirty) o.earth.dirty();
    sync();
    const t0 = performance.now();
    r.setRenderTarget(o.pipeline.target); r.clear();
    cam.near = 1e4; cam.far = 1e8; cam.updateProjectionMatrix();
    r.render(o.ctx.far, cam);
    sync();
    T.push(performance.now() - t0);
  }
  r.setRenderTarget(null);
  return T.slice(1).sort((a, b) => a - b);
}`;
const b = await chromium.launch({ args: ARGS });
const out = {};
for (const t of tiers) for (const pl of places) for (const [name, file] of pages) {
  const p = await b.newPage({ viewport: { width: 1440, height: 810 } });
  await p.goto(`${pathToFileURL(file).href}?q=${t}&res=fixed&at=${PLACES[pl].at}`, { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch, null, { timeout: 240000 });
  await p.evaluate(`Object.defineProperty(window.orbitSketch.state, 'debt', { get: () => 0, set: () => {} })`);
  await p.evaluate(() => new Promise((d) => { let n = 4; const f = () => (--n > 0 ? requestAnimationFrame(f) : d()); requestAnimationFrame(f); }));
  // stop the page's own frames while measuring
  await p.evaluate(() => { window.requestAnimationFrame = () => 0; });
  const T = await p.evaluate(`(${MEASURE})(${N})`);
  (out[`${t} ${pl}`] ??= {})[name] = T;
  console.log(`${t.padEnd(7)} ${pl.padEnd(7)} ${name.padEnd(7)} least ${T[0].toFixed(0)} ms, median ${T[T.length >> 1].toFixed(0)} ms`);
  await p.close();
}
if (pages.length > 1) for (const [k, v] of Object.entries(out)) console.log(k.padEnd(16), Object.entries(v).map(([n, T]) => `${n} ${T[0].toFixed(0)}`).join('  '), ` ratio ${(v[pages[1][0]][0] / v[pages[0][0]][0]).toFixed(2)}`);
await b.close();
