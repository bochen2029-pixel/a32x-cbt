// sound-walk.js — a person inside the Ring, by ear: what they hear from where they stand, their own footsteps, the lifts,
// the ball, and the moments found from the walk's readouts (walk-core.js). Pure: no browser, no audio, nothing kept but
// what the caller hands back in. MIT.

import { RING } from './core.js';
import { WALK } from './walk-core.js';
import { surfaceAt, surfaceOn } from './walk-math.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const sat = (v) => clamp(v, 0, 1);
const num = (v) => (Number.isFinite(v) ? v : 0);

// ---- inside the Ring: what is heard where --------------------------------------------------------

// Where a sound comes from, for the walker's ear: a source at d (its place less the eye's, the Ring's frame)
// in the ear's own axes (x right, y up, z back), from the view's axes (walk-math.js viewAxes), unit length,
// into out; returns the distance.
export function toListener(dx, dy, dz, axes, out) {
  const r = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const x = dx * axes.right[0] + dy * axes.right[1] + dz * axes.right[2];
  const y = dx * axes.up[0] + dy * axes.up[1] + dz * axes.up[2];
  const z = -(dx * axes.fwd[0] + dy * axes.fwd[1] + dz * axes.fwd[2]);
  const len = Math.sqrt(x * x + y * y + z * z);
  if (len > 0 && Number.isFinite(len)) { out[0] = x / len; out[1] = y / len; out[2] = z / len; } else { out[0] = 0; out[1] = 0; out[2] = -1; }
  return Number.isFinite(r) ? r : 0;
}

// The canal: water 1.4 m under the floor in a channel down the band's middle, its banks at c = ±WALK.canal,
// decked over at each cross street and each spoke's plaza. A line of sound: from a line a sound spreads over
// a cylinder, so it falls as one over the square root of the distance, 3 dB each time that doubles, against
// a point's 6. Heard from the nearest open water, full at the bank's edge (the ear 3.1 m from the water) and
// muffled where a deck covers it. Into out: [gain 0..1, pan -1 left..1 right] for a walker at s, c facing
// heading (0 spinward, pi/2 toward +c; facing spinward, +c is on the right).
export const CANAL_EAR_M = 3.1;
export function canalHeard(s, c, heading, out) {
  const S = num(s), Cc = num(c), along = WALK.streets > 0 ? (2 * Math.PI * RING.floor) / WALK.streets : Infinity;
  const j = Math.floor(S / along + 0.5), ds = S - j * along, plaza = ((j % (WALK.streets / RING.spokes)) + WALK.streets / RING.spokes) % (WALK.streets / RING.spokes) === 0;
  const deck = plaza ? WALK.plazaDeck : WALK.street;
  const toOpen = Math.max(0, deck - Math.abs(ds));               // along the canal to where it is open
  const across = Math.max(0, Math.abs(Cc) - WALK.canal);
  const d = Math.sqrt(across * across + toOpen * toOpen + CANAL_EAR_M * CANAL_EAR_M);
  out[0] = Math.min(1, Math.sqrt(CANAL_EAR_M / d));
  // the open water is toward c = 0 across, and along to the deck's edge; as seen facing `heading`
  const ws = toOpen > 0 ? Math.sign(ds || 1) * toOpen : 0, wc = Math.abs(Cc) > WALK.canal ? -Math.sign(Cc) * across : 0;
  const h = num(heading), right = -ws * Math.sin(h) + wc * Math.cos(h), m = Math.hypot(ws, wc);
  out[1] = m > 1e-6 ? 0.75 * clamp(right / Math.max(m, CANAL_EAR_M), -1, 1) : 0;   // a line, heard from a broad arc
  return out;
}

// Footsteps. Walking is a pendulum: at one g the cadence rises as the speed to the 0.4, 1.87 steps a second at
// 1.4 m/s and 2.85 running at 4 (chosen to fit), and at a given Froude number (v² / g L) it goes as the
// square root of g, which together make it g to the 0.3: in the hub's three hundredths of a g a walk is a
// slow bound. A footfall is as hard as the weight's square root and the speed's.
export function cadence(speed, g) {
  return 1.87 * Math.pow(clamp(num(g), 0.005, 2), 0.3) * Math.pow(clamp(num(speed), 0.3, 8) / 1.4, 0.4);
}
export function stride(speed, g) { return Math.max(0.3, num(speed)) / cadence(speed, g); }
export function footfall(speed, g) {
  return Math.min(1.5, Math.sqrt(clamp(num(g), 0, 2)) * Math.sqrt(clamp(num(speed), 0.3, 8) / 1.4));
}

