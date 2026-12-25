// The flight told to the flight deck, each frame: which pad is the craft's and whether it is on its way there or down, where the
// craft is and what its drive throws on the plating, the masts shaken by the blast, the gratings heated by it and cooling. All of
// it from the core's readouts and the flight's own clock; what has to be carried from one frame to the next (a flood coming up,
// a grating cooling) goes by that clock too, and is put straight where the clock has jumped. MIT.

import * as THREE from 'three';
import { AUTO, SAS } from './core.js';
import { DECK_PH, WITHIN_M } from './deck-hud.js';
import { RE } from './frames.js';
import { crewClock, dayCrew, longest, padCrew } from './ring-deck-crew.js';
import { POOL } from './ring-deck-light.js';
import { MIRROR_LAYER } from './ring-deck-mirror.js';
import { HALF_C, LIGHT, MAST, MASTS, PADS, inRing, onDeck } from './ring-deck-plan.js';
import { deckOver } from './ring-deck-sun.js';
import { ringAxes } from './ring-view.js';

const D2R = Math.PI / 180;
const DUCT = [-17.6, 0.15, 1.3];                 // the drive's two ducts, the craft's frame: forward, up, right (deck-view.js's)
const FIRE = [0.5, 0.68, 1.0];                   // its light's colour
const FIRE_M2 = 260;                             // and strength at full thrust, m2 (chosen: over a white wall in the Sun's from 14 m)
const COOL_S = 26;                               // s: a grating's heat falls to a third
const toward = (v, to, dt, s) => to + (v - to) * Math.exp(-dt / s);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Which pad is the craft's now, and what it is to it: { pad, looked: 0 or 1, down }. auto and sas the core's, d the deck's readouts, al the autoland's.
export function yoursNow(s, d, al) {
  const auto = Math.round(s.auto), landing = auto === AUTO.deck || auto === AUTO.autoland, near = s.ringRange < WITHIN_M;
  const pad = Math.round(auto === AUTO.autoland && al && al.pad >= 0 ? al.pad : d.pad), down = d.onDeck > 0.5;
  const looked = s.crashed === 0 && pad >= 0 && pad < PADS.length && near && (down || (landing && Math.round(d.phase) !== DECK_PH.transfer) || auto === AUTO.takeoff || (auto === AUTO.off && Math.round(s.sas) === SAS.deck));
  return { pad: looked ? pad : -1, looked: looked ? 1 : 0, down: down && looked ? 1 : 0 };
}

