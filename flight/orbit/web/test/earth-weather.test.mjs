// The day's weather (earth-weather.js) and what lies under a point (earth-below.js): the same from the same seed, laid
// out over the globe as the Earth's is, a cyclone with its eye, a fair day at the start with the field itself clear,
// and an answer to "what is below" that holds together. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { below, direction, heapTop, insideCloud, lowAt, weatherAt } from '../src/earth-below.js';
import { noiseBlocks } from '../src/earth-noise.js';
import { why } from './three-here.mjs';
import { FAIR, LAYERS, paintWeather, storms } from '../src/earth-weather.js';

const START = [32.91569901, -97.02600098], blocks = noiseBlocks(64);
const map = paintWeather({ w: 512, blocks, start: START }), world = { weather: map, blocks, start: direction(...START) };
const mean = (lat0, lat1, lon0, lon1, c) => {
  let s = 0, n = 0;
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
    const lat = 90 - (180 * (y + 0.5)) / map.h, lon = (360 * (x + 0.5)) / map.w - 180;
    if (lat < lat0 || lat > lat1 || lon < lon0 || lon > lon1) continue;
    const w = Math.cos((lat * Math.PI) / 180);
    s += w * map.data[(y * map.w + x) * 4 + c]; n += w;
  }
  return s / n / 255;
};

test('the noise blocks fill their range evenly, so a threshold is a share, and repeat without a seam', () => {
  const { n, grain } = blocks;
  for (let c = 0; c < 4; c++) for (const t of [0.2, 0.5, 0.8]) {
    let over = 0;
    for (let i = c; i < grain.length; i += 4) if (grain[i] / 255 > t) over++;
    assert.ok(Math.abs(over / n ** 3 - (1 - t)) < 0.01, `channel ${c}: ${over / n ** 3} over ${t}`);
  }
  let edge = 0, within = 0;   // the step across the block's edge is no greater than steps inside it
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) { const at = (x) => grain[((z * n + y) * n + x) * 4]; edge += Math.abs(at(n - 1) - at(0)); within += Math.abs(at(31) - at(32)); }
  assert.ok(edge < 1.4 * within, `${edge} against ${within}`);
});

test('the same seed is the same day, and another is another', () => {
  assert.deepEqual(paintWeather({ w: 128, blocks, start: START }).data, paintWeather({ w: 128, blocks, start: START }).data);
  assert.notDeepEqual(paintWeather({ w: 128, blocks, start: START, seed: 7 }).data, paintWeather({ w: 128, blocks, start: START }).data);
});

test('the weather is laid out as the Earth\'s', () => {
  const sahara = mean(18, 30, -10, 30, 0), southern = mean(-62, -48, -180, 180, 0), chile = mean(-28, -14, -84, -73, 0), trades = mean(-20, -8, -150, -110, 0);
  assert.ok(sahara < 0.12, `the Sahara ${sahara.toFixed(2)} clouded`);
  assert.ok(southern > 0.4, `the Southern Ocean ${southern.toFixed(2)}`);
  assert.ok(chile > 1.6 * trades, `the cold sea off Chile ${chile.toFixed(2)}, the open trades ${trades.toFixed(2)}`);
  const belt = mean(-3, 9, -180, 180, 3), poleward = mean(20, 32, -180, 180, 3);
  assert.ok(belt > 4 * poleward, `storms where the trades meet ${belt.toFixed(3)}, poleward ${poleward.toFixed(3)}`);
  assert.ok(storms(1974, 316).filter((s) => !s.tropical).length > 20 && storms(1974, 316).some((s) => s.tropical));
});

test('a tropical cyclone has a clear eye in a wall of cloud', () => {
  const s = storms(1974, 316).find((x) => x.tropical && x.lat > 0), at = (d) => weatherAt(world, s.lat, s.lon + d);
  assert.ok(at(0)[2] < 0.55 * at(1.6)[2], `high cloud ${at(0)[2].toFixed(2)} over the eye, ${at(1.6)[2].toFixed(2)} beside it`);
  assert.ok(at(1.6)[3] > 0.4 && at(12)[3] < 0.1);
});

