// sound-mix.js — what the flight sounds like, as numbers. The pure half of the sound: no browser, no audio,
// nothing kept between calls but what the caller hands back in. The sound is an observer of the core's
// readouts and of nothing else, and it writes nothing back. MIT.
//
// The ear is aboard. What reaches it comes three ways, and the mix keeps them apart:
//   through the structure   the drive's vibration, the gear, the thrusters' valves, anything that strikes the
//                           hull: it excites the hull's own modes, which ring and die away. This is all there
//                           is in a vacuum, and it is felt more than heard.
//   through the air         the drive's roar and crackle, the wind over the skin, the plasma of an entry.
//                           Each is as strong as the air is dense, so it fades with height to nothing.
//   in the cabin            fans and a faint electrical hum, and what the shaking sets rattling.
// A camera outside the craft hears only what the air carries to it, late by the time the sound takes to
// get there, and nothing at all where there is no air: the drive, and the hull and the cabin as they
// sound through their skin, all the same way, and once more off the ground.
//
// Over the roofed Ring's flight deck the craft is in vacuum (the deck's roof is open): the swivelled drive, the
// hover's load, the nose's lift jet, the roll posts and the gear on the plating are all the structure's. Over the
// open Ring's it is in vacuum until the last fifty metres and in air for them (sound-ring.js): then the roar
// arrives, and when the drive stops, the place it stopped in is heard (sound-land.js).
// Inside the Ring's rooms the walk's own readouts say what is heard (sound-walk.js, sound-rooms.js).
//
// Every level is a share of the drive's roar at full power at sea level, heard from the chase view, which is 1: the
// loudest thing. The instrument makes a voice asked for 1 come out at one loudness whatever the voice is (sound.js,
// REF_LUFS), so a level here is a loudness, not a voltage.
// docs/provenance.md, 1h, "The map and the sound", names where the ideas come from.

import { plumeNote, washAt } from './sound-ring.js';
import { SHARE } from './sound-rooms.js';

export const RHO0 = 1.225;      // kg/m3, the standard's air at sea level
export const C0 = 340.294;      // m/s, its speed of sound

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const sat = (v) => clamp(v, 0, 1);
const num = (v) => (Number.isFinite(v) ? v : 0);
const D2R = Math.PI / 180;
// 0 below a, 1 above b, a smooth S between
export const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---- levels: each voice at its loudest, as a share of the full-power roar ------------------------

export const LEVEL = {
  roar: 1.0,           // the drive through the air: full power, sea level, 70 m behind it
  tear: 0.3,           // its edge: the small eddies at the plume's lip, heard from the side
  crackle: 0.5,        // its shocklets
  wash: 0.75,          // its flow striking a deck, in air
  vib: 0.42,           // the drive through the structure: rumble
  hum: 0.2,            // and its machinery's hum
  shear: 0.04,         // and its metallic shear
  spool: 0.022,        // and its pumps, which run down slowly when it stops
  kick: 0.3,           // the throttle moving: the hull is struck by the change
  wind: 0.5,           // the air over the skin at the highest dynamic pressure of the ascent
  windLow: 0.34,       // the same, through the skin
  eyeWind: 0.3,        // the air going by the ear itself, where the ear is a camera flying along outside
  buffet: 0.64,        // a wing past its smooth angle
  plasma: 0.66,        // an entry at its hottest
  plasmaCrackle: 0.25,
  rcs: 0.16,           // the small thrusters, full on
  roll: 0.4,           // the tyres at take-off speed
  joint: 1.0,          // the runway's joints, each a knock: its strength at speed
  brake: 0.2,
  cabin: 0.07,         // the cabin: heard, never noticed
  rattle: 0.06,        // a loose panel, when everything shakes
  hover: 0.16,         // the flight deck, through the structure: the hover's loaded thrum, all the thrust through the swivel
  duct: 0.16,          // the drive's flow turned down in the swivel's duct, full power, straight down
  whine: 0.05,         // the nose's lift jet, under the cockpit
  posts: 0.08,         // the roll posts, working hard
  actuator: 0.09,      // the swivel's actuators at their full rate, or the gimbal's
  room: 0.12,          // the Ring's interior: the band's air, all its far sounds together
  airy: 0.05,          // its air handling
  leaves: 0.1,         // the open Ring: among trees, in its breeze
  water: 0.13,         // at the water's edge
  falls: 0.3,          // at the foot of a fall
  town: 0.12,          // in a street
  tram: 0.4,           // a tram going by, at its nearest
  launch: 0.07,        // a launch, from beside it
  crickets: 0.035,     // the grass at night
  wheel: 0.055,        // the wheel's own turning, through whatever stands on it
  draught: 0.06,       // the wind where a lift's doors stand open
  rush: 0.1,           // a lift's car at its cruise: the air in the tube, the rails
  lift: 0.12,          // a spoke's lift, moving: its motor, aboard the car
};

export const Q_REF = 36600;        // Pa: the ascent's highest dynamic pressure (flight/orbit/README.md)
export const HEAT_REF = 5.0e5;     // W/m2: a returning orbiter's peak, to which the plasma is scaled
export const NOSE_RADIUS = 1.0;    // m, for the heating
export const RCS_ACC = 0.5;        // m/s2 an axis: the core's small thrusters
export const SPREAD_REF = 70;      // m: the chase view's own distance, where the outside roar is 1
export const WARP_SILENT = 50;     // from this clock rate up there is no sound
export const NOZZLE_AFT = 17.8;    // m behind the craft's origin with the swivel aft: its bells (ring_air.cpp, nozzleAt), where the drive's sound comes from
export const MAX_DELAY = 4;        // s: the longest wait the outside path keeps; past it the sound is lost

// ---- the air at the craft, from the readouts alone ----------------------------------------------
// The core gives the speed through the air, the Mach number and the dynamic pressure, so the speed of
// sound is tas / mach and the density 2 q / tas^2: nothing else is asked of it. At rest neither ratio
// exists; the craft is then on the ground or near it and the air is the standard's by height.
export function airOf(s, out) {
  const tas = num(s.tas), mach = num(s.mach);
  if (tas > 5 && mach > 1e-4) {
    out.sound = tas / mach;
    out.rho = Math.max(0, (2 * num(s.qbar)) / (tas * tas));
  } else {
    const alt = Math.max(0, num(s.alt));
    out.sound = C0;
    out.rho = RHO0 * Math.exp(-alt / 8400);
  }
  return out;
}

