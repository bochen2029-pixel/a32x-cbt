// The walk's near world in plain numbers (ground-*.js): that its shapes are whole and face outward, that its houses keep
// to the plan and the air's height, that what stops a walker is what they see, that shores, ways, people and light do
// what they say. Runs with flight/web's three.js for the two modules that need it. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { register } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Kit, MAT, archEdge, turned } from '../src/ground-kit.js';
import { buildHouse, castHouse, houseSolids } from '../src/ground-house.js';
import { BONE, JOINT, KINDS, STEP_M as PACE_M, person, phaseAt, reach, stride } from '../src/folk-shape.js';
import { birds, standers, walkers } from '../src/ground-folk.js';
import { OpenPlace, along, runsNear } from '../src/ground-plan.js';
import { OpenSolids } from '../src/ground-solid.js';
import { BAY, GREATS, LEVELS, RISERS, SMALL, STEP_M, STEP_W, bayAt, buildGreat, buildLevel, buildRiser, buildSpout, greatAt } from '../src/ground-terrace.js';
import { DECK_S0, DECK_S1, LAND } from '../src/ground-plan.js';
import { SHAPES, buildBridge, buildPier, paced, quayWall, shoreLines } from '../src/ground-street.js';
import { growClump, growTree } from '../src/ground-tree-shape.js';
import { SPECIES } from '../src/ring-land-paint.js';
import { TOP_M } from '../src/ring-land.js';
import { STATION, buildStation, stationSolids } from '../src/ground-station.js';
import { solidsOf, TILE_S } from '../src/walk-land.js';
import { WALK } from '../src/walk-core.js';

const here = dirname(fileURLToPath(import.meta.url)), three = join(here, '..', '..', '..', 'web', 'node_modules', 'three', 'build', 'three.module.js');
const why = !existsSync(three) && 'three.js is not installed: npm ci in flight/web';
let light = null, near = null;
if (!why) {
  register(`data:text/javascript,export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(pathToFileURL(three).href)}, shortCircuit: true } : next(s, c); }`);
  light = await import('../src/ground-light.js');
  near = await import('../src/ground-near.js');
}
const place = new OpenPlace(), plan = new OpenSolids(place);

// How much of a shape's faces, by area, are wound against the way their corners say they face; and its corners' bounds
function look(k, of = null) {   // of: whether a corner is of the part that is asked about
  let bad = 0, all = 0;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < k.nv * 3; i++) { const v = k.pos[i]; assert.ok(Number.isFinite(v), 'a corner that is somewhere'); lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); }
  for (let t = 0; t < k.ni; t += 3) {
    if (of && !of(k.idx[t])) continue;
    const [a, b, c] = [k.idx[t], k.idx[t + 1], k.idx[t + 2]], P = (i) => [k.pos[i * 3], k.pos[i * 3 + 1], k.pos[i * 3 + 2]], A = P(a), B = P(b), C = P(c);
    const e = B.map((v, i) => v - A[i]), f = C.map((v, i) => v - A[i]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], area = Math.hypot(...n) / 2;
    const m = [0, 1, 2].map((i) => k.nor[a * 4 + i] + k.nor[b * 4 + i] + k.nor[c * 4 + i]);
    all += area;
    if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < -1e-9) bad += area;
  }
  return { bad: bad / Math.max(all, 1e-9), lo, hi };
}

