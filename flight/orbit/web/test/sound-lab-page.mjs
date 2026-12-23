// The browser's half of the sound's laboratory (sound-lab.mjs): the page's own sound part (sound.js, all of it: what
// it listens to, the mix, the instrument, the moments), driven frame by frame as main.js drives it, over the core's
// own flight or over made-up readouts, onto an OfflineAudioContext. The camera is main.js's. MIT.

import { AL_PH, AUTOLAND, AUTOLAND_OUT } from '../src/autoland-hud.js';
import { BOOM_OUT } from '../src/boom-hud.js';
import { AUTO, Core, DT, HUB_PORT_M, PH, RING, SAS, START } from '../src/core.js';
import { DECK_OUT, DECK_PH } from '../src/deck-hud.js';
import { DOCK_OUT } from '../src/dock-hud.js';
import { RE, add, bodyAxes, cross, dot, length, scale, sub, three, unit } from '../src/frames.js';
import { SETTINGS } from '../src/quality.js';
import { RING_AIR_OUT, WORLD, airAt } from '../src/ring-air.js';
import { sound } from '../src/sound.js';
import { TV_OUT } from '../src/tv-hud.js';
import { keepAbove } from '../src/view-math.js';
import { PLACE, WHERE, WalkCore } from '../src/walk-core.js';
import { FS, loudnessCurve, measure } from './loudness.mjs';
import { MOMENTS } from './sound-moments.mjs';

const VIEWS = ['chase', 'cockpit', 'from the Ring'];

// main.js's camera: where the eye is (site frame), what it looks at, which way is up.
function cameraPose(L, s, axes, P, up) {
  const { look } = L.ctx.input, view = VIEWS[L.ctx.state.view];
  if (L.eye) return L.eye(s, axes, P, up);   // a camera of the moment's own: someone standing on the deck
  if (view === 'cockpit') {
    const bodyUp = scale(axes.down, -1), eye = add(add(P, scale(axes.fwd, 11.6)), scale(bodyUp, 1.85));
    return { eye, target: add(eye, add(axes.fwd, scale(bodyUp, -0.12))), up: bodyUp };
  }
  if (view === 'from the Ring') {
    const eye = sub([s.ringE, s.ringN, s.ringU], scale([s.ringAxE, s.ringAxN, s.ringAxU], HUB_PORT_M + 120));
    return { eye, target: P, up: unit(add(eye, [0, 0, RE])) };
  }
  let h = sub(axes.fwd, scale(up, dot(axes.fwd, up)));
  if (length(h) < 0.2 && L.heading) h = L.heading;
  h = unit(h);
  L.heading = h;
  const side = cross(h, up), dir = add(scale(h, Math.cos(look.az)), scale(side, Math.sin(look.az)));
  const back = add(scale(dir, -Math.cos(look.el)), scale(up, Math.sin(look.el)));
  return { eye: keepAbove(add(P, scale(back, look.dist)), up), target: add(P, scale(up, 2.5)), up };
}

// three.js's matrixWorldInverse for a camera at the origin looking from eye to target, in its column order: only its
// turn, which is all the sound reads.
function viewMatrix({ eye, target, up }) {
  const z = unit(three(sub(eye, target))), x = unit(cross(three(up), z)), y = cross(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, 0, 0, 0, 1];
}

let built = null;
async function freshCore() {
  built = built || await globalThis.createOrbitCore();
  const core = new Core(built);
  core.reset(START);
  for (const [key, names, fn] of [['dock', DOCK_OUT, 'dock'], ['deck', DECK_OUT, 'deck'], ['ringAir', RING_AIR_OUT, 'ring_air'], ['autoland', AUTOLAND_OUT, 'autoland'], ['tv', TV_OUT, 'tv'], ['boom', BOOM_OUT, 'boom']]) {
    core.addBlock(key, `_oc_${fn}_out`, `_oc_${fn}_out_len`, names);
  }
  core.m._oc_world(WORLD.roofed);
  core.read();
  return core;
}

