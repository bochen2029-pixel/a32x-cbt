// The open Ring's land, as numbers: one water all the way round, nothing over 25 m but on the deck, the way in kept
// clear, open ground as flat as the core's floor, every place answered as the maps are painted; water that falls as
// the turning frame says; and the Sun let in just where a straight line to it is clear. No three.js, no browser. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { RING } from '../src/core.js';
import {
  CROPS, DECK_S, DECK_S0, DECK_S1, FALL_M, GAMES, KIND, KINDS, LAND, REACHES, RF, ROUND, SPOKE_S, TOP_M, WALL_LANE, along, bridgeRise, civicTall, fallLean,
  groundAt, heightAt, land, local, placeAt, reachAt, riverAt, waterAt, wrapS,
} from '../src/ring-land.js';
import { LandMaps, lamps } from '../src/ring-land-paint.js';
import { CELL, CELLS, STRIDE, plant, treesIn } from '../src/ring-wood.js';
import { boats, flocks, onTramway, sheep, trams } from '../src/ring-moves.js';
import { EDGE, HALF, YOKE, frameShade, sunOver } from '../src/ring-sun.js';

const D = Math.PI / 180;
// places spread evenly over the land, the same ones every time (the golden ratio's and the plastic number's fractions)
const places = (n, wide = LAND - 1) => Array.from({ length: n }, (_, i) => [((i * 0.6180339887498949) % 1) * ROUND, (((i * 0.7548776662466927) % 1) * 2 - 1) * wide]);
const overDeck = (s) => s > DECK_S0 && s < DECK_S1;

test('one water goes the whole way round the wheel, broken only by the flight deck', () => {
  // flooded, a cell at a time, from the water at the deck's one end: it reaches the water at the other, and the river
  // at every step between, whichever way round the islands it goes
  const step = 5, n = Math.round(ROUND / step), m = Math.floor((2 * LAND) / step), wet = new Uint8Array(n * m), seen = new Uint8Array(n * m);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) wet[i * m + j] = waterAt(i * (ROUND / n), -LAND + (j + 0.5) * step) > 0 ? 1 : 0;
  const i0 = Math.ceil((DECK_S1 + 60) / step), stack = [i0 * m + Math.floor(m / 2)];
  assert.ok(wet[stack[0]], 'water before the deck');
  seen[stack[0]] = 1;
  while (stack.length) {
    const k = stack.pop(), i = Math.floor(k / m), j = k % m;
    for (const [a, b] of [[(i + 1) % n, j], [(i + n - 1) % n, j], [i, j + 1], [i, j - 1]]) { const q = a * m + b; if (b >= 0 && b < m && wet[q] && !seen[q]) { seen[q] = 1; stack.push(q); } }
  }
  const reached = (s) => { const i = Math.floor(wrapS(s) / (ROUND / n)); for (let j = 0; j < m; j++) if (seen[i * m + j]) return true; return false; };
  for (let s = DECK_S1 + 30; s < DECK_S0 + ROUND - 30; s += 10) assert.ok(reached(s), `the water does not get as far as ${wrapS(s).toFixed(0)} m`);
  for (let s = DECK_S0; s < DECK_S1; s += 10) assert.ok(!reached(s), 'none on the deck');
  for (let s = 0, a = riverAt(0).c; s < ROUND; s += 3) {
    const r = riverAt(s + 3);
    assert.ok(Math.abs(r.c - a) < 3 && Math.abs(r.c) + r.half < LAND - 20, `the river at ${s} m: ${(r.c - a).toFixed(1)} m aside in 3 m, ${r.c.toFixed(0)} m from the plane`);
    a = r.c;
  }
});

