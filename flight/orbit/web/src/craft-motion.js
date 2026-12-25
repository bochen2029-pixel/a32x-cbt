// How the craft's parts move: from the core's readouts to where every actuator is. The core says what is asked (the gear
// down, a share of the control, the swivel's angle); a leg takes seconds to swing, an elevon a tenth of one, a wheel
// goes on spinning after it has left the ground. All of it goes by the flight's own clock, so it is the same at any
// frame rate, stands still when the flight does, and jumps to where it should be when the flight jumps. No three.js
// here; the tests read it. MIT.

import { clamp } from './craft-mesh.js';
import { GEAR, GROUND, REST } from './craft-shape.js';

// The readouts of orbit_craft.h, in its order (a test holds the two equal).
export const CRAFT_OUT = ['turnX', 'turnY', 'turnZ', 'pushX', 'pushY', 'pushZ', 'brake', 'steer'];

// Chosen: how long each thing takes from end to end, s, and how far it goes.
export const TIMES = { gear: 2.8, surface: 0.10, jet: 1.1, probe: 3.2, gimbal: 0.08 };
export const THROW = { elevon: (24 * Math.PI) / 180, aileron: (16 * Math.PI) / 180, rudder: (22 * Math.PI) / 180, gimbal: (8 * Math.PI) / 180 };
const JUMP = 5;   // s of flight in one frame past which nothing is followed, only set

const toward = (x, to, step) => (Math.abs(to - x) <= step ? to : x + Math.sign(to - x) * step);
const ease = (x, to, dt, tau) => to + (x - to) * Math.exp(-dt / tau);

// How far a contact point is pressed into a floor, m: height, of the centre of mass over it; up, the floor's up in
// the craft's axes (x forward, y up, z right). The leg takes it up by as much.
export function pressed(leg, height, up) {
  const h = height + up[0] * leg.x + up[1] * GROUND + up[2] * leg.z;
  return clamp(-h / Math.max(0.5, up[1]), 0, 0.42);
}

export class Motion {
  constructor() {
    this.state = { ...REST, compress: [0, 0, 0], spin: [0, 0, 0], elevon: [0, 0, 0, 0], rudder: [0, 0] };
    this.rate = [0, 0, 0];   // the wheels', rad/s, + rolling forward
    this.heat = [0, 0];      // the brakes', 0 to 1, left and right
    this.t = null;
  }

  // i: { t, gear, alpha, qbar, onFloor, height, up, speed, throttle, swivel, gimbalPitch, gimbalYaw, gimbalRoll (rad, or null for
  // the share of the turn), turnX, turnY, turnZ, brake, steer (rad), probe }. Returns the pose's state (craft-shape.js, REST).
  step(i) {
    const s = this.state, first = this.t === null, dt = first ? 0 : i.t - this.t, set = first || dt < -1e-6 || dt > JUMP;
    this.t = i.t;
    const d = set ? 0 : Math.max(0, dt);
    s.gear = set ? i.gear : toward(s.gear, i.gear, d / TIMES.gear);
    s.probe = set ? i.probe : toward(s.probe, i.probe, d / TIMES.probe);
    const jet = Math.sin(i.swivel) > 0.05 ? 1 : 0;
    s.jet = set ? jet : toward(s.jet, jet, d / TIMES.jet);
    s.swivel = i.swivel;

    // The surfaces: the share of the control the step used, over the droop a stable craft holds its attack with. In air
    // too thin to push on they lie faired.
    const live = clamp((i.qbar - 20) / 200, 0, 1), trim = clamp(-1.2 * ((i.alpha * Math.PI) / 180), -0.6, 0.6);
    const pitch = live * clamp(-i.turnY + trim, -1, 1) * THROW.elevon, roll = live * i.turnX * THROW.aileron, yaw = live * i.turnZ * THROW.rudder;
    const go = (x, to) => (set ? to : ease(x, to, d, TIMES.surface));
    // + is the trailing edge down: nose up takes both up; the right wing down takes the right ones up, the left ones down
    const want = [pitch + roll, pitch + 0.45 * roll, pitch - 0.45 * roll, pitch - roll];
    for (let k = 0; k < 4; k++) s.elevon[k] = go(s.elevon[k], want[k]);
    s.rudder[0] = go(s.rudder[0], yaw);
    s.rudder[1] = go(s.rudder[1], yaw);
    const drive = i.throttle > 0.02 && !i.onFloor ? 1 : 0;
    s.gimbalPitch = set ? 0 : ease(s.gimbalPitch, i.gimbalPitch ?? drive * i.turnY * THROW.gimbal, d, TIMES.gimbal);
    s.gimbalYaw = set ? 0 : ease(s.gimbalYaw, i.gimbalYaw ?? drive * i.turnZ * THROW.gimbal, d, TIMES.gimbal);
    s.gimbalRoll = set ? 0 : ease(s.gimbalRoll, i.gimbalRoll ?? 0, d, TIMES.gimbal);

    // The legs and the wheels: pressed as the floor presses them, turning with it while they touch it.
    s.steer = -i.steer;
    GEAR.forEach((g, k) => {
      s.compress[k] = i.height === null || s.gear < 1 ? 0 : pressed(g, i.height, i.up);
      const on = s.compress[k] > 0;
      this.rate[k] = on ? i.speed / g.wheel : set ? 0 : ease(this.rate[k], 0, d, i.gear > 0.5 ? 9 : 0.5);   // brought to rest before they are stowed
      s.spin[k] = (s.spin[k] - this.rate[k] * d) % (Math.PI * 2);
    });
    // The brakes: what they take from the craft's motion heats them, the air cools them. A stop from 80 m/s at full
    // brake brings them to a dull red (0.8); a minute and a half cools them by a factor e.
    for (let k = 0; k < 2; k++) {
      const work = s.compress[k + 1] > 0 ? i.brake * Math.abs(i.speed) : 0;
      this.heat[k] = set ? 0 : clamp(ease(this.heat[k], 0, d, 90) + work * d * 1.35e-3, 0, 1);
    }
    return s;
  }
}
