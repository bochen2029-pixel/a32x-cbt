// boom-view.js — the sound barrier on the page (orbit_boom.h): what is seen, felt and heard of Mach 1. The core says when the
// craft goes through it, how the air shakes it and when a listener on the ground hears it; boom-math.js where the shock
// waves stand; boom-draw.js draws them; boom-sound.js plays them. This file is the event: it holds the time at one to one for
// the first crossing, moves the eye, shakes it, and puts up the words.
//
// The chase camera, the first time, is a chase plane's: it draws level with the craft off its flank as Mach 1 nears, close, and
// shakes with it. At Mach 1 the shocks stand up on the nose, the canopy, the wing and the tail, and grow; it eases out to where
// they are all in the picture; and then, as such a plane must, it falls behind, slower than sound: the craft goes across the
// picture, and one after another the shocks go over the eye, each seen as a line only when the eye is in its plane. That is what
// a sonic boom is; an eye that kept up with the craft would stay between them. Then it catches up. A person who drags the
// view, or flies from the cockpit, keeps their own.
//
// From the ground: someone standing beside the runway, or under the path where the boom will come down, or to the side of a low
// pass. They see the craft go over without a sound; the core has queued the hour the shock will be there. MIT.

import * as THREE from 'three';
import { BOOM_OUT, EARS, KIND, ears } from './boom-hud.js';
import {
  Flown, SHOCKS, SHOULDER, across, blowOf, boomLines, clamp, coneShape, condense, draw, gone, grownBy, heightOver, indexStep, machWords, nearShocks, reach, reached, shake, smooth, spread, strikes,
} from './boom-math.js';
import { FrameCopy, Fronts, Ground, GroundLine, LINE_N, Ripple, Struck, Vapour } from './boom-draw.js';
import { BoomSound } from './boom-sound.js';
import { fmtDistance } from './hud.js';
import { RE, add, cross, dot, heightOf, latLonOf, length, scale, siteAxes, sub, three, unit } from './frames.js';

const GROUND_VIEW = 'from the ground';
const SEED = 1947;                       // everything random here is drawn from it
const HOLD_FROM = 0.90, HOLD_FOR = 8;    // the first crossing at one to one: from this Mach number, to so many seconds after
// The chase camera's places from the centre of mass, m: along the way, to the side, and above (across the way): close by the
// shoulder; and out where the whole craft and its shocks are in the picture. It then falls behind at `lose` m/s, in `ease` s.
const CLOSE = { along: 11, out: 31, up: 5 }, WIDE = { along: 27, out: 50, up: 11 };
const FALL = { lose: 140, ease: 0.35 };
const WET_GROUND = [0.78, 0.82, 0.84], DUSTY = [0.74, 0.65, 0.50];   // spray, and dust in the Sun

