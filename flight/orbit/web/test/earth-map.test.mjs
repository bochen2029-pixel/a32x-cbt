// The globe's land (data/earth.js, earth-pack.js, earth-map.js): the packed grids come out as they went in, damage is
// noticed, real places have their real height and cover, and the year goes round: snow in Moscow in January and not in
// July, Buenos Aires green in January. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as DATA from '../data/earth.js';
import { KINDS, STEEPEST, landGrids, paintLand, paintShape, readGrid, summer, temperature } from '../src/earth-map.js';
import { pack, sumOf, unpack } from '../src/earth-pack.js';
import { rand3 } from '../src/earth-noise.js';

const G = landGrids();
const u = (lon) => (lon + 180) / 360, v = (lat) => (90 - lat) / 180;
const height = (lat, lon) => readGrid(G.height, G.hw, G.hh, u(lon), v(lat));
const kind = (lat, lon) => KINDS[G.kinds[Math.floor(v(lat) * G.kh) * G.kw + Math.floor(u(lon) * G.kw)]];

test('a grid comes out of its packing as it went in: smooth, rough, flat and jagged', () => {
  const r = rand3(7), w = 97, h = 61;
  const fields = { smooth: (x, y) => 60 + 50 * Math.sin(x / 9) * Math.cos(y / 7), noise: (x, y) => 255 * r(x, y, 1), flat: () => 0, cliffs: (x, y) => ((x >> 4) + (y >> 4)) % 2 ? 255 : 0 };
  for (const [name, f] of Object.entries(fields)) {
    const a = Uint8Array.from({ length: w * h }, (_, i) => Math.floor(f(i % w, Math.floor(i / w))));
    assert.deepEqual(unpack({ w, h, levels: 256, data: pack(a, w, h, 256), sum: sumOf(a) }), a, name);
    const k = a.map((x) => x % 13);
    assert.deepEqual(unpack({ w, h, levels: 13, kinds: true, data: pack(k, w, h, 13, true), sum: sumOf(k) }), k, `${name}, as kinds`);
  }
  assert.throws(() => pack(new Uint8Array([9]), 1, 1, 4), /not under 4/);
});

test('the page\'s own grids unpack, and one damaged character is noticed', () => {
  for (const [name, g] of Object.entries(DATA)) {
    assert.equal(unpack(g).length, g.w * g.h, name);
    const at = Math.floor(g.data.length / 3), bad = { ...g, data: g.data.slice(0, at) + (g.data[at] === 'A' ? 'B' : 'A') + g.data.slice(at + 1) };
    assert.throws(() => unpack(bad), /did not unpack/, name);
  }
});

test('real places have their height', () => {
  for (const [name, lat, lon, lo, hi] of [['the Tibetan plateau', 33, 88, 4400, 5400], ['the Altiplano', -20, -67.5, 3500, 4300], ['the Netherlands', 52.3, 5, -250, 60], ['Greenland\'s middle', 72, -38, 2900, 3300],
    ['Denver', 39.7, -105.2, 1500, 2600], ['the Amazon', -3, -60, 0, 120], ['KDFW', 32.9, -97, 100, 260]]) {
    const h = height(lat, lon);
    assert.ok(h >= lo && h <= hi, `${name}: ${h.toFixed(0)} m`);
  }
  for (const [name, lat, lon] of [['the mid-Pacific', 0, -150], ['the Atlantic', 30, -45]]) assert.ok(height(lat, lon) <= -199, name);
  assert.ok(height(23.6, -78.6) > -30, `the Bahamas' banks are shoals: ${height(23.6, -78.6).toFixed(0)} m`);
});

test('real places have their cover', () => {
  for (const [name, lat, lon, want] of [['the Amazon', -5, -62, /evergreen/], ['the Sahara', 24, 8, /bare/], ['Greenland', 72, -40, /ice/], ['Iowa', 42, -93.5, /crops/], ['the Congo', 0, 22, /evergreen/], ['the Pacific', 0, -150, /water/], ['the Nile\'s delta', 31, 31.5, /crops/]]) {
    assert.match(kind(lat, lon), want, name);
  }
});

test('the land is painted as it looks, and by the season', () => {
  const at = (m, lat, lon) => { const i = (Math.floor(v(lat) * m.h) * m.w + Math.floor(u(lon) * m.w)) * 4; return { ground: [...m.ground.slice(i, i + 3)], snow: m.ground[i + 3], growth: [...m.growth.slice(i, i + 3)], hides: m.growth[i + 3] }; };
  const jan = paintLand(1024, 15), jul = paintLand(1024, 196);
  const sahara = at(jul, 24, 8), amazon = at(jul, -5, -62);
  assert.ok(sahara.hides < 40 && sahara.ground[0] > sahara.ground[2] + 40, `the Sahara is bare and warm: ${JSON.stringify(sahara)}`);
  assert.ok(amazon.hides > 230 && amazon.growth[1] > amazon.growth[0] && amazon.growth[1] < 60, `the Amazon dark and green: ${JSON.stringify(amazon)}`);
  assert.ok(at(jan, 55.8, 38).snow > 200 && at(jul, 55.8, 38).snow === 0, 'Moscow under snow in January, not in July');
  const pampas = (m) => { const g = at(m, -35, -61).growth; return g[1] - g[0]; };
  assert.ok(pampas(jan) > pampas(jul) + 5, `the pampas greener in January: ${pampas(jan)} against ${pampas(jul)}`);
  assert.equal(at(jan, 72, -40).snow, 255);
});

test('the year is warm where and when it should be', () => {
  assert.ok(summer(45, 206) > 0.99 && summer(-45, 206) < -0.99);
  assert.ok(temperature(0, 0, 100) > 25 && temperature(75, 0, 20) < -20 && temperature(28, 6000, 200) < temperature(28, 0, 200) - 35);
});

test('the country\'s slopes run the way the heights do', () => {
  const s = paintShape(), at = (lat, lon) => { const i = (Math.floor(v(lat) * s.h) * s.w + Math.floor(u(lon) * s.w)) * 4; return [...s.data.slice(i, i + 4)].map((x) => x / 255); };
  const slope = (x) => Math.sign(2 * x - 1) * (2 * x - 1) ** 2 * STEEPEST;
  assert.ok(slope(at(27.3, 86)[1]) > 0.01, 'south of the Himalaya the land climbs to the north');
  assert.ok(slope(at(-24, -69.6)[0]) > 0.005, 'west of the Andes it climbs to the east');
  assert.ok(Math.abs(slope(at(-3, -60)[0])) < 0.002, 'the Amazon lies flat');
  assert.ok(at(42, -93.5)[3] > 0.6, 'Iowa is tilled');
});
