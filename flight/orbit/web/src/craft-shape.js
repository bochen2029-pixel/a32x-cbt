// The spaceplane's shape, as plain numbers: a slender double-delta lifting body, 34 m from its nose to the
// drive's mouths and 18 m across, in its own frame (x forward, y up, z to the right wing, the centre of mass
// at the origin). A flat belly, a chine that runs from the nose into a long strake and breaks at a crank into
// the outer wing; over it a waisted body with a spine, a canopy standing proud of it, and a hump over each of
// the drive's two ducts, with two canted fins outboard of them. The top and the underside are heights over
// the plan; the leading edge is a strip of its own round them. What moves is a list of bones and their poses.
// craft-parts.js makes the surfaces, craft.js draws them; the tests read this. No three.js here. MIT.
//
// What the core fixes, and a test holds: the gear's contact points (internal.h, GEAR) and the hard points
// (deck.cpp, HARD): the probe's head, the nose, the canopy, the belly, the back, the ducts' lips, the
// wingtips and leading edges, the fins' tips. The rest is chosen, for the look of it.

import { clamp, curve, lerp, moved, shift, smax, smin, smooth, still, times, turn, turned, unit3 } from './craft-mesh.js';

export const NOSE = 16, TAIL = -15.5;             // m, the skin's ends; the ducts reach 2.8 m past the tail
export const SPAN = 18;                           // m, wingtip to wingtip
export const BELLY = -1.0;                        // m, the flat underside, below the centreline

// The gear's wheels touch where the core's contact points are: body (10, 0, 3) and (-3, +-3.5, 3) with x
// forward and z down; here x forward, y up, z right.
export const GEAR = [
  { x: 10, z: 0, wheel: 0.45, trunnion: -0.42 },
  { x: -3, z: -3.5, wheel: 0.55, trunnion: -0.47 },
  { x: -3, z: 3.5, wheel: 0.55, trunnion: -0.47 },
];
export const GROUND = -3;                         // m: where the wheels touch, below the centre of mass

// The drive's two ducts: each an elbow of five ball joints and a petalled nozzle. Straight, the mouth is aft;
// each joint turned a fifth of the swivel, the nozzle points straight down, its mouth 0.8 m over the ground.
export const DUCT = { joints: 5, at: -15.65, step: 0.32, ball: 1.0 };
export const ENGINES = [{ y: 0.05, z: -1.35 }, { y: 0.05, z: 1.35 }];
export const BELL = { throat: 0.42, exit: 1.0, length: 1.37, at: DUCT.at - (DUCT.joints - 1) * DUCT.step };   // m; at: the last joint, the nozzle's root
export const MOUTH = BELL.at - BELL.length;       // m: the mouths' x with the drive aft
export const LENGTH = NOSE - MOUTH;               // m, nose to the mouths: 34.3
export const PROBE = 18;                          // m: the probe's head, on the x axis (orbit_dock.h, OC_DOCK_PROBE_M)

export const HINGE = -13.4;                       // m: the elevons' hinge line
export const CRANK = -2.5;                        // m: where the strake breaks into the outer wing

// ---- the plan ---------------------------------------------------------------------------------------

// The leading edge: the half-span at x. A round nose, the strake at 77 degrees of sweep from x = 9.5, the
// crank, the outer wing at 66 degrees, and a tip cut along the flow.
export function halfSpan(x) {
  if (x >= NOSE) return 0;
  if (x >= 9.5) return 1.95 * Math.pow((NOSE - x) / (NOSE - 9.5), 0.62);
  const strake = 1.95 + 0.229 * (9.5 - x), outer = 4.7 + 0.4526 * (CRANK - x);
  return smin(smax(strake, outer, 0.5), SPAN / 2, 0.55);
}

// The leading edge's own strip, carbon: how far in from the edge it runs, m.
export function inset(x) {
  return Math.min(0.16 + 0.26 * smooth(13, 1, x), 0.6 * halfSpan(x));
}
export const innerSpan = (x) => halfSpan(x) - inset(x);

