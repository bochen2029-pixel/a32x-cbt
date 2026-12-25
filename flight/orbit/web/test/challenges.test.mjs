// The challenges: each can be won by hand, from its start point, by a made-up pilot who reads what a person reads and moves
// what a person moves; each is lost the ways its judge says; the score is the flight's, the same each time, and more for
// flying it better; the best is kept, and a page that may keep nothing goes on. The last test plays them on the built page,
// with Playwright's Chromium; the others need the core as WebAssembly. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHALLENGES, GATES, GATE_R, Judge, STORE, challengeOf, fmtTime, keepBest, loadBests, medal, padAlong, share, through } from '../src/challenges.js';
import { AUTOLAND_OUT } from '../src/autoland-hud.js';
import { AUTO, Core, RING, SAS } from '../src/core.js';
import { DECK_OUT } from '../src/deck-hud.js';
import { DOCK_OUT } from '../src/dock-hud.js';
import { RING_AIR_OUT, WORLD } from '../src/ring-air.js';
import { handsFor } from '../src/scenes-cards.js';

const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const noCore = !existsSync(built) && `no module at ${built}: build it first`;
const D = Math.PI / 180, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), wrap = (a) => ((((a + 540) % 360) + 360) % 360) - 180;
// the way home's readouts by name, as return-view.js has them (which draws, with three.js): its own test holds them to the header
const RET_OUT = readFileSync(join(here, '..', 'src', 'return-view.js'), 'utf8').match(/export const RET_OUT = \[([^\]]+)\]/)[1].match(/\w+/g);

async function core() {
  const c = new Core(await require(built)());
  c.reset();
  c.addBlock('deck', '_oc_deck_out', '_oc_deck_out_len', DECK_OUT);
  c.addBlock('dock', '_oc_dock_out', '_oc_dock_out_len', DOCK_OUT);
  c.addBlock('ret', '_oc_return_out', '_oc_return_out_len', RET_OUT);
  c.addBlock('ringAir', '_oc_ring_air_out', '_oc_ring_air_out_len', RING_AIR_OUT);
  c.addBlock('autoland', '_oc_autoland_out', '_oc_autoland_out_len', AUTOLAND_OUT);
  return c;
}

