// sea.js — the Gulf on the page: the water that moves (sea-water.js), made when the eye first comes near it, and laid under the eye each frame
// from the core's own waves; the platform that stands in it (rig-view.js); and the eye kept out of both. MIT.

import * as THREE from 'three';
import { RE, add, dot, scale, siteAxes, sub, three, unit } from './frames.js';
import { FANS, GREAT, LEVEL, REACH, SEA_OUT, TO_SHORE, alongShore, crestAhead, ecefOf, fanFor, frameAt, onLevel, phasesAt, ripples, toSite } from './sea-level.js';
import { RIG_OUT, boxesOf } from './rig-shape.js';
import { Rig } from './rig-view.js';
import { Water, heightsDrawn } from './sea-water.js';

const MARGIN = 65000;          // m past where the waves are gone: the water is made when the eye comes so near, for that is as far out as it is laid
const SEEN = [3200, 5200];    // m up: over the first the globe's own sea begins to stand for it, and over the second does
const RIG_SEEN = 45000;       // m: the platform is made when the eye comes so near
const COMING_S = 120;          // s from the platform, when it is let go by hand
const EYE_OVER = 1.6;         // m: the eye is kept so far over the water under it

// The platform's foot, the still sea at the middle of the Gulf's level, in the site's axes.
const rigFoot = (site) => { const p = toSite(scale(LEVEL.up, RE), site); return [p[0], p[1], p[2] - RE]; };

