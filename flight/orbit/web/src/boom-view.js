// boom-view.js — the sound barrier on the page (orbit_boom.h): what is seen, felt and heard of Mach 1. The core says when the
// craft goes through it, how the air shakes it and when a listener on the ground hears it; boom-math.js where the shock
// waves stand; boom-draw.js draws them; boom-sound.js plays them. This file is the event: it holds the time at one to one for
// the first crossing, moves the eye, shakes it, and puts up the words.
//
// The chase camera, the first time: it draws level with the craft's nose as Mach 1 nears, off its flank, and a moment after,
// when the disc of the first shock has grown out past it, lets go and hangs in the air, so that the craft goes by and both
// shocks go over it, bow and then tail, about a quarter of a second apart. That is what a sonic boom is; an eye that kept up with the
// craft would stay between them. Then it catches up. A person who drags the view, or flies from the cockpit, keeps their own.
//
// From the ground: someone standing beside the runway, or under the path where the boom will come down, or ahead of a low
// pass. They see the craft go over without a sound; the core has queued the hour the shock will be there. MIT.

import * as THREE from 'three';
import { BOOM_OUT, EARS, KIND, ears } from './boom-hud.js';
import {
  Flown, NOSE, across, blowOf, boomLines, clamp, coneShape, condense, draw, gone, heightOver, indexStep, machWords, nearShocks, shake, smooth, strikes,
} from './boom-math.js';
import { FrameCopy, Fronts, Ground, GroundLine, LINE_N, Ripple, Vapour } from './boom-draw.js';
import { BoomSound } from './boom-sound.js';
import { fmtDistance } from './hud.js';
import { RE, add, cross, dot, heightOf, latLonOf, length, scale, siteAxes, sub, three, unit } from './frames.js';

const GROUND_VIEW = 'from the ground';
const SEED = 1947;                       // everything random here is drawn from it
const HOLD_FROM = 0.90, HOLD_FOR = 8;    // the first crossing at one to one: from this Mach number, to so many seconds after
const FLANK = { along: 13, ahead: 25, out: 31, up: 6 };   // m from the centre of mass: along the way, by the shoulder and then ahead of the nose; to the side; above
const LET_GO = 0.16;                     // s: how fast it loses the craft's speed
const WET_GROUND = [0.62, 0.66, 0.68], DUSTY = [0.52, 0.43, 0.31];

const CSS = `
#mach { position: absolute; left: 50%; top: 7%; transform: translateX(-50%); text-align: center; pointer-events: none; opacity: 0; color: #f4f8ff; text-shadow: 0 0 18px rgba(120, 170, 255, 0.55), 0 1px 3px rgba(0, 0, 0, 0.9); white-space: nowrap; }
#mach b { display: block; font: 200 min(12vw, 76px)/1 var(--sans); letter-spacing: 0.22em; margin-right: -0.22em; }
#mach span { display: block; margin-top: 7px; font: 500 min(3.1vw, 15px)/1.5 var(--mono); letter-spacing: 0.05em; font-variant-numeric: tabular-nums; }
#mach.later b { font-size: min(6vw, 34px); }
#mach.ground { top: 24%; }
#ground-note { position: absolute; left: 50%; top: var(--edge-t); transform: translateX(-50%); padding: 5px 12px; border-radius: 5px; background: var(--glass); border: 1px solid var(--line); font: 12px/1.45 var(--mono); color: var(--ink); text-shadow: var(--shadow); text-align: center; white-space: pre; pointer-events: none; font-variant-numeric: tabular-nums; }
#ground-note:empty { display: none; }
`;

// A place on the ground in the site frame, from its latitude and longitude, and back up by h.
export function siteOf(lat, lon, h, start) {
  const o = siteAxes(start.lat, start.lon), u = siteAxes(lat, lon).up, p = sub(scale(u, RE + h), scale(o.up, RE));
  return [dot(p, o.east), dot(p, o.north), dot(p, o.up)];
}

