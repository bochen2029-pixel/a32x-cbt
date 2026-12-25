// The page, stood in for, in node: the sound's own part (sound.js, all of it) driven frame by frame over the core's own flight as
// main.js drives it, onto a stand-in for Web Audio. For the tests of what is wired to what: which moment is played when, from which
// side, and what a mute, a hidden page or a broken readout does. Not a test itself. MIT.
//
//   const L = await stand({ view: 'chase' });      // the core on the runway, the sound on
//   L.until((s) => s.t > 30); L.watch('gear'); L.frame(); L.events   // [{ name, t (the core's), at, args }]

import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AL_PH, AUTOLAND_OUT } from '../src/autoland-hud.js';
import { AUTO, Core, DT, PH, RING, SAS, START } from '../src/core.js';
import { DECK_OUT, DECK_PH } from '../src/deck-hud.js';
import { DOCK_OUT } from '../src/dock-hud.js';
import { RE, add, bodyAxes, cross, dot, scale, sub, unit } from '../src/frames.js';
import { SETTINGS } from '../src/quality.js';
import { RING_AIR_OUT, WORLD, airAt } from '../src/ring-air.js';
import { TV_OUT } from '../src/tv-hud.js';
import { fakeAudio } from './fake-audio.mjs';
import { cameraPose, viewMatrix } from './sound-camera.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
export const skip = !existsSync(built) && `no module at ${built}: build it first`;
export { AL_PH, AUTO, DECK_PH, PH, RING, SAS, WORLD, add, airAt, cross, dot, scale, sub, unit };

const VIEWS = ['chase', 'cockpit', 'from the Ring', 'from the ground'];

// A place in the Ring as it stands: s metres round the floor (spinward), c along the axis, h up; and the directions there.
export function ringPlace(s, arc, c, h) {
  const axis = [s.ringAxE, s.ringAxN, s.ringAxU], ref = [s.ringRefE, s.ringRefN, s.ringRefU], third = cross(ref, axis), a = arc / RING.floor;
  const outward = add(scale(ref, Math.sin(a)), scale(third, Math.cos(a)));
  return { p: add([s.ringE, s.ringN, s.ringU], add(scale(outward, RING.floor - h), scale(axis, c))), up: scale(outward, -1), spinward: cross(axis, outward), axis };
}

let modules = 0;
export async function stand({ view = 'chase', tier = 'high', wait = false, on = true, saved = null } = {}) {
  const core = new Core(await createRequire(import.meta.url)(built)());
  core.reset(START);
  for (const [key, names, fn] of [['dock', DOCK_OUT, 'dock'], ['deck', DECK_OUT, 'deck'], ['ringAir', RING_AIR_OUT, 'ring_air'], ['autoland', AUTOLAND_OUT, 'autoland'], ['tv', TV_OUT, 'tv']]) core.addBlock(key, `_oc_${fn}_out`, `_oc_${fn}_out_len`, names);
  core.m._oc_world(WORLD.roofed);
  core.read();

  const fake = fakeAudio(), ac = fake.ac, listeners = {}, store = new Map(saved ? [['orbit.sound', JSON.stringify(saved)]] : []);
  Object.assign(ac, { state: 'running', resume() { ac.state = 'running'; return Promise.resolve(); }, suspend() { ac.state = 'suspended'; return Promise.resolve(); } });
  const listen = (type, f) => { (listeners[type] ||= []).push(f); }, element = () => ({ dataset: {}, style: {}, addEventListener() {}, setAttribute() {}, appendChild() {} });
  globalThis.AudioContext = function Given() { return ac; };
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  globalThis.location = { search: '' };
  globalThis.window = { addEventListener: listen };
  globalThis.document = { hidden: false, getElementById: () => null, createElement: element, head: element(), addEventListener: listen };
  const L = { core, ac, sent: fake.sent, said: [], events: [], raf: [], debt: 0, eye: null };
  globalThis.requestAnimationFrame = (f) => { L.raf.push(f); return 1; };

  const { sound } = await import(`../src/sound.js?stand=${modules++}`);   // its own memory each time
  const ctx = {
    core, get s() { return core.s; }, VIEWS, AUTO, PH, SAS, START, DT, RE, dt: 0, now: 0, cam: null, P: null, axes: null, up: null, alt: 0,
    camera: { matrixWorldInverse: { elements: viewMatrix({ eye: [0, 0, 0], target: [0, 1, 0], up: [0, 0, 1] }) } },
    input: { hands: { pitch: 0, roll: 0, yaw: 0, throttle: 0, tx: 0, ty: 0, tz: 0, gear: true, brake: 1 }, touch: { active: false }, held: new Set(), look: { az: 0, el: 0.2, dist: 70 } },
    state: { warp: 1, view: VIEWS.indexOf(view), skipping: false }, quality: SETTINGS[tier], say: (t) => L.said.push(t),
  };
  Object.assign(L, {
    ctx, sound, listeners,
    fire(type, e = {}) { for (const f of listeners[type] || []) f(e); },
    until(ok, step = 50, most = 4e6) { for (let n = 0; !ok(core.s) && n < most && !(core.s.crashed > 0); n += step) core.step(step); return core.s; },
    orbit() { return L.until((s) => s.phase >= PH.orbit, 500); },
    // note each of the instrument's moments as it is played
    watch(...names) { const e = ctx.sound.engine; for (const name of names) { const f = e[name].bind(e); e[name] = (at, ...args) => { L.events.push({ name, t: core.s.t, at, args }); return f(at, ...args); }; } return L.events; },
    // one frame of the page: the core stepped, the camera placed, the sound's update, and what waits for the next frame
    frame(dt = 1 / 60) {
      ctx.dt = dt; ctx.now += 1000 * dt;
      if (ac.state === 'running') ac.currentTime += dt;
      L.debt += dt * ctx.state.warp;
      const n = Math.floor(L.debt / DT);
      L.debt -= n * DT;
      core.controls(ctx.input.hands);
      if (n > 0) core.step(n);
      if (L.after) L.after(core);
      const s = core.s, P = [s.siteE, s.siteN, s.siteU], up = unit(add(P, [0, 0, RE])), axes = bodyAxes([s.qw, s.qx, s.qy, s.qz]), pose = cameraPose(L, s, axes, P, up);
      Object.assign(ctx, { cam: pose.eye, P, axes, up, alt: s.alt });
      ctx.camera.matrixWorldInverse.elements = viewMatrix(pose);
      sound.update(ctx);
      for (const f of L.raf.splice(0)) f(ctx.now);
    },
    fly(seconds, each = null) { for (let k = 0; k < seconds * 60; k++) { if (each) each(k / 60); L.frame(); } },
  });
  sound.init(ctx);
  ctx.sound.volume(0.7);
  if (!wait) ctx.sound.atOnce();
  if (on) ctx.sound.mute(false);
  return L;
}
