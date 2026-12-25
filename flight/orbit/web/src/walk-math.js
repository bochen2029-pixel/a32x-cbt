// The walk's geometry and words, without a browser: the ring's frame in the site's, the walker's view, where
// the Sun reaches inside the band, the floor's plan as the page paints it, and the readouts' lines. MIT.
//
// The ring's frame (orbit_walk.h): x along ref, y along the axis, z along ref x axis, turning with the ring. At
// angle th round the ring the outward radius is (sin th, 0, cos th) and spinward (cos th, 0, -sin th); up is
// toward the axis. The interior is drawn in this frame, so three.js's world axes are its axes.

import { RING } from './core.js';
import { add, cross, dot, length, scale } from './frames.js';
import { fmtClock, fmtDistance } from './hud.js';
import { DECK, DECK_A, DECK_HALF, DECK_WALL, bulkheads } from './ring-plan.js';
import { BALL, LIFT, NO, PLACE, USE, WALK, WHERE } from './walk-core.js';

export const W = RING.spin;
export const RF = RING.floor;                  // the rim floor, from the axis
export const ROOF_R = RING.roof;               // the roof
export const RIM_R = RING.rim;                 // the rim walls' inner edge: their tops, seen from the floor
export const HALF = RING.width / 2;            // the band's half-width along the axis
export const SECTOR = (2 * Math.PI) / RING.spokes;
export const S_RIM = 2 * Math.PI * RF;         // once round the floor
export const STREET = S_RIM / WALK.streets;    // from one cross street to the next
export const G0 = 9.80665;
export const SUN_RADIUS = 0.00465;             // rad: half the Sun's width
export const TURN = (2 * Math.PI) / W;         // s: once round

// The flight deck (orbit_core.h's OC_DECK_*, as ring-plan.js has it): an open sector of the band, a vacuum,
// sealed from the town by a bulkhead just outside each end, from the floor past the roof's edge and across.
export const DECK_MID = DECK_A * RF;           // m of floor from spoke 1's line to the deck's middle
export const DECK_LEN = DECK.arc / 2;          // m of floor from its middle to its end
export const SEALED = DECK_LEN + DECK.bulkhead;   // ... and to a bulkhead's face toward the town
export const BULKHEADS = bulkheads();          // ring-plan.js's: each { side, a (its middle), face, r0, r1, y }
// m of floor from the deck's middle to the arc s, spinward positive, within half a turn
export const fromDeck = (s) => wrapPi(s / RF - DECK_A) * RF;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const outward = (th) => [Math.sin(th), 0, Math.cos(th)];
export const spinward = (th) => [Math.cos(th), 0, -Math.sin(th)];
export function wrapPi(a) {
  const b = (a + Math.PI) % (2 * Math.PI);
  return (b < 0 ? b + 2 * Math.PI : b) - Math.PI;
}
// A vector turned by phi about the axis, spinward: (sin th, 0, cos th) becomes (sin (th + phi), 0, cos (th + phi)).
export function turnAboutAxis(v, phi) {
  const c = Math.cos(phi), s = Math.sin(phi);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
}

// ---- the ring's frame in the site frame ----------------------------------------------------------

// From the flight core's readouts: the ring's centre and its three axes, site frame.
export function ringFrame(s) {
  const x = [s.ringRefE, s.ringRefN, s.ringRefU], y = [s.ringAxE, s.ringAxN, s.ringAxU];
  return { centre: [s.ringE, s.ringN, s.ringU], x, y, z: cross(x, y) };
}
export const ringDirToSite = (f, v) => add(add(scale(f.x, v[0]), scale(f.y, v[1])), scale(f.z, v[2]));
export const ringToSite = (f, p) => add(f.centre, ringDirToSite(f, p));
export const siteDirToRing = (f, v) => [dot(v, f.x), dot(v, f.y), dot(v, f.z)];

// What each graphics tier (quality.js) asks of the walk: how much its shaders do (detail 0: no shadow of the
// roof's lattice, no light from the Earth, the grass in one octave, the blocks' windows as their average; 1: all
// of it), and how far away the small things (blocks, parapets, lock gates) are still drawn, m. The tier's caps on
// the picture's size, its multisampling and its glow the walk follows by drawing through the page's pipeline.
export const WALK_TIERS = {
  low: { detail: 0, smallFar: 2500 },
  medium: { detail: 1, smallFar: 7000 },
  high: { detail: 1, smallFar: Infinity },
  ultra: { detail: 1, smallFar: Infinity },
};

// ---- the walker's view ------------------------------------------------------------------------

// Ring frame: forward along the heading (0 spinward, pi/2 along the axis) raised by the pitch, and up, from
// the angle whose inward radius is the walker's up. right = forward x up.
export function viewAxes(upTheta, heading, pitch) {
  const up0 = scale(outward(upTheta), -1);
  const level = add(scale(spinward(upTheta), Math.cos(heading)), [0, Math.sin(heading), 0]);
  const fwd = add(scale(level, Math.cos(pitch)), scale(up0, Math.sin(pitch)));
  const up = add(scale(level, -Math.sin(pitch)), scale(up0, Math.cos(pitch)));
  return { fwd, up, right: cross(fwd, up) };
}

