// The cockpit's displays say what the readouts say, in a pilot's units, wherever the flight is: the speed that means
// something there, a height that fits its box, an orbit only when there is one. craft-panel.js paints them; what they
// say is worked out without a browser. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { lowY, topY, EYE, NOSE } from '../src/craft-shape.js';
import { DISPLAYS, WINDOWS } from '../src/craft-parts.js';

const here = dirname(fileURLToPath(import.meta.url));
const three = [join(here, '..', '..', '..', 'web', 'node_modules', 'three', 'build', 'three.module.js'), join(here, '..', 'node_modules', 'three', 'build', 'three.module.js')].find(existsSync);
let readings = null;
if (three) {
  registerHooks({ resolve: (name, ctx, next) => (name === 'three' ? { url: pathToFileURL(three).href, shortCircuit: true } : next(name, ctx)) });
  ({ readings } = await import('../src/craft-panel.js'));
}
const skip = !three && 'three.js is not installed';

const runway = { alt: 3, tas: 0, vorb: 392, mach: 0, qbar: 0, vs: 0, hdg: 180.3, alpha: 0, g: 1, throttle: 0, prop: 30000, gear: 1, apo: 3, peri: -6.35e6, inc: 33, ringRange: 3.4e6, ringRate: -6624, siteE: 0, siteN: 0 };
const orbit = { ...runway, alt: 500000, tas: 7100, vorb: 7612.4, mach: 26.3, vs: -0.4, g: 0, prop: 9400, gear: 0, apo: 501200, peri: 499100, inc: 34.1, ringRange: 8123, ringRate: -2.34 };

test('on the runway: air speed, metres, the gear down, and no orbit', { skip }, () => {
  const r = readings(runway);
  assert.deepEqual([r.speed, r.speedIs, r.height, r.gear, r.bottom, r.orbit, r.mach], ['0', 'AIR m/s', '5', 'DOWN', 'ground', false, '']);
  assert.equal(r.share, 1);
  assert.equal(r.heading, '180');
});

test('in orbit: the speed in space, the orbit\'s ends, and the Ring by the metre', { skip }, () => {
  const r = readings(orbit, { dock: { range: 412.4 } });
  assert.deepEqual([r.speed, r.speedIs, r.height, r.top, r.bottom], ['7612', 'SPACE m/s', '500k', '501 km', '499 km']);
  assert.ok(r.orbit && r.near && r.gear === 'UP');
  assert.equal(r.ring, '412 m');
  assert.equal(r.closing, '-2.34 m/s');
  assert.equal(readings({ ...orbit, ringRange: 9e5 }).ring, '900 km');
});

test('everything fits its box and is a number or says it is not, all the way up and round', { skip }, () => {
  for (const alt of [0, 7, 999, 19999, 20001, 99999, 1e5, 7.5e5]) for (const hdg of [0, 0.4, 359.7, -3]) for (const v of [0, 340, 7800, NaN]) {
    const r = readings({ ...orbit, alt, hdg, tas: v, vorb: v, g: v, throttle: 0.5 });
    assert.ok(r.height.length <= 5 && r.speed.length <= 4, `${r.height} ${r.speed}`);
    assert.match(r.heading, /^\d{3}$/);
    assert.ok(Number(r.heading) < 360, r.heading);
    for (const t of Object.values(r)) assert.ok(!/NaN|undefined|Infinity/.test(String(t)), JSON.stringify(r));
  }
  assert.equal(readings({ ...orbit, apo: 1e12 }).top, 'escape');
});

test('the pilot sits under the canopy, sees the runway over the nose, and the displays under it', () => {
  assert.ok(EYE[1] < topY(EYE[0], 0) - 0.2 && EYE[1] > lowY(EYE[0], 0) + 1, 'the eye is inside');
  // down over the nose: nothing of the skin ahead stands higher than the line of sight eight degrees below level
  const foot = Math.max(...WINDOWS[0].map(([x]) => x));   // the windscreen's: what is nearer is glass
  for (let x = foot; x < NOSE; x += 0.1) assert.ok(topY(x, 0) < EYE[1] - (x - EYE[0]) * Math.tan((8 * Math.PI) / 180) + 1e-9, `the nose at ${x.toFixed(1)} hides the runway`);
  // and up through the windscreen, whose panes reach back over the eye's line
  const back = Math.min(...WINDOWS[0].map(([x]) => x));
  assert.ok((topY(back, 0) - EYE[1]) / (back - EYE[0]) > 0.5, 'half a right angle of sky');
  assert.equal(DISPLAYS.length, 3);
});

test('the main page puts the eye where the seat is', () => {
  const main = readFileSync(join(here, '..', 'src', 'main.js'), 'utf8');
  assert.match(main, /import \{ EYE \} from '\.\/craft-shape\.js'/);
  assert.match(main, /scale\(axes\.fwd, EYE\[0\]\)\), scale\(bodyUp, EYE\[1\]\)/);
});
