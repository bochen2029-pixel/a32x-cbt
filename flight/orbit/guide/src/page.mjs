// page.mjs: the built page, opened in headless Chrome and held still, so that the manual can photograph it,
// record its instruments and measure its models. It drives the browser over the DevTools protocol with this
// repository's own driver (app/tools/chrome.mjs) and talks to the page through window.orbitSketch, the handle
// the page keeps for its tests. Nothing here changes the flight's laws: it steps the core, gives the commands a
// key would give, and places the camera. MIT.

import { pathToFileURL } from 'node:url';
import { Browser } from './outside.mjs';

// Software GL: SwiftShader through ANGLE, which every Chromium carries. The same picture on any machine.
export const SOFTWARE_GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
export const LOAD_MS = 240_000;
export const SHOT_MS = 900_000;   // a plate at print size, at the high tier, in software
export const WAIT_MS = 900_000;
// What the page is drawn at while a shot waits for the page's own clock (the tour's stages).
const SMALL = { width: 320, height: 180, deviceScaleFactor: 1, mobile: false };

// What the shots' lines may call, put into each page once it has loaded.
//   freeze()     stops the page's frames stepping the flight, or the walk: time stands still, the readouts as they are.
//   until(test)  steps the core until a test of the readouts holds: s the flight's (core.s), d docking's, r the
//                flight home's, k the deck's.
//   step(n)      so many whole steps.
//   look()       the view, and the chase camera's place round the craft: az, el (rad), dist (m).
//   level()      the manual's own camera: the axis level, 60 degrees across, the lens shifted so that the
//                horizon's highest point falls at a height y down the frame (horizon.mjs draws the same curve).
//   lens()       the camera's vertical field of view (deg), and its shift, in frame widths and heights, as a view
//                camera's lens is shifted: the picture moves in the frame and nothing in it changes its shape.
//   roll()       the camera turned about its own axis, deg.
//   deckEye()    the chase camera by the deck's own axes: spinward, along the Ring's axis, toward it.
//   deckFacing() how square the deck's up is to the Sun, or to the Earth's up.
//   bare()       no words, markers, instruments or gates over the picture: a plate, not a screen.
export const HELPER = `window.guide = {
  freeze() {
    const o = window.orbitSketch;
    const pin = (obj) => {
      if (!obj || obj.guidePinned) return;
      Object.defineProperty(obj, 'debt', { get: () => 0, set: () => {}, configurable: true });
      Object.defineProperty(obj, 'guidePinned', { value: true });
    };
    pin(o.state);
    if (o.ctx.walk) pin(o.ctx.walk.v);
  },
  until(test, chunk = 50, limit = 8e6) {
    const o = window.orbitSketch, c = o.core, f = new Function('s', 'd', 'r', 'k', 'return (' + test + ');');
    this.freeze();
    let n = 0;
    while (!f(c.s, c.dock || {}, c.ret || {}, c.deck || {})) {
      if (c.s.crashed > 0) throw new Error('the craft crashed waiting for ' + test);
      if (n >= limit) throw new Error('not reached in ' + limit + ' steps: ' + test);
      c.step(chunk);
      n += chunk;
    }
    return n;
  },
  step(n) { this.freeze(); window.orbitSketch.core.step(n); },
  look(view, az = 0, el = 0.2, dist = 70) {
    const o = window.orbitSketch;
    o.state.view = o.ctx.VIEWS.indexOf(view);
    Object.assign(o.ctx.input.look, { az, el, dist });
  },
  lens(fov = 60, sx = 0, sy = 0) {
    const cam = window.orbitSketch.ctx.camera, w = window.innerWidth, h = window.innerHeight;
    // pinned: the sky's telescope puts the page's own field of view back each frame
    Object.defineProperty(cam, 'fov', { get: () => fov, set: () => {}, configurable: true, enumerable: true });
    if (sx || sy) cam.setViewOffset(w, h, -sx * w, sy * h, w, h); else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  },
  level(az = 0, dist = 60, y = 0.91, across = 60, sx = 0) {
    this.look('chase', az, Math.asin(Math.min(0.5, 2.5 / dist)), dist);
    const o = window.orbitSketch, s = o.core.s, RE = 6371000, a = window.innerWidth / window.innerHeight;
    const half = Math.tan((across * Math.PI) / 360) / a, dip = Math.acos(RE / (RE + Math.max(0, s.alt)));
    this.lens((2 * Math.atan(half) * 180) / Math.PI, sx, 0.5 + 0.5 * (Math.tan(dip) / half) - y);
  },
  glare(ghosts, keep = 0.3) {   // the Sun's glare as through a hooded lens: no ghosts, no spikes, and only \`keep\` of the veil it lays on the night
    window.orbitSketch.ctx.far.traverse((m) => {
      const all = m.material && m.material.uniforms, u = all && all.uOnScreen, w = all && u && all.uStrength;
      if (u) Object.defineProperty(u, 'value', { get: () => (ghosts ? 1 : 0), set: () => {}, configurable: true });
      if (w) { let v = w.value; Object.defineProperty(w, 'value', { get: () => v * keep, set: (x) => { v = x; }, configurable: true }); }
    });
  },
  roll(deg = 0) {
    const cam = window.orbitSketch.ctx.camera;
    if (!cam.guideLookAt) {
      cam.guideLookAt = cam.lookAt;
      cam.lookAt = function (...a) { this.guideLookAt(...a); if (this.guideRoll) this.rotateZ(this.guideRoll); };
    }
    cam.guideRoll = (deg * Math.PI) / 180;
  },
  deckUp() {
    const s = window.orbitSketch.core.s;
    const P = [s.siteE, s.siteN, s.siteU], R = [s.ringE, s.ringN, s.ringU], ax = [s.ringAxE, s.ringAxN, s.ringAxU];
    const rel = P.map((x, i) => x - R[i]), along = rel[0] * ax[0] + rel[1] * ax[1] + rel[2] * ax[2];
    const out = rel.map((x, i) => x - along * ax[i]), n = Math.hypot(...out);
    return out.map((x) => -x / n);
  },
  deckFacing(what) {
    const s = window.orbitSketch.core.s, u = this.deckUp();
    const v = what === 'sun' ? [s.sunE, s.sunN, s.sunU] : [s.siteE, s.siteN, s.siteU + 6371000];
    return (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / Math.hypot(...v);
  },
  deckEye(spinward, axis, up, dist) {
    const o = window.orbitSketch;
    return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => {
      const s = o.core.s, c = o.ctx;
      const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const scale = (a, k) => a.map((x) => x * k), add = (a, b) => a.map((x, i) => x + b[i]);
      const unit = (a) => scale(a, 1 / Math.hypot(...a));
      const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const ax = [s.ringAxE, s.ringAxN, s.ringAxU], upDeck = this.deckUp(), spin = unit(cross(ax, scale(upDeck, -1)));
      const b = unit(add(add(scale(spin, spinward), scale(ax, axis)), scale(upDeck, up)));
      let h = sub(c.axes.fwd, scale(c.up, dot(c.axes.fwd, c.up)));
      if (Math.hypot(...h) < 0.2 && o.state.heading) h = o.state.heading;
      h = unit(h);
      const dir = scale(unit(sub(b, scale(c.up, dot(b, c.up)))), -1);
      o.state.view = c.VIEWS.indexOf('chase');
      Object.assign(c.input.look, { az: Math.atan2(dot(dir, cross(h, c.up)), dot(dir, h)), el: Math.asin(dot(b, c.up)), dist });
      done(true);
    })));
  },
  quiet() { const e = document.getElementById('say'); if (e) e.textContent = ''; },
  help(shown) { const e = document.getElementById('help'); if (e) e.classList.toggle('shown', shown); },
  bare() {
    const o = window.orbitSketch;
    let css = document.getElementById('guide-bare');
    if (!css) { css = document.createElement('style'); css.id = 'guide-bare'; css.textContent = 'body > *:not(canvas#view) { visibility: hidden !important; } #hud * { visibility: hidden !important; }'; document.head.append(css); }
    const gates = o.ctx.near.getObjectByName('glide path');
    if (gates) { gates.material.visible = false; }
  },
  dressed() { document.getElementById('guide-bare')?.remove(); const g = window.orbitSketch.ctx.near.getObjectByName('glide path'); if (g) g.material.visible = true; },
  caption() { const e = document.getElementById('tour-caption'); return (e && e.dataset.title) || ''; },
};`;

