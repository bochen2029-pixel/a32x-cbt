// boom-sound.js — the sound barrier, heard: by the crew, by the camera, and by someone on the ground, each what they would.
// It plays on sound.js's engine: its hull, its mix, its limiter and its volume. boom-tone.js makes the waves; the core and
// boom-view.js say when they come. MIT.
//
//   aboard   the buffet's rumble growing in the hull; at Mach 1 the pressure ridge going over it, nose and then tail, two blows
//            that ring the structure; and then the strange quiet: the drive's roar cannot catch the craft up any more, and for
//            a few seconds the ear, which has had it since the runway, hears only that it is gone
//   camera   each shock as it goes over the eye, a crack with all the edge it has close by; low down, its echo off the ground
//   ground   nothing at all, while the craft goes over; then both shocks at once, as far apart as the core has worked out,
//            and the roll of it off the land and the clouds; and only behind them the drive, from where the craft was when that
//            sound left it, which near the shock is heard from two places in the sky at the same time

import { clamp, smooth } from './boom-math.js';
import { LEAD, ROLL_RATE, crack, peakOf, roll } from './boom-tone.js';

const GROUND = 'from the ground';
const SEED = 1947;
const DRIVE_AT = 70, DRIVE = 0.13;   // m, and the drive's level there at full thrust, root mean square ahead of the volume (sound.js's REF, and a little for its lows)
// How far off the drive is still heard: its level goes as the distance to this power, for a loudspeaker has not the ear's range (chosen)
const FAR = 0.55;