test('the plan closes on itself: at the seam the ground, the water and the heights run straight on', () => {
  for (let c = -LAND + 1; c < LAND; c += 7) {
    assert.ok(Math.abs(waterAt(0, c) - waterAt(ROUND - 0.01, c)) < 0.1, `water at c ${c}`);
    assert.ok(Math.abs(heightAt(0, c) - heightAt(ROUND - 0.01, c)) < 0.02, `height at c ${c}`);
  }
  assert.equal(wrapS(-10), ROUND - 10);
  assert.ok(Math.abs(along(5, ROUND - 5) - 10) < 1e-9 && Math.abs(along(ROUND - 5, 5) + 10) < 1e-9, 'along goes the short way');
  assert.deepEqual([0, SPOKE_S + 1, ROUND - 1].map(reachAt), [0, 1, 5]);
  assert.equal(REACHES.length, RING.spokes);
});

const maps = new LandMaps(4096, 128).paint();
const trees = plant();

test('nothing outside the flight deck stands more than 25 m over the floor', () => {
  const L = land();
  let tallest = 0;
  const see = (top, what) => { assert.ok(top <= TOP_M, `${what} stands ${top.toFixed(1)} m`); tallest = Math.max(tallest, top); };
  for (const h of L.houses) see(Math.max(0, heightAt(h.s, h.c)) + h.h + h.ridge, `a house at ${h.s.toFixed(0)}, ${h.c.toFixed(0)}`);
  for (const h of L.civic) see(Math.max(0, heightAt(h.s, h.c)) + civicTall(h), `a ${h.type} at ${h.s.toFixed(0)}`);
  for (const b of L.bridges) see(bridgeRise(b) + 4, 'a bridge and its lamps');
  for (let i = 0; i < trees.count; i++) see(trees.data[i * STRIDE + 2] + trees.data[i * STRIDE + 3], `a tree at ${trees.data[i * STRIDE].toFixed(0)}`);
  for (const [s, c] of places(20000, EDGE - 0.5)) see(placeAt(s, c).top, `what is at ${s.toFixed(0)}, ${c.toFixed(0)}`);
  assert.ok(tallest > 20, `${tallest.toFixed(1)} m: the check has something to check`);
});

test('the way in is clear: under the glide path everything stands at least 30 m below it, and near the deck it is water', () => {
  const L = land(), glide = Math.tan(3 * D), pad = DECK_S + RING.deck.padSpacing;   // the spinward pad's, the lowest over the land (orbit_autoland.h)
  const path = (s) => 20 + along(s, pad) * glide, within = 60;                     // m to each side
  for (let s = DECK_S1 + 1; s < DECK_S1 + 2600; s += 9) for (let c = -within; c <= within; c += 6) {
    const p = placeAt(s, c);
    assert.ok(p.top <= path(s) - 30, `${p.kind} ${p.top.toFixed(1)} m tall, ${along(s, pad).toFixed(0)} m from the pad, the path ${path(s).toFixed(0)} m up`);
    if (s > DECK_S1 + 20 && s < DECK_S1 + 900) assert.equal(p.kind, 'water', `at ${s.toFixed(0)}, ${c}`);
  }
  for (let i = 0; i < trees.count; i++) {
    const s = trees.data[i * STRIDE], c = trees.data[i * STRIDE + 1], d = along(s, DECK_S1);
    if (d > 0 && d < 2600 && Math.abs(c) < within) assert.ok(trees.data[i * STRIDE + 2] + trees.data[i * STRIDE + 3] <= path(s) - 30, `a tree ${d.toFixed(0)} m out`);
  }
  for (const h of L.houses) assert.ok(!(along(h.s, DECK_S1) > 0 && along(h.s, DECK_S1) < 1200 && Math.abs(h.c) < 140), 'no house under the approach');
});

test('open ground is as flat as the core\'s floor, so that a craft down on a meadow stands on it: hills only under woods', () => {
  const hard = new Set(['wood', 'water', 'house', 'deck', 'path']);
  let hill = 0;
  for (const [s, c] of places(30000)) {
    const p = placeAt(s, c);
    if (!hard.has(p.kind)) assert.ok(Math.abs(p.ground) <= 0.76, `${p.kind} at ${s.toFixed(0)}, ${c.toFixed(0)} lies ${p.ground.toFixed(2)} m from the floor`);
    if (p.kind === 'wood') hill = Math.max(hill, p.ground);
  }
  assert.ok(hill > 5, `the woods have hills, to ${hill.toFixed(1)} m`);
});

