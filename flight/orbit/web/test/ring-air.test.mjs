// The open Ring's air is one function, and everything that feels it asks it (RING_AIR_SPEC.md, 2.7 and RA14): no source
// of the core but ring_air.cpp, no module of the page and nothing of the Unreal version holds the plateau's formula or
// the skin's. Two of them would sooner or later be two airs, and that would read as a bug: a ball falling through what
// the ear hears as vacuum. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RING } from '../src/core.js';
import { LAND, STEPS, STEP_M, STEP_W } from '../src/ring-land.js';
import { WALL } from '../src/ring-plan.js';

const orbit = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

// Whether a source works the Ring's air out for itself. The skin's width is the formula's and nobody else's business; so
// are the plateau's scale height and the Gaussian's value at the top, as numbers; and an exponential in one statement with
// the plateau or the skin, by the header's names, the page's or a shader's, is the formula written again.
export function holdsTheAir(source) {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/.*$/gm, '$1');
  if (/\bOC_AIR_SKIN_M\b|\bAIR_SKIN_M\b/.test(code)) return true;
  if (/\b84(?:29|30|34)(?:\.\d+)?\b|\b0?\.01688\d*\b|\b0?\.9964[56]\d*\b/.test(code)) return true;
  // and an exponential from 30 m over a width of 7, however it is written out: 98 is 2 x 7 x 7
  if (code.split(/;|\n\s*\n/).some((s) => /\bexp\s*\(/.test(s) && /(?<![\w.])30(?:\.0*)?(?![\w.])/.test(s) && /(?<![\w.])(?:98|49|7)(?:\.0*)?(?![\w.])/.test(s))) return true;
  return code.split(/;|\n\s*\n/).some((s) => /\bexp\s*\(/.test(s) && /plateau|(?:air|layer)_?skin|skin_?(?:width|m\b)|\bAIR_TOP|airTop/i.test(s));
}

const files = (dir, kinds) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }) : []).flatMap((e) => {
  const at = join(dir, e.name);
  if (e.isDirectory()) return /^(?:build.*|node_modules|Intermediate|Binaries|Saved)$/.test(e.name) ? [] : files(at, kinds);
  return kinds.test(e.name) ? [at] : [];
});

test('the check finds the air\'s formula, in C++, in JavaScript and in a shader, and nothing else', () => {
  const own = readFileSync(join(orbit, 'core', 'ring_air.cpp'), 'utf8');
  assert.ok(holdsTheAir(own), 'the core\'s own');
  assert.ok(holdsTheAir(readFileSync(join(orbit, 'tools', 'ring_air_estimate.mjs'), 'utf8')), 'the estimate\'s copy, made for the specification');
  assert.ok(holdsTheAir('float s = h < 30.0 ? exp(-h / 8429.5) : 0.0;'), 'a shader\'s, by its scale height');
  assert.ok(holdsTheAir('const x = h - AIR_PLATEAU_M;\nconst s = Math.exp(-(h - AIR_PLATEAU_M) ** 2 / 98);'), 'a module\'s, by the plateau');
  assert.ok(holdsTheAir('sigma = exp(-pow(h - plateau, 2.0) / (2.0 * w * w));'), 'a shader\'s, by its names');
  assert.ok(holdsTheAir('float s = exp(-(h - 30.0) * (h - 30.0) / 98.0);'), 'a shader\'s, in plain numbers');
  assert.ok(holdsTheAir('const s = Math.exp(-((h - 30) ** 2) / (2 * 7 * 7));'), 'and with the width written out');
  assert.ok(!holdsTheAir('// exp(-h / 8429.5) in a comment\nconst a = airAt(core, h).sigma;'), 'a call of the core\'s, whatever the comment says');
  assert.ok(!holdsTheAir('else if (alt < 120000) rho = 6.958e-6 * std::exp(-(alt - 86000) / 5910.0);'), 'the Earth\'s own exponentials');
  assert.ok(!holdsTheAir('const haze = Math.exp(-d / 900); const top = AIR_TOP_M;'), 'a haze beside the layer\'s top');
});

test('the core stops a craft where the open Ring\'s walls and terraces are drawn', () => {
  const h = readFileSync(join(orbit, 'core', 'orbit_core.h'), 'utf8');
  const define = (name) => Number(h.match(new RegExp(`#define ${name}\\s+([0-9.]+)`))[1]);
  assert.equal(define('OC_RING_WALL_M'), WALL);
  assert.deepEqual([define('OC_TERRACES'), define('OC_TERRACE_TALL_M'), define('OC_TERRACE_WIDE_M')], [STEPS, STEP_M, STEP_W]);
  assert.equal(define('OC_RING_WIDTH_M') / 2 - WALL - STEPS * STEP_W, LAND);
  assert.deepEqual([define('OC_YOKE_R0_M'), define('OC_YOKE_R1_M'), define('OC_YOKE_HALF_M')], [RING.yoke.r0, RING.yoke.r1, RING.yoke.half]);
});

test('no source but ring_air.cpp works out the Ring\'s air (RA14)', () => {
  const own = new Set(['core/ring_air.cpp', 'core/orbit_ring_air.h', 'tools/ring_air_estimate.mjs']);   // the function, its numbers, and the specification's estimate
  const all = [
    ...files(join(orbit, 'core'), /\.(?:c|cc|cpp|h)$/), ...files(join(orbit, 'tools'), /\.(?:cpp|mjs|js)$/),
    ...files(join(orbit, 'web', 'src'), /\.js$/), ...files(join(orbit, 'unreal'), /\.(?:cpp|h|usf|ush|cs|py)$/),
  ].map((f) => relative(orbit, f));
  assert.ok(all.length > 80 && all.includes('core/ring_air.cpp') && all.includes('web/src/ring-air.js'), `${all.length} files`);
  assert.deepEqual(all.filter((f) => !own.has(f) && holdsTheAir(readFileSync(join(orbit, f), 'utf8'))), [], 'files that work the Ring\'s air out for themselves');
});