test('the start has a fair day, small heaps about it, and none over the field', () => {
  assert.ok(mean(30, 36, -100, -94, 1) < 0.1 && mean(30, 36, -100, -94, 3) < 0.02);
  let heaps = 0, n = 0;
  for (let i = 0; i < 4000; i++) {
    const r = 4 + (i % 80) * 1.6, a = i * 2.39996, lat = START[0] + (r * Math.cos(a)) / 111.2, lon = START[1] + (r * Math.sin(a)) / 93.4, u = below(world, lat, lon);
    if (r * 1000 < FAIR.clear * 0.95) assert.ok(!u.cloud || u.cloud.layer === 'high', `low cloud ${r.toFixed(1)} km off the field`);
    else if (r > 18) { n++; if (u.cloud && u.cloud.layer === 'low') heaps++; }
  }
  assert.ok(heaps / n > 0.03 && heaps / n < 0.45, `${(100 * heaps / n).toFixed(0)} % of the sky round it`);
});

test('what lies below a point: sea, land and ice, the top of the cloud, nothing out of range', () => {
  assert.equal(below(world, 0, -150).surface, 'sea');
  assert.equal(below(world, 23, 10).surface, 'land');
  assert.equal(below(world, 72, -40).surface, 'ice');
  assert.ok(below(world, 33, 88).height > 4400);
  for (let i = 0; i < 3000; i++) {
    const lat = -88 + ((i * 7.31) % 176), lon = ((i * 137.508) % 360) - 180, u = below(world, lat, lon);
    assert.deepEqual(below(world, lat, lon), u);
    if (!u.cloud) { assert.equal(u.top, 0); continue; }
    assert.ok(u.cloud.cover >= 0.1 && u.cloud.cover <= 1 && u.cloud.top > u.cloud.base && u.top === u.cloud.top);
    assert.ok(u.cloud.layer === 'low' ? u.cloud.top <= FAIR.top : u.cloud.top >= LAYERS.high && u.cloud.top <= 12000, `${u.cloud.layer} at ${u.cloud.top}`);
  }
  assert.deepEqual(below(world, 10, 190), below(world, 10, -170), 'a longitude the long way round');
});

test('a heap is taller the thicker the cloud, and one is inside it only between its base and its top', () => {
  assert.ok(heapTop(0.1) < heapTop(0.3) && heapTop(1) <= FAIR.top && heapTop(0) >= FAIR.base);
  let found = 0;
  for (let i = 0; i < 6000 && found < 25; i++) {
    const lat = 29 + ((i * 0.0137) % 2.4), lon = -98 + ((i * 0.0291) % 3.5), h = lowAt(world, direction(lat, lon), weatherAt(world, lat, lon));
    if (h < 0.3) continue;
    found++;
    assert.ok(insideCloud(world, lat, lon, 1700) > 0.2, `${lat}, ${lon}: ${insideCloud(world, lat, lon, 1700)} at 1,700 m where the cloud stands ${h.toFixed(2)}`);
    for (const z of [0, FAIR.base - 1, FAIR.top + 1, 9000]) assert.equal(insideCloud(world, lat, lon, z), 0);
  }
  assert.ok(found > 5, `${found} heaps found`);
});

test('a far pixel hides as much as the puffs in it do together, though its noise is their average', { skip: why }, async () => {
  const { CLOUD_GLSL } = await import('../src/earth-cloud.js');
  const body = /float lowOver\(float h, float foot\) \{([^}]+)\}/.exec(CLOUD_GLSL)[1].replace('float b', 'const b').replace(/exp|sqrt/g, 'Math.$&');
  const let_ = new Function('h', 'foot', body), cover = (h) => (h <= 0 ? 0 : 1 - Math.exp(-h * (4 + 26 * h)));   // lowCover, as earth-below.js has it
  let seed = 1;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  for (const foot of [500, 2000, 4000]) {
    let all = 0, drawn = 0, plain = 0;
    for (let i = 0; i < 900; i++) {
      const lat = 30 + 7 * rnd(), lon = -104 + 14 * rnd(), w = weatherAt(world, lat, lon);
      let h = 0, c = 0;
      for (let k = 0; k < 36; k++) { const v = lowAt(world, direction(lat + (((k % 6) + 0.5) / 6 - 0.5) * foot / 111200, lon + ((Math.floor(k / 6) + 0.5) / 6 - 0.5) * foot / 93400), w); h += v / 36; c += cover(v) / 36; }
      all += c; drawn += cover(let_(h, foot)); plain += cover(h);
    }
    assert.ok(Math.abs(drawn / all - 1) < 0.1, `${foot} m a pixel: ${(drawn / all).toFixed(2)} of the cloud`);
    if (foot === 4000) assert.ok(plain / all < 0.7, `without it ${(plain / all).toFixed(2)}`);
  }
});
