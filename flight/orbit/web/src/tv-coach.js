// tv-coach.js — a word on what was just flown with thrust vectoring, from the readouts alone: "A 96° cobra, held for 2.1 s:
// 114 to 63 m/s". It watches how far the craft turns about each of its axes and about the vertical, how far its nose is from
// the way it goes, and what becomes of that way; when it is flying again it says what it saw, by what the thing is, and with
// what it cost. It says nothing of ordinary flight. No page here: tv-view.js feeds it a frame at a time. MIT.

import { bodyAxes, cross, dot, length, scale, sub, unit } from './frames.js';

const STALL = 45, FLYING = 27;    // degrees of attack: a figure has begun; and it may be over
const ENOUGH = 0.5;               // s of flying again, to be sure
const AIR = 30e3;                 // m: over this there is too little of it to be a figure in
const ROUND = 325;                // degrees that count as once round on the spot or in a roll: a frame's readouts are samples, and a hand lets go early
const THROUGH = 300;              // and past the stall, with the nose seen to pass right behind
const STILL = 12;                 // degrees a second of pitch and yaw: slower than this the craft is not turning

const times = (deg) => { const n = Math.max(1, Math.round(deg / 360)); return ['', '', 'two ', 'three ', 'four ', 'five '][n] ?? `${n} `; };
const angle = (a, b) => (Math.acos(Math.min(1, Math.max(-1, dot(unit(a), unit(b))))) * 180) / Math.PI;
const one = (v) => v.toFixed(1);

export class Coach {
  constructor() { this.reset(); }

  reset() { this.was = null; this.lead = null; this.figure = null; this.roll = null; this.loop = null; this.stand = null; this.calm = 0; }

  // s, t: the readouts of the flight and of the mode. What to say, or ''.
  feed(s, t) {
    const now = this.see(s), was = this.was;
    // not the pilot's doing, or out of the air, where a nose may point anywhere and no wing stalls; or a gap, with what was
    // flown in it not seen: whatever had begun is forgotten
    if (!(t.flying > 0.5) || t.back > 0.5 || s.crashed > 0 || s.alt > AIR || !was || now.t < was.t || now.t - was.t > 1) {
      this.reset();
      this.was = now;
      return '';
    }
    this.was = now;
    const dt = now.t - was.t;
    if (dt <= 0) return '';
    // what comes before a figure and belongs to it: the turning since the craft last flew straight. Until it has been seen to,
    // nothing begins: a figure half over is not known by its other half
    if (!this.figure) {
      if (t.attack < FLYING && Math.hypot(t.pitchRate, t.yawRate) < STILL) this.lead = { from: now, pitch: 0, round: 0 };
      else if (this.lead) { this.lead.pitch += t.pitchRate * dt; this.lead.round += Coach.round(was, now); }
    }
    return this.standing(s, t, now, dt) || this.rolling(t, now, dt) || this.looping(t, now, dt) || this.past(s, t, now, dt);
  }

  see(s) {
    const x = bodyAxes([s.qw, s.qx, s.qy, s.qz]), up = unit([s.siteE, s.siteN, s.siteU + 6371000]);
    const a = (s.alpha * Math.PI) / 180, b = (s.beta * Math.PI) / 180;
    const way = [0, 1, 2].map((i) => x.fwd[i] * Math.cos(a) * Math.cos(b) + x.right[i] * Math.sin(b) + x.down[i] * Math.sin(a) * Math.cos(b));
    return { t: s.t, alt: s.alt, tas: s.tas, vs: s.vs, nose: x.fwd, up, way, upNose: (Math.asin(Math.min(1, Math.max(-1, dot(x.fwd, up)))) * 180) / Math.PI, bank: s.roll, at: [s.siteE, s.siteN] };
  }

  // How far a level view of the nose has turned round, degrees, + right; nothing while it points too steeply for that.
  static round(a, b) {
    const level = (v, up) => sub(v, scale(up, dot(v, up))), p = level(a.nose, a.up), q = level(b.nose, b.up);
    if (length(p) < 0.4 || length(q) < 0.4) return 0;
    const ang = angle(p, q);
    return dot(cross(p, q), b.up) < 0 ? ang : -ang;
  }

  standing(s, t, now, dt) {
    if (t.hang > 0.5 && s.tas < 8) {
      this.stand = this.stand || { secs: 0, round: 0, last: now };
      this.stand.secs += dt;
      this.stand.round += Coach.round(this.stand.last, now);
      this.stand.last = now;
      this.figure = null;   // whatever brought it here ended in a stand, and what comes next begins from it
      this.lead = { from: now, pitch: 0, round: 0 };
      return '';
    }
    const k = this.stand;
    if (!k || t.hang > 0.5) return '';
    this.stand = null;
    if (k.secs < 3) return '';
    const turned = Math.abs(k.round);
    return `Stood on the thrust for ${k.secs.toFixed(0)} s${turned > ROUND ? `, and ${times(turned) || 'once '}round on the spot` : turned > 60 ? `, and turned ${turned.toFixed(0)}° on the spot` : ''}`;
  }

