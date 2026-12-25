// sound.js — the flight, heard: the page's part of the sound. It listens to the core's readouts each frame, has
// sound-mix.js say what they sound like, and plays that on the instrument (sound-engine.js), whose every sound is made as
// it plays: there is no sound file, no sample and no recording anywhere, and nothing is fetched. It starts on the pilot's
// first key or tap (a browser allows no sound before one), has the SOUND button and the Y key to mute, and gives the rest
// of the page ctx.sound, through which another part plays a moment of its own. The sound only listens: it reads the
// readouts and writes nothing back. MIT.

import KDFW from '../../../web/data/kdfw.json' with { type: 'json' };
import { validateAirport } from '../../../web/src/airport-layout.js';
import { RING } from './core.js';
import { ilsGeometry } from './fd-hud.js';
import { heightOf } from './frames.js';
import { AIR_TOP_M, airAt, airTable, sigmaIn } from './ring-air.js';
import { LAND_PLAN, landHeard, newPlace } from './sound-land.js';
import { lifeHeard, newLife, ringLife, sunAt } from './sound-life.js';
import { needleOf, newWatch, watchFor } from './sound-alerts.js';
import { rng } from './sound-beds.js';
import { joinSound, joined, onJoin, taken } from './sound-bus.js';
import { CUES, Engine, FIRST_BEDS, SHARED, fin } from './sound-engine.js';
import {
  C0, NOZZLE_AFT, RHO0, airOf, bodyRates, boomStrength, carried, conePassed, creakRate, detect, detectDeck, heatOf, jetBorne, jetWork, joints, mix,
  newDeckEvents, newDeckMemory, newEvents, newInputs, newMemory, newMix, thrusting, tickRate, toCamera, turnRate, turning,
} from './sound-mix.js';
import { BELLS, BELL_C, GIVES_BACK, arcTo, bellArc, bellsStruck, breezeAt, inRing, mirrors, sunSpoke, throughRing } from './sound-ring.js';
import { canalHeard, detectWalk, draughtAt, liftHeard, newWalkEvents, newWalkMemory, toListener, underfoot, winded } from './sound-walk.js';
import { WALK } from './walk-core.js';
import { viewAxes } from './walk-math.js';

export { CUES, Engine, REF_LUFS, TRIM } from './sound-engine.js';   // for the tests

const SCENES = { flight: 0, ring: 1, hub: 2, car: 3 };
const SETTABLE = ['heat', 'lift', 'walk', 'surface', 'path'];
const WALK_KEYS = ['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
// What a browser counts as the pilot acting: a key, a mouse button going down, a finger coming up.
const GESTURES = ['keydown', 'mousedown', 'pointerup', 'touchend', 'click'];
const WHERE_SCENE = [2, 3, 1];   // the walk's WHERE (hub, lift, floor) as a scene

// ---- the page's part ----------------------------------------------------------------------------

const st = {
  ctx: null, ac: null, engine: null, button: null,
  wanted: true,        // the pilot has not muted it
  failed: '',          // why there is no sound, if there is none
  faults: 0,           // the frames of it that failed
  soonFor: '',         // what was last asked for ahead of its time (soon)
  volume: 0.7,
  toggledAt: -1e9,     // when it was last started or muted, ms: one press is one change
  inputs: newInputs(), mix: newMix(), events: newEvents(), memory: newMemory(),
  deckEvents: newDeckEvents(), deckMemory: newDeckMemory(), walkEvents: newWalkEvents(), walkMemory: newWalkMemory(),
  air: { rho: 1.225, sound: C0 }, hear: { heard: 1, delay: 0, path: 0 }, extra: { docked: 0, rcs: 0 },
  q0: new Float64Array(4), q1: new Float64Array(4), haveQ: false, rate: 0, dir: new Float64Array(3),
  w0: new Float64Array(3), w1: new Float64Array(3), acc: new Float64Array(3), work: new Float64Array(3), nozzle: NaN,
  heardBefore: 1, machBefore: 0, offset: new Float64Array(3), viewBefore: -1, boomOut: 0, boomSec: 0.12, boomAt: -1e9,
  rolled: 0, rolled0: 0, jointAt: new Float64Array(16),   // m along the runway, and the joints crossed this frame
  simT: -1, thr: 0, tas: 0, decel: 0,
  gimbal: new Float64Array(2), gimbalRate: 0,   // degrees, pitch and yaw, last frame; and how fast it swings, smoothed
  // the open Ring's air: its table (from the core, once), the ear's and the craft's places in the Ring, the ways by the
  // deck and the sky, the velocity through it; what the land about the ear sounds like, and when it was last asked
  camWas: new Float64Array(3), earWas: { h: 0, y: 0, arc: 0 }, earSpeed: 0,   // where the ear was, and how fast it goes through the air
  table: null, airSound: C0, earAt: { h: 0, y: 0, arc: 0 }, ways: new Float64Array(4), through: new Float64Array(3), mirrorsOf: 0,
  place: newPlace(), placeAt: -1e9, right: new Float64Array(2),
  life: null, lives: newLife(), lifeT: NaN, sky: { height: 1, rising: 0 },   // who is about there, what of them is heard, and the flight's time it was last asked for
  atOnce: false,       // the beds made when they are wanted, not between frames
  baking: false,       // a spell of making them is on its way
  scene: null,         // a scene another part asked for, or null: found from who draws the frame
  set: { heat: NaN, lift: 0, walk: NaN, surface: 'grass', path: NaN },
  updatedAt: -1e9,     // when update() last ran, ms: a frame another part draws does not call it
  stepAt: 0, stepSide: 1, sleep: 0, meter: null, scratch: null, warned: {},
  walking: false, ticked: false, canal: new Float64Array(2), liftOut: new Float64Array(2), ear: new Float64Array(3), bubbleDebt: 0,
  buses: new Map(),    // each joined voice's bus, by its name; null for one that failed
  hot: 0, g: 1, dg: 0, passed: 0,        // the drive's bells, 0..1; the load factor and how fast it changes; s lived since the last frame
  struck: NaN, rung: [],                 // the spoke the Sun stood over (bells), and which were struck
  wind: { hard: 0, breaths: 0, beats: 0 }, breathAt: 0, heartAt: 0,   // a walker's own breath and heart, and when the next is due
  watch: newWatch(), needle: { deck: null, tv: null, dots: NaN }, field: null,
  random: rng(0x50),   // what varies from one moment to the next, the same in every run
};

function say(text) { if (st.ctx) st.ctx.say(text); }
const held = (v, was = 0) => (Number.isFinite(v) ? v : was);   // what is kept from frame to frame is kept a number

// The flight goes on whatever happens in here. A frame of the sound that fails is said, not hidden, and after the third the sound
// stops trying: it is off, and its button and the status line say why.
const FAULTS = 3;
function safely(f) {
  try { f(); } catch (e) {
    console.error('sound: a frame of it failed', e);
    st.faults++;
    if (st.faults === 1) say(`Sound: a fault (${e.message || e}); it goes on`);
    if (st.faults < FAULTS || st.failed) return;
    st.failed = e.message || String(e);
    say(`No sound: ${st.failed}`);
    if (st.ac && st.ac.state === 'running') st.ac.suspend().catch(() => {});
    showState();
  }
}

function remember() {
  try { localStorage.setItem('orbit.sound', JSON.stringify({ muted: !st.wanted, volume: st.volume })); } catch { /* a host may refuse storage */ }
}

function audible() { return Boolean(st.wanted && !st.failed && st.ac && st.ac.state === 'running'); }

function showState() {
  if (!st.button) return;
  st.button.setAttribute('aria-pressed', audible() ? 'true' : 'false');
  st.button.title = st.failed ? `No sound: ${st.failed}` : audible() ? 'Sound on (Y mutes; the wheel sets the volume)' : 'Sound off (Y)';
}

// Make the instrument, on a gesture of the pilot's: no browser lets a page sound before one.
function start() {
  if (st.ac || st.failed) return;
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) { st.failed = 'this browser has no Web Audio'; say(`No sound: ${st.failed}`); showState(); return; }
  try {
    st.ac = new AC({ latencyHint: 'interactive' });
    st.engine = new Engine(st.ac, { wait: !st.atOnce, fine: !(st.ctx.quality && st.ctx.quality.name === 'low') });
    for (const v of joined()) seat(v);
    st.ac.onstatechange = showState;
    requestAnimationFrame(tick);
  } catch (e) {
    st.failed = e.message || String(e);
    st.ac = null;
    st.engine = null;
    say(`No sound: ${st.failed}`);
  }
  showState();
}

