// The orbit sketch's page: the core stepped at its fixed 50 Hz, a round Earth, the Ring, the craft and
// KDFW drawn round them. Two passes: the far one (sky, Earth, stars, anything past 300 km) and, over
// it after the depth is cleared, the near one, so a centimetre at the wheels and the Earth's whole
// disc are both drawn with depth to spare. How much is drawn is a tier's (quality.js), and how the
// frame reaches the screen is the pipeline's (pipeline.js). MIT.

import * as THREE from 'three';
import { Airport } from '../../../web/src/airport.js';
import { findRunwayEnd, validateAirport } from '../../../web/src/airport-layout.js';
import { origin } from '../../../web/src/scene-math.js';
import KDFW from '../../../web/data/kdfw.json' with { type: 'json' };
import { AUTO, DT, HUB_PORT_M, PH, SAS, START, loadCore } from './core.js';
import { Craft } from './craft.js';
import { EYE } from './craft-shape.js';
import { ridingDeck } from './dock-hud.js';
import { FEATURES } from './features.js';
import * as frames from './frames.js';
import { Earth, SUNLIGHT, Stars } from './earth.js';
import { airTables } from './earth-air.js';
import {
  RE, add, bodyAxes, cross, dot, ecefToThree, heightOf, inSight, inertialToEcef, length, scale, siteAxes, sub, three, threeToEcef, unit,
} from './frames.js';
import { Hud } from './hud.js';
import { Input } from './input.js';
import { Governor, TARGET } from './adapt.js';
import { GpuTime } from './gpu-time.js';
import { Pipeline } from './pipeline.js';
import { SETTINGS, earthResolution, isPhone, nextChoice, pixelRatioFor, resolveTier } from './quality.js';
import { Ring } from './ring.js';
import { cornerCos, depthSlices, ringDepth } from './slices.js';
import { AIR_LAW_PA, eyeFromRing, inertialVelocity, keepAbove, worthSeeing } from './view-math.js';

const NEAR = 3e5;                                   // m: nearer than this is drawn in the near pass
const EXPOSURE = 1.4;                               // for AgX: a sunlit grey card at middle grey
const WARPS = [0, 1, 2, 5, 10, 25, 50, 100];
const VIEWS = ['chase', 'cockpit', 'from the Ring'];

const statusEl = document.getElementById('status');
function fail(message) {
  statusEl.textContent = `Failed: ${message}`;
  statusEl.className = 'failed';
}
window.addEventListener('error', (e) => fail(e.message || String(e)));
window.addEventListener('unhandledrejection', (e) => fail(e.reason?.message || String(e.reason)));