// The trailing edge's x at half-span |z|, over the elevons.
export const trailing = (az) => -15.35 + 0.07 * (Math.max(2.6, az) - 2.6);

// The strip's inner edge's x at half-span |z|: innerSpan the other way round, from a table.
const INV = (() => {
  const t = [];
  for (let x = NOSE; x >= -13.2; x -= 0.05) t.push([innerSpan(x), x]);
  return t;
})();
function innerEdge(az) {
  let lo = 0, hi = INV.length - 1;
  if (az >= INV[hi][0]) return INV[hi][1];
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (INV[m][0] <= az) lo = m; else hi = m; }
  const [a, xa] = INV[lo], [b, xb] = INV[hi];
  return b > a ? lerp(xa, xb, (az - a) / (b - a)) : xa;
}

// ---- the profiles -----------------------------------------------------------------------------------

const TE = -0.66;                                 // m: the trailing edge's height
const edgeY = (x) => -0.6 + 0.3 * Math.pow(Math.max(0, (x - 8) / 8), 1.6);          // the leading edge's height
const edgeHalf = (x) => Math.min(0.115 - 0.04 * smooth(-9, -13, x), 0.35 * halfSpan(x));   // and its half depth
const spineLow = curve([[12.7, 0.97], [12, 1.11], [10, 1.40], [8, 1.64], [5, 1.84], [1, 1.98], [-3, 2.0], [-7, 1.86], [-10, 1.56], [-13, 1.14], [-15.5, 0.80]]);
const spine = (x) => (x > 12.7 ? -0.3 + 1.27 * Math.pow(Math.max(0, (NOSE - x) / 3.3), 0.62) : spineLow(x));   // the body's top, the canopy apart
const bodyLow = curve([[9.5, innerSpan(9.5)], [7, 1.88], [3, 1.97], [-1, 1.93], [-5, 2.02], [-9, 2.26], [-12, 2.47], [-15.5, 2.66]]);
const canopyTop = curve([[12.95, 0.78], [12.5, 1.05], [12, 1.33], [11.5, 1.56], [11, 1.71], [10.4, 1.79], [9.6, 1.80], [8.8, 1.74], [8, 1.60], [7.4, 1.4]]);
const canopyHalf = curve([[12.95, 0.5], [12.5, 0.8], [12, 0.98], [11.3, 1.1], [10.4, 1.14], [9, 1.1], [8, 0.98], [7.4, 0.85]]);
const humpHeight = curve([[-5, 0], [-8, 0.45], [-10, 0.95], [-12, 1.5], [-14, 1.84], [-15.5, 1.92]]);
const bellyLine = (x) => BELLY + 0.7 * Math.pow(Math.max(0, (x - 8) / 8), 2.2) + 0.07 * smooth(-12.5, TAIL, x);
const wingDepth = (az) => 0.62 - 0.3 * smooth(1.5, 4.7, az) - 0.2 * smooth(4.7, 9, az);

// The body's half-width at x, where its flank meets the wing.
export function fuselageWidth(x) {
  if (x >= NOSE) return 0;
  return x >= 9.5 ? innerSpan(x) : bodyLow(Math.max(x, TAIL));
}

const arch = (u, n, m) => (u >= 1 ? 0 : Math.pow(1 - Math.pow(u, n), 1 / m));   // a rounded arch over u from 0 to 1

function wingTop(x, az) {
  const le = innerEdge(az), xt = trailing(az), t = clamp((le - x) / Math.max(0.5, le - xt), 0, 1);
  const f = t < 0.4 ? 1 - (1 - t / 0.4) ** 2 : 1 - Math.pow((t - 0.4) / 0.6, 1.8);
  return lerp(edgeY(x) + edgeHalf(x), TE + 0.03, t) + wingDepth(az) * f;
}

