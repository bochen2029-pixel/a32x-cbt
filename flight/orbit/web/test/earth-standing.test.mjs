// What stands round the start (earth-standing.js): sheds, houses and trees laid out from the same whole numbers as the
// country's painter, none of it on a highway, in a lake or on the airfield's ground, the copses by the fence out of every
// runway's way, and all of it the same twice. That they stand on the painter's own roofs is earth-page.test.mjs's to
// show, on the graphics card. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { noiseBlocks } from '../src/earth-noise.js';
import { why } from './three-here.mjs';

const LAT = 32.91569901, S = why ? null : await import('../src/earth-standing.js'), blocks = noiseBlocks(64);
const place = why ? null : S.placeOf(LAT), HALF = 1609.344 / 2, tracts = [];
if (!why) for (let i = -10; i < 10; i++) for (let j = -10; j < 10; j++) tracts.push(S.tractAt(place, i, j));
const of = (kind) => tracts.filter((t) => t.kind === kind);

test('the tracts round the field are works, open ground and homes, and none is the airfield\'s', { skip: why }, () => {
  const [w, o, h] = ['works', 'open', 'homes'].map((k) => of(k).length);
  assert.ok(w > 25 && o > 10 && h > 90, `${w} of works, ${o} open, ${h} of homes`);
  for (const t of tracts) if (t.kind) assert.ok(Math.max(Math.abs(t.x + 900) - 3500, Math.abs(t.y + 1150) - 4300) >= 700);
  // works crowd to the highways, as the painter has them
  const by = (k) => of(k).reduce((a, t) => a + place.margin(t.x, t.y), 0) / of(k).length;
  assert.ok(by('works') > 1.5 * by('homes'), `${by('works').toFixed(2)} against ${by('homes').toFixed(2)}`);
});

test('sheds keep to their tracts, off the roads and out of the lakes', { skip: why }, () => {
  const all = of('works').flatMap((t) => S.shedsOf(place, t).map((b) => ({ ...b, t })));
  assert.ok(all.length > 250, `${all.length} sheds`);
  for (const b of all) {
    assert.ok(b.x - b.w >= b.t.i * HALF && b.x + b.w <= (b.t.i + 1) * HALF && b.y - b.d >= b.t.j * HALF && b.y + b.d <= (b.t.j + 1) * HALF);
    assert.ok(!place.taken(b.x, b.y, Math.max(b.w, b.d)) && b.h >= 6 && b.h <= 12);
  }
});

test('houses stand in rows that do not run into each other, and are the same twice', { skip: why }, () => {
  const soft = S.smaller(blocks, 16), t = of('homes')[7], all = S.homesOf(place, t, soft);
  assert.ok(all.length > 350 && all.length < 900, `${all.length} houses in a tract`);
  assert.deepEqual(S.homesOf(place, t, soft), all);
  const near = all.map((a) => Math.min(...all.filter((b) => b !== a).map((b) => Math.hypot(a.x - b.x, a.y - b.y))));
  assert.ok(near.filter((d) => d < 13).length < 0.02 * all.length, `${near.filter((d) => d < 13).length} of ${all.length} within 13 m of the next`);
  for (const b of all) assert.ok(b.x > t.i * HALF && b.x < (t.i + 1) * HALF && b.y > t.j * HALF && b.y < (t.j + 1) * HALF && !place.taken(b.x, b.y, 10));
});

test('the copses keep 240 m from every runway\'s line, and stand along the fence', { skip: why }, () => {
  const all = S.fence(blocks, 12000);
  assert.ok(all.length > 600, `${all.length} trees`);
  for (const b of all) {
    assert.ok(S.offRunways(b.x, b.y) >= 240, `${b.x.toFixed(0)}, ${b.y.toFixed(0)}`);
    assert.ok(Math.max(Math.abs(b.x + 900) - 3500, Math.abs(b.y + 1150) - 4300) > -800);
  }
  assert.ok(Math.abs(S.offRunways(100, -2000) - 100) < 1 && S.offRunways(1515, -9000) < 1, 'a runway\'s line runs on past its ends');
});

test('a noise block made smaller keeps its mean, as the graphics card\'s own does', { skip: why }, () => {
  const mean = (g) => { let s = 0; for (let i = 0; i < g.length; i += 4) s += g[i]; return s / (g.length / 4); }, small = S.smaller(blocks, 16);
  assert.equal(small.n, 16);
  assert.equal(small.grain.length, 16 ** 3 * 4);
  assert.ok(Math.abs(mean(small.grain) - mean(blocks.grain)) < 0.3);
});