// The stagnation point's heating in a fast flow, W/m2: Sutton and Graves's form for air,
// k sqrt(rho / r_nose) v^3. It is what an entry's plasma sounds as loud as.
export function heatFlux(rho, tas) {
  return 1.7415e-4 * Math.sqrt(Math.max(0, rho) / NOSE_RADIUS) * tas * tas * tas;
}

// ---- the hull -----------------------------------------------------------------------------------
// The structure's modes, made up for a 28 m hull: a stretched, inharmonic series. Driven by noise each is
// a narrow band that swells and falls slowly, which is the hum; struck, each rings and dies away in
// q / (pi hz) seconds to 1/e. Under the drive's load the hull rings longer: each q is multiplied by
// hullQ(throttle), which falls back slowly when the drive stops, so the hull rings down (after ASTRA-7's
// hull modes, whose damping falls as the drive rises; docs/provenance.md).
export const HULL = [
  { hz: 37.0, q: 13, gain: 0.75, pan: -0.25 },
  { hz: 58.6, q: 18, gain: 0.75, pan: 0.25 },
  { hz: 92.1, q: 28, gain: 0.7, pan: -0.25 },
  { hz: 149, q: 46, gain: 0.6, pan: 0.25 },
  { hz: 241, q: 52, gain: 0.46, pan: -0.25 },
  { hz: 388, q: 56, gain: 0.34, pan: 0.25 },
  { hz: 641, q: 56, gain: 0.22, pan: -0.25 },
  { hz: 1079, q: 50, gain: 0.13, pan: 0.25 },
];

export const HULL_RING = 2.5;      // at full power each mode's q is this many times its own

// Seconds for a struck mode to fall by 60 dB, with its q multiplied by k.
export function ringTime(mode, k = 1) { return (Math.log(1000) * mode.q * k) / (Math.PI * mode.hz); }

// How much longer the hull rings under the drive's load: 1 at rest, HULL_RING at full power.
export function hullQ(throttle) { return 1 + (HULL_RING - 1) * Math.pow(sat(num(throttle)), 0.8); }

// ---- the drive's shear --------------------------------------------------------------------------
// A metallic note in the structure that never resolves: two-operator FM with the modulator at pi times
// the carrier, so no partial is a multiple of another (ASTRA-7's boundary shear, docs/provenance.md). The
// index stays small here, a few radians, so it is an edge and not a noise; the deviation the modulator's
// gain is set to is index x the modulator's frequency.
export const SHEAR_RATIO = Math.PI;
export function shearHz(throttle) { return 240 + 80 * sat(num(throttle)); }
export function shearIndex(throttle) { const t = sat(num(throttle)); return 0.5 + 2.5 * t * Math.sqrt(t); }

// ---- a listener that flies along ----------------------------------------------------------------
// The chase camera rides with the craft through still air. Sound leaves the drive at the speed of sound
// through that air while the camera moves on, so the wait is not distance / c: it is the t that solves
// |d + v t| = c t, with d the camera's place from the source and v their common velocity. Behind the
// craft the sound comes sooner, ahead of it later, and past the speed of sound only a camera inside the
// cone behind hears anything at all. `path` is how far the sound has travelled through the air, which is
// what it spreads over.
export function carried(dx, dy, dz, vx, vy, vz, c, out) {
  const dd = dx * dx + dy * dy + dz * dz, dv = dx * vx + dy * vy + dz * vz, vv = vx * vx + vy * vy + vz * vz;
  const a = c * c - vv;
  out.heard = 0;
  out.delay = Infinity;
  out.path = Infinity;
  if (!(c > 0)) return out;
  if (dd === 0) { out.heard = 1; out.delay = 0; out.path = 0; return out; }
  if (a > 1e-6 * c * c) {                       // slower than sound: it always arrives
    out.delay = (dv + Math.sqrt(dv * dv + a * dd)) / a;
    out.heard = 1;
  } else if (dv < 0) {                          // at or past it: only from behind, inside the cone
    const disc = dv * dv + a * dd;
    if (disc > 0) {
      out.delay = a > -1e-6 * c * c ? -dd / (2 * dv) : (dv + Math.sqrt(disc)) / a;
      out.heard = smooth(0, 0.2, disc / (dv * dv));
    }
  }
  if (out.heard > 0) out.path = c * out.delay;
  return out;
}

// How much of a sound is left after spreading over `path` metres: 1 at the chase view's own distance.
export function spread(path) { return path <= 0 ? 1.6 : Math.min(1.6, SPREAD_REF / path); }

// The air takes the high notes first: a low-pass whose corner falls with the path, from all of it at
// 150 m to a rumble at 20 km (the corner's two ends are a sketch's, not a measurement).
export function absorbHz(path) {
  if (!(path > 150)) return 18000;
  if (path >= 20000) return 30;
  const t = Math.log(path / 150) / Math.log(20000 / 150);
  return Math.exp(Math.log(18000) * (1 - t) + Math.log(30) * t);
}

// A sonic boom is the Mach cone's surface passing over the ear: the shock a craft faster than sound drags
// behind it. For any ear, still on the ground or riding along, the cone has passed when carried() starts or
// stops finding the sound arriving at all, so a boom is heard where `heard` leaves or reaches nothing between
// two moments of a supersonic flight: never ahead of the cone, never deep inside it. How hard: the far
// field's N-wave, its overpressure falling as the distance to the three-quarters power (Whitham's), and
// with the air's density's square root (the pressure where it is made and where it is heard, Carlson's);
// 1 at the chase view's 70 m at sea level.
export function boomStrength(range, rho) {
  const r = Math.max(SPREAD_REF, num(range));
  return Math.min(1, Math.pow(SPREAD_REF / r, 0.75) * Math.sqrt(sat(num(rho) / RHO0)));
}
export function conePassed(wasHeard, heard, machBefore, machNow) {
  return Math.max(num(machBefore), num(machNow)) >= 1 && (num(wasHeard) > 0) !== (num(heard) > 0);
}

// Compressed time is not played as if it were real: the sound falls by 3 dB each time the clock's rate
// doubles and is gone from WARP_SILENT; stopped, nothing moves and nothing sounds.
export function warpDuck(warp) {
  const w = num(warp);
  if (w <= 0 || w >= WARP_SILENT) return 0;
  return w <= 1 ? 1 : 1 / Math.sqrt(w);
}