// Let the page draw n frames and the GPU finish them, so the next picture is of the scene as it now stands.
const settle = (n) => `new Promise((done) => {
  let left = ${n};
  const tick = () => {
    if (--left > 0) { requestAnimationFrame(tick); return; }
    try { window.orbitSketch.renderer.getContext().finish(); } catch (e) { /* no context to wait on */ }
    done(true);
  };
  requestAnimationFrame(tick);
})`;

// Poll an expression until it is truthy. In software GL a frame's shaders can hold the page's thread for tens
// of seconds while they compile, so each call may wait long.
export async function waitFor(page, expression, deadlineMs) {
  const end = Date.now() + deadlineMs;
  for (;;) {
    const v = await page.evaluate(expression, deadlineMs);
    if (v) return v;
    if (Date.now() > end) throw new Error(`timed out after ${deadlineMs} ms waiting for: ${expression}`);
    await new Promise((done) => setTimeout(done, 250));
  }
}

/** A browser with one page in it, its errors kept. */
export async function launch({ gpu = false, browserPath } = {}) {
  const browser = await Browser.launch({ browser: browserPath, args: gpu ? [] : SOFTWARE_GL });
  const page = await browser.page();
  const errors = [];
  await page.send('Runtime.enable');
  page.on('Runtime.exceptionThrown', (e) => errors.push(e.exceptionDetails?.exception?.description ?? e.exceptionDetails?.text));
  return { browser, page, errors };
}