  rolling(t, now, dt) {
    if (this.figure || t.attack > 34) { this.roll = null; return ''; }
    const step = t.rollRate * dt;
    if (Math.abs(t.rollRate) > 40) {
      if (!this.roll || Math.sign(step) !== Math.sign(this.roll.deg || step)) this.roll = { deg: 0, secs: 0 };
      this.roll.deg += step;
      this.roll.secs += dt;
      return '';
    }
    const r = this.roll;
    this.roll = null;
    if (!r || Math.abs(r.deg) < ROUND) return '';
    const n = times(Math.abs(r.deg));
    return `${n ? `${n[0].toUpperCase()}${n.slice(1)}rolls` : 'A roll'} in ${one(r.secs)} s`;
  }

  // Right round on the wing, nose over tail: how high it was and how long it took. Past the stall it is something else.
  looping(t, now, dt) {
    if (this.figure) { this.loop = null; return ''; }
    if (Math.abs(t.pitchRate) > 4) {
      if (!this.loop || Math.sign(t.pitchRate) !== Math.sign(this.loop.deg || t.pitchRate)) this.loop = { deg: 0, secs: 0, low: now.alt, high: now.alt };
      const k = this.loop;
      k.deg += t.pitchRate * dt;
      k.secs += dt;
      k.low = Math.min(k.low, now.alt);
      k.high = Math.max(k.high, now.alt);
      return '';
    }
    const k = this.loop;
    this.loop = null;
    if (!k || Math.abs(k.deg) < ROUND) return '';
    const n = times(Math.abs(k.deg)), what = k.deg < 0 ? 'loops from outside' : 'loops';
    return `${n ? `${n[0].toUpperCase()}${n.slice(1)}${what}` : k.deg < 0 ? 'A loop from outside' : 'A loop'}: ${(k.high - k.low).toFixed(0)} m high, in ${k.secs.toFixed(0)} s`;
  }

  past(s, t, now, dt) {
    let k = this.figure;
    if (!k) {
      if (t.attack < STALL || s.tas < 12 || !this.lead) return '';
      const { from, pitch, round } = this.lead;   // this frame's turning in it already
      k = this.figure = { from, pitch, round, most: 0, held: 0, bank: 0, slowest: 1e9, tail: 0, sink: 0, wide: 0, noseBack: 0, last: now };
      this.calm = 0;
    } else k.pitch += t.pitchRate * dt;
    k.most = Math.max(k.most, t.attack);
    if (t.attack > 70) k.held += dt;
    k.round += Coach.round(k.last, now);
    k.last = now;
    if (Math.abs(t.yawRate) > 10) k.bank = Math.max(k.bank, Math.min(180, Math.abs(now.bank)));
    k.slowest = Math.min(k.slowest, s.tas);
    if (now.upNose > 45 && s.vs < -4 && t.attack > 145) k.tail = Math.max(k.tail, s.tas);
    k.sink = Math.max(k.sink, -s.vs);
    k.wide = Math.max(k.wide, Math.hypot(now.at[0] - k.from.at[0], now.at[1] - k.from.at[1]));
    if (!k.noseBack && angle(now.nose, scale(k.from.way, -1)) < 30) k.noseBack = now.t - k.from.t;
    this.calm = t.attack < FLYING && s.tas > 12 && Math.hypot(t.pitchRate, t.yawRate) < STILL ? this.calm + dt : 0;
    if (this.calm < ENOUGH) return '';
    this.figure = this.lead = null;
    this.calm = 0;
    return this.name(k, now);
  }

  name(k, now) {
    const secs = now.t - k.from.t - ENOUGH, turned = Math.abs(k.round), over = Math.abs(k.pitch), bent = angle(k.from.way, now.way), lost = k.from.alt - now.alt;
    const height = lost > 60 ? `, for ${lost.toFixed(0)} m of height` : '';
    if (k.tail > 4) return `A tail slide: back down on its tail at ${k.tail.toFixed(0)} m/s${height}`;
    const through = k.most > 145;
    if (through && over > THROUGH && turned < THROUGH) return `${over > THROUGH + 360 ? `${times(over)[0].toUpperCase()}${times(over).slice(1)}somersaults` : 'A somersault'}, right over the tail, in ${one(secs)} s${height}`;
    if (turned > ROUND && k.sink > 18 && lost > 150) return `A flat spin: ${one(turned / 360)} turns${height}`;
    if (through && turned > THROUGH && k.bank < 50) return `${times(turned) ? `${times(turned)[0].toUpperCase()}${times(turned).slice(1)}times` : 'Once'} right round the horizon in ${one(secs)} s${height}`;
    if (bent > 120) return `Back the way you came: ${k.noseBack ? `the nose round in ${one(k.noseBack)} s, and ` : ''}the craft inside ${k.wide.toFixed(0)} m`;
    if (k.most > 65 && over < 70 && turned < 70) return `A ${k.most.toFixed(0)}° cobra${k.held > 0.4 ? `, held for ${one(k.held)} s` : ''}: ${k.from.tas.toFixed(0)} to ${k.slowest.toFixed(0)} m/s`;
    if (k.most > 65) return `Past the stall: ${k.most.toFixed(0)}° of attack, the way turned by ${bent.toFixed(0)}° in ${one(secs)} s`;
    return '';
  }
}