// The canopy's own top at (x, z): it goes on down outside its half-width, so that where it passes under the body
// is a clean line.
function canopyY(x, az) {
  const w = canopyHalf(x), u = az / w;
  return u >= 1 ? 0.55 - 4 * (az - w) : 0.55 + (canopyTop(x) - 0.55) * arch(u, 3, 2.2);
}
function bodyY(x, az) {
  const low = edgeY(x) + edgeHalf(x), w = fuselageWidth(x), u = w > 0 ? az / w : 1;
  return u >= 1 ? low - 3 * (az - w) : low + (spine(x) - low) * arch(u, lerp(2.5, 2.1, smooth(3, 14, x)), lerp(1.95, 1.75, smooth(3, 14, x)));
}
// How far the canopy stands over the body round it at (x, z), m; negative where it is under the skin.
export function canopyProud(x, z) { return canopyY(x, Math.abs(z)) - bodyY(x, Math.abs(z)); }
// How far out on the wing (x, z) is from the body's foot, m; negative on the body.
export function wingOut(x, z) { return Math.abs(z) - fuselageWidth(x) - 0.02 - 0.5 * smooth(-7, -10, x); }

// The top of the craft at (x, z).
export function topY(x, z) {
  const az = Math.min(Math.abs(z), innerSpan(x)), edge = clamp((innerSpan(x) - az) / 0.5, 0, 1);   // no rounding where the strip begins
  const wing = wingTop(x, az);
  let y = smax(bodyY(x, az), wing, 0.42 * edge);
  if (x < -5) { const u = Math.abs(az - 1.35) / (az > 1.35 ? 1.12 : 1.3); y = smax(y, -0.55 + humpHeight(x) * arch(Math.min(1, u), az > 1.35 ? 1.8 : 2.4, az > 1.35 ? 1.35 : 1.8) - 3 * Math.max(0, u - 1), 0.5 * edge * smooth(-5, -9, x)); }
  if (x < 12.95 && x > 7.4) y = smax(y, canopyY(x, az), 0.06);
  return y;
}

// The underside at (x, z): flat, rounded up to the strip, rising aft to the trailing edge outboard of the ducts.
export function lowY(x, z) {
  const si = innerSpan(x), az = Math.min(Math.abs(z), si), edge = edgeY(x) - edgeHalf(x);
  const g = 1 - Math.pow(1 - clamp((si - az) / Math.min(1.7, 0.75 * si + 1e-6), 0, 1), 2.2);
  const flat = bellyLine(x) + 0.2 * smooth(3.2, 8.8, az);
  return lerp(lerp(edge, flat, g), TE - 0.03, smooth(-8.5, -15.1, x) * smooth(2.3, 3.1, az));
}

// The underside and the top at (x, z): { bottom, top } in m, y up.
export function surfaces(x, z) { return { bottom: lowY(x, z), top: topY(x, z) }; }

// The section at x for whoever shapes things round the body by it: half-width, height above and depth below
// the centreline.
export function section(x) {
  const h = surfaces(x, 0);
  return { w: fuselageWidth(x), top: Math.max(0, h.top), bottom: Math.max(0, -h.bottom), drop: 0 };
}

// The strip round the leading edge at (x, a): a from 0, its upper edge, round the nose to pi, its lower one.
export function edgeAt(x, a) {
  const si = innerSpan(x), t = topY(x, si), b = lowY(x, si), s = Math.sin(a);
  return [x, (t + b) / 2 + ((t - b) / 2) * Math.cos(a), si + inset(x) * s];
}

// ---- the fins ---------------------------------------------------------------------------------------
// Two, canted out 24 degrees, in their own axes: c the chord's fraction from the leading edge, h the span's.

const CANT = (24 * Math.PI) / 180;
export const FIN = { foot: [0.6, 1.95], height: 4.93, cant: CANT, hinge: 0.7, rudder: [0.15, 0.86] };   // foot: y, z of the root's line
export const finLeading = (h) => lerp(-6.9, -13.5, h) + 2.3 * Math.pow(clamp(1 - h / 0.42, 0, 1), 2.6);
export const finTrailing = (h) => lerp(-15.4, -16.2, h);
const finHalf = (c, h) => (lerp(0.36, 0.13, h) / 2) * (c < 0.35 ? Math.pow(Math.sin((Math.PI / 2) * (c / 0.35)), 0.8) : 1 - 0.86 * Math.pow((c - 0.35) / 0.65, 1.5));