export const sea = {
  name: 'sea',
  water: null,

  init(ctx) {
    const m = ctx.core.m;
    for (const n of ['_oc_sea_waves_out', '_oc_sea_at', '_oc_wave', '_oc_rig_boxes_out']) if (typeof m[n] !== 'function') throw new Error(`the flight core has no sea (${n}): rebuild it`);
    this.k = ctx.core.addBlock('sea', '_oc_sea_out', '_oc_sea_out_len', SEA_OUT);
    const at = m._oc_sea_waves_out() / 8, n = m._oc_sea_waves_out_len();
    this.waves = Float64Array.from(m.HEAPF64.subarray(at, at + n));
    this.ripples = ripples();
    this.r = ctx.core.addBlock('rig', '_oc_rig_out', '_oc_rig_out_len', RIG_OUT);
    const b = m._oc_rig_boxes_out() / 8;
    this.boxes = boxesOf(Array.from(m.HEAPF64.subarray(b, b + m._oc_rig_boxes_out_len())));
    this.site = siteAxes(ctx.START.lat, ctx.START.lon);
    this.at = [1e9, 1e9];
    ctx.sea = this;   // for whatever must stand clear of the water, or on it
    const first = typeof document === 'undefined' ? null : document.querySelector('#buttons .group') || document.getElementById('buttons');
    if (first) {
      const b = this.button = Object.assign(document.createElement('button'), { type: 'button', id: 'btn-wave', textContent: 'WAVE', title: 'The great wave, two minutes from the platform; again: gone (Shift-T)' });
      b.dataset.cmd = 'wave';
      b.style.display = 'none';   // there only where there is a sea
      b.addEventListener('click', (e) => { ctx.input.commands.push('wave'); e.stopPropagation(); });
      first.append(b);
    }
  },

  command(c, ctx) {
    if (c !== 'wave') return false;
    if (!(this.k.near > 0)) ctx.say('No sea here: START AT has the Gulf');
    else if (this.k.wave > 0) { this.letGo(ctx, 0); ctx.say('The great wave is gone. The sea lies as it did'); }
    else if (this.letGo(ctx, COMING_S)) ctx.say('The great wave: a hundred and eleven metres of water, at the platform in two minutes');
    return true;
  },

  // Lets the great wave go, to be at the platform in so many seconds; 0 takes it away. Whether the core took it.
  letGo(ctx, seconds) {
    const did = ctx.core.m._oc_wave(seconds) === 1;
    ctx.core.read();
    return did;
  },

  // The water's height under a point of the site frame now, as the core has it, m over the sphere.
  waterUnder(ctx, p) {
    const e = ecefOf(p, this.site), r = Math.hypot(...e);
    return ctx.core.m._oc_sea_at((Math.asin(e[2] / r) * 180) / Math.PI, (Math.atan2(e[1], e[0]) * 180) / Math.PI);
  },

  // The eye over the waves, whoever placed it, and never in one.
  pose(ctx, base, { up }) {
    if (ctx.s.alt > 400 || !(this.k.near > 0)) return null;
    const e = ecefOf(base.eye, this.site), high = Math.hypot(...e) - 6371000, low = this.waterUnder(ctx, base.eye) + EYE_OVER;
    if (high >= low) return null;
    return { ...base, eye: add(base.eye, scale(up, low - high)) };
  },

  update(ctx) {
    // low over it by hand there is nowhere for the flight director to show the way to, and its instrument would cover the water (fd-view.js)
    if (this.button) { const there = this.k.near > 0 ? '' : 'none'; if (this.button.style.display !== there) this.button.style.display = there; }
    ctx.atSea = this.k.near > 0 && ctx.s.alt < 3000 && Math.round(ctx.s.auto) === ctx.AUTO.off;
    const at = this.at = onLevel(ecefOf(ctx.cam, this.site)), near = ctx.alt < SEEN[1] && dot(ecefOf(ctx.cam, this.site), this.site.up) > 0 && Math.hypot(...at) < REACH.gone + MARGIN && at[1] < REACH.north + MARGIN && at[0] > REACH.west - MARGIN;
    if (!near) { if (this.water) this.water.mesh.visible = false; if (this.rig) this.rig.group.visible = this.rig.flame.visible = false; return; }
    const tier = ctx.quality.name;
    if (!this.water || this.tier !== tier) {
      this.water?.dispose();
      this.rig?.dispose();
      this.rig = null;
      const [around, out] = FANS[tier] || FANS.medium;
      this.water = new Water(ctx.earth.uniforms, { around, out });
      this.tier = tier;
      ctx.near.add(this.water.mesh);
    }
    const F = frameAt(ctx.cam, this.site), u = this.water.uniforms, t = ctx.s.t;
    this.water.mesh.visible = true;
    phasesAt(this.waves, F.at, t, u.uWave.value);
    phasesAt(this.ripples, F.at, t, u.uRipple.value);
    u.uSeaEye.value.set(...F.at);
    u.uEyeUp.value.set(...three(F.up));
    u.uOne.value.set(...three(F.one));
    u.uTwo.value.set(...three(F.two));
    u.uToGulf.value.set(F.turn[0], F.turn[2], F.turn[1], F.turn[3]);   // by rows
    u.uEyeHigh.value = F.high;
    u.uShown.value = 1 - Math.min(1, Math.max(0, (F.high - SEEN[0]) / (SEEN[1] - SEEN[0])));
    // out past the horizon, in as near as what is straight below; as wide as the view is, or all the way round where it looks down
    const [first, last] = fanFor(F.high), [mid, half] = this.sector(ctx, F);
    u.uFan.value.set(first, last, mid, half);
    this.stand(ctx, F);
    // the great wave, from the eye
    const k = this.k, [along, aside] = alongShore(...F.at), off = along - k.waveCrest;
    this.water.ridge.visible = k.wave > 0 && k.waveHigh > 0.5;
    u.uGreat.value.set(off, aside, k.wave > 0 ? k.waveHigh : 0, k.waveBreaks);
    if (k.wave > 0) {
      u.uGreatLong.value.set(k.waveFront, k.waveBack, k.waveDraw, k.waveDrawAt);
      u.uDrawLong.value = k.waveDrawLong;
      u.uGulfE.value.set(...three(F.east));
      u.uGulfN.value.set(...three(F.north));
      u.uGulfU.value.set(...three(F.upward));
      const near = Math.max(-GREAT.gone, Math.min(GREAT.gone, aside));
      u.uRidge.value.set(near, Math.max(12, 0.05 * Math.hypot(off - crestAhead(near), aside - near)));
    }
  },

  // The platform, from the eye: made when it first comes into sight.
  stand(ctx, F) {
    const u = this.water.uniforms, seen = Math.hypot(...F.at) < RIG_SEEN;
    if (!seen) { u.uBoxes.value = 0; if (this.rig) this.rig.group.visible = this.rig.flame.visible = false; return; }
    if (!this.rig) {
      this.rig = new Rig(ctx.earth.uniforms, u, this.boxes, { low: 0, medium: 1 }[ctx.quality.name] ?? 2);
      ctx.near.add(this.rig.group, this.rig.flame);
    }
    const R = this.rig, gone = this.r.gone > 0;
    R.group.visible = true;
    R.stand(gone);
    // its own ways in three.js's axes, and its foot from the eye
    const way = (e, n) => three(F.east.map((v, i) => v * e + F.north[i] * n)), x = way(...TO_SHORE), z = way(TO_SHORE[1], -TO_SHORE[0]), y = three(F.upward);
    const foot = sub(rigFoot(this.site), ctx.cam), at = three(foot);
    R.group.matrix.set(x[0], y[0], z[0], at[0], x[1], y[1], z[1], at[1], x[2], y[2], z[2], at[2], 0, 0, 0, 1);
    R.group.matrixWorldNeedsUpdate = true;
    const inRig = (v) => [dot(v, x), dot(v, y), dot(v, z)], sun = three(ctx.sunSite), U = R.uniforms, k = this.k;
    u.uBoxes.value = R.casts;
    u.uRigSun.value.set(...inRig(sun));
    U.uRigEye.value.set(...inRig(at).map((v) => -v));
    U.uCrest.value.set(k.wave > 0 ? -k.waveCrest : 1e6, 0);
    U.uPixel.value = ((ctx.camera.fov * Math.PI) / 180) / ctx.renderer.domElement.height;
    const high = Math.asin(Math.max(-1, Math.min(1, dot(sun, three(F.up))))), dark = U.uDark.value = 1 - Math.min(1, Math.max(0, (high + 0.05) / 0.2));
    if (gone) return;
    const t = ctx.s.t, flicker = 0.85 + 0.1 * Math.sin(t * 9.1) + 0.08 * Math.sin(t * 23.7 + 1);
    U.uFlame.value.w = flicker;
    R.flame.visible = true;
    const fx = R.fireUniforms, p = R.fire.at, w = R.fire.way, to = (v) => [0, 1, 2].map((i) => x[i] * v[0] + y[i] * v[1] + z[i] * v[2]);
    fx.uTime.value = t % 1000;
    fx.uFireAt.value.set(...add(to(p), at));
    fx.uFireWay.value.set(...to(w.toArray()));
    fx.uFire.value = (3.2 + 3.5 * dark) * flicker;
    R.lamps.update(ctx, t, 0.05 + 0.95 * dark);
  },

  // The heights the shader gives at places, m from the eye's own on the Gulf's level: for a test.
  drawn(ctx, at, apart = 0) { return heightsDrawn(ctx.renderer, this.water.uniforms, at, apart); },

  // The view's reach round the point under the eye: the middle of it and its half width, rad, from F.one toward F.two.
  sector(ctx, F) {
    const c = ctx.camera, v = this.v || (this.v = new THREE.Vector3()), up = three(F.up), one = three(F.one), two = three(F.two);
    c.updateMatrixWorld();
    const ways = [];
    let down = false;
    const ray = (x, y) => { v.set(x, y, 0.5).unproject(c); return unit(v.toArray()); };
    // whether the point straight below is in the picture, a little beyond its edges too
    v.set(-up[0], -up[1], -up[2]).applyQuaternion(c.quaternion.clone().invert());
    if (v.z < 0) { const tall = Math.tan((c.fov * Math.PI) / 360); down = Math.abs(v.y / -v.z) < tall * 1.35 && Math.abs(v.x / -v.z) < tall * c.aspect * 1.35; }
    if (down) return [0, Math.PI];
    for (const [x, y] of [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]]) { const d = ray(x, y); ways.push([dot(d, one), dot(d, two)]); }
    const mid = Math.atan2(ways.reduce((a, w) => a + w[1], 0), ways.reduce((a, w) => a + w[0], 0));
    let half = 0;
    for (const w of ways) { let off = Math.atan2(w[1], w[0]) - mid; off -= 2 * Math.PI * Math.round(off / (2 * Math.PI)); half = Math.max(half, Math.abs(off)); }
    return [mid, Math.min(Math.PI, half + 0.06)];
  },
};