test('a place is answered as it is painted: the plan asked at a point and the maps agree', () => {
  const same = {}, all = {};
  const groups = { water: 'water', wood: 'wood', deck: 'deck', field: 'field', town: 'town' };
  for (const [s, c] of places(20000)) {
    const k = maps.index(s, c), i = k % maps.w, j = Math.floor(k / maps.w), g = groups[KINDS[groundAt(maps.s(i), maps.c(j))]];
    if (!g || maps.kind[k] === KIND.house) continue;
    all[g] = (all[g] || 0) + 1;
    if (KINDS[maps.kind[k]] === g) same[g] = (same[g] || 0) + 1;
  }
  for (const g of Object.keys(groups)) assert.ok(all[g] > 300 && same[g] === all[g], `${g}: ${same[g]} of ${all[g]}`);
  // and what placeAt says stands there is what the map of heights holds, to a sample's width
  let wrong = 0, seen = 0;
  for (const h of land().houses) { const k = maps.index(h.s, h.c); seen++; const tall = Math.max(0, heightAt(h.s, h.c)) + h.h + h.ridge * 0.55; if (![0, 1, -1, maps.w, -maps.w].some((d) => maps.kind[k + d] === KIND.house && Math.abs(maps.top[k + d] - tall) < 1.5)) wrong++; }
  assert.ok(wrong <= seen * 0.02, `${wrong} of ${seen} houses not on the map as tall as they are`);
  assert.equal(placeAt(DECK_S, 0).kind, 'deck');
  assert.equal(placeAt(land().houses[5].s, land().houses[5].c).kind, 'house');
  assert.equal(placeAt(7050, -200).name, 'Broad Lake');
});

test('houses stand on dry land, off the deck, the ways and each other', () => {
  const L = land();
  assert.ok(L.houses.length > 1000, `${L.houses.length} houses`);
  const corners = (h, m = 0) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, y]) => { const a = x * (h.l / 2 + m), b = y * (h.w / 2 + m), k = Math.cos(h.a), n = Math.sin(h.a); return [h.s + a * k - b * n, h.c + a * n + b * k]; });
  for (const h of L.houses) {
    for (const [s, c] of corners(h)) {
      assert.ok(waterAt(wrapS(s), c) < -1, `a house's corner in the water at ${s.toFixed(0)}, ${c.toFixed(0)}`);
      assert.ok(!overDeck(wrapS(s)) && Math.abs(c) < LAND, 'off the deck and the terraces');
    }
    for (const g of GAMES) { const [x, y] = local(g, h.s, h.c, g.turn); assert.ok(Math.abs(x) > g.a - 1 || Math.abs(y) > g.b - 1, `a house on the ${g.type}`); }
  }
  const by = [...L.houses].sort((a, b) => a.s - b.s);
  let near = 0;
  for (let i = 0; i < by.length; i++) for (let j = i + 1; j < by.length && by[j].s - by[i].s < 60; j++) {
    const a = by[i], b = by[j];
    // apart along one of the two houses' axes: no overlap
    const apart = [a, b].some((h) => { const o = h === a ? b : a, q = corners(o).map(([s, c]) => local(h, s, c)); return [0, 1].some((k) => { const lim = (k ? h.w : h.l) / 2 - 0.4; return q.every((p) => p[k] > lim) || q.every((p) => p[k] < -lim); }); });
    if (!apart) near++;
  }
  assert.ok(near <= 12, `${near} pairs of houses in one place`);   // at the ends of rows, where two streets meet
});