// A point of the right fin: side 1 its outboard face, -1 its inboard one, 0 its middle.
export function finAt(c, h, side = 0) {
  const up = [Math.cos(CANT), Math.sin(CANT)], out = [-Math.sin(CANT), Math.cos(CANT)], t = side * finHalf(c, h), s = h * FIN.height;
  return [lerp(finLeading(h), finTrailing(h), c), FIN.foot[0] + up[0] * s + out[0] * t, FIN.foot[1] + up[1] * s + out[1] * t];
}
export function finRoot() { return topY(-11.5, 2.2) - 0.12; }

// ---- lights and thrusters ---------------------------------------------------------------------------

// Lights: red on the left wingtip, green on the right, a white one aft; a white strobe on each fin's tip; a
// red beacon on the back and one under the belly.
export function navLights() {
  const tip = [-12.75, edgeAt(-12.75, Math.PI / 2)[1] + 0.02, SPAN / 2 + 0.02], fin = finAt(0.55, 1);
  return [
    { p: [tip[0], tip[1], -tip[2]], c: [9, 0.6, 0.35], blink: null },
    { p: tip, c: [0.4, 8, 1.8], blink: null },
    { p: [fin[0], fin[1] + 0.1, -fin[2]], c: [12, 12, 12], blink: [1.2, 0.0, 0.06] },
    { p: [fin[0], fin[1] + 0.1, fin[2]], c: [12, 12, 12], blink: [1.2, 0.0, 0.06] },
    { p: [TAIL - 0.12, 0.72, 0], c: [6, 6, 6], blink: null },
    { p: [3.2, topY(3.2, 0) + 0.16, 0], c: [10, 0.5, 0.3], blink: [1.0, 0.25, 0.15] },
    { p: [2, BELLY - 0.12, 0], c: [10, 0.5, 0.3], blink: [1.0, 0.75, 0.15] },
  ];
}

// The landing lights: two lamps on the nose leg, one in the root of each strake.
export const LAMPS = [
  { p: [10.16, -1.62, -0.24], leg: true }, { p: [10.16, -1.62, 0.24], leg: true },
  { p: [7.2, -0.6, -2.42], leg: false }, { p: [7.2, -0.6, 2.42], leg: false },
];

// The small thrusters' ports: place and the way each fires, four clusters, two at the nose and two at the
// tail. What each does to the craft is the other way: a push along -d at p.
export function thrusters() {
  const out = [];
  for (const s of [-1, 1]) {
    const at = (x, z, d) => out.push({ p: [x, topY(x, z), s * z], d: unit3([d[0], d[1], s * d[2]]) });
    at(13.05, 0.40, [0, 1, 0.12]);                 // up, at the nose
    at(13.75, 0.72, [0, 0.25, 1]);                 // out
    at(13.40, 0.80, [0, 0.25, 1]);
    at(12.72, 0.93 * innerSpan(12.72), [0, -0.62, 0.78]);   // down and out, clear of the belly's tiles
    at(14.55, 0.34, [0.93, 0.35, 0.1]);            // forward
    at(-14.55, 1.75, [0, 1, 0.12]);                // up, at the tail
    out.push({ p: [-14.25, 0.12, s * 2.60], d: unit3([0, 0.05, s]) });   // out
    out.push({ p: [-14.65, 0.12, s * 2.62], d: unit3([0, 0.05, s]) });
    out.push({ p: [-15.52, -0.62, s * 2.42], d: unit3([-0.32, -0.94, s * 0.1]) });   // down
    out.push({ p: [-15.52, 0.35, s * 2.50], d: [-1, 0, 0] });            // aft
  }
  return out;
}