// ---- made-up pilots: ten times a second, from what is on the screen, the stick, the throttle and the keys ----
const PILOTS = {
  // the thrusters' keys: in as fast as the way left allows, kept in the middle
  dock({ dock: d }, h) {
    const key = (e) => (e > 0.015 ? 1 : e < -0.015 ? -1 : 0);
    h.tx = key(clamp(0.05 * d.gap, 0.1, 1.5) - d.closing);
    h.ty = key(clamp(-0.3 * d.offY, -0.5, 0.5) - d.rateY);
    h.tz = key(clamp(-0.3 * d.offZ, -0.5, 0.5) - d.rateZ);
  },
  // the glide path on the display's cues, by the keys, as autoland-core.test.mjs's person flies it: a look five times a second
  path({ al, deck: d, s }, h, { m }) {
    const lever = (v) => 0.5 + (Math.abs(v) < 0.05 ? 0 : Math.sign(v) * (0.12 + (0.88 * Math.min(8, Math.abs(v))) / 8)) / 2;
    if (m.next === undefined) { h.throttle = lever(d.vertical); m.next = 0; }
    if (s.t < m.next) return;
    m.next = s.t + 0.2;
    h.pitch = al.fdAlong - d.along < -1 ? -1 : 0;
    h.roll = al.fdAcross - d.across > 0.6 ? -1 : al.fdAcross - d.across < -0.6 ? 1 : 0;
    h.throttle += clamp(lever(al.fdVertical) - h.throttle, -0.12, 0.12);
  },
  // the deck's hold: along the line to pad 3, slower as it nears, and down once it is still
  pad({ deck: d }, h, { fast = 10 }) {
    const to = padAlong(2) - d.sectorS;
    h.pitch = -clamp(to * 0.12, -fast, fast) / 10;
    h.roll = clamp(-d.c * 0.02, -0.4, 0.4);
    h.throttle = Math.abs(to) > 0.6 || Math.abs(d.along) > 0.3 ? 0.5 : d.height > 6 ? 0.2 : 0.42;
  },
  // the glide: the nose where it keeps the speed; what is too high flown off by turning from side to side across the line;
  // then the gear, a flare, and the brakes
  glide({ s }, h, { m, speed = 115, keep = 260 }) {
    const c = Math.cos(0.3 * D), n = Math.sin(0.3 * D), along = -(s.siteN * c + s.siteE * n), off = -(s.siteE * c - s.siteN * n);   // m past the threshold; to the right of the line
    const was = m.was || [along - s.tas * 0.1, off, s.t - 0.1], dt = Math.max(1e-3, s.t - was[2]);
    m.was = [along, off, s.t];
    const drift = (off - was[1]) / dt, on = (along - was[0]) / dt, angle = Math.atan2(drift, Math.max(20, on)) / D;
    if (s.onGround > 0.5) {
      h.pitch = clamp(-s.pitch / 10, -0.6, 0.3);
      h.roll = 0;
      h.yaw = clamp(-off * 0.03 - drift * 0.15, -1, 1);
      h.brake = s.tas < 90 ? 1 : 0;
      return;
    }
    if (s.alt < 450) h.gear = true;
    const over = s.alt - (285 - along) / 5.75;                               // m too high, by the craft's own glide
    if (over < keep || s.alt < 900) m.side = 0;                              // the way back to the line takes some of it
    else m.side = !m.side ? 1 : off * m.side > 450 ? -m.side : m.side;
    const course = m.side ? 48 * m.side : clamp(-off * 0.09, -40, 40);
    const low = s.alt < 75, bank = clamp((course - angle) * 1.6, low ? -10 : -48, low ? 10 : 48);
    h.roll = clamp((bank - s.roll) / 16, -1, 1);
    // the flare: a sink that goes with the height, had by the attack that lifts a little more than the weight
    const sink = -clamp((s.alt - 3) * 0.27, 0.7, 24), more = clamp((sink - s.vs) * 0.8, -3, 4), attack = 4.8 * (122 / s.tas) ** 2 * (1 + more / 9.81);
    const nose = low ? Math.asin(s.vs / s.tas) / D + attack : clamp((s.tas - speed - (m.side ? 0 : clamp(over * 0.35, 0, 45))) * 0.8, -12, 10) - 5;   // the last of it: faster, which is steeper
    h.pitch = clamp((nose - s.pitch) * (low ? 0.3 : 0.1), -1, 1);
  },
  // the rings: along a smooth way through them, the bank for the bend a little ahead
  slalom({ s }, h, { speed = 170, judge }) {
    const line = [-Math.sin(126 * D), -Math.cos(126 * D)], right = [line[1], -line[0]], X = 17000;
    const at = (e, n) => [X + e * line[0] + n * line[1], e * right[0] + n * right[1]];
    const pts = [[0, 0, 3000], ...GATES.map((g) => [...at(g.at[0], g.at[1]), g.at[2]]), [21000, 0, 160]];
    const way = (x) => {
      let i = 0;
      while (i < pts.length - 2 && x > pts[i + 1][0]) i++;
      const [a, b] = [pts[i], pts[i + 1]], u = clamp((x - a[0]) / (b[0] - a[0]), 0, 1), k = Math.PI / (b[0] - a[0]);
      const f = (j) => a[j] + ((b[j] - a[j]) * (1 - Math.cos(Math.PI * u))) / 2, f1 = (j) => ((b[j] - a[j]) * k * Math.sin(Math.PI * u)) / 2, f2 = (j) => ((b[j] - a[j]) * k * k * Math.cos(Math.PI * u)) / 2;
      return { y: f(1), y1: f1(1), y2: f2(1), z: a[2] + (b[2] - a[2]) * u, z1: (b[2] - a[2]) / (b[0] - a[0]) };
    };
    const [x, y] = at(s.siteE, s.siteN), m = judge.run.pilot || (judge.run.pilot = {}), was = m.was || [x - s.tas * 0.1, y, s.siteU, s.t - 0.1], dt = Math.max(1e-3, s.t - was[3]);
    m.was = [x, y, s.siteU, s.t];
    const vy = (y - was[1]) / dt, vx = Math.max(50, (x - was[0]) / dt), vz = (s.siteU - was[2]) / dt, w = way(x + vx * 0.9), v = way(x);
    const a = vx * vx * w.y2 + 0.13 * (v.y - y) + 0.6 * (v.y1 * vx - vy);
    h.roll = clamp((clamp(Math.atan(a / 9.81) / D, -68, 68) - s.roll) / 18, -1, 1);
    // the nose: along the way it goes, and over it by the attack that carries the craft and bends the way up or down
    const more = clamp((v.z1 * vx + 0.2 * (v.z - s.siteU) - vz) * 0.7, -4, 5);
    h.pitch = clamp((Math.asin(clamp(vz / s.tas, -1, 1)) / D + (3.6 * (200 / s.tas) ** 2) * (1 + more / 9.81) - s.pitch) * 0.25, -1, 1);
    h.throttle = clamp(0.3 + (speed - s.tas) * 0.05, 0, 1);
  },
};