test('a tree stands in one place whoever asks for it and in whatever order: on dry land, off the ways and out of the houses', async () => {
  const other = await import('../src/ring-wood.js?again');   // the last stretch asked for first, as a walk begun over there would
  for (let i = CELLS - 1; i >= 0; i -= 9) assert.deepEqual(other.treesIn(i), treesIn(i), `the 64 m from ${i * CELL}`);
  const kinds = new Set();
  for (let i = 0; i < trees.count; i += 5) {
    const o = i * STRIDE, s = trees.data[o], c = trees.data[o + 1], where = `${s.toFixed(1)}, ${c.toFixed(1)}`, cell = Math.floor(s / CELL);
    assert.ok(i >= trees.from[cell] && i < trees.from[cell + 1], 'in its own cell');
    assert.ok((waterAt(s, c) < -0.9 || Math.abs(c) > LAND) && !overDeck(s), `a tree in the water at ${where}`);
    const at = placeAt(s, c);
    assert.ok(at.kind !== 'house' && at.kind !== 'path', `a tree on a ${at.kind} at ${where}`);
    kinds.add(at.kind);
  }
  for (const k of ['wood', 'park', 'meadow', 'heath', 'town', 'orchard', 'terrace']) assert.ok(kinds.has(k), `there are trees in the ${k}`);
});

test('a wood steps down at its edge, and the meadows\' trees stand in groups with open grass between', () => {
  const tall = [[], []];
  for (let i = 0; i < trees.count; i++) {
    const o = i * STRIDE, s = trees.data[o], c = trees.data[o + 1];
    if (Math.abs(c) > LAND - 20 || groundAt(s, c) !== KIND.wood) continue;
    const out = [[14, 0], [-14, 0], [0, 14], [0, -14]].filter(([x, y]) => groundAt(wrapS(s + x), c + y) !== KIND.wood).length;
    if (out === 0) tall[0].push(trees.data[o + 3]); else if (out > 1) tall[1].push(trees.data[o + 3]);
  }
  const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
  assert.ok(tall[0].length > 20000 && tall[1].length > 3000, `${tall.map((v) => v.length)} trees within and at the edge`);
  assert.ok(mean(tall[1]) < 0.72 * mean(tall[0]), `${mean(tall[1]).toFixed(1)} m at the edge, ${mean(tall[0]).toFixed(1)} within`);
  // Squares of 40 m of plain meadow away from the water: were each tree put down by itself, the squares' counts would spread by
  // the root of their mean (Poisson); in groups they spread by far more
  const many = new Map();
  for (let i = 0; i < trees.count; i++) { const s = trees.data[i * STRIDE], c = trees.data[i * STRIDE + 1], k = `${Math.floor(s / 40)} ${Math.floor(c / 40)}`; many.set(k, (many.get(k) || 0) + 1); }
  const counts = [];
  for (let a = 0; a * 40 < ROUND - 40; a++) for (let b = -9; b < 9; b++) {
    let plain = true;
    for (const x of [2, 20, 38]) for (const y of [2, 20, 38]) if (plain) { const p = placeAt(a * 40 + x, b * 40 + y); plain = p.kind === 'meadow' && p.water < -18; }
    if (plain) counts.push(many.get(`${a} ${b}`) || 0);
  }
  const m = mean(counts), spread = mean(counts.map((v) => (v - m) ** 2));
  assert.ok(counts.length > 200, `${counts.length} squares of meadow`);
  assert.ok(m > 0.2 && m < 3 && spread > 2 * m, `${m.toFixed(2)} trees to a square, spread ${spread.toFixed(2)}`);
});

test('every reach is its own: towns by the deck and overhead, farms, forest, lakes; and the same every time', async () => {
  const share = Array.from({ length: 6 }, () => ({}));
  for (const [s, c] of places(24000)) { const k = KINDS[groundAt(s, c)], r = share[reachAt(s)]; r[k] = (r[k] || 0) + 1; }
  const part = (r, ...k) => k.reduce((t, x) => t + (share[r][x] || 0), 0) / Object.values(share[r]).reduce((a, b) => a + b, 0);
  assert.ok(part(1, 'water') > 0.18, 'the Lakes'); assert.ok(part(2, 'field', 'orchard') > 0.35, 'the Fields'); assert.ok(part(4, 'wood') > 0.5, 'the Woods');
  assert.ok(part(0, 'town') > 0.15 && part(3, 'town') > 0.1, 'the two towns');
  for (const p of land().parcels) assert.ok(CROPS.includes(p.crop), p.crop);
  const again = await import('../src/ring-land.js?again');
  assert.deepEqual(again.land().houses, land().houses, 'the same houses every time');
  assert.deepEqual(again.land().paths.length, land().paths.length);
  assert.ok(lamps().every((l) => waterAt(l.s, l.c) < 0.01 || l.kind === 'bridge'), 'every lamp on the land or on a bridge');
  assert.ok(WALL_LANE < LAND);
});