/** Open the built page with a query, at a device's size, and give it the helper. */
export async function open(page, pagePath, query, device) {
  await page.send('Emulation.setDeviceMetricsOverride', device, LOAD_MS);
  await page.send('Emulation.setTouchEmulationEnabled', { enabled: Boolean(device.mobile), maxTouchPoints: device.mobile ? 5 : 1 }, LOAD_MS);
  await page.goto(`${pathToFileURL(pagePath).href}?${query}`, LOAD_MS);
  await waitFor(page, "Boolean(window.orbitSketch) || document.getElementById('status')?.className === 'failed'", LOAD_MS);
  const failed = await page.evaluate("document.getElementById('status')?.className === 'failed' ? document.getElementById('status').textContent : ''", LOAD_MS);
  if (failed) throw new Error(`the page failed to start: ${failed}`);
  await page.evaluate(HELPER, LOAD_MS);
}

/** Run lines in the page: o is its handle, guide the helper. */
export function run(page, lines, deadlineMs = LOAD_MS) {
  return page.evaluate(`(() => { const o = window.orbitSketch, guide = window.guide; ${lines} })()`, deadlineMs);
}

/** Let the page draw so many frames, whole. */
export function frames(page, n = 3) { return page.evaluate(settle(n), SHOT_MS); }

/** Wait on the page's own clock, the page drawn small meanwhile so that its frames come quickly. */
export async function waitSmall(page, expression, device) {
  await page.send('Emulation.setDeviceMetricsOverride', SMALL, LOAD_MS);
  try {
    await waitFor(page, expression, WAIT_MS);
  } finally {
    await page.send('Emulation.setDeviceMetricsOverride', device, LOAD_MS);
  }
}

/** A key as the page's own listeners see it; a capital is the key with Shift. */
export async function key(page, k) {
  const shift = k.length === 1 && k !== k.toLowerCase();
  const base = { key: k, code: `Key${k.toUpperCase()}`, modifiers: shift ? 8 : 0, text: k, windowsVirtualKeyCode: k.toUpperCase().charCodeAt(0) };
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', ...base }, LOAD_MS);
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base }, LOAD_MS);
}

/** The picture as it stands: bytes. */
export async function picture(page, { format = 'jpeg', quality = 92 } = {}) {
  const { data } = await page.send('Page.captureScreenshot', format === 'png' ? { format } : { format, quality }, SHOT_MS);
  return Buffer.from(data, 'base64');
}

/** Where the flight stood in the picture, for the log. */
export function whereabouts(page) {
  return page.evaluate(`(() => {
    const o = window.orbitSketch, s = o.core.s, line = document.getElementById('statusline'), cap = document.getElementById('tour-caption');
    return 't ' + s.t.toFixed(1) + ' s, ' + (s.alt / 1000).toFixed(1) + ' km, ' + o.quality.tier + ': ' + (line ? line.textContent : '')
      + (cap && cap.classList.contains('shown') ? ' | the tour: ' + cap.textContent : '');
  })()`, SHOT_MS);
}
