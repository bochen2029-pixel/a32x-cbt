// What the view works out from the core's readouts, without a browser: where the eye may go, and which
// way the craft is going as the PROGRADE hold reckons it. The tests read it. MIT.

import { RE, WE, add, cross, heightOf, scale } from './frames.js';

// The chase camera's eye, kept at least `min` m above the sphere: lifted along up (the site frame's
// vertical at the craft) when the drag has swung it under the ground, where the Earth's shader would
// see only sky and the field would be hidden.
export function keepAbove(eye, up, min = 1.5) {
  const h = heightOf(eye);
  return h < min ? add(eye, scale(up, min - h)) : eye;
}

// The velocity in space, from the velocity through the air (site frame, m/s) at site-frame point P: the
// air turns with the Earth, so the Earth's turn at P is added. lat0: the site's latitude, degrees, which
// sets where the Earth's axis lies in the site frame (east 0, north cos, up sin).
export function inertialVelocity(vAir, P, lat0) {
  const la = (lat0 * Math.PI) / 180;
  const omega = [0, WE * Math.cos(la), WE * Math.sin(la)];
  return add(vAir, cross(omega, [P[0], P[1], P[2] + RE]));
}

// Below this dynamic pressure the craft flies by rates and holds, and PROGRADE means the velocity in
// space; the core's air law hands over between 200 and 400 Pa.
export const AIR_LAW_PA = 400;

// Whether a view has the craft in it from where it is: V passes over the others, which show an empty sky with the craft
// thousands of kilometres off (a play-test's: from the hub, V to a Texan sky with nothing in it). From the Ring, while the craft
// is near enough to be more than a point; from the ground, while it is over it in or near the air.
export const SEEN_FROM = { ring: 2e5, high: 1.2e5 };   // m: from the Ring to the craft; the craft's height
export function worthSeeing(view, s) {
  if (view === 'from the Ring') return s.ringRange < SEEN_FROM.ring;
  if (view === 'from the ground') return s.alt < SEEN_FROM.high && s.ringRange >= SEEN_FROM.ring;
  return true;
}

// The eye that looks from the Ring: ahead of the hub's port, and aside of the way in, which the craft comes along: on it, the
// craft flew through the eye, and the last hundred metres of a docking were its engines' insides. R: the Ring's middle; axis: its
// axis, unit, the port at -port along it; up: the way up at the Ring, unit; all site frame.
export const FROM_RING = { ahead: 120, aside: 62, above: 18 };
export function eyeFromRing(R, axis, up, port) {
  const cross = [axis[1] * up[2] - axis[2] * up[1], axis[2] * up[0] - axis[0] * up[2], axis[0] * up[1] - axis[1] * up[0]];
  const n = Math.hypot(...cross), side = n > 0.05 ? cross.map((x) => x / n) : null;
  // the axis along the vertical has no level side: any way square to it will do
  const s = side || (Math.abs(axis[0]) < 0.9 ? [0, axis[2], -axis[1]].map((x) => x / Math.hypot(axis[2], axis[1])) : [axis[2], 0, -axis[0]].map((x) => x / Math.hypot(axis[2], axis[0])));
  const top = [s[1] * axis[2] - s[2] * axis[1], s[2] * axis[0] - s[0] * axis[2], s[0] * axis[1] - s[1] * axis[0]];
  return R.map((x, i) => x - axis[i] * (port + FROM_RING.ahead) + s[i] * FROM_RING.aside + top[i] * FROM_RING.above);
}