// Which way is up for the walker's body, ring frame: against the felt gravity (its readouts are along spinward,
// the axis and up at upTheta), or the floor's up when nothing is felt.
export function feltUp(o) {
  const up0 = scale(outward(o.upTheta), -1), g = Math.hypot(o.feltS, o.feltC, o.feltH);
  if (g < 1e-6) return up0;
  const felt = add(add(scale(spinward(o.upTheta), o.feltS), [0, o.feltC, 0]), scale(up0, o.feltH));
  return scale(felt, -1 / g);
}

// The readouts the drawing moves with, between two steps a and b, f of the way (0..1): the eye, the angle of
// its up, the cars and the ball. The angle goes the short way round.
export const DRAWN = ['eyeX', 'eyeY', 'eyeZ', 'upTheta', 'carR0', 'carR1', 'carR2', 'carR3', 'carR4', 'carR5', 'ballX', 'ballY', 'ballZ'];
export function between(a, b, f) {
  const o = { ...b };
  for (const k of DRAWN) {
    if (k === 'upTheta') o[k] = a[k] + wrapPi(b[k] - a[k]) * f;
    else o[k] = a[k] + (b[k] - a[k]) * f;
  }
  return o;
}

// ---- the Sun inside the band -----------------------------------------------------------------

// How much of the Sun reaches the point p (ring frame) along d (unit, ring frame, toward the Sun). The band is
// closed but for its roof, which is glass: its floor and the hull under it, its rim walls, and the hub stand
// in the way, and the light gets in over the rim walls' tops. Soft over the Sun's width at those tops. The
// spokes and the roof's lattice are left to the drawing. open: in the open world, where no bulkhead stands.
export function sunReach(p, d, open = false) {
  const [px, py, pz] = p;
  const rp = Math.hypot(px, pz);
  if (rp < RING.hub + 1 && Math.abs(py) < RING.port) return 0;   // inside the hub
  if (Math.abs(d[1]) < 1e-9) return 0;                           // in the ring's plane: the far side's floor
  const a = d[0] * d[0] + d[2] * d[2], b = px * d[0] + pz * d[2], c = rp * rp - RF * RF;
  const tHull = a > 1e-12 ? (-b + Math.sqrt(Math.max(0, b * b - a * c))) / a : Infinity;
  const tSide = ((d[1] > 0 ? HALF : -HALF) - py) / d[1];
  if (tSide <= 0 || tSide >= tHull) return 0;
  if (!open && bulkheadAhead(p, d, tSide)) return 0;
  const r = Math.hypot(px + tSide * d[0], pz + tSide * d[2]);
  const soft = (SUN_RADIUS * tSide) / Math.max(Math.abs(d[1]), 0.2);
  return smooth(-soft, soft, RIM_R - r);
}

// Whether the line from p along d meets a bulkhead's face before it has gone tEnd: each face a half-plane
// through the axis, from the floor to the bulkhead's top and across the band.
export function bulkheadAhead(p, d, tEnd) {
  for (const k of BULKHEADS) {
    for (const f of [k.face, k.face + k.side * DECK_WALL]) {
      const n = [Math.cos(f), 0, -Math.sin(f)], den = d[0] * n[0] + d[2] * n[2];
      if (Math.abs(den) < 1e-12) continue;
      const t = -(p[0] * n[0] + p[2] * n[2]) / den;
      if (t <= 0 || t >= tEnd) continue;
      const x = p[0] + t * d[0], y = p[1] + t * d[1], z = p[2] + t * d[2], r = Math.hypot(x, z);
      if (x * Math.sin(f) + z * Math.cos(f) > 0 && r >= k.r0 && r <= RF && Math.abs(y) < HALF) return true;
    }
  }
  return false;
}

// The same by marching along the ray, for the tests: a step at a time, blocked inside the floor or the hub or a
// rim wall, through once it is past the band's sides above the walls' tops, or far away.
export function sunReachMarched(p, d, step = 0.5) {
  for (let t = step; t < 30000; t += step) {
    const x = p[0] + t * d[0], y = p[1] + t * d[1], z = p[2] + t * d[2], r = Math.hypot(x, z);
    if (Math.abs(y) <= HALF && r >= RF) return 0;                         // the floor and the hull
    if (Math.abs(y) >= HALF && Math.abs(y) <= HALF + Math.abs(d[1]) * step && r >= RIM_R && r <= RF + 40) return 0;   // a rim wall
    if (r < RING.hub && Math.abs(y) < RING.port) return 0;                // the hub
    const off = Math.abs(wrapPi(Math.atan2(x, z) - DECK_A));
    if (off > DECK_HALF && off < DECK_HALF + DECK_WALL && r >= BULKHEADS[0].r0 && Math.abs(y) < HALF) return 0;   // a bulkhead
    if (Math.abs(y) > HALF + 1) return 1;                                 // out past a side
  }
  return 1;
}