test('the water that falls down the walls leans antispinward by what the turning frame says', () => {
  // the frame's own equations, stepped finely: the centrifugal pull outward and Coriolis's push, from rest h over the floor
  const w = RING.spin, fly = (h) => {
    let s = 0, r = RF - h, vs = 0, vr = 0, th = 0;
    const dt = 1e-5;
    while (r < RF) { const as = -2 * w * vr - (vr * vs) / r, ar = r * w * w + 2 * w * vs + (vs * vs) / r; vs += as * dt; vr += ar * dt; r += vr * dt; th += (vs / r) * dt; s = th * RF; }
    return -s;
  };
  for (const h of [2, FALL_M, 20]) assert.ok(Math.abs(fly(h) - fallLean(h)) < 0.003, `from ${h} m: ${fly(h).toFixed(3)} and ${fallLean(h).toFixed(3)} m`);
  assert.ok(Math.abs(fallLean(20) - 1.2) < 0.01, 'and from 20 m, the 1.20 m of RING_AIR_SPEC.md, 3.2');
  for (const f of land().falls) assert.ok(!overDeck(f.s) && f.h === FALL_M, 'none on the deck');
});

test('what moves keeps to its own ground, and is where the clock says: launches afloat, trams off the deck, birds in the air', () => {
  const fleet = boats(), birds = flocks();
  assert.ok(fleet.length > 25, `${fleet.length} launches`);
  for (let t = 0; t < 7000; t += 37) {
    for (const b of fleet) { const [s, c] = b.at(t); assert.ok(waterAt(s, c) > 3, `a launch ${waterAt(s, c).toFixed(1)} m from the shore at ${s.toFixed(0)}, ${c.toFixed(0)}, ${t} s`); }
    const where = fleet.map((b) => b.at(t));
    for (let i = 0; i < where.length; i++) for (let j = 0; j < i; j++) { const d = Math.hypot(along(where[i][0], where[j][0]), where[i][1] - where[j][1]); assert.ok(d > 7, `launches ${i} and ${j} are ${d.toFixed(1)} m apart at ${t} s`); }
    for (const [s, side] of trams(t)) assert.ok((s > DECK_S0 - 4 && s < DECK_S1 + 4) || (placeAt(s, side * 421.5).kind === 'path' || placeAt(s, side * 421.5).kind === 'water') && onTramway(s, side * 421.5), 'a tram off its way');
  }
  // a launch goes at its own speed, bow first
  for (const b of fleet) { const [s0, c0, a] = b.at(1000), [s1, c1] = b.at(1000.5), ds = along(s1, s0), dc = c1 - c0; assert.ok(Math.abs(Math.hypot(ds, dc) / 0.5 - b.speed) < 0.35 * b.speed, `${(Math.hypot(ds, dc) / 0.5).toFixed(2)} m/s, not ${b.speed.toFixed(2)}`); assert.ok(ds * Math.cos(a) + dc * Math.sin(a) > 0.85 * Math.hypot(ds, dc), 'bow first'); }
  for (const f of birds) for (const o of f.own) assert.ok(f.up + o[2] - 2 > 3 && f.up + o[2] + 2 < 30, 'the birds keep to the thick air, under 30 m');
  assert.ok(sheep().length > 100 && sheep().every(([s, c]) => placeAt(s, c).crop === 'pasture'), 'the sheep on their pastures');
  assert.deepEqual(boats().map((b) => b.at(500)), fleet.map((b) => b.at(500)), 'the same launches every time');
});

