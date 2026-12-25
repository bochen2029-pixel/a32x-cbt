// The towers the page draws (src/earth-lights.js) are those the core is solid at (core/skyline.cpp): the same boxes, made on each
// side of the same whole numbers. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { why } from './three-here.mjs';

const { DOWNTOWNS, towers } = why ? {} : await import('../src/earth-lights.js');

const here = dirname(fileURLToPath(import.meta.url));
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const LAT = 32.91569901, LON = -97.02600098;

test('each tower on the page stands where the core has it, as wide, as deep and as tall', { skip: why }, async () => {
  const m = await createRequire(import.meta.url)(built)();
  m._oc_reset(LAT, LON, 180.3);
  const n = m._oc_towers_out_len(), at = m._oc_towers_out() / 8, core = Array.from(m.HEAPF64.subarray(at, at + n)), page = DOWNTOWNS.flatMap((d) => towers({ ...d, lat0: LAT, lon0: LON }));
  assert.equal(n, page.length * 7);
  assert.equal(page.length, DOWNTOWNS.reduce((sum, d) => sum + d.count, 0));
  let worst = 0;
  page.forEach((t, i) => [t.x, t.y, t.w, t.d, t.h, t.turn, t.seed].forEach((v, k) => { worst = Math.max(worst, Math.abs(v - core[i * 7 + k])); }));
  assert.ok(worst < 1e-6, `they differ by up to ${worst} m`);
});