// Where in the picture the sky can be seen from the eye (ring frame), looking along the camera's axes { fwd, up,
// right } (ring frame) with this vertical field of view (degrees) and aspect: a coarse grid of rays traced as the
// Sun's light is (sunReach: out over a rim wall's top), and the box of grid cells round those that get out, as
// parts of the picture from its left and its bottom edges, { x0, x1, y0, y1 }; null where none does. Elsewhere
// the ring's inside covers the sky, so the sky is drawn only in this box.
export function skyWindow(eye, axes, fovDeg, aspect, nx = 16, ny = 10) {
  const ty = Math.tan((fovDeg * Math.PI) / 360), tx = ty * aspect;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i <= nx; i++) {
    for (let j = 0; j <= ny; j++) {
      const u = (i / nx) * 2 - 1, v = (j / ny) * 2 - 1;
      const d = [0, 1, 2].map((k) => axes.fwd[k] + axes.right[k] * u * tx + axes.up[k] * v * ty);
      const n = Math.hypot(d[0], d[1], d[2]);
      if (sunReach(eye, [d[0] / n, d[1] / n, d[2] / n]) <= 0) continue;
      x0 = Math.min(x0, i - 1); x1 = Math.max(x1, i + 1); y0 = Math.min(y0, j - 1); y1 = Math.max(y1, j + 1);
    }
  }
  if (x1 < x0) return null;
  return { x0: Math.max(0, x0 / nx), x1: Math.min(1, x1 / nx), y0: Math.max(0, y0 / ny), y1: Math.min(1, y1 / ny) };
}

// Where the Sun stands for the walker: its elevation above the level of their floor, its bearing (0 spinward,
// pi/2 along the axis), how much of it reaches their eye, and in how many seconds that changes, for a walker
// who stays where they are while the ring turns (null: not within a turn).
export function sunFor(o, d) {
  const up = scale(outward(o.upTheta), -1), sp = spinward(o.upTheta), eye = [o.eyeX, o.eyeY, o.eyeZ], open = o.open > 0.5;
  const reach = sunReach(eye, d, open), now = reach > 0.5;
  let next = null;
  for (let t = 1; t <= TURN && next === null; t += 1) if ((sunReach(eye, turnAboutAxis(d, -W * t), open) > 0.5) !== now) next = t;
  return { el: Math.asin(clamp(dot(d, up), -1, 1)), bearing: Math.atan2(d[1], dot(d, sp)), reach, next };
}

// ---- the floor's plan, as the core lays it out (walk.cpp, plan()) --------------------------------

export const isPlaza = (street) => street % (WALK.streets / RING.spokes) === 0;
// The cross street nearest s (m of arc from spoke 0, spinward), 0..streets-1, and s from its line.
export function nearestStreet(s) {
  const j = Math.floor(s / STREET + 0.5), n = WALK.streets;
  return { street: ((j % n) + n) % n, ds: s - j * STREET };
}
// Whether a cross street or a plaza decks the canal at s.
export function decked(s) {
  const { street, ds } = nearestStreet(s);
  return Math.abs(ds) < (isPlaza(street) ? WALK.plazaDeck : WALK.street);
}
// What the floor is at s, c: 'flightdeck' (the open sector, a vacuum), 'bulkhead' (under one), 'water', 'deck'
// (over the canal), 'bank' (between the parapet and the promenade), 'promenade', 'street', 'plaza', 'lane',
// 'wallpath', 'grass'.
export function surfaceAt(s, c) {
  const a = Math.abs(c), { street, ds } = nearestStreet(s), d = Math.abs(fromDeck(s));
  if (d < DECK_LEN) return 'flightdeck';
  if (d < SEALED) return 'bulkhead';
  if (a < WALK.canal) return decked(s) ? 'deck' : 'water';
  if (isPlaza(street) && Math.abs(ds) < WALK.plaza && a < WALK.plaza) return 'plaza';
  if (Math.abs(ds) < WALK.street) return 'street';
  if (a < WALK.promenade - WALK.promenadeW / 2) return 'bank';
  if (a < WALK.promenade + WALK.promenadeW / 2) return 'promenade';
  if (Math.abs(a - WALK.lane) < WALK.laneW / 2) return 'lane';
  if (Math.abs(a - WALK.wallpath) < WALK.wallpathW / 2) return 'wallpath';
  return 'grass';
}

// ---- out of the craft ---------------------------------------------------------------------------