// A direction from the camera in site axes (east, north, up) into the camera's own axes (x right, y up,
// z back: three.js's camera and the Web Audio listener have the same), unit length. `view` is the camera's
// matrixWorldInverse, sixteen numbers in column order; the camera sits at the origin of what is drawn, so
// only its turn counts. Where the outside ear hears the drive from.
export function toCamera(e, n, u, view, out) {
  const x = e, y = u, z = -n;   // the site's axes as three.js's
  const cx = view[0] * x + view[4] * y + view[8] * z;
  const cy = view[1] * x + view[5] * y + view[9] * z;
  const cz = view[2] * x + view[6] * y + view[10] * z;
  const len = Math.sqrt(cx * cx + cy * cy + cz * cz);
  if (len > 0 && Number.isFinite(len)) { out[0] = cx / len; out[1] = cy / len; out[2] = cz / len; } else { out[0] = 0; out[1] = 0; out[2] = -1; }
  return out;
}

// ---- which way a jet is loudest -------------------------------------------------------------------
// Its big eddies throw their noise back and to the sides, most of it a third to two thirds of the way from the plume's
// axis to square with it; straight down the axis its own hot flow bends the sound away, and ahead of the nozzle there is
// little. So a drive that swings its plume across a listener gets louder and duller by turns. The shape is the measured
// one of jets and rockets, its numbers rounded; 0 dB is the chase view's place, 14 degrees off the axis. The small
// eddies' share, the tear, is most to the side.
const AIM = [[0, -2.5], [14, 0], [35, 3], [55, 2], [75, -1.5], [90, -4], [120, -8.5], [150, -11], [180, -12]];
export function aimed(deg) {
  const d = clamp(Math.abs(num(deg)), 0, 180);
  let k = 1;
  while (AIM[k][0] < d) k++;
  const [d0, a0] = AIM[k - 1], [d1, a1] = AIM[k];
  return Math.pow(10, (a0 + ((a1 - a0) * (d - d0)) / (d1 - d0)) / 20);
}

// ---- the mix ------------------------------------------------------------------------------------

// What the mix reads. sound.js fills one of these each frame from the readouts and the page.
export function newInputs() {
  return {
    thr: 0,          // 0..1, what the drive gives
    thrRate: 0,      // 1/s, how fast that changes
    rho: RHO0,       // kg/m3, the air at the craft: the Earth's, or the open Ring's
    jetAir: NaN,     // the air at the plume, its density over sea level's; NaN: the craft's own
    earAir: NaN,     // and at the ear, for a camera outside
    sound: C0,       // m/s
    tas: 0, mach: 0, qbar: 0, alpha: 0,   // m/s, -, Pa, degrees
    onGround: 1, gear: 1, crashed: 0, docked: 0,
    decel: 0,        // m/s2 lost along the runway: the brakes
    rcs: 0,          // 0..1, the small thrusters pushing
    rcsSide: 0,      // -1 left .. 1 right, where that is heard from
    att: 0,          // 0..1, the small thrusters turning
    heat: NaN,       // 0..1 to stand for the entry's heating; NaN: derived from the air and the speed
    barrier: 1,      // 1 while the mix makes the rumble round Mach 1 itself; 0 when a joined voice does (sound-bus.js)
    outside: 0,      // 1 when the camera is outside the craft
    earSpeed: 0,     // m/s, how fast that camera itself goes through the air
    range: 70,       // m, the camera from the drive
    dirX: 0, dirY: 0, dirZ: -1,   // the drive from the camera, a unit vector in the camera's axes (toCamera)
    plumeDeg: 14,    // degrees between the way the plume goes and the way to the camera
    delay: 0,        // s, from carried(): the camera's wait for the drive's sound
    path: 0,         // m, how far that sound travels through the air
    heard: 1,        // 0..1, whether it arrives at all
    floorM: 0, floorGives: 0,   // the way by the ground or the deck: m further, and the share that comes by it (mirrors)
    skyM: 0, skyGives: 0,       // and, in the open Ring, by the top of its air
    nozzle: 0,       // degrees, the drive's swivel: 0 aft, 90 down (the deck's readouts)
    nozzleRate: 0,   // degrees a second it turns
    nozzleHeight: 1e9,   // m, the nozzle over the open Ring's deck
    gimbal: 0,       // degrees the plume is swung off the craft's own line, thrust vectoring
    gimbalRate: 0,   // degrees a second
    burst: 0,        // 0..1, how much of the wing's vortex lift has burst away
    drawing: 0,      // 1 while the port's latches draw the craft in
    posts: 0,        // 0..1, the roll posts working (jetWork)
    postsSide: 0,    // -1 the left post, 1 the right
    liftJet: 0,      // 0..1, the nose's lift jet working
    scene: 0,        // 0 the flight, 1 the Ring's band, 2 its hub's lobby, 3 a lift's car
    open: 0,         // 1 in the open Ring's air, flying or walking: its echo, and its place
    onRing: 0,       // 1 while the craft stands on the Ring: the wheel's own turning is felt through its legs
    leaves: 0, leavesPan: 0, water: 0, waterPan: 0, falls: 0, fallsPan: 0, town: 0, townPan: 0,   // 0..1 each, as near as the ear is (sound-land.js)
    breeze: 0,       // m/s, the air moving over the floor where the ear is
    tram: 0, tramPan: 0, tramRate: 1, launch: 0, launchPan: 0, crickets: 0,   // what moves there and lives there (sound-life.js)
    lift: 0,         // 0..1, a lift's motor under load, as near it as the ear is
    car: 0,          // 0..1, the speed of the car the ear rides in, of its cruise
    canal: 0,        // 0..1, the roofed band's canal, as heard from here (canalHeard)
    canalPan: 0,     // -1..1, from which side
    draught: 0,      // 0..1, the wind at an open lift door, as near it as the ear is
    warp: 1,         // the clock's rate
    skipping: 0,
    volume: 0.7,     // the master
    muted: 0,
  };
}

