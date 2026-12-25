// The Range on the page (src/range-land.js, src/range-view.js) is the Range in the core (core/orbit_range.h): the same numbers, the same map, and
// near the eye the very triangles the craft flies into; and what is chosen to be drawn covers all there is to see, once, and no more than a
// laptop can draw. The core as WebAssembly, no browser. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Core, START } from '../src/core.js';
import { RE, latLonOf } from '../src/frames.js';
import { FINE, RANGE, RangeLand, SQUARES, WAY, choose, mapFrom, sizeOf } from '../src/range-land.js';

const here = dirname(fileURLToPath(import.meta.url)), core_ = join(here, '..', '..', 'core');
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const skip = !existsSync(built) && `no module at ${built}: build it first`;
let made = null;
const land = async () => made || (made = new RangeLand(new Core(await createRequire(import.meta.url)(built)())));
const dice = (n) => { let s = n * 2654435761 >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };

test('the page and the headers tell of one Range', () => {
  const h = readFileSync(join(core_, 'orbit_range.h'), 'utf8'), plan = readFileSync(join(core_, 'range_plan.h'), 'utf8');
  const is = (name) => Number(new RegExp(`#define ${name} (-?[0-9.]+)`).exec(h)[1]);
  assert.deepEqual([RANGE.lat, RANGE.lon, RANGE.half, RANGE.net, RANGE.tile, RANGE.table, RANGE.top, RANGE.units], ['LAT', 'LON', 'OUT_M', 'NET_M', 'TILE', 'TABLE', 'TOP_M', 'UNITS'].map((n) => is(`OC_RANGE_${n}`)));
  assert.equal(RANGE.out, Number(/RANGE_OUT = ([0-9.]+)/.exec(plan)[1]));
  assert.equal(RANGE.cell, Number(/RANGE_CELL = ([0-9.]+)/.exec(plan)[1]));
  const names = [...h.slice(h.indexOf('OC_WAY_X = 0')).matchAll(/OC_WAY_([A-Z]+)/g)].map((m) => m[1].toLowerCase());
  assert.deepEqual(WAY, names.slice(0, names.indexOf('fields')));
});

test('a place is where the core has it, by the map and by latitude and longitude', { skip }, async () => {
  const L = await land(), map = mapFrom(START.lat, START.lon), r = dice(3);
  let worst = 0;
  for (let k = 0; k < 4000; k++) {
    const x = (r() - 0.5) * 60000, y = (r() - 0.5) * 60000, h = r() * 5000, p = map.at(x, y, h), back = map.of(p);
    assert.ok(Math.hypot(back[0] - x, back[1] - y, back[2] - h) < 1e-5 && back[3], `${x}, ${y}, ${h} came back as ${back}`);
    const i = Math.floor((x + RANGE.half) / 4), j = Math.floor((y + RANGE.half) / 4), t = L.tile(i >> 5, j >> 5), s = (x + RANGE.half) / 4 - i, v = (y + RANGE.half) / 4 - j;
    const at = (a, b) => t[2 * (((j & 31) + b) * 33 + (i & 31) + a)], sw = at(0, 0), se = at(1, 0), nw = at(0, 1), ne = at(1, 1);
    const drawn = s >= v ? sw + (se - sw) * s + (ne - se) * v : sw + (nw - sw) * v + (ne - nw) * s;   // the triangle the page draws there
    const [lat, lon] = latLonOf(p, START.lat, START.lon);
    worst = Math.max(worst, Math.abs(drawn - (Math.hypot(x, y) < RANGE.out ? L.height(lat, lon) : drawn)));
  }
  assert.ok(worst < 0.002, `what is drawn and what is met differ by ${worst} m`);
});

test('the coarse table is the net at every eighth corner, so that the far ground meets the near', { skip }, async () => {
  const L = await land(), r = dice(9);
  for (let k = 0; k < 600; k++) {
    const i = 200 + Math.floor(r() * 1600), j = 200 + Math.floor(r() * 1600), t = L.tile(i >> 2, j >> 2), plain = t[2 * (((j & 3) * 8) * 33 + (i & 3) * 8) + 1];
    assert.ok(Math.abs(plain - L.table[j * RANGE.table + i] / RANGE.units) < 1e-3, `${plain} against ${L.table[j * RANGE.table + i] / RANGE.units} at ${i}, ${j}`);
  }
});

test('what is chosen covers the ground once, finely where one is near, and in a number a laptop can draw', { skip }, async () => {
  const L = await land(), r = dice(5);
  for (let k = 0; k < 40; k++) {
    const w = L.way[Math.floor(r() * L.way.length)], eye = k < 30 ? [w.x, w.y, w.z + 20 + 300 * r()] : [(r() - 0.5) * 90000, (r() - 0.5) * 90000, 500 + 9000 * r()];
    const got = [], covered = new Uint8Array(512 * 512);
    choose(L, eye, 2, () => true, () => true, (x, y, level, off) => {
      got.push([x, y, level]);
      const i = (x + RANGE.half) / 128, j = (y + RANGE.half) / 128, m = 2 ** level;
      for (let b = 0; b < m; b++) for (let a = 0; a < m; a++) covered[(j + b) * 512 + i + a]++;
      assert.ok(off >= 2 * sizeOf(level) || level === 0, `a piece of level ${level} is ${off.toFixed(0)} m off`);
    });
    for (let j = 0; j < 512; j++) for (let i = 0; i < 512; i++) assert.ok(covered[j * 512 + i] === 1 || (covered[j * 512 + i] === 0 && L.high[0][j * 512 + i] === 0), `square ${i}, ${j} drawn ${covered[j * 512 + i]} times`);
    assert.ok(got.length < 700, `${got.length} pieces`);
    if (k < 30) {   // the ground under the eye is the net itself
      const under = got.find(([x, y, level]) => eye[0] >= x && eye[0] < x + sizeOf(level) && eye[1] >= y && eye[1] < y + sizeOf(level));
      assert.equal(under[2], 0);
    }
  }
  // the net's corners not at hand yet: the table's do
  choose(L, [0, 0, 4000], 2, () => false, () => true, (x, y, level) => assert.ok(level >= FINE));
  assert.equal(sizeOf(FINE), SQUARES * RANGE.cell);
});

test('the Way as the page has it is a loop on the ground', { skip }, async () => {
  const L = await land(), n = L.way.length;
  assert.ok(n > 1500 && L.way[n - 1].along > 45000);
  for (let i = 0; i < n; i += 7) assert.ok(Math.abs(L.rough(L.way[i].x, L.way[i].y) - L.way[i].z) < 3, `${L.rough(L.way[i].x, L.way[i].y)} against ${L.way[i].z}`);
  assert.ok(Math.hypot(L.way[0].x - L.way[n - 1].x, L.way[0].y - L.way[n - 1].y) < 60);
  assert.equal(RE, 6371000);
});