// What the walk's key does from the flight as it is: { place } to start a walk there, or { say } why it cannot. refusal:
// what the core says of starting beside the craft (oc_walk_refusal(OC_WALK_AT_CRAFT)); docked: at the hub's port;
// settling: the crew still flies it (its landing not yet handed over). touch: a phone's words.
export function wayOut({ refusal, docked, settling = false, touch = false }) {
  if (docked) return { place: PLACE.hatch };
  if (refusal === NO.none) return settling ? { say: 'The crew is still bringing the craft to rest' } : { place: PLACE.craft };
  if (refusal === NO.drive) return { say: `The drive is lit: shut it down first, then step out (${touch ? 'THR right down' : 'X'})` };
  if (refusal === NO.air) return { say: 'This Ring\'s deck is in a vacuum: nobody steps out onto it. The open Ring has air on its floor (?world=open in the address, before you fly)' };
  return { say: `The walk starts at the Ring's hub: dock there first (${touch ? 'APPROACH, then DOCK' : 'T, then P'}); or on a pad of the open Ring, the drive off` };
}

// The way down the craft's ladder, as the eye sees it: from its sill, over DOWN_S seconds, to the foot, where the core
// already has the walker. Only the view moves. t: s since the walk began; returns the eye's place over where it stands
// and in toward the craft, m, and how far the way is done, 0 to 1.
export const DOWN_S = 2.8;
export function ladderView(t) {
  const u = clamp(t / DOWN_S, 0, 1), k = u * u * (3 - 2 * u), rung = Math.sin(u * 9 * Math.PI) ** 2 * 0.035 * (1 - k);
  return { up: 2.55 * (1 - k) + rung, in: 0.85 * (1 - smooth(0, 0.35, u)), done: u };
}

// How far into the hangar a place is, 0 out of it to 1 ten metres in: how far the eye settles to its light.
export function inHall(s, c) {
  return c > WALK.hangarC0 && c < WALK.hangarC1 && s > WALK.hangarS0 ? smooth(2, 10, WALK.hangarS1 - s) : 0;
}

// Where the hangar's screen is and how it is read: its face's middle, the way it faces, and the eye of whoever leans in to
// it, ring frame. It stands on the bench against the back wall and faces spinward, tipped back a little; the eye is a
// little below the glass's middle, so that what is stuck on under the glass is in the picture with it.
export const SCREEN = { high: 1.19, tip: 0.13, away: 0.57, below: 0.024, wide: 0.4, tall: 0.3 };   // m, rad, m, m, m, m (chosen)
export function screenPose() {
  const th = WALK.screenS / RF, up = scale(outward(th), -1), sp = spinward(th);
  const face = add(scale(sp, Math.cos(SCREEN.tip)), scale(up, Math.sin(SCREEN.tip)));
  const top = add(scale(sp, -Math.sin(SCREEN.tip)), scale(up, Math.cos(SCREEN.tip)));
  const at = overFloor(th, 0, WALK.screenC, SCREEN.high);
  return { at, face, top, eye: add(add(at, scale(face, SCREEN.away)), scale(top, -SCREEN.below)) };
}
// The picture's height in degrees, leant in: the glass and the tape under it, and across it whole on a picture taller than wide.
export const readingFov = (aspect) => (2 * Math.atan(Math.max(0.345, 0.225 / (SCREEN.away * aspect))) * 180) / Math.PI;

// How hot the drive still is, 0 to 1, from when the craft came down (s): the glow it had, going as it cools.
export const COOL_S = 80;
export const cooling = (since) => (since >= 0 && Number.isFinite(since) ? 0.62 * Math.exp(-since / COOL_S) : 0);

// ---- the ball's way, and the Earth's ------------------------------------------------------------

// Where a ball let go so would have gone on the Earth: the same air, the same breeze, the same weight at the floor, but
// a floor that is flat and does not turn, so nothing bends its way. h, m over the floor; vs, vc, vh, m/s against the
// floor, spinward, along the axis and up. air(h): density, kg/m3; wind: [spinward, along], m/s. Returns places every
// step: [m spinward, m along the axis, m up], ending where it comes down (a ball's radius up).
export function earthPath({ h, vs, vc, vh, air, wind = [0, 0], step = 0.02, most = 1500 }) {
  const g = W * W * RF, k = (0.5 * WALK.ballCd * Math.PI * WALK.ball * WALK.ball) / WALK.ballKg, out = [[0, 0, h]];
  const pull = ([s, c, z, us, uc, uh]) => {
    const a = us - wind[0], b = uc - wind[1], q = -k * air(z) * Math.hypot(a, b, uh);
    return [us, uc, uh, q * a, q * b, q * uh - g];
  };
  const go = (p, d, f) => p.map((x, i) => x + d[i] * f);
  let p = [0, 0, h, vs, vc, vh];
  for (let i = 0; i < most; i++) {
    const k1 = pull(p), k2 = pull(go(p, k1, step / 2)), k3 = pull(go(p, k2, step / 2)), k4 = pull(go(p, k3, step));
    const q = p.map((x, j) => x + (step / 6) * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]));
    if (q[2] <= WALK.ball) {   // down between the two
      const f = p[2] > q[2] ? (p[2] - WALK.ball) / (p[2] - q[2]) : 0;
      out.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, WALK.ball]);
      break;
    }
    p = q;
    out.push([p[0], p[1], p[2]]);
  }
  return out;
}

