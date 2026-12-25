// What each graphics tier draws of the open Ring: every tier of the page has its own, and a dearer one draws no less of
// anything. Runs with flight/web's three.js. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { register } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { TIERS } from '../src/quality.js';

const here = dirname(fileURLToPath(import.meta.url));
const three = join(here, '..', '..', '..', 'web', 'node_modules', 'three');
const why = !existsSync(join(three, 'build', 'three.module.js')) && `three.js is not at ${three}: npm ci in flight/web`;
let OPEN_TIERS;
if (!why) {
  const main = pathToFileURL(join(three, 'build', 'three.module.js')).href, addons = pathToFileURL(join(three, 'examples', 'jsm')).href;
  register(`data:text/javascript,export async function resolve(s, c, next) {
    if (s === 'three') return { url: ${JSON.stringify(main)}, shortCircuit: true };
    if (s.startsWith('three/addons/')) return { url: ${JSON.stringify(addons)} + s.slice('three/addons'.length), shortCircuit: true };
    return next(s, c);
  }`, import.meta.url);
  ({ OPEN_TIERS } = await import('../src/ring-open.js'));
}

test('every tier of the page has its open Ring, and a dearer one draws no less of anything', { skip: why }, () => {
  assert.deepEqual(Object.keys(OPEN_TIERS), TIERS, 'the page\'s tiers, in their order');
  const less = ['spacing', 'lamps'];   // where a smaller number is the dearer: metres between trees, one lamp in so many
  for (let i = 1; i < TIERS.length; i++) {
    const a = OPEN_TIERS[TIERS[i - 1]], b = OPEN_TIERS[TIERS[i]];
    assert.deepEqual(Object.keys(b), Object.keys(a), `${TIERS[i]} has every setting`);
    for (const k of Object.keys(a)) {
      const x = [a[k]].flat(2), y = [b[k]].flat(2);
      x.forEach((v, j) => assert.ok(less.includes(k) ? y[j] <= v : y[j] >= v, `${k}: ${TIERS[i - 1]} ${v}, ${TIERS[i]} ${y[j]}`));
    }
  }
});
