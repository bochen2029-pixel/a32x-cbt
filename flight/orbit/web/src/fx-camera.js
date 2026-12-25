// The camera as something with a little weight, without a browser: how the chase camera is left behind when the craft
// surges and swings back, how rough the ride is and what jolts it, and the flyby: a camera that lets the craft come up,
// go by close and draw away, and then is somewhere ahead again. All of it from the readouts, by the flight's clock and
// from seeds. fx.js places the eye by it. MIT.

import { add, cross, length, scale, sub, unit } from './frames.js';
import { clamp, smooth } from './craft-mesh.js';
import { seeded } from './fx-math.js';

// The chase camera's place is held to the craft by a spring damped just enough not to swing past (critically). What
// pulls on it is how the craft's own acceleration has changed of late: a throttle opened leaves it a metre or two
// behind, and it gathers itself up again. Chosen: how stiff, how far, how soon it takes a steady pull for granted.
export const WEIGHT = { stiff: 5.5, give: 0.11, most: 5, settle: 1.6 };   // rad/s, m for each m/s2, m, s

export class Weight {
  constructor() { this.clear(); }
  clear() { this.t = null; this.p = null; this.v = null; this.used = null; this.x = [0, 0, 0]; this.u = [0, 0, 0]; }

  // t: the flight's time; p: where the craft is (m, doubles, any frame that keeps still). Returns how far the camera
  // stands from its place, m. A jump of either clears it.
  step(t, p) {
    const dt = this.t === null ? 0 : t - this.t, far = this.p ? length(sub(p, this.p)) : 0;
    if (this.t !== null && dt === 0) return this.x;
    if (this.t === null || dt < 0 || dt > 0.3 || far > 9000 * dt + 1) { this.clear(); this.t = t; this.p = [...p]; return this.x; }
    const v = scale(sub(p, this.p), 1 / dt), pull = this.v ? scale(sub(v, this.v), 1 / dt) : null;
    this.t = t; this.p = [...p]; this.v = v;
    if (!pull) return this.x;
    this.used ??= [...pull];
    const k = Math.exp(-dt / WEIGHT.settle), was = this.used;
    this.used = was.map((a, i) => pull[i] + (a - pull[i]) * k);         // what it has got used to
    let to = scale(sub(pull, this.used), -WEIGHT.give);
    const n = length(to);
    if (n > WEIGHT.most) to = scale(to, WEIGHT.most / n);
    // the spring, worked out for the whole step at once, so that it is the same at any frame rate
    const w = WEIGHT.stiff, e = Math.exp(-w * dt);
    for (let i = 0; i < 3; i++) {
      const a = this.x[i] - to[i], b = this.u[i] + w * a;
      this.x[i] = to[i] + (a + b * dt) * e;
      this.u[i] = (b - w * (a + b * dt)) * e;
    }
    return this.x;
  }
}

// How rough the ride is, as the jolting a body in the seat feels, g (root mean square): the wheels on the concrete, the
// drive at full thrust in thick air, a wing flown past its stall, an entry at its fiercest. Chosen to the size of what
// pilots call light and moderate: 0.02 to 0.2 g. The sound barrier's own buffet is boom-view.js's.
export function roughness({ rolling = 0, throttle = 0, dense = 0, attack = 0, qbar = 0, fire = 0 }) {
  return Math.hypot(0.045 * smooth(4, 75, rolling), 0.020 * throttle * Math.sqrt(clamp(dense, 0, 1)), 0.17 * smooth(18, 42, Math.abs(attack)) * smooth(800, 12000, qbar), 0.060 * fire);
}
// A touchdown's jolt, g, by how fast it sank: a soft one at half a metre a second is a nudge, three a blow.
export const jolt = (sink) => clamp(0.30 * Math.max(0, sink), 0, 1.6);

// The flyby. Each pass is a straight line past the craft in a frame that goes along with it: from ahead, by the seeded
// side, height and distance, to behind. It goes by no faster than the eye can follow, however fast the craft flies.
export const FLYBY = { ahead: 210, behind: 250, slow: 9, fast: 85 };

export class Flyby {
  constructor(seed = 11) { this.seed = seed; this.pass = 0; this.along = FLYBY.ahead; }

  // dt: s to move on by; dir: the way the craft goes; up; speed: m/s; clear: the least height over the ground the eye may
  // have, as (point) -> point; wide: the wheel's setting, 1 as it comes. Returns { eye, fov } from the craft's place.
  step(dt, { P, dir, up, speed, wide = 1, clear = (p) => p }) {
    const rate = clamp(speed, FLYBY.slow, FLYBY.fast) * (0.55 + 0.45 * smooth(10, 90, Math.abs(this.along)));   // it lingers as the craft goes by
    this.along -= rate * dt;
    if (this.along < -FLYBY.behind) { this.pass++; this.along = FLYBY.ahead; }
    const k = this.pass, side = (k % 2 ? 1 : -1), miss = (24 + 26 * seeded(k, this.seed)) * wide, high = -5 + 17 * seeded(k, this.seed + 1);
    const d = unit(dir), right = length(cross(d, up)) > 0.05 ? unit(cross(d, up)) : unit(cross(d, [1, 0, 0])), above = cross(right, d);
    const eye = clear(add(P, add(scale(d, this.along), add(scale(right, side * miss), scale(above, high)))));
    const far = length(sub(eye, P));
    return { eye, fov: clamp((2 * Math.atan(31 / far) * 180) / Math.PI, 9, 64) };   // a lens that keeps the craft about half the picture
  }
}
