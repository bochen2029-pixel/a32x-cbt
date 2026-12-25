// Thrust vectoring on the page (tv-hud.js): its numbers are the headers', its words say what the core is doing, its dial
// turns the craft the way it is turned, its camera looks along the way the craft goes and never whips round; and flown
// in the WebAssembly build's core on the page's own step, the figures are what the words say. In a browser, the key, the
// button and the instrument. ORBIT_CORE names another core. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUTO, Core, START } from '../src/core.js';
import { bodyAxes, dot, length, scale, unit } from '../src/frames.js';
import {
  BURST_DEG, CATCH, GIMBAL_DEG, SOON, THROTTLE_IN, TV_NO, TV_OUT, Trail, groundIn, lookAlong, slideOf, tvLines, tvSays, tvState, tvStatus, wayInBody,
} from '../src/tv-hud.js';
import { slid } from '../src/tv-yaw.js';

const here = dirname(fileURLToPath(import.meta.url)), core = join(here, '..', '..', 'core');
const require = createRequire(import.meta.url);
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} against ${b}, ${tol} allowed`);
const D2R = Math.PI / 180;

test('its numbers are the core\'s own', () => {
  const header = readFileSync(join(core, 'orbit_tv.h'), 'utf8'), shared = readFileSync(join(core, 'internal.h'), 'utf8'), law = readFileSync(join(core, 'tv.cpp'), 'utf8');
  const def = (name) => Number(header.match(new RegExp(`#define ${name}\\s+([\\d.]+)`))[1]);
  assert.equal(GIMBAL_DEG, def('OC_TV_GIMBAL_DEG'));
  assert.equal(THROTTLE_IN, def('OC_TV_THROTTLE_IN'));
  assert.deepEqual(BURST_DEG, [Number(shared.match(/ALPHA_BURST = (\d+) \* D2R/)[1]), Number(shared.match(/ALPHA_APEX = (\d+) \* D2R/)[1])]);
  assert.equal(CATCH, Number(law.match(/std::fabs\(\*throttle - hover\) < \(was \? [\d.]+ : ([\d.]+)\)/)[1]));
});

const T = (o = {}) => ({ ...Object.fromEntries(TV_OUT.map((n) => [n, 0])), on: 1, hover: 0.62, grip: 1, ...o });
const S = (o = {}) => ({ auto: AUTO.off, crashed: 0, tas: 100, alt: 2000, vs: 0, onGround: 0, throttle: 0.9, g: 1.5, ...o });

test('the line and the hint say what the mode is doing, and what to do next', () => {
  assert.equal(tvStatus(T({ on: 0 }), S()), null, 'off: the flight\'s own line');
  assert.equal(tvStatus(T({ why: TV_NO.crew }), S({ auto: AUTO.crew })), null, 'the crew flying: the crew\'s own line');
  assert.equal(tvStatus(T({ flying: 1 }), S({ crashed: 1 })), null);
  for (const [name, no] of Object.entries(TV_NO)) {
    if (name === 'none' || name === 'crew') continue;
    const st = tvStatus(T({ why: no }), S());
    if (name === 'deck') { assert.equal(st, null, 'the deck hold flying: its own line'); continue; }
    assert.match(st.line, /TV WAITS: \w/, name);
    assert.ok(st.hint.length > 10, `${name}: ${st.hint}`);
  }
  assert.match(tvStatus(T({ why: TV_NO.thrust }), S()).hint, /^Z: full power, and it wakes/);   // the key to press, not the law's threshold
  assert.match(tvStatus(T({ why: TV_NO.thrust }), S(), true).hint, /^THR up, over 25%: it wakes/);
  assert.match(tvStatus(T({ flying: 1 }), S({ tas: 150 })).hint, /^S: pull/);
  assert.match(tvStatus(T({ flying: 1 }), S({ tas: 40 })).hint, /^to hang in the air: the nose straight up, the throttle at 62% · `: level flight again$/, 'slow: how to stand on it, and how to get out of it');
  assert.match(tvStatus(T({ flying: 1, hang: 1 }), S({ tas: 1 })).line, /STANDING ON THE THRUST/);
  assert.match(tvStatus(T({ flying: 1, hang: 1 }), S({ tas: 90 })).line, /COMING TO A STAND/);
  const back = tvStatus(T({ flying: 1, back: 1, why: TV_NO.thrust }), S());
  assert.match(back.line, /BRINGING IT BACK/);
  assert.match(back.hint, /too little throttle · throttle over 25%/);
  assert.match(tvStatus(T({ on: 0, flying: 1, back: 1 }), S()).hint, /yours at once/, 'switched off past the stall it still flies, and says so');
  assert.match(tvStatus(T({ flying: 1, back: 1 }), S({ auto: AUTO.crew })).hint, /then the crew has it/);
  // a phone has no keys: none is named to it
  for (const t of [T({ flying: 1 }), T({ flying: 1, hang: 1 }), T({ why: TV_NO.thrust }), T({ on: 0, flying: 1, back: 1 })]) {
    const st = tvStatus(t, S({ tas: 40 }), true);
    assert.ok(!/[`=]|\b[SWADQE]\b[: ]/.test(st.hint), st.hint);
  }
});