export const MIX_KEYS = [
  'roar', 'roarRate', 'tear', 'tearRate', 'crack', 'crackRate', 'wash', 'vib', 'hum', 'humHz', 'shear', 'shearHz', 'shearDev', 'spool', 'spoolHz', 'hullQ', 'kick',
  'wind', 'windRate', 'windLow', 'eyeWind', 'eyeWindRate', 'buffet', 'buffetRate', 'plasma', 'plasmaRate', 'plasCrack',
  'rcs', 'rcsPan', 'roll', 'rollRate', 'joint', 'brake', 'cabin', 'rattle',
  'hover', 'hoverHz', 'duct', 'whine', 'whineHz', 'posts', 'postsPan', 'actuator', 'actuatorHz',
  'room', 'airy', 'canal', 'canalPan', 'draught', 'rush', 'rushHz', 'lift', 'liftHz', 'verbBand', 'verbHub', 'verbCar', 'verbOpen',
  'leaves', 'leavesPan', 'water', 'waterPan', 'falls', 'fallsPan', 'town', 'townPan', 'tram', 'tramPan', 'tramRate', 'launch', 'launchPan', 'crickets', 'wheel', 'turning', 'place', 'placeAboard',
  'hullView', 'cabinView', 'jetAboard', 'skinAboard', 'hullAir', 'cabinAir', 'out', 'outX', 'outY', 'outZ', 'knocksAir', 'outDelay', 'outHz',
  'floorOut', 'floorDelay', 'skyOut', 'skyDelay', 'hall', 'hallOut', 'hallAboard',
  'ring', 'life', 'master', 'ui',
];

export function newMix() {
  const m = {};
  for (const k of MIX_KEYS) m[k] = 0;
  return m;
}

// What the cabin's wall lets in of what the air brings to it, the high notes gone (sound.js's `wall`): the drive's, and the
// place's when the craft stands in one.
export const WALL = { jet: 0.5, place: 0.4 };
export const FAR = 0.45;
export const OUTSIDE = 0.75;       // what a camera outside is given of it all: the ground sends the drive's sound to it twice

// The air as a carrier of sound, its density over sea level's: none under NO_AIR, about 120 km up, where a molecule flies
// further between two knocks than a sound's wave is long and there is no wave. Above that nothing is heard, exactly.
export const NO_AIR = 2e-8;
const carries = (sigma) => (num(sigma) > NO_AIR ? Math.min(1.2, sigma) : 0);