// The pilot's eye, on the centreline ahead of the other two seats, and the foot of the stick between their knees.
export const EYE = [10.50, 1.45, 0], STICK = [10.98, 0.62, 0];

// ---- what moves -------------------------------------------------------------------------------------

const names = ['body'];
for (const s of ['L', 'R']) names.push(`elevonIn${s}`, `elevonOut${s}`, `rudder${s}`);
for (const s of ['L', 'R']) for (let k = 0; k < DUCT.joints; k++) names.push(`duct${s}${k}`);
for (const g of ['N', 'L', 'R']) names.push(`leg${g}`, `piston${g}`, `wheel${g}`);
for (const s of ['L', 'R']) names.push(`noseDoor${s}`, `innerDoor${s}`, `legDoor${s}`, `jetTop${s}`, `jetLow${s}`, `post${s}`);
names.push('probe', 'probeDoor', 'pilot', 'stick', 'lever');
export const BONES = names;
export const BONE = Object.fromEntries(names.map((n, i) => [n, i]));

// Where the doors hinge: z of the hinge and which way the leaf runs from it.
export const DOORS = {
  nose: { x: [7.7, 10.75], z: 0.46 }, inner: { x: [-4.4, -1.62], z: [1.0, 3.06] }, leg: { x: [-3.95, -2.05], z: [3.1, 3.95] },
  jetTop: { x: [5.45, 7.55], z: 0.74 }, jetLow: { x: [5.65, 7.3], z: 0.55 }, post: { x: [-6.55, -5.65], z: [4.15, 4.85] },
};
export const REST = {
  aboard: 0, stick: [0, 0], lever: 0,   // aboard: the eye is the pilot's, who is then not seen; the stick back and to the right, and the throttle, by share
  gear: 1, compress: [0, 0, 0], spin: [0, 0, 0], steer: 0, elevon: [0, 0, 0, 0], rudder: [0, 0], swivel: 0, gimbalPitch: 0, gimbalYaw: 0, gimbalRoll: 0, jet: 0, probe: 0,
};

// The gear's travel, e from 0, up and shut, to 1, down and locked: the doors open first, the legs swing, and the
// big inner doors shut again behind them.
export function gearTravel(e) {
  return {
    leg: smooth(0.18, 0.82, e), stretch: smooth(0.5, 0.88, e), small: smooth(0, 0.24, e), big: smooth(0, 0.22, e) * (1 - smooth(0.8, 1, e)),
  };
}
const SHRINK = 0.32;   // m: a leg draws itself in by this much to fit its bay

// A duct's joints, posed: matrix k carries what is fixed to joint k. The swivel, 0 aft to pi/2 down, is shared
// between the joints; the gimbal is the last one's: up (+) and to the right (+), the way the exhaust goes; and the two
// bells set apart, + the right one's up and the left one's down, which rolls the craft to the right.
export function ductPose(side, { swivel = 0, gimbalPitch = 0, gimbalYaw = 0, gimbalRoll = 0 } = {}) {
  const e = ENGINES[side < 0 ? 0 : 1], out = [];
  let m = still();
  for (let k = 0; k < DUCT.joints; k++) {
    const p = [DUCT.at - k * DUCT.step, e.y, e.z];
    m = times(m, turn(p, [0, 0, 1], swivel / DUCT.joints));
    if (k === DUCT.joints - 1) m = times(times(m, turn(p, [0, 0, 1], -(gimbalPitch + side * gimbalRoll))), turn(p, [0, 1, 0], gimbalYaw));
    out.push(m);
  }
  return out;
}

// Where a nozzle's mouth is and which way its exhaust goes, posed.
export function mouth(side, pose = {}) {
  const e = ENGINES[side < 0 ? 0 : 1], m = ductPose(side, pose)[DUCT.joints - 1];
  return { p: moved(m, [MOUTH, e.y, e.z]), d: turned(m, [-1, 0, 0]) };
}

