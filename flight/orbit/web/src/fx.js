// fx.js — what the flight does to the air and the light about the craft, and to the craft itself: its parts moving as
// they are told, the exhaust and what it lights, mist off a wing pulled hard, a trail in the cold, smoke and dust, the
// small thrusters, the fire of an entry and the skin that glows from it. Everything shown comes from the core's
// readouts and from seeds, by the flight's own clock; nothing here flies. The sums are fx-math.js's and fx-now.js's,
// without a browser; how much of it is drawn is the tier's (quality.js). MIT.

import * as THREE from 'three';
import { CRAFT_OUT, Motion } from './craft-motion.js';
import { PanelScreens } from './craft-panel.js';
import { LAMPS } from './craft-shape.js';
import { add, dot, inSight, length, scale, sub, three } from './frames.js';
import { shake } from './boom-math.js';
import { Flyby, Weight, jolt, roughness } from './fx-camera.js';
import { Sheath } from './fx-entry.js';
import { Haze } from './fx-haze.js';
import { Pool } from './fx-light.js';
import {
  brakeTemp, condensed, contrail, exhaust, follow, hotLight, humidity, leeMist, plumeLamp, portsFor, seeded, sheath, splash, stopDown, tipPull, tyreSmoke, valve, veil,
} from './fx-math.js';
import { Mist } from './fx-mist.js';
import { alongCraft, atCraft, floorUnder, flowPast, jetsNow } from './fx-now.js';
import { Plumes } from './fx-plume.js';
import { Ports } from './fx-ports.js';
import { Puffs } from './fx-puffs.js';
import { Ribbons, Track } from './fx-ribbons.js';
import { CraftDepth } from './fx-volume.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const D2R = Math.PI / 180, THRUST = 706e3;   // N, the drive's at full (orbit_core's T_MAX)
const PLUME_LIGHT = [120, 160, 240], LAMP_LIGHT = [9000, 8600, 7700], RUNWAY = [0.21, 0.205, 0.19], DECK = [0.085, 0.09, 0.10];

const FLYBY_VIEW = 'flyby';

export const fx = {
  name: 'fx',

  init(ctx) {
    ctx.core.addBlock('craft', '_oc_craft_out', '_oc_craft_out_len', CRAFT_OUT);
    this.motion = new Motion();
    this.group = new THREE.Group();      // the craft's own frame again, seen from the cockpit too, where the craft is not drawn
    this.group.name = 'fx';
    this.skin = [300, 300, 300];         // K: the nose's carbon, the edges', the belly's tiles
    this.trails = [new Track({ every: 0.3, apart: 70, life: 75, most: 260 }), new Track({ every: 0.3, apart: 70, life: 75, most: 260 })];
    this.tips = [0, 1].map(() => new Track({ every: 0.04, apart: 4, life: 1.6, most: 70 }));
    this.ropes = [0, 1].map(() => new Track({ every: 0.04, apart: 4, life: 1.4, most: 70 }));
    this.fire = new Track({ every: 0.4, apart: 700, life: 42, most: 120 });
    this.exposure = ctx.renderer.toneMappingExposure;   // the page's own, which an entry's fire closes down
    this.airAt = this.airReader(ctx.core);
    ctx.fx = this;   // for whoever wants the craft's depth or the mist's numbers, and for the tests
    this.last = { t: null, compress: [0, 0, 0], shed: 0, dust: 0, wash: 0 };
    this.panel = typeof document === 'undefined' ? null : new PanelScreens(ctx.quality.craft.detail > 0 ? 1200 : 600);
    this.build(ctx);
    if (!ctx.VIEWS.includes(FLYBY_VIEW)) ctx.VIEWS.push(FLYBY_VIEW);
    this.weight = new Weight();
    this.flyby = new Flyby();
    this.jolts = [];
  },

  // The eye (main.js asks every feature in turn): the chase camera with a little weight, and the flyby. The sound barrier's
  // own moves come first and are left alone (boom-view.js).
  pose(ctx, base, { axes, P, up }) {
    const s = ctx.s, view = ctx.VIEWS[ctx.state.view], calm = Boolean(ctx.boom && ctx.boom.calm);
    if (view === 'chase' && s.crashed < 0.5) {
      const x = this.weight.step(s.t, P);
      if (calm || (ctx.boom && ctx.boom.eye)) return null;
      return { ...base, eye: this.above(add(base.eye, x), up) };
    }
    this.weight.clear();
    if (view !== FLYBY_VIEW) { this.flew = null; return null; }
    const from = this.flew && s.t >= this.flew.t && s.t - this.flew.t < 60 ? this.flew : null, gone = from ? s.t - from.t : 0;
    const moved = from && gone > 0 ? scale(sub(P, from.P), 1 / gone) : null, speed = moved ? length(moved) : from ? from.speed : 0;
    const dir = speed > 3 && moved ? moved : from && from.speed > 3 ? from.dir : axes.fwd;
    this.flew = { t: s.t, P: [...P], speed, dir };
    // by the flight's clock, but no faster than the page's own when time is speeded up: it is someone's eye
    const f = this.flyby.step(Math.min(gone, ctx.dt * 1.25), { P, dir, up, speed, wide: ctx.input.look.dist / 70, clear: (p) => this.above(p, up) });
    if (ctx.camera.fov !== f.fov) { ctx.camera.fov = f.fov; ctx.camera.updateProjectionMatrix(); }
    return { eye: f.eye, target: P, up };
  },
  above(p, up, least = 1.8) { const h = Math.hypot(p[0], p[1], p[2] + 6371000) - 6371000; return h < least ? add(p, scale(up, least - h)) : p; },

  // The ride: the eye shaken as the seat is, as much in the cockpit as it is, a third of it from behind (boom-math.js, shake).
  ride(ctx, { t, floor, dense, strength }) {
    const s = ctx.s, view = ctx.VIEWS[ctx.state.view], share = view === 'cockpit' ? 1 : view === 'chase' ? 0.33 : 0;
    this.jolts = this.jolts.filter((j) => t >= j.t && t - j.t < 6);
    if (share === 0 || s.crashed > 0.5) return;
    const g = roughness({ rolling: floor && this.motion.state.compress.some((c) => c > 0) ? floor.speed : 0, throttle: s.throttle, dense, attack: s.alpha, qbar: s.qbar, fire: strength });
    if (!(g > 0.002) && !this.jolts.length) return;
    const k = shake(t, { rms: g * share, blows: this.jolts.map((j) => ({ t: j.t, g: j.g * share })), calm: Boolean(ctx.boom && ctx.boom.calm), seed: 71 }), c = ctx.camera;
    c.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(k.pitch, k.yaw, k.roll)));
    c.updateMatrixWorld();
  },

  // The Earth's air at a height, the core's own (orbit_core.h, oc_atmosphere).
  airReader(core) {
    const m = core.m, at = m._malloc(32), read = { rho: 0, p: 0, T: 288, sound: 340 };
    return (alt) => {
      m._oc_atmosphere(alt, at, at + 8, at + 16, at + 24);
      const h = m.HEAPF64, k = at / 8;
      read.rho = h[k]; read.p = h[k + 1]; read.T = h[k + 2]; read.sound = h[k + 3];
      return read;
    };
  },

  build(ctx) {
    this.clear();
    const q = ctx.quality.craft, steps = q.plumeSteps;
    this.tier = ctx.quality;
    this.depth = new CraftDepth();
    this.parts = {
      plumes: new Plumes(steps, this.depth), sheath: new Sheath(steps, this.depth), ports: new Ports(), pool: new Pool(),
      ribbons: new Ribbons(), smoke: new Puffs(q.detail > 1 ? 320 : 200, q.detail === 0), spray: new Puffs(q.detail > 1 ? 320 : 200, q.detail === 0), haze: new Haze(),
      mist: q.detail > 0 ? new Mist(Math.round(steps * 1.6), this.depth) : null,
    };
    const p = this.parts;
    this.group.add(p.plumes.mesh, p.sheath.mesh, p.ports.mesh);
    if (p.mist) this.group.add(p.mist.mesh);
    ctx.near.add(this.group, p.pool.mesh, p.ribbons.mesh, p.smoke.mesh);
    ctx.ring.spin.add(p.spray.mesh);
    ctx.pipeline.bend.add(p.haze.mesh);
  },

  clear() {
    if (!this.parts) return;
    for (const p of Object.values(this.parts)) p?.dispose();
    this.depth.dispose();
    this.parts = null;
  },

  update(ctx) {
    if (this.tier !== ctx.quality) this.build(ctx);
    const { core, craft } = ctx, s = core.s, t = s.t, p = this.parts, lt = this.last;
    const dt = lt.t === null ? 0 : t - lt.t, jumped = lt.t === null || dt < 0 || dt > 5, lived = jumped ? 0 : dt;
    const P = ctx.P, axes = ctx.axes, deck = core.deck, ringAir = core.ringAir, tv = core.tv, ret = core.ret;

    // where the craft is and what is round it
    const floor = floorUnder({ s, P, up: ctx.up, deck, ringAir }), onDeck = floor?.kind === 'deck', air = this.airAt(s.alt);
    const inRing = onDeck && ringAir && ringAir.open > 0.5, pressure = inRing ? Math.max(ringAir.nozzlePressure, air.p) : air.p;
    const dense = inRing ? ringAir.nozzleSigma : air.rho / 1.225, damp = inRing ? 0.5 : humidity(s.alt);
    const sunSite = ctx.sunSite, lit = inSight(add(P, scale(sunSite, 2e7)), P, 0);
    // how far it is night for the craft's own lamps: they come up as the Sun goes down, and none is left on in its light
    const night = lit ? clamp01((0.055 - dot(sunSite, ctx.up)) / 0.06) * clamp01((30000 - s.alt) / 12000) : 1;
    const swivel = (deck && Number.isFinite(deck.nozzle) ? deck.nozzle : 0) * D2R, gimballed = tv && tv.flying > 0.5;
    const flow = flowPast(s.alpha, s.beta), upCraft = floor ? alongCraft(axes, floor.up) : [0, 1, 0];

    // its parts, moved
    const spaceborne = s.qbar < 5 && s.alt > 9e4 && !(onDeck && deck.onDeck > 0.5 && inRing);
    const pose = this.motion.step({
      t, gear: s.gear > 0.5 ? 1 : 0, alpha: s.alpha, qbar: s.qbar, onFloor: s.onGround > 0.5 || (onDeck && deck.onDeck > 0.5), height: floor && floor.height < 12 ? floor.height : null, up: upCraft,
      speed: floor ? floor.speed : 0, throttle: s.throttle, swivel, turnX: core.craft.turnX, turnY: core.craft.turnY, turnZ: core.craft.turnZ,
      gimbalPitch: gimballed ? tv.gimbalPitch * D2R : null, gimbalYaw: gimballed ? tv.gimbalYaw * D2R : null, gimbalRoll: gimballed ? (tv.gimbalRoll || 0) * D2R : null, brake: core.craft.brake, steer: core.craft.steer * D2R, probe: spaceborne ? 1 : 0,
    });
    craft.move(pose);
    this.group.position.copy(craft.group.position);
    this.group.quaternion.copy(craft.group.quaternion);
    this.group.updateMatrixWorld(true);
    // from the cockpit the craft is drawn too, all but the pilot whose eye it is; main.js has put it out of sight, so that
    // the depth is shared out as if it were not there, and nothing after this asks. Not through the telescope.
    const inside = ctx.VIEWS[ctx.state.view] === 'cockpit', drawn = !inside || (s.crashed < 0.5 && ctx.camera.fov > 30);
    if (inside && drawn) craft.group.visible = true;
    const pilot = Math.round(s.auto) === ctx.AUTO.off, h = ctx.input.hands;
    craft.move({ aboard: inside ? 1 : 0, lever: s.throttle, stick: pilot ? [h.pitch, h.roll] : [core.craft.turnY, core.craft.turnX] });
    this.depth.uniforms.uClear.value = inside ? 2.6 : 0;
    const eye = this.group.worldToLocal(new THREE.Vector3(0, 0, 0)).toArray();
    const slab = floor ? { up: upCraft, w: -floor.height } : null, near = s.ringRange < 12000 ? 24 : 1.5;   // by the Ring the picture starts further off (slices.js)

    // the exhaust, and the light of it
    const jets = jetsNow({ throttle: s.throttle, swivel, gimbalPitch: pose.gimbalPitch, gimbalYaw: pose.gimbalYaw, gimbalRoll: pose.gimbalRoll, jet: pose.jet, turnX: core.craft.turnX });
    const gas = p.plumes.update(inside ? [] : jets, s.throttle, pressure, t, eye, slab, near);
    const lamp = plumeLamp(exhaust(s.throttle, pressure)), flicker = 1 + 0.07 * (seeded(Math.floor(t * 50), 3) - 0.5);
    for (let i = 0; i < 2; i++) {
      const j = jets[i], l = craft.lamps[i];
      l.colour.set(...PLUME_LIGHT).multiplyScalar(j ? lamp.power * flicker : 0);
      l.size = lamp.size;
      if (j) l.p.set(j.p[0] + j.d[0] * lamp.back, j.p[1] + j.d[1] * lamp.back, j.p[2] + j.d[2] * lamp.back);
    }

    // the entry: how the air round the craft shines, and the skin heating and cooling under it
    const heat = ret ? ret.heat : 0, glow = sheath(heat, s.tas), hot = ret && ret.temp > 0 ? ret.temp : air.T, want = [hot, 200 + 0.80 * hot, 200 + 0.62 * hot];
    for (let i = 0; i < 3; i++) this.skin[i] = jumped ? want[i] : follow(this.skin[i], Math.max(want[i], 200), lived);
    craft.uniforms.uHot.value.set(...this.skin);
    p.sheath.update(glow, flow, t, eye, near, inside);
    craft.flow.set(-flow[0], -flow[1], -flow[2]);
    craft.uniforms.uFlowColour.value.set(...glow.core).multiplyScalar(6 * glow.strength * glow.strength * flicker);
    ctx.renderer.toneMappingExposure = this.exposure * stopDown(glow.strength);
    // the Sun and the sky on the craft: the Earth's own exposure (earth.js), and its scale; less of the scene's plain sky
    // light where the craft has the real one to reflect
    const gain = 1 + ((ctx.earth.uniforms.uGain ? Math.min(2.2, Math.max(0.85, ctx.earth.uniforms.uGain.value)) : 1) - 1) * (lit ? 1 : 0) * clamp01((ctx.alt - 20000) / 60000);   // in the air the scene's lights have the exposure in them (main.js)
    craft.uniforms.uPrint.value.x = gain;
    craft.uniforms.uSky.value = craft.envMap ? 0.35 : 1;
    craft.uniforms.uSky2.value = 1 / (gain * 1.45);
    craft.shared.uDaylight.value = 1 - night;

    // mist over the wing, and what of it streams on behind; threads off the tips
    const sunT = three(sunSite), day = this.daylight(ctx), burst = tv && tv.burst > 0 ? tv.burst : null;
    const moist = inRing ? { T: 288.15, p: pressure, damp } : { T: air.T, p: air.p, damp };
    const mist = s.qbar > 200 && !inRing ? leeMist(s.alpha, s.qbar, moist, burst) : { core: 0, sheet: 0, wake: 0, burst: 0 };
    this.mistNow = mist;
    const sunCraft = this.group.worldToLocal(new THREE.Vector3(...sunT).add(this.group.position)).normalize().toArray();
    p.mist?.update(mist, flow, s.tas, t, eye, sunCraft, day.sun.map((v) => v * 0.31), day.sky.map((v) => v * 0.31), slab, near);

    // the small thrusters, valve by valve; in thick air the surfaces have the work
    const free = s.qbar < 900 && s.onGround < 0.5 && !(core.dock && core.dock.docked > 0.5) && s.crashed < 0.5, c = core.craft;
    if (free) {
      const share = portsFor([c.pushX, -c.pushZ, c.pushY], [c.turnX, -c.turnZ, c.turnY]);
      p.ports.update(Array.from(share, (v, i) => valve(v, t, i)), 1, t, day.sun.map((v, k) => 0.55 * v + [0.35, 0.42, 0.6][k]));
    } else p.ports.update(new Uint8Array(20), 0, t, [0, 0, 0]);

    this.ride(ctx, { t, floor, dense, strength: glow.strength });

    // the craft's own depth, for whatever is looked through this frame; low goes without
    const through = [p.plumes.mesh, p.sheath.mesh, p.mist?.mesh].some((m) => m && m.visible);
    if (through && drawn && this.tier.craft.detail > 0) this.depth.draw(ctx.renderer, craft, ctx.camera, ctx.renderer.domElement.width, ctx.renderer.domElement.height);
    else this.depth.uniforms.uCraftOn.value = 0;

    this.strands(ctx, { t, air, damp, gas, mist, glow, day, inRing, lived });
    this.floorWork(ctx, { t, dt: lived, floor, onDeck, inRing, jets, pressure, pose, lamp, day, night, flicker, swivel });

    // the glows, and the pipeline's bent light
    const g = craft.uniforms.uGlow.value, tint = craft.uniforms.uGlowTint.value, thr = Math.pow(s.throttle, 0.75), jet = Math.sin(swivel) * thr, brakes = hotLight(brakeTemp(Math.max(...this.motion.heat)));
    g[1] = 7.5 * thr; tint[1].set(1.0, 0.72, 0.52);
    g[2] = 5 * jet; tint[2].set(1.0, 0.66, 0.42);
    g[3] = 4 * jet; tint[3].set(1.0, 0.6, 0.35);
    g[4] = 1; tint[4].set(...brakes);
    g[5] = 1.5 - 0.6 * night;   // turned down in the dark, as a pilot would
    g[6] = s.gear > 0.5 && pose.gear > 0.9 && s.crashed < 0.5 ? 9 : 0; tint[6].set(1, 0.95, 0.86);
    g[7] = 0.9 * night; tint[7].set(0.62, 1.0, 0.55);
    craft.uniforms.uNight.value = night;
    const lampsUp = onDeck && floor.height < 120 ? 1 - floor.height / 120 : 0;
    if (ctx.deckBounce) craft.uniforms.uFill.value.set(...ctx.deckBounce);                     // what the Ring's lit plating gives back (ring-deck-view.js)
    else craft.uniforms.uFill.value.set(0.34, 0.37, 0.42).multiplyScalar(lampsUp * (inRing || !lit ? 1 : 0.8));
    craft.uniforms.uSunAt.value.set(...sunCraft);
    craft.uniforms.uCabin.value.set(0.10, 0.16, 0.19).multiplyScalar(0.35 + 0.65 * night);
    if (this.panel) {   // painted ten times a second for a pilot, twice for whoever looks in from near by, else not at all
      const far = craft.group.position.length();
      this.panel.brake = core.craft.brake;
      if (inside || far < 60) this.panel.update(ctx.now / 1000, inside ? 0.1 : 0.5, s, { deck, ret, dock: core.dock });
      craft.uniforms.uPanel.value = this.panel.texture;
    }
    p.haze.update(inside ? [] : jets, s.throttle, dense, t, craft.group);
    ctx.pipeline.eye = ctx.camera;
    lt.t = t;
  },

  // The Sun's light and the sky's as the scene has them now, for what is lit but is not a three.js material.
  daylight(ctx) {
    let sun = [0, 0, 0], sky = [0, 0, 0];
    for (const o of ctx.near.children) {
      if (o.isDirectionalLight) sun = [o.color.r * o.intensity, o.color.g * o.intensity, o.color.b * o.intensity];
      if (o.isHemisphereLight) sky = [o.color.r * o.intensity, o.color.g * o.intensity, o.color.b * o.intensity];
    }
    return { sun, sky };
  },

  // What is left in the sky: the trail in cold air, the wing's vortices streaming on, the tips' threads, an entry's fire.
  strands(ctx, { t, air, damp, gas, mist, glow, day, inRing, lived }) {
    const s = ctx.core.s, P = ctx.P, axes = ctx.axes, R = this.parts.ribbons, white = [0, 1, 2].map((k) => 0.27 * day.sun[k] + 0.32 * day.sky[k]);
    const cold = inRing ? { forms: 0, lasts: 0 } : contrail(air.T, air.p, damp), pull = s.onGround > 0.5 ? 0 : tipPull(s.g, s.mass, air.rho, s.tas, air.p), thread = inRing ? 0 : veil(condensed(air.T, air.p, damp, 1 - pull));
    const flow = flowPast(s.alpha, s.beta), away = add(add(scale(axes.fwd, flow[0]), scale(axes.down, -flow[1])), scale(axes.right, flow[2]));
    const at = (p) => atCraft(P, axes, p), far = (q) => ctx.rel(q.p);
    // lay each strand's newest point and take its points to draw; `make` turns one, by its age, into what is drawn
    const strand = (track, p, strength, extra, how, make) => {
      track.add(t, p, strength, extra);
      const q = track.live(t, p, strength, extra);
      if (q.length > 1) R.strand(q.map((x) => ({ p: far(x), along: q[0].along - x.along, ...make(x, t - x.t) })), how);
    };
    R.begin();
    for (const [i, side] of [[0, -1], [1, 1]]) {
      strand(this.trails[i], at([-46, 0, 1.35 * side]), cold.forms * Math.min(1, s.throttle * 1.5), cold.lasts, { ragged: 1 }, (q, age) => {
        const f = Math.max(0, 1 - age / Math.max(q.extra || 0, 2));
        return { wide: 1.2 + 3.4 * Math.sqrt(age) + 0.35 * age, tint: white, a: (0.62 * q.strength * Math.pow(f, 0.8) * Math.min(1, age * 5)) / (1 + age * 0.03) };   // faint at first, then swelling and thinning
      });
      strand(this.tips[i], at([-14.4, -0.62, 9 * side]), Math.min(1, thread * 0.5), null, { ragged: 0.8 }, (q, age) => {
        const f = Math.max(0, 1 - age / 1.5);
        return { wide: 0.16 + 0.95 * (1 - f), tint: white, a: 0.42 * q.strength * f * f * Math.min(1, 0.2 + age * 9) };
      });
      strand(this.ropes[i], at([-16, 0.35, 6.7 * side]), Math.min(1, mist.core * 0.35) * (1 - mist.burst), null, { ragged: 0.8 }, (q, age) => {
        const f = Math.max(0, 1 - age / 1.3);
        return { wide: 0.45 + 1.3 * age, tint: white, a: 0.8 * q.strength * f * Math.min(1, 0.25 + age * 14) };
      });
    }
    strand(this.fire, add(P, scale(away, 34)), glow.strength, glow, { light: 1, ragged: 0.7 }, (q, age) => {
      const f = Math.max(0, 1 - age / 42), g = q.extra, cool = Math.min(1, age / 9), clear = Math.min(1, Math.max(0, (length(sub(q.p, ctx.cam)) - 60) / 240));
      return { wide: 5 + 5.5 * Math.sqrt(age), tint: [0, 1, 2].map((k) => 1.5 * (g.core[k] * (1 - cool) + g.edge[k] * cool)), a: 0.85 * q.strength * Math.pow(f, 1.8) * clear * Math.min(1, age * 6) };
    });
    R.end(t);
  },

  // What happens on the floor under it: its shade, the light it throws there, the dust it blows up, a wheel's smoke.
  floorWork(ctx, { t, dt, floor, onDeck, inRing, jets, pressure, pose, lamp, day, night, flicker, swivel }) {
    const { craft, core } = ctx, s = core.s, p = this.parts, lt = this.last, pool = onDeck ? p.spray : p.smoke;
    const sunT = three(ctx.sunSite), was = lt.compress;
    lt.compress = [...pose.compress];
    if (!floor) { craft.contact.visible = false; p.pool.update(null, null, [], RUNWAY); p.smoke.update(t, this.lightFor(ctx, [0, 1, 0], -1e6, day)); p.spray.update(t, this.lightFor(ctx, [0, 1, 0], -1e6, day)); return; }
    const up = three(floor.up), U = new THREE.Vector3(...up), q = craft.group.quaternion, at = craft.group.position;
    const sunny = day.sun[0] > 0.05 && dot(ctx.sunSite, floor.up) > 0.02 ? 1 : 0;
    craft.shade(up, floor.height, sunT, sunny * (onDeck ? 0.85 : 1));
    const fwd = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    fwd.addScaledVector(U, -fwd.dot(U)).normalize();
    const side = new THREE.Vector3().crossVectors(fwd, U), foot = at.clone().addScaledVector(U, -floor.height), v = new THREE.Vector3();
    const onFloor = (c) => { v.set(...c).applyQuaternion(q); return [v.dot(fwd), v.dot(U) + floor.height, v.dot(side)]; };
    const turned = (c) => { v.set(...c).applyQuaternion(q); return [v.dot(fwd), v.dot(U), v.dot(side)]; };

    // the light on the floor
    const lamps = [];
    if (floor.height < 90) {
      const strong = PLUME_LIGHT.map((x) => x * lamp.power * flicker);
      if (jets.length) for (const [k, share] of pressure > 2000 ? [[1.6, 0.9], [5.5, 0.9], [11, 0.6]] : [[lamp.back * 0.6, 1.24], [lamp.back * 2.4 + 3, 0.76]]) {   // a flame is long: a row of lamps, the two ducts' as one, 2.7 m apart as they are
        const c = onFloor([0, 1, 2].map((n) => (jets[0].p[n] + jets[1].p[n]) / 2 + jets[0].d[n] * k));
        c[1] = Math.max(c[1], 1.5);
        lamps.push({ p: c, size: lamp.size, colour: strong.map((x) => x * share) });
      }
      if (pose.gear > 0.9 && s.crashed < 0.5 && (night || onDeck)) {
        const beam = turned([0.985, -0.174, 0]), n = Math.hypot(...beam);
        lamps.push({ p: onFloor(LAMPS[0].p).map((x, k) => (k === 2 ? 0 : x)), size: 0.3, colour: LAMP_LIGHT.map((x) => x * (0.25 + 0.75 * night)), beam: [...beam.map((x) => x / n), 0.93] });
      }
      if (night && (t % 1.2) / 1.2 < 0.06) lamps.push({ p: onFloor([-15, 5.2, 0]), size: 2, colour: [160, 165, 175] });
      else if (night) lamps.push({ p: onFloor([2, -1.2, 0]), size: 0.5, colour: [(t % 1) > 0.25 && (t % 1) < 0.4 ? 9 : 0, 0.3, 0.2] });
    }
    p.pool.update(foot, new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(fwd, U, side)), lamps, onDeck ? DECK : RUNWAY, Math.max(...day.sun) * sunny + Math.max(...day.sky));

    // dust, and a wheel's smoke, left behind in the floor's own frame
    const toFrame = this.frameOf(ctx, onDeck), breathes = pressure > 4000;
    if (dt > 0 && dt < 0.6 && breathes) {
      const tint = onDeck ? [0.66, 0.69, 0.73] : [0.60, 0.55, 0.47], thrust = s.throttle * THRUST;
      const puff = (c, go, look, n) => { const w = v.set(...c).applyQuaternion(q).add(at), f = toFrame.place(w), g = toFrame.way(go); if (!(pool.ends > t)) pool.hold(f.map((x) => Math.round(x))); pool.add(t - dt * seeded(n, 5), f, g, look); };
      jets.forEach((j, i) => {   // a jet that strikes the floor blows outward along it, all round
        const down = -turned(j.d)[1], c = onFloor(j.p);
        if (down < 0.5 || j.size < 0.3) return;
        const way = c[1] / down, power = splash(exhaust(s.throttle, pressure), thrust * 0.5 * j.size, way, pressure) * Math.min(1, j.power);
        this.last.dust += power * dt * 46;
        for (; this.last.dust > 1; this.last.dust -= 1) {
          const n = ++this.count, a = seeded(n, 1) * Math.PI * 2, r = 1.6 + 2.4 * seeded(n, 2), speed = 13 + 15 * seeded(n, 3), out = new THREE.Vector3().addScaledVector(fwd, Math.cos(a)).addScaledVector(side, Math.sin(a));
          const hit = [0, 1, 2].map((k) => j.p[k] + j.d[k] * way), local = out.clone().applyQuaternion(q.clone().invert());
          puff([hit[0] + local.x * r, hit[1] + local.y * r + 0.3 * upCraftY(U, q), hit[2] + local.z * r], out.clone().multiplyScalar(speed).addScaledVector(U, 1.2 + 2 * seeded(n, 4)), { drag: 1.5, size: 1.1, grow: 3.4, life: 1.6 + 1.9 * seeded(n, 6), rise: 0.7, tint, hide: 0.24 * power }, n);
        }
      });
      if (!onDeck && floor.height < 6 && s.throttle > 0.35 && swivel < 0.3) {   // the take-off's wash along the ground behind
        this.last.wash += (s.throttle - 0.3) * dt * (this.tier.craft.detail > 0 ? 60 : 20);
        for (; this.last.wash > 1; this.last.wash -= 1) {
          const n = ++this.count, back = 9 + 20 * seeded(n, 2), z = (seeded(n, 3) - 0.5) * 8;
          puff([-18 - back, -floor.height + 0.5, z], fwd.clone().multiplyScalar(-(5 + 12 * seeded(n, 4))).addScaledVector(side, z * 1.3).addScaledVector(U, 0.9), { drag: 0.8, size: 1.3, grow: 3.0, life: 2.6 + 3.0 * seeded(n, 6), rise: 0.5, tint, hide: 0.30 }, n);
        }
      }
      for (const k of [1, 2]) {   // a wheel spun up from rest
        if (pose.compress[k] > 0 && !(was[k] > 0) && floor.speed > 20) { this.last.shed = t + 0.5; this.sink = Math.max(0.2, -s.vs); }
        if (pose.compress[k] > 0 && !(was[k] > 0) && dt > 0 && t - (this.jolts.at(-1)?.t ?? -9) > 0.3) this.jolts.push({ t, g: jolt(onDeck ? Math.abs(core.deck.vertical || 0) : -s.vs) });
        if (pose.compress[k] > 0 && t < this.last.shed) {
          const strong = tyreSmoke(floor.speed, this.sink || 0.5), many = Math.max(1, Math.round(dt * 70));
          for (let m = 0; m < many; m++) {
            const n = ++this.count, x = -3 - floor.speed * dt * seeded(n, 7);
            puff([x - 0.4, -floor.height + 0.35, (k === 1 ? -3.5 : 3.5) + (seeded(n, 3) - 0.5) * 0.9], fwd.clone().multiplyScalar(floor.speed * 0.14).addScaledVector(U, 0.9).addScaledVector(side, (seeded(n, 4) - 0.5) * 3), { drag: 1.6, size: 0.6, grow: 2.5, life: 1.5 + 2.0 * seeded(n, 6), rise: 0.8, tint: [0.74, 0.76, 0.80], hide: 0.5 * strong }, n);
          }
        }
      }
    }
    const plane = foot.dot(U);
    p.smoke.update(t, this.lightFor(ctx, onDeck ? [0, 1, 0] : up, onDeck ? -1e6 : plane, day));
    p.spray.update(t, this.lightFor(ctx, up, plane, day));
    if (p.smoke.mesh.visible) { const c = three(ctx.cam); p.smoke.mesh.position.set(...p.smoke.anchor.map((x, k) => x - c[k])); }
    if (p.spray.mesh.visible) p.spray.mesh.position.set(...p.spray.anchor);
  },
  count: 0,

  lightFor(ctx, up, floorAt, day) {
    return { up, floorAt, sun: new THREE.Vector3(...three(ctx.sunSite)).applyQuaternion(ctx.camera.quaternion.clone().invert()), sunLight: day.sun.map((x) => x * 0.30), skyLight: day.sky.map((x) => x * 0.30 + 0.01) };
  },

  // From the picture's axes at the eye to the frame the floor keeps still in, in those same axes from the start point on
  // the Earth, or the turning Ring's own.
  frameOf(ctx, onDeck) {
    if (!onDeck) { const c = three(ctx.cam); return { place: (w) => [w.x + c[0], w.y + c[1], w.z + c[2]], way: (d) => [d.x, d.y, d.z] }; }
    const spin = ctx.ring.spin;
    spin.updateWorldMatrix(true, false);
    const inv = spin.matrixWorld.clone().invert();
    return { place: (w) => w.clone().applyMatrix4(inv).toArray(), way: (d) => d.clone().transformDirection(inv).multiplyScalar(d.length()).toArray() };
  },
};

const upCraftY = (U, q) => new THREE.Vector3(0, 1, 0).applyQuaternion(q).dot(U);
