// The Gulf on the page (src/sea*.js) is the core's (core/sea.cpp): the same place, the same waves and numbers, and the water's
// height as the page works it out, and as its shader does, the height the core is solid at. What is drawn stands no higher than
// what is solid by more than a hand's breadth anywhere near enough to touch. The first tests need the core as WebAssembly, the last
// the built page and Playwright's Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { COMING_S, FANS, GREAT, GULF, LEVEL, TO_SHORE, REACH, SEA_OUT, SEA_WAVES, WAVE, apartAt, fanFor, frameAt, heightAt, onLevel, phasesAt, ringAt, ripples, shareAt, waveAsked, waveFrom } from '../src/sea-level.js';
import { Core } from '../src/core.js';
import { RE, add, dot, scale, siteAxes, sub } from '../src/frames.js';
import { SCENE } from '../src/scenes-cards.js';
import { BOX, KIND, RIG, RIG_OUT, boxesOf, platform, skySeen } from '../src/rig-shape.js';

const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js')), page = resolve(process.env.ORBIT_PAGE || join(here, '..', '..', 'build-web', 'index.html'));
const noCore = !existsSync(built) && `no module at ${built}: build it first`;
const header = readFileSync(join(here, '..', '..', 'core', 'orbit_sea.h'), 'utf8');
const define = (n) => Number(header.match(new RegExp(`#define ${n}\\s+\\(?(-?[\\d.]+)`))[1]);
const names = (from, to) => [...header.slice(header.indexOf(`${from} = 0`), header.indexOf(to, header.indexOf(`${from} = 0`))).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/\bOC_(?:SEA|WAVE)_([A-Z_]+)\b/g)].map((m) => m[1].toLowerCase().replace(/_([a-z])/g, (_, c) => c.toUpperCase()));
const dice = (n) => { let a = n >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

async function core() {
  const m = await require(built)();
  m._oc_reset(32.91569901, -97.02600098, 180.3);
  const at = m._oc_sea_waves_out() / 8;
  return { m, waves: Float64Array.from(m.HEAPF64.subarray(at, at + m._oc_sea_waves_out_len())) };
}

test('where it is, its readouts and its waves\' fields are orbit_sea.h\'s', () => {
  assert.deepEqual(GULF, { lat: define('OC_GULF_LAT'), lon: define('OC_GULF_LON'), shoreDeg: define('OC_GULF_SHORE_DEG'), shoreM: define('OC_GULF_SHORE_M'), depth: define('OC_GULF_DEPTH_M') });
  assert.deepEqual(SEA_OUT, names('OC_SEA_NEAR', 'OC_SEA_COUNT'));
  assert.deepEqual(GREAT, { tall: define('OC_GREAT_M'), full: define('OC_GREAT_FULL_M'), gone: define('OC_GREAT_GONE_M'), bow: define('OC_GREAT_BOW_M'), soon: define('OC_WAVE_SOON'), late: define('OC_WAVE_LATE') });
  assert.equal(SEA_WAVES, define('OC_SEA_WAVES'));
  const fields = names('OC_WAVE_EAST', 'OC_WAVE_FIELDS');
  assert.deepEqual(fields.map((n) => WAVE[n]), fields.map((_, i) => i));
  assert.equal(WAVE.fields, fields.length);
});

test('the height the page works out is the one the core is solid at', { skip: noCore }, async () => {
  const { m, waves } = await core(), r = dice(3);
  assert.equal(waves.length, SEA_WAVES * WAVE.fields);
  let worst = 0, high = 0, partly = 0;
  for (let i = 0; i < 20000; i++) {
    const x = (r() - 0.5) * 9e5, y = (r() - 0.5) * 9e5, t = r() * 80000, h = m._oc_sea_level_at(x, y, t), s = shareAt(x, y);
    worst = Math.max(worst, Math.abs(h - heightAt(waves, x, y, t)));
    high = Math.max(high, h);
    if (s > 0 && s < 1) partly++;
  }
  assert.ok(worst < 1e-6, `they part by ${worst} m`);
  assert.ok(high > 2 && partly > 500, `${high} m at the most, ${partly} places where it dies away: the test asks little`);
});

test('and with the great wave on it, all the way in to the shore', { skip: noCore }, async () => {
  const { m, waves } = await core(), r = dice(5), said = [];
  assert.equal(m._oc_wave(40), 1);
  const out = () => { const p = m._oc_sea_out() / 8; return Object.fromEntries(SEA_OUT.map((n, i) => [n, m.HEAPF64[p + i]])); };
  for (const until of [35, 60, 600, 1100, 1300, 1500]) {   // s of the flight: at the platform, on its way, steepening, breaking, on the beach
    let k = out();
    while (m.HEAPF64[m._oc_out() / 8] < until - 0.01) m._oc_step(50);
    k = out();
    const t = m.HEAPF64[m._oc_out() / 8];
    let worst = 0, high = 0;
    for (let i = 0; i < 3000; i++) {
      const along = k.waveCrest + (r() - 0.45) * 4500, aside = (r() - 0.5) * 24000, x = along * TO_SHORE[0] + aside * TO_SHORE[1], y = along * TO_SHORE[1] - aside * TO_SHORE[0], h = m._oc_sea_level_at(x, y, t);
      worst = Math.max(worst, Math.abs(h - heightAt(waves, x, y, t, 0, k)));
      high = Math.max(high, h);
    }
    said.push(`${until} s: ${(k.waveCrest / 1000).toFixed(1)} km, ${high.toFixed(0)} m high`);
    assert.ok(worst < 1e-6, `at ${until} s they part by ${worst} m`);
    assert.ok(high > 10, `${high} m: no wave there`);
  }
  console.log(`  ${said.join('; ')}`);
});

test('by hand the great wave is let go two minutes out, and taken away the same way; and only where there is a sea', { skip: noCore }, async () => {
  const c = new Core(await require(built)()), said = [];
  c.reset();
  c.addBlock('sea', '_oc_sea_out', '_oc_sea_out_len', SEA_OUT);
  const asked = () => waveAsked(c.sea, (seconds) => { const did = c.m._oc_wave(seconds) === 1; c.read(); return did; }, (words) => said.push(words));
  c.m._oc_scene(SCENE.runway); c.read();
  asked();
  assert.equal(c.sea.wave, 0, 'none over Texas'); assert.match(said.at(-1), /No sea here/);
  c.m._oc_scene(SCENE.gulf); c.read();
  asked();
  assert.ok(Math.abs(c.sea.waveEta - COMING_S) < 1e-6, `${c.sea.waveEta} s`); assert.match(said.at(-1), /two minutes/);
  c.step(500);   // it rises out of the sea: there is none yet at the step it is let go
  assert.equal(c.sea.wave, 1);
  asked();
  assert.equal(c.sea.wave, 0); assert.match(said.at(-1), /gone/);
});

test('one is told where to look for the wave: it comes from the sea, square to the shore', () => {
  const from = (Math.atan2(-TO_SHORE[0], -TO_SHORE[1]) * 180) / Math.PI;
  for (const [off, words] of [[0, 'from straight ahead'], [20, 'from straight ahead'], [45, 'from ahead, on your left'], [90, 'from your left'], [-90, 'from your right'], [-140, 'from behind, on your right'], [180, 'from behind you'], [-170, 'from behind you']]) {
    for (const round of [0, 360, -360]) assert.equal(waveFrom(from + off + round), words, `${off}`);
  }
});

test('the phases under the eye give the same sea at a place reckoned from there', { skip: noCore }, async () => {
  const { waves } = await core(), out = new Float32Array(SEA_WAVES * 4), eye = [-8123.4, 5210.9], t = 12600.38;
  phasesAt(waves, eye, t, out);
  for (const [dx, dy] of [[0, 0], [10, -4], [-300, 800], [4000, 9000], [-20000, 1200]]) {
    let c = 0, s = 0, ck = 0, sk = 0;
    for (let i = 0; i < SEA_WAVES; i++) {   // as the shader sums them, from the same rounded numbers
      const [kx, ky, a, p] = out.subarray(i * 4, i * 4 + 4), k = Math.hypot(kx, ky), at = kx * dx + ky * dy + p;
      c += a * Math.cos(at); s += a * Math.sin(at); ck += k * a * Math.cos(at); sk += k * a * Math.sin(at);
    }
    const h = c + 0.5 * (c * ck - s * sk), off = Math.abs(h - heightAt(waves, eye[0] + dx, eye[1] + dy, t));
    assert.ok(off < 0.004, `${dx}, ${dy}: ${off} m`);
  }
});

test('the frame at the eye: a step along its two ways is that step on the Gulf\'s level, and its place is where it is', () => {
  const site = siteAxes(32.91569901, -97.02600098), toSite = (v) => [dot(v, site.east), dot(v, site.north), dot(v, site.up)];
  const spot = (x, y, h) => { const n = scale(add(add(scale(LEVEL.east, x), scale(LEVEL.north, y)), scale(LEVEL.up, Math.sqrt(RE * RE - x * x - y * y))), 1 / RE), p = toSite(scale(n, RE + h)); return [p[0], p[1], p[2] - RE]; };
  for (const [x, y, h] of [[0, 0, 10], [-5558, 5300, 50], [90000, -140000, 2000]]) {
    const cam = spot(x, y, h), F = frameAt(cam, site);
    assert.ok(Math.abs(F.high - h) < 1e-6 && Math.hypot(F.at[0] - x, F.at[1] - y) < 1e-5, `${F.high}, ${F.at}`);
    const p = add(cam, add(scale(F.one, 30), scale(F.two, -70))), e = add(add(scale(site.east, p[0]), scale(site.north, p[1])), scale(site.up, p[2] + RE)), g = onLevel(e);
    const want = [F.turn[0] * 30 - F.turn[2] * 70, F.turn[1] * 30 - F.turn[3] * 70];
    assert.ok(Math.hypot(g[0] - x - want[0], g[1] - y - want[1]) < 0.03, `${sub([...g, 0], [x, y, 0])} for ${want}`);
  }
});

test('the ripples are paint of one steepness, shorter than any solid wave, each at the speed its length gives it', () => {
  const r = ripples();
  for (let i = 0, last = 27; i < r.length; i += WAVE.fields) {
    const k = Math.hypot(r[i], r[i + 1]), length = (2 * Math.PI) / k;
    assert.ok(length < last && length > 1, `${length} m`);
    assert.ok(Math.abs(r[i + 3] ** 2 - 9.80665 * k) < 1e-9 && Math.abs(k * r[i + 2] - 0.05) < 1e-9);
    last = length;
  }
});

// The mesh between its corners, against the sea itself, as far out as a craft may touch what the eye sees of it.
test('what is drawn stands no higher than what is solid by more than a hand\'s breadth', { skip: noCore }, async () => {
  const { waves } = await core(), r = dice(9), out = [];
  for (const [tier, [around, steps]] of Object.entries(FANS)) for (const high of [2.5, 12, 55, 160]) {
    const fan = fanFor(high), half = 0.9, t = 12600, eye = [-5000, 4000];
    let over = 0, under = 0;
    for (let n = 0; n < 6000; n++) {
      const j = Math.floor(r() * steps * 0.72), i = Math.floor(r() * around), r0 = ringAt(j, steps, fan), r1 = ringAt(j + 1, steps, fan);
      if (r1 > 160) continue;   // the craft is some 60 m from the eye
      const corner = (I, J) => { const R = J ? r1 : r0, a = ((i + I) / around) * 2 * half - half, x = R * Math.cos(a), y = R * Math.sin(a); return [x, y, heightAt(waves, eye[0] + x, eye[1] + y, t, apartAt(R, fan, half, around, steps))]; };
      const low = r() < 0.5, tri = low ? [corner(0, 0), corner(1, 0), corner(0, 1)] : [corner(0, 1), corner(1, 0), corner(1, 1)];
      let u = r(), v = r();
      if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const p = [0, 1, 2].map((c) => tri[0][c] + u * (tri[1][c] - tri[0][c]) + v * (tri[2][c] - tri[0][c])), off = p[2] - heightAt(waves, eye[0] + p[0], eye[1] + p[1], t);
      over = Math.max(over, off);
      under = Math.max(under, -off);
    }
    out.push(`${tier} ${high} m up: ${(100 * over).toFixed(1)} over, ${(100 * under).toFixed(1)} under`);
    assert.ok(over < 0.1 && under < 0.12, `${tier}, the eye ${high} m up: drawn ${over.toFixed(3)} m over the water, ${under.toFixed(3)} under`);
  }
  console.log(`  cm: ${out.join('; ')}`);
});

test('the platform one sees is the one the core is solid at: nothing of it above the water stands out of its boxes, and every box is filled', { skip: noCore }, async () => {
  const { m } = await core(), at = m._oc_rig_boxes_out() / 8, block = Array.from(m.HEAPF64.subarray(at, at + m._oc_rig_boxes_out_len())), boxes = boxesOf(block);
  const text = readFileSync(join(here, '..', '..', 'core', 'orbit_rig.h'), 'utf8'), num = (n) => Number(text.match(new RegExp(`#define ${n}\\s+\\(?(-?[\\d.]+)`))[1]);
  assert.deepEqual(RIG, { deck: num('OC_RIG_DECK_M'), side: num('OC_RIG_DECK_SIDE_M'), along: num('OC_RIG_DECK_ALONG_M') });
  const list = (from, to) => [...text.slice(text.indexOf(`${from} = 0`), text.indexOf(to, text.indexOf(`${from} = 0`))).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/\bOC_(?:RIG|BOX)_([A-Z_]+)\b/g)].map((x) => x[1].toLowerCase().replace(/_([a-z])/g, (_, c) => c.toUpperCase()));
  assert.deepEqual(RIG_OUT, list('OC_RIG_ALONG', 'OC_RIG_COUNT'));
  assert.deepEqual(list('OC_BOX_ALONG', 'OC_BOX_FIELDS').map((n) => BOX[n]), [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(list('OC_RIG_LEG', '};').map((n) => KIND[n]), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(block.length % BOX.fields, 0);
  const out = (p, b) => Math.hypot(Math.max(b.x0 - p[0], p[0] - b.x1, 0), Math.max(b.y0 - p[1], p[1] - b.y1, 0), Math.max(b.z0 - p[2], p[2] - b.z1, 0));
  for (const gone of [false, true]) for (const fine of [0, 1, 2]) {
    const S = platform(boxes, { gone, fine }), there = boxes.filter((b) => b.kind === KIND.leg || (b.kind === KIND.left) === gone), filled = there.map(() => [1e9, -1e9]);
    assert.ok(S.index.length > 6000 && S.index.length < 75000, `${S.index.length / 3} triangles`);
    let far = 0, who = null, on = 0;
    for (let i = 0; i < S.at.length; i += 3) {
      const p = S.at.slice(i, i + 3);
      if (p[1] < -4) continue;   // under the water it is nobody's to hit
      let least = 1e9;
      there.forEach((b, k) => { const d = out(p, b); least = Math.min(least, d); if (d < 0.3) { filled[k][0] = Math.min(filled[k][0], p[1]); filled[k][1] = Math.max(filled[k][1], p[1]); } });
      if (least > 0.5) on++;
      if (least > far) { far = least; who = p; }
    }
    console.log(`  gone ${gone}, fine ${fine}: ${(S.index.length / 3)} triangles; the furthest corner ${far.toFixed(2)} m out of every box, at ${who.map((v) => v.toFixed(1))}; ${on} of ${S.at.length / 3} over half a metre`);
    const rails = 7;   // the rails, dishes and stairs, which break and bruise nobody
    assert.ok(far < rails, `gone ${gone}, fine ${fine}: ${far.toFixed(2)} m out of every box at ${who.map((v) => v.toFixed(1))}`);
    assert.ok(on < (gone ? 0.1 : 0.03) * S.at.length / 3,   // what the wave leaves is bent
       `gone ${gone}, fine ${fine}: ${on} of ${S.at.length / 3} corners stand out of the boxes`);
    if (!gone) there.forEach((b, k) => assert.ok(filled[k][1] > b.y1 - 2.6 && filled[k][0] < Math.max(b.y0, 0) + 2.6, `box ${k} (${b.kind}) is drawn from ${filled[k][0].toFixed(1)} to ${filled[k][1].toFixed(1)}, and is solid from ${b.y0} to ${b.y1}`));
    assert.ok(skySeen(S, boxes, 6).every((v) => v >= 0 && v <= 1));
  }
});

// ---- the built page ------------------------------------------------------------------------------------------------

function browser() {
  let pw = null;
  try { pw = require('playwright'); } catch { try { pw = require(join(execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(), 'playwright')); } catch { /* skipped */ } }
  return pw && pw.chromium;
}
const chromium = existsSync(page) ? browser() : null, noPage = !chromium && 'needs the built page and Playwright\'s Chromium';

test('in the page: the shader\'s water is the core\'s, it is drawn over the Gulf and nowhere else, and the eye stays out of it', { skip: noPage, timeout: 600000 }, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const p = await b.newPage({ viewport: { width: 320, height: 180 } }), errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 1500)); });
    await p.goto(`${pathToFileURL(page).href}?q=low&res=fixed&scene=gulf&guard=off`, { timeout: 300000 });
    await p.waitForFunction(() => window.orbitSketch && window.orbitSketch.ctx.sea.water, null, { timeout: 300000 });
    const seen = await p.evaluate(() => {
      const o = window.orbitSketch, ctx = o.ctx, sea = ctx.sea, c = o.core;
      Object.defineProperty(o.state, 'debt', { get: () => 0, set: () => {}, configurable: true });
      c.read();
      sea.update(ctx);
      const at = [];
      for (let i = 0; i < 200; i++) at.push([Math.cos(i * 2.4) * i * i * 0.3, Math.sin(i * 2.4) * i * i * 0.3]);
      const drawn = sea.drawn(ctx, at), t = c.s.t, core = at.map((a) => c.m._oc_sea_level_at(sea.at[0] + a[0], sea.at[1] + a[1], t));
      const worst = Math.max(...drawn.map((h, i) => Math.abs(h - core[i]))), tall = Math.max(...core);
      // and the great wave, on its way past the platform
      sea.letGo(ctx, 40);
      c.step(50 * 38);
      sea.update(ctx);
      const by = [], W = [0.6427876, -0.7660444];   // the way the wave comes from, east and north
      for (let i = 0; i < 300; i++) { const s = 100 + (i - 150) * 12, a = ((i * 37) % 200) * 40 - 4000; by.push([W[0] * s - W[1] * a - sea.at[0], W[1] * s + W[0] * a - sea.at[1]]); }
      const up_ = sea.drawn(ctx, by), t2 = c.s.t, solid = by.map((a) => c.m._oc_sea_level_at(sea.at[0] + a[0], sea.at[1] + a[1], t2)), great = Math.max(...up_.map((h, i) => Math.abs(h - solid[i]))), crest = Math.max(...solid), ridge = sea.water.ridge.visible;
      // the eye put into a wave is lifted out of it
      const P = [c.s.siteE, c.s.siteN, c.s.siteU], up = [P[0], P[1], P[2] + 6371000], r = Math.hypot(...up), n = up.map((v) => v / r), down = P.map((v, i) => v - n[i] * (c.s.alt + 4));
      const pose = sea.pose(ctx, { eye: down, target: P, up: n }, { up: n }), e = pose.eye, over = Math.hypot(e[0], e[1], e[2] + 6371000) - 6371000 - sea.waterUnder(ctx, e);
      return { great, crest, ridge, rig: Boolean(sea.rig && sea.rig.group.visible && sea.rig.group.parent === ctx.near), worst, tall, over, visible: sea.water.mesh.visible, parent: sea.water.mesh.parent === ctx.near };
    });
    assert.ok(seen.worst < 0.02, `the shader's height is off the core's by ${seen.worst} m`);
    assert.ok(seen.tall > 1, `${seen.tall} m: a flat sea`);
    assert.ok(seen.great < 0.05 && seen.crest > 100 && seen.ridge, `the shader's great wave, ${seen.crest} m, is off the core's by ${seen.great} m`);
    assert.ok(seen.rig, 'the platform is not drawn');
    assert.ok(seen.visible && seen.parent, 'it is not drawn');
    assert.ok(seen.over > 1.5 && seen.over < 1.8, `the eye is ${seen.over} m over the water`);
    const home = await p.evaluate(async () => { const o = window.orbitSketch; o.command('scene-runway'); for (let i = 0; i < 3; i++) await new Promise((done) => requestAnimationFrame(done)); return o.ctx.sea.water.mesh.visible; });
    assert.equal(home, false, 'the Gulf\'s water is drawn at the runway');
    assert.deepEqual(errors, []);
  } finally { await b.close(); }
});