// Looks from an eye, a fan of them round `way` (a unit direction): the share of those that meet a shape's back first. A
// look that meets nothing counts for nothing.
function backs(kit, eye, way, wide = 0.9, n = 220) {
  let bad = 0, met = 0;
  const P = kit.pos, I = kit.idx, side = Math.abs(way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (v) => v.map((x) => x / Math.hypot(...v)), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const u = unit(cross(way, side)), w = cross(u, way);
  for (let i = 0; i < n; i++) {
    const r = wide * Math.sqrt((i + 0.5) / n), a = i * 2.39996, d = unit([0, 1, 2].map((k) => way[k] + u[k] * r * Math.cos(a) + w[k] * r * Math.sin(a)));
    let best = Infinity, facing = 0;
    for (let t = 0; t < kit.ni; t += 3) {
      const A = I[t] * 3, B = I[t + 1] * 3, C = I[t + 2] * 3, e = [P[B] - P[A], P[B + 1] - P[A + 1], P[B + 2] - P[A + 2]], f = [P[C] - P[A], P[C + 1] - P[A + 1], P[C + 2] - P[A + 2]], h = cross(d, f), det = dot(e, h);
      if (Math.abs(det) < 1e-9) continue;
      const o = [eye[0] - P[A], eye[1] - P[A + 1], eye[2] - P[A + 2]], b = dot(o, h) / det, q = cross(o, e), c = dot(d, q) / det, s = dot(f, q) / det;
      if (b < 0 || c < 0 || b + c > 1 || s < 1e-3 || s >= best) continue;
      best = s; facing = det;
    }
    if (best < Infinity) { met++; if (facing < 0) bad++; }
  }
  return { bad: met ? bad / met : 0, met };
}

test('every face of the kit\'s shapes is wound the way it faces, and a closed one holds the volume it should', () => {
  const box = new Kit();
  box.box(-1, 2, 0, 4, -0.5, 0.5, 'lrudfb');
  assert.equal(look(box).bad, 0);
  let vol = 0;
  for (let t = 0; t < box.ni; t += 3) { const P = [0, 1, 2].map((j) => { const i = box.idx[t + j] * 3; return [box.pos[i], box.pos[i + 1], box.pos[i + 2]]; }); vol += (P[0][0] * (P[1][1] * P[2][2] - P[1][2] * P[2][1]) - P[0][1] * (P[1][0] * P[2][2] - P[1][2] * P[2][0]) + P[0][2] * (P[1][0] * P[2][1] - P[1][1] * P[2][0])) / 6; }
  assert.ok(Math.abs(vol - 12) < 1e-5, `a box of 3 x 4 x 1 holds ${vol}: all its faces outward`);
  const tube = new Kit();
  tube.tube(0, 0, 0, 0.3, 2, 0.1, 0.2, 0.1, 9, { cap: true });
  assert.equal(look(tube).bad, 0, 'a tube and its cap');
  const turnedBox = new Kit();
  turnedBox.F = turned(3, 1, -2, 0.7);
  turnedBox.box(0, 1, 0, 1, 0, 1, 'lrudfb');
  assert.equal(look(turnedBox).bad, 0, 'in a frame of its own');
  const arch = archEdge(0, 2, 2.1, 8);
  assert.ok(Math.abs(arch[4][1] - 3.1) < 1e-9 && Math.abs(arch[0][1] - 2.1) < 1e-9, 'an arch springs where it is told and rises half its width');
});

test('the street\'s shapes, the trees, the people, the bridges: none with its faces inside out', () => {
  for (const [name, make] of Object.entries(SHAPES)) assert.ok(look(make()).bad < 0.02, `${name}: ${(100 * look(make()).bad).toFixed(1)} % of it faces in`);
  for (const [name, kind] of Object.entries(KINDS)) for (const fine of [1, 0.6, 0.42]) {
    const { kit, bones, dyes } = person(kind, fine), l = look(kit);
    assert.ok(l.bad < 0.02, `${name}, ${fine}: ${(100 * l.bad).toFixed(1)} % of it faces in`);
    assert.ok(bones.length === kit.nv && dyes.length === kit.nv, 'a bone and a dye to each corner');
    assert.ok(Math.abs(l.lo[1]) < 0.005 && l.hi[1] > 1.65 && l.hi[1] < 1.85, `${name} stands ${l.lo[1].toFixed(3)} to ${l.hi[1].toFixed(2)} m`);
    // and each skin of them, a sleeve, an ear, faces away from its own middle: those that hang together by their triangles
    const from = Array.from({ length: kit.nv }, (_, q) => q), root = (q) => { while (from[q] !== q) q = from[q] = from[from[q]]; return q; }, skins = new Map(), P = (q) => [0, 1, 2].map((a) => kit.pos[q * 3 + a]);
    for (let q = 0; q < kit.ni; q += 3) { from[root(kit.idx[q])] = root(kit.idx[q + 1]); from[root(kit.idx[q + 1])] = root(kit.idx[q + 2]); }
    for (let q = 0; q < kit.ni; q += 3) { const r = root(kit.idx[q]); if (!skins.has(r)) skins.set(r, []); skins.get(r).push([0, 1, 2].map((a) => P(kit.idx[q + a]))); }
    for (const [r, tris] of skins) {
      if (tris.length < 8) continue;
      const mid = [0, 1, 2].map((a) => tris.reduce((sum, x) => sum + x[0][a] + x[1][a] + x[2][a], 0) / (3 * tris.length));
      let out = 0, all = 0;
      for (const [a, b, c] of tris) { const e = b.map((v, q) => v - a[q]), g = c.map((v, q) => v - a[q]), n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]], d = [0, 1, 2].map((q) => (a[q] + b[q] + c[q]) / 3 - mid[q]), s = n[0] * d[0] + n[1] * d[1] + n[2] * d[2]; out += Math.max(0, s); all += Math.abs(s); }
      assert.ok(out > 0.6 * all, `${name}, ${fine}: a skin of dye ${dyes[r]}, bone ${bones[r].toFixed(1)}, faces in (${((100 * out) / all).toFixed(0)} % out)`);
    }
  }
  assert.ok(person(0, 0.42).kit.triangles < 0.5 * person(0, 1).kit.triangles, 'fewer pieces further off');
  for (const s of SPECIES) for (const fine of [0, 1]) { const k = growTree(s, 5, fine), l = look(k); assert.ok(l.hi[1] > 0.7 && l.hi[1] < 1.35 && l.lo[1] > -0.4, `${s}: a metre tall, more or less: ${l.lo[1].toFixed(2)} to ${l.hi[1].toFixed(2)}`); assert.ok(k.triangles > 60, s); }
  for (const g of ['ivy', 'ivyUp', 'trail', 'bloom', 'tuft', 'bush', 'reed']) assert.ok(growClump(g).triangles >= 12, g);
  for (const b of place.land.bridges.slice(0, 20)) assert.ok(look(buildBridge(b)).bad < 0.02, `a bridge at ${b.s0.toFixed(0)}`);
  for (const b of place.land.piers.slice(0, 5)) assert.equal(look(buildPier(b)).bad, 0, 'a jetty');
  // seeds, not chance: the same tree twice
  assert.deepEqual(growTree('oak', 7).pos.slice(0, 600), growTree('oak', 7).pos.slice(0, 600));
});