test('it warns of the ground while there is something to be done about it, and not of a height, a climb or a landing', () => {
  assert.equal(groundIn(S({ alt: 300, vs: -60 })), 5);
  assert.equal(groundIn(S({ alt: 2000, vs: -60 })), 0, 'thirty seconds off');
  assert.equal(groundIn(S({ alt: 30, vs: -5 })), 0, 'a landing');
  assert.equal(groundIn(S({ alt: 30, vs: 40 })), 0);
  assert.ok(groundIn(S({ alt: 1, vs: -200 })) >= 1 && SOON > 5);
  assert.match(tvStatus(T({ flying: 1 }), S({ alt: 300, vs: -60 })).line, /GROUND IN 5 S/);
  assert.match(tvStatus(T({ flying: 1 }), S({ alt: 300, vs: -60 })).hint, /throttle open, nose up/);
  assert.match(tvStatus(T({ flying: 1, back: 1, why: TV_NO.thrust }), S({ alt: 300, vs: -60 })).line, /BRINGING IT BACK · GROUND IN 5 S/);
});

test('the yaw strip gives as much as it is slid: nothing in the middle, all of it before the end, the same either way', () => {
  const at = (x) => slid(x, 100, 200);   // its middle at 200
  assert.equal(at(200), 0);
  assert.equal(Math.abs(at(203)), 0, 'a thumb laid on the middle turns nothing');
  assert.equal(at(296), 1);
  assert.equal(at(1000), 1, 'slid off its end');
  let was = -2;
  for (let x = 100; x <= 300; x += 5) {
    const v = at(x);
    assert.ok(v >= was && Math.abs(v + at(400 - x)) < 1e-12 && Math.abs(v) <= 1, `${x}: ${v}`);
    was = v;
  }
  assert.ok(at(240) > 0.3 && at(240) < 0.65, `half way: ${at(240)}`);
});

test('it speaks when the mode changes, once, and says why it let go', () => {
  assert.equal(tvSays('flies', 'flies', T()), '');
  assert.match(tvSays('flies', 'stands', T()), /stands on its thrust and keeps its height/);
  assert.match(tvSays('flies', 'returns', T({ why: TV_NO.thrust })), /let go: too little throttle/);
  assert.match(tvSays('flies', 'returns', T({ on: 0 })), /off: bringing/);
  assert.match(tvSays('waits', 'flies', T()), /the stick turns the craft/);
  assert.equal(tvLines(T({ on: 0 }), S()).length, 0);
  assert.equal(tvLines(T({ flying: 1, attack: 96.4 }), S()).length, 2);
  assert.match(tvLines(T({ flying: 1, attack: 96.4 }), S())[0], /attack 96°/);
  assert.match(tvLines(T({ flying: 1, attack: 96.4 }), S(), true)[0], /^TV 96°/);
  assert.ok(tvLines(T({ flying: 1, gimbalPitch: -0.3 }), S())[1].includes('bells 0°'), 'nought is not minus nought');
});