// Flies one, by its pilot, till the judge is done: steps of the core's own, the hands moved every fifth of them.
async function fly(id, how = {}, shared = null) {
  const c = shared || await core(), task = challengeOf(id);
  c.m._oc_scene(0);                                   // clear of the Ring, for its walls to be set
  assert.equal(c.m._oc_world(how.world ?? WORLD.open), how.world ?? WORLD.open);   // as the page opens (ring-air.js), unless told
  assert.equal(c.m._oc_scene(task.scene), 1, `${id}: its start point`);
  c.read();
  if (id === 'path') { c.auto(AUTO.off); c.sas(SAS.deck); }   // taken from the autoland (autoland-view.js, take)
  const h = handsFor(c.s, c.deck, SAS), now = { s: c.s, dock: c.dock, deck: c.deck, ret: c.ret, al: c.autoland }, judge = new Judge(task, now), o = { m: {}, ...how, judge };
  const from = c.s.t;
  let g = 0, said = '';
  while (!judge.watch(now) && c.s.t - from < 900) {
    said = judge.line(now);
    assert.doesNotMatch(said, /NaN|undefined|Infinity/, `${id}: "${said}"`);
    if (!how.hands) PILOTS[id](now, h, o);
    else how.hands(now, h, o);
    c.controls(h);
    c.step(5);
    g = Math.max(g, c.s.g);
  }
  return { ...(judge.over || { lost: 'never over' }), took: c.s.t - from, g, run: judge.run, c };
}
const told = (r) => (r.lost ? r.lost : `${r.points}: ${r.parts.map(([w, n]) => `${w} ${n}`).join(', ')}`);

test('each is won by hand from its start point, and a better flight is worth more', { skip: noCore }, async () => {
  const c = await core(), won = {};
  for (const task of CHALLENGES) {
    const r = await fly(task.id, {}, c);
    won[task.id] = r.points;
    assert.ok(!r.lost, `${task.name}: ${r.lost}`);
    assert.ok(r.points >= 700 && r.points <= 1000, `${task.name}: ${told(r)}`);
    assert.ok(r.g < 6, `${task.name}: ${r.g.toFixed(1)} g`);
    assert.equal(r.parts.reduce((n, p) => n + p[1], 0), r.points, 'the parts are the whole');
    assert.ok(r.parts.reduce((n, p) => n + p[2], 0) === 1000, `${task.name}: worth ${r.parts.map((p) => p[2])}`);
  }
  // the deck and the port in the roofed Ring too, in no air
  for (const id of ['dock', 'pad']) { const r = await fly(id, { world: WORLD.roofed }, c); assert.ok(r.points >= 700, `${id}, roofed: ${told(r)}`); }
  // the same flight again: the same score, to the point; and a slower one less
  const again = await fly('pad', {}, c);
  assert.equal(again.points, won.pad);
  const slow = await fly('pad', { fast: 4 }, c);
  assert.ok(slow.points < won.pad - 50, `slower by hand: ${told(slow)} against ${won.pad}`);
  const fast = await fly('slalom', { speed: 225 }, c);
  assert.ok(!fast.lost && fast.points > won.slalom, `the rings at 225 m/s: ${told(fast)}, against ${won.slalom} at 170`);
});

