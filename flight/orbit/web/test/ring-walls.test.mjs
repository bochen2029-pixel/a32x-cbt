// The town on the open Ring's rim walls and the fronts of its houses, as their plans have them (ring-wall-plan.js,
// ring-fronts.js): plain numbers, asked in Node. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { RING } from '../src/core.js';
import { DECK_S, DECK_S0, DECK_S1, EDGE, LAND, ROUND, ROUND_TOWN, SPOKE_S, along, land, wrapS } from '../src/ring-land.js';
import { BAY, DEEP, STYLE, WALL_FOOT, WALL_TOP, skylineAt, wallCells } from '../src/ring-wall-plan.js';
import { frontsOf } from '../src/ring-fronts.js';

const TALL = RING.floor - RING.rim;

test('each wall is built end to end, once round, and nothing on it hangs over the land or stands in the air', () => {
  for (const side of [-1, 1]) {
    const L = wallCells()[side];
    for (let i = 1; i < L.length; i++) assert.ok(Math.abs(L[i].s0 - L[i - 1].s1) < 1e-6, `a gap at ${L[i].s0}`);
    assert.ok(Math.abs(L[L.length - 1].s1 - L[0].s0 - ROUND) < 1e-6, 'the last ends where the first begins');
    for (const c of L) {
      assert.ok(c.s1 - c.s0 > 0.9 * BAY, `a cell ${(c.s1 - c.s0).toFixed(1)} m wide`);
      const deck = along((c.s0 + c.s1) / 2, DECK_S), on = Math.abs(deck) < (DECK_S1 - DECK_S0) / 2;
      assert.equal(c.plane, on ? RING.width / 2 : EDGE, `the wall at ${c.s0.toFixed(0)} stands where the core's does, the drawn walls 30 m in`);
      if (!c.depth) continue;
      assert.ok(c.depth <= DEEP + 1 && c.plane - c.depth > LAND, `a block ${c.depth.toFixed(1)} m out at ${c.s0.toFixed(0)}: over the land`);
      assert.ok(c.top > WALL_FOOT + 20 && c.top <= (c.style === STYLE.gate ? TALL : WALL_TOP), `a top at ${c.top}`);
      if (c.crown) assert.ok(c.crown.top > c.top && c.crown.top <= WALL_TOP && c.crown.depth < c.depth && 2 * c.crown.inset < 0.8 * (c.s1 - c.s0), 'a crown set back on its block');
    }
  }
});

test('at each spoke a tower goes up to the yoke it carries, and at each end of the deck a pair stands to the wall\'s top', () => {
  for (const side of [-1, 1]) {
    for (let k = 0; k < RING.spokes; k++) {
      const { cell } = skylineAt(wrapS(k * SPOKE_S), side);
      assert.equal(cell.style, STYLE.lift);
      assert.ok(Math.abs(cell.top - (RING.floor - RING.yoke.r1)) < 1e-6, `the lift tower at spoke ${k} is ${cell.top} m, the yoke's underside ${RING.floor - RING.yoke.r1}`);
      assert.ok(cell.s1 - cell.s0 > 2 * RING.yoke.half, 'and wider than the yoke');
    }
    for (const s of [DECK_S0, DECK_S1]) { const { cell, top } = skylineAt(s, side); assert.equal(cell.style, STYLE.gate); assert.equal(top, TALL); }
  }
});

test('the wall is tall over a town and low along the woods, and the two walls are not each other\'s mirror', () => {
  const mean = (from, to) => { let t = 0, n = 0; for (const side of [-1, 1]) for (let s = from; s < to; s += 11) { t += skylineAt(wrapS(s), side).top; n++; } return t / n; };
  const town = mean(ROUND_TOWN.s - 500, ROUND_TOWN.s + 500), woods = mean(4 * SPOKE_S + 900, 5 * SPOKE_S - 900);
  assert.ok(town > 1.5 * woods, `over the Round Town ${town.toFixed(0)} m on the mean, along the Woods ${woods.toFixed(0)} m`);
  const a = [], b = [];
  for (let s = 0; s < ROUND; s += 11) { a.push(skylineAt(s, -1).top); b.push(skylineAt(s, 1).top); }
  const M = (v) => v.reduce((x, y) => x + y, 0) / v.length, ma = M(a), mb = M(b);
  let ab = 0, aa = 0, bb = 0;
  a.forEach((x, i) => { ab += (x - ma) * (b[i] - mb); aa += (x - ma) ** 2; bb += (b[i] - mb) ** 2; });
  const r = ab / Math.sqrt(aa * bb);
  assert.ok(r < 0.5, `the two skylines go together by ${r.toFixed(2)}`);
});

test('a house is a row of fronts that fill it, and keeps them as one walks up to it', async () => {
  for (const h of land().houses) {
    const F = frontsOf(h), bays = Math.max(1, Math.floor(h.l / 2.9));
    assert.equal(F[0].from, 0);
    for (let i = 1; i < F.length; i++) assert.equal(F[i].from, F[i - 1].from + F[i - 1].n);
    assert.equal(F[F.length - 1].from + F[F.length - 1].n, bays);
  }
  // the houses near a walker are another module's; where it is in the tree, its fronts are these
  const near = new URL('../src/ground-house.js', import.meta.url);
  if (!existsSync(near)) return;
  const other = await import(near);
  for (const h of land().houses) assert.deepEqual(other.frontsOf(h).map((f) => [f.from, f.n, f.wash, f.paint, f.kind]), frontsOf(h).map((f) => [f.from, f.n, f.wash, f.paint, f.kind]));
});
