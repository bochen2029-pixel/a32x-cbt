// The open Ring made solid for the plugin (tools/open-ring.mjs), against the page's own plan of it (web/src/ring-land.js) and
// the core's numbers: its ground, its water, its houses and trees stand where the plan has them; it is the core's Ring all
// round; the plugin's reader takes it, its faces out; and the maps and the lists say in their files what the plan says. MIT.
//
//     RTR_GLB_INFO=<the built rtr_glb_info> node --test flight/orbit/unreal/test/open-ring.test.mjs

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { before, test } from 'node:test';
import { inflateSync } from 'node:zlib';
import { glb, openShapes, page, png } from '../tools/export-shapes.mjs';
import { LAND_TIERS, grid, landFiles } from '../tools/open-ring.mjs';

const here = dirname(fileURLToPath(import.meta.url)), info = process.env.RTR_GLB_INFO, P = await page();
const skip = !P ? 'three.js is not installed: npm ci in flight/web' : !info ? 'RTR_GLB_INFO is not set' : false;
const header = readFileSync(join(here, '..', '..', 'core', 'orbit_core.h'), 'utf8');
const K = Object.fromEntries([...header.matchAll(/^#define (OC_\w+) (-?[\d.]+)/gm)].map((m) => [m[1], Number(m[2])]));

let nodes, land, L;   // the lowest tier, for speed
before(() => { if (skip) return; nodes = openShapes(P, 'low'); land = nodes.find((n) => n.name === 'land').parts; L = P.land; });

const place = (x, y, z) => ({ s: L.wrapS(Math.atan2(x, z) * L.RF), c: y, h: L.RF - Math.hypot(x, z) });
const corners = (p) => Array.from({ length: p.position.length / 3 }, (_, i) => place(...p.position.slice(3 * i, 3 * i + 3)));
const named = (re) => land.filter((p) => re.test(p.material.name));
const triangles = (ps) => ps.reduce((n, p) => n + p.index.length / 3, 0);

test('the ground is the plan\'s at every corner, and nothing that stands on it is higher than the plan allows', { skip }, (t) => {
  const kinds = new RegExp(`^(${[...L.KINDS.filter((k) => k !== 'water'), ...L.CROPS].join('|')})( \\d+)?$`), ground = named(kinds);   // the water is a sheet of its own
  let n = 0, worst = 0;
  for (const p of ground) for (const q of corners(p)) { worst = Math.max(worst, Math.abs(q.h - L.heightAt(q.s, q.c))); ++n; }
  t.diagnostic(`${n} corners of ${ground.length} colours, at worst ${worst.toExponential(1)} m off; ${triangles(ground)} triangles`);
  assert.ok(n > 20000 && worst < 1e-6, `a corner of the ground is ${worst} m from where the plan has it`);
  let top = 0;
  for (const p of named(/^(houses|trees|way|stone|glasshouse|timber|metalwork)/)) for (const q of corners(p)) if (Math.abs(q.c) < L.LAND) top = Math.max(top, q.h);
  assert.ok(top > 15 && top < L.TOP_M + 0.05, `something stands ${top.toFixed(2)} m over the floor: ${L.TOP_M} is the most`);
});

test('the water is where the plan has it, and the river goes all the way round', { skip }, (t) => {
  const G = grid(P, LAND_TIERS.medium), near = 24, rnd = (() => { let a = 7; return () => (a = (a * 48271) % 2147483647) / 2147483647; })();
  let wet = 0, dry = 0, river = 0;
  for (let i = 0; i < 60000; ++i) {
    const s = L.DECK_S1 + 20 + rnd() * (G.long - 40), c = (rnd() * 2 - 1) * (L.LAND - 1), w = L.waterAt(L.wrapS(s), c), h = G.height(s, c);
    if (w > near) { ++wet; assert.ok(h < L.WATER_M, `${w.toFixed(0)} m out in the water at ${L.wrapS(s).toFixed(0)}, ${c.toFixed(0)}, the ground is drawn ${h.toFixed(2)} m up`); }
    if (w < -near) { ++dry; assert.ok(h > L.WATER_M, `${(-w).toFixed(0)} m from any water at ${L.wrapS(s).toFixed(0)}, ${c.toFixed(0)}, the ground is drawn ${h.toFixed(2)} m up`); }
  }
  for (let s = L.DECK_S1 + 20; s < L.DECK_S0 + L.ROUND - 20; s += 5) {
    const { c } = L.riverAt(L.wrapS(s));
    if (L.waterAt(L.wrapS(s), c) < 3) continue;   // an island in it
    ++river;
    assert.ok(G.height(s, c) < L.WATER_M, `the river is dammed at ${L.wrapS(s).toFixed(0)}`);
  }
  t.diagnostic(`${wet} places in the water, ${dry} on land, ${river} along the river`);
  assert.ok(wet > 3000 && dry > 30000 && river > 5000);
  const sheet = named(/^water$/);
  for (const q of corners(sheet[0])) assert.ok(Math.abs(q.h - L.WATER_M) < 1e-9, 'the water is not level');
});

test('every house stands, and each kind of tree', { skip }, () => {
  const all = L.land().houses;
  assert.equal(triangles(named(/^houses: roof/)), 4 * all.length);
  assert.equal(triangles(named(/^houses: wall/)), all.reduce((n, h) => n + 8 + (h.ridge > 0 ? 2 : 0), 0));
  // each on its own ground, turned as the plan turns it: every corner of a wall's foot is a corner of some house of the plan
  const bins = new Map(), bin = (s) => Math.floor(s / 64);
  for (const b of all) for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const u = (x * b.l) / 2, v = (y * b.w) / 2, at = [L.wrapS(b.s + u * Math.cos(b.a) - v * Math.sin(b.a)), b.c + u * Math.sin(b.a) + v * Math.cos(b.a)];
    for (const k of [-1, 0, 1]) { const n = bin(at[0]) + k; if (!bins.has(n)) bins.set(n, []); bins.get(n).push(at); }
  }
  let feet = 0;
  for (const p of named(/^houses: wall/)) for (const q of corners(p)) {
    if (q.h > -0.4) continue;
    ++feet;
    // a long house is flat and the floor is not: its ends stand a few centimetres off the arc
    assert.ok((bins.get(bin(q.s)) || []).some(([s, c]) => Math.hypot(q.s - s, q.c - c) < 0.05), `a wall stands at ${q.s.toFixed(1)}, ${q.c.toFixed(1)}, where the plan has no house's corner`);
  }
  assert.ok(feet > 5000, `${feet} corners at the ground`);
  assert.deepEqual(named(/^trees: /).map((p) => p.material.name.slice(7)).sort(), [...P.paint.SPECIES].sort());
  assert.ok(L.land().bridges.length > 60 && named(/^stone$/).length === 1 && named(/^glasshouse$/).length === 1, 'no bridges, or no glasshouses');
});

test('it is the core\'s Ring: the deck, the walls, the yokes and the hub where the core has them, every face out', { skip }, (t) => {
  const T = mkdtempSync(join(tmpdir(), 'rtr-open-')), file = join(T, 'ring-open.glb');
  try {
    writeFileSync(file, glb(nodes));
    const lines = execFileSync(info, [file], { encoding: 'utf8' }).trim().split('\n').map((l) => JSON.parse(l)), whole = lines.find((l) => l.file), names = lines.filter((l) => l.shape).map((l) => l.shape);
    t.diagnostic(`${whole.shapes} shapes, ${whole.triangles} triangles, ${whole.inward} of them turned in`);
    assert.ok(whole.rim >= K.OC_RING_HULL_M - 0.01 && whole.rim < K.OC_RING_HULL_M + 15, `it reaches ${whole.rim} m from the axis`);
    assert.ok(whole.high[2] >= K.OC_RING_WIDTH_M / 2 - 0.01 && whole.high[2] < K.OC_RING_WIDTH_M / 2 + 15, `the band reaches ${whole.high[2]} m`);
    assert.ok(whole.inward <= whole.triangles * 0.002, `${whole.inward} faces look in`);
    for (const n of ['hull', 'end walls', 'hub', 'port', 'flight deck', 'yokes', 'terraces', 'hangar doors', 'water']) assert.ok(names.includes(n), `no ${n} among ${names.join(', ')}`);
    assert.ok(!names.includes('town') && !names.includes('glass'), 'the roofed Ring\'s town or roof is in it');
  } finally { rmSync(T, { recursive: true, force: true }); }
  const mid = K.OC_DECK_ANGLE_DEG * (Math.PI / 180) * K.OC_RING_FLOOR_M;
  for (const q of corners(named(/^flight deck$/)[0])) assert.ok(Math.abs(q.s - mid) < K.OC_DECK_ARC_M / 2 + 5 && Math.abs(q.c) <= K.OC_RING_WIDTH_M / 2 + 1e-6 && q.h < 1e-3 && q.h > -4.01, 'the deck is elsewhere');   // its corners are 32-bit numbers: half a millimetre
  // the walls stand from the band's inner faces inward, over the terraces, and at the deck, whose sides they are, at its outer ones
  let stones = 0;
  for (const p of named(/^(wall |deck |hangar doors)/)) for (const q of corners(p)) {
    const deck = Math.abs(L.along(q.s, mid)) < K.OC_DECK_ARC_M / 2 + 31, at = Math.abs(q.c);
    assert.ok(deck ? at <= K.OC_RING_WIDTH_M / 2 + 1e-3 : at > L.LAND - 1 && at <= K.OC_RING_WIDTH_M / 2 + 1e-3, `${p.material.name} at ${q.c} m`);
    assert.ok(q.h > -4.01 && q.h < K.OC_RING_FLOOR_M - P.wall.rim + 1e-3, `${p.material.name} ${q.h} m up`);
    if (/^wall /.test(p.material.name)) ++stones;
  }
  assert.ok(stones > 1000, 'no walls');
  let low = 1e9;
  for (const q of corners(named(/^yokes$/)[0])) low = Math.min(low, q.h);
  assert.ok(Math.abs(low - (K.OC_RING_FLOOR_M - P.wall.yoke)) < 0.2, `the yokes hang ${low} m over the floor`);   // flat below, so a little lower at their edges
});

// a PNG of ours back into numbers: at(x, y, k)
function unpng(b) {
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20), deep = b[24] / 8, channels = { 0: 1, 2: 3, 6: 4 }[b[25]], at = b.indexOf('IDAT'), rows = inflateSync(b.subarray(at + 4, at + 4 + b.readUInt32BE(at - 4))), wide = w * deep * channels;
  assert.equal(rows.length, h * (1 + wide));
  return { w, h, deep, at: (x, y, k = 0) => { const i = y * (1 + wide) + 1 + (x * channels + k) * deep; return deep === 2 ? rows.readUInt16BE(i) : rows[i]; } };
}

test('the maps and the lists say what the plan says', { skip }, () => {
  const [w, h] = [2048, 128], files = landFiles(P, 'low', png, [w, h]), M = JSON.parse(files['land.json']), high = unpng(files['height.png']), kinds = unpng(files['kinds.png']);
  assert.deepEqual([high.w, high.h, high.deep, kinds.w, kinds.h, kinds.deep], [w, h, 2, w, h, 1]);
  const { from, span } = M.maps['height.png'].metres, { round, edge, floor } = M.metres;
  let hills = 0;
  for (let i = 0; i < 4000; ++i) {
    const x = (i * 977) % w, y = (i * 37) % h, s = ((x + 0.5) / w) * round, c = ((y + 0.5) / h) * 2 * edge - edge;
    if (s > M.metres.deck[0] - 1 && s < M.metres.deck[1] + 1) continue;
    const m = from + (span * high.at(x, y)) / 65535, plan = L.heightAt(s, c);
    assert.ok(Math.abs(m - plan) < 2e-4, `the ground at ${s.toFixed(0)}, ${c.toFixed(0)} is ${m} m, not ${plan}`);
    if (plan > 3) ++hills;
    const kind = M.maps['kinds.png'].kinds[kinds.at(x, y)];
    if (kind !== 'house') assert.equal(kind, L.KINDS[L.groundAt(s, c)]);
  }
  assert.ok(hills > 50, 'no hills were looked at');
  const table = (name) => { const [head, ...rows] = files[name].toString().trim().split('\n').map((l) => l.split(',')); return rows.map((r) => Object.fromEntries(head.map((k, i) => [k, /^-?[\d.]+$/.test(r[i]) ? Number(r[i]) : r[i]]))); };
  const turn = (r, v) => { const q = [r.QX, r.QY, r.QZ], t = [q[1] * v[2] - q[2] * v[1], q[2] * v[0] - q[0] * v[2], q[0] * v[1] - q[1] * v[0]].map((n) => 2 * n); return [v[0] + r.QW * t[0] + q[1] * t[2] - q[2] * t[1], v[1] + r.QW * t[1] + q[2] * t[0] - q[0] * t[2], v[2] + r.QW * t[2] + q[0] * t[1] - q[1] * t[0]]; };
  const stands = (r, what) => {   // on the floor there, and upright on it
    const a = Math.atan2(r.X, r.Y), up = [-Math.sin(a), -Math.cos(a), 0], z = turn(r, [0, 0, 1]);
    assert.ok(Math.abs(Math.hypot(r.QX, r.QY, r.QZ, r.QW) - 1) < 1e-5 && z.every((v, k) => Math.abs(v - up[k]) < 1e-5), `${what} does not stand upright: ${z}`);
    return { s: L.wrapS(a * floor), c: r.Z / 100, h: floor - Math.hypot(r.X, r.Y) / 100, along: turn(r, [1, 0, 0]), spin: [Math.cos(a), -Math.sin(a), 0] };
  };
  const trees = table('trees.csv'), houses = table('houses.csv'), lamps = table('lamps.csv'), all = L.land().houses;
  assert.ok(trees.length > 50000 && lamps.length === P.paint.lamps().length && houses.length === all.length);
  for (const r of trees.filter((_, i) => i % 97 === 0)) { const q = stands(r, 'a tree'); assert.ok(P.paint.SPECIES.includes(r.Kind) && r.Tall > 0.5 && q.h + r.Tall < 32, `${r.Kind}, ${r.Tall} m, its foot ${q.h.toFixed(1)} m up`); }
  houses.forEach((r, i) => {
    const q = stands(r, 'a house'), b = all[i];
    assert.ok(Math.abs(L.along(q.s, b.s)) < 0.02 && Math.abs(q.c - b.c) < 0.02 && Math.abs(r.Long - b.l) < 0.01 && Math.abs(r.Tall - b.h) < 0.01, `house ${i} is elsewhere`);
    // its length lies as the plan turns it: from spinward toward +c
    const x = q.along[0] * q.spin[0] + q.along[1] * q.spin[1], y = q.along[2];
    assert.ok(Math.abs(x - Math.cos(b.a)) < 1e-4 && Math.abs(y - Math.sin(b.a)) < 1e-4, `house ${i} is turned another way`);
  });
});