test('each is lost the ways it says', { skip: noCore }, async () => {
  const c = await core();
  const lose = async (id, hands, why) => { const r = await fly(id, { hands }, c); assert.match(r.lost || told(r), why, id); };
  // into the port at a run; the deck struck; the wrong pad; the ground short of the field; the rings left alone
  await lose('dock', (n, h) => { h.tx = 1; }, /struck|hit/i);
  await lose('pad', (n, h) => { h.throttle = 0; }, /^That is pad 2: pad 3 is the one$/);
  await lose('glide', (n, h) => { h.pitch = -0.4; }, /^Into the ground/);
  await lose('slalom', (n, h) => { h.pitch = -0.5; }, /^Into the ground$/);
  // the glide let down too soon: a touch short of the threshold is no landing on the runway, however soft
  const short = await fly('glide', { speed: 122, keep: 200 }, c);
  assert.match(short.lost || told(short), /^Down \d+ m short of the runway$/);
  // and handed to a crew, any of them
  for (const [id, mode] of [['dock', AUTO.dock], ['pad', AUTO.deck], ['slalom', AUTO.return]]) {
    const r = await fly(id, { hands: (n, h, o) => { if (o.judge.run.t0 + 1 < n.s.t) c.auto(mode); } }, c);
    assert.match(r.lost, /^The crew has it/, id);
  }
});

test('the rings: the way is cut where it crosses a ring\'s plane, forwards only, and measured from its middle', () => {
  const g = GATES[2], along = (d, side = 0) => g.at.map((x, i) => x + g.way[i] * d + (i === 0 ? -g.way[1] : i === 1 ? g.way[0] : 0) * side);
  const hit = through(g, along(-30, 20), along(10, 20));
  assert.ok(Math.abs(hit.f - 0.75) < 1e-9 && Math.abs(hit.off - 20) < 1e-6);
  assert.equal(through(g, along(10), along(-30)), null, 'backwards');
  assert.equal(through(g, along(-30), along(-10)), null, 'not there yet');
  assert.equal(GATES.length, 7);
  // from one side of the line to the other, the second to the right of whoever flies in
  assert.deepEqual(GATES.map(({ at, way }) => Math.sign(Math.round((at[0] * way[1] - at[1] * way[0]) / 10))), [0, 1, -1, 1, -1, 1, 0]);
  // through all but two of them, straight from each to the next: five sevenths of the rings, and the time's own part
  const task = challengeOf('slalom'), s = { t: 0, auto: 0, crashed: 0, siteE: 0, siteN: 0, siteU: 0 }, judge = new Judge(task, { s });
  GATES.forEach((ring, i) => {
    for (const d of [-40, 40]) {
      const side = i === 3 ? GATE_R + 5 : i === 5 ? -GATE_R - 60 : GATE_R - 5, p = ring.at.map((x, k) => x + ring.way[k] * d + (k === 2 ? side : 0));
      Object.assign(s, { t: s.t + (d < 0 ? 8 : 2), siteE: p[0], siteN: p[1], siteU: p[2] });
      judge.watch({ s });
    }
  });
  assert.deepEqual(judge.run.passed, [true, true, true, false, true, false, true]);
  assert.deepEqual(judge.over.parts[0], ['5 rings of 7', 357, 500]);
  assert.match(judge.over.parts[1][0], /^in 1:00\.0$/);   // from the first ring's plane to the last's: six tens
  // over 17C's numbers at the last, and each within 150 m of the line, 2.4 km and more from the one before
  const last = GATES.at(-1).at;
  assert.ok(Math.hypot(last[0], last[1]) < 60 && Math.abs(last[2] - 160) < 1, `${last}`);
  for (let i = 1; i < GATES.length; i++) assert.ok(Math.hypot(...GATES[i].at.map((x, k) => x - GATES[i - 1].at[k])) > 2300);
  assert.ok(GATE_R > 18 * 3, 'room for the wings, thrice over');
});

test('the pads stand where the core has them, and a score is shared out evenly', { skip: noCore }, async () => {
  assert.deepEqual([0, 1, 2].map(padAlong), [-RING.deck.padSpacing, 0, RING.deck.padSpacing]);
  assert.equal(share(400, 0.5, 0.5, 10), 400);
  assert.equal(share(400, 10, 0.5, 10), 0);
  assert.equal(share(400, 99, 0.5, 10), 0);
  assert.equal(share(300, 90, 60, 120), 150);
  assert.equal(fmtTime(83.46), '1:23.5');
  assert.deepEqual([1000, 900, 899, 700, 450, 449, 0].map(medal), ['gold', 'gold', 'silver', 'silver', 'bronze', '', '']);
});