test('the dial turns the craft the way it is turned: nose up over the way it goes, from the side; to the left, from above', () => {
  const up = slideOf(90, 0);
  assert.equal(up.view, 'side');
  near(up.attack, 90, 1e-9, 'attack');
  near(up.angle, Math.PI / 2, 1e-12, 'the nose straight up, the way it goes to the right');
  assert.ok(slideOf(-40, 0).angle < 0, 'the nose under the way it goes');
  near(slideOf(170, 0).attack, 170, 1e-9, 'flying backward');
  // slipping right (the craft goes to the right of its nose): seen from above its nose is to the left of its way
  const slip = slideOf(5, 80);
  assert.equal(slip.view, 'top');
  assert.ok(slip.angle > 0);
  assert.ok(slideOf(5, -80).angle < 0);
  // between the two it keeps the view it has
  assert.equal(slideOf(45, 45, 'side').view, 'side');
  assert.equal(slideOf(45, 45, 'top').view, 'top');
  let flips = 0, was = 'side';
  for (let b = 0; b <= 90; b += 0.5) { const v = slideOf(30, b, was).view; if (v !== was) ++flips; was = v; }
  assert.equal(flips, 1, 'a turn from the one to the other changes it once');
  const way = wayInBody(30, 20);
  near(length(way), 1, 1e-12, 'a unit way');
});

test('the trace keeps the last seconds of the speed and how fast it goes', () => {
  const trail = new Trail(12, 0.1);
  for (let i = 0; i <= 2000; i++) trail.push(i * 0.02, 200 - 15 * i * 0.02);
  assert.ok(trail.at.length <= 122 && trail.at.length > 100, `${trail.at.length} points`);
  near(trail.at[trail.at.length - 1][0] - trail.at[0][0], 12, 0.11, 'twelve seconds');
  near(trail.rate(), -15, 1e-6, 'm/s2');
  trail.push(1, 100);   // the flight started again
  assert.equal(trail.at.length, 1);
  assert.equal(trail.rate(), 0);
});

test('the camera looks along the way the craft goes, keeps still when it hardly moves, and never whips round', () => {
  const up = [0, 0, 1], east = [1, 0, 0], west = [-1, 0, 0];
  let h = east;
  for (let i = 0; i < 300; i++) h = lookAlong(h, [80, 0, 30], [0, 0, 1], up, true, 1 / 60);
  near(dot(h, east), 1, 1e-9, 'the nose straight up: still along the way');
  for (let i = 0; i < 60; i++) h = lookAlong(h, [80, 0, 0], west, up, true, 1 / 60);
  near(dot(h, east), 1, 1e-9, 'the nose the other way: still along the way');
  h = lookAlong(h, [3, 5, -40], west, up, true, 1 / 60);
  near(dot(h, east), 1, 1e-9, 'falling, hardly moving over the ground: as it was');
  // the way reversed: it comes right round, by no more than a third of a turn a second, and level all the while
  let most = 0, t = 0;
  while (dot(h, west) < 0.9999 && t < 10) {
    const was = h;
    h = lookAlong(h, [-60, 0, 0], west, up, true, 1 / 60);
    most = Math.max(most, Math.acos(Math.min(1, dot(h, was))) * 60);
    near(length(h), 1, 1e-9, 'a unit way');
    near(h[2], 0, 1e-9, 'level');
    t += 1 / 60;
  }
  assert.ok(t < 5 && most < 6, `${t.toFixed(1)} s, at most ${most.toFixed(1)} rad/s`);
  // let go, it comes back behind the nose
  for (let i = 0; i < 600; i++) h = lookAlong(h, [-60, 0, 0], unit([1, 1, 0.3]), up, false, 1 / 60);
  near(dot(h, unit([1, 1, 0])), 1, 1e-6, 'behind the nose');
});

