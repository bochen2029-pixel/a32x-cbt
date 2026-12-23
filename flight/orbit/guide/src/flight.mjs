// flight.mjs: the flights the manual draws, flown for it. Every curve, place and number in the drawings that
// belongs to a flight comes from here: the core itself (build-wasm/orbit_core.js, the page's own), stepped at its
// fixed step by its own crews, and what it said as it went. Nothing is smoothed, fitted or typed in. Node
// built-ins and the page's plain modules only. MIT.

import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUTO, Core, DT, HUB_PORT_M, PH, RING, SAS, START, STANDOFF_M } from '../../web/src/core.js';
import { RE, WE, add, bodyAxes, cross, dot, inertialToEcef, length, scale, siteAxes, sub, unit } from '../../web/src/frames.js';

const here = dirname(fileURLToPath(import.meta.url));
export const orbit = resolve(here, '..', '..');
export const CORE = resolve(process.env.ORBIT_CORE || join(orbit, 'build-wasm', 'orbit_core.js'));
const D2R = Math.PI / 180;

export const header = (name) => readFileSync(join(orbit, 'core', name), 'utf8');

/** A header's #define, or its enum's constant with a value, as a number. */
export function defined(text, name) {
  const m = text.match(new RegExp(`\\b${name}\\s*=?\\s*(-?[0-9][0-9.eE+-]*)`));
  if (!m) throw new Error(`no ${name} in the header`);
  return Number(m[1]);
}

/** A constant of the core's own (internal.h: "NAME = 12.3"). */
export function constant(text, name) {
  const m = text.match(new RegExp(`\\b${name}(?:\\[[0-9]*\\])?\\s*=\\s*([^,;]+)`));
  if (!m) throw new Error(`no ${name} in internal.h`);
  return m[1].trim();
}

/** The readouts of a block, by the header's own enum: OC_RET_TD_SINK becomes tdSink. */
export function readoutNames(text, first, count, prefix) {
  const body = text.slice(text.indexOf(first), text.indexOf(count, text.indexOf(first))).replace(/\/\*[\s\S]*?\*\//g, '');
  const names = [...body.matchAll(/\b(OC_[A-Z0-9_]+)\b/g)].map((m) => m[1]).filter((n, i, a) => a.indexOf(n) === i && n.startsWith(prefix));
  return names.map((n) => n.slice(prefix.length).replace(/_DEG$/, '').toLowerCase().replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase()));
}

const BLOCKS = [
  ['dock', 'orbit_dock.h', 'OC_DOCK_DOCKED = 0', 'OC_DOCK_COUNT', 'OC_DOCK_', '_oc_dock_out', '_oc_dock_out_len'],
  ['ret', 'orbit_return.h', 'OC_RET_PHASE = 0', 'OC_RET_COUNT', 'OC_RET_', '_oc_return_out', '_oc_return_out_len'],
  ['deck', 'orbit_deck.h', 'OC_DECK_PHASE = 0', 'OC_DECK_COUNT', 'OC_DECK_', '_oc_deck_out', '_oc_deck_out_len'],
];

// Which Ring the flights are flown at: the roofed one, or the open one with air on its floor (orbit_ring_air.h).
let WORLD = 0;
export const inWorld = (name) => { WORLD = name === 'open' ? 1 : 0; };

/** The core, with docking's, the deck's and the flight home's readouts by name. */
export async function fresh() {
  if (!existsSync(CORE)) throw new Error(`no core at ${CORE}: build it first (flight/orbit/README.md, "Build and test")`);
  const core = new Core(await createRequire(import.meta.url)(CORE)());
  for (const [key, file, first, count, prefix, out, len] of BLOCKS) core.addBlock(key, out, len, readoutNames(header(file), first, count, prefix));
  core.reset(START);
  if (core.m._oc_world && core.m._oc_world(WORLD) !== WORLD) throw new Error('the core would not have that world');
  core.read();
  return core;
}

const site = siteAxes(START.lat, START.lon);
const toEcef = (d) => add(add(scale(site.east, d[0]), scale(site.north, d[1])), scale(site.up, d[2]));
/** A site-frame direction, or a place, among the stars at time t (ECI; the frame coincides with the Earth's at t = 0). */
export const dirEci = (d, t) => inertialToEcef(toEcef(d), -t);
export const placeEci = (p, t) => dirEci([p[0], p[1], p[2] + RE], t);