test('the best is kept, only the best, and a page that may keep nothing goes on', () => {
  const kept = {}, storage = () => ({ getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } });
  const bests = loadBests(storage);
  assert.deepEqual(bests, {});
  assert.equal(keepBest(bests, 'dock', 640, storage), true);
  assert.equal(keepBest(bests, 'dock', 610, storage), false);
  assert.equal(keepBest(bests, 'dock', 640, storage), false, 'the same again is no new best');
  assert.equal(keepBest(bests, 'dock', 812, storage), true);
  assert.deepEqual(loadBests(storage), { dock: 812 });
  // what is not ours in there is left out
  kept[STORE] = '{"dock":"9999","pad":5000,"slalom":-3,"glide":700,"other":1}';
  assert.deepEqual(loadBests(storage), { glide: 700 });
  kept[STORE] = 'nonsense';
  assert.deepEqual(loadBests(storage), {});
  const refuses = () => { throw new Error('no storage here'); }, mine = loadBests(refuses);
  assert.equal(keepBest(mine, 'pad', 500, refuses), true);
  assert.equal(mine.pad, 500);
});

// ---- on the built page ----------------------------------------------------------------------------------------------

const page = new URL('../../build-web/index.html', import.meta.url);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { /* not installed here */ }
const noPage = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;
const WAIT = { timeout: 60000, polling: 50 };