// A place d metres spinward of the angle th0 on the floor, c along the axis and h over the floor, in the ring's frame.
export function overFloor(th0, d, c, h) {
  const th = th0 + d / RF;
  return [(RF - h) * Math.sin(th), c, (RF - h) * Math.cos(th)];
}

// What a throw showed: where the ball came down against where the Earth's would have. ds, dc: m, the ring's ball from
// under where it was let go; earth: earthPath's last place; t: s in the air.
export function throwWords(ds, dc, t, earth) {
  const off = ds - earth[0], far = Math.hypot(ds, dc), mm = Math.abs(off) < 1 ? `${(Math.abs(off) * 100).toFixed(0)} cm` : `${Math.abs(off).toFixed(1)} m`;
  return `${far.toFixed(far < 10 ? 1 : 0)} m in ${t.toFixed(1)} s: down ${mm} ${off >= 0 ? 'spinward' : 'antispinward'} of where the Earth would have put it`;
}

// How hard a throw is, m/s, for how long its key was held: a tap is an easy one.
export const TAP_S = 0.18;
export const throwSpeed = (held) => (held < TAP_S ? 9 : 7 + 17 * clamp((held - TAP_S) / 1.1, 0, 1));

// ---- words for the readouts -------------------------------------------------------------------

const deg = (rad) => `${Math.round((rad * 180) / Math.PI)}°`;

// A bearing (0 spinward, pi/2 along +c) in eight words: round the ring, and toward one rim wall or the other.
export function bearingName(b) {
  const names = ['spinward', 'spinward and the +c wall', 'the +c wall', 'antispinward and the +c wall', 'antispinward',
    'antispinward and the −c wall', 'the −c wall', 'spinward and the −c wall'];
  return names[(((Math.round(b / (Math.PI / 4)) % 8) + 8) % 8)];
}
const signed = (v, digits = 0) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(digits)}`;
export const spokeName = (k) => `${(Math.round(k) % RING.spokes) + 1}`;   // the spokes are numbered 1 to 6 for people

// Where on the rim floor: from the nearest spoke, round the ring, and across the band.
export function floorPlace(s, c) {
  const k = Math.round(s / (S_RIM / RING.spokes)) % RING.spokes;
  const ds = wrapPi(s / RF - k * SECTOR) * RF;
  const along = Math.abs(ds) < WALK.plaza ? `at spoke ${spokeName(k)}'s plaza` : `${fmtDistance(Math.abs(ds))} ${ds > 0 ? 'spinward' : 'antispinward'} of spoke ${spokeName(k)}`;
  const what = { water: 'in the canal', deck: 'over the canal', bank: 'by the canal', promenade: 'on the canal\'s promenade', street: 'on a cross street', plaza: '', lane: 'on a lane', wallpath: 'under the rim wall', grass: '', flightdeck: 'on the flight deck', bulkhead: 'in a bulkhead' }[surfaceAt(s, c)];
  const bulkhead = Math.abs(fromDeck(s)) - SEALED;
  const by = bulkhead >= 0 && bulkhead < 60 ? `, ${bulkhead.toFixed(0)} m from the flight deck's bulkhead` : '';
  return `${along}, c ${signed(c)} m${what ? ` ${what}` : ''}${by}`;
}

// What the walker could do with E, said as the key's hint.
export function useHint(o, touch = false) {
  const key = touch ? 'USE' : 'E';
  const u = Math.round(o.use);
  if (u === USE.board) return `${key}: up the ladder, back aboard`;
  if (u === USE.climb) return `${key}: climb the mast`;
  if (u === USE.off) return `${key}: step off the ladder`;
  if (u === USE.screen) return `${key}: look at the screen`;
  if (u === USE.hatch) return `${key}: go back aboard the craft`;
  if (u === USE.call) return `${key}: call the lift`;
  if (u === USE.ride) return `${key}: ride ${Math.round(o.lift) === LIFT.atHub ? 'down to the floor' : 'up to the hub'}`;
  return '';
}

export const moving = (o) => Math.round(o.where) === WHERE.lift && (Math.round(o.lift) === LIFT.down || Math.round(o.lift) === LIFT.up);

// ---- words out in the open ----

export const outside = (o) => o.open > 0.5 && Math.round(o.where) === WHERE.floor;