const noCore = !existsSync(built) && `no WebAssembly core at ${built}`;

test('flown on the page\'s own core: past the stall and back, standing, let go, and the words follow', { skip: noCore, timeout: 120000 }, async () => {
  const c = new Core(await require(built)());
  c.addBlock('tv', '_oc_tv_out', '_oc_tv_out_len', TV_OUT);
  c.reset(START);
  c.step(50 * 58);
  c.auto(AUTO.off);
  const said = [];
  let was = 'off', most = 0;
  const fly = (pitch, roll, yaw, throttle, secs, until) => {
    for (let i = 0; i < secs * 50; i++) {
      c.controls({ pitch, roll, yaw, throttle, tx: 0, ty: 0, tz: 0, gear: false, brake: 0 });
      c.step(1);
      const now = tvState(c.tv), word = tvSays(was, now, c.tv);
      if (word) said.push(word);
      was = now;
      most = Math.max(most, c.tv.attack);
      if (until && until(c.s, c.tv)) return true;
    }
    return !until;
  };
  c.m._oc_tv(1);
  fly(0, 0, 0, 0.8, 1);
  assert.equal(tvState(c.tv), 'flies');
  assert.ok(fly(1, 0, 0, 0.8, 12, (s, t) => t.attack > 75), 'never past the stall');
  assert.match(tvStatus(c.tv, c.s).line, /THE STICK TURNS THE CRAFT/);
  fly(0, 0, 0, 0.8, 1);
  assert.equal(slideOf(c.s.alpha, c.s.beta).view, 'side');
  near(slideOf(c.s.alpha, c.s.beta).attack, c.tv.attack, 1e-6, 'the dial\'s attack is the core\'s');
  // the way it goes, from the angles, is the way it goes: against its place a step on
  const P = [c.s.siteE, c.s.siteN, c.s.siteU], axes = bodyAxes([c.s.qw, c.s.qx, c.s.qy, c.s.qz]), b = wayInBody(c.s.alpha, c.s.beta);
  const way = [0, 1, 2].map((i) => axes.fwd[i] * b[0] + axes.right[i] * b[1] + axes.down[i] * b[2]), tas = c.s.tas;
  c.step(1);
  const moved = scale([c.s.siteE - P[0], c.s.siteN - P[1], c.s.siteU - P[2]], 50);
  assert.ok(length([0, 1, 2].map((i) => moved[i] - way[i] * tas)) < 1.5, `${moved} against ${scale(way, tas)}`);
  // standing on the thrust, from soon after a take-off: the nose up, and the throttle the page tells the pilot
  c.reset(START);
  c.step(50 * 48);
  c.auto(AUTO.off);
  c.m._oc_tv(1);
  was = 'off';
  fly(0, 0, 0, c.tv.hover, 0.2);
  assert.ok(fly(1, 0, 0, c.tv.hover, 6, (s) => s.pitch > 70), `the nose never up: ${c.s.pitch}`);
  assert.ok(fly(0, 0, 0, c.tv.hover, 60, (s, t) => t.hang > 0.5 && s.tas < 5), `never stood: ${c.s.tas} m/s, nose ${c.s.pitch}`);
  assert.match(tvStatus(c.tv, c.s).line, /STANDING ON/);
  // the throttle shut: it lets go, says why, and brings the craft back
  fly(0, 0, 0, 0.05, 0.5);
  assert.equal(tvState(c.tv), 'returns');
  assert.match(tvStatus(c.tv, c.s).hint, /too little throttle/);
  assert.ok(fly(0, 0, 0, 0.05, 60, (s, t) => tvState(t) === 'waits'), 'never back');
  assert.ok(Math.abs(c.s.roll) < 15 && c.tv.attack < 25, `bank ${c.s.roll}, attack ${c.tv.attack}`);
  assert.ok(most > 85, `${most}`);
  assert.ok(said.some((w) => /keeps its height/.test(w)) && said.some((w) => /let go: too little throttle/.test(w)), said.join(' | '));
});