test('on the page: chosen from the menu, flown, scored on a card, the best kept for the next visit, and another go', { skip: noPage, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const context = await browser.newContext({ viewport: { width: 960, height: 600 } }), p = await context.newPage(), errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    const until = (fn, arg) => p.waitForFunction(fn, arg, WAIT), text = (sel) => p.$eval(sel, (e) => e.innerText);
    await p.goto(`${page.href}?q=low&bare`, { timeout: 240000 });
    await until(() => window.orbitSketch && window.orbitSketch.core.s.t > 0);
    // \\, then C, then its number; the other page's cards are not on the keys now
    await p.keyboard.press('\\');
    await until(() => document.querySelector('#scenes').classList.contains('shown'));
    await p.keyboard.press('c');
    assert.deepEqual(await p.$$eval('#scenes .cards:not([hidden]) .card b', (b) => b.map((x) => x.textContent)), CHALLENGES.map((c) => c.name));
    assert.ok((await p.$$eval('#scenes .best', (b) => b.map((x) => x.textContent))).every((t) => t === 'not flown yet'));
    const keyOf = (id) => String(CHALLENGES.findIndex((c) => c.id === id) + 1);
    await p.keyboard.press(keyOf('pad'));
    await until(() => document.querySelector('#task').classList.contains('shown') && /^pad 3 400 m ahead/.test(document.querySelector('#task em').textContent));
    assert.match(await text('#task i'), /^0:0\d\.\d$/, 'the clock runs where time counts');
    // flown there and down by the module's pilot, the core stepped here without waiting for the frames
    await p.evaluate(`(() => { const c = window.orbitSketch.core, D = ${D}, clamp = ${clamp}, padAlong = () => ${padAlong(2)}, pilot = ({ ${String(PILOTS.pad)} }).pad;
      const h = { ...window.orbitSketch.ctx.input.hands }, was = c.deck.tdT;
      while (c.deck.tdT === was && c.s.crashed === 0) { pilot({ s: c.s, deck: c.deck }, h, {}); c.controls(h); c.step(5); window.orbitSketch.ctx.replay.tape.keep(c); }
      window.orbitSketch.ctx.input.hands.throttle = 0.4; })()`);
    await until(() => document.querySelector('#score').classList.contains('shown'));
    const points = Number((await text('#score .points')).match(/^\d+/)[0]);
    assert.ok(points > 850, `${points}`);
    assert.match(await text('#score .medal'), /Your first: the one to beat/);
    assert.equal(await p.evaluate(() => window.orbitSketch.state.warp), 0, 'the flight waits while the card is read');
    assert.equal(await p.evaluate((k) => JSON.parse(localStorage.getItem(k)).pad, STORE), points);
    // the landing again from outside, and then the card again
    assert.deepEqual(await p.$$eval('#score .ways button', (b) => b.map((x) => x.firstChild.textContent)), ['AGAIN', 'WATCH IT', 'OTHERS', 'FLY ON']);
    await p.keyboard.press('[');
    await until(() => document.body.classList.contains('replaying') && getComputedStyle(document.querySelector('#score')).visibility === 'hidden');
    await p.keyboard.press('v');
    await until(() => !document.body.classList.contains('replaying') && getComputedStyle(document.querySelector('#score')).visibility === 'visible' && window.orbitSketch.state.warp === 0);
    // another go: the same start point, the clock from nought; let down where it stands, it is the wrong pad
    await p.keyboard.press('Backspace');
    await until(() => !document.querySelector('#score').classList.contains('shown') && window.orbitSketch.core.s.t < 1127 && window.orbitSketch.state.warp === 1);
    await p.evaluate(() => { const o = window.orbitSketch; o.ctx.input.hands.throttle = 0; const c = o.core, was = c.deck.tdT; while (c.deck.tdT === was) { c.controls(o.ctx.input.hands); c.step(5); } });
    await until(() => /That is pad 2: pad 3 is the one/.test(document.querySelector('#score').innerText));
    // Esc flies on; the menu has the best
    await p.keyboard.press('Escape');
    await until(() => !document.querySelector('#score').classList.contains('shown') && !document.querySelector('#task').classList.contains('shown') && window.orbitSketch.state.warp === 1);
    await p.click('#btn-challenges');
    await until((n) => document.querySelector('[data-task="pad"] .best').textContent === `your best ${n} of 1000`, points);
    // the slalom: its rings in the sky, and the crew given the craft ends it
    await p.keyboard.press(keyOf('slalom'));
    await until(() => /^ring 1 of 7/.test(document.querySelector('#task em').textContent) && document.querySelector('#task-mark').style.display === 'block');
    assert.equal(await p.evaluate(() => window.orbitSketch.ctx.near.children.filter((m) => m.geometry && m.geometry.type === 'TorusGeometry' && m.visible).length), 3);
    await p.keyboard.press(' ');
    await until(() => /The crew has it: these are flown by hand/.test(document.querySelector('#score').innerText));
    // on the glide there is nothing for a crew to fly with: it says so, and the glide goes on
    await p.keyboard.press('Escape');
    await until(() => !document.querySelector('#score').classList.contains('shown'));   // a frame on: else it ends what is begun next
    await p.evaluate(() => window.orbitSketch.command('task-glide'));
    await until(() => / : 1 of its 5\.7$/.test(document.querySelector('#task em').textContent) && window.orbitSketch.core.s.prop === 0);
    assert.doesNotMatch(await text('#hint'), /the crew flies home/);
    await p.keyboard.press(' ');
    await until(() => /^Nothing in the tank/.test(document.querySelector('#say').textContent));
    assert.equal(await p.evaluate(() => Math.round(window.orbitSketch.core.s.auto)), AUTO.off);
    assert.ok(await p.evaluate(() => document.querySelector('#task').classList.contains('shown')));
    // the glide path starts under the autoland, and is the pilot's from the first moment, on its cues
    await p.evaluate(() => window.orbitSketch.command('task-path'));
    await until(() => /to go · \d+ m up · /.test(document.querySelector('#task em').textContent) && Math.round(window.orbitSketch.core.s.auto) === 0 && window.orbitSketch.core.autoland.fdValid > 0.5);
    assert.equal(await p.evaluate(() => document.querySelector('#score').classList.contains('shown')), false, 'the autoland that began it is no crew given it');
    assert.equal(await text('#task i'), '', 'no clock where it does not');
    // a visit later the best is still there
    const q = await context.newPage();
    await q.goto(`${page.href}?q=low&challenge=pad`, { timeout: 240000 });
    await q.waitForFunction(() => window.orbitSketch && document.querySelector('#task').classList.contains('shown'), null, WAIT);
    assert.equal(await q.evaluate(() => window.orbitSketch.ctx.core.s.sas), SAS.deck);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