// The whole mix, as targets for the graph's gains, notes and corners. Defined for every input: anything that is
// not a number counts as nothing. Allocates nothing.
export function mix(i, out) {
  const thr = sat(num(i.thr)), rho = Math.max(0, num(i.rho));
  // The air, as densities over sea level's: at the craft's skin, at its plume and at an ear outside. A source gives as the
  // square root of its own and an ear hears as the square root of its (sound-ring.js, carry): in one air the two together
  // are the density itself, as it always was here.
  const skin = carries(rho / RHO0), jetAir = Number.isFinite(i.jetAir) ? carries(i.jetAir) : skin, earAir = Number.isFinite(i.earAir) ? carries(i.earAir) : skin;
  const rSkin = Math.sqrt(skin), rJet = Math.sqrt(jetAir), rEar = Math.sqrt(earAir);
  const mach = Math.max(0, num(i.mach)), tas = Math.max(0, num(i.tas)), q = Math.max(0, num(i.qbar));
  const grounded = num(i.onGround) > 0.5, flight = num(i.scene) < 0.5, outside = num(i.outside) > 0.5, open = num(i.open) > 0.5;
  const alive = num(i.crashed) > 0.5 ? 0 : 1;

  // the drive, through the air. Its note is its plume's: lower the wider it fans in thin air, higher the harder it is
  // driven, lower as the gimbal swings it and its flow bends
  const swing = Math.sin(clamp(Math.abs(num(i.gimbal)), 0, 90) * D2R), sw = clamp(num(i.nozzle), 0, 90) * D2R;
  const note = plumeNote(jetAir) * (1 - 0.35 * swing), wash = open ? washAt(num(i.nozzleHeight)) * Math.sin(sw) : 0;
  const side = clamp(Math.abs(num(i.plumeDeg)), 0, 180);   // struck on a deck, the plume's noise goes every way alike
  const aim = outside ? aimed(side) * (1 - wash) + wash : 1, across = outside ? Math.sin(side * D2R) : 0.3;
  out.roar = LEVEL.roar * Math.pow(thr, 0.8) * rJet * aim;
  out.roarRate = (0.68 + 0.32 * thr) * note;
  out.tear = LEVEL.tear * thr * thr * rJet * (0.35 + 0.65 * across);
  out.tearRate = 1.5 * (0.7 + 0.3 * thr) * Math.sqrt(note);
  out.crack = LEVEL.crackle * Math.pow(thr, 1.3) * rJet * aim;   // it thins faster than the roar: fewer shocklets and weaker ones
  out.crackRate = (0.75 + 0.25 * thr) * Math.sqrt(note);
  out.wash = LEVEL.wash * Math.pow(thr, 0.8) * rJet * wash;
  // the drive, through the structure: there with or without air
  out.vib = LEVEL.vib * Math.pow(thr, 0.8) * (1 + 0.35 * swing);
  out.hum = LEVEL.hum * Math.pow(thr, 0.6);
  out.humHz = (29 + 19 * thr) * (1 - 0.12 * swing);
  out.shear = LEVEL.shear * Math.sqrt(thr);
  out.shearHz = shearHz(thr);
  out.shearDev = shearIndex(thr) * SHEAR_RATIO * out.shearHz;
  out.spool = LEVEL.spool * Math.pow(thr, 0.35);
  out.spoolHz = 190 + 900 * Math.sqrt(thr);
  out.hullQ = hullQ(thr);
  out.kick = LEVEL.kick * sat(Math.abs(num(i.thrRate)) / 2.5);

  // the air over the skin. Past the smooth angle the flow lets go of the wing: the rush is torn and drops, and the burst
  // vortices beat on it, faster the faster the air goes by
  const qn = Math.min(1.3, q / Q_REF), stall = grounded ? 0 : Math.max(smooth(14, 28, Math.abs(num(i.alpha))), sat(num(i.burst)));
  const transonic = num(i.barrier) > 0.5 ? Math.exp(-(((mach - 1) / 0.12) ** 2)) * Math.min(1, q / 15000) : 0;
  const gearOut = !grounded && num(i.gear) > 0.5 ? Math.min(1, q / 6000) : 0;   // the legs in the stream
  out.wind = LEVEL.wind * Math.min(1.1, Math.pow(qn, 0.72) * (1 - 0.35 * stall) + 0.16 * gearOut);
  out.windRate = 0.5 + 0.85 * Math.min(1, tas / 330) + 0.25 * Math.min(1, mach / 4);
  out.windLow = LEVEL.windLow * Math.min(1, 0.6 * Math.pow(qn, 0.72) + 0.8 * transonic + 0.4 * gearOut);
  out.buffet = LEVEL.buffet * stall * Math.min(1, Math.pow(q / 8000, 0.45));
  out.buffetRate = clamp(tas / 100, 0.35, 2.2);

  // A camera that keeps up with the craft goes through the air as fast, and has a rush of its own: the one thing it still
  // hears past the speed of sound, when it is out of the drive's cone, and it thins with the air to nothing
  const own = Math.max(0, num(i.earSpeed)), ownQ = 0.5 * RHO0 * earAir * own * own;
  // (and in the open Ring, standing still, the breeze on the ear)
  const breath = open && (outside || !flight) ? 0.05 * rEar * Math.pow(Math.max(0, num(i.breeze)) / 1.1, 1.5) : 0;
  out.eyeWind = Math.max(flight && outside ? LEVEL.eyeWind * Math.min(1.1, Math.pow(ownQ / Q_REF, 0.6)) : 0, Math.min(0.1, breath));
  out.eyeWindRate = 0.4 + 0.5 * Math.min(1.3, own / 330);

  // an entry: the shock's hot gas over the skin, as loud as the heating
  const heat = Number.isFinite(i.heat) ? sat(i.heat) : Math.min(1.2, heatFlux(rho, tas) / HEAT_REF);
  out.plasma = LEVEL.plasma * Math.min(1, Math.pow(heat, 0.7));
  out.plasmaRate = 0.6 + 0.7 * Math.min(1, heat);
  out.plasCrack = LEVEL.plasmaCrackle * Math.min(1, heat);

  // the small thrusters
  out.rcs = LEVEL.rcs * Math.max(sat(num(i.rcs)), 0.6 * sat(num(i.att)));
  out.rcsPan = 0.7 * clamp(num(i.rcsSide), -1, 1);

  // the gear on the runway
  const rolling = grounded ? Math.min(1, tas / 95) : 0;
  out.roll = LEVEL.roll * Math.pow(rolling, 0.7);
  out.rollRate = 0.5 + 0.7 * Math.min(1.3, tas / 95);
  out.joint = grounded && num(i.gear) > 0.5 ? LEVEL.joint * Math.pow(Math.min(1, tas / 30), 0.7) : 0;   // a knock at each (joints)
  out.brake = grounded ? LEVEL.brake * sat((num(i.decel) - 1.2) / 3) * Math.min(1, tas / 8) : 0;

  // the cabin; and what is loose in it, once everything shakes
  out.cabin = LEVEL.cabin;
  const shaking = 0.6 * Math.pow(thr, 0.8) + 0.55 * Math.pow(rolling, 0.7) + 1.1 * (out.buffet / LEVEL.buffet) + 0.5 * (out.windLow / LEVEL.windLow) + 0.5 * (out.plasma / LEVEL.plasma);
  out.rattle = LEVEL.rattle * smooth(0.45, 1.5, shaking);

  // the flight deck: the drive turned down through its swivel and the jets that bleed it, all felt through
  // the structure. The hover's load goes into the airframe at the swivel's bearing, amidships, and rings a
  // mode of its own; the flow turned in the duct roars as much as it is turned; the lift jet whines under
  // the cockpit as its share of the flow rises; the roll posts hiss with their trim flow and more as they work.
  const jet = thr * Math.sin(sw);
  out.hover = LEVEL.hover * Math.pow(jet, 0.8);
  out.hoverHz = 38 + 8 * jet;
  out.duct = LEVEL.duct * Math.pow(thr, 0.8) * (1 - Math.cos(sw));
  const liftJet = sat(num(i.liftJet)), posts = sat(num(i.posts));
  out.whine = LEVEL.whine * Math.min(1, Math.pow(jet, 0.7) * (0.75 + 0.5 * liftJet));
  out.whineHz = 2100 + 900 * jet + 250 * liftJet;
  out.posts = LEVEL.posts * Math.min(1, jet * (0.3 + 0.7 * posts));
  out.postsPan = 0.6 * clamp(num(i.postsSide), -1, 1);
  // the actuators: the swivel's, slow and heavy, or the gimbal's, quick and higher; whichever works harder
  const turn = sat(Math.abs(num(i.nozzleRate)) / SWIVEL_DPS), flick = sat(Math.abs(num(i.gimbalRate)) / GIMBAL_DPS);
  const winch = num(i.drawing) > 0.5 ? 0.45 : 0;
  out.actuator = LEVEL.actuator * Math.max(turn, Math.sqrt(flick), winch);
  out.actuatorHz = flick > turn ? 560 + 640 * flick : winch > turn ? 96 : 150 + 90 * turn;

  // inside the Ring: the roofed band's air and its far sounds, the canal, the lifts; quieter in the hub's lobby, and
  // in a car its own sounds. Each place answers what is played in it with its own reverb (sound-rooms.js, ROOMS).
  const where = Math.round(clamp(num(i.scene), 0, 3)), band = where === 1 && !open, land = where === 1 && open, hub = where === 2, car = where === 3, inRing = where > 0;
  out.room = LEVEL.room * (band ? 1 : hub ? 0.3 : car ? 0.25 : 0);
  out.airy = LEVEL.airy * (band ? 1 : hub ? 0.6 : car ? 0.3 : 0);
  out.canal = band ? 0.55 * LEVEL.water * sat(num(i.canal)) : 0;
  out.canalPan = clamp(num(i.canalPan), -1, 1);
  out.draught = inRing ? LEVEL.draught * sat(num(i.draught)) : 0;
  const carV = sat(num(i.car));
  out.rush = car ? LEVEL.rush * carV * carV : 0;
  out.rushHz = 250 + 650 * carV;
  out.lift = inRing ? LEVEL.lift * sat(num(i.lift)) : 0;
  out.liftHz = 52 + 14 * sat(num(i.lift));
  out.verbBand = band ? SHARE.band : 0;
  out.verbHub = hub ? SHARE.hub : 0;
  out.verbCar = car ? SHARE.car : 0;
  out.verbOpen = land ? SHARE.open * rEar : 0;

  // where the ear is: aboard, or with a camera outside, which hears the craft only through the air: its
  // drive, and its hull and its cabin as they sound through the skin, all late by the way, thinned by it,
  // and only inside the Mach cone
  const heard = sat(num(i.heard)), path = Math.max(0, num(i.path)), c = num(i.sound) > 100 ? i.sound : C0;
  out.hullView = flight && !outside ? 1 : 0;
  out.cabinView = flight && !outside ? 1 : 0;
  out.hullAir = flight && outside ? 0.3 * rSkin : 0;   // a hull is a poor loudspeaker beside its own drive
  out.cabinAir = flight && outside ? 0.25 * rSkin : 0;
  out.jetAboard = flight && !outside ? WALL.jet * rSkin * (1 - smooth(0.6, 1.0, mach)) : 0;   // the cabin is ahead of the drive
  out.skinAboard = flight && !outside ? 1 : 0;
  const reach = heard > 0 && Number.isFinite(i.delay) && i.delay >= 0 && i.delay <= MAX_DELAY;
  out.out = flight && outside && reach ? OUTSIDE * heard * spread(path) * rEar : 0;
  const dx = num(i.dirX), dy = num(i.dirY), dz = num(i.dirZ), dl = Math.sqrt(dx * dx + dy * dy + dz * dz);
  out.outX = dl > 0 ? dx / dl : 0;
  out.outY = dl > 0 ? dy / dl : 0;
  out.outZ = dl > 0 ? dz / dl : -1;
  out.knocksAir = rSkin;   // a knock or the tyres, to that camera: as much as there is air to carry it
  // unheard, the delay line waits where still air would put it, so that it has little way to slide when the sound returns
  out.outDelay = reach ? i.delay : Math.min(MAX_DELAY, Math.max(0, num(i.range)) / C0);
  out.outHz = reach ? absorbHz(path) : absorbHz(num(i.range));
  // and by the ground or the deck, and by the top of the Ring's air: later, and weaker, or upside down
  out.floorOut = out.out * clamp(num(i.floorGives), 0, 1);
  out.floorDelay = Math.min(MAX_DELAY, out.outDelay + Math.max(0, num(i.floorM)) / c);
  out.skyOut = open ? out.out * clamp(num(i.skyGives), -1, 1) : 0;
  out.skyDelay = Math.min(MAX_DELAY, out.outDelay + Math.max(0, num(i.skyM)) / c);
  // the open band's answer to the drive: from the walls half a kilometre off and the length of the band, seconds late
  out.hall = open && flight ? SHARE.hall : 0;
  out.hallOut = open && flight && outside ? rEar : 0;
  out.hallAboard = open && flight && !outside ? WALL.jet * rSkin : 0;

  // the open Ring's own sounds, where the ear is in its air. After something loud the ears take a few seconds to
  // hear small things again: the place comes back slowly (sound.js follows it so), which is when it is noticed.
  const drive = Math.max(out.roar, out.wash) * (outside ? out.out : out.jetAboard) + (outside ? 0 : 0.6 * out.vib);
  const hushed = 1 - 0.9 * smooth(0.03, 0.35, drive), there = open && (flight || land) ? 1 : 0;
  // (A loudspeaker has not an ear's range: what is far is given nearer the level of what is near than it is, FAR.)
  out.leaves = there * LEVEL.leaves * Math.pow(sat(num(i.leaves)), FAR);
  out.leavesPan = clamp(num(i.leavesPan), -1, 1);
  out.water = there * LEVEL.water * Math.pow(sat(num(i.water)), FAR);
  out.waterPan = clamp(num(i.waterPan), -1, 1);
  out.falls = there * LEVEL.falls * Math.pow(sat(num(i.falls)), FAR);
  out.fallsPan = clamp(num(i.fallsPan), -1, 1);
  out.town = there * LEVEL.town * Math.pow(sat(num(i.town)), FAR);
  out.townPan = clamp(num(i.townPan), -1, 1);
  out.tram = there * LEVEL.tram * Math.pow(sat(num(i.tram)), 0.7);
  out.tramPan = clamp(num(i.tramPan), -1, 1);
  out.tramRate = clamp(num(i.tramRate) || 1, 0.8, 1.25);
  out.launch = there * LEVEL.launch * Math.pow(sat(num(i.launch)), 0.7);
  out.launchPan = clamp(num(i.launchPan), -1, 1);
  out.crickets = there * LEVEL.crickets * sat(num(i.crickets));
  out.wheel = LEVEL.wheel * (land || (flight && num(i.onRing) > 0.5) ? 1 : 0);
  out.turning = LEVEL.wheel * (inRing && !land ? 1 : 0);   // the same, in the rooms
  out.place = there && (outside || land) ? rEar * hushed : 0;
  out.placeAboard = there && flight && !outside ? WALL.place * rSkin * hushed : 0;
  out.ring = inRing ? 1 : 0;

  // after a crash, silence; the clock's rate; the master
  out.life = alive;
  out.master = num(i.muted) > 0.5 || num(i.skipping) > 0.5 ? 0 : sat(num(i.volume)) * warpDuck(i.warp);
  out.ui = num(i.muted) > 0.5 ? 0 : sat(num(i.volume));   // the page's own tones: at the volume, whatever the clock
  return out;
}