// Where the ear is, for the others' voices.
function where() {
  const i = st.inputs, ring = i.scene > 0.5;
  return { aboard: !ring && !(i.outside > 0.5), outside: !ring && i.outside > 0.5, ring, air: i.rho / RHO0, sound: i.sound, delay: i.delay, path: i.path, heard: i.heard, dir: [i.dirX, i.dirY, i.dirZ] };
}

// Give a joined voice its bus and let it build on it. One that fails says so and is left out; the rest sounds on.
function seat(voice) {
  if (!st.engine || st.buses.has(voice.name)) return;
  const bus = st.engine.bus(voice.name, where);
  st.buses.set(voice.name, bus);
  if (voice.build) hearOut(voice, () => voice.build(bus));
}
function hearOut(voice, f) {
  try { f(); } catch (e) {
    st.buses.set(voice.name, null);
    say(`Sound: ${voice.name} failed: ${e.message || e}`);
    console.error(`sound: the voice "${voice.name}" failed`, e);
  }
}
onJoin(seat);

function wake() {
  clearTimeout(st.sleep);
  if (st.ac && st.ac.state !== 'running' && st.ac.state !== 'closed') st.ac.resume().then(showState, () => {});
}

// Sound on or off, as the pilot wants it.
function want(on) {
  st.wanted = on;
  if (st.engine) st.engine.forget();
  if (on) {
    if (!st.ac) start();
    wake();
  } else if (st.ac) {
    st.engine.master.gain.setTargetAtTime(0, st.ac.currentTime, 0.05);
    st.engine.ui.gain.setTargetAtTime(0, st.ac.currentTime, 0.05);
    st.sleep = setTimeout(() => { if (!st.wanted && st.ac.state === 'running') st.ac.suspend().then(showState, () => {}); }, 600);
  }
  remember();
  showState();
}

// The beds, made a few milliseconds at a time from when the page is there, so that by the first key they are ready and no
// frame waits for them; a voice whose bed is not made yet joins in when it is.
const BAKE_MS = 4;
function bakeSoon(ms = 12) {
  if (st.baking || !SHARED.queue.length) return;
  st.baking = true;
  setTimeout(() => { st.baking = false; SHARED.work(BAKE_MS, () => performance.now()); bakeSoon(); }, ms);
}

// Any key or tap: the first one starts the sound, a later one wakes it if the browser put it to sleep. The Y
// key and the SOUND button are left to toggle().
function gesture(e) {
  if (!st.wanted || document.hidden || e.target === st.button || e.key === 'y' || e.key === 'Y') return;
  if (!st.ac) start();
  wake();
}

function toggle() {
  const now = performance.now();
  if (now - st.toggledAt < 300) return;   // one press, however many ways it arrives
  st.toggledAt = now;
  want(!audible());
  say(st.failed ? `No sound: ${st.failed}` : st.wanted ? 'Sound on' : 'Sound off');
}

function setVolume(v) {
  st.volume = Math.min(1, Math.max(0, Number(v) || 0));
  remember();
  return st.volume;
}