// What is kept of each moment. The readouts by name, and three things worked from them: where the craft is over
// the ground from the brakes (downrange, m along the great circle), and where it is in the Ring's own frame,
// turning with it: [across: along the axis, r: from the axis, a: round from spoke 0, spinward], and its place
// against the Ring among the stars, in the axes of the moment the record began.
function moment(core, more = {}) {
  const s = core.s;
  const P = [s.siteE, s.siteN, s.siteU], up = unit([P[0], P[1], P[2] + RE]);
  return { ...s, downrange: RE * Math.acos(Math.min(1, Math.max(-1, up[2]))), ...more };
}

export function ringPlace(core) {
  const s = core.s;
  const P = [s.siteE, s.siteN, s.siteU], R = [s.ringE, s.ringN, s.ringU], ax = [s.ringAxE, s.ringAxN, s.ringAxU], ref = [s.ringRefE, s.ringRefN, s.ringRefU];
  const rel = sub(P, R), side = cross(ref, ax);   // the core's: spoke k along sin ref + cos (ref x axis)
  const x = dot(rel, ref), z = dot(rel, side), y = dot(rel, ax);
  const nose = bodyAxes([s.qw, s.qx, s.qy, s.qz]).fwd, top = scale(bodyAxes([s.qw, s.qx, s.qy, s.qz]).down, -1);
  const inRing = (v) => [dot(v, ref), dot(v, ax), dot(v, side)];
  return { y, r: Math.hypot(x, z), a: Math.atan2(x, z), x, z, nose: inRing(nose), top: inRing(top) };
}

/** Fly until a test holds, keeping a moment every `every` seconds and one wherever `mark` changes. */
function record(core, { until, every = 1, mark = () => 0, keep = (c) => moment(c), limit = 2e4 }) {
  const out = [], per = Math.max(1, Math.round(every / DT)), start = core.s.t;
  let was = mark(core);
  out.push(keep(core));
  while (!until(core)) {
    if (core.s.crashed > 0) throw new Error(`the craft crashed at ${core.s.t.toFixed(1)} s`);
    if (core.s.t - start > limit) throw new Error(`not done after ${limit} s`);
    const now0 = mark(core);
    for (let i = 0; i < per; i++) { core.step(1); if (mark(core) !== now0 || until(core)) break; }
    out.push(keep(core));
    was = mark(core);
  }
  return out;
}

const round = Math.round;

/** The crew from 17C to orbit, a moment every half second. */
export async function climb() {
  const core = await fresh();
  const track = record(core, { until: (c) => c.s.phase >= PH.orbit && c.s.t > 765, every: 0.5, mark: (c) => round(c.s.phase) * 10 + (c.s.onGround > 0.5 ? 1 : 0) + (c.s.gear > 0.5 ? 2 : 0) });
  return { track, hash: core.hash() };
}

/** From orbit to docked, let go, and home: test_return's lands_after_undocking, the crew's whole loop. */
export async function loop() {
  const core = await fresh();
  const at = (c) => moment(c, { ring: ringPlace(c), dock: { ...c.dock }, ret: { ...c.ret } });
  record(core, { until: (c) => c.s.phase >= PH.orbit, every: 10 });
  core.auto(AUTO.dock);
  const docking = record(core, { until: (c) => round(c.dock.phase) === 5, every: 2, mark: (c) => round(c.dock.phase), keep: at });
  core.step(round(10 / DT));
  const docked = at(core);
  core.m._oc_undock();
  core.auto(AUTO.return);
  core.read();
  const home = [at(core)];
  const phases = (c) => round(c.ret.phase);
  home.push(...record(core, { until: (c) => phases(c) >= 5, every: 10, mark: phases, keep: at }).slice(1));
  home.push(...record(core, { until: (c) => phases(c) >= 7, every: 2, mark: phases, keep: at }).slice(1));
  home.push(...record(core, { until: (c) => phases(c) >= 10, every: 0.25, mark: (c) => phases(c) * 10 + (c.ret.touched > 0.5 ? 1 : 0), keep: at }).slice(1));
  return { docking, docked, home };
}