// Where on the open floor: in words, and short, for the status line. place: what the land's plan says is there
// (ring-land.js, placeAt: { kind, name, path, crop, game, civic, water }), or null where there is none to ask.
const PADS = Array.from({ length: DECK.pads }, (_, k) => DECK_MID + (k - (DECK.pads - 1) / 2) * DECK.padSpacing);
const WAYS = { walk: 'the river walk', lane: 'a lane', street: 'a street', quay: 'the quay', trail: 'a path', bridge: 'a bridge', jetty: 'a jetty' };
const GAMES = { track: 'the running track', pitch: 'a pitch', courts: 'the courts', dial: 'the turn clock\'s dial', maze: 'the maze', rose: 'the rose garden', bowl: 'the open-air theatre' };
export function openPlace(o, place = null) {
  const { s, c } = o, h = o.h;
  if (o.climbing > 0.5) return { short: 'THE MAST', long: `on the mast's ladder, ${h.toFixed(1)} m up` };
  if (Math.hypot(s - WALK.mastS, c - WALK.mastC) < WALK.grate + 0.1 && h > WALK.mastLow - 0.5) return { short: 'THE MAST', long: `on the mast's grating, ${h.toFixed(0)} m up` };
  if (Math.abs(fromDeck(s)) <= DECK_LEN) {
    if (s > WALK.hangarS0 && s < WALK.hangarS1 && c > WALK.hangarC0 && c < WALK.hangarC1) return { short: 'THE HANGAR', long: 'in the hangar' };
    if (o.craft > 0.5) {
      const d = Math.hypot(wrapPi((s - o.craftS) / RF) * RF, c - o.craftC);
      if (d < 14) return { short: 'THE DECK', long: `by the craft, ${d.toFixed(0)} m from its middle` };
    }
    const k = PADS.reduce((best, p, i) => (Math.hypot(s - p, c) < Math.hypot(s - PADS[best], c) ? i : best), 0), pad = Math.hypot(s - PADS[k], c);
    const end = DECK_LEN - Math.abs(fromDeck(s));
    if (end < 25) return { short: 'THE DECK', long: `on the flight deck, at its ${fromDeck(s) < 0 ? 'antispinward' : 'spinward'} end` };
    return { short: 'THE DECK', long: pad < DECK.padRadius ? `on pad ${k + 1}` : `on the flight deck, ${pad.toFixed(0)} m from pad ${k + 1}` };
  }
  if (!place) return { short: 'THE LAND', long: `on the land, c ${signed(c)} m` };
  const name = place.name || 'the land';
  let what;
  if (o.wading > 0.05 || place.kind === 'water') what = 'in the water';
  else if (place.path) what = `on ${WAYS[place.path] || 'a path'}`;
  else if (place.game) what = `on ${GAMES[place.game] || 'the games ground'}`;
  else if (place.crop) what = `in a field: ${place.crop}`;
  else what = { meadow: 'in a meadow', wood: 'in a wood', town: 'among the houses', park: 'in the park', heath: 'on the heath', garden: 'in the gardens', orchard: 'in an orchard', beach: 'on the shingle', terrace: 'on the terraces', house: 'by a house' }[place.kind] || 'on the land';
  return { short: name.replace(/^the /i, 'THE ').toUpperCase(), long: `${name}, ${what}` };
}

// What a foot meets there, by the names the sound knows its steps by (sound-mix.js): the deck's plates, a bridge's
// boards, paving, gravel, grass.
export function surfaceOn(o, place = null) {
  if (Math.abs(fromDeck(o.s)) <= DECK_LEN || o.climbing > 0.5) return 'deck';
  if (!place) return 'grass';
  if (place.path) return { street: 'paving', quay: 'paving', bridge: 'deck', jetty: 'deck' }[place.path] || 'gravel';
  if (place.game) return { courts: 'tarmac', dial: 'paving', track: 'tarmac' }[place.game] || 'grass';
  return { town: 'paving', house: 'paving', beach: 'gravel', water: 'gravel' }[place.kind] || 'grass';
}

// The way to a place from the walker, in words: near, or how far and which way.
export function wayTo(o, s, c) {
  const ds = wrapPi((s - o.s) / RF) * RF, dc = c - o.c, d = Math.hypot(ds, dc);
  return `${fmtDistance(d)} ${d < 3 ? 'away' : bearingName(Math.atan2(dc, ds)).replace(/the ([+−]c) wall/, '$1')}`;
}

// What the air is like for whoever stands in it: nothing to say of good air, and what to do about thin.
export function airWords(o) {
  if (o.breath <= 0.02) return 'No breath left: your hands are bringing you down';
  if (o.breath < WALK.breathHands) return 'Your hands will not take you higher: go down and breathe';
  if (o.pressure < WALK.breathPa) return 'Thin air: your breath is going. Look round, and go down';
  if (o.pressure < 0.97 * 101325) return 'The top of the air: it thins fast from here';
  return '';
}

function openStatus(o, touch, place) {
  const at = openPlace(o, place), g = `${o.g.toFixed(2)} g`, up = o.h > 1.5 && o.climbing > 0.5 ? ` · ${o.h.toFixed(0)} m up` : '';
  const thin = airWords(o), use = useHint(o, touch);
  const line = `WALK · ${at.short}${up} · ${o.ground > 0.5 ? g : 'in the air'}${o.pressure < 0.97 * 101325 ? ` · AIR ${(o.pressure / 1000).toFixed(0)} kPa` : ''}`;
  if (thin) return { line, hint: thin };
  if (o.climbing > 0.5) return { line, hint: use || (touch ? 'the stick: up and down' : 'W S: up and down') };
  if (use) return { line, hint: use };
  return { line, hint: touch ? 'stick: walk · drag: look · JUMP · RUN · BALL: hold to throw' : 'W A S D: walk · drag or click: look · Shift: run · Space: jump · G held: throw' };
}