// Every bone's matrix for a state of the craft (REST's keys): twelve numbers each, craft-mesh.js's rows.
export function pose(state) {
  const s = { ...REST, ...state }, m = names.map(still), g = gearTravel(s.gear), set = (n, v) => { m[BONE[n]] = v; };
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], quarter = Math.PI / 2;
  for (const [i, side] of [[0, -1], [1, 1]]) {
    const L = side < 0 ? 'L' : 'R';
    // the elevons: + is the trailing edge down; outer, inner, inner, outer from the left tip to the right
    set(`elevonOut${L}`, turn([HINGE, -0.6, 0], Z, s.elevon[side < 0 ? 0 : 3]));
    set(`elevonIn${L}`, turn([HINGE, -0.6, 0], Z, s.elevon[side < 0 ? 1 : 2]));
    // the rudders: + is the trailing edge to the right
    const a = finAt(FIN.hinge, FIN.rudder[0]), b = finAt(FIN.hinge, FIN.rudder[1]), d = unit3([b[0] - a[0], b[1] - a[1], side * (b[2] - a[2])]);
    set(`rudder${L}`, turn([a[0], a[1], side * a[2]], d, s.rudder[i]));
    ductPose(side, s).forEach((v, k) => set(`duct${L}${k}`, v));
    // the main legs swing in under the body, wheels toward the centreline
    const G = GEAR[i + 1], leg = turn([G.x, G.trunnion, G.z], X, side * quarter * (1 - g.leg));
    const piston = times(leg, shift([0, s.compress[i + 1] + SHRINK * (1 - g.stretch), 0]));
    set(`leg${L}`, leg);
    set(`piston${L}`, piston);
    set(`wheel${L}`, times(piston, turn([G.x, GROUND + G.wheel, G.z], Z, s.spin[i + 1])));
    const y = (x, z) => lowY(x, z), D = DOORS;
    set(`innerDoor${L}`, turn([0, y(-3, D.inner.z[0]), side * D.inner.z[0]], X, side * quarter * 0.97 * g.big));
    set(`legDoor${L}`, turn([0, y(-3, D.leg.z[1]), side * D.leg.z[1]], X, -side * quarter * 0.92 * g.small));
    set(`noseDoor${L}`, turn([0, y(9, D.nose.z), side * D.nose.z], X, -side * quarter * 1.02 * g.small));
    // the lift jet's doors: two wing-cases on the spine, two leaves in the belly; a roll post's under each wing
    set(`jetTop${L}`, turn([0, topY(6.5, D.jetTop.z) - 0.02, side * D.jetTop.z], X, side * 1.95 * s.jet));
    set(`jetLow${L}`, turn([0, y(6.5, D.jetLow.z), side * D.jetLow.z], X, -side * quarter * 0.95 * s.jet));
    set(`post${L}`, turn([0, y(-6, D.post.z[1]), side * D.post.z[1]], X, -side * quarter * 0.95 * s.jet));
  }
  const N = GEAR[0], noseLeg = times(turn([N.x, N.trunnion, 0], Z, -quarter * (1 - g.leg)), turn([N.x, 0, 0], Y, s.steer));
  const nosePiston = times(noseLeg, shift([0, s.compress[0] + SHRINK * (1 - g.stretch), 0]));
  set('legN', noseLeg);
  set('pistonN', nosePiston);
  set('wheelN', times(nosePiston, turn([N.x, GROUND + N.wheel, 0], Z, s.spin[0])));
  if (s.aboard) set('pilot', new Array(12).fill(0));   // folded to a point
  set('stick', times(turn(STICK, Z, 0.24 * s.stick[0]), turn(STICK, X, 0.24 * s.stick[1])));
  set('lever', shift([0.26 * s.lever, 0, 0]));
  set('probe', shift([-2.85 * (1 - s.probe), 0, 0]));
  set('probeDoor', turn([15.32, 0.21, 0], Z, 1.9 * smooth(0, 0.35, s.probe)));
  return m;
}