test('a house stands on its own plot, under the top of the thick air, and is the same house each time', () => {
  const all = place.land.houses, some = all.filter((_, i) => i % 23 === 0);
  let most = 0;
  for (const h of some) {
    const w = place.standing(h), { kit } = buildHouse(h, { town: w.town }), l = look(kit);
    assert.ok(l.bad < 0.02, `${(100 * l.bad).toFixed(1)} % of the house at ${h.s.toFixed(0)} faces in`);
    most = Math.max(most, w.ground + l.hi[1]);
    assert.ok(l.lo[0] > -h.l / 2 - 1.2 && l.hi[0] < h.l / 2 + 1.2 && l.lo[2] > -h.w / 2 - 1.2 && l.hi[2] < h.w / 2 + 3.2, `the house at ${h.s.toFixed(0)} keeps to its plot and what is before its door`);
    const cast = new Kit();
    castHouse(cast, h, w.town);
    assert.ok(cast.triangles < 400 && Math.abs(look(cast).hi[1] - (h.h + h.ridge)) < 0.05, 'the plain shape that throws its shadow is as tall');
  }
  assert.ok(most <= TOP_M, `the tallest, ${most.toFixed(1)} m, is under ${TOP_M}`);
  const a = buildHouse(some[0], { town: true }), b = buildHouse(some[0], { town: true });
  assert.deepEqual([a.kit.nv, a.plants.length], [b.kit.nv, b.plants.length]);
  assert.deepEqual(a.kit.pos.slice(0, 3000), b.kit.pos.slice(0, 3000));
});

// The nearest thing a level ray from (x, z) along (dx, dz) at height y meets: in a kit's triangles, or in boxes
function meets(kit, x, y, z, dx, dz) {
  let best = Infinity;
  for (let t = 0; t < kit.ni; t += 3) {
    const P = [0, 1, 2].map((j) => { const i = kit.idx[t + j] * 3; return [kit.pos[i], kit.pos[i + 1], kit.pos[i + 2]]; });
    if (Math.max(P[0][1], P[1][1], P[2][1]) < y || Math.min(P[0][1], P[1][1], P[2][1]) > y) continue;
    const e = [0, 1, 2].map((i) => P[1][i] - P[0][i]), f = [0, 1, 2].map((i) => P[2][i] - P[0][i]), h = [-dz * f[1], dz * f[0] - dx * f[2], dx * f[1]], a = e[0] * h[0] + e[1] * h[1] + e[2] * h[2];
    if (Math.abs(a) < 1e-9) continue;
    const s = [x - P[0][0], y - P[0][1], z - P[0][2]], u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / a;
    if (u < 0 || u > 1) continue;
    const q = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]], v = (dx * q[0] + dz * q[2]) / a;
    if (v < 0 || u + v > 1) continue;
    const d = (f[0] * q[0] + f[1] * q[1] + f[2] * q[2]) / a;
    if (d > 0 && d < best) best = d;
  }
  return best;
}
const meetsBox = (boxes, x, y, z, dx, dz) => boxes.reduce((best, [x0, x1, y0, y1, z0, z1]) => {
  if (y < y0 || y > y1) return best;
  const tx = [(x0 - x) / (dx || 1e-12), (x1 - x) / (dx || 1e-12)].sort((a, b) => a - b), tz = [(z0 - z) / (dz || 1e-12), (z1 - z) / (dz || 1e-12)].sort((a, b) => a - b), t0 = Math.max(tx[0], tz[0]), t1 = Math.min(tx[1], tz[1]);
  return t1 > Math.max(t0, 0) ? Math.min(best, Math.max(t0, 0)) : best;
}, Infinity);