// ---- moments ------------------------------------------------------------------------------------

export const EVENT_KEYS = ['ignition', 'shutdown', 'boom', 'gear', 'touchdown', 'screech', 'crash', 'capture', 'seated', 'release', 'contact', 'rcsOn', 'rcsOff'];

export function newEvents() {
  const e = {};
  for (const k of EVENT_KEYS) e[k] = 0;
  return e;
}

// What the last frame is remembered by.
export function newMemory() {
  return { t: -1, thr: 0, lit: 0, burnt: 0, mach: 0, gear: 1, onGround: 1, crashed: 0, docked: 0, hard: 0, vs: 0, g: 0, rcs: 0, touched: -1e9, valid: 0 };
}

// The drive is lit from when its thrust passes 1 % until it falls under 0.3 %: so the approach's low throttle,
// held near 5 %, lights it once and does not stop it.
export const LIGHT = 0.01, OUT = 0.003;

// What happened between the last frame and this one: each a strength 0..1 (boom: +1 through the speed of
// sound going up, -1 coming down; gear: +1 down, -1 up), 0 for nothing. A frame that follows a jump in
// time (a restart, a skip ahead, the clock run fast) reports nothing: its moments were not lived through.
// The wheels back on the ground within 2 s of a touchdown (a bounce) touch down again softly, the tyres
// already turning. A drive cut from full power goes out with a knock, one that tails off hardly with any: as hard as it still
// burnt half a second before (burnt).
export function detect(mem, s, extra, out) {
  for (const k of EVENT_KEYS) out[k] = 0;
  const t = num(s.t), dt = t - mem.t;
  const thr = sat(num(s.throttle)), mach = num(s.mach), gear = num(s.gear) > 0.5 ? 1 : 0, onGround = num(s.onGround) > 0.5 ? 1 : 0;
  const crashed = num(s.crashed) > 0.5 ? 1 : 0, docked = num(extra.docked) > 0.5 ? 1 : 0, hard = num(extra.hard) > 0.5 ? 1 : 0, g = num(s.g), rcs = num(extra.rcs);
  const lit = thr >= LIGHT ? 1 : thr < OUT ? 0 : mem.lit;
  if (mem.valid && dt > 0 && dt <= 1.0) {
    if (!mem.lit && lit) out.ignition = 0.7;
    if (mem.lit && !lit) out.shutdown = 0.12 + 0.6 * sat(mem.burnt / 0.5);
    if ((mem.mach - 1) * (mach - 1) < 0 && num(s.qbar) > 50) out.boom = mach > mem.mach ? 1 : -1;
    if (gear !== mem.gear) out.gear = gear ? 1 : -1;
    if (!mem.onGround && onGround && !crashed) {
      const again = t - mem.touched < 2;
      out.touchdown = (0.3 + 0.7 * sat(-mem.vs / 4)) * (again ? 0.5 : 1);
      out.screech = again ? 0 : sat(num(s.tas) / 80);
      mem.touched = t;
    }
    if (!mem.crashed && crashed) out.crash = 1;
    if (!mem.docked && docked) out.capture = 1;
    if (!mem.hard && hard && mem.docked) out.seated = 1;
    if (mem.docked && !docked) out.release = 1;
    // something pushed the craft that was neither the drive nor the thrusters nor the air nor the ground
    const quiet = thr < 0.01 && num(s.qbar) < 1 && !onGround && !docked && !mem.docked && !crashed;
    if (quiet && g > 0.13 && mem.g <= 0.13) out.contact = sat((g - 0.1) / 1.2);
    if (mem.rcs < 0.08 && rcs >= 0.08) out.rcsOn = sat(rcs);
    if (mem.rcs >= 0.08 && rcs < 0.08) out.rcsOff = sat(mem.rcs);
  }
  mem.burnt = mem.valid && dt > 0 && dt <= 1.0 ? mem.burnt + (thr - mem.burnt) * (1 - Math.exp(-dt / 0.5)) : thr;
  mem.t = t; mem.thr = thr; mem.lit = lit; mem.mach = mach; mem.gear = gear; mem.onGround = onGround; mem.crashed = crashed;
  mem.docked = docked; mem.hard = hard; mem.vs = num(s.vs); mem.g = g; mem.rcs = rcs; mem.valid = 1;
  return out;
}