// What the device says of itself, for the tier (quality.js, chooseTier). Read from a context of its
// own, made and let go before the page's, because the page's is made to suit the tier.
function deviceReport() {
  const report = {
    renderer: '', maxTextureSize: 0, width: window.screen?.width || window.innerWidth, height: window.screen?.height || window.innerHeight,
    touch: typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches,
    cores: navigator.hardwareConcurrency || 0, memory: navigator.deviceMemory || 0, halfFloat: false,
  };
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return report;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  report.renderer = String((info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || '');
  report.maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  report.halfFloat = Boolean(gl.getExtension('EXT_color_buffer_half_float') || gl.getExtension('EXT_color_buffer_float'));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return report;
}

// The page's control remembers its choice; a host that forbids storage only forgets it.
const SAVED = 'runway-to-ring.graphics';
function savedChoice() { try { return window.localStorage.getItem(SAVED); } catch { return null; } }
function saveChoice(choice) {
  try {
    if (choice === 'auto') window.localStorage.removeItem(SAVED);
    else window.localStorage.setItem(SAVED, choice);
  } catch { /* nothing to remember it in */ }
}

function lights(scene) {
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  const sky = new THREE.HemisphereLight(0x8fb4e8, 0x4a4436, 0.6);
  scene.add(sun, sun.target, sky);
  return { sun, sky };
}

async function main() {
  const core = await loadCore();
  let s = core.reset(START);
  // ?at=<seconds>: start that far into the crew's flight (for a quick look, and for the page's tests)
  const at = Number(new URLSearchParams(location.search).get('at'));
  if (at > 0) while (s.t < at && s.crashed === 0) s = core.step(Math.max(1, Math.min(500, Math.round((at - s.t) / DT))));
  const canvas = document.getElementById('view');
  const params = new URLSearchParams(location.search);
  const report = deviceReport();
  // the tier: quality.settings is what everything below is built from
  const quality = { ...resolveTier({ query: params.get('q'), saved: savedChoice(), report }) };
  quality.settings = SETTINGS[quality.tier];
  // the frame rate held (adapt.js): the picture's size from the frame times, and the tiers stepped while
  // the page chooses them; ?res=fixed keeps the tier's own size, for measuring
  const governor = new Governor({ target: isPhone(report) ? TARGET.phone : TARGET.desktop, tier: quality.tier, auto: quality.choice === 'auto', fixed: params.get('res') === 'fixed' });
  // The canvas's own multisampling is fixed here, once: it is what smooths edges at low, and above low
  // the scene is drawn into a multisampled target instead, so a page that starts above low and is
  // turned down draws low without it until it is loaded again.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !quality.settings.hdr, powerPreference: 'high-performance' });
  if (!renderer.capabilities.isWebGL2) throw new Error('this page needs WebGL 2');
  renderer.autoClear = false;
  renderer.toneMapping = { aces: THREE.ACESFilmicToneMapping, neutral: THREE.NeutralToneMapping, agx: THREE.AgXToneMapping }[params.get('tm')] || THREE.AgXToneMapping;
  renderer.toneMappingExposure = Number(params.get('ex')) || EXPOSURE;
  renderer.shadowMap.enabled = true;   // only the Sun casts, and only where the tier says (setQuality)
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const pipeline = new Pipeline(renderer);
  pipeline.setQuality(quality.settings);
  const gpuTime = new GpuTime(renderer.getContext(), { enabled: !governor.fixed });

  // three scenes: far (past 300 km, the Earth and the stars), near, and mid: the Ring alone, when it lies
  // at depths of its own (slices.js)
  const far = new THREE.Scene(), near = new THREE.Scene(), mid = new THREE.Scene();
  near.fog = new THREE.FogExp2(0x000000, 0);
  const farLights = lights(far), nearLights = lights(near), midLights = lights(mid);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.5, NEAR * 1.2);
  const earth = new Earth({ siteUp: siteAxes(START.lat, START.lon).up, quality: quality.settings });
  let stars = new Stars(quality.settings.stars);
  far.add(stars.points, earth.mesh);
  const craft = new Craft(quality.settings), ring = new Ring(quality.settings);
  near.add(craft.group);
  const o = origin(START.lat, START.lon);
  const found = findRunwayEnd([validateAirport(KDFW)], START.lat, START.lon, START.hdg);
  if (!found) throw new Error('KDFW 17C is not in kdfw.json');
  const airport = new Airport(found.airport, o, { gain: 1, windows: 0.5, pixelRatio: 1 });
  airport.group.traverse((m) => { if (m.isMesh) m.receiveShadow = true; });
  near.add(airport.group);
  const toEcef = threeToEcef(START.lat, START.lon);

  // The reflected sky, where the tier has it: the far scene (the Earth, its air, the stars) drawn into a
  // small cube every few frames and prefiltered for rough and smooth reflection alike (three's PMREM).
  // The craft's metal and glass and the Ring's take their reflections, and the Earth's light from below,
  // from it.
  let env = null;
  function setEnv(settings) {
    if (env) { env.target.dispose(); env.out?.dispose(); env.pmrem.dispose(); env = null; }
    ring.setEnvMap(null);
    if (craft.setEnvMap) craft.setEnvMap(null);
    if (!settings.envMap || !pipeline.canFloat) return;
    const target = new THREE.WebGLCubeRenderTarget(settings.envMap, { type: THREE.HalfFloatType });
    env = { target, camera: new THREE.CubeCamera(1e4, 1e8, target), pmrem: new THREE.PMREMGenerator(renderer), out: null, every: settings.envEvery, n: 0 };
  }
  function updateEnv() {
    // every few frames, and at once when the flight's clock has jumped (skipping ahead, a high warp)
    const jumped = env && Math.abs(s.t - (env.t ?? -1e9)) > 30;
    if (!env || (env.out && ++env.n % env.every !== 0 && !jumped)) return;
    env.t = s.t;
    const autoClear = renderer.autoClear;
    renderer.autoClear = true;
    env.camera.update(renderer, far);
    renderer.autoClear = autoClear;
    const first = !env.out;
    env.out = env.pmrem.fromCubemap(env.target.texture, env.out);
    if (first) {
      ring.setEnvMap(env.out.texture, 1);
      if (craft.setEnvMap) craft.setEnvMap(env.out.texture, 1);
    }
  }
  // The Sun's shadow, where the tier has it: a map round the craft, cast on itself, on the field and on
  // the hub when it is there.
  function setShadows(settings) {
    const L = nearLights.sun;
    L.castShadow = settings.shadowMap > 0;
    airport.group.traverse((m) => { if (m.isMesh) m.receiveShadow = settings.shadowMap >= 2048; });   // a small map is for the craft's own shadow on itself: the field's is drawn (craft.js, shade)
    if (L.shadow.map) { L.shadow.map.dispose(); L.shadow.map = null; }
    L.shadow.mapSize.set(settings.shadowMap || 512, settings.shadowMap || 512);
    Object.assign(L.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 200, far: 1000 });
    L.shadow.camera.updateProjectionMatrix();
    L.shadow.bias = -0.0004;
    L.shadow.normalBias = 0.04;
    L.shadow.radius = 2;
  }

  const input = new Input(canvas);
  const hud = new Hud(document.getElementById('hud'));
  input.bindTouch(document.getElementById('stick'), document.getElementById('knob'), document.getElementById('throttle'),
    document.getElementById('throttle-fill'), document.querySelectorAll('#buttons button'));
  const help = document.getElementById('help');   // front-view.js fills it, and stops the flight while it is read
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const sayEl = document.getElementById('say');
  let sayUntil = 0;
  const say = (text, now) => { sayEl.textContent = text; sayUntil = now + 3500; };
  const state = { warp: 1, view: 0, skipping: false, debt: 0, last: performance.now(), heading: null };
  // What the features see (features.js): fixed parts here, the frame's own filled in each frame.
  const ctx = {
    frames, core, get s() { return s; }, renderer, camera, near, far, craft, ring, airport, earth, stars, input, hud,
    state, START, DT, AUTO, PH, SAS, RE, NEAR, VIEWS, say: (text) => say(text, performance.now()),
    command: (c) => command(c, performance.now()),   // a feature giving a command as a button would
    cam: null, rel: null, axes: null, P: null, up: null, alt: 0, sunSite: null, now: 0, dt: 0,
    // the graphics tier's settings (quality.js): a feature that draws may scale itself by them, and
    // where quality.bloom is over zero the bright things glow by themselves
    get quality() { return quality.settings; }, pipeline,
  };
  for (const f of FEATURES) if (f.init) f.init(ctx);


  const resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    const ratio = pixelRatioFor(quality.settings, w, h, window.devicePixelRatio || 1, governor.scale);
    renderer.setPixelRatio(ratio);
    earth.setResolution(earthResolution(quality.settings, governor.rung));
    renderer.setSize(w, h, false);
    pipeline.setSize(renderer.domElement.width, renderer.domElement.height);
    airport.material.uniforms.uPixelRatio.value = ratio;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();

  // The tier, set: by the address or the saved choice at the start, by the control (9, or GFX), or by
  // the governor below. Everything that depends on it is rebuilt in place, the flight untouched.
  const gfx = document.getElementById('btn-quality');
  const showQuality = () => { if (gfx) gfx.innerHTML = `GFX ${quality.settings.label}${quality.choice === 'auto' ? '<small> · AUTO</small>' : ''}`; };
  function setQuality(tier, choice, why) {
    const was = quality.settings;
    Object.assign(quality, { tier, choice, why, settings: SETTINGS[tier] });
    const q = quality.settings;
    governor.setTier(tier, choice === 'auto');
    pipeline.setQuality(q);
    if (was !== q) {
      ring.setQuality(q);
      if (craft.setQuality) craft.setQuality(q);
      if (earth.setQuality) earth.setQuality(q);
      far.remove(stars.points);
      stars.dispose();
      stars = new Stars(q.stars);
      far.add(stars.points);
      ctx.stars = stars;
    }
    setEnv(q);
    setShadows(q);
    resize();
    showQuality();
  }
  setEnv(quality.settings);
  setShadows(quality.settings);
  showQuality();
  // Each frame's time to the governor; what it changes, done. Frames skipped ahead are the core's, and
  // count for nothing.
  function govern(dtMs) {
    const g = governor.frame(dtMs, { count: !state.skipping, gpuMs: gpuTime.read() });
    if (!g) return;
    if (g.tier) {
      setQuality(g.tier, 'auto', `${quality.why}; ${g.why}`);
      say(`Graphics: ${quality.settings.label.toLowerCase()} (${g.why})`, performance.now());
    } else if (g.resize) resize();
    if (g.offer) say(`Graphics: room for ${g.offer} here (9 or GFX)`, performance.now());
  }

  const handOver = () => {
    const h = input.hands;
    h.throttle = s.throttle;
    h.gear = s.gear > 0.5;
    h.brake = s.onGround > 0.5 && s.tas < 1 ? 1 : 0;
    core.auto(AUTO.off);
    core.sas(SAS.hold);
    help.classList.remove('shown');   // the instruments it would cover are wanted now
  };
  // What the hands set while the crew flies is not flown: say so, rather than nothing.
  const crewFlies = (now) => {
    if (Math.round(s.auto) === AUTO.off) return false;
    say(`The crew has the controls: ${touch ? 'CREW' : 'Space'} takes them`, now);
    return true;
  };

  function command(c, now) {
    for (const f of FEATURES) if (f.command && f.command(c, ctx)) { s = core.read(); return; }
    const auto = Math.round(s.auto);
    switch (c) {
      case 'crew':
        if (auto === AUTO.off) { core.auto(AUTO.crew); say('The crew has it', now); }
        else { handOver(); say('Your controls', now); }
        break;
      case 'approach':   // the core takes it in orbit within 50 km of the Ring, passing it under 50 m/s, and else refuses
        core.auto(AUTO.approach);
        if (Math.round(core.s.auto) === AUTO.approach) say('The crew flies the approach to the hub', now);
        else say('The approach starts in orbit, within 50 km of the Ring and passing it under 50 m/s', now);
        break;
      case 'orbit':
        // On the Ring's deck, or riding with it, the crew to orbit would let go of it: the deck sweeps on at 221
        // m/s and the craft meets a wall (2026-11-21's play-test: O on a pad, a crash in the skip's first step).
        if (ridingDeck(s, core.deck)) {
          say('Riding with the Ring\'s deck: the crew to orbit would let go of it. Lift off and clear the Ring first', now);
          break;
        }
        if (s.phase < PH.orbit || auto !== AUTO.crew) {
          if (auto !== AUTO.crew) core.auto(AUTO.crew);
          state.skipping = true;
          say('Skipping ahead to orbit…', now);
        } else say('In orbit already: the crew holds it there', now);
        break;
      case 'gear':
        if (crewFlies(now)) break;
        input.hands.gear = !input.hands.gear;
        say(input.hands.gear ? 'Gear down' : 'Gear up', now);
        break;
      case 'brake':
        if (crewFlies(now)) break;
        input.hands.brake = input.hands.brake > 0 ? 0 : 1;
        say(input.hands.brake > 0 ? 'Brakes on' : 'Brakes off', now);
        break;
      case 'view':
        do state.view = (state.view + 1) % VIEWS.length; while (!worthSeeing(VIEWS[state.view], s));   // chase always is
        input.look.az = 0;
        break;
      case 'help': help.classList.toggle('shown'); break;
      case 'quality': {
        const choice = nextChoice(quality.choice);
        saveChoice(choice);
        const next = resolveTier({ saved: choice, report });
        setQuality(next.tier, next.choice, next.why);
        say(`Graphics: ${quality.settings.label.toLowerCase()}${choice === 'auto' ? ` (auto: ${next.why})` : ''}${pipeline.note ? `; ${pipeline.note}` : ''}`, now);
        break;
      }
      case 'full': if (!crewFlies(now)) input.hands.throttle = 1; break;
      case 'cut': if (!crewFlies(now)) input.hands.throttle = 0; break;
      case 'slower': state.warp = WARPS[Math.max(0, WARPS.indexOf(state.warp) - 1)]; break;
      case 'faster': state.warp = WARPS[Math.min(WARPS.length - 1, WARPS.indexOf(state.warp) + 1)]; break;
      case 'sas-next': core.sas((Math.round(s.sas) + 1) % 4); say(`Hold: ${['attitude', 'prograde', 'retrograde', 'the Ring'][Math.round(core.s.sas)]}`, now); break;
      case 'reset':   // the start again: the flight, the time, and the camera as it starts (chase, undragged)
        s = core.reset(START);
        Object.assign(input.hands, { throttle: 0, gear: true, brake: 1 });
        Object.assign(state, { warp: 1, skipping: false, debt: 0, view: 0, heading: null, cut: true });
        Object.assign(input.look, { az: 0, el: 0.2, dist: 70 });
        say('Back on 17C', now);
        break;
      default:
        if (c.startsWith('sas')) {
          core.sas(Number(c.slice(3)));
          say(`Hold: ${['attitude', 'prograde', 'retrograde', 'the Ring'][Number(c.slice(3))]}`, now);
        }
    }
    s = core.read();
  }

  // The camera: where it is (site frame, doubles), what it looks at, which way is up.
  function cameraPose(s, axes, P, up) {
    const look = input.look;
    if (VIEWS[state.view] === 'cockpit') {
      const bodyUp = scale(axes.down, -1);
      const eye = add(add(P, scale(axes.fwd, EYE[0])), scale(bodyUp, EYE[1]));   // the pilot's, in the seat (craft-shape.js)
      const ahead = add(axes.fwd, scale(bodyUp, -0.12));
      const yawed = add(scale(ahead, Math.cos(look.az)), scale(axes.right, -Math.sin(look.az)));
      return { eye, target: add(eye, yawed), up: bodyUp };
    }
    if (VIEWS[state.view] === 'from the Ring') {
      const R = [s.ringE, s.ringN, s.ringU], axis = [s.ringAxE, s.ringAxN, s.ringAxU];
      const top = unit(add(R, [0, 0, RE]));
      return { eye: eyeFromRing(R, axis, top, HUB_PORT_M), target: P, up: top };
    }
    return chasePose(s, axes, P, up, look);
  }
  // chase: behind the nose's heading, above, turned by look: the drag, or the shot of whoever places the eye (opening-view.js)
  function chasePose(s, axes, P, up, look) {
    let h = sub(axes.fwd, scale(up, dot(axes.fwd, up)));
    if (length(h) < 0.2 && state.heading) h = state.heading;
    h = unit(h);
    state.heading = h;
    const side = cross(h, up);
    const dir = add(scale(h, Math.cos(look.az)), scale(side, Math.sin(look.az)));
    const back = add(scale(dir, -Math.cos(look.el)), scale(up, Math.sin(look.el)));
    const eye = keepAbove(add(P, scale(back, look.dist)), up);   // never under the ground, however the drag swings it
    return { eye, target: add(P, scale(up, 2.5)), up };
  }
  ctx.chase = chasePose;

  function screenOf(rel) {   // a point from the eye, three.js axes -> CSS pixels, or null behind
    const v = new THREE.Vector3(rel[0], rel[1], rel[2]);
    const ahead = v.clone().applyQuaternion(camera.quaternion.clone().invert());
    if (ahead.z > -1) return null;
    v.project(camera);
    if (Math.abs(v.x) > 1.2 || Math.abs(v.y) > 1.2) return null;
    return [((v.x + 1) / 2) * window.innerWidth, ((1 - v.y) / 2) * window.innerHeight];
  }

  function frame(now) {
    // never back: a frame's time is when it was begun, and the first can have been begun while the page was still being made.
    // (It came out 1.4 s before the start; the approach's eye, gliding by the frame's time, began its way 900 km off.)
    const dt = Math.min(0.25, Math.max(0, (now - state.last) / 1000));
    govern(now - state.last);
    state.last = now;
    gpuTime.begin();
    for (const c of input.poll(dt)) command(c, now);
    ctx.now = now;
    ctx.dt = dt;
    const owner = FEATURES.find((f) => f.owns && f.owns(ctx));
    if (owner) {   // a feature that draws the whole frame itself
      renderer.info.reset();   // the pipeline counts a frame's draws when it draws; here the feature does
      owner.frame(ctx, dt);
      s = core.s;
      gpuTime.end();
      requestAnimationFrame(frame);
      return;
    }
    core.controls(input.hands);

    if (state.skipping) {
      s = core.step(1500);
      if (s.phase >= PH.orbit || s.crashed > 0 || s.auto !== AUTO.crew) {
        state.skipping = false;
        state.warp = 1;
        state.debt = 0;
      }
    } else {
      const warp = state.running = Math.min(state.warp, ...FEATURES.map((f) => (f.slow ? f.slow(ctx) : Infinity)));   // a feature may hold the time back for a while (Mach 1)
      state.debt += dt * warp;
      let n = Math.floor(state.debt / DT);
      const cap = Math.max(5, Math.ceil((warp * 0.1) / DT));   // past this the debt is dropped, not run
      if (n > cap) { n = cap; state.debt = 0; } else state.debt -= n * DT;
      s = core.step(n);
    }
    // The controls come to the pilot at one to one, however they come: taken with Space, or handed over by a crew
    // done (down on the deck, docked), which left time as it ran, up to a hundredfold (2026-11-21's play-test:
    // "Yours, held on the deck" at 100×). TIME + speeds it again.
    const flier = Math.round(s.auto);
    if (flier === AUTO.off && state.flier !== undefined && state.flier !== AUTO.off && state.warp > 1) {
      state.warp = 1;
      state.debt = 0;
    }
    state.flier = flier;

    const P = [s.siteE, s.siteN, s.siteU];
    const up = unit(add(P, [0, 0, RE]));
    const axes = bodyAxes([s.qw, s.qx, s.qy, s.qz]);
    let pose = cameraPose(s, axes, P, up);
    for (const f of FEATURES) if (f.pose) pose = f.pose(ctx, pose, { axes, P, up }) || pose;   // a feature may place the eye itself
    state.cut = false;   // set by a start at another place (scenes.js): its first picture is its own, with no going over from the last
    const cam = pose.eye;
    const rel = (p) => three(sub(p, cam));

    // the camera sits at the origin of what is drawn; everything else is placed from it
    camera.position.set(0, 0, 0);
    camera.up.set(...three(pose.up));
    camera.lookAt(new THREE.Vector3(...rel(pose.target)));
    camera.updateMatrixWorld();

    const alt = heightOf(cam);
    const sunSite = [s.sunE, s.sunN, s.sunU], sun = three(sunSite);
    const shadowed = !inSight(add(P, scale(sunSite, 2e7)), P, 0);             // the craft in the Earth's shadow

    const craftRel = rel(P);
    craft.update(craftRel, three(axes.fwd), three(scale(axes.down, -1)), three(axes.right), s, now / 1000, renderer.getPixelRatio(), three(up));
    craft.group.visible = VIEWS[state.view] !== 'cockpit';
    const craftNear = length(craftRel) < NEAR;
    (craftNear ? near : far).add(craft.group);
    const R = [s.ringE, s.ringN, s.ringU];
    const ringRel = rel(R), ringAxis = three([s.ringAxE, s.ringAxN, s.ringAxU]);
    ring.update(ringRel, ringAxis, three([s.ringRefE, s.ringRefN, s.ringRefU]), now / 1000, sun, shadowed ? 0 : 1, renderer.getPixelRatio());
    const ringNear = length(ringRel) < NEAR;
    (ringNear ? near : far).add(ring.group);
    ring.group.visible = inSight(cam, R, -10000);
    // The field is drawn flat, level at the start point; the ground is round, and lies 0.3 m under that level 2 km down the
    // runway: near the ground the field is lowered to meet it where the craft is, or wheels and shadow would sink in it.
    const out2 = P[0] * P[0] + P[1] * P[1], low = Math.min(1, Math.max(0, (2000 - heightOf(P)) / 1400));
    airport.group.position.set(...rel([0, 0, out2 < 1.5e8 ? low * (Math.sqrt(RE * RE - out2) - RE) : 0]));
    // the field, drawn without the air in front of it, gives way to the Earth's own ground well above it
    airport.group.visible = length(cam) < NEAR && heightOf(cam) < 15000 && inSight(cam, [0, 0, 0]);
    airport.update({ x: cam[0], y: cam[2], z: -cam[1] }, s.t);

    // the near slices: the Ring in one of its own where nothing near shares its depths
    const baseNear = VIEWS[state.view] === 'cockpit' ? 0.2 : 0.5;
    let slices = [{ scene: near, near: baseNear, far: NEAR * 1.2 }];
    if (ringNear && ring.group.visible) {
      const c = scale(ringRel, -1), ay = dot(c, ringAxis);
      const depth = ringDepth(ay, length(sub(c, scale(ringAxis, ay))), length(ringRel));
      let stuff = null;
      const span = (lo, hi) => { stuff = stuff ? { min: Math.min(stuff.min, lo), max: Math.max(stuff.max, hi) } : { min: lo, max: hi }; };
      if (craft.group.visible && craftNear) span(Math.max(0, length(craftRel) - 30), length(craftRel) + 30);
      if (airport.group.visible) span(0, NEAR);
      const plan = depthSlices(depth, stuff, { base: baseNear, far: NEAR * 1.2, cosEdge: cornerCos(camera.fov, camera.aspect) });
      if (plan.some((p) => p.scene === 'ring')) mid.add(ring.group);
      slices = plan.map((p) => ({ ...p, scene: p.scene === 'ring' ? mid : near }));
    }
    state.slices = slices.length;

    // the Sun, the sky's light, the Earth's
    const camUp = unit(add(cam, [0, 0, RE]));
    const sunUp = dot(sunSite, camUp);
    const thin = Math.min(1, Math.max(0, (alt - 20000) / 60000));            // 0 in the air, 1 above it
    const daylight = Math.min(1, Math.max(0, sunUp * 5 + 0.3));
    // Near things in the air have the very light the globe has round them (earth-air.js's tables): the Sun's, reddened and
    // dimmed by the air it came through, and the sky's, at the exposure the globe is seen by (earth.js, uGain, a frame old); so
    // that the craft, the field and the country are one photograph at every hour. Above the air they pass to the plain
    // sunlight the Ring is lit by, whose own print has the exposure (fx.js).
    const table = airTables(), seen = 1 + ((earth.uniforms.uGain.value || 1) - 1) * (1 - thin), T = table.sun(Math.max(2, Math.min(alt, 9e4)), sunUp, [0, 0, 0]), E = table.skyLight(sunUp);
    const sunRGB = T.map((x) => SUNLIGHT * seen * (shadowed && alt > 9e4 ? 0 : x * (1 - thin) + (shadowed ? 0 : thin)));
    const aloft = Math.exp(-Math.max(0, alt) / 9000), skyRGB = E.map((x, i) => SUNLIGHT * seen * x * aloft * (1 - thin) + 0.15 * [0.95, 0.9, 0.95][i] * thin), overGround = Math.max(0, dot(sunSite, up));
    const soil = [0.15, 0.14, 0.085].map((a, i) => (a * SUNLIGHT * seen * (T[i] * overGround + E[i])) * (1 - thin) + 0.15 * [0.3, 0.32, 0.36][i] * (0.4 + 0.6 * overGround) * thin);
    const strongest = Math.max(...sunRGB, 1e-6);
    for (const L of [farLights, nearLights, midLights]) {
      // the light's direction is all the lighting reads; its place is where the shadow is looked at from
      L.sun.target.position.set(...craftRel);
      L.sun.position.set(craftRel[0] + sun[0] * 600, craftRel[1] + sun[1] * 600, craftRel[2] + sun[2] * 600);
      L.sun.intensity = strongest;
      L.sun.color.setRGB(sunRGB[0] / strongest, sunRGB[1] / strongest, sunRGB[2] / strongest);
      L.sky.intensity = 1;
      L.sky.color.setRGB(...skyRGB);
      L.sky.groundColor.setRGB(...soil);
      L.sky.position.set(...three(up));
    }

    // the near things' haze: the air between the eye and the field, thinning with height
    near.fog.density = 4.5e-5 * Math.exp(-alt / 8000);
    near.fog.color.setRGB(0.1, 0.125, 0.16).multiplyScalar(0.3 + 0.7 * daylight);

    // the stars: fixed in the sky, which turns over the site
    const t = s.t;
    stars.update({
      x: ecefToThree(inertialToEcef([1, 0, 0], t), START.lat, START.lon),
      y: ecefToThree(inertialToEcef([0, 1, 0], t), START.lat, START.lon),
      z: ecefToThree(inertialToEcef([0, 0, 1], t), START.lat, START.lon),
    }, Math.max(thin, Math.min(1, Math.max(0, -sunUp * 6 - 0.3))));

    Object.assign(ctx, { cam, rel, axes, P, up, alt, sunSite });
    for (const f of FEATURES) if (f.update) f.update(ctx);

    camera.near = 1e4;
    camera.far = 1e8;
    camera.updateProjectionMatrix();
    earth.update(camera, renderer.domElement.height, rel([0, 0, -RE]), alt, sun, toEcef);
    updateEnv();
    pipeline.render(() => {
      camera.near = 1e4;
      camera.far = 1e8;
      camera.updateProjectionMatrix();
      renderer.render(far, camera);
      for (const f of FEATURES) if (f.under) f.under(ctx);
      for (const slice of slices) {
        renderer.clearDepth();
        camera.near = slice.near;
        camera.far = slice.far;
        camera.updateProjectionMatrix();
        renderer.render(slice.scene, camera);
      }
      for (const f of FEATURES) if (f.over) f.over(ctx);   // drawn over the finished scenes, the frame's own target still bound
    });

    // where the craft is going (as a feature has it, over the Ring's floor; relative to the Ring when it is near; or through the
    // air) and the Ring
    let vel = FEATURES.map((f) => (f.going ? f.going(ctx) : null)).find(Boolean);
    if (vel) { /* said */ } else if (s.ringRange < 2e5) vel = [s.vrelE, s.vrelN, s.vrelU];
    else {
      const a = (s.alpha * Math.PI) / 180, b = (s.beta * Math.PI) / 180;
      vel = add(add(scale(axes.fwd, Math.cos(a) * Math.cos(b)), scale(axes.right, Math.sin(b))), scale(axes.down, Math.sin(a) * Math.cos(b)));
      // above the air the marker shows the velocity in space, prograde as the PROGRADE hold flies it
      if (s.qbar < AIR_LAW_PA) vel = inertialVelocity(scale(vel, s.tas), P, START.lat);
    }
    ctx.going = vel;   // for a feature that draws about that mark, a frame on
    const moving = length(vel) > 0.5 && (s.tas > 5 || s.ringRange < 2e5);
    hud.draw(s, { warp: state.skipping ? 'MAX' : Math.round(state.running ?? state.warp), view: VIEWS[state.view], hands: input.hands }, {
      velocity: moving ? screenOf(scale(three(unit(vel)), 1e4)) : null,
      ring: screenOf(ringRel),
    }, now, {
      extra: FEATURES.flatMap((f) => (f.hud ? f.hud(ctx) : [])),
      status: FEATURES.map((f) => (f.status ? f.status(ctx) : null)).find(Boolean) || null,
    });
    if (now > sayUntil) sayEl.textContent = '';
    gpuTime.end();
    requestAnimationFrame(frame);
  }

  window.orbitSketch = { core, renderer, earth, ring, craft, state, ctx, quality, pipeline, governor, gpuTime, command: (c) => command(c, performance.now()) };   // for tests
  statusEl.textContent = core.note || '';
  requestAnimationFrame(frame);
}

main().catch((e) => fail(e.message || String(e)));