/** From the hold point onto the deck, ten seconds there, and off it again to the hold point. */
export async function deck() {
  const core = await fresh();
  const at = (c) => moment(c, { ring: ringPlace(c), deck: { ...c.deck } });
  record(core, { until: (c) => c.s.phase >= PH.orbit, every: 10 });
  core.auto(AUTO.approach);
  record(core, { until: (c) => c.s.portRange < 5 && Math.hypot(c.s.vrelE, c.s.vrelN, c.s.vrelU) < 0.9, every: 5 });
  core.step(round(30 / DT));
  const t0 = core.s.t;
  core.auto(AUTO.deck);
  core.read();
  const phase = (c) => round(c.deck.phase) * 10 + (c.deck.onDeck > 0.5 ? 1 : 0);
  const landing = record(core, { until: (c) => round(c.deck.phase) === 7 && round(c.s.auto) === AUTO.off, every: 0.25, mark: phase, keep: at });
  core.step(round(10 / DT));
  const t1 = core.s.t;
  core.auto(AUTO.takeoff);
  core.read();
  const takeoff = record(core, { until: (c) => round(c.s.auto) !== AUTO.takeoff, every: 0.25, mark: phase, keep: at });
  return { t0, landing, t1, takeoff };
}

export { AUTO, DT, HUB_PORT_M, PH, RE, RING, SAS, START, STANDOFF_M, WE, D2R, dot, length };

/** A lift from the hub's lobby to the floor, a moment every second: orbit_walk.h's readouts. */
export async function ride() {
  const { LIFT, PLACE, WalkCore } = await import('../../web/src/walk-core.js');
  const core = await fresh(), walk = new WalkCore(core.m), out = [];
  walk.reset(PLACE.lift);
  const hands = { fwd: 0, right: 0, heading: walk.o.heading, pitch: 0, run: false, jump: false, use: false };
  walk.controls({ ...hands, use: true });
  walk.step(1);
  walk.controls(hands);
  const t0 = walk.o.t;
  while (Math.round(walk.o.lift) !== LIFT.atFloor) {
    out.push({ ...walk.o, t: walk.o.t - t0 });
    walk.step(50);
    if (walk.o.t - t0 > 1000) throw new Error('the lift has not come down in 1,000 s');
  }
  out.push({ ...walk.o, t: walk.o.t - t0 });
  return out;
}

const walker = async () => { const w = await import('../../web/src/walk-core.js'), core = await fresh(); return { ...w, walk: new w.WalkCore(core.m) }; };
const STILL = { fwd: 0, right: 0, heading: 0, pitch: 0, run: false, jump: false, use: false };

/** On foot, by the walk's own core: a jump in the hub's lobby, a jump and a dropped ball on the floor, a walk and a run
    each way round, and the floor's plan. Places in the Ring's frame: r from the axis, a round it, spinward. */
export async function onFoot() {
  const { PLACE, walk, BOX, WHERE } = await walker();
  const place = () => ({ t: walk.o.t, r: walk.o.r, a: walk.o.theta, h: walk.o.h, g: walk.o.g });
  const leap = (where) => {
    walk.reset(where); walk.controls(STILL); walk.step(50);
    const t0 = walk.o.t, out = [place()];
    walk.controls({ ...STILL, jump: true }); walk.step(1); walk.controls(STILL);
    const every = where === PLACE.hatch ? 10 : 1;
    while (walk.o.jumps < 1 && walk.o.t - t0 < 60) { out.push(place()); walk.step(every); }
    out.push(place());
    return { path: out.map((p) => ({ ...p, t: p.t - t0 })), rise: walk.o.jumpRise, time: walk.o.jumpT, along: walk.o.jumpDs };
  };
  const lobby = leap(PLACE.hatch), floor = leap(PLACE.floor);
  walk.reset(PLACE.floor); walk.controls(STILL); walk.step(50);
  walk.ball(2, 0);
  const ball = [], b0 = walk.o.t; const at = () => ({ t: walk.o.t - b0, r: Math.hypot(walk.o.ballX, walk.o.ballZ), a: Math.atan2(walk.o.ballX, walk.o.ballZ) });
  ball.push(at());
  while (walk.o.ballFalls < 1 && walk.o.t - b0 < 5) { walk.step(1); ball.push(at()); }
  const drop = { path: ball, time: walk.o.ballT, along: walk.o.ballDs };
  const pace = (fwd, run) => { walk.reset(PLACE.floor); walk.controls(STILL); walk.step(50); walk.controls({ ...STILL, right: 1 }); walk.step(300); walk.controls({ ...STILL, fwd, run }); walk.step(150); let s = 0, v = 0; for (let i = 0; i < 100; i++) { walk.step(1); s += walk.o.g; v += walk.o.vs; } return { g: s / 100, v: v / 100 }; };
  const still = (() => { walk.reset(PLACE.floor); walk.controls(STILL); walk.step(100); return { g: walk.o.g, v: 0 }; })();
  const paces = { still, walkWith: pace(1, false), walkAgainst: pace(-1, false), runWith: pace(1, true), runAgainst: pace(-1, true) };
  return { lobby, floor, drop, paces, boxes: walk.boxes().filter((b) => Math.round(b.zone) === WHERE.floor).map((b) => ['kind', 's', 'half', 'c0', 'c1', 'h0', 'h1'].map((k) => Math.round(b[k] * 100) / 100)), kinds: BOX };
}