export const boom = {
  name: 'boom',

  init(ctx) {
    ctx.core.addBlock('boom', '_oc_boom_out', '_oc_boom_out_len', BOOM_OUT);
    if (ctx.core.m._oc_boom_ears_out_len() !== EARS * 26) throw new Error('the core\'s ears are not boom-hud.js\'s');
    if (!ctx.VIEWS.includes(GROUND_VIEW)) ctx.VIEWS.push(GROUND_VIEW);
    this.calmQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    ctx.boom = this;   // for the page's other parts and its tests
    this.flown = new Flown();
    this.sound = new BoomSound(ctx);
    this.forget();
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    const box = (id) => { const e = document.createElement('div'); e.id = id; document.getElementById('hud').appendChild(e); return e; };
    this.words = box('mach');
    this.note = box('ground-note');
  },

  get calm() { return Boolean(this.calmQuery && this.calmQuery.matches); },

  // A new flight, or time gone back: nothing of the last one is on its way.
  forget() {
    this.flown.clear();
    Object.assign(this, {
      last: null, seen: null, event: null, blows: [], hits: [], over_: { bow: null, tail: null }, eye: null, letGo: false, rate: 0, spot: null, spotAt: -1e9, drag: null, heard: null, near: null, chasing: 0,
    });
    this.ground?.clear();
    this.sound?.forget();
  },

  // Three.js's things, made the first time they are wanted, so that the page starts no slower for them.
  things(ctx) {
    if (this.fronts) return;
    const steps = { low: 16, medium: 24, high: 36, ultra: 48 }[ctx.quality.name] || 16, fine = ctx.quality.name === 'low';
    this.copy = new FrameCopy();
    this.fronts = new Fronts(fine ? { rings: 34, around: 41 } : {});
    this.ripple = new Ripple();
    this.vapour = new Vapour(steps);
    this.ground = new Ground();
    this.line = new GroundLine();
    ctx.near.add(this.vapour.mesh, this.ground.mesh, this.line.mesh);
  },

  command(c, ctx) {
    if (c === 'faster' && this.holding) { this.letGo = true; return false; }   // asked for by hand, time runs on
    if (c === 'reset') this.forget();
    if (c === 'view') { this.eye = null; this.spot = null; }
    return false;
  },

  // The most the time may run at now (main.js asks each frame): one to one from Mach 0.9 to eight seconds past the first
  // crossing, coming down to it as it nears, so that no frame jumps the barrier; and one to one while a shock is about to
  // reach whoever is watching from the ground.
  slow(ctx) {
    const s = ctx.s, b = ctx.core.boom;
    this.holding = false;
    if (!b || ctx.state.skipping || s.crashed > 0) return Infinity;
    if (ctx.VIEWS[ctx.state.view] === GROUND_VIEW && this.heard) {
      const n = this.heard.nextT;
      if (n > 0 && n - s.t < 60) return n - s.t < 2.5 ? 1 : Math.max(1, (n - s.t - 2) / (2.5 * Math.max(ctx.dt, 1 / 60)));
      if (this.heard.lastT > 0 && s.t - this.heard.lastT < 5) return 1;
    }
    if (this.letGo || s.onGround > 0.5 || s.alt > 60000) return Infinity;
    if (b.crossings > 0) {
      if (b.crossings === 1 && b.crossUp > 0.5 && s.t - b.crossT < HOLD_FOR && this.event && this.event.first) { this.holding = true; return 1; }
      return Infinity;
    }
    if (!(this.rate > 1e-4) || b.mach < 0.5) return Infinity;
    if (b.mach >= HOLD_FROM) { this.holding = true; return 1; }
    return Math.max(1, (HOLD_FROM - b.mach) / this.rate / (3 * Math.max(ctx.dt, 1 / 60)));
  },

  // ---- the eye ----

  pose(ctx, base, { axes, P, up }) {
    const view = ctx.VIEWS[ctx.state.view], c = ctx.camera;
    this.fov = base.fov || 60;   // another feature's lens, where it has placed the eye (features.js, pose)
    const eye = view === GROUND_VIEW ? this.fromTheGround(ctx, P) : view === 'chase' ? this.fromTheFlank(ctx, base, axes, P, up) : null;
    if (c.fov !== this.fov) { c.fov = this.fov; c.updateProjectionMatrix(); }
    return eye;
  },

  // The chase camera's part in the first crossing; null while it is its own.
  fromTheFlank(ctx, base, axes, P, up) {
    const s = ctx.s, b = ctx.core.boom, look = ctx.input.look, e = this.eye;
    if (this.calm || ctx.state.skipping) return null;
    const at = `${look.az.toFixed(3)} ${look.el.toFixed(3)} ${look.dist.toFixed(1)}`;
    if (!e) {
      // from Mach 0.955 up, the first time; and not where a pilot is close to the ground or turning hard
      const wanted = b.crossings === 0 && b.mach > 0.955 && b.mach < 1 && this.rate > 1e-3 && s.onGround < 0.5 && s.crashed < 0.5 && !this.letGo;
      if (!wanted || Math.abs(s.roll) > 45 || s.alt + 4 * Math.min(0, s.vs) < 60 || this.refused === at) return null;
      const dir = this.airway(s, axes), { r } = across(dir, up), sun = [s.sunE, s.sunN, s.sunU];
      this.eye = { from: s.t, side: dot(sun, r) > 0 ? -1 : 1, at, out: null };   // on the side away from the Sun: the vapour glows
      return null;
    }
    if (e.at !== at && s.t > e.from + 0.1) { this.refused = at; if (!e.back) e.back = s.t; }   // a hand on the view: it is theirs
    const dir = this.airway(s, axes), { u, r } = across(dir, up);
    const beside = (along) => add(add(add(P, scale(dir, along)), scale(r, FLANK.out * e.side)), scale(u, FLANK.up));
    const ev = this.event && this.event.first ? this.event : null;
    if (!e.back && !ev && (b.mach < 0.94 || s.t - e.from > 25)) e.back = s.t;       // it did not come to it
    if (ev && e.out === null) {
      // the disc of the first shock reaches as far out as the camera is after (3 d / (2 a))^(2/3) / (2 k / 3)^(1/3) s, k the Mach
      // number's rate (boom-math.js, ringOf, at its widest). Outside its rim there is no shock to go through: so it lets go
      // a third as long again after, well inside
      const reach = (((1.5 * Math.hypot(FLANK.out, FLANK.up)) / b.sound) ** (2 / 3)) / (((2 / 3) * Math.max(this.rate, 2e-3)) ** (1 / 3));
      e.out = ev.t + clamp(1.33 * reach, 0.8, 2.8);
    }
    let eye;
    if (e.out !== null && s.t > e.out) {
      const x = s.t - e.out, fell = s.tas * (x - LET_GO * (1 - Math.exp(-x / LET_GO)));
      eye = beside(FLANK.ahead - fell);
      if (!e.back && x > 0.7) e.back = s.t;
    } else eye = beside(FLANK.along + (e.out !== null ? (FLANK.ahead - FLANK.along) * smooth(e.out - 1.2, e.out, s.t) : 0));   // it draws ahead of the nose first
    const inn = smooth(0, 3.2, s.t - e.from), out = e.back ? smooth(0, 1.7, s.t - e.back) : 0, k = inn * (1 - out);
    if (out >= 1) { this.eye = null; this.refused = at; return null; }
    const target = add(scale(base.target, 1 - k), scale(add(add(P, scale(dir, -1)), scale(up, 4.5)), k));   // the craft a little low in the picture: the words are over it
    let where = add(scale(base.eye, 1 - k), scale(eye, k));
    const h = heightOf(where);
    if (h < 2) where = add(where, scale(up, 2 - h));
    return { eye: where, target, up: base.up };
  },

  // Where the craft is going through the air, in the site's axes.
  airway(s, axes) {
    if (!(s.tas > 1)) return axes.fwd;
    const a = (s.alpha * Math.PI) / 180, b = (s.beta * Math.PI) / 180;
    return unit(add(add(scale(axes.fwd, Math.cos(a) * Math.cos(b)), scale(axes.right, Math.sin(b))), scale(axes.down, Math.sin(a) * Math.cos(b))));
  },

  // ---- someone on the ground ----

  // Where they stand: by the runway while the craft is near it and slow; ahead of a low pass, a little off the track; else
  // where the shocks that leave the craft a few seconds from now will come down. { p, name, own }: site frame, 1.7 m up.
  seat(ctx, P) {
    const s = ctx.s, b = ctx.core.boom, start = ctx.START, field = length([P[0], P[1], 0]);
    const V = this.last ? this.last.v : [0, 0, 0], vh = Math.hypot(V[0], V[1]);
    const place = (x, y, name, off) => {
      const [lat, lon] = latLonOf([x, y, -(x * x + y * y) / (2 * RE)], start.lat, start.lon);
      ctx.core.m._oc_boom_ear(1, lat, lon, 1.7);
      ctx.core.read();
      return { p: siteOf(lat, lon, 1.7, start), name, own: 1, t: s.t, off };
    };
    if (s.alt < 3000 && b.mach > 0.6 && vh > 150 && field > 2500) {   // low and fast: seven seconds ahead, 90 m to the side
      const f = [V[0] / vh, V[1] / vh], way = clamp(vh * 7, 1500, 4000), side = 90;
      return place(P[0] + f[0] * way - f[1] * side, P[1] + f[1] * way + f[0] * side, 'under the path');
    }
    if (b.reaches > 0.5 && field > 30000) {
      const g = siteOf(b.groundLat, b.groundLon, 0, start), f = vh > 1 ? [V[0] / vh, V[1] / vh] : [0, 0];
      return place(g[0] + f[0] * vh * 6 - f[1] * 400, g[1] + f[1] * vh * 6 + f[0] * 400, 'under the path');
    }
    const e = ears(ctx.core)[0];
    return { p: siteOf(e.lat, e.lon, e.height, start), name: 'beside runway 17C', own: 0, t: s.t };
  },

  fromTheGround(ctx, P) {
    const s = ctx.s, b = ctx.core.boom;
    // a new place when there is none, or when this one has had its boom and the craft has gone on, or has none to come
    if (!this.spot || s.t < this.spot.t) this.spot = this.seat(ctx, P);
    else {
      const h = this.heard, far = length(sub(P, this.spot.p));
      const done = h && h.waiting < 0.5 && (h.lastT > 0 ? s.t - h.lastT > 9 : true) && far > Math.max(9000, 1.5 * s.alt);
      if (done && s.t - this.spot.t > 6 && (this.spot.own === 0 ? b.reaches > 0.5 && far > 30000 : h.lastT > 0 || h.lit > 0.5 && h.closing > 0.05 || h.lit < 0.5)) {
        const next = this.seat(ctx, P);
        if (length(sub(next.p, this.spot.p)) > 3000) { this.spot = next; this.over_ = { bow: null, tail: null }; } else this.spot.t = s.t;
      }
    }
    const eye = this.spot.p, look = ctx.input.look, to = sub(P, eye), dist = length(to), up = unit(add(eye, [0, 0, RE]));
    // a long lens, as the people at the fence have, wide for what is near; the wheel is its ring; and as the boom comes down it
    // opens, on the ground that has just been struck
    const hit = this.heard && this.heard.lastT > 0 ? s.t - this.heard.lastT : 99, open = 1 + 1.9 * smooth(0, 0.12, hit) * (1 - smooth(2.2, 5, hit));
    const wide = 2 * Math.atan((95 * (look.dist / 70)) / Math.max(dist, 1)) * (180 / Math.PI) * open;
    this.fov = clamp(wide, 1.2, 60);
    let d = unit(to);
    // look at the craft; but low over the horizon, or under it, with the horizon in the lower third of the picture
    const half = (this.fov * Math.PI) / 360, el = Math.asin(clamp(dot(d, up), -1, 1)), least = 0.35 * half;
    const level = sub(d, scale(up, dot(d, up))), flat = length(level) > 1e-3 ? unit(level) : [0, 1, 0];
    // while the ground is within the picture's reach it is let in: the eye drops a little toward it
    const aimEl = el < least ? least : el - 0.55 * half * smooth(1.6, 0.9, el / Math.max(half, 1e-3) - 0.4);
    if (el < 0.8) d = add(scale(flat, Math.cos(aimEl)), scale(up, Math.sin(aimEl)));
    const a = look.az * 0.6, c = Math.cos(a), n = Math.sin(a), w = cross(up, d), aim = add(add(scale(d, c), scale(w, n)), scale(up, dot(up, d) * (1 - c)));
    return { eye, target: add(eye, aim), up };
  },

  // ---- each frame ----

  update(ctx) {
    const s = ctx.s, core = ctx.core, b = core.boom, t = s.t, cam = ctx.cam;
    if (this.last && t < this.last.t) this.forget();
    const dir = this.airway(s, ctx.axes), up = ctx.up, view = ctx.VIEWS[ctx.state.view];
    if (view === GROUND_VIEW && ctx.camera.fov !== this.fov) { ctx.camera.fov = this.fov; ctx.camera.updateProjectionMatrix(); }   // the sky's telescope has just put its own back

    // the way flown, and how fast the Mach number changes
    const dt = this.last ? t - this.last.t : 0;
    if (!this.last || dt > 0) {
      let wind = [0, 0, 0];
      const w = core.m._oc_wind_out ? core.m._oc_wind_out() >> 3 : 0;
      if (w && core.m.HEAPF64[w] > 0) wind = [core.m.HEAPF64[w + 3], core.m.HEAPF64[w + 4], core.m.HEAPF64[w + 5]];
      if (s.alt < 1e5) this.flown.add({ t, P: ctx.P, dir, fwd: ctx.axes.fwd, mach: b.mach, a: b.sound, wind });
      const v = dt > 0 && dt < 30 ? scale(sub(ctx.P, this.last.P), 1 / dt) : [0, 0, 0];
      if (dt > 0) this.rate += ((b.mach - this.last.mach) / dt - this.rate) * Math.min(1, dt / 0.4);
      this.last = { t, P: ctx.P, mach: b.mach, v };
    }

    const fast = this.flown.fast(), low = heightOver(ctx.P);
    this.near = b.mach > 1 ? nearShocks(core) : this.near;
    this.crossings(ctx, view);
    this.ears(ctx, view);
    if (fast && this.near && view !== 'cockpit' && view !== GROUND_VIEW && length(sub(cam, ctx.P)) < 5000) this.passing(ctx, fast, cam, t);
    else if (view !== GROUND_VIEW) this.over_ = { bow: null, tail: null };

    // the vapour round the wings
    const shape = coneShape(b.mach), press = s.qbar > 1 && b.mach > 0.1 ? s.qbar / (0.7 * b.mach * b.mach) : 0;
    const wet = shape.on > 0 && press > 0 && low < 14000 && s.onGround < 0.5;
    if (wet) this.things(ctx);
    if (this.vapour) {
      const m = wet ? condense(low, b.mach, b.temp, press).mist : 0;
      // the air is not evenly damp: the cone comes and goes as the craft runs through it
      const puff = 0.72 + 0.28 * Math.sin(t * 9.7 + 3 * draw(SEED, Math.floor(t * 0.7))) + 0.35 * (draw(SEED, Math.floor(t * 7), 3) - 0.5);
      const sunUp = dot(ctx.sunSite, up), day = clamp(sunUp * 3 + 0.1, 0, 1);
      this.vapour.mesh.visible = false;
      if (wet && view !== 'cockpit') {
        this.vapour.set({
          at: ctx.rel(ctx.P), fwd: three(ctx.axes.fwd), up: three(scale(ctx.axes.down, -1)), right: three(ctx.axes.right), mist: Math.min(2.6, m) * shape.on * clamp(puff, 0.15, 1.3),
          shape, time: t, sun: three(ctx.sunSite), light: [1.32 * day, 1.27 * day, 1.2 * day], sky: [0.15 * day + 0.01, 0.19 * day + 0.012, 0.26 * day + 0.016],
        });
      }
    }

    // the ground under a low pass
    if (fast && this.near && low < 2500) {
      this.things(ctx);
      const colour = this.soil(ctx), day = clamp(dot(ctx.sunSite, up) * 3 + 0.15, 0.03, 1);
      if (dt > 0) this.ground.raise(this.flown, Math.max(fast.from, t - dt), Math.min(fast.to, t), this.near, up, heightOver, SEED);
      this.line.set(this.trace(fast, t, up), cam, 3.2, day);
      this.ground.set({ t, cam, up, colour, light: 1.05 * day });
    } else if (this.ground) {
      this.line.mesh.visible = false;
      this.ground.set({ t, cam, up, colour: DUSTY, light: 1 });
    }

    // through the long lens the field's lamps, each a few pixels whatever the distance, would run together into a bar
    if (view === GROUND_VIEW && this.spot && length(sub(this.spot.p, [0, 0, 0])) > 6000) ctx.airport.group.visible = false;

    this.spark(ctx, view);

    this.shaken(ctx, view, t);
    this.sound.update(ctx, { view, near: this.near, fast, flown: this.flown, ears: this.allEars, spot: this.spot, over: this.over_ });
    this.wordsNow(ctx, view, t);
  },

  // Too far off to have a shape, the craft is a spark to whoever stands on the ground: its drive's light, or the Sun's off its
  // skin, which the haze thins and does not hide.
  spark(ctx, view) {
    if (view !== GROUND_VIEW) { if (this.star) this.star.visible = false; return; }
    if (!this.star) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
      this.star = new THREE.Points(g, new THREE.ShaderMaterial({
        uniforms: { uSize: { value: 6 }, uLight: { value: new THREE.Color() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: 'uniform float uSize; void main() { gl_PointSize = uSize; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform vec3 uLight; void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r = dot(p, p); if (r > 1.0) discard;
          gl_FragColor = vec4(uLight * (exp(-r * 14.0) + 0.16 * exp(-r * 3.0)), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      }));
      this.star.frustumCulled = false;
      this.star.renderOrder = 7;
      ctx.near.add(this.star);
    }
    const s = ctx.s, far = length(sub(ctx.P, ctx.cam)), high = ctx.renderer.domElement.height, px = (34 / far) * (high / 2) / Math.tan((ctx.camera.fov * Math.PI) / 360);
    const lit = s.throttle > 0.05 ? 1.6 * s.throttle : 0.42 * clamp(dot(ctx.sunSite, ctx.up) * 6 + 0.4, 0, 1), k = clamp(1.6 - px / 26, 0, 1);
    this.star.visible = k > 0 && far < 250000 && far > 300;
    if (!this.star.visible) return;
    this.star.position.set(...ctx.rel(ctx.P));
    this.star.material.uniforms.uSize.value = clamp(10 + 3 * lit, 8, 16) * ctx.renderer.getPixelRatio();
    this.star.material.uniforms.uLight.value.setRGB(...(s.throttle > 0.05 ? [2.2, 2.4, 2.9] : [1.9, 1.8, 1.65])).multiplyScalar(lit * k);
  },

  // The ground's colour under the front: dust over the land, spray over the sea (the Earth's own mask, where the page has it).
  soil(ctx) {
    const e = ctx.earth;
    if (typeof e?.isSea === 'function') { const [lat, lon] = latLonOf(ctx.P, ctx.START.lat, ctx.START.lon); if (e.isSea(lat, lon)) return WET_GROUND; }
    return DUSTY;
  },

  // Where the fronts meet the ground now: for each way round from straight down, the moment whose ray is just there.
  trace(fast, t, up) {
    const out = new Array(LINE_N).fill(null);
    for (let i = 0; i < LINE_N; i++) {
      const around = -1.42 + (2.84 * i) / (LINE_N - 1);
      let lo = fast.from + 1e-3, hi = Math.min(fast.to, t);
      const at = (te) => { const q = this.flown.at(te), h = heightOver(q.P); return q.mach > 1 ? strikes(q, h, around, up) : null; };
      const a = at(lo), z = at(hi);
      if (!z || z.t <= t && fast.to > t - 1e-6) continue;
      if (a && a.t > t) continue;       // none of its rays is down yet
      for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2, q = at(m); if (q && q.t < t) lo = m; else hi = m; }
      const q = this.flown.at(lo), k = at(lo);
      if (!k || k.way > 6000 || Math.abs(k.t - t) > 0.2) continue;
      const v = unit([q.dir[0], q.dir[1], 0]), pa = 2 * this.near.at(k.way * Math.sqrt(1 - 1 / (q.mach * q.mach))).dp;
      out[i] = { p: k.p, f: v, k: clamp((pa - 60) / 1500, 0, 1) * smooth(1.42, 1.1, Math.abs(around)) };
    }
    return out;
  },

  // Mach 1, up or down, as the core has counted it.
  crossings(ctx, view) {
    const s = ctx.s, b = ctx.core.boom, n = b.crossings + b.downs;
    if (this.seen === null || n < this.seen) { this.seen = n; return; }
    if (n === this.seen) return;
    this.seen = n;
    if (s.t - b.crossT > 1.5 || ctx.state.skipping) return;   // gone by in a skip, or at a hundredfold: no show for it
    const upward = b.crossUp > 0.5, first = upward && b.crossings === 1;
    this.event = { t: b.crossT, up: upward, first, words: machWords(b) };
    // the craft's own part: the pressure ridge it has been pushing ahead goes over it, nose and then tail, and the hull rings
    const g = (first ? 1 : 0.45) * (0.9 + 1.9 * clamp(b.crossQbar / 70000, 0, 1)) * (upward ? 1 : 0.5), apart = 34.3 / Math.max(b.crossTas, 200);
    this.blows.push({ t: b.crossT, g, inside: true }, { t: b.crossT + apart, g: 0.8 * g, inside: true });
    if (view === 'cockpit') this.hits.push({ t: b.crossT, x: 0, y: 0.1, k: 0.35 * clamp(g, 0, 1.6) });
    this.sound.crossed(ctx, this.event, { g, apart });
  },

  // A front over the eye: it was outside it and is in, or the other way.
  passing(ctx, fast, cam, t) {
    for (const which of ['bow', 'tail']) {
      const g = gone(this.flown, cam, t, which, this.near), now = Boolean(g && g.ago > 0), was = this.over_[which], dp = g ? g.dp : was ? was.dp : 0;
      this.over_[which] = { in: now, dp, t };
      if (!was || was.in === now || t - was.t > 0.6 || !(dp > 0) || (this.eye && this.eye.back)) continue;   // catching the craft up it is no one's ear
      const hit = now ? t - clamp(g.ago, 0, t - was.t) : (t + was.t) / 2;
      this.strike(ctx, { t: hit, dp, which, from: sub(ctx.P, cam), camera: true });
    }
  },

  // The shocks' coming to the person on the ground, from the core.
  ears(ctx, view) {
    this.allEars = ears(ctx.core);
    const own = view === GROUND_VIEW && this.spot ? this.spot.own : -1, e = own >= 0 ? this.allEars[own] : null, before = this.heard;
    this.heard = e;
    if (!e || !before || before.own !== own) { if (e) e.own = own; return; }
    e.own = own;
    if (e.heard > before.heard && ctx.s.t - e.lastT < 1) {
      const az = (e.lastAz * Math.PI) / 180, el = (e.lastEl * Math.PI) / 180, from = [Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el)];
      this.strike(ctx, { t: e.lastT, dp: e.lastDp, which: 'bow', from, ground: true });
      this.strike(ctx, { t: e.lastT + e.lastDur, dp: 0.9 * e.lastDp, which: 'tail', from, ground: true, quiet: true });
    }
  },

  // A shock goes over the eye: the shake, the picture's ripple, the crack.
  strike(ctx, h) {
    this.things(ctx);
    this.blows.push({ t: h.t, g: blowOf(h.dp) });
    const q = new THREE.Vector3(...three(unit(h.from))).applyQuaternion(ctx.camera.quaternion.clone().invert()), f = 1 / Math.tan((ctx.camera.fov * Math.PI) / 360);
    const z = Math.max(0.2, -q.z);
    this.hits.push({ t: h.t, x: clamp((q.x / z) * f, -3, 3), y: clamp((q.y / z) * f, -3, 3), k: clamp(blowOf(h.dp) / 2.2, 0.08, 1.2) });
    if (this.hits.length > 4) this.hits.shift();
    if (h.camera) this.sound.crack(ctx, h);
  },

  shaken(ctx, view, t) {
    this.blows = this.blows.filter((x) => t - x.t < 6);
    const b = ctx.core.boom, inside = view === 'cockpit' ? 1 : view === 'chase' ? 0.5 : 0;
    const blows = this.blows.filter((x) => !x.inside || inside > 0).map((x) => (x.inside ? { t: x.t, g: x.g * inside } : x)), rms = b.buffetG * inside;
    const hud = document.getElementById('hud');
    if (!(rms > 0.002) && blows.length === 0) { if (this.moved) { hud.style.transform = ''; this.moved = false; } return; }
    const k = shake(t, { rms, blows, calm: this.calm, seed: SEED }), c = ctx.camera, narrow = c.fov / 60;   // a long lens shakes no more on the screen
    c.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(k.pitch * narrow, k.yaw * narrow, k.roll)));
    c.position.copy(new THREE.Vector3(k.x, k.y, k.z).applyQuaternion(c.quaternion));
    c.updateMatrixWorld();
    // the instruments shake against the eye: they are fixed to the craft, and it to the neck
    const px = 180 * (view === 'cockpit' ? 1 : 0.5);
    hud.style.transform = `translate(${(-k.yaw * px).toFixed(2)}px, ${(k.pitch * px).toFixed(2)}px) rotate(${(-k.roll * 0.35).toFixed(4)}rad)`;
    this.moved = true;
  },

  // Over the finished scenes, the frame's own target still bound (main.js).
  over(ctx) {
    const t = ctx.s.t, b = ctx.core.boom, fast = this.flown.fast(), view = ctx.VIEWS[ctx.state.view];
    const since = this.event ? t - this.event.t : 1e9, last = this.event && this.event.first ? [11, 17] : [4, 7];
    // the fronts are drawn for the seconds of a crossing, and for as long as a low pass has them strong
    let fade = 1 - smooth(last[0], last[1], since);
    if (ctx.s.qbar > 30000 && b.mach > 1) fade = Math.max(fade, 0.8);
    if (view === GROUND_VIEW) fade = this.spot && length(sub(ctx.P, this.spot.p)) < 2500 ? 0.9 : 0;   // coming down the sky at whoever stands there
    const near = this.near && fast && fade > 0.01 && view !== 'from the Ring' && ctx.alt < 30000;
    const hits = this.hits.map((h) => ({ ...h, age: t - h.t, k: h.k * (this.calm ? 0.2 : 1) })).filter((h) => h.age >= 0 && h.age < 0.7);
    this.hits = this.hits.filter((h) => t - h.t < 0.7);
    if (!near && !hits.length) return;
    this.things(ctx);
    const { renderer, pipeline, camera } = ctx;
    if (near && this.fronts.set(this.flown, t, this.near, ctx.up, ctx.cam)) {
      const p = ctx.s.qbar / (0.7 * b.mach * b.mach), rho = (1.4 * p) / (b.sound * b.sound);
      this.fronts.draw(renderer, camera, this.copy.take(renderer, pipeline), { index: indexStep(1, p, rho), fade, white: pipeline.target ? 3 : 1, drift: three(ctx.cam), sun: three(ctx.sunSite) });
    }
    if (hits.length) this.ripple.draw(renderer, this.copy.take(renderer, pipeline), hits);
  },

  // ---- the words ----

  wordsNow(ctx, view, t) {
    const e = this.event, el = this.words;
    let on = 0;
    if (e && t >= e.t) {
      const x = t - e.t, stay = e.first ? 4.4 : 2.2;
      on = smooth(0, 0.18, x) * (1 - smooth(stay, stay + 1.3, x));
      if (on > 0 && el.dataset.at !== String(e.t)) {
        el.dataset.at = String(e.t);
        el.className = `${e.first ? '' : 'later'}${view === GROUND_VIEW ? ' ground' : ''}`;
        el.replaceChildren(Object.assign(document.createElement('b'), { textContent: e.words.title }), ...e.words.lines.slice(0, e.first ? 2 : 1).map((x2) => Object.assign(document.createElement('span'), { textContent: x2 })));
      }
    }
    el.style.opacity = on.toFixed(3);
    let note = '';
    if (view === GROUND_VIEW && this.spot) {
      const far = length(sub(ctx.P, this.spot.p)), h = this.heard, away = length([this.spot.p[0], this.spot.p[1], 0]);
      const where = this.spot.own === 0 ? 'Beside runway 17C' : `On the ground under the path, ${fmtDistance(away)} from the runway`;
      note = `${where}\nthe craft ${fmtDistance(far)} away, ${fmtDistance(heightOver(ctx.P))} up, Mach ${ctx.core.boom.mach.toFixed(2)}`;
      if (h && h.waiting > 0) note += `\nits shock waves are on their way: ${Math.max(0, h.nextT - t).toFixed(1)} s`;
      else if (h && h.lastT > 0 && t - h.lastT < 9) note += `\n${h.lastDp.toFixed(0)} Pa, ${(h.lastDur * 1000).toFixed(0)} ms from bow to tail${Math.round(h.lastKind) === KIND.u ? ', folded once at its focus' : ''}`;
    }
    if (this.note.textContent !== note) this.note.textContent = note;
  },

  hud(ctx) {
    const b = ctx.core.boom;
    return b ? boomLines(b, ctx.s, window.innerWidth < 560) : [];
  },

  status() { return this.sound && this.sound.failed ? { line: `THE BOOM'S SOUND: ${this.sound.failed}`, hint: '' } : null; },
};