test('what stops a walker at a house is what they see: a level ray at the chest meets the walls and the solids at one place', () => {
  const town = place.land.houses.filter((h) => place.standing(h).town), some = [town[3], town[40], town[111], town[200], town[260]];
  let met = 0, far = 0, under = 0;
  for (const h of some) {
    const { kit } = buildHouse(h, { town: true }), boxes = houseSolids(h, true).filter((b) => b[3] > 1.3);
    for (let i = 0; i < 60; i++) {
      const x = (i / 59 - 0.5) * (h.l - 1), front = i % 3 !== 0, z = (front ? 1 : -1) * (h.w / 2 + 6), dz = front ? -1 : 1;
      const seen = meets(kit, x, 1.25, z, 0, dz), solid = meetsBox(boxes, x, 1.25, z, 0, dz);
      assert.ok(Number.isFinite(seen) && Number.isFinite(solid), 'both meet the house');
      met++;
      if (Math.abs(seen - solid) > 0.42) far++;     // a shutter, a sill, a window's depth
      if (solid > 6 + 2) under++;
    }
  }
  assert.ok(far < met * 0.04, `${far} of ${met} rays meet the wall and the solid more than 0.42 m apart`);
  assert.ok(under > 20, `${under} of them go in under an arcade before they are stopped`);
});

test('no tile of the open land has more solid things than the walk\'s core holds, and none of them is nowhere', () => {
  let most = 0;
  for (let i = 0; i < WALK.tilesRound; i += 5) {
    const list = plan.solids(i * TILE_S - 1, (i + 1) * TILE_S + 1);
    for (const q of list) for (const k of ['s', 'c', 'h0', 'h1']) assert.ok(Number.isFinite(q[k]), `${q.kind}'s ${k}`);
    for (let j = 0; j < WALK.tilesAcross; j++) { const { n, left } = solidsOf(list, i, j); most = Math.max(most, n + left); }
  }
  assert.ok(most > 20 && most <= WALK.tileSolids, `${most} at the most, of ${WALK.tileSolids}`);
  // from the place alone: asked for in one piece or in two, the same things stand there
  const key = (q) => `${q.kind} ${q.s.toFixed(3)} ${q.c.toFixed(3)} ${q.h1.toFixed(3)}`, whole = new Set(plan.solids(1400, 1520).map(key)), parts = new Set([...plan.solids(1400, 1460), ...plan.solids(1460, 1520)].map(key));
  assert.deepEqual([...parts].sort(), [...whole].sort());
});

const field = { at: (s, c, which) => (which === 1 ? place.wetAt(s, c) : which === 2 ? (place.quayAt(s, c) ? 1 : 0) : place.groundAt(s, c)) };
test('the walls\' terraces: each shape whole, inside its own bay, clear of whoever walks at the wall\'s foot; a level where the next one starts', () => {
  const shapes = [...RISERS.map((k) => [k, buildRiser]), ...LEVELS.map((k) => [k, buildLevel]), ...GREATS.map((k) => [k, buildGreat])];
  for (const [kind, make] of shapes) for (const form of [0, 1]) {
    const { kit, greens } = make(kind, form), l = look(kit), half = (make === buildGreat ? BAY : SMALL) / 2;
    assert.ok(l.bad < 1e-3, `${kind} ${form}: ${(100 * l.bad).toFixed(2)} % of its faces are wound the wrong way`);
    assert.ok(l.lo[0] > -half - 0.95 && l.hi[0] < half + 0.8, `${kind}: ${l.lo[0].toFixed(2)} to ${l.hi[0].toFixed(2)} along a bay of ${(2 * half).toFixed(2)}`);
    for (const g of greens) assert.ok(g.slice(1).every(Number.isFinite), `${kind}: green that is nowhere`);
    if (kind === 'stars' && make === buildRiser) {   // the passage is seen from within
      let in_ = 0, all = 0;
      for (let i = 0; i < kit.nv; i++) { const x = kit.pos[i * 3], y = kit.pos[i * 3 + 1] - 2.35; if (kit.pos[i * 3 + 2] > -1.2 || kit.look[i * 4] !== MAT.plaster || Math.abs(Math.hypot(x, y) - 1.95) > 0.01) continue; all++; if (x * kit.nor[i * 4] + y * kit.nor[i * 4 + 1] < 0) in_++; }
      assert.ok(all > 100 && in_ === all, `${in_} of ${all} of its corners face the way through`);
    }
    if (make === buildRiser) {
      let out = 0;
      for (let i = 0; i < kit.nv; i++) if (kit.pos[i * 3 + 1] < 1.9) out = Math.max(out, kit.pos[i * 3 + 2]);
      assert.ok(out < WALK.radius, `${kind}: ${out.toFixed(2)} m out from the wall at a walker's height, whose middle comes to ${WALK.radius}`);
      assert.ok(l.hi[1] < STEP_M + 1 && l.lo[1] > -3.5, `${kind}: ${l.lo[1].toFixed(2)} to ${l.hi[1].toFixed(2)} m`);
    } else if (make === buildLevel) assert.ok(l.lo[2] > -STEP_W - 0.01 && l.hi[2] < 0.06 && l.lo[1] > -0.01 && l.hi[1] < 4, `${kind}: from ${l.lo[2].toFixed(2)}, up to ${l.hi[1].toFixed(2)}`);
    else assert.ok(l.hi[1] < 26.01 && l.hi[2] < 1.6, `${kind}: ${l.hi[1].toFixed(2)} up, ${l.hi[2].toFixed(2)} out`);
  }
});

