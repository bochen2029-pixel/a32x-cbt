// The camera's weight, the ride and the flyby (fx-camera.js): it is left behind by a surge and comes back, the same at any
// frame rate; it stands still when the flight does and forgets a jump; the ride is smooth where it should be; and a flyby
// comes from ahead, goes by close, and never through the craft or the ground. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLYBY, Flyby, WEIGHT, Weight, jolt, roughness } from '../src/fx-camera.js';

// a craft going north at v0, pushed at `a` from t = 1 s on
const at = (t, a, v0 = 100) => [0, v0 * t + (t > 1 ? 0.5 * a * (t - 1) ** 2 : 0), 1000];
const run = (dt, a, until) => { const w = new Weight(); let x = [0, 0, 0], most = 0; for (let k = 0; k * dt <= until + 1e-9; k++) { x = w.step(k * dt, at(k * dt, a)); most = Math.min(most, x[1]); } return { x: [...x], most }; };

test('a surge leaves the camera behind, by its weight and no further, and it gathers itself up again', () => {
  const calm = run(0.02, 0, 6);
  assert.ok(Math.hypot(...calm.x) < 1e-6, 'at a steady speed it keeps its place');
  const surge = run(0.02, 20, 12);
  assert.ok(surge.most < -0.8 && surge.most > -WEIGHT.most, `two g leaves it ${(-surge.most).toFixed(2)} m behind`);
  assert.ok(Math.abs(surge.x[1]) < 0.02, 'and it is back in its place though the push goes on');
  assert.ok(run(0.02, 2000, 3).most >= -WEIGHT.most - 1e-9, 'nothing pulls it further than it may go');
  assert.ok(run(0.02, -20, 1.5).x[1] > 0.3, 'braked, it runs up close');
});

test('the same at any frame rate, still when the flight stands, and nothing of a jump', () => {
  const slow = run(0.1, 20, 1.6).x[1], quick = run(0.02, 20, 1.6).x[1];
  assert.ok(Math.abs(slow - quick) < 0.25 * Math.abs(quick), `${slow.toFixed(2)} m at ten frames a second, ${quick.toFixed(2)} at fifty`);
  const w = new Weight();
  for (let k = 0; k <= 80; k++) w.step(k * 0.02, at(k * 0.02, 20));
  const x = [...w.x];
  assert.deepEqual([...w.step(1.6, at(1.6, 20))], x, 'the flight stands: so does the camera');
  assert.deepEqual([...w.step(400, [9e6, 0, 0])], [0, 0, 0], 'the flight has jumped');
});

test('the ride is smooth in a cruise and in orbit, rough on the wheels, past the stall and in the fire, and always bearable', () => {
  assert.equal(roughness({}), 0);
  assert.ok(roughness({ throttle: 0, attack: 4, qbar: 9000, dense: 0.5 }) < 1e-9);
  assert.ok(roughness({ rolling: 80 }) > 0.04 && roughness({ rolling: 80 }) > roughness({ rolling: 20 }));
  assert.ok(roughness({ attack: 60, qbar: 10000 }) > 0.12);
  assert.ok(roughness({ rolling: 80, throttle: 1, dense: 1, attack: 60, qbar: 20000, fire: 1 }) < 0.25);
  assert.ok(jolt(0.4) < 0.15 && jolt(3) > 0.8 && jolt(50) <= 1.6 && jolt(-1) === 0);
});

test('a flyby comes from ahead, goes by close and draws away, and then is ahead again on the other side', () => {
  const f = new Flyby(), P = [0, 0, 500], up = [0, 0, 1], dir = [0, 300, 0], seen = [];
  let nearest = 1e9, passes = 0, last = 1e9;
  for (let k = 0; k < 4000; k++) {
    const { eye, fov } = f.step(0.02, { P, dir, up, speed: 300, clear: (p) => [p[0], p[1], Math.max(p[2], 1.8)] }), d = Math.hypot(eye[0], eye[1], eye[2] - 500);
    nearest = Math.min(nearest, d);
    if (eye[1] > last + 100) { passes++; seen.push(Math.sign(eye[0])); }
    last = eye[1];
    assert.ok(fov >= 9 && fov <= 64 && eye[1] <= FLYBY.ahead && eye[1] >= -FLYBY.behind - 3);
  }
  assert.ok(nearest > 18 && nearest < 60, `the nearest it comes is ${nearest.toFixed(0)} m: the half span is 9`);
  assert.ok(passes >= 5, `${passes} passes in 80 s`);
  assert.ok(seen.includes(1) && seen.includes(-1), 'from either side');
  const low = new Flyby();
  for (let k = 0; k < 2000; k++) assert.ok(low.step(0.02, { P: [0, 0, 3], dir, up, speed: 60, clear: (p) => [p[0], p[1], Math.max(p[2], 1.8)] }).eye[2] >= 1.8, 'never under the ground');
  assert.doesNotThrow(() => new Flyby().step(0.02, { P, dir: [0, 0, 5], up, speed: 5 }), 'straight up, it still has a side to stand on');
});
