// eye.js — the eye going over from one place and way of looking to another, without a browser: a feature that places the
// eye (features.js, pose) glides there from the page's own, or from another feature's, and back. MIT.

import { add, cross, dot, length, scale, sub, unit } from './frames.js';

// The way a pose looks, and its up, square to it.
function facing({ eye, target, up }) {
  const f = unit(sub(target, eye)), r = cross(f, up);
  const right = length(r) > 1e-9 ? unit(r) : unit(cross(f, Math.abs(f[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));   // looking straight up its up: any side will do
  return [f, right, cross(right, f)];
}

// v turned by angle about the unit axis.
const turned = (v, axis, angle) => add(add(scale(v, Math.cos(angle)), scale(cross(axis, v), Math.sin(angle))), scale(axis, dot(axis, v) * (1 - Math.cos(angle))));

// share of the way from a to b, 0 to 1, each { eye, target, up }: the eye on the line between them, and the way it looks
// turned with its up about the one axis that takes the one to the other. The two ups cannot be averaged: over the Ring's
// deck the Earth's, by which the page's own eye stands, and the wheel's may be opposite. One view's own lens (fov) is
// its feature's to go over to.
export function between(a, b, share) {
  if (share <= 0) return a;
  if (share >= 1) return b;
  const A = facing(a), B = facing(b), eye = add(a.eye, scale(sub(b.eye, a.eye), share));
  const m = (i, j) => B[0][i] * A[0][j] + B[1][i] * A[1][j] + B[2][i] * A[2][j];   // the matrix that takes A's to B's
  // its axis and angle by way of the quaternion, from whichever of its parts is the largest
  const q = [1 + m(0, 0) + m(1, 1) + m(2, 2), 1 + m(0, 0) - m(1, 1) - m(2, 2), 1 - m(0, 0) + m(1, 1) - m(2, 2), 1 - m(0, 0) - m(1, 1) + m(2, 2)], k = q.indexOf(Math.max(...q));
  const x = m(2, 1) - m(1, 2), y = m(0, 2) - m(2, 0), z = m(1, 0) - m(0, 1), xy = m(0, 1) + m(1, 0), xz = m(0, 2) + m(2, 0), yz = m(1, 2) + m(2, 1);
  let [w, ...v] = [[q[0], x, y, z], [x, q[1], xy, xz], [y, xy, q[2], yz], [z, xz, yz, q[3]]][k];
  if (w < 0) { w = -w; v = scale(v, -1); }
  const n = length(v), angle = 2 * Math.atan2(n, w) * share, axis = n > 1e-12 ? scale(v, 1 / n) : [0, 0, 1];
  return { eye, target: add(eye, scale(turned(A[0], axis, angle), 100)), up: turned(A[2], axis, angle) };
}