// What a foot meets: the floor's plan where it stands (walk-math.js surfaceAt, the plan the page paints and the
// walker walks on), the hub's grip floor, a car's floor. where: walk-core.js's WHERE. In the open world the land's own plan says
// (surfaceOn; place: what it has where the walker stands), and water, where there is any over the feet.
const UNDER = { water: 'paving', deck: 'deck', bank: 'paving', promenade: 'paving', street: 'tarmac', plaza: 'paving', lane: 'paving', wallpath: 'gravel', grass: 'grass' };
export const SURFACES = ['grass', 'paving', 'tarmac', 'gravel', 'deck', 'grip', 'car', 'water', 'rung'];
export function underfoot(where, s, c, o = null, place = null) {
  const w = Math.round(num(where));
  if (w === 0) return 'grip';
  if (w === 1) return 'car';
  if (o && num(o.open) > 0.5) return num(o.wading) > 0.04 ? 'water' : surfaceOn(o, place);
  return UNDER[surfaceAt(num(s), num(c))] || 'grass';
}

// The lifts. A car cruises at the speed that holds Coriolis's push on its riders to WALK.liftPush: v = a / 2 omega.
export const LIFT_CRUISE = WALK.liftPush / (2 * RING.spin);
const LIFT_STATE = { atHub: 0, down: 1, atFloor: 2, up: 3 };   // walk-core.js LIFT
// The walker's spoke's door, at the station where its car waits, from the walker: m, or Infinity when the doors
// are shut or at the other end. o: the walk's readouts.
export function doorDistance(o) {
  const where = Math.round(num(o.where)), state = Math.round(num(o.lift));
  if (where === 1) return state === LIFT_STATE.atHub || state === LIFT_STATE.atFloor ? WALK.car : Infinity;   // in the car, by its open door
  const at = where === 0 ? LIFT_STATE.atHub : LIFT_STATE.atFloor;
  if (state !== at) return Infinity;
  const R = where === 0 ? WALK.lobby : RING.floor, k = Math.round(num(o.spoke)), a = num(o.theta) - (2 * Math.PI * k) / RING.spokes;
  const along = R * (a - 2 * Math.PI * Math.round(a / (2 * Math.PI))), across = num(o.c) - (WALK.liftC + WALK.car);
  return Math.hypot(along, across);
}
// The wind where a lift's doors stand open, 0..1 by how near: a spoke's tube is a chimney 4.7 km tall, and the
// least difference of warmth between its air and the band's draws a draught through any door left open in it.
export function draughtAt(o) { const d = doorDistance(o); return sat((14 - d) / 12); }
// A car's motor, 0..1 by its load and how near the ear: aboard the moving car, or at its station, faint
// through the shaft. car: the speed of the car the ear rides in, 0..1.
export function liftHeard(o, out) {
  const where = Math.round(num(o.where)), state = Math.round(num(o.lift)), moving = state === LIFT_STATE.down || state === LIFT_STATE.up;
  const v = moving ? sat(Math.abs(num(o.liftV)) / LIFT_CRUISE) : 0;
  const near = where === 1 ? 1 : 0.15 * sat((40 - Math.hypot(num(o.c) - WALK.liftC, 0)) / 30);
  out[0] = sat(v * near + (moving && where === 1 ? 0.2 : 0));
  out[1] = where === 1 ? v : 0;
  return out;
}

// The walk's moments, found from its readouts: footsteps by the stride, a jump's landing, the ball's bounces, a
// car's doors and brakes, the hatch. Each step's time is given as a share of the frame (0 at its start, 1 at its
// end) so that steps fall where they belong between frames. None after a jump in time (a restart). o: the walk's readouts; place:
// what the open land has where the walker stands. On a ladder a foot or a hand meets a rung every RUNG_M; in water a step
// is as heavy as the water is deep.
export const WALK_EVENT_KEYS = ['steps', 'land', 'bounce', 'doors', 'brake', 'hatch'];
export const MAX_STEPS = 4, RUNG_M = 0.3;

export function newWalkEvents() {
  const e = { stepAt: new Float64Array(MAX_STEPS), stepSide: new Float64Array(MAX_STEPS), stepWeight: 0, surface: 'grass' };
  for (const k of WALK_EVENT_KEYS) e[k] = 0;
  return e;
}

export function newWalkMemory() {
  return { t: -1, walked: 0, climbed: 0, h: 0, side: 1, still: 0, jumps: 0, falls: 0, ball: 0, ballR: 0, ballV: 0, carR: 0, lift: -1, where: -1, aboard: 0, valid: 0 };
}

const ballFloor = (r) => (r > 0.5 * (RING.floor + RING.hub) ? RING.floor : r < WALK.lobby + 5 ? WALK.lobby : NaN);