export const deckView = {
  name: 'flightDeck',

  init() {
    this.craft = { at: new THREE.Vector3(), nose: new THREE.Vector3(), wing: new THREE.Vector3() };
    this.earth = new THREE.Vector3();
    this.t = null;
    this.floods = PADS.map(() => 0.3);
    this.hot = [0, 0];
    this.pad = -1;
    this.looked = 0;
    this.down = 0;
    this.work = 0;                              // s into the pad crew's work (ring-deck-crew.js)
    this.last = { s: 0, c: 0, heading: 0 };     // where the craft they worked about stood
  },

  update(ctx) {
    const deck = ctx.ring.deck;
    if (!deck) return;
    const s = ctx.s, d = ctx.core.deck, A = ringAxes(s), R = [s.ringE, s.ringN, s.ringU], dt = this.t === null ? 0 : s.t - this.t, jumped = this.t === null || dt < 0 || dt > 4;
    this.t = s.t;
    const into = (v, out) => out.set(v[0] * A.x[0] + v[1] * A.x[1] + v[2] * A.x[2], v[0] * A.y[0] + v[1] * A.y[1] + v[2] * A.y[2], v[0] * A.z[0] + v[1] * A.z[1] + v[2] * A.z[2]);
    const c = this.craft, up = ctx.axes.down.map((x) => -x);
    into([ctx.P[0] - R[0], ctx.P[1] - R[1], ctx.P[2] - R[2]], c.at);
    into(ctx.axes.fwd, c.nose);
    into(ctx.axes.right, c.wing);
    into([-R[0], -R[1], -RE - R[2]], this.earth).normalize();
    deck.update({ sun: ctx.ring.sunLocal, earth: this.earth, daylight: ctx.ring.daylight, t: s.t });

    const mine = yoursNow(s, d, ctx.core.autoland), near = c.at.length() < 12000;
    if (mine.pad >= 0) this.pad = mine.pad;
    const lived = jumped ? 1e9 : dt;
    this.looked = toward(this.looked, mine.looked, lived, 1.2);
    this.down = toward(this.down, mine.down, lived, 1.6);
    for (let k = 0; k < PADS.length; k++) this.floods[k] = toward(this.floods[k], k === mine.pad ? 1 : 0.24, lived, 1.8);

    // the drive's fire: two lights along the plumes, where the swivel has them, and what comes back off the plating
    const [sc, cc, h] = onDeck(c.at.toArray()), thrust = s.throttle, nz = d.nozzle * D2R, fire = [];
    let strike = 0, along = 0;
    if (near && h < 260 && thrust > 0.01) {
      const wing = c.wing, roof = into(up, new THREE.Vector3()), mouth = c.at.clone().addScaledVector(c.nose, DUCT[0]).addScaledVector(roof, DUCT[1]), way = c.nose.clone().multiplyScalar(-Math.cos(nz)).addScaledVector(roof, -Math.sin(nz));
      const flicker = 1 + 0.05 * Math.sin(s.t * 61) + 0.04 * Math.sin(s.t * 97 + 1), P = FIRE_M2 * thrust * flicker, reach = 3 + 5 * thrust;
      for (const e of [-1, 1]) { const at = mouth.clone().addScaledVector(wing, e * DUCT[2]).addScaledVector(way, reach); const q = onDeck(at.toArray()); if (q[2] < 0.7) at.addScaledVector(new THREE.Vector3(-at.x, 0, -at.z).normalize(), 0.7 - q[2]); fire.push({ at, size: 1.6, light: FIRE.map((x) => x * P * 0.5) }); }
      const m = onDeck(mouth.toArray()), down = Math.max(0, way.dot(new THREE.Vector3(-mouth.x, 0, -mouth.z).normalize()) * -1);
      strike = thrust * down * smooth(75, 6, m[2]);
      along = m[0];
    }

    // the masts, shaken: each pair in its own time, harder the nearer the blast
    const shake = 0.75 * strike * (mine.pad >= 0 ? 1 : 0), w = s.t * 2 * Math.PI, sway = [shake * Math.sin(w * 0.62) + 0.4 * shake * Math.sin(w * 1.71), 0.8 * shake * Math.sin(w * 0.55 + 1.1), shake * Math.sin(w * 0.58 + 2.0) + 0.35 * shake * Math.sin(w * 1.83 + 0.7), 0.8 * shake * Math.sin(w * 0.66 + 0.4)];

    // the gratings of the pad the craft is over: hot while the jets are on them
    const pad = mine.pad >= 0 ? PADS[mine.pad] : 0;
    for (const i of [0, 1]) {
      const on = mine.pad >= 0 ? strike * Math.exp(-(((along - pad - (i ? -17.6 : 17.6)) / 9) ** 2)) * Math.exp(-((cc / 9) ** 2)) : 0;
      if (jumped) this.hot[i] = mine.down && s.t - d.tdT < 200 ? Math.exp(-(s.t - d.tdT) / COOL_S) * (Math.sign(-c.nose.dot(new THREE.Vector3(Math.cos(Math.PI / 6), 0, -Math.sin(Math.PI / 6)))) === (i ? -1 : 1) ? 1 : 0) : on;
      else this.hot[i] = Math.max(on, this.hot[i] * Math.exp(-dt / COOL_S));
      if (on > 0.05) this.hot[i] = Math.min(1, Math.max(this.hot[i], toward(this.hot[i], Math.min(1, on * 1.5), dt, 2.5)));
    }
    // the pad's crew: in when the drive is out, clear when it is lit
    const lit = thrust > 0.03, stood = mine.down ? s.t - d.tdT : 0;
    if (mine.down) this.last = { s: d.sectorS, c: d.c, heading: d.heading * D2R };
    this.work = jumped ? (mine.down && !lit ? Math.min(stood, longest() + 30) : 0) : crewClock(this.work, dt, { down: mine.down > 0, lit });
    const day = dayCrew(s.t, mine.pad), crew = this.pad >= 0 ? padCrew(this.pad, this.work, this.last, lit) : { people: [], trucks: [] };
    const people = [...crew.people, ...day.people], trucks = [...crew.trucks, ...day.trucks];
    for (let k = 0; k < PADS.length; k++) if (k !== this.pad) { const w = padCrew(k, 0, { s: PADS[k], c: 0, heading: 0 }); trucks.push(w.trucks[0], w.trucks[1]); people.push(w.people[1], w.people[2], w.people[7]); }   // the other pads' own, waiting

    const grate = this.hot[0] > this.hot[1] ? 0 : 1, steam = [pad + (grate ? -17.6 : 17.6), 0, mine.pad >= 0 ? Math.max(this.hot[0], this.hot[1]) * (1 - Math.min(1, 4 * strike)) : 0];
    deck.setFlight({ strike: [along, cc, strike], steam, crew: { people, trucks }, t: s.t, craft: near && h < 3000 && ctx.craft.group.visible !== false ? c : near ? c : null, yours: [this.pad, this.looked, this.down, mine.down ? s.t - d.tdT : 0], floods: this.floods, fire, hot: this.hot, sway });
    if (deck.mirror && ctx.craft.mesh?.layers.isEnabled(MIRROR_LAYER) === false) deck.mirror.mark(ctx.craft.group, [ctx.craft.contact]);   // the craft as it now is: a tier changed makes it anew
    deck.before(ctx.renderer);
    this.lightCraft(ctx, { near, h, sc, cc, c, open: deck.open, thrust, floods: this.floods, daylight: ctx.ring.daylight });
  },

  // What the deck does to the craft's own light (craft-skin.js): how much of the Sun gets in to it, the four floods it stands under, and what the lit
  // plating gives back from below. A flood's strength is what lays its pool on the plating (ring-deck-light.js), in the scene's own units.
  lightCraft(ctx, { near, h, sc, cc, c, open, thrust, floods, daylight }) {
    const craft = ctx.craft, u = craft.uniforms, over = near && h < 420 && h > -5 && Math.abs(cc) < HALF_C && (open || Math.abs(sc) < 752);
    if (!u || !u.uSunIn) return;
    const sun = ctx.ring.sunLocal, inside = over ? deckOver(c.at.toArray(), sun.toArray(), open) : 1, up = new THREE.Vector3(-c.at.x, 0, -c.at.z).normalize(), sunUp = up.dot(sun);
    u.uSunIn.value = over ? inside * smooth(-0.04, 0.02, sunUp) : 1;
    // the reflected sky (main.js) is the one outside the wheel, the Sun's bare disc in it: between the walls the skin mirrors none of it
    const sky = over ? smooth(300, 420, h) : 1;
    for (const m of craft.materials) if (m.isMeshStandardMaterial) m.envMapIntensity = sky;
    const night = over ? 1 - 0.975 * smooth(0.02, 0.5, inside * daylight * smooth(-0.02, 0.12, sunUp)) : 0;
    if (over && h < 60) ctx.ring.deck.night = night;
    let pad = 0;
    for (let k = 1; k < PADS.length; k++) if (Math.abs(sc - PADS[k]) < Math.abs(sc - PADS[pad])) pad = k;
    const roof = new THREE.Vector3().crossVectors(c.wing, c.nose), mine = MASTS.filter((m) => m.pad === pad), d = new THREE.Vector3(), beam = Math.PI * POOL.on * (Math.hypot(MAST.headAlong, MAST.headAcross, MAST.tall) ** 3) / MAST.tall;
    const off = Math.hypot(sc - PADS[pad], cc), under = over ? night * floods[pad] * (1 - smooth(POOL.wide * 0.9, POOL.long * 1.15, off)) * (1 - smooth(MAST.tall - 6, MAST.tall + 9, h)) : 0;
    for (let i = 0; i < 4; i++) {
      const l = craft.lamps[2 + i];
      if (!l) break;
      d.set(...inRing(...mine[i].head)).sub(c.at);
      l.p.set(d.dot(c.nose), d.dot(roof), d.dot(c.wing));
      l.size = 1.6;
      l.colour.set(...LIGHT.pad).multiplyScalar(under * beam);
    }
    // from below: the pads' pool, the walls' lamps all night, the Sun off the plates by day
    const low = 1 - smooth(8, 110, h), pool = night * floods[pad] * (1 - smooth(30, 80, off)) * low, day = daylight * inside * Math.max(0, sunUp) * low;
    ctx.deckBounce = over ? [0, 1, 2].map((i) => 0.95 * pool * LIGHT.pad[i] + [0.13, 0.15, 0.19][i] + 0.6 * day * [1, 0.97, 0.92][i]) : null;
    void thrust;
  },
};