// ---- the runway's joints -------------------------------------------------------------------------
// The concrete is laid in slabs with a joint every JOINT_M. The nose wheel crosses each and the main wheels
// cross it WHEELBASE_M later (the core's contacts, orbit_core.cpp: body x 10 and -3): ba-dum, ba-dum, which
// runs together into a rumble as the speed rises. Given the distance rolled at the last frame and at this
// one, the joints crossed between them, as fractions of the way (0 at d0, 1 at d1), into `out`, at most its
// length; returns how many. Allocates nothing.
export const JOINT_M = 6, WHEELBASE_M = 13;

export function joints(d0, d1, out) {
  if (!(d1 > d0) || !Number.isFinite(d0) || !Number.isFinite(d1)) return 0;
  let n = 0;
  const span = d1 - d0;
  for (let x = Math.floor(d0 / JOINT_M + 1) * JOINT_M; x <= d1 && n < out.length; x += JOINT_M) out[n++] = (x - d0) / span;
  for (let x = Math.floor((d0 - WHEELBASE_M) / JOINT_M + 1) * JOINT_M + WHEELBASE_M; x <= d1 && n < out.length; x += JOINT_M) out[n++] = (x - d0) / span;
  return n;
}

// ---- the small thrusters, heard ------------------------------------------------------------------
// The readouts do not say when the thrusters fire. The pilot's hands do, when the pilot flies; when the
// crew does, the felt acceleration says it: above the air with the drive off and nothing under the wheels, nothing else pushes.
export function thrusting(s, hands, pilotFlies, onDeck = false) {
  if (num(s.onGround) > 0.5 || onDeck || num(s.crashed) > 0.5) return 0;
  if (pilotFlies) return sat(Math.max(Math.abs(num(hands.tx)), Math.abs(num(hands.ty)), Math.abs(num(hands.tz))));
  if (num(s.throttle) > 0.01 || num(s.qbar) > 5) return 0;
  return sat((num(s.g) * 9.80665) / RCS_ACC);
}

// The craft's turning, from two attitudes dt apart: the angle between them over dt, rad/s. Quaternions
// [w, x, y, z]; the sign of a quaternion means nothing.
export function turnRate(q0, q1, dt) {
  if (!(dt > 0)) return 0;
  const d = Math.abs(q0[0] * q1[0] + q0[1] * q1[1] + q0[2] * q1[2] + q0[3] * q1[3]);
  return (2 * Math.acos(Math.min(1, d))) / dt;
}

// The thrusters turning the craft, 0..1: how fast its turning changes, against what the thrusters can
// give (about 0.1 rad/s2). Only above the air, where the surfaces have nothing to push on.
export function turning(rateNow, rateBefore, dt, s) {
  if (!(dt > 0) || dt > 0.11 || num(s.onGround) > 0.5 || num(s.qbar) > 400) return 0;
  return smooth(0.02, 0.1, Math.abs(rateNow - rateBefore) / dt);
}

// ---- the flight deck: the craft as a jet ---------------------------------------------------------
// What the deck's readouts (orbit_deck.h) do not say, the craft's motion does: the roll posts and the lift jet
// work when the law asks for an angular acceleration in roll or in pitch, and they can give it in proportion
// to the thrust through the swivel (internal.h: ROLL_POST_ANG, LIFT_JET_ANG, with the thrusters' RCS_ANG
// beside them).