export function detectWalk(mem, o, out, place = null) {
  for (const k of WALK_EVENT_KEYS) out[k] = 0;
  const t = num(o.t), dt = t - mem.t, live = mem.valid && dt > 0 && dt <= 1.0;
  const g = num(o.g), speed = num(o.speed), ground = num(o.ground) > 0.5, where = Math.round(num(o.where)), lift = Math.round(num(o.lift));
  const climbing = num(o.climbing) > 0.5, h = num(o.h);
  if (live && climbing) {   // rungs, a hand and a foot by turns
    mem.climbed += Math.min(1.5, Math.abs(h - mem.h));
    for (let k = 0; mem.climbed >= RUNG_M && k < MAX_STEPS; k++) {
      mem.climbed -= RUNG_M;
      mem.side = -mem.side;
      out.stepAt[k] = sat(1 - mem.climbed / Math.max(1e-6, Math.abs(h - mem.h)));
      out.stepSide[k] = 0.6 * mem.side;
      out.steps = k + 1;
    }
    out.stepWeight = 0.75;
    out.surface = 'rung';
  } else if (live && ground && speed > 0.25) {   // footsteps: one each stride walked on the ground
    const len = stride(speed, g);
    let walked = mem.walked + speed * dt, k = 0;
    while (walked >= len && k < MAX_STEPS) {
      walked -= len;
      out.stepAt[k] = sat(1 - walked / (speed * dt));
      mem.side = -mem.side;
      out.stepSide[k] = mem.side;
      k++;
    }
    if (k === MAX_STEPS) walked = 0;
    mem.walked = walked;
    mem.still = 0;
    out.steps = k;
    out.stepWeight = Math.min(1.6, footfall(speed, g) + 0.6 * Math.max(0, num(o.wading)));
    out.surface = underfoot(where, o.s, o.c, o, place);
  } else if (live) {
    mem.still += dt;
    if (mem.still > 0.3 || !ground) mem.walked = 0.6 * stride(1.4, g);   // the first step of the next walk comes soon
  }
  const r = Math.hypot(num(o.ballX), num(o.ballZ)), floor = ballFloor(r);
  const carR = num(o[`carR${Math.round(num(o.spoke))}`]);
  if (live) {
    if (num(o.jumps) > mem.jumps) {   // landed: as hard as the fall, v = sqrt(2 a h)
      out.land = sat(Math.sqrt(2 * Math.max(0, num(o.centrifugal)) * Math.max(0, num(o.jumpRise))) / 4.43) * 1.3;
      out.surface = underfoot(where, o.s, o.c, o, place);
    }
    // the ball: its speed outward to its floor, from where it was; a bounce where that turns back. A ball just
    // let go (none before, or one somewhere else) starts afresh.
    // The step it meets the floor in ends on the floor, so its speed then is only part of the fall's: the
    // impact is the fastest it fell before it turned back.
    const fresh = mem.ball === 0 || Math.abs(r - mem.ballR) > 30 * dt + 1;
    if (Math.round(num(o.ball)) !== 0 && !fresh) {
      const v = (r - mem.ballR) / dt, carV = Number.isFinite(floor) ? 0 : (carR - mem.carR) / dt, rel = v - carV;
      if (rel > 0) mem.ballV = Math.max(mem.ballV, rel);
      if (mem.ballV > 0.4 && rel < 0.5 * mem.ballV) { out.bounce = sat(mem.ballV / 8); mem.ballV = 0; }   // met the floor and turned back
    } else mem.ballV = 0;
    if (lift !== mem.lift && mem.lift >= 0 && where === mem.where) {
      const moving = (x) => x === LIFT_STATE.down || x === LIFT_STATE.up;
      if (moving(mem.lift) && !moving(lift)) { out.doors = 1; out.brake = 1; }        // arrived: the brakes set, the doors open
      else if (!moving(mem.lift) && moving(lift)) { out.doors = -1; out.brake = -1; } // the doors shut, the brakes let go
    }
    if (!mem.aboard && num(o.aboard) > 0.5) out.hatch = 1;
  }
  mem.h = h;
  mem.t = t; mem.jumps = num(o.jumps); mem.falls = num(o.ballFalls); mem.ball = Math.round(num(o.ball)); mem.ballR = r; mem.carR = carR; mem.lift = lift; mem.where = where;
  mem.aboard = num(o.aboard) > 0.5 ? 1 : 0; mem.valid = 1;
  return out;
}

// One's own breath, and the heart under it, by how much breath is left (the walk's `breath`, 1 to 0): how many a minute of each, and
// how hard, 0..1. None in good air. (The rates are a climber's, chosen.)
export function winded(breath, out) {
  const w = sat(1 - (Number.isFinite(breath) ? breath : 1));
  out.hard = w > 0.03 ? 0.25 + 0.75 * w : 0;
  out.breaths = 17 + 25 * w;
  out.beats = 76 + 78 * w;
  return out;
}
