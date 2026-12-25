// The view's own reckoning: the chase eye never under the ground; above the air, the velocity marker
// shows the velocity in space, as the PROGRADE hold flies it. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { START } from '../src/core.js';
import { heightOf, length } from '../src/frames.js';
import { FROM_RING, SEEN_FROM, eyeFromRing, inertialVelocity, keepAbove, worthSeeing } from '../src/view-math.js';
import { HUB_PORT_M } from '../src/core.js';

test('the chase eye, swung under the runway, is lifted to stand above it', () => {
  const up = [0, 0, 1];
  const under = [-60, 10, -4.1];
  assert.ok(heightOf(under) < 0);
  assert.ok(Math.abs(heightOf(keepAbove(under, up)) - 1.5) < 1e-3, 'a metre and a half up');
  const over = [-60, 10, 14];
  assert.deepEqual(keepAbove(over, up), over, 'and one above it is left where it is');
});

test('at rest on the runway the velocity in space is the Earth\'s turn there', () => {
  const v = inertialVelocity([0, 0, 0], [0, 0, 0], START.lat);
  assert.ok(Math.abs(length(v) - 390.4) < 1, `${length(v).toFixed(1)} m/s, as the readouts' ORB has it`);
  assert.ok(v[0] > 389 && Math.abs(v[1]) < 1e-9 && Math.abs(v[2]) < 1e-9, 'due east');
});

test('in orbit, the turn of the air adds its few hundred metres a second, as ORB less SPD says', () => {
  // the crew's orbit at 775 s: 7,197 m/s through the air, eastward over 30 N, 500 km up; ORB 7,617 m/s
  const P = [1.9e6, -3e5, 2.9e5], vAir = [7197, 0, 0];
  const v = inertialVelocity(vAir, P, START.lat);
  assert.ok(Math.abs(length(v) - 7617) < 80, `${length(v).toFixed(0)} m/s`);
});

test('V passes over the views that would show an empty sky: the Ring\'s from the Earth, the ground\'s from orbit', () => {
  const seen = (s) => ['chase', 'cockpit', 'from the Ring', 'from the ground', 'flyby'].filter((v) => worthSeeing(v, s));
  assert.deepEqual(seen({ alt: 3000, ringRange: 1.29e7 }), ['chase', 'cockpit', 'from the ground', 'flyby']);
  assert.deepEqual(seen({ alt: 5e5, ringRange: 650 }), ['chase', 'cockpit', 'from the Ring', 'flyby']);
  assert.deepEqual(seen({ alt: 3e5, ringRange: 6e5 }), ['chase', 'cockpit', 'flyby']);
  assert.ok(SEEN_FROM.high > 44000, 'the shocks of an ascent past Mach 2 are watched from the ground');
});

test('the eye that looks from the Ring stands clear of the way in to the port, whichever way the axis lies', () => {
  const R = [1000, -2000, 5e5], unit = (v) => v.map((x) => x / Math.hypot(...v));
  for (const axis of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.3, -0.8, 0.52], [0, 0, -1]].map(unit)) {
    const eye = eyeFromRing(R, axis, [0, 0, 1], HUB_PORT_M);
    const rel = eye.map((x, i) => x - R[i]), along = rel.reduce((n, x, i) => n + x * axis[i], 0), off = Math.hypot(...rel.map((x, i) => x - along * axis[i]));
    assert.ok(Math.abs(along + HUB_PORT_M + FROM_RING.ahead) < 1e-6, `${axis}: ahead of the port`);
    assert.ok(off > 45 && off < 90, `${axis}: ${off.toFixed(1)} m aside of the axis, the craft being 33 m long and coming in along it`);
  }
});