const CSS = `
#mach { position: absolute; left: 6%; bottom: 9%; text-align: left; transform-origin: 0 100%; pointer-events: none; opacity: 0; color: #f6f9ff; text-shadow: 0 0 22px rgba(110, 165, 255, 0.45), 0 1px 4px rgba(0, 0, 0, 0.85); white-space: nowrap; }
#mach.right { left: auto; right: 6%; text-align: right; transform-origin: 100% 100%; }
#mach b { display: block; font: 200 min(11vw, 84px)/1 var(--sans); letter-spacing: 0.12em; margin-right: -0.12em; font-variant-numeric: tabular-nums; }
#mach.count b { font-size: min(6vw, 44px); letter-spacing: 0.06em; margin-right: -0.06em; }
#mach.later b { font-size: min(6vw, 34px); }
#mach span { display: block; min-height: 1.5em; margin-top: 8px; font: 300 min(3.6vw, 21px)/1.4 var(--sans); letter-spacing: 0.02em; font-variant-numeric: tabular-nums; }
@media (pointer: fine) { #mach.aboard { bottom: 50%; right: 236px; } #mach.aboard b { font-size: min(8vw, 60px); } #mach.count.aboard b { font-size: min(5vw, 36px); } #hud.field > #mach { bottom: calc(9% + 66px); } }   /* aboard, on the glass, not on the instruments nor the buttons; on the ground, over the caption there */
@media (pointer: coarse) { #mach, #mach.right { left: auto; right: calc(var(--edge-r) + 60px); bottom: auto; top: calc(var(--edge-t) + 62px); text-align: right; transform-origin: 100% 0; } #mach b { font-size: min(9vw, 52px); } #mach span { font-size: min(3.4vw, 15px); } }
#hud > * { transition: opacity 0.9s; }
#hud.hush > :where(:not(#mach, #ground-note, #tour-caption, #say, #guard-sign, #task, #task-mark, #scenes, #sticks, #help, #score, #replay)) { opacity: 0; }
#hud.hush.flown > #fpm, #hud.hush.flown > #touch, #hud.hush.cabin > #readouts, #hud.hush.cabin > #top, #hud.hush.cabin > #fpm { opacity: 0.6; }
#hud > #mach { transition: none; }
#hud.field > #readouts, #hud.field > #fpm, #hud.field > #target { opacity: 0; }
#ground-note { position: absolute; left: 6%; bottom: 9%; text-align: left; font: 300 min(3.4vw, 17px)/1.5 var(--sans); color: #f6f9ff; text-shadow: 0 1px 4px rgba(0, 0, 0, 0.85), 0 0 16px rgba(0, 0, 0, 0.4); white-space: pre; pointer-events: none; font-variant-numeric: tabular-nums; }
#ground-note b { display: block; font: 200 min(6vw, 44px)/1.2 var(--sans); letter-spacing: 0.04em; }
@media (pointer: coarse) { #ground-note { left: auto; right: calc(var(--edge-r) + 60px); bottom: auto; top: calc(var(--edge-t) + 62px); text-align: right; } }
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
    this.hushed = this.afield = false;
    this.note = box('ground-note');
  },

  get calm() { return Boolean(this.calmQuery && this.calmQuery.matches); },

  // A new flight, or time gone back: nothing of the last one is on its way.
  forget() {
    this.flown.clear();
    Object.assign(this, {
      last: null, seen: null, event: null, blows: [], hits: [], over_: {}, eye: null, letGo: false, rate: 0, spot: null, heard: null, near: null, run: 0, gauge: 0, shown: '',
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
    this.struck = new Struck();
    ctx.near.add(this.vapour.mesh, this.ground.mesh, this.line.mesh, this.struck.group);
  },

  command(c, ctx) {
    if (c === 'faster' && this.holding) { this.letGo = true; return false; }   // asked for by hand, time runs on
    if (c === 'reset') this.forget();
    if (c === 'view') { this.eye = null; this.spot = null; this.over_ = {}; this.blows = []; this.hits = []; }   // another's eyes: what shook the last ones has not shaken these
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
    const s = ctx.s, t = s.t, b = ctx.core.boom, look = ctx.input.look, e = this.eye;
    if (this.calm || ctx.state.skipping) return null;
    const at = `${look.az.toFixed(3)} ${look.el.toFixed(3)} ${look.dist.toFixed(1)}`;
    if (!e) {
      // from Mach 0.955 up, the first time; and not where a pilot is close to the ground or turning hard
      const wanted = b.crossings === 0 && b.mach > 0.955 && b.mach < 1 && this.rate > 1e-3 && s.onGround < 0.5 && s.crashed < 0.5 && !this.letGo;
      if (!wanted || Math.abs(s.roll) > 45 || s.alt + 4 * Math.min(0, s.vs) < 60 || this.refused === at) return null;
      const { r } = across(this.airway(s, axes), up), sun = [s.sunE, s.sunN, s.sunU];
      this.eye = { from: t, side: dot(sun, r) > 0 ? -1 : 1, at, go: null, wide: WIDE };   // on the side away from the Sun: the vapour glows
      return null;
    }
    if (e.at !== at && t > e.from + 0.1) { this.refused = at; if (!e.back) e.back = t; }   // a hand on the view: it is theirs
    const ev = this.event && this.event.first ? this.event : null, dir = this.airway(s, axes), { u, r } = across(dir, up);
    if (!e.back && !ev && (b.mach < 0.94 || t - e.from > 25)) e.back = t;       // it did not come to it
    if (ev && e.go === null) {
      // It falls behind when the first shock has grown a third past where it stands, and not later than it can hold its breath: a
      // craft that comes slowly through is watched from nearer in.
      const k = Math.max(this.rate, 1e-3), out = clamp(reach(3.3, b.sound, k) / 1.35, 26, WIDE.out), q = out / WIDE.out;
      e.wide = { along: WIDE.along * q, out, up: WIDE.up * q };
      e.go = ev.t + clamp(reached(1.35 * Math.hypot(out, e.wide.up), b.sound, k) - 0.45, 0.9, 3.4);
    }
    const x = e.go === null ? -1 : t - e.go, pull = ev && e.go !== null ? smooth(ev.t + 0.15, e.go, t) : 0, lost = x > 0 ? FALL.lose * (x - FALL.ease * (1 - Math.exp(-x / FALL.ease))) : 0;
    const mix = (k) => CLOSE[k] + (e.wide[k] - CLOSE[k]) * pull, along = mix('along') - lost, out = mix('out'), high = mix('up');
    if (!e.back && x > 1.15) e.back = t;
    const back = e.back ? smooth(0, 1.9, t - e.back) : 0, k = smooth(0, 3.2, t - e.from) * (1 - back);
    if (back >= 1) { this.eye = null; this.refused = at; return null; }
    const eye = add(add(add(P, scale(dir, along)), scale(r, out * e.side)), scale(u, high));
    // where it looks: at the craft while it keeps up; as it falls behind it turns after it by less than half, so that the craft
    // goes across the picture; and then after it all the way. The craft a little over the middle: the words are under it.
    const turn = Math.atan2(-along, out), after = 1 - 0.55 * smooth(-0.6, 0.1, x) * (1 - smooth(0.62, 1.25, x)), a = turn * after + 0.08;   // the nose a little away from the words' corner
    const way = add(add(scale(dir, Math.sin(a)), scale(r, -e.side * Math.cos(a))), scale(u, -0.92 * (high / Math.hypot(out, along)) - 0.05));
    const target = add(scale(base.target, 1 - k), scale(add(eye, scale(unit(way), Math.hypot(out, along))), k));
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
    if (s.alt < 3000 && b.mach > 0.6 && vh > 150 && field > 2500) {
      // low and fast: seven seconds ahead, and off to the side by half as much again as it is high, so that the craft, the field
      // and the shocks' foot on it are in one picture; on the Sun's side, with the light on what they watch
      const f = [V[0] / vh, V[1] / vh], way = clamp(vh * 7, 1500, 4000), side = clamp(1.6 * s.alt, 170, 700) * (f[1] * s.sunE - f[0] * s.sunN > 0 ? 1 : -1);
      return place(P[0] + f[0] * way + f[1] * side, P[1] + f[1] * way - f[0] * side, 'under the path');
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
        if (length(sub(next.p, this.spot.p)) > 3000) { this.spot = next; this.over_ = {}; } else this.spot.t = s.t;
      }
    }
    const eye = this.spot.p, look = ctx.input.look, to = sub(P, eye), dist = length(to), up = unit(add(eye, [0, 0, RE])), deg = 180 / Math.PI;
    const level = (v) => { const h = sub(v, scale(up, dot(v, up))); return length(h) > 1e-3 ? unit(h) : [0, 1, 0]; };
    const el = Math.asin(clamp(dot(unit(to), up), -1, 1)) * deg, V = this.last ? this.last.v : [0, 0, 0], v = length(V);
    // The lens is as long as leaves the horizon in the picture with the craft, for as long as the craft is not too high for both, and as
    // wide as three of its lengths: so it grows as it comes, and is seen to cross. High and far off it is a long one, to have the craft
    // at all; and wide again before its boom comes down.
    const h = this.heard, due = h && h.waiting > 0 ? h.nextT - s.t : 99, hit = h && h.lastT > 0 ? s.t - h.lastT : 99;
    const wide = clamp(Math.max(1.25 * el + 12, 3 * deg * (34.3 / Math.max(dist, 30)), due < 7 || hit < 6 ? 38 : 0), 18, 60), far = clamp(2 * Math.atan(420 / Math.max(dist, 1)) * deg, 7, wide), open = Math.max(smooth(7, 4.5, due), 1 - smooth(4, 6, hit), 1 - smooth(3500, 11000, dist));
    this.fov = clamp((far + (wide - far) * open) * (look.dist / 70) ** 0.8, 1.2, 75);
    // Toward the craft; but as it goes by, more toward where it is nearest, so that it goes across the picture and does not hang in
    // the middle of it: never so far that it leaves the picture.
    let flat = level(to);
    if (v > 60) {
      const f = scale(V, 1 / v), s0 = dot(to, f), near = level(sub(to, scale(f, s0))), tca = -s0 / v, w = tca > 0 ? 0.62 * smooth(4.2, 1.4, tca) : 0.62 * (1 - smooth(1.5, 3.4, -tca));
      const half = Math.atan(Math.tan(this.fov / deg / 2) * ctx.camera.aspect), off = Math.atan2(dot(cross(flat, near), up), dot(flat, near)), turn = clamp(w * off, -0.42 * half, 0.42 * half);
      if (dist < 4000) flat = add(scale(flat, Math.cos(turn)), scale(cross(up, flat), Math.sin(turn)));
    }
    // The horizon a fifth of the way up, with the field before it; a craft too high for that takes the picture up with it.
    const aim = (Math.max(0.29 * this.fov, el - 0.38 * this.fov) / deg) * (el < 0 ? 0.5 : 1);
    const a = look.az * 0.6, side = cross(up, flat), d = add(add(scale(flat, Math.cos(aim) * Math.cos(a)), scale(side, Math.cos(aim) * Math.sin(a))), scale(up, Math.sin(aim)));
    return { eye, target: add(eye, d), up };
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
      if (dt > 0 && dt < 1) this.run += s.tas * dt;
      this.last = { t, P: ctx.P, mach: b.mach, v };
    }

    const fast = this.flown.fast(), low = heightOver(ctx.P);
    this.near = b.mach > 1 ? nearShocks(core) : this.near;
    if (this.near) this.near.grown = fast && fast.begun ? grownBy(t - fast.from) : 1;
    this.crossings(ctx, view);
    this.ears(ctx, view);
    if (fast && this.near && view !== 'cockpit' && view !== GROUND_VIEW && length(sub(cam, ctx.P)) < 5000) this.passing(ctx, fast, cam, t);
    else if (view !== GROUND_VIEW) this.over_ = {};

    // the vapour round the wings: what the air there gives up, and how big its drops have grown when the shock ends them
    const shape = coneShape(b.mach), press = s.qbar > 1 && b.mach > 0.1 ? s.qbar / (0.7 * b.mach * b.mach) : 0;
    const wet = shape.on > 0 && press > 0 && low < 14000 && s.onGround < 0.5 && view !== 'cockpit' && s.crashed < 0.5 && length(sub(cam, ctx.P)) < 9000;
    if (wet) this.things(ctx);
    if (this.vapour) {
      this.vapour.none();
      if (wet) {
        const seconds = (SHOULDER - shape.shock) / Math.max(s.tas, 100), c = condense(low, b.mach, b.temp, press, seconds);
        // the air is not evenly damp: the cloud comes and goes a little as the craft runs through it
        const puff = 0.86 + 0.14 * Math.sin(t * 9.7 + 3 * draw(SEED, Math.floor(t * 0.7))) + 0.30 * (draw(SEED, Math.floor(t * 7), 3) - 0.5), day = clamp(dot(ctx.sunSite, up) * 3 + 0.1, 0, 1);
        this.vapour.set(ctx, {
          at: ctx.rel(ctx.P), fwd: three(ctx.axes.fwd), up: three(scale(ctx.axes.down, -1)), right: three(ctx.axes.right), mist: { liquid: c.liquid, D: spread(c.T, press * 0.67), seconds }, on: shape.on * clamp(puff, 0.3, 1.25),
          shape, run: this.run, sun: three(ctx.sunSite), light: [1.32 * day, 1.27 * day, 1.2 * day], sky: [0.15 * day + 0.01, 0.19 * day + 0.012, 0.26 * day + 0.016],
        });
      }
    }

    // the ground under a low pass
    if (fast && this.near && low < 2500) {
      this.things(ctx);
      const colour = this.soil(ctx), day = clamp(dot(ctx.sunSite, up) * 3 + 0.15, 0.03, 1);
      if (dt > 0) this.ground.raise(this.flown, Math.max(fast.from, t - dt), Math.min(fast.to, t), this.near, up, heightOver, SEED);
      this.line.set(this.trace(fast, t, up), cam, view === GROUND_VIEW ? 11 : 3.2, day * (view === GROUND_VIEW ? 0.8 : 1));   // over the grass at one's feet it is a gust, not a line
      this.ground.set({ t, cam, up, colour, light: 1.05 * day });
    } else if (this.ground) {
      this.line.mesh.visible = false;
      this.ground.set({ t, cam, up, colour: DUSTY, light: 1 });
    }

    // at the feet of whoever stands on the ground, as the shock comes over the field to them
    const h = view === GROUND_VIEW && this.spot ? this.heard : null, near = h && h.waiting > 0 && h.nextT - t < 1.2, late = h && h.lastT > 0 && t - h.lastT < 7;
    if (near || late) {
      this.things(ctx);
      const [age, az, el, dp] = near ? [t - h.nextT, h.nextAz, h.nextEl, h.nextDp] : [t - h.lastT, h.lastAz, h.lastEl, h.lastDp];
      this.struck.set({
        age, az, el, dp, a: b.sound, at: three(sub(sub(this.spot.p, scale(up, 1.7)), cam)), up: three(up), colour: this.soil(ctx), light: 1.05 * clamp(dot(ctx.sunSite, up) * 3 + 0.15, 0.03, 1),
        pixels: (0.5 * ctx.renderer.domElement.height) / Math.tan((ctx.camera.fov * Math.PI) / 360),
      });
    } else this.struck?.set(null);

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
          gl_FragColor = vec4(uLight * (exp(-r * 22.0) + 0.05 * exp(-r * 4.0)), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      }));
      this.star.frustumCulled = false;
      this.star.renderOrder = 7;
      ctx.near.add(this.star);
    }
    const s = ctx.s, far = length(sub(ctx.P, ctx.cam)), high = ctx.renderer.domElement.height, px = (34 / far) * (high / 2) / Math.tan((ctx.camera.fov * Math.PI) / 360);
    const lit = s.throttle > 0.05 ? 1.6 * s.throttle : 0.42 * clamp(dot(ctx.sunSite, ctx.up) * 6 + 0.4, 0, 1), k = clamp(1.35 - px / 9, 0, 1);
    this.star.visible = k > 0 && far < 250000 && far > 300;
    if (!this.star.visible) return;
    this.star.position.set(...ctx.rel(ctx.P));
    this.star.material.uniforms.uSize.value = clamp((9 + 3 * lit) * (high / 720), 6, 26);
    this.star.material.uniforms.uLight.value.setRGB(...(s.throttle > 0.05 ? [2.2, 2.4, 2.9] : [1.9, 1.8, 1.65])).multiplyScalar(0.7 * lit * k);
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

  // A shock over the eye: it was ahead of it and is behind, or the other way.
  passing(ctx, fast, cam, t) {
    for (const which of Object.keys(SHOCKS)) {
      const g = gone(this.flown, cam, t, which, this.near), now = Boolean(g && g.ago > 0), was = this.over_[which], dp = g ? g.dp : was ? was.dp : 0;
      this.over_[which] = { in: now, dp, t };
      if (!was || was.in === now || t - was.t > 0.6 || !(dp > 15) || (this.eye && this.eye.back)) continue;   // catching the craft up it is no one's ear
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
    this.hits.push({ t: h.t, x: clamp((q.x / z) * f, -3, 3), y: clamp((q.y / z) * f, -3, 3), k: clamp((h.ground ? 1.5 : 1) * blowOf(h.dp) / 2.2, 0.08, 1.4) });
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
    // the instruments shake against the eye: they are fixed to the craft, and the eye to a neck
    if (view === GROUND_VIEW) { if (this.moved) { hud.style.transform = ''; this.moved = false; } return; }   // on the ground there are none to shake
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
      this.fronts.draw(renderer, camera, this.copy.take(renderer, pipeline), { index: indexStep(1, p, rho), fade, white: pipeline.target ? 3 : 1, hard: (view === GROUND_VIEW ? 1.5 : 1) * (pipeline.target ? 1.25 : 1), open: view !== GROUND_VIEW, going: three(fast ? this.flown.newest.dir : [1, 0, 0]), drift: three(ctx.cam), sun: three(ctx.sunSite) });
    }
    if (hits.length) this.ripple.draw(renderer, this.copy.take(renderer, pipeline), hits);
  },

  // ---- the words ----

  // One thing at a time: the Mach number counting up as the first crossing nears; the words, that strike with the shock and
  // settle; under them one line and then the next. On the ground, how long until the boom; and then what it was.
  wordsNow(ctx, view, t) {
    const s = ctx.s, b = ctx.core.boom, e = this.event, el = this.words, x = e ? t - e.t : -1, h = this.heard, down = view === GROUND_VIEW && h && h.lastT > 0 ? t - h.lastT : -1;
    let kind = '', title = '', lines = [], on = 0, hit = 9;
    if (down >= 0 && down < 5.5 && h.lastDp > 5) {
      const twice = Math.round(h.lastKind) === KIND.n && h.lastDur > 0.03;
      [kind, title, hit, on] = ['boom', 'SONIC BOOM', down, 1 - smooth(4.2, 5.5, down)];
      lines = [[0.9, 5.5, `${h.lastDp < 100 ? h.lastDp.toFixed(0) : (h.lastDp / 1000).toFixed(1)} ${h.lastDp < 100 ? 'Pa' : 'kPa'}${twice ? `, twice, ${h.lastDur.toFixed(2)} s apart` : ''}`]];
    } else if (e && x >= 0 && view !== GROUND_VIEW) {
      const stay = e.first ? 5.2 : 2.2;
      [kind, title, hit, on] = [e.first ? 'one' : 'later', e.words.title, x, 1 - smooth(stay, stay + 1.2, x)];
      lines = e.first ? [[0.7, 2.7, e.words.lines[0]], [2.7, 9, e.words.lines[1]]] : [[0, 9, e.words.lines[0]]];
    } else if (this.holding && b.crossings === 0 && b.mach > 0.95 && b.mach < 1 && this.rate > 0) {
      [kind, title, on] = ['count', (Math.floor(b.mach * 1000) / 1000).toFixed(3), 0.85 * smooth(0.95, 0.965, b.mach)];
    }
    // the instruments step back for the moment itself, and for whoever stands in a field, who has none
    const soon = view === GROUND_VIEW && h && ((h.waiting > 0 && h.nextT - t < 9) || (down >= 0 && down < 5));
    const hush = !this.calm && (soon || ((view === 'chase' || view === 'cockpit') && (kind === 'count' ? b.mach > 0.975 : kind === 'one' && x < 5.4))), hud = document.getElementById('hud');
    if (this.hushed !== hush) { hud.classList.toggle('hush', hush); this.hushed = hush; }
    if (hush) { hud.classList.toggle('flown', s.auto < 0.5); hud.classList.toggle('cabin', view === 'cockpit'); }   // aboard they stay, and shake
    if (this.afield !== (view === GROUND_VIEW)) { this.afield = view === GROUND_VIEW; hud.classList.toggle('field', this.afield); }
    if (on > 0) {
      const line = lines.find((q) => hit >= q[0] && hit < q[1]), say = line ? line[2] : '', right = view === 'cockpit' || (view === 'chase' && this.eye && this.eye.side > 0), key = `${kind} ${title} ${say} ${right} ${view === 'cockpit'}`;
      if (this.shown !== key) {
        this.shown = key;
        el.className = `${kind}${right ? ' right' : ''}${view === 'cockpit' ? ' aboard' : ''}`;
        el.replaceChildren(Object.assign(document.createElement('b'), { textContent: title }), Object.assign(document.createElement('span'), { textContent: say }));
      }
      // struck: it comes in wide and bright and is drawn together within a tenth of a second; its line comes up softly
      const k = this.calm || kind === 'count' || kind === 'later' ? 0 : Math.exp(-hit / 0.075), first = el.firstChild, under = el.lastChild;
      first.style.letterSpacing = kind === 'count' ? '' : `${(0.12 + 0.45 * k).toFixed(3)}em`;
      el.style.transform = k > 0.004 ? `scale(${(1 + 0.22 * k).toFixed(3)})` : '';
      el.style.filter = k > 0.02 ? `brightness(${(1 + 1.5 * k).toFixed(2)})` : '';
      under.style.opacity = line ? (smooth(line[0], line[0] + 0.35, hit) * (1 - smooth(line[1] - 0.3, line[1], hit))).toFixed(2) : '0';
    } else this.shown = '';
    el.style.opacity = on.toFixed(3);

    let place = '', next = '';
    if (view === GROUND_VIEW && this.spot && down < 0) {
      const far = length(sub(ctx.P, this.spot.p)), away = length([this.spot.p[0], this.spot.p[1], 0]);
      if (h && h.waiting > 0) next = h.nextT - t < 90 ? `boom in ${Math.max(0, h.nextT - t).toFixed(1)} s` : `boom in ${Math.floor((h.nextT - t) / 60)} min ${Math.floor((h.nextT - t) % 60)} s`;
      place = this.spot.own === 0 ? 'Beside runway 17C' : `On the ground under the path, ${fmtDistance(away)} from the runway`;
      place += s.onGround > 0.5 ? '' : `\nthe craft ${fmtDistance(far)} away, Mach ${b.mach.toFixed(2)}`;
    }
    if (this.note.dataset.said !== `${next}|${place}`) {
      this.note.dataset.said = `${next}|${place}`;
      this.note.replaceChildren(...(next ? [Object.assign(document.createElement('b'), { textContent: next })] : []), ...(place ? [document.createTextNode(place)] : []));
    }
  },

  hud(ctx) {
    const b = ctx.core.boom;
    return b ? boomLines(b, ctx.s, window.innerWidth < 560) : [];
  },

  status() { return this.sound && this.sound.failed ? { line: `THE BOOM'S SOUND: ${this.sound.failed}`, hint: '' } : null; },
};