/** The start points (orbit_scene.h), each as the core leaves the craft there: who has it, and where it is. null: not built. */
export async function starts() {
  const { SCENE } = await import('../../web/src/scenes-cards.js'), core = await fresh(), out = {};
  for (const [name, n] of Object.entries(SCENE)) { const ok = core.m._oc_scene(n); core.read(); out[name] = ok ? { t: core.s.t, auto: Math.round(core.s.auto), alt: core.s.alt, tas: core.s.tas, vorb: core.s.vorb, prop: core.s.prop, throttle: core.s.throttle, g: core.s.g } : null; }
  return out;
}

/** The crew's climb as the ground hears it (orbit_boom.h): each half second, whether the shocks leaving the craft now will come
    down, where, when and how hard; the shaking aboard; and the ear beside the runway. null in a build without that part. */
export async function boom() {
  const core = await fresh();
  if (!core.m._oc_boom_out) return null;
  const names = readoutNames(header('orbit_boom.h'), 'OC_BOOM_MACH = 0', 'OC_BOOM_COUNT', 'OC_BOOM_'), ear = readoutNames(header('orbit_boom.h'), 'OC_BOOM_EAR_ON = 0', 'OC_BOOM_EAR_COUNT', 'OC_BOOM_EAR_'), h = () => core.m.HEAPF64;
  const read = (at, list) => Object.fromEntries(list.map((k, i) => [k, h()[(at >> 3) + i]]));
  const out = [];
  while (core.s.t < 420) {
    core.step(25);
    const b = read(core.m._oc_boom_out(), names), e = read(core.m._oc_boom_ears_out(), ear);
    if (core.s.t < 40) continue;
    const [la0, lo0, la1, lo1] = [START.lat, START.lon, b.groundLat, b.groundLon].map((v) => (v * Math.PI) / 180), far = b.reaches > 0.5 ? 2 * RE * Math.asin(Math.sqrt(Math.sin((la1 - la0) / 2) ** 2 + Math.cos(la0) * Math.cos(la1) * Math.sin((lo1 - lo0) / 2) ** 2)) : null;
    out.push({ ...moment(core), boom: b, ear: e, far });
  }
  return out;
}

/** The open Ring's air by the height over its floor, every half metre (orbit_ring_air.h): [h, density, pressure, share of the floor's]. */
export async function ringAir() {
  const core = await fresh(); if (!core.m._oc_ring_air) return null;
  const p = core.m._malloc(40), out = [];
  for (let h = 0; h <= 60; h += 0.5) { core.m._oc_ring_air(h, 0, p); const a = core.m.HEAPF64.slice(p / 8, p / 8 + 5); out.push([h, a[0], a[1], a[4]]); }
  return out;
}

/** The climb flown wrong on purpose: by the director's cues in everything but the pitch, `off` degrees over or under it from half a
    kilometre up until the air is behind; or with the throttle never eased. Then the crew has it back, and what it cost is read off in orbit. */
