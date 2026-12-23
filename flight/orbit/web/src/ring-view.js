// The Ring's drawing told what the core says of it: which world it is in, and, for the open one, the air by height,
// where the Earth is and where the craft is, all in the Ring's own frame, each frame. MIT.

import * as THREE from 'three';
import { airTable } from './ring-air.js';
import { RE } from './frames.js';

// The Ring's axes in the site frame, from the readouts: x its ref, y its axis, z their cross, as ring.js draws it.
export function ringAxes(s) {
  const x = [s.ringRefE, s.ringRefN, s.ringRefU], y = [s.ringAxE, s.ringAxN, s.ringAxU];
  return { x, y, z: [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]] };
}
const into = (A, v, out) => out.set(v[0] * A.x[0] + v[1] * A.x[1] + v[2] * A.x[2], v[0] * A.y[0] + v[1] * A.y[1] + v[2] * A.y[2], v[0] * A.z[0] + v[1] * A.z[1] + v[2] * A.z[2]);

export const ringView = {
  name: 'ringView',

  init(ctx) {
    this.earth = new THREE.Vector3();
    this.craft = { at: new THREE.Vector3(), nose: new THREE.Vector3(), wing: new THREE.Vector3() };
    this.world(ctx);
  },

  world(ctx) {
    const open = ctx.core.ringAir && ctx.core.ringAir.open > 0.5;
    if (open !== Boolean(ctx.ring.air)) ctx.ring.setOpen(open ? airTable(ctx.core) : null);
    return open;
  },

  update(ctx) {
    if (!this.world(ctx)) return;
    const s = ctx.s, A = ringAxes(s), R = [s.ringE, s.ringN, s.ringU];
    into(A, [-R[0], -R[1], -RE - R[2]], this.earth).normalize();
    const c = this.craft;
    into(A, [ctx.P[0] - R[0], ctx.P[1] - R[1], ctx.P[2] - R[2]], c.at);
    into(A, ctx.axes.fwd, c.nose);
    into(A, ctx.axes.right, c.wing);
    ctx.ring.setScene({ earth: this.earth, t: s.t, craft: c.at.length() < 12000 ? c : null });
  },
};