// Play a moment and render it. spec: { moment (a name in MOMENTS), view ('chase', 'cockpit', 'from the Ring', 'deck'),
// tier, seconds, volume, samples (give them back), args (the moment's own) }. Gives { measures, curve, said, log, seconds, ms }.
export async function render(spec) {
  const moment = MOMENTS[spec.moment];
  if (!moment) throw new Error(`no moment named ${spec.moment}: there are ${Object.keys(MOMENTS).join(', ')}`);
  const seconds = spec.seconds || moment.seconds, fps = 60, core = await freshCore(), said = [], log = [];
  const ac = new OfflineAudioContext(2, Math.round(seconds * FS), FS);
  Object.defineProperty(ac, 'state', { get: () => 'running' });   // to the page's part it plays as any context does
  const wasAC = globalThis.AudioContext, wasRAF = globalThis.requestAnimationFrame;
  globalThis.AudioContext = function Given() { return ac; };
  let raf = null;
  globalThis.requestAnimationFrame = (f) => { raf = f; return 1; };
  const ctx = {
    core, get s() { return core.s; }, VIEWS, AUTO, PH, SAS, START, DT, RE, dt: 0, now: 0, cam: null, P: null, axes: null, up: null, alt: 0,
    camera: { matrixWorldInverse: { elements: viewMatrix({ eye: [0, 0, 0], target: [0, 1, 0], up: [0, 0, 1] }) } },
    input: { hands: { pitch: 0, roll: 0, yaw: 0, throttle: 0, tx: 0, ty: 0, tz: 0, gear: true, brake: 1 }, touch: { active: false }, held: new Set(), look: { az: 0, el: 0.2, dist: 70 } },
    state: { warp: 1, view: Math.max(0, VIEWS.indexOf(spec.view || 'chase')), skipping: false }, quality: SETTINGS[spec.tier || 'high'], say: (t) => said.push(t),
  };
  const L = {
    ctx, core, spec, args: spec.args || {}, AUTO, PH, SAS, DECK_PH, AL_PH, AUTOLAND, RING, WORLD, PLACE, WHERE, WalkCore, airAt: (h, y) => airAt(core, h, y), log: (...a) => log.push(a.join(' ')),
    // run the flight on, unheard, until a condition holds
    until(ok, step = 50, most = 4e6) { let n = 0; while (!ok(core.s) && n < most) { core.step(step); n += step; if (core.s.crashed > 0) break; } return core.s; },
    toOrbit() { return L.until((s) => s.phase >= PH.orbit, 500); },
  };
  try {
    sound.init(ctx);
    ctx.sound.volume(spec.volume ?? 0.7);
    ctx.sound.atOnce();
    if (moment.start) await moment.start(L);
    ctx.sound.mute(false);
    let debt = 0;
    const frame = (k) => {
      const t = k / fps;
      ctx.dt = k === 0 ? 0 : 1 / fps;
      ctx.now = 1000 * t;
      if (!L.hold) {   // main.js's stepping: whole steps for the time gone by
        debt += ctx.dt * ctx.state.warp;
        const n = Math.floor(debt / DT);
        debt -= n * DT;
        if (moment.before) moment.before(L, t);
        core.controls(ctx.input.hands);
        if (n > 0) core.step(n);
      } else if (moment.before) moment.before(L, t);
      if (moment.each) moment.each(L, t);
      const s = core.s, P = [s.siteE, s.siteN, s.siteU], up = unit(add(P, [0, 0, RE])), axes = bodyAxes([s.qw, s.qx, s.qy, s.qz]);
      const pose = cameraPose(L, s, axes, P, up);
      Object.assign(ctx, { cam: pose.eye, P, axes, up, alt: s.alt });
      ctx.camera.matrixWorldInverse.elements = viewMatrix(pose);
      sound.update(ctx);
      if (raf) { const f = raf; raf = null; f(ctx.now); }
    };
    frame(0);
    for (let k = 1; k < Math.floor(seconds * fps); k++) ac.suspend(k / fps).then(() => { try { frame(k); } catch (e) { log.push(`frame ${k}: ${e.stack || e}`); } ac.resume(); });
    const t0 = performance.now(), buf = await ac.startRendering(), ms = performance.now() - t0;
    const channels = [buf.getChannelData(0), buf.getChannelData(1)];
    const out = { measures: measure(channels), curve: loudnessCurve(channels, 0.4), short: loudnessCurve(channels, 3), said, log, seconds, ms, state: ctx.sound.state };
    if (spec.samples) out.samples = channels.map(base64);
    return out;
  } finally {
    globalThis.AudioContext = wasAC;
    globalThis.requestAnimationFrame = wasRAF;
  }
}

function base64(x) {
  const b = new Uint8Array(x.buffer, x.byteOffset, x.byteLength);
  let s = '';
  for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768));
  return btoa(s);
}

export const names = Object.keys(MOMENTS);
export { FS, measure, loudnessCurve };