export async function spoiled() {
  const clamp = (v) => Math.max(-1, Math.min(1, v)), wrap = (d) => ((d + 540) % 360) - 180, out = [];
  for (const [off, open] of [[0, 0], [10, 0], [20, 0], [-10, 0], [-20, 0], [0, 1]]) {
    const core = await fresh(), track = []; while (core.s.t < 45) core.step(5);
    core.auto(AUTO.off); core.read(); let q = 0, handed = 0;
    while (core.s.phase < PH.orbit) {
      if (core.s.t > 1500 || core.s.crashed > 0) throw new Error(`the climb ${off} degrees off never came to orbit`);
      if (!handed && core.s.alt >= 38600) { handed = core.s.t; core.auto(AUTO.crew); core.read(); }
      if (!handed) { const e = core.s.fdPitch + (core.s.alt > 500 ? off * Math.min(1, (core.s.alt - 500) / 2500) : 0) - core.s.pitch; core.controls({ pitch: clamp(e / 10), roll: clamp(wrap(core.s.fdBank - core.s.roll) / 60), yaw: 0, throttle: open ? 1 : core.s.fdThrottle, tx: 0, ty: 0, tz: 0, gear: false, brake: 0 }); }
      core.step(5); q = Math.max(q, core.s.qbar);
      if (core.s.alt < 60000 && (!track.length || core.s.t - track[track.length - 1].t >= 0.95)) { const m = moment(core); track.push({ t: m.t, alt: m.alt, downrange: m.downrange, pitch: m.pitch, tas: m.tas }); }
    }
    core.step(round(60 / DT));
    out.push({ off, open: Boolean(open), track, q, t: core.s.t - 60, left: core.s.prop, apo: core.s.apo, peri: core.s.peri, ring: core.s.ringRange });
  }
  return out;
}

/** The display (orbit_show.h): thrust vectoring's figures flown over the field by the crew that flies them, from the runway: a moment every
    tenth of a second, [t, east, north, height, nose, top, airspeed, attack, throttle, load, figure, setting, turned], rounded. null: not built. */
export async function display() {
  if (!existsSync(join(orbit, 'core', 'orbit_show.h'))) return null;
  const core = await fresh(); if (!core.m._oc_show_out) return null;
  const H = header('orbit_show.h'), names = readoutNames(H, 'OC_SHOW_FIGURE = 0', 'OC_SHOW_COUNT', 'OC_SHOW_'), read = () => { const at = core.m._oc_show_out() >> 3; return Object.fromEntries(names.map((k, i) => [k, core.m.HEAPF64[at + i]])); }, r = (v, d) => Math.round(v * 10 ** d) / 10 ** d, out = [];
  core.auto(AUTO.show); core.read(); if (Math.round(core.s.auto) !== AUTO.show) throw new Error(`the display was refused: ${read().why}`);
  for (let i = 0; i < 6000; i++) {
    const s = core.s, w = read(); if (Math.round(s.auto) !== AUTO.show) break; if (s.crashed > 0) throw new Error('the display crashed');
    const a = bodyAxes([s.qw, s.qx, s.qy, s.qz]), up = scale(a.down, -1);
    out.push([r(s.t, 2), r(s.siteE, 1), r(s.siteN, 1), r(s.alt, 1), a.fwd.map((q) => r(q, 4)), up.map((q) => r(q, 4)), r(s.tas, 1), r(s.alpha, 1), r(s.throttle, 3), r(s.g, 2), Math.round(w.figure), Math.round(w.setting), r(w.turned, 1)]);
    core.step(5);
  }
  return { centre: [read().centreE, read().centreN], moments: out };
}

/** The autoland (orbit_autoland.h) from the hold point to the pad, a moment every quarter of a second from where it leaves. null: not built. */
export async function autoland() {
  if (!existsSync(join(orbit, 'core', 'orbit_autoland.h')) || !AUTO.autoland) return null;
  const core = await fresh(); if (!core.m._oc_autoland_out || WORLD !== 1) return null;
  const names = readoutNames(header('orbit_autoland.h'), 'OC_AL_PHASE = 0', 'OC_AL_COUNT', 'OC_AL_'), al = () => { const at = core.m._oc_autoland_out() >> 3; return Object.fromEntries(names.map((k, i) => [k, core.m.HEAPF64[at + i]])); };
  record(core, { until: (c) => c.s.phase >= PH.orbit, every: 10 }); core.auto(AUTO.approach);
  record(core, { until: (c) => c.s.portRange < 5 && Math.hypot(c.s.vrelE, c.s.vrelN, c.s.vrelU) < 0.9, every: 5 }); core.step(round(30 / DT));
  core.auto(AUTO.autoland); core.read(); if (Math.round(core.s.auto) !== AUTO.autoland) throw new Error('the autoland was refused');
  const t0 = core.s.t, out = record(core, { until: () => Math.round(al().phase) >= 8, every: 0.25, mark: () => Math.round(al().phase), keep: (c) => moment(c, { ring: ringPlace(c), deck: { ...c.deck }, al: al() }) });
  core.step(round(3 / DT)); out.push(moment(core, { ring: ringPlace(core), deck: { ...core.deck }, al: al() }));
  return { t0, landing: out };
}