test('the Sun reaches just where a straight line to it is clear of the walls and the yokes', () => {
  // the line walked in short steps, against the solid shapes themselves
  const blocked = (p, d) => {
    for (let t = 0.5; t < 9000; t += 1.5) {
      const x = p[0] + t * d[0], y = p[1] + t * d[1], z = p[2] + t * d[2], r = Math.hypot(x, z);
      if (Math.abs(y) > EDGE && Math.abs(y) < HALF && r > RING.rim) return 'wall';
      if (Math.abs(y) >= HALF) return r > RING.rim ? 'wall' : null;
      if (r > RF + 1) return 'floor';
      if (r > YOKE.r0 && r < YOKE.r1) for (let k = 0; k < RING.spokes; k++) { const a = (k / RING.spokes) * 2 * Math.PI; if (x * Math.sin(a) + z * Math.cos(a) > 0 && Math.abs(x * Math.cos(a) - z * Math.sin(a)) < YOKE.half) return 'yoke'; }
    }
    return null;
  };
  let lit = 0, dark = 0, yoke = 0, soft = 0;
  for (let i = 0; i < 3000; i++) {
    const s = i % 3 ? ((i * 0.6180339887) % 1) * ROUND : (i % 6) * SPOKE_S + (((i * 0.31) % 1) - 0.5) * 900, c = (((i * 0.7548776662) % 1) * 2 - 1) * 430;
    const el = (((i * 0.5698402909) % 1) * 2 - 1) * 60 * D, az = s / RF + Math.PI + (((i * 0.3819660112) % 1) * 2 - 1) * 1.7;
    if (Math.abs(el) < 6 * D) continue;
    const p = [RF * Math.sin(s / RF), c, RF * Math.cos(s / RF)], d = [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
    const up = -(p[0] * d[0] + p[2] * d[2]) / RF;
    if (up < 0.03) continue;
    const got = sunOver(p, d), what = blocked(p, d), lattice = frameShade(p, d);
    if (got > 0.02 && got < 0.98 && !(what === null && lattice >= 0.4 && lattice <= 0.91)) { soft++; continue; }   // in a penumbra, or half under the lattice of a spoke
    if (what === null) { assert.ok(got > 0.05, `lit by a clear line, but ${got.toFixed(2)} at s ${s.toFixed(0)}, c ${c.toFixed(0)}`); lit++; } else { assert.ok(got < 0.05, `in the ${what}'s shadow, but ${got.toFixed(2)} at s ${s.toFixed(0)}, c ${c.toFixed(0)}`); dark++; if (what === 'yoke') yoke++; }
  }
  assert.ok(lit > 600 && dark > 400 && yoke > 8, `${lit} lit, ${dark} dark, ${yoke} of them by a yoke, ${soft} at an edge`);
});

test('no shader of the Ring\'s leans on what GLSL leaves undefined: a smoothstep from high to low, a power of what may be under nought', () => {
  const dir = new URL('../src/', import.meta.url), found = [];
  const check = (name, source) => {
    const text = source.replace(/\/\/.*$/gm, '');   // what a comment says is not run
    const sum = (t) => Function(`return ${t}`)();    // the two edges, where they are numbers or sums of them
    for (const m of text.matchAll(/smoothstep\(\s*([-+*/. 0-9()]+?)\s*,\s*([-+*/. 0-9()]+?)\s*,/g)) if (sum(m[1]) >= sum(m[2])) found.push(`${name}: ${m[0]}`);
    // pow(base, e): the base a max(…, 0.0), or a quotient of a distance held above nought, or a name on the list of those that are
    for (const m of text.matchAll(/(?<!Math\.)\bpow\(([^;]*?)/g)) {
      const rest = text.slice(m.index + 4);
      if (!/^(max\(|abs\(|hot,|[0-9.]+ \/ d,)/.test(rest)) found.push(`${name}: pow(${rest.slice(0, 40)}`);
    }
  };
  for (const f of readdirSync(dir).filter((x) => /^ring-.*\.js$/.test(x))) check(f, readFileSync(new URL(f, dir), 'utf8'));
  assert.deepEqual(found, []);
  check('made up', 'smoothstep(1.0, 0.5, x) + smoothstep(120.0, 6.0 * 0.5 + 1.0, x) + pow(1.0 - c, 5.0)');
  assert.equal(found.length, 3, 'the check finds each of them');
});
