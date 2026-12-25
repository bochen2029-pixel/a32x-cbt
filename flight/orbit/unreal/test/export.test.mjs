// The page's craft and Ring, exported (tools/export-shapes.mjs) and read back by the plugin's own C++ reader
// (Bridge/Shapes.h, readGlb, by way of test/glb_info.cpp): in the plugin's axes they stand where the core has them, and
// face out. MIT.
//
//     RTR_GLB_INFO=<the built rtr_glb_info> node --test flight/orbit/unreal/test/export.test.mjs

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, before, test } from 'node:test';
import { inflateSync } from 'node:zlib';
import { axes, glb, page, shapes } from '../tools/export-shapes.mjs';

const here = dirname(fileURLToPath(import.meta.url)), info = process.env.RTR_GLB_INFO, P = await page();
const skip = !P ? 'three.js is not installed: npm ci in flight/web' : !info ? 'RTR_GLB_INFO is not set' : false;
// the core's own numbers, out of its header
const header = readFileSync(join(here, '..', '..', 'core', 'orbit_core.h'), 'utf8');
const K = Object.fromEntries([...header.matchAll(/^#define (OC_\w+) (-?[\d.]+)/gm)].map((m) => [m[1], Number(m[2])]));
let T;
const read = {}, made = {};

const run = (name, bytes) => {
  const file = join(T, `${name}.glb`);
  writeFileSync(file, bytes);
  const lines = execFileSync(info, [file], { encoding: 'utf8' }).trim().split('\n').map((l) => JSON.parse(l));
  return { whole: lines.find((l) => l.file), parts: lines.filter((l) => l.shape) };
};
before(() => {
  if (skip) return;
  T = mkdtempSync(join(tmpdir(), 'rtr-export-'));
  for (const [name, nodes] of Object.entries(shapes(P, 'low'))) { made[name] = nodes; read[name] = run(name, glb(nodes)); }
});
after(() => { if (T) rmSync(T, { recursive: true, force: true }); });

const close = (a, b, d, what) => assert.ok(Math.abs(a - b) <= d, `${what}: ${a}, not ${b}`);

const only = (nodes, keep) => nodes.map((n) => ({ ...n, parts: n.parts.filter((p) => keep(n.name, p.material.name)) })).filter((n) => n.parts.length);

test('the craft stands on the core\'s wheels, its nose along X and its roof along Z', { skip }, () => {
  const craft = read.craft.whole, wheels = run('wheels', glb(only(made.craft, (bone) => /^wheel/.test(bone)))).whole;
  close(wheels.low[2], -3, 0.02, 'the wheels reach down to');   // a wheel is cut in flats, coarsest at this tier, and need not have a corner at its foot
  close((wheels.high[0] + wheels.low[0]) / 2, (10.45 - 3.55) / 2, 0.05, 'the wheels stand, fore and aft,');
  assert.ok(wheels.high[1] > 3.5 && wheels.low[1] < -3.5, 'the main legs are to the sides');
  close(craft.high[0], 16, 2.1, 'the nose, or the probe out of it, is');
  close(craft.low[0], -18.3, 0.02, 'the drive\'s mouths are');
  close(craft.high[1], 9, 0.08, 'the right wingtip is');
  close(craft.low[1], -9, 0.08, 'and the left');
  assert.ok(craft.high[2] > 4 && craft.low[2] >= -3.01, 'the fins stand up');
  assert.deepEqual(made.craft.map((n) => n.name), [...P.BONES], 'a part for each bone');
});

test('the Ring is the core\'s: its hull, its width, its port toward -Z', { skip }, () => {
  const { whole, parts } = read.ring;
  assert.ok(whole.rim >= K.OC_RING_HULL_M - 1 && whole.rim < K.OC_RING_HULL_M + 10, `the rim is ${whole.rim} m out`);
  assert.ok(whole.high[2] >= K.OC_RING_WIDTH_M / 2 - 0.01 && whole.high[2] < K.OC_RING_WIDTH_M / 2 + 15, `the band reaches ${whole.high[2]} m`);
  const names = parts.map((p) => p.shape);
  for (const n of ['hull', 'end walls', 'town', 'glass', 'flight deck', 'hub', 'port']) assert.ok(names.includes(n), `no ${n} among ${names.join(', ')}`);
  assert.ok(parts.find((p) => p.shape === 'glass').alpha < 1, 'the roof cannot be seen through');
  const port = run('port', glb(only(made.ring, (_, m) => m === 'port'))).whole;
  close(port.low[2], -K.OC_HUB_PORT_M - 1, 6.1, 'the port\'s ring is');
  assert.ok(port.high[2] < 0, 'the port is on the far side');
  const mast = read.mast.whole;
  close(mast.low[2], K.OC_HUB_PORT_M, 0.01, 'the mast stands on the other face');
  close(mast.high[2], K.OC_HUB_PORT_M + K.OC_MAST_M, 0.01, 'and reaches');
  const arrays = read.arrays.whole;
  close(arrays.high[0], K.OC_ARRAY_ROOT_M + K.OC_ARRAY_SPAN_M, 0.01, 'a wing reaches');
  assert.ok(arrays.high[1] < 2 && Math.abs(arrays.high[2] - K.OC_ARRAY_CHORD_M / 2) < 0.01, 'the arrays lie flat to Y');
});

test('the faces look out', { skip }, () => {
  for (const [name, r] of Object.entries(read)) assert.ok(r.whole.inward <= r.whole.triangles * 0.005, `${name}: ${r.whole.inward} of ${r.whole.triangles} look in`);
});

test('the same page gives the same bytes', { skip }, () => {
  const again = shapes(P, 'low');
  for (const name of ['craft', 'arrays']) assert.ok(glb(again[name]).equals(glb(made[name])), name);
});

test('painted, the pictures are the page\'s, and an arrow for each axis says what an importer does', { skip }, () => {
  const nodes = only(made.ring, (_, m) => m === 'hull'), hull = nodes[0].parts, bytes = glb(nodes, { painted: true });
  const length = bytes.readUInt32LE(12), json = JSON.parse(bytes.subarray(20, 20 + length)), bin = bytes.subarray(28 + length), pbr = json.materials[0].pbrMetallicRoughness;
  const picture = (t) => { const v = json.bufferViews[json.images[json.textures[t.index].source].bufferView]; return bin.subarray(v.byteOffset, v.byteOffset + v.byteLength); };
  const p = picture(pbr.baseColorTexture), width = p.readUInt32BE(16), height = p.readUInt32BE(20), map = hull[0].material.map;
  assert.deepEqual([width, height], [map.width, map.height]);
  const idat = p.indexOf('IDAT'), rows = inflateSync(p.subarray(idat + 4, idat + 4 + p.readUInt32BE(idat - 4)));
  for (const [x, y] of [[0, 0], [width - 1, 3], [17, height - 1]]) for (let k = 0; k < 3; ++k) assert.equal(rows[y * (1 + 3 * width) + 1 + 3 * x + k], map.data[4 * (y * width + x) + k], `the texel at ${x}, ${y}`);
  assert.ok(pbr.metallicRoughnessTexture, 'no roughness');
  assert.equal(run('painted', bytes).whole.triangles, hull[0].index.length / 3, 'the plugin reads the painted one as well');
  const a = run('axes', glb(axes(P.THREE))).whole;
  assert.deepEqual(a.high.map((v) => Math.round(v)), [1, 3, 2], 'glTF\'s x, y, z are the plugin\'s X, Z, Y');
});