const gainOf = (ac, v = 0) => { const g = ac.createGain(); g.gain.value = v; return g; };
const filter = (ac, type, hz, q) => { const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = q; return f; };
const wire = (...n) => { for (let i = 0; i + 1 < n.length; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; };

export class BoomSound {
  constructor(ctx) { this.ctx = ctx; this.failed = ''; this.built = null; this.made = new Map(); this.forget(); }

  forget() {
    this.log = [];        // for the ear on the ground: when the sound that left the craft then arrives, and how loud
    this.played = 0;      // the last ground wave given to the instrument, by its hour
    this.quietAt = -1e9;
  }

  // The instrument's part of this, made on sound.js's engine when there is one.
  parts(engine) {
    if (this.built && this.built.engine === engine) return this.built;
    const ac = engine.ac, bus = gainOf(ac, 1);
    bus.connect(engine.limiter || engine.mixBus);
    // the buffet: the flow coming off the wings in lumps, too low to be a note, shaken into the hull, and its grain in the skin
    const lumps = gainOf(ac), grain = gainOf(ac), beat = gainOf(ac, 0.6), slow = filter(ac, 'lowpass', 7, 0.7);
    wire(engine.air, filter(ac, 'lowpass', 46, 1.1), beat, lumps);
    wire(engine.nB, slow, gainOf(ac, 26), beat.gain);
    lumps.connect(engine.hullIn);
    wire(lumps, gainOf(ac, 0.35), bus);
    wire(engine.bed, filter(ac, 'bandpass', 170, 0.8), beat);
    wire(engine.nA, filter(ac, 'bandpass', 420, 0.7), grain, engine.hullIn);
    // the drive, far off: what is left of it, all lows
    const far = gainOf(ac), air = filter(ac, 'lowpass', 300, 0.6);
    wire(engine.bed, air, far, bus);
    wire(engine.bed, filter(ac, 'lowpass', 70, 0.8), gainOf(ac, 1.5), far);
    this.built = { engine, ac, bus, lumps, grain, far, air, ext: 1 };
    return this.built;
  }

  // A wave made once and kept: a few hundredths of a second's work, so they are asked for before they are wanted.
  wave(ac, key, make, rate = ac.sampleRate) {
    if (!this.made.has(key)) {
      const x = make(rate), list = Array.isArray(x) ? x : [x], b = ac.createBuffer(list.length, list[0].length, rate);
      list.forEach((d, c) => b.getChannelData(c).set(d));
      this.made.set(key, b);
      if (this.made.size > 10) this.made.delete(this.made.keys().next().value);
    }
    return this.made.get(key);
  }
  crackOf(ac, dp, dur, one = false) {   // to the twentieth of its strength and the half millisecond
    const d = Math.exp(Math.round(Math.log(Math.max(dp, 5)) * 10) / 10), t = Math.round(dur * 2000) / 2000;
    return this.wave(ac, `crack ${d.toFixed(1)} ${t} ${one}`, (rate) => crack(rate, { dp: d, dur: t, one, seed: SEED }));
  }
  rollOf(ac, dur, bright) { const t = Math.round(dur * 50) / 50, b = Math.round(bright / 200) * 200; return this.wave(ac, `roll ${t} ${b}`, (rate) => roll(rate, { dur: Math.max(0.06, t), seed: SEED, bright: b }), ROLL_RATE); }

  // One of them, at the context's time t, so loud, from pan (-1 left to 1 right), into to.
  play(ac, buffer, t, gain, pan, to) {
    const s = ac.createBufferSource(), g = gainOf(ac, gain);
    s.buffer = buffer;
    let last = g;
    if (pan && typeof ac.createStereoPanner === 'function') { last = ac.createStereoPanner(); last.pan.value = clamp(pan, -0.8, 0.8); g.connect(last); }
    s.connect(g);
    last.connect(to);
    s.start(Math.max(0, t));
    s.onended = () => { s.disconnect(); last.disconnect(); };
    return s;
  }

  engineOf(ctx) {
    const s = ctx.sound, e = s && s.on ? s.engine : null;
    if (!e || this.failed) return null;
    try { return this.parts(e); } catch (x) { this.failed = x.message || String(x); return null; }
  }

  // Each frame, muted or not, for the log must be whole when the sound comes on.
  update(ctx, { view, ears, spot }) {
    const s = ctx.s, b = ctx.core.boom, t = s.t, ground = view === GROUND && spot;
    const e = ground && ears ? ears[spot.own] : null;
    if (e) this.follow(s, e, ctx.P, spot);
    else if (this.log.length) this.log = [];
    const p = this.engineOf(ctx);
    if (!p) return;
    const { ac } = p, now = ac.currentTime, near1 = ctx.state.running === undefined || ctx.state.running <= 2;
    const inside = view === 'cockpit' ? 1 : view === 'chase' ? 0.3 : 0, buffet = near1 ? inside * clamp(b.buffetG / 0.2, 0, 1.4) : 0;
    // the rumble is felt sooner than it is loud: the root of the force
    p.lumps.gain.setTargetAtTime(13 * Math.sqrt(buffet) * (0.35 + 0.65 * buffet), now, 0.12);
    p.grain.gain.setTargetAtTime(1.8 * buffet, now, 0.12);
    // on the ground the craft is not the camera's neighbour: sound.js's own way of hearing it is shut, and this one's is open
    const ext = ground ? 0 : 1;
    if (p.ext !== ext) { p.ext = ext; p.engine.ext.gain.setTargetAtTime(ext, now, 0.08); }
    let loud = 0, hz = 300;
    if (e && near1) {
      const h = this.heardNow(t);
      loud = h.loud; hz = h.hz;
      // the wave on its way, handed to the instrument a fifth of a second early, to come to the sample
      if (e.waiting > 0 && e.nextT > this.played + 1e-6 && e.nextT - t < 1.5) { this.crackOf(ac, e.nextDp, e.nextDur); this.rollOf(ac, e.nextDur, this.bright(e.nextDp)); }
      if (e.waiting > 0 && e.nextT > this.played + 1e-6 && e.nextT - t < 0.2) this.overhead(ctx, p, { t: e.nextT, dp: e.nextDp, dur: e.nextDur, az: e.nextAz, el: e.nextEl }, now + (e.nextT - t));
    }
    p.far.gain.setTargetAtTime(loud, now, 0.05);
    p.air.frequency.setTargetAtTime(hz, now, 0.08);
    // made ready while there is time: the two shocks the camera will go through, and the hull's
    if (b.mach > 0.93 && b.mach < 1 && b.crossings === 0) { const dp = b.crossings ? 0 : this.nearDp(s); this.crackOf(ac, dp, 0.15, true); this.crackOf(ac, 1200, 0.11); }
  }

  // About what a shock has 40 m off just past Mach 1, for the wave to be made ready (boom_ray.cpp says it exactly when it is there).
  nearDp(s) { return clamp(0.052 * s.qbar, 200, 4500); }
  bright(dp) { return clamp(300 + 0.5 * dp, 320, 1500); }

  // ---- the ground ----

  // What leaves the craft now, for that ear: when it comes and how loud. Where the core has no ray to it, near by, the
  // straight way serves (the craft on its take-off run); far off, there is none.
  follow(s, e, P, spot) {
    const last = this.log[this.log.length - 1];
    if (last && s.t <= last.te) { if (s.t < last.te - 0.5) this.log = []; else return; }
    let at = e.soundAt, spread = e.spread, on = e.lit > 0.5;
    if (!on) {
      const d = Math.hypot(P[0] - spot.p[0], P[1] - spot.p[1], P[2] - spot.p[2]);
      if (d < 9000 && s.alt < 400) { on = true; at = s.t + d / 340; spread = d * (1 + d / 3000); }
    }
    this.log.push({ te: s.t, at: on ? at : NaN, spread, thr: s.throttle, tas: s.tas });
    while (this.log.length > 9000) this.log.shift();
  }

  // The drive as it is heard there at t: from each moment whose sound is arriving now. Between the bow shock and the wave that
  // left earlier there are two or three such moments at once; before the first there is none.
  heardNow(t) {
    let power = 0, nearest = Infinity;
    for (let i = this.log.length - 1; i > 0; i--) {
      const a = this.log[i - 1], b = this.log[i];
      if (!((a.at - t) * (b.at - t) <= 0) || a.at === b.at) continue;
      const f = (t - a.at) / (b.at - a.at), spread = a.spread + (b.spread - a.spread) * f, thr = a.thr + (b.thr - a.thr) * f, rate = Math.abs((b.at - a.at) / (b.te - a.te));
      // squeezed or drawn out by its own speed, the same work comes in less time or more
      const l = DRIVE * (0.04 + thr) * Math.pow(DRIVE_AT / Math.max(spread, 40), FAR) / Math.sqrt(Math.max(rate, 0.15));
      power += l * l;
      nearest = Math.min(nearest, spread);
    }
    return { loud: 1.7 * Math.sqrt(power), hz: nearest < Infinity ? clamp(9000 * Math.pow(100 / Math.max(nearest, 100), 0.75), 130, 9000) : 300 };
  }

  // The boom comes down on whoever stands there: at is the context's time of the bow shock.
  overhead(ctx, p, w, at) {
    this.played = w.t;
    const { ac, bus } = p, up = ctx.cam ? this.panOf(ctx, w.az, w.el) : 0, gain = peakOf(w.dp);
    this.play(ac, this.crackOf(ac, w.dp, w.dur), at - LEAD, 0.95 * gain * LOUD, 0.35 * up, bus);
    this.play(ac, this.rollOf(ac, w.dur, this.bright(w.dp)), at + w.dur, 0.34 * gain * LOUD, 0, bus);   // the nearest wall is a tenth of a second off
  }

  // Which side of the picture it comes from, -1 to 1.
  panOf(ctx, azDeg, elDeg) {
    const a = (azDeg * Math.PI) / 180, c = Math.cos((elDeg * Math.PI) / 180), m = ctx.camera && ctx.camera.matrixWorldInverse ? ctx.camera.matrixWorldInverse.elements : null;
    const x = Math.sin(a) * c, z = -Math.cos(a) * c;
    return m ? clamp(m[0] * x + m[8] * z, -1, 1) : 0;
  }

  // ---- the camera ----

  // A shock over the camera, bow or tail, on its own: they come as far apart as the camera is slow.
  crack(ctx, h) {
    const p = this.engineOf(ctx);
    if (!p || ctx.state.running > 2) return;
    const { ac, bus } = p, now = ac.currentTime, late = clamp(ctx.s.t - h.t, 0, 0.1), t = now + 0.012 - Math.min(late, 0.012), gain = Math.min(1, 1.15 * peakOf(h.dp)) * (h.which === 'tail' ? 0.92 : 1);
    this.play(ac, this.crackOf(ac, h.dp, 0.15, true), t - LEAD, gain * LOUD, 0, bus);
    // off the ground under it, once, late by the way down and back
    const low = ctx.alt, back = (2 * low) / ctx.core.boom.sound;
    if (low < 2200 && back > 0.05) this.play(ac, this.rollOf(ac, 0.12, 900), t + back, (0.5 * gain * LOUD) / (1 + low / 500), 0, bus);
  }

  // ---- aboard ----

  // Through Mach 1, either way: two blows on the hull, and going up, the quiet.
  crossed(ctx, ev, { g, apart }) {
    const p = this.engineOf(ctx), view = ctx.VIEWS[ctx.state.view];
    if (!p || ctx.state.running > 2 || view === GROUND || view === 'from the Ring') return;
    const { ac, bus, engine } = p, now = ac.currentTime, inside = view === 'cockpit', k = clamp(g / 1.9, 0.12, 1.3) * (inside ? 1 : 0.4);
    const w = this.crackOf(ac, 1200, apart);
    const dull = filter(ac, 'lowpass', inside ? 240 : 420, 0.7), hull = gainOf(ac, 0.55 * k);
    this.play(ac, w, now + 0.004, 1, 0, dull);          // through the skin it is a thud, and the structure rings
    wire(dull, gainOf(ac, 0.9 * k * LOUD), bus);
    wire(dull, hull, engine.hullIn);
    if (!inside || !ev.up || !ev.first) return;
    // the quiet: everything else sinks to a third in the half second after, and is back in about five
    const m = engine.mixBus.gain;
    this.quietAt = now;
    m.cancelScheduledValues(now);
    m.setTargetAtTime(0.30, now + 0.30, 0.16);
    m.setTargetAtTime(1, now + 2.4, 1.5);
  }
}

// What a wave whose samples peak at 1 is played at, ahead of the limiter: its peak leaves the instrument at 0.8 of full scale
// at the volume's own 1 (web/test/boom-sound.test.mjs renders it and measures).
export const LOUD = 2.3;
export const quietShape = (x) => (x < 0.3 ? 1 : 1 - 0.7 * smooth(0.3, 0.8, x) * (1 - smooth(2.4, 6, x)));