test('the channel a fall comes from spans the first terrace, over the heads of who walks there', () => {
  for (const w of new Set(place.land.falls.map((f) => f.w))) {
    const { kit } = buildSpout(w), l = look(kit);
    assert.ok(l.bad < 1e-3, `${(100 * l.bad).toFixed(2)} % of its faces are wound the wrong way`);
    assert.ok(l.lo[2] < -STEP_W && l.hi[2] > 1.5, 'from the second terrace to past the first one\'s edge');
    // over the path along the edge (z -3 to 0) and the one behind (z -12 to -8.7): nothing lower than a tall head, but its feet at either end
    for (let i = 0; i < kit.nv; i++) { const [x, y, z] = [kit.pos[i * 3], kit.pos[i * 3 + 1], kit.pos[i * 3 + 2]]; if (Math.abs(x) < w / 2 + 0.5 && z < -0.9 && z > -STEP_W + 0.9) assert.ok(y > STEP_M + 2.6, `something at ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`); }
  }
});

test('a lift\'s pavilion: whole, open before the door and along the street, over a tall head, and its posts where its columns are', () => {
  for (let k = 0; k < 6; k++) {
    const { kit, greens } = buildStation(k), l = look(kit), S = (k / 6) * 10000 * Math.PI, posts = stationSolids(k);
    assert.ok(l.bad < 2e-3, `${k}: ${(100 * l.bad).toFixed(2)} % of its faces are wound the wrong way`);
    assert.ok(l.hi[1] < 7 && greens.length > 20);
    // the way out of the door and off along the street, both ways: no post in it, and nothing drawn lower than 2.5 m but the floor
    for (const q of posts) { const x = along(q.s, S), z = q.c - STATION.c, r = q.r || Math.hypot(q.l, q.w) / 2; assert.ok(Math.abs(x) > 1.4 + r || Math.abs(z) < 2, `a ${q.kind} in the way at ${x.toFixed(1)}, ${z.toFixed(1)}`); }
    for (let i = 0; i < kit.nv; i++) { const [x, y, z] = [kit.pos[i * 3], kit.pos[i * 3 + 1], kit.pos[i * 3 + 2]]; if (Math.abs(x) < 1.4 && Math.abs(z) > 3.2) assert.ok(y < 0.1 || y > 2.5, `something at ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`); }
    // each column's shaft stands inside its post, at a walker's chest
    for (let i = 0; i < kit.nv; i++) { const [x, y, z] = [kit.pos[i * 3], kit.pos[i * 3 + 1], kit.pos[i * 3 + 2]]; if (y < 0.5 || y > 3 || Math.abs(Math.hypot(x, z) - STATION.columns) > 0.4 || kit.look[i * 4] !== MAT.ashlar) continue; assert.ok(posts.some((q) => q.r && Math.hypot(along(q.s, S) - x, q.c - STATION.c - z) < q.r), `stone at ${x.toFixed(2)}, ${z.toFixed(2)} and no post`); }
  }
});

test('nothing a walker looks at is its own back: the walls\' bays, a channel, a pavilion, a house, from where people stand', () => {
  const see = (name, kit, eye, way, wide) => { const q = backs(kit, eye, way, wide); assert.ok(q.met > 60, `${name}: only ${q.met} looks meet anything`); assert.ok(q.bad < 0.012, `${name}: ${(100 * q.bad).toFixed(1)} % of the looks meet a back`); };
  for (const kind of RISERS) see(kind, buildRiser(kind, 0).kit, [0.7, 1.7, 5], [0, 0.25, -1]);
  for (const kind of LEVELS) see(kind, buildLevel(kind, 0).kit, [0.3, 1.7, -1.2], [0, -0.45, -1]);
  for (const kind of GREATS) see(kind, buildGreat(kind, 0).kit, [2, 1.7, 9], [0, 0.6, -1]);
  see('a channel from under it', buildSpout(6).kit, [0.4, STEP_M + 1.7, -2], [0, 0.7, -1]);
  see('a channel from the ground', buildSpout(6).kit, [5, 1.7, 9], [-0.4, 0.9, -0.8], 0.35);
  for (const [where, eye, way] of [['by the door, looking up', [0.5, 1.7, 5.6], [0.3, 0.8, 0.5]], ['by the door, looking out', [0.5, 1.7, 5.2], [0.5, 0.15, 0.8]], ['from the street', [2, 1.7, 17], [0, 0.12, -1]], ['down at the floor', [2.5, 1.7, 5.5], [0.1, -1, 0.1]]]) see(`a pavilion ${where}`, buildStation(0).kit, eye, way, 0.7);
  const at = place.housesNear(1500, 120, 160, 400)[3], w = place.standing(at), { kit } = buildHouse(w.house, { town: w.town });
  see('a house from the street', kit, [1, 1.7, w.house.w / 2 + 9], [0, 0.25, -1]);
});