export const SWIVEL_DPS = 15;                         // orbit_deck.h, OC_DECK_SWIVEL_DPS
export const GIMBAL_DPS = 90;                         // the gimbal's quickest, thrust vectoring, as heard (chosen)
export const POST_ACC = 0.40, LIFT_JET_ACC = 0.14;    // rad/s2 at full thrust through the swivel
export const RCS_ROLL_ACC = 0.15, RCS_PITCH_ACC = 0.10;

// The thrust through the swivel, 0..1 of full: what holds the craft up over the deck.
export function jetBorne(throttle, nozzleDeg) { return sat(num(throttle)) * Math.sin(clamp(num(nozzleDeg), 0, 90) * D2R); }

// ---- what goes on ticking, and what groans -----------------------------------------------------------
// The drive's bells heat while it burns and cool when it stops, and ticks come from metal drawing in: as often as it
// cools fast, which is as it is hot (Newton's cooling), so thick at first and sparser for a minute or two. hot, 0..1, after
// dt seconds at this throttle; and ticks a second.
export function heatOf(hot, thr, dt) {
  const t = sat(num(thr)), to = t > OUT ? Math.pow(t, 0.4) : 0, tau = to > hot ? 14 : 75, d = Math.max(0, num(dt));
  return to + (sat(num(hot)) - to) * Math.exp(-d / tau);
}
export function tickRate(hot, thr) { return num(thr) > OUT ? 0 : 2.2 * Math.max(0, sat(num(hot)) - 0.04); }
// Groans a second from an airframe whose load factor is g and changes by dg a second: as its joints are worked, and a little
// as they stand strained.
export function creakRate(g, dg) { return Math.min(3, 0.55 * Math.max(0, Math.abs(num(dg)) - 0.35) + 0.22 * Math.max(0, Math.abs(num(g)) - 2)); }

// The body's angular velocity from two attitudes dt apart, rad/s about its own axes (x forward, y right, z
// down: roll, pitch, yaw), into out. Quaternions [w, x, y, z], body to site.
export function bodyRates(q0, q1, dt, out) {
  out[0] = 0; out[1] = 0; out[2] = 0;
  if (!(dt > 0)) return out;
  const w0 = q0[0], x0 = -q0[1], y0 = -q0[2], z0 = -q0[3];
  let w = w0 * q1[0] - x0 * q1[1] - y0 * q1[2] - z0 * q1[3];
  let x = w0 * q1[1] + x0 * q1[0] + y0 * q1[3] - z0 * q1[2];
  let y = w0 * q1[2] - x0 * q1[3] + y0 * q1[0] + z0 * q1[1];
  let z = w0 * q1[3] + x0 * q1[2] - y0 * q1[1] + z0 * q1[0];
  if (w < 0) { w = -w; x = -x; y = -y; z = -z; }
  const s = Math.sqrt(x * x + y * y + z * z);
  if (!(s > 1e-15) || !Number.isFinite(s)) return out;
  const k = (2 * Math.atan2(s, w)) / (s * dt);
  out[0] = x * k; out[1] = y * k; out[2] = z * k;
  return out;
}

// How hard the roll posts and the lift jet work, 0..1 each, from the angular accelerations in roll and pitch
// (rad/s2) and the thrust through the swivel: the law shares what it asks among the jets and the thrusters
// by what each can give, so each works at what is asked over what all of them can give together. The side
// is the post that fires: a roll to the right lifts the left wing. Into out: [posts, side, liftJet].
export function jetWork(rollAcc, pitchAcc, jet, out) {
  const j = sat(num(jet)), p = num(rollAcc), q = num(pitchAcc);
  out[0] = 0; out[1] = 0; out[2] = 0;
  if (j < 0.02) return out;
  out[0] = sat(Math.abs(p) / (POST_ACC * j + RCS_ROLL_ACC));
  out[1] = p > 0 ? -1 : p < 0 ? 1 : 0;
  out[2] = sat(Math.abs(q) / (LIFT_JET_ACC * j + RCS_PITCH_ACC));
  return out;
}

// The deck's moments, found from its readouts as the flight's are from the core's: each a strength 0..1, 0
// for nothing. pad: the gear meets the plating (sink: m/s); liftoff: the legs come off it and the struts top
// out; swivel: the swivel comes to rest after turning; puff: a roll post opens (side: which). None after a
// jump in time, nor for a touchdown the deck calls a crash (the crash is the flight's).
export const DECK_EVENT_KEYS = ['pad', 'sink', 'liftoff', 'swivel', 'puff', 'side'];

export function newDeckEvents() {
  const e = {};
  for (const k of DECK_EVENT_KEYS) e[k] = 0;
  return e;
}

export function newDeckMemory() { return { t: -1, tdT: 0, onDeck: 0, nozzle: 0, turning: 0, travel: 0, posts: 0, valid: 0 }; }

// d: the deck's readouts (null without a deck); s: the core's; posts, side: jetWork's this frame.
export function detectDeck(mem, d, s, posts, side, out) {
  for (const k of DECK_EVENT_KEYS) out[k] = 0;
  if (!d) return out;
  const t = num(s.t), dt = t - mem.t, tdT = num(d.tdT), onDeck = num(d.onDeck) > 0.5 ? 1 : 0, nozzle = num(d.nozzle);
  const crashed = num(s.crashed) > 0.5, work = sat(num(posts));
  const rate = dt > 0 ? Math.abs(nozzle - mem.nozzle) / dt : 0, turning = rate > 1 ? 1 : rate < 0.3 ? 0 : mem.turning;
  if (mem.valid && dt > 0 && dt <= 1.0) {
    if (tdT !== mem.tdT && tdT > 0 && Math.round(num(d.tdVerdict)) !== 2 && !crashed) {
      out.sink = Math.max(0, num(d.tdSink));
      out.pad = sat(0.2 + out.sink / 2);
    }
    if (mem.onDeck && !onDeck && !crashed) out.liftoff = 1;
    if (mem.turning && !turning && mem.travel > 3) out.swivel = sat(mem.travel / 45);
    if (mem.posts < 0.2 && work >= 0.2 && !crashed) { out.puff = work; out.side = num(side); }
  }
  mem.travel = turning ? (mem.turning ? mem.travel : 0) + Math.abs(nozzle - mem.nozzle) : 0;
  mem.t = t; mem.tdT = tdT; mem.onDeck = onDeck; mem.nozzle = nozzle; mem.turning = turning; mem.posts = work; mem.valid = 1;
  return out;
}