function openLines(o, warp, sun, place) {
  const at = openPlace(o, place), kPa = o.pressure / 1000, wind = Math.hypot(o.windS, o.windC);
  const lines = [
    `WALK   T+${fmtClock(o.t)}   TIME ${warp}×   the ring turns once in ${TURN.toFixed(0)} s`,
    `PLACE  ${at.long}`,
    `WEIGHT ${o.ground > 0.5 ? `${o.g.toFixed(3)} g` : 'in the air'}   ω²r ${o.centrifugal.toFixed(3)} m/s²${o.wading > 0.05 ? `   wading, ${o.wading.toFixed(1)} m` : ''}`,
    `AIR    ${kPa.toFixed(kPa < 10 ? 2 : 1)} kPa, ${(100 * o.sigma).toFixed(0)}% of the floor's${o.breath < 0.995 ? `   breath ${(100 * o.breath).toFixed(0)}%` : `   breeze ${wind.toFixed(1)} m/s ${bearingName(Math.atan2(o.windC, o.windS)).replace(/the ([+−]c) wall/, '$1')}`}`,
    `SPEED  ${o.speed.toFixed(2)} m/s   spinward ${signed(o.vs, 2)}   along the axis ${signed(o.vc, 2)}${Math.abs(o.vh) > 0.05 ? `   up ${signed(o.vh, 2)}` : ''}`,
    coriolisLine(o),
  ];
  if (o.craft > 0.5) lines.push(`CRAFT  ${wayTo(o, o.craftS, o.craftC)}`);
  results(lines, o);
  if (sun) lines.push(sunLine(sun));
  return lines;
}

function coriolisLine(o) {
  const cor = Math.hypot(o.corS, o.corC, o.corH);
  if (cor <= 1e-4) return 'CORIOLIS none: at rest in the ring';
  let say;
  if (Math.abs(o.corH) >= Math.abs(o.corS)) {
    const part = o.ground > 0.5 && o.centrifugal > 0 ? `: ${o.corH < 0 ? 'heavier' : 'lighter'} by ${((100 * Math.abs(o.corH)) / o.centrifugal).toFixed(1)} %` : '';
    say = `${o.corH < 0 ? 'down' : 'up'}${part}`;
  } else say = o.corS > 0 ? 'spinward' : 'antispinward';
  return `CORIOLIS ${cor.toFixed(3)} m/s² ${say}`;
}

function results(lines, o) {
  if (o.jumps > 0) lines.push(`JUMP   ${o.jumpRise.toFixed(2)} m up, ${o.jumpT.toFixed(2)} s, came down ${(Math.abs(o.jumpDs) * 1000).toFixed(0)} mm ${o.jumpDs >= 0 ? 'spinward' : 'antispinward'}`);
  if (o.ballFalls > 0 || Math.round(o.ball) === BALL.flying) {
    lines.push(o.ballFalls > 0
      ? `BALL   fell ${o.ballT.toFixed(2)} s, came down ${(Math.abs(o.ballDs) * 1000).toFixed(0)} mm ${o.ballDs >= 0 ? 'spinward' : 'antispinward'} of straight below`
      : 'BALL   falling');
  }
}

function sunLine(sun) {
  const shines = sun.reach > 0.5;
  const where2 = sun.el < 0 ? `${deg(-sun.el)} below the level` : `${deg(sun.el)} up, toward ${bearingName(sun.bearing)}`;
  const when = sun.next === null ? '' : ` · ${shines ? 'sets' : 'shines in'} in ${sun.next} s`;
  return `SUN    ${where2}: ${shines ? 'shining in' : sun.el < 0 ? 'the ring\'s night' : 'in shade'}${when}`;
}

// Up against the side of the lift's housing that has no door, the one that is seen from the hatch: all of it a blank wall.
const atLiftsBack = (o) => { const round = 2 * Math.PI * WALK.lobby, s = o.s - Math.round(o.s / round) * round, half = WALK.car / 2 + WALK.shaftWall; return Math.abs(s) < half + 1.5 && o.c > WALK.liftC - half - 16 && o.c < WALK.liftC; };