/** On foot on the open flight deck (orbit_walk.h): up the mast by its ladder, holding forward, until the hands stop for want of breath and
    bring the walker down, a moment every half second; how long the breath lasts on the upper grating; and a ball let go beside the mast from
    twenty and thirty metres up, [spinward of straight under, height over the deck] every fiftieth of a second. null: not built, or the roofed Ring. */
export async function mast() {
  const { WalkCore, WALK, PLACE, USE } = await import('../../web/src/walk-core.js'), { SCENE } = await import('../../web/src/scenes-cards.js');
  if (!WALK.mast || WORLD !== 1) return null;
  const core = await fresh(); if (!core.m._oc_scene || !core.m._oc_scene(SCENE.deck)) return null; core.read();
  const walk = new WalkCore(core.m), RING9 = defined(header('orbit_core.h'), 'OC_RING_FLOOR_M'), ahead = { ...STILL, fwd: 1, heading: Math.PI / 2 }, press = () => { walk.controls({ ...STILL, heading: Math.PI / 2, use: true }); walk.step(1); walk.controls(STILL); };
  const foot = () => { walk.reset(PLACE.craft); if (!walk.put(WALK.mastS, WALK.mastC - 2.2) || Math.round(walk.o.use) !== USE.climb) throw new Error('no ladder at the mast'); press(); walk.controls(ahead); };
  walk.reset(PLACE.craft); const beside = { s: walk.o.s, c: walk.o.c, craft: [walk.o.craftS, walk.o.craftC, walk.o.craftTurn] };
  foot(); const t0 = walk.o.t, up = [], at = () => ({ t: walk.o.t - t0, h: walk.o.h, p: walk.o.pressure, sigma: walk.o.sigma, g: walk.o.g, breath: walk.o.breath, brought: Math.round(walk.o.climbing) === 2 });
  up.push(at()); for (let i = 0; i < 400; i++) { walk.step(25); up.push(at()); if (up.length > 3 && up[up.length - 2].brought && !up[up.length - 1].brought) break; }
  foot(); while (walk.o.h < WALK.mastHigh && walk.o.t - t0 < 1000) walk.step(1); press(); const t1 = walk.o.t; while (walk.o.breath > 0 && walk.o.t - t1 < 300) walk.step(1); const breath = walk.o.t - t1, pressure = walk.o.pressure;
  const falls = [WALK.mastLow, WALK.ballHigh].map((h) => { walk.reset(PLACE.craft); walk.put(WALK.mastS + 8, WALK.mastC); walk.controls(STILL); walk.step(50); walk.ball(h, 0); const place = () => { const r = Math.hypot(walk.o.ballX, walk.o.ballZ), a = Math.atan2(walk.o.ballX, walk.o.ballZ); return [a, RING9 - r]; }, first = place(), out = [first], b0 = walk.o.t; while (walk.o.ballFalls < 1 && walk.o.t - b0 < 20) { walk.step(1); out.push(place()); } return { h, path: out.map(([a, y]) => [(((a - first[0]) + 3 * Math.PI) % (2 * Math.PI) - Math.PI) * RING9, y]), time: walk.o.ballT, along: walk.o.ballDs, across: walk.o.ballDc }; });
  return { plan: Object.fromEntries(['mastS', 'mastC', 'mast', 'mastW', 'mastLow', 'mastHigh', 'grate', 'hangarS0', 'hangarS1', 'hangarC0', 'hangarC1', 'hangarTall', 'tall', 'climb', 'endTall', 'ladderX', 'ladderY'].map((k) => [k, WALK[k]])), beside, up, breath, pressure, falls, floor: walk.reset(PLACE.craft).pressure };
}