test('the walls\' feet go all the way round, but for the deck, and are the same whichever way one counts', () => {
  const falls = place.fallsNear(0, 1e9), kinds = new Map(), mid = (DECK_S0 + DECK_S1) / 2, half = (DECK_S1 - DECK_S0) / 2;
  let none = 0;
  for (const side of [-1, 1]) for (let i = 0; i < 4320; i++) for (let k = 0; k < 3; k++) {
    const b = bayAt(i, k, side, falls), s = (i + 0.5) * SMALL;
    if (!b) { none++; assert.ok(Math.abs(along(s, mid)) < half + SMALL, `no bay at ${s.toFixed(0)}, and no deck`); continue; }
    assert.ok(Math.abs(along(s, mid)) > half, `a terrace on the deck at ${s.toFixed(0)}`);
    kinds.set(b.riser, (kinds.get(b.riser) || 0) + 1);
    if (i % 97 === 0) assert.deepEqual(bayAt(i - 4320, k, side, falls), b, 'the wheel is round');
  }
  assert.ok(none > 0 && RISERS.every((k) => kinds.get(k) > 20), JSON.stringify([...kinds]));
  for (const f of falls) { const i = Math.floor(((f.s % (4320 * SMALL)) + 4320 * SMALL) / SMALL) % 4320; assert.equal(bayAt(i, 0, f.side, falls)?.riser, 'wet', `the fall at ${f.s.toFixed(0)} comes down over a door`); }
  assert.equal(Array.from({ length: 1440 }, (_, i) => greatAt(i, 1)).filter((g) => g && g.kind === 'stars').length > 100, true);
  assert.equal(LAND, WALK.land, 'the wall starts where the core stops a walker');
});

test('a shore is one line with the land on its left; a quay\'s wall stands along it and its coping over the ground', () => {
  const lines = shoreLines(field, 700, 0, 60);
  assert.ok(lines.length >= 2, 'both banks of the canal');
  let n = 0;
  for (const line of lines) for (const [x, z, dx, dz] of paced(line, 3)) {
    assert.ok(place.wetAt(700 + x - dz * 1.5, z + dx * 1.5) < 0, 'dry on the left');
    assert.ok(place.wetAt(700 + x + dz * 1.5, z - dx * 1.5) > 0, 'wet on the right');
    n++;
  }
  assert.ok(n > 60, `${n} places along it`);
  const k = new Kit();
  for (const line of lines) quayWall(k, line, 700, 0);
  const l = look(k);
  assert.equal(l.bad, 0, 'the wall faces the water, the coping up');
  assert.ok(l.hi[1] > 0.12 && l.lo[1] <= -2, 'from over the ground to under the water');
});

test('a way is found near a place its points are far from, and its paving stays put as one walks', () => {
  const quay = place.land.paths.find((p) => p.kind === 'quay' && p.pts.length === 5 && p.pts[0][1] > 0);
  const gaps = quay.pts.slice(1).map((q, i) => Math.abs(q[0] - quay.pts[i][0]));
  assert.ok(Math.max(...gaps) > 200, 'its points are hundreds of metres apart');
  const at = (s) => { const [run] = runsNear(quay, s, 40); assert.ok(run, `found at ${s}`); for (let i = 0; i + 1 < run.length; i++) { const [x0, , u0] = run[i], [x1, , u1] = run[i + 1]; if ((x0 - 0) * (x1 - 0) <= 0) return u0 + ((u1 - u0) * (0 - x0)) / (x1 - x0); } return NaN; };
  // along the way at one place, asked for from two middles: a whole number of dozens apart
  const s = 1455, find = (mid) => { const [run] = runsNear(quay, mid, 60), x = along(s, mid); for (let i = 0; i + 1 < run.length; i++) { const [x0, , u0] = run[i], [x1, , u1] = run[i + 1]; if ((x - x0) * (x - x1) <= 0) return u0 + ((u1 - u0) * (x - x0)) / (x1 - x0); } return NaN; };
  const a = find(1450), b = find(1489), off = (a - b) / 12;
  assert.ok(Math.abs(off - Math.round(off)) < 1e-6, `${a.toFixed(3)} and ${b.toFixed(3)}`);
  assert.ok(Math.abs(at(1455)) < 8, 'small near the middle, where the paving is looked at');
});

test('no tree stands in a way or in a house', async () => {
  const { plant } = await import('../src/ring-land-paint.js'), { LandMaps } = await import('../src/ring-land-paint.js');
  const wooded = new OpenPlace(plant(new LandMaps(2048, 64).paint(), { spacing: 9 }));
  let n = 0;
  for (const [s, c] of [[1500, 26], [400, 0], [1463, 190], [6950, 262], [17050, 200], [5000, 400]]) for (const t of wooded.treesNear(s, c, 130)) {
    n++;
    assert.ok(!wooded.atHouse(t.s, t.c, 0.9), `a tree in a house at ${t.s.toFixed(0)}, ${t.c.toFixed(0)}`);
    assert.ok(!wooded.waysNear(t.s, 4).some((p) => wooded.offWay(p, t.s, t.c) < 0.3), `a tree in a way at ${t.s.toFixed(0)}, ${t.c.toFixed(0)}`);
  }
  assert.ok(n > 300, `${n} trees`);
});