// The status line and its hint: where the walker is, and what they can do next. place: the open land's, there.
export function walkStatus(o, warp = 1, touch = false, place = null) {
  if (outside(o) && !(o.aboard > 0.5)) return openStatus(o, touch, place);
  const g = `${o.g.toFixed(o.g < 0.1 ? 3 : 2)} g`;
  const where = Math.round(o.where), lift = Math.round(o.lift);
  let line;
  if (o.aboard > 0.5) line = 'WALK · BACK ABOARD';
  else if (where === WHERE.hub) line = `WALK · THE HUB · ${g}`;
  else if (where === WHERE.floor) line = `WALK · THE FLOOR · ${g}`;
  else if (lift === LIFT.down || lift === LIFT.up) line = `WALK · LIFT ${spokeName(o.spoke)} · ${lift === LIFT.down ? 'DOWN' : 'UP'} · ${fmtDistance(o.liftR)} from the axis · ${g}`;
  else line = `WALK · LIFT ${spokeName(o.spoke)} · AT THE ${lift === LIFT.atHub ? 'HUB' : 'FLOOR'} · ${g}`;
  const use = useHint(o, touch);
  const faster = touch ? 'TIME +: faster' : '.: time faster';
  let hint;
  if (moving(o)) hint = `holding the rail${warp < 10 ? ` · ${faster}` : ''}`;
  else if (use) hint = use;
  else if (where === WHERE.hub && atLiftsBack(o)) hint = 'the lift\'s door is on the far side: follow the yellow line round';
  else hint = touch ? 'stick: walk · drag: look · JUMP · RUN' : 'W A S D: walk · drag or click: look · Shift: run · Space: jump';
  return { line, hint };
}

// The readouts' lines. sun: sunFor's answer, or null; place: the open land's, where the walker is.
export function walkLines(o, warp, sun, place = null) {
  if (outside(o)) return openLines(o, warp, sun, place);
  const where = Math.round(o.where), lift = Math.round(o.lift);
  let spot;
  if (where === WHERE.hub) spot = `the hub's lobby, ${o.r.toFixed(0)} m from the axis`;
  else if (where === WHERE.lift) spot = `lift ${spokeName(o.spoke)}'s car, ${fmtDistance(o.liftR)} from the axis`;
  else spot = `the floor, ${floorPlace(o.s, o.c)}`;
  const felt = Math.hypot(o.feltS, o.feltC, o.feltH);
  const tilt = felt > 1e-6 ? Math.acos(clamp(-o.feltH / felt, -1, 1)) : 0;
  const weight = o.ground > 0.5 ? `${o.g.toFixed(3)} g   ω²r ${o.centrifugal.toFixed(3)} m/s²   ${deg(tilt)} off the floor's up` : `in the air   ω²r ${o.centrifugal.toFixed(3)} m/s²`;
  const lines = [
    `WALK   T+${fmtClock(o.t)}   TIME ${warp}×   the ring turns once in ${TURN.toFixed(0)} s`,
    `PLACE  ${spot}`,
    `WEIGHT ${weight}`,
    `SPEED  ${o.speed.toFixed(2)} m/s   spinward ${signed(o.vs, 2)}   along the axis ${signed(o.vc, 2)}${Math.abs(o.vh) > 0.05 ? `   up ${signed(o.vh, 2)}` : ''}`,
  ];
  lines.push(coriolisLine(o));
  if (where === WHERE.lift || lift === LIFT.down || lift === LIFT.up) {
    const state = { [LIFT.atHub]: 'at the hub', [LIFT.down]: 'going down', [LIFT.atFloor]: 'at the floor', [LIFT.up]: 'going up' }[lift];
    lines.push(`LIFT   ${spokeName(o.spoke)}: ${state}, ${fmtDistance(o.liftR)} from the axis, ${Math.abs(o.liftV).toFixed(1)} m/s`);
  }
  results(lines, o);
  if (sun) lines.push(sunLine(sun));
  return lines;
}

// The same lines on a phone's narrow screen: six at most, the spaces closed up. Where they are, the moment's
// results (the lift, the last jump, the ball) come before the speed and Coriolis's push, which change each
// frame anyway: they are what was tried, and the first five lines alone left them off the screen.
export function walkLinesNarrow(lines, most = 6) {
  const head = lines.slice(0, 3);
  const tried = lines.filter((l) => /^(AIR|LIFT|JUMP|BALL) /.test(l));
  const rest = lines.filter((l) => /^(SPEED|CORIOLIS) /.test(l));
  return [...head, ...tried, ...rest].slice(0, most).map((l) => l.replace(/ {2,}/g, ' ').replace(/^(AIR .* kPa), \d+% of the floor's/, '$1 ·'));
}

// The few of them that a walker looks at, where all of them would cover the picture (hud.js, everything): where they are, what they
// weigh, what they have just tried, which way the craft is, and the Sun. Each to what is said first in it.
export function walkFew(lines) {
  const kept = lines.filter((l) => /^(WALK|PLACE|WEIGHT|LIFT|JUMP|BALL|CRAFT|SUN) /.test(l));
  return kept.map((l) => (/^WALK/.test(l) ? l.replace(/ {3}the ring turns.*$/, '') : /^WEIGHT/.test(l) ? l.replace(/ {3}.*$/, '') : l.replace(/^(SUN +)[^:]*: /, '$1')));   // the Sun's: whether it shines, and for how long
}
// How to walk, said first for somebody who has just stepped out, before what the thing beside them does.
export const FIRST_S = 9;
export const firstSteps = (hint, touch = false) => {
  const how = touch ? 'the stick: walk · drag: look' : 'W A S D: walk · drag: look · Shift: run';
  return /walk · /.test(hint) || !hint ? hint || how : `${how} · ${hint}`;
};

export { clamp, length };