// The frame's readouts, as the mix reads them. Allocates nothing but the deck's, read where the page has them.
function listen(ctx, owned) {
  const s = ctx.s, i = st.inputs, hands = ctx.input.hands;
  const dt = st.simT >= 0 ? s.t - st.simT : 0, lived = dt > 0 && dt <= 1;
  airOf(s, st.air);
  i.thr = s.throttle;
  i.thrRate = lived ? (s.throttle - st.thr) / dt : 0;
  i.rho = st.air.rho; i.jetAir = NaN; i.earAir = NaN;
  i.sound = st.air.sound;
  i.tas = s.tas; i.mach = s.mach; i.qbar = s.qbar; i.alpha = s.alpha;
  i.onGround = s.onGround; i.gear = s.gear; i.crashed = s.crashed;
  const dock = ctx.core.dock;
  i.docked = dock && dock.docked > 0.5 ? 1 : 0;
  // how far the wheels have rolled: the runway's joints are laid along it
  st.rolled0 = st.rolled;
  if (lived && s.onGround > 0.5) st.rolled += Math.max(0, held(s.tas)) * dt;
  // the brakes, from the speed lost along the runway
  const slowing = lived && s.onGround > 0.5 ? (st.tas - s.tas) / dt : 0;
  st.decel = held(st.decel + (slowing - st.decel) * Math.min(1, lived ? dt / 0.25 : 1));
  i.decel = st.decel;
  // the small thrusters: the pilot's hands or the crew's, and the craft's turning
  const pilot = Math.round(s.auto) === ctx.AUTO.off;
  const deck = ctx.core.deck, onDeck = Boolean(deck && deck.onDeck > 0.5);
  i.rcs = i.docked ? 0 : thrusting(s, hands, pilot, onDeck);
  i.rcsSide = pilot ? -hands.ty : 0;
  st.q1[0] = s.qw; st.q1[1] = s.qx; st.q1[2] = s.qy; st.q1[3] = s.qz;
  if (st.haveQ && lived) {
    const rate = turnRate(st.q0, st.q1, dt);
    i.att = i.docked ? 0 : turning(rate, st.rate, dt, s);
    st.rate = rate;
    // the body's angular acceleration in roll and pitch: what the roll posts and the lift jet are asked for
    bodyRates(st.q0, st.q1, dt, st.w1);
    for (let k = 0; k < 3; k++) {
      const a = (st.w1[k] - st.w0[k]) / dt;
      st.acc[k] += (a - st.acc[k]) * Math.min(1, dt / 0.08);
      if (!Number.isFinite(st.acc[k])) st.acc[k] = 0;
    }
    st.w0.set(st.w1);
  } else { i.att = 0; st.acc.fill(0); }
  st.q0.set(st.q1);
  st.haveQ = true;
  // the flight deck's swivel, where the deck's readouts are
  const nozzle = deck && Number.isFinite(deck.nozzle) ? deck.nozzle : 0;
  i.nozzle = nozzle;
  i.nozzleRate = lived && Number.isFinite(st.nozzle) ? (nozzle - st.nozzle) / dt : 0;
  st.nozzle = nozzle;
  jetWork(st.acc[0], st.acc[1], jetBorne(s.throttle, nozzle), st.work);
  i.posts = st.work[0]; i.postsSide = st.work[1]; i.liftJet = st.work[2];
  // thrust vectoring: how far the plume is swung and how fast, and what the wing does past its smooth angle
  const tv = ctx.core.tv, gp = tv && Number.isFinite(tv.gimbalPitch) ? tv.gimbalPitch : 0, gy = tv && Number.isFinite(tv.gimbalYaw) ? tv.gimbalYaw : 0;
  const swung = lived ? Math.hypot(gp - st.gimbal[0], gy - st.gimbal[1]) / dt : 0;
  st.gimbalRate = held(st.gimbalRate + (swung - st.gimbalRate) * Math.min(1, lived ? dt / 0.03 : 1));
  st.gimbal[0] = gp; st.gimbal[1] = gy;
  i.gimbal = Math.hypot(gp, gy);
  i.gimbalRate = s.throttle > 0.003 ? st.gimbalRate : 0;
  i.burst = tv && Number.isFinite(tv.burst) ? tv.burst : 0;
  if (tv && Number.isFinite(tv.attack) && tv.attack > 0) i.alpha = tv.attack;
  // where the ear is: aboard, or with the camera; and which air it and the craft are in, the Earth's or the open Ring's
  i.outside = ctx.VIEWS[ctx.state.view] === 'cockpit' ? 0 : 1;
  const ra = ctx.core.ringAir;
  i.open = 0;
  i.onRing = onDeck ? 1 : i.docked ? 0.6 : 0;   // on the deck it stands on the wheel, at the port it hangs from its hub
  i.nozzleHeight = 1e9;
  st.boomOut = 0;
  if (ctx.cam && ctx.P && ctx.axes) {
    const f = ctx.axes.fwd, r = ctx.axes.right, d = ctx.axes.down, cam = ctx.cam, P = ctx.P;
    let vx, vy, vz, hEar = -1, hJet = -1, top = 0, gives = 0;
    if (ra && ra.open > 0.5 && s.ringRange < 9000) {
      if (!st.table) { st.table = airTable(ctx.core); st.airSound = airAt(ctx.core, 0).sound; }
      inRing(cam, s, st.earAt);
      // The chase view looks at the craft from some way over it, and over the Ring's deck that is over the top of the air until the craft
      // is nearly down. Its ear goes no higher than the craft: what the plume meets is heard as it meets it.
      if (ctx.VIEWS[ctx.state.view] === 'chase' && ra.height > 0) st.earAt.h = Math.min(st.earAt.h, Math.max(1.7, ra.height));
      const ear = Math.abs(st.earAt.y) <= RING.width / 2 && st.earAt.h > -1 ? sigmaIn(st.table, st.earAt.h) : 0;
      if (ra.sigma > 0 || ra.nozzleSigma > 0 || ear > 0) {
        i.open = 1;
        i.rho = ra.sigma * RHO0; i.jetAir = ra.nozzleSigma; i.earAir = ear;
        i.sound = st.airSound; i.tas = ra.airspeed; i.mach = ra.airspeed / st.airSound; i.qbar = ra.qbar;
        i.nozzleHeight = ra.nozzleHeight;
        throughRing(P, s, st.through);
        [vx, vy, vz] = st.through;
        hEar = st.earAt.h; hJet = ra.nozzleHeight; top = AIR_TOP_M; gives = GIVES_BACK.deck;
      }
    }
    // the drive's bells: aft, or with the swivel down the opening under the craft (the core's ring_air.cpp has them so)
    const n = (nozzle * Math.PI) / 180, aft = -NOZZLE_AFT * Math.cos(n), under = Math.sin(n);
    const jx = P[0] + f[0] * aft + d[0] * under, jy = P[1] + f[1] * aft + d[1] * under, jz = P[2] + f[2] * aft + d[2] * under;
    const dx = cam[0] - jx, dy = cam[1] - jy, dz = cam[2] - jz;
    if (!i.open) {
      const a = (s.alpha * Math.PI) / 180, b = (s.beta * Math.PI) / 180;
      const cf = s.tas * Math.cos(a) * Math.cos(b), cr = s.tas * Math.sin(b), cd = s.tas * Math.sin(a) * Math.cos(b);
      vx = cf * f[0] + cr * r[0] + cd * d[0]; vy = cf * f[1] + cr * r[1] + cd * d[1]; vz = cf * f[2] + cr * r[2] + cd * d[2];
      const h = heightOf(cam);
      i.earAir = Math.min(1.2, (i.rho / RHO0) * Math.exp((s.alt - h) / 8400));   // the camera's own height, close by or half an orbit off
      if (s.alt < 4000) { hEar = Math.max(0, h); hJet = Math.max(0, heightOf([jx, jy, jz])); gives = GIVES_BACK.ground; }
    }
    carried(dx, dy, dz, vx, vy, vz, i.sound, st.hear);
    i.range = Math.hypot(dx, dy, dz);
    i.delay = st.hear.delay; i.path = st.hear.path; i.heard = st.hear.heard;
    // how fast the camera itself goes through the air it is in: a jump from one place to another is no speed
    let went = 0;
    if (i.open) went = Math.hypot(st.earAt.h - st.earWas.h, st.earAt.y - st.earWas.y, arcTo(st.earWas.arc, st.earAt.arc));
    else went = Math.hypot(cam[0] - st.camWas[0], cam[1] - st.camWas[1], cam[2] - st.camWas[2]);
    st.camWas[0] = cam[0]; st.camWas[1] = cam[1]; st.camWas[2] = cam[2];
    Object.assign(st.earWas, st.earAt);
    if (lived && ctx.state.view === st.viewBefore && went < 9000 * dt) st.earSpeed = held(st.earSpeed + (went / dt - st.earSpeed) * Math.min(1, dt / 0.15));
    i.earSpeed = i.outside ? st.earSpeed : 0;
    // the ways by the ground or the deck, and by the top of the Ring's air
    if (gives > 0 && Number.isFinite(i.path)) mirrors(i.path, hJet, hEar, top, gives, st.ways); else st.ways.fill(0);
    i.floorM = st.ways[0]; i.floorGives = st.ways[1]; i.skyM = st.ways[2]; i.skyGives = st.ways[3];
    // which way the plume goes, against the way to the ear: turned down by the swivel, swung by the gimbal
    const th = n - (gp * Math.PI) / 180, side = Math.sin((gy * Math.PI) / 180), px = -Math.cos(th), pz = Math.sin(th), pl = Math.hypot(px, side, pz);
    const cos = (dx * (f[0] * px + r[0] * side + d[0] * pz) + dy * (f[1] * px + r[1] * side + d[1] * pz) + dz * (f[2] * px + r[2] * side + d[2] * pz)) / (pl * Math.max(1e-6, i.range));
    i.plumeDeg = (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI;
    // the cone passed the camera: between two lived frames of the same view, the camera not jumped
    const jumped = Math.hypot(dx - st.offset[0], dy - st.offset[1], dz - st.offset[2]) > 0.25 * i.range + 20;
    if (lived && i.outside && ctx.state.view === st.viewBefore && !jumped && s.t - st.boomAt > 1 && conePassed(st.heardBefore, i.heard, st.machBefore, i.mach)) {
      st.boomAt = s.t;
      st.boomOut = boomStrength(i.range, i.rho);
      const m = Math.max(1.05, i.mach, st.machBefore);   // the N-wave's length: the craft's 34 m at the cone's angle, longer far off
      st.boomSec = Math.min(0.3, ((34 * Math.sqrt(m * m - 1)) / (m * i.sound)) * Math.pow(Math.max(1, i.range / 70), 0.25));
    }
    st.offset[0] = dx; st.offset[1] = dy; st.offset[2] = dz;
    st.heardBefore = i.heard;
    // where the drive is, seen from the camera: three.js has just placed it (main.js), so its view is this frame's
    const view = ctx.camera && ctx.camera.matrixWorldInverse && ctx.camera.matrixWorldInverse.elements;
    if (view) {
      toCamera(-dx, -dy, -dz, view, st.dir);
      i.dirX = st.dir[0]; i.dirY = st.dir[1]; i.dirZ = st.dir[2];
      if (i.open) {
        landFor(st.earAt.arc, st.earAt.y, st.earAt.h, rightHand(s, view, st.earAt.arc), breezeAt(s.t, st.earAt.arc), i);
        lifeFor(ctx, st.earAt.arc, st.earAt.y, st.earAt.h, st.right, i);
      }
    }
  }
  st.machBefore = i.mach;
  st.viewBefore = ctx.state.view;
  i.heat = st.set.heat;
  i.scene = st.scene !== null ? st.scene : owned ? 1 : 0;
  i.lift = st.set.lift;
  i.car = 0; i.canal = 0; i.draught = 0;
  i.barrier = taken('transonic') || ctx.boom ? 0 : 1;
  i.warp = owned ? 1 : ctx.state.running ?? ctx.state.warp;   // as it runs: a part of the page may hold the time back
  i.skipping = ctx.state.skipping ? 1 : 0;
  i.volume = st.volume;
  i.muted = st.wanted ? 0 : 1;
  st.simT = s.t; st.thr = s.throttle; st.tas = s.tas;
  st.extra.docked = i.docked;
  st.extra.hard = dock && Math.round(dock.phase) === 5 ? 1 : 0;   // orbit_dock.h's OC_DOCK_PH_DOCKED
  i.drawing = i.docked && !st.extra.hard ? 1 : 0;
  st.extra.rcs = Math.max(i.rcs, 0.6 * i.att);
  // what heats and cools, and what the load works
  const passed = lived ? dt : 0;
  st.hot = heatOf(st.hot, s.throttle, passed);
  st.dg = held(st.dg + ((lived ? (s.g - st.g) / dt : 0) - st.dg) * Math.min(1, passed / 0.12));
  st.g = held(s.g, st.g);
  st.passed = passed;
  return i;
}

// Which way the listener's right hand points on the Ring's floor at arc, [spinward, along the axis], a unit vector: the
// camera's own right, seen in the Ring.
function rightHand(s, view, arc) {
  const e = view[0], u = view[4], n = -view[8];   // the camera's x axis, in site axes
  const ax = s.ringAxE, ay = s.ringAxN, az = s.ringAxU, fx = s.ringRefE, fy = s.ringRefN, fz = s.ringRefU;
  const tx = fy * az - fz * ay, ty = fz * ax - fx * az, tz = fx * ay - fy * ax, a = arc / RING.floor, ca = Math.cos(a), sa = Math.sin(a);
  const ds = e * (ca * fx - sa * tx) + n * (ca * fy - sa * ty) + u * (ca * fz - sa * tz), dc = e * ax + n * ay + u * az, l = Math.hypot(ds, dc);
  st.right[0] = l > 1e-6 ? ds / l : 1;
  st.right[1] = l > 1e-6 ? dc / l : 0;
  return st.right;
}

// What the land about the ear sounds like, asked of its plan four times a second (it changes no faster at a walk, and at
// the approach's speed the drive is over it), onto the mix's inputs.
function landFor(arc, y, h, right, breeze, i) {
  const now = st.ac.currentTime;
  if (!(now - st.placeAt < 0.25) || now < st.placeAt) {
    st.placeAt = now;
    landHeard(LAND_PLAN, arc, y, Math.max(0, h), right, breeze, st.place);
  }
  Object.assign(i, st.place);
  i.breeze = breeze;
}

// What a craft this near the Ring will be heard in before long, asked for minutes ahead, so that it is there when it is wanted:
// the answers and the beds of a place are half a second's work, and they are made between frames.
const NEAR_M = 300000;
function soon(ctx, i) {
  if (!(ctx.s.ringRange < NEAR_M) && !(i.onRing > 0)) return;
  const open = Boolean(ctx.core.ringAir && ctx.core.ringAir.open > 0.5), walk = i.onRing > 0, what = `${open} ${walk}`;
  if (st.soonFor === what) return;
  st.soonFor = what;
  st.engine.soon(open, walk);
}

// Who is about on the open Ring's land and what they do: the ones the drawing has made, where it has them. For the ear landFor() was last
// asked for. Their standing sounds go onto the mix's inputs; their calls are played by calls().
function lifeFor(ctx, arc, y, h, right, i) {
  const t = ctx.s.t, drawn = ctx.ring && ctx.ring.open && ctx.ring.open.life;
  if (!st.life && (drawn || !ctx.ring)) st.life = ringLife(drawn || null);   // (a page without a drawing is a test's)
  if (!st.life) { i.tram = 0; i.launch = 0; i.crickets = 0; st.lives.calls.length = 0; return; }
  sunAt(sunSpoke(ctx.s), arc, st.sky);
  const l = lifeHeard(st.life, st.lifeT, t, arc, y, h, right, LAND_PLAN.kindAt, st.sky, st.lives);
  st.lifeT = t;
  i.tram = l.tram; i.tramPan = l.tramPan; i.tramRate = l.tramRate; i.launch = l.launch; i.launchPan = l.launchPan; i.crickets = l.crickets;
}
const CALL = { song: 'sing', flock: 'cry', sheep: 'bleat' };
function calls(t, span) { for (const c of st.lives.calls) st.engine[CALL[c.what]](t + c.at * span, c.own, c.d, c.pan); }

// One frame of sound: the mix onto the instrument, and the moments that happened since the last.
function play(ctx, owned) {
  const e = st.engine, i = listen(ctx, owned);
  soon(ctx, i);
  if (i.scene > 0.5) e.roomFor(i.scene, i.open > 0.5);
  if (i.open > 0.5 || i.onRing > 0) e.openAir(i.open > 0.5);
  bakeSoon();
  const now = st.ac.currentTime;   // read when whatever had to be built is built: a moment is for now, not for before it
  e.apply(mix(i, st.mix), now);
  const ev = detect(st.memory, ctx.s, st.extra, st.events);
  const dv = detectDeck(st.deckMemory, ctx.core.deck || null, ctx.s, st.work[0], st.work[1], st.deckEvents);
  if (owned || !(i.warp > 0 && i.warp <= 2) || i.skipping) return;   // moments are for a clock near real time
  const t = now + 0.005;
  if (ev.ignition) e.ignition(t, ev.ignition);
  if (ev.shutdown) e.shutdown(t, ev.shutdown);
  // the sound barrier, where no other part of the page has it (boom-sound.js, by a joined voice or by itself)
  if (ev.boom && !i.outside && !taken('boom') && !ctx.boom) e.boom(t, 1);
  if (st.boomOut > 0 && !taken('nwave') && !ctx.boom) e.nwave(t, st.boomOut, st.boomSec);
  if (ev.gear) e.gear(t, ev.gear > 0);
  if (ev.touchdown) e.touchdown(t, ev.touchdown, ev.screech);
  if (ev.crash) e.crash(t);
  if (ev.capture) e.capture(t);
  if (ev.seated) e.seated(t);
  if (ev.release) e.release(t);
  if (ev.contact) e.contact(t, 2 * ev.contact);
  if (ev.rcsOn) e.strike(t, 0.12 * ev.rcsOn, 900);
  if (ev.rcsOff) e.strike(t, 0.08 * ev.rcsOff, 700);
  if (dv.pad) e.pad(t, dv.pad, dv.sink);
  if (dv.liftoff) e.liftoff(t);
  if (dv.swivel) e.swivelStop(t, dv.swivel);
  if (dv.puff) e.puff(t, dv.puff, dv.side);
  if (st.mix.joint > 0) {   // the joints crossed in this frame, spread over the next as they were over this
    const n = joints(st.rolled0, st.rolled, st.jointAt), span = Math.min(0.1, Math.max(0, ctx.dt || 0));
    for (let k = 0; k < n; k++) e.bump(t + 0.02 + st.jointAt[k] * span, st.mix.joint * (0.8 + 0.2 * st.random()));
  }
  // by chance, as often as they come: the bells cooling, the airframe groaning under a load the air or the drive puts on it
  if (st.random() < tickRate(st.hot, i.thr) * st.passed) e.tick(t + 0.02 * st.random(), 0.25 + 0.75 * st.random() ** 2);
  if (st.random() < creakRate(ctx.s.g, st.dg) * st.passed && !(ctx.s.onGround > 0.5)) e.creak(t, Math.min(1, 0.25 + 0.12 * Math.abs(ctx.s.g) + 0.1 * Math.abs(st.dg)));
  if (i.open > 0.5) { bells(ctx.s, st.earAt.arc, st.earAt.y, st.right, t); calls(t, Math.min(0.1, Math.max(0, ctx.dt || 0))); }
  else st.struck = NaN;
  const said = watchFor(st.watch, ctx.s, needles(ctx), Math.round(ctx.s.auto) === ctx.AUTO.off && !i.docked && !(i.crashed > 0.5));
  if (said) e.speak(t, said);
  for (const v of joined()) { const bus = st.buses.get(v.name); if (bus && v.frame) hearOut(v, () => v.frame(bus, ctx)); }
}

// The air at a walker's head over sea level's: the walk's own word for it where it has one, else the core's by the height.
function airAbove(ctx, o) {
  if (Number.isFinite(o.sigma)) return o.sigma;
  if (!st.table) { st.table = airTable(ctx.core); st.airSound = airAt(ctx.core, 0).sound; }
  return sigmaIn(st.table, o.h + WALK.eye);
}
// A walker's right hand on the floor, [spinward, along the axis]: facing spinward, the axis is on the right.
function walkersRight(heading) { st.right[0] = -Math.sin(heading); st.right[1] = Math.cos(heading); return st.right; }

// The bells whose time has come (sound-ring.js, BELLS): each heard from its spoke's foot, late by the way.
function bells(s, arc, y, right, t) {
  const now = sunSpoke(s);
  for (const k of bellsStruck(st.struck, now, st.rung)) {
    const ds = arcTo(arc, bellArc(k)), dc = BELL_C - y, d = Math.hypot(ds, dc);
    if (d < 9000) st.engine.bell(t, BELLS[k].hz / BELLS[0].hz, d, (0.85 * (ds * right[0] + dc * right[1])) / Math.max(1, d), 1);
  }
  st.struck = now;
}

// What the alerts read beside the core's own readouts: the deck's, thrust vectoring's, and the needle of the path being followed.
function needles(ctx) {
  const n = st.needle;
  n.deck = ctx.core.deck || null;
  n.tv = ctx.core.tv || null;
  n.dots = Number.isFinite(st.set.path) ? st.set.path : needleOf(ctx.s, ctx.P, ctx.core.autoland, st.field);
  return n;
}

// The walk, heard: the walker's place (the band, the hub's lobby, a car) from its readouts, the canal, the
// lifts, the draught at a door, and the walk's moments, each from where it happens. The walk draws its own
// frames on its own clock (walk-view.js), so this runs beside them, from tick().
function playWalk(ctx, walk) {
  const e = st.engine, v = walk.v, o = v.core.o, i = st.inputs;
  const where = Math.round(o.where), scene = st.scene !== null ? st.scene : WHERE_SCENE[where] ?? 1;
  i.scene = scene;
  i.thr = 0; i.thrRate = 0; i.rho = 0; i.tas = 0; i.mach = 0; i.qbar = 0; i.onGround = 1; i.crashed = 0; i.docked = 1;
  i.rcs = 0; i.att = 0; i.nozzle = 0; i.nozzleRate = 0; i.posts = 0; i.liftJet = 0; i.outside = 0; i.heard = 0;
  i.gimbal = 0; i.gimbalRate = 0; i.burst = 0; i.jetAir = 0; i.onRing = 1; i.nozzleHeight = 1e9;
  // on the open Ring's floor: its air at the head, and what stands about
  const ra = ctx.core.ringAir, open = scene === 1 && ra && ra.open > 0.5;
  i.open = open ? 1 : 0;
  i.earAir = open ? airAbove(ctx, o) : 1;
  if (open) landFor(o.s, o.c, o.h + WALK.eye, walkersRight(v.look.heading), Number.isFinite(o.windS) ? Math.hypot(o.windS, o.windC) : breezeAt(ctx.s.t, o.s), i);
  if (open) lifeFor(ctx, o.s, o.c, o.h + WALK.eye, st.right, i);
  canalHeard(o.s, o.c, v.look.heading, st.canal);
  i.canal = where === 2 ? st.canal[0] : 0;
  i.canalPan = st.canal[1];
  i.draught = draughtAt(o);
  liftHeard(o, st.liftOut);
  i.lift = Math.max(st.liftOut[0], st.set.lift || 0);
  i.car = st.liftOut[1];
  i.warp = v.warp;
  i.skipping = 0;
  i.volume = st.volume;
  i.muted = st.wanted ? 0 : 1;
  i.sampleRate = st.ac.sampleRate;
  e.roomFor(scene, open);
  bakeSoon();
  const now = st.ac.currentTime;
  e.apply(mix(i, st.mix), now);
  const ev = detectWalk(st.walkMemory, o, st.walkEvents, v.place || null);
  if (!(v.warp > 0 && v.warp <= 2)) return;   // moments are for a clock near real time
  const t = now + 0.005, span = Math.min(0.1, Math.max(0.005, ctx.dt || 1 / 60));
  for (let k = 0; k < ev.steps; k++) e.step(t + ev.stepAt[k] * span, ev.surface, ev.stepSide[k], ev.stepWeight);
  if (ev.land) e.land(t, ev.surface, ev.land);
  const axes = viewAxes(o.upTheta, v.look.heading, v.look.pitch);
  if (ev.bounce) {
    const d = toListener(o.ballX - o.eyeX, o.ballY - o.eyeY, o.ballZ - o.eyeZ, axes, st.ear);
    const r = Math.hypot(o.ballX, o.ballZ);
    e.ball(t, ev.bounce, d, st.ear, r > 0.5 * (RING.floor + RING.hub) ? ballSurface(o) : r < WALK.lobby + 5 ? 'grip' : 'car');
  }
  if (ev.doors || ev.brake) {
    const k = Math.round(o.spoke), a = (2 * Math.PI * k) / RING.spokes, R = (where === 0 ? WALK.lobby : RING.floor) - 1.2;
    const inCar = where === 1;
    const d = inCar ? WALK.car : toListener(R * Math.sin(a) - o.eyeX, WALK.liftC + WALK.car - o.eyeY, R * Math.cos(a) - o.eyeZ, axes, st.ear);
    if (inCar) { st.ear[0] = 0; st.ear[1] = 0; st.ear[2] = -1; }
    if (d < 120) {
      if (ev.doors) e.door(t + (ev.doors > 0 ? 0.4 : 0), ev.doors > 0, d, st.ear);
      if (ev.brake) e.brake(t + (ev.brake > 0 ? 0 : 0.9), inCar, d, st.ear);
    }
  }
  if (ev.hatch) e.hatch(t, true);
  // out of the air by the mast: the place is left below, and what goes on being heard is one's own breath, and the heart
  const w = winded(open ? o.breath : 1, st.wind);
  if (w.hard > 0) {
    if (!(st.breathAt > now)) { const one = 60 / w.breaths; e.breathe(t, true, w.hard, 0.42 * one); e.breathe(t + 0.48 * one, false, w.hard, 0.44 * one); st.breathAt = now + one; }
    if (!(st.heartAt > now)) { e.heart(t, w.hard); st.heartAt = now + 60 / w.beats; }
  }
  if (open) { bells(ctx.s, o.s, o.c, walkersRight(v.look.heading), t); calls(t, span); } else st.struck = NaN;
  // the craft beside the walker, cooling
  const lived = st.simT >= 0 ? ctx.s.t - st.simT : 0, passed = lived > 0 && lived <= 1 ? lived : 0;
  st.simT = ctx.s.t;
  st.hot = heatOf(st.hot, 0, passed);
  if (open && o.craft > 0.5 && st.random() < tickRate(st.hot, 0) * passed) {
    const a = o.craftS / RING.floor, R = RING.floor - 2.5, d = toListener(R * Math.sin(a) - o.eyeX, o.craftC - o.eyeY, R * Math.cos(a) - o.eyeZ, axes, st.ear);
    if (d < 120) e.tick(t, 0.25 + 0.75 * st.random() ** 2, d, [...st.ear]);
  }
  // the canal's bubbles, a few a second at its bank, fewer further off
  st.bubbleDebt += 8 * i.canal * span * (0.5 + st.random());
  while (st.bubbleDebt >= 1) {
    st.bubbleDebt -= 1;
    e.bubble(t + st.random() * span, 0.0025 + 0.007 * st.random() ** 2, i.canal * (0.4 + 0.6 * st.random()));
  }
}

// The floor under the ball where it came down: the plan's surface there.
const LANDS = { deck: 'deck', town: 'paving', house: 'paving', beach: 'gravel', water: 'water' };
function ballSurface(o) {
  const th = Math.atan2(o.ballX, o.ballZ), s = (th < 0 ? th + 2 * Math.PI : th) * RING.floor;
  return o.open > 0.5 ? LANDS[LAND_PLAN.kindAt(s, o.ballY)] || 'grass' : underfoot(2, s, o.ballY);
}

// A frame that another part of the page draws whole (the walk inside the Ring) never reaches update(): this
// runs beside it, so the sound goes on there. While walking it is the walk's sound; otherwise, if the flight's
// update() has not run lately, the flight's, heard from the Ring's interior.
function tick(nowMs) {
  if (!st.ac || st.ac.state === 'closed' || st.failed) return;
  requestAnimationFrame(tick);
  safely(() => beside(nowMs));
}
function beside(nowMs) {
  const ctx = st.ctx, walk = ctx.walk, walking = Boolean(walk && walk.v && walk.v.on && walk.v.core);
  if (walking !== st.walking) {   // through the hatch: into the hub, or back aboard
    if (audible() && st.ticked) {   // seen happen, not found so when the sound began
      if (walking) st.engine.hatch(st.ac.currentTime + 0.05, false);
      else if (walk && walk.v.core && walk.v.core.o.aboard > 0.5) st.engine.hatch(st.ac.currentTime + 0.02, true);
    }
    st.walking = walking;
    st.walkMemory.valid = 0;
    // back in the flight, whose own update() is on its way: this frame is not one that nobody draws
    if (!walking) { st.simT = -1; st.updatedAt = nowMs; if (st.engine) st.engine.forget(); }
  }
  st.ticked = true;
  if (!audible()) return;
  if (walking) { playWalk(ctx, walk); return; }
  if (nowMs - st.updatedAt < 150) return;
  play(ctx, true);
  const touch = ctx.input.touch;
  let speed = Number.isFinite(st.set.walk) ? st.set.walk : NaN;
  if (!Number.isFinite(speed)) {
    speed = touch && touch.active ? 1.4 : 0;
    for (const k of WALK_KEYS) if (ctx.input.held.has(k)) speed = 1.4;
  }
  if (speed > 0.3 && st.inputs.scene < 1.5) {
    const every = 1000 / (1.9 * Math.sqrt(Math.min(4, speed / 1.4)));
    if (nowMs - st.stepAt > every) {
      st.stepAt = nowMs;
      st.stepSide = -st.stepSide;
      st.engine.step(st.ac.currentTime + 0.005, st.set.surface, st.stepSide, 0.8 + 0.2 * Math.min(2, speed / 1.4));
    }
  }
}

// ctx.sound: what the rest of the page may ask of the sound.
const api = {
  cues: Object.keys(CUES),
  // Play a moment by name, with what it takes (CUES, above; delay: seconds from now). False, and said once, for
  // a name that is not a cue. Muted or not yet started, a cue is taken and not played.
  cue(name, given = {}) {
    const f = Object.hasOwn(CUES, name) ? CUES[name] : null, params = given && typeof given === 'object' ? given : {};
    if (!f) {
      if (!st.warned[name]) {
        st.warned[name] = true;
        say(`Sound has no cue named ${name}`);
        console.error(`sound: no cue named "${name}"; there are ${api.cues.join(', ')}`);
      }
      return false;
    }
    if (audible()) f(st.engine, st.ac.currentTime + 0.005 + fin(params.delay, 0, 0, 30), params);
    return true;
  },
  // A standing condition: heat 0..1 (the entry's heating, in place of the derived one; NaN to derive again),
  // lift 0..1 (a lift's motor, beside the walk's own), walk m/s (footsteps at that speed in a frame another part
  // draws where no walk runs; the walk's own come from its readouts; NaN: from the keys), surface (for those).
  set(name, value) {
    if (!SETTABLE.includes(name)) { console.error(`sound: nothing to set named "${name}"; there are ${SETTABLE.join(', ')}`); return false; }
    st.set[name] = value;
    return true;
  },
  // Where the ear is: 'flight', 'ring' (the Ring's band), 'hub', 'car', or null to follow who draws the frame.
  scene(name) {
    if (name !== null && !(name in SCENES)) { console.error(`sound: no scene named "${name}"`); return false; }
    st.scene = name === null ? null : SCENES[name];
    return true;
  },
  join: joinSound,   // a voice of the caller's own, on a bus of its own (sound-bus.js)
  // For the sound's laboratory: every bed made when it is wanted, whatever the frame waits.
  atOnce() { st.atOnce = true; },
  volume(v) { return v === undefined ? st.volume : setVolume(v); },
  mute(on = true) { want(!on); return !st.wanted; },
  get on() { return audible(); },
  get state() { return st.failed ? `failed: ${st.failed}` : !st.ac ? (st.wanted ? 'waiting for a key or a tap' : 'off') : st.wanted ? st.ac.state : 'muted'; },
  get context() { return st.ac; },
  get making() { return { left: SHARED.queue.length, longest: SHARED.longest }; },   // the beds still to be made, and the longest a frame waited for one, ms
  get engine() { return st.engine; },   // the instrument, for the page's tests to watch
  get targets() { return st.mix; },
  // The level leaving the instrument, root mean square over the last few milliseconds: for a test to see that it sounds.
  level() {
    if (!st.engine) return 0;
    if (!st.meter) {
      st.meter = st.ac.createAnalyser();
      st.meter.fftSize = 2048;
      st.engine.master.connect(st.meter);
      st.engine.ui.connect(st.meter);
      st.scratch = new Float32Array(st.meter.fftSize);
    }
    st.meter.getFloatTimeDomainData(st.scratch);
    let sum = 0;
    for (let k = 0; k < st.scratch.length; k++) sum += st.scratch[k] * st.scratch[k];
    return Math.sqrt(sum / st.scratch.length);
  },
};

export const sound = {
  name: 'sound',

  init(ctx) {
    st.ctx = ctx;
    ctx.sound = api;
    try {
      const saved = JSON.parse(localStorage.getItem('orbit.sound') || 'null');
      if (saved && typeof saved === 'object') {
        st.wanted = !saved.muted;
        if (Number.isFinite(saved.volume)) st.volume = Math.min(1, Math.max(0, saved.volume));
      }
    } catch { /* a host may refuse storage */ }
    const volume = Number(new URLSearchParams(location.search).get('volume'));
    if (volume > 0) st.volume = Math.min(1, volume);

    const grid = document.getElementById('buttons');
    if (grid) {
      const style = document.createElement('style');
      style.textContent = '#buttons button[aria-pressed="true"] { border-color: var(--vector, #7cc7ff); }';
      document.head.appendChild(style);
      const b = document.createElement('button');
      b.type = 'button';
      b.id = 'btn-sound';
      b.dataset.cmd = 'sound';
      b.textContent = 'SOUND';
      b.addEventListener('click', (e) => { toggle(); e.stopPropagation(); });
      b.addEventListener('wheel', (e) => {
        say(`Sound ${Math.round(setVolume(st.volume - Math.sign(e.deltaY) * 0.1) * 100)}%`);
        e.preventDefault();
      }, { passive: false });
      const help = document.getElementById('btn-help');   // with the page's own buttons, before HELP
      (help ? help.parentNode : grid).insertBefore(b, help);
      st.button = b;
    }
    st.field = ilsGeometry(validateAirport(KDFW), '17C', ctx.START);   // the runway home, for its glide path's needle
    SHARED.want(FIRST_BEDS);
    bakeSoon(200);
    for (const type of GESTURES) window.addEventListener(type, gesture, { capture: true, passive: true });
    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target && e.target.tagName === 'INPUT')) return;
      if (e.key === 'y' || e.key === 'Y') toggle();
    });
    document.addEventListener('visibilitychange', () => {   // a hidden page is a silent one
      if (!st.ac || st.ac.state === 'closed') return;
      if (document.hidden) st.ac.suspend().catch(() => {});
      else if (st.wanted) wake();
    });
    showState();
  },

  command(c) {
    if (c !== 'sound') return false;
    toggle();
    return true;
  },

  update(ctx) {
    if (ctx.walk && ctx.walk.v && ctx.walk.v.on) return;   // the walk draws the frame: it is heard from tick()
    st.updatedAt = ctx.now;
    if (audible()) safely(() => play(ctx, false));
  },
};