test('people keep to their ways, go at a walk, and are where they were asked again', () => {
  const a = walkers(place, 1500, 26, 120, 400, 300), again = walkers(place, 1500, 26, 120, 400, 300), later = walkers(place, 1500, 26, 125, 400.1, 400);
  assert.ok(a.length > 30, `${a.length} out by the basin`);
  assert.deepEqual(a, again);
  let turns = 0;
  for (const w of a) {
    const near_ = later.filter((q) => q.own === w.own && q.kind === w.kind && q.scale === w.scale), d = Math.min(...near_.map((q) => Math.hypot(along(q.s, w.s), q.c - w.c)));
    if (d > 0.35) turns++;    // one who has turned about at the end of their stretch
    assert.ok(place.waysNear(w.s, 4).some((p) => place.offWay(p, w.s, w.c) < 0.7), `someone off every way at ${w.s.toFixed(0)}, ${w.c.toFixed(0)}`);
  }
  assert.ok(turns <= 2, `${turns} moved more than a tenth of a second's walk`);
  const flock = birds(1500, 26, 300, 50);
  assert.ok(flock.every((b) => b.h > 3 && b.h < 30), 'birds keep to the thick air');
});

test('whoever walks keeps the foot that bears them where it was put down, and a limb is one skin over its joint', () => {
  for (const pace of [0.95, 1.4, 2.2, 4.2]) {
    const far = reach(pace), step = PACE_M * far;
    // the hips go forward a step in half a stride; the foot, straight down the leg from them
    for (let at = 0, first = null; at < 0.5; at += 0.05) { const x = 2 * step * at + JOINT.hip * Math.sin(stride(at, far).hip); first ??= x; assert.ok(Math.abs(x - first) < 1e-9, `${pace} m/s: the foot slid ${(1000 * (x - first)).toFixed(1)} mm`); }
    assert.ok(Math.abs(phaseAt(step, pace) - Math.PI) < 1e-9, 'a step is half a turn');
    // and the leg comes forward with the knee bent, and is straight again to be stood on
    assert.ok(stride(0.7, far).knee > 0.7 && stride(0.999, far).knee < 0.1 && stride(0.1, far).knee < 0.2);
    assert.ok(Math.abs(stride(0.999999, far).hip - stride(0, far).hip) < 1e-3 && Math.abs(stride(0.4999999, far).hip - stride(0.5, far).hip) < 1e-3, 'without a jump');
  }
  // of a leg's corners some have none of the knee's bend, some all of it, and some between
  const { bones } = person(0), of = (b) => bones.filter((x) => Math.floor(x + 1e-6) === b).map((x) => x % 1);
  for (const b of [BONE.legL, BONE.legR, BONE.armL, BONE.armR]) assert.ok(of(b).some((k) => k < 1e-6) && of(b).some((k) => k > 0.97) && of(b).some((k) => k > 0.2 && k < 0.8), `limb ${b}`);
});

test('those who stand and talk stand together, turned to one another, by the side of the way and not in the water', () => {
  const all = standers(place, 1500, 26, 200, 400);
  assert.ok(all.length >= 8, `${all.length} by the basin`);
  assert.deepEqual(all, standers(place, 1500, 26, 200, 400));
  for (const w of all) {
    const near_ = all.filter((q) => q !== w && Math.hypot(along(q.s, w.s), q.c - w.c) < 1.3), ahead = near_.some((q) => { const to = Math.atan2(q.c - w.c, along(q.s, w.s)); return Math.cos(to - w.turn) > 0.7; });
    assert.ok(near_.length >= 1 && ahead, `alone, or turned away, at ${w.s.toFixed(0)}, ${w.c.toFixed(0)}`);
    assert.ok(place.wetAt(w.s, w.c) < 0, 'in the water');
  }
});

test('the light: the eye settles toward what it sees and not all the way, and the Sun\'s map holds still under a walker', { skip: why }, () => {
  const { brightness, exposureFor, settle, sunView } = light;
  const day = exposureFor(brightness(1, 0.9, 1)), shade = exposureFor(brightness(0, 0.9, 1)), night = exposureFor(brightness(0, -1, 0));
  assert.ok(day < shade && shade <= night, `${day} ${shade} ${night}`);
  assert.ok(night / day < 1 / (brightness(0, -1, 0) / brightness(1, 0.9, 1)), 'night still looks darker than day');
  let e = day;
  for (let i = 0; i < 600; i++) { const n = settle(e, night, 1 / 30); assert.ok(n >= e && n <= night + 1e-9, 'without a swing'); e = n; }
  assert.ok(Math.abs(e - night) < 0.02 * night, 'settled in twenty seconds');
  assert.equal(settle(null, 2, 0.1), 2, 'at once, the first time');
  const up = [0, 0, -1], sun = [0.6, -0.4, -0.69282], v = sunView([12.3, -4.5, 4998.2], sun, up, 20, 2048), step = 40 / 2048;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  for (const [a, b] of [[v.x, v.y], [v.y, v.z], [v.z, v.x]]) assert.ok(Math.abs(dot(a, b)) < 1e-6, 'square');
  const w = sunView([12.3 + 0.004, -4.5, 4998.2], sun, up, 20, 2048), moved = [0, 1, 2].map((i) => w.at[i] - v.at[i]);
  for (const a of [v.x, v.y]) { const k = dot(moved, a) / step; assert.ok(Math.abs(k - Math.round(k)) < 1e-3, 'it moves by whole texels'); }
});