// ---- in a browser -------------------------------------------------------------------------------------------

const page = new URL('../../build-web/index.html', import.meta.url);
let chromium = null, devices = null;
try { ({ chromium, devices } = require('playwright')); } catch { /* not installed here */ }
// how far apart the Earth, the field and the craft are drawn, m, from where they would be from one eye
const FROM_ONE_EYE = `(() => { const { ctx, earth } = window.orbitSketch, A = ctx.airport.group.position, E = earth.uniforms.uEarthC.value, C = ctx.craft.group.position, D = [ctx.P[0] - ctx.cam[0], ctx.P[2] - ctx.cam[2], ctx.cam[1] - ctx.P[1]]; return Math.max(Math.hypot(E.x - A.x, E.y - (A.y - ctx.RE), E.z - A.z), Math.hypot(C.x - D[0], C.y - D[1], C.z - D[2])); })()`;
const why = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;

test('in a browser: the key and the button switch it, the instrument draws, the camera follows the way', { skip: why, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const p = await (await browser.newContext({ viewport: { width: 760, height: 460 } })).newPage(), errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(`${page.href}?q=low`, { timeout: 240000 });
    const WAIT = { timeout: 90000, polling: 50 };
    await p.waitForFunction(() => window.orbitSketch && window.orbitSketch.core.s.t > 0, null, { timeout: 240000 });
    const inked = () => p.evaluate(() => { const c = document.getElementById('tv-display'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n; });
    const pressed = () => p.getAttribute('#btn-tv', 'aria-pressed');
    // on the runway: on, it waits, and says so; the button and the key are the same switch
    await p.keyboard.press(' ');
    await p.waitForFunction(() => Math.round(window.orbitSketch.core.s.auto) === 0, null, WAIT);
    await p.keyboard.press('`');
    await p.waitForFunction(() => /TV WAITS: on the ground/.test(document.getElementById('statusline').textContent), null, WAIT);
    assert.equal(await pressed(), 'true');
    assert.equal(await inked(), 0, 'nothing is drawn while it waits');
    await p.click('#btn-tv');
    await p.waitForFunction(() => window.orbitSketch.core.tv.on === 0, null, WAIT);
    await p.waitForFunction(() => document.getElementById('btn-tv').getAttribute('aria-pressed') === 'false', null, WAIT);
    // in the air, by the crew's climb, then a person's hands
    await p.evaluate(() => { const o = window.orbitSketch; o.core.auto(1); for (let i = 0; i < 56; i++) o.core.step(50); o.core.auto(0); o.ctx.input.hands.throttle = 1; o.ctx.input.hands.brake = 0; o.ctx.input.hands.gear = false; });
    await p.keyboard.press('`');
    await p.waitForFunction(() => window.orbitSketch.core.tv.flying > 0.5 && /THE STICK TURNS/.test(document.getElementById('statusline').textContent), null, WAIT);
    await p.keyboard.down('s');
    await p.waitForFunction(() => window.orbitSketch.core.tv.attack > 60, null, WAIT);
    await p.keyboard.up('s');
    await p.waitForFunction(() => window.orbitSketch.core.tv.attack > 60 && document.getElementById('fd-display'), null, WAIT);
    assert.ok(await inked() > 20000, 'the instrument is not drawn');
    assert.equal(await p.evaluate(() => { const c = document.getElementById('fd-display'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) return 1; return 0; }), 0, 'the flight director\'s display is under it');
    // the camera behind the craft on its way, whatever its nose does: the way the craft goes over the ground is away from the eye
    const ahead = await p.evaluate(() => {
      const { ctx, core } = window.orbitSketch, a = (core.s.alpha * Math.PI) / 180, b = (core.s.beta * Math.PI) / 180, x = ctx.axes;
      const way = [0, 1, 2].map((i) => x.fwd[i] * Math.cos(a) * Math.cos(b) + x.right[i] * Math.sin(b) + x.down[i] * Math.sin(a) * Math.cos(b));
      const l = Math.hypot(way[0], way[1]), e = [ctx.P[0] - ctx.cam[0], ctx.P[1] - ctx.cam[1]], m = Math.hypot(...e);
      return (way[0] * e[0] + way[1] * e[1]) / (l * m);
    });
    assert.ok(ahead > 0.8, `the camera is not behind the way it goes: ${ahead}`);
    // the nose swung off to the side, and the eye with it still behind the way: the Earth, the field and the craft all drawn from there
    await p.keyboard.down('e');
    await p.waitForFunction(() => { const { ctx, core } = window.orbitSketch, h = ctx.state.heading, e = [ctx.P[0] - ctx.cam[0], ctx.P[1] - ctx.cam[1]]; return core.tv.flying > 0.5 && (h[0] * e[0] + h[1] * e[1]) / Math.hypot(...e) < 0.7; }, null, WAIT);
    const apart = await p.evaluate(FROM_ONE_EYE);
    await p.keyboard.up('e');
    assert.ok(apart < 1, `the ground is drawn ${apart.toFixed(0)} m from where the field stands`);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('on a phone: a strip to yaw with while it flies, under a finger; let go, it gives nothing; and it is gone with the mode', { skip: why, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const context = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 }), p = await context.newPage(), errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(`${page.href}?q=low&scene=aerobatics`, { timeout: 240000 });   // over Dallas, where a person would
    const WAIT = { timeout: 90000, polling: 50 };
    await p.waitForFunction(() => window.orbitSketch && window.orbitSketch.core.s.alt > 1000, null, { timeout: 240000 });
    assert.equal(await p.isVisible('#yaw'), false, 'the mode off');
    await p.click('#btn-more');
    await p.click('#btn-tv');
    await p.evaluate(() => { window.orbitSketch.ctx.input.hands.throttle = 1; });
    await p.waitForSelector('#yaw', { state: 'visible', timeout: 90000 });
    await p.waitForFunction(() => /^TV · THE STICK/.test(document.getElementById('statusline').textContent), null, WAIT);   // the mode's own line, on a flight that is on its way home
    // over nothing else a thumb needs, and nothing over it
    const box = await p.$eval('#yaw', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    const over = await p.evaluate((b) => ['#stick', '#throttle', '#buttons button.quick'].flatMap((q) => [...document.querySelectorAll(q)]).filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.left < b.x + b.w && r.right > b.x && r.top < b.y + b.h && r.bottom > b.y; }).map((e) => e.id), box);
    assert.deepEqual(over, []);
    const cdp = await context.newCDPSession(p), touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: box.y + box.h / 2 }] });
    await touch('touchStart', box.x + box.w / 2);
    for (const k of [0.6, 0.75, 0.95]) await touch('touchMove', box.x + box.w * k);
    await p.waitForFunction(() => window.orbitSketch.ctx.input.hands.yaw === 1 && window.orbitSketch.core.tv.yawRate > 25, null, WAIT);   // the nose swings right
    await touch('touchEnd');
    await p.waitForFunction(() => window.orbitSketch.ctx.input.hands.yaw === 0, null, WAIT);
    // the instrument stands clear of it
    const foot = await p.evaluate(() => { const c = document.getElementById('tv-display'), k = c.width / window.innerWidth, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let y = c.height - 1; y >= 0; y--) for (let x = 0; x < c.width; x += 3) if (d[(y * c.width + x) * 4 + 3] > 0) return y / k; return 0; });
    assert.ok(foot > 100 && foot < box.y, `drawn down to ${foot}, over the strip at ${box.y}`);
    await p.evaluate(() => { window.orbitSketch.ctx.command('crew'); });   // the crew has it: no strip
    await p.waitForSelector('#yaw', { state: 'hidden', timeout: 90000 });
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