test('no tier of the near world draws less than the one below it; none is asked for at low', { skip: why }, () => {
  const { NEAR_TIERS } = near, names = ['medium', 'high', 'ultra'];
  assert.equal(NEAR_TIERS.low, undefined, 'low has the land seen from the air alone');
  for (let i = 1; i < names.length; i++) {
    const a = NEAR_TIERS[names[i - 1]], b = NEAR_TIERS[names[i]];
    for (const k of Object.keys(a)) if (typeof a[k] === 'number' && !k.startsWith('grid') && k !== 'shadeEvery') assert.ok(b[k] >= a[k], `${names[i]}.${k}: ${b[k]} against ${a[k]}`);
    assert.ok(b.shades.length >= a.shades.length && b.grass.length >= a.grass.length && b.shadeEvery <= a.shadeEvery);
  }
});

test('the shadow maps are all there at once, and then take turns: the nearest each frame, or one map in a frame', { skip: why }, () => {
  for (const [every, most] of [[1, 2], [3, 1]]) {
    const S = new light.Shades(), drawn = [];
    S.set([[20, 64], [80, 64], [230, 64]]);
    const renderer = { autoClear: true, getRenderTarget: () => null, setRenderTarget: () => {}, render: () => drawn[drawn.length - 1].push(S.which) };
    for (let i = 0; i < 25; i++) { drawn.push([]); S.draw(renderer, [0, 0, 4998], [0, 0, -1], [0, -0.4, -0.9165], true, false, every); }
    assert.deepEqual(drawn[0], [0, 1, 2], 'every one of them, the first time');
    const after = drawn.slice(1), of = (k) => after.filter((d) => d.includes(k)).length;
    assert.ok(after.every((d) => d.length <= most), `at most ${most} in a frame`);
    assert.equal(of(0), Math.round(24 / every), 'the nearest, once in so many frames');
    assert.ok(of(1) >= 24 / every / 2 - 1 && of(2) >= 24 / every / 2 - 1, `the others by turns: ${of(1)}, ${of(2)}`);
  }
});

test('of what is drawn many times, the slice of the picture close to has all that reach into it and no other', { skip: why }, async () => {
  const { manyGeometry, putMany, share } = await import('../src/ground-mesh.js'), k = new Kit(8);
  k.box(0, 1, 0, 1, 0, 1);
  const g = manyGeometry(k, 50), D = Array.from({ length: 40 }, (_, i) => i * 2.5), mesh = { geometry: g, userData: { d: D } };
  putMany(g, D.map((d) => [d, 0, 0, 0, 1, 1, 1, 0]));
  share(mesh, 40);
  assert.equal(g.instanceCount, D.filter((d) => d < 40).length);
  share(mesh, 0);
  assert.equal(g.instanceCount, 40, 'and past it, every one');
  share(mesh, 1e-9);
  assert.equal(g.instanceCount, 0 + D.filter((d) => d < 1e-9).length);
});

test('nothing of the near world is by chance, by the clock, or by a formula for the air', () => {
  const src = join(here, '..', 'src');
  for (const f of readdirSync(src).filter((n) => n.startsWith('ground-'))) {
    const text = readFileSync(join(src, f), 'utf8');
    assert.ok(!/Math\.random|Date\.now|performance\.now/.test(text), `${f} asks chance or the clock`);
    assert.ok(!/8429|287\.05|101325|1\.225/.test(text), `${f} knows the air's numbers`);
  }
});

test('no shader here leans on what GLSL leaves undefined: a smoothstep from high to low, a power of what may be under nought', () => {
  const src = join(here, '..', 'src'), check = (text) => {
    const code = text.replace(/\/\/.*$/gm, ''), found = [];
    for (const m of code.matchAll(/smoothstep\(\s*(-?[0-9.]+)\s*,\s*(-?[0-9.]+)\s*,/g)) if (Number(m[1]) >= Number(m[2])) found.push(m[0]);
    for (const m of code.matchAll(/(?<!Math\.)\bpow\(\s*(1\.0 -|sin|cos|dot)/g)) found.push(m[0]);
    return found;
  };
  for (const f of readdirSync(src).filter((n) => n.startsWith('ground-'))) assert.deepEqual(check(readFileSync(join(src, f), 'utf8')), [], f);
  assert.equal(check('smoothstep(1.0, 0.5, x) + pow(1.0 - c, 5.0)').length, 2, 'the check finds one of each');
});
export { MAT };
