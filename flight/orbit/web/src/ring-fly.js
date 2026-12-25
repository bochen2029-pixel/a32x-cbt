// ring-fly.js — flying by hand inside the Ring: where the eye stands, which way the craft is going, what the page says of it, and
// the throttle that comes back to its middle in the deck's hold. Over the wheel's floor up is the way to its axis, and nothing is
// said against the Earth, whose up goes round the craft every 142 s there: seen by that, as it was, the floor lay tilted or
// overhead most of the time, a bank read as anything, and off the deck's hold nothing told the height. Without a browser but for
// RingFly's few lines; ring-air.js and deck-view.js use it. MIT.

import { aboutTheDeck, byHand } from './autoland-hud.js';
import { AUTO, RING, SAS } from './core.js';
import { WITHIN_M } from './deck-hud.js';
import { between } from './eye.js';
import { add, cross, dot, length, scale, sub, unit } from './frames.js';
import { fixed, fmtDistance } from './hud.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

// The floor under a site-frame point: up is the way to the axis; spin the way the floor moves; axis the Ring's own; h metres over the
// floor, c along the axis from the wheel's plane. s: the core's readouts.
export function floorOf(s, P) {
  const axis = [s.ringAxE, s.ringAxN, s.ringAxU], rel = sub(P, [s.ringE, s.ringN, s.ringU]), c = dot(rel, axis);
  const out = sub(rel, scale(axis, c)), rho = length(out), up = rho > 1 ? scale(out, -1 / rho) : [0, 0, 1];
  return { axis, up, spin: unit(cross(up, axis)), c, h: RING.floor - rho };
}
// a vector's parts along the floor's own ways, and back
const parts = (f, v) => [dot(v, f.spin), dot(v, f.axis), dot(v, f.up)];
const whole = (f, [a, b, c]) => add(add(scale(f.spin, a), scale(f.axis, b)), scale(f.up, c));

// Over the floor and between the rim walls, up to their tops.
export const inBand = (f) => Math.abs(f.c) < RING.width / 2 + 5 && f.h > -5 && f.h < RING.floor - RING.rim;

// Whether a person is flying inside the Ring: in the deck's hold or on the deck as the page has always had it there, and in the
// open world anywhere in the band, whichever of its laws the craft flies by. d: the deck's readouts; ra: the Ring's air's.
export function flownInside(s, d, ra, f, held = false) {
  if (Math.round(s.auto) !== AUTO.off || s.crashed > 0 || held) return false;
  return d.onDeck > 0.5 || (Math.round(s.sas) === SAS.deck && s.ringRange < WITHIN_M) || (ra.open > 0.5 && inBand(f));
}
// On the wheels or the wings there, or adrift over the floor: everything but the deck's hold, which has its own words.
export const ownWay = (s, d) => Math.round(s.sas) !== SAS.deck || (d.onDeck > 0.5 && Math.hypot(d.along, d.across) > 3);

// The nose's heading over the floor, rad from the way the floor moves toward the axis's; the last one while it points up or down.
export function headingOver(f, nose, last = 0) {
  const [a, b] = parts(f, nose);
  return Math.hypot(a, b) > 0.2 ? Math.atan2(b, a) : last;
}

// The eye behind the nose and over it, its up the floor's, turned round the craft by the drag (look). It stays over the floor and
// between the walls, over their terraces.
const EYE = { out: 1.3, least: 30, rise: 6, over: 2.5, floor: 2, wall: 34, terraces: { from: 434, wide: 12, tall: 8, n: 3 } };
export function floorEye(s, P, heading, look) {
  const f = floorOf(s, P), ahead = add(scale(f.spin, Math.cos(heading)), scale(f.axis, Math.sin(heading)));
  const dir = add(scale(ahead, Math.cos(look.az)), scale(cross(ahead, f.up), Math.sin(look.az))), dist = Math.max(EYE.least, look.dist * EYE.out);
  let eye = add(P, add(scale(dir, -dist * Math.cos(look.el)), scale(f.up, dist * Math.sin(look.el) + EYE.rise)));
  if (inBand(f)) {
    const e = floorOf(s, eye), side = Math.abs(e.c), most = RING.width / 2 - EYE.wall, T = EYE.terraces;
    if (e.h < RING.floor - RING.rim && side > most) eye = sub(eye, scale(e.axis, Math.sign(e.c) * (side - most)));
    const step = clamp(Math.ceil((Math.min(side, most) - T.from) / T.wide), 0, T.n) * T.tall;
    if (e.h < step + EYE.floor) eye = add(eye, scale(e.up, step + EYE.floor - e.h));
  }
  return { eye, target: add(P, scale(f.up, EYE.over)), up: f.up };
}

// The craft's velocity over the floor, site axes, from the deck's readouts.
export const goingOver = (f, d) => whole(f, [d.along, d.across, d.vertical]);

// In the deck's hold the throttle climbs and sinks and its middle holds the height (deck.cpp, deckPilot). A real lever stands where it
// is put; a key let go, and a thumb lifted from the screen's, asks for nothing more, as the stick does. (Found with the keys: = held a
// second to lift off left the lever at its top, and the craft climbed at 8 m/s until it was out of the Ring.) On an approach
// flown by hand the lever sets the sink, and stays. Returns whether it moved it.
export const MIDDLE = 0.5, SPRING = 2.5;   // of the lever's travel a second
export function leverBack(input, dt, { onDeck = false, approach = false } = {}) {
  const h = input.hands, off = MIDDLE - h.throttle;
  if (off === 0 || approach || input.throttleHeld || input.throttleBy === 'lever') return false;
  if (!(input.throttleBy === 'keys' || input.throttleBy === 'screen' || (onDeck && off > 0))) return false;   // set by something else, it means it; on the deck, under its middle, it asks nothing
  h.throttle = Math.abs(off) <= SPRING * dt ? MIDDLE : h.throttle + Math.sign(off) * SPRING * dt;
  input.throttleWas = h.throttle;   // not another hand's
  return true;
}

// ---- the words ----------------------------------------------------------------------------------------------------

// What the wing needs in the open Ring's air, m/s against the spin, where the craft is light: measured (README, "The open Ring, and its
// air"): it leaves the floor by about 100 with its nose at 6 degrees, and over some 75 it carries itself.
export const WING_MS = 75, LIFT_NOSE_MS = 80;
// The height it does well to stay under: the air is whole to 30 m, half gone by 38, and ends at 50.
export const THIN_M = 36;

const sign = (v, digits = 1) => { const t = fixed(v, digits); return t.startsWith('-') ? t : `+${t}`; };

// The readouts over the floor, for a craft on its wheels, its wings or adrift there.
export function floorLines(s, d, ra, narrow = false) {
  if (d.onDeck > 0.5) return [];   // the deck's own lines have it (deck-hud.js)
  const speed = Math.hypot(d.along, d.across), way = speed < 1 ? '' : d.along < 0 ? 'against the spin' : 'with the spin';
  if (narrow) return [`FLOOR ${d.height.toFixed(0)} m  ${sign(d.vertical)}  ${speed.toFixed(0)} m/s`, `P ${sign(ra.pitch, 0)}  B ${sign(ra.bank, 0)} over it`];
  const lines = [
    `FLOOR ${d.height.toFixed(1).padStart(5)} m under it   ${sign(d.vertical)} m/s   ${speed.toFixed(0)} m/s ${way}   ${Math.abs(d.c).toFixed(0)} m from the middle`,
    `      pitch ${sign(ra.pitch)}°  bank ${sign(ra.bank)}° over the floor   ${ra.inside > 0.5 ? `the air ${(ra.sigma * 100).toFixed(0)} %` : 'no air here'}`,
  ];
  if (ra.wind > 0) lines.push(`      wind ${Math.hypot(ra.windAlong, ra.windAcross).toFixed(0)} m/s`);
  return lines;
}

// The status line there, and what a pilot does next, one thing at a time. null where the deck's hold or thrust vectoring has the words.
export function floorStatus(s, d, ra, { touch = false } = {}) {
  const speed = Math.hypot(d.along, d.across), against = -d.along, hold = touch ? 'HOLD' : '6';
  if (d.onDeck > 0.5) {
    const hint = against < -5 ? 'the floor runs with you and holds you down: turn against the spin to fly'
      : s.throttle < 0.02 ? (touch ? 'BRAKES: slow down' : 'B: brakes · Q E: steer')
        : against < LIFT_NOSE_MS ? (touch ? `at ${LIFT_NOSE_MS} m/s, pull the stick back` : `Q E: steer · at ${LIFT_NOSE_MS} m/s, S lifts the nose`)
          : touch ? 'pull the stick back: lift the nose' : 'hold S: lift the nose';
    return { line: `HAND · ON ITS WHEELS · ${speed.toFixed(0)} m/s along the Ring's floor`, hint };
  }
  if (ra.inside > 0.5 && s.airLaw > 0.5) {
    const hint = against < WING_MS ? (touch ? 'THR up: the wing needs 75 m/s against the spin' : `= : the wing needs ${WING_MS} m/s against the spin`)
      : d.height < 10 && d.vertical < -1 ? (touch ? 'pull the stick back' : 'S: nose up')
        : d.height > THIN_M ? (touch ? 'stick up: lower, the air ends at 50 m' : 'W: lower, the air ends at 50 m')
          : touch ? `the stick banks and noses · ${hold}: the hover takes it, and stops` : `A D bank · W S nose · ${hold}: the hover takes it, and stops`;
    return { line: `HAND · ON THE WINGS IN THE RING · ${d.height.toFixed(0)} m over the floor · ${speed.toFixed(0)} m/s`, hint };
  }
  return { line: `HAND · INSIDE THE RING · ${fmtDistance(d.height)} over the floor · ${sign(d.vertical)} m/s`, hint: touch ? 'HOLD, to the deck: it stops, and hovers over the floor' : `${hold}: the deck hold stops it, and hovers over the floor` };
}

// Whether the guard, which had the craft, has just given it back in the deck's hold, which the pilot was not in. was, now: { flown, sas }.
export const leftHovering = (was, now, s) => was.flown && !now.flown && now.sas === SAS.deck && was.sas !== SAS.deck && Math.round(s.auto) === AUTO.off && !(s.crashed > 0);

// ---- on the page --------------------------------------------------------------------------------------------------

const GLIDE_S = 1.6;   // the eye going over from where it was

export class RingFly {
  constructor() { this.was = { flown: false, sas: 0 }; this.on = false; this.share = 1; this.heading = 0; this.from = null; this.last = null; this.f = null; }

  // The eye, where a person flies inside the Ring and looks from behind: gone over to from wherever it stood, and back to base after.
  pose(ctx, base, axes, P) {
    const { s, core } = ctx, d = core.deck, ra = core.ringAir, f = this.f = floorOf(s, P);
    const on = Boolean(d) && flownInside(s, d, ra, f, core.dock && core.dock.docked > 0.5);
    this.heading = headingOver(f, axes.fwd, this.heading);
    const chase = ctx.VIEWS[ctx.state.view] === 'chase';
    if (on !== this.on) {   // from the picture as it was, held in the floor's ways so that it goes on with the craft
      this.on = on;
      this.from = chase && !ctx.state.cut && this.last && ctx.now - this.last.at < 500 && length(sub(this.last.place, [f.h, f.c, 0])) < 200 ? this.last : null;
      this.share = this.from ? 0 : 1;
    }
    this.share = Math.min(1, this.share + ctx.dt / GLIDE_S);
    if (!chase || (!on && this.share >= 1)) return null;
    const to = on ? floorEye(s, P, this.heading, ctx.input.look) : base;
    if (this.share >= 1 || !this.from) return to;
    const eye = add(P, whole(f, this.from.eye));
    return between({ eye, target: add(eye, whole(f, this.from.way)), up: whole(f, this.from.up) }, to, smooth(this.share));
  }

  // Each frame, the picture made: where the eye stood and looked, for the next going over; and the lever let go.
  update(ctx) {
    const { s, core, input } = ctx, d = core.deck, f = this.f;
    if (f && ctx.cam && ctx.VIEWS[ctx.state.view] === 'chase') {
      const e = ctx.camera.matrixWorld.elements, site = (x, y, z) => [x, -z, y];   // three.js's axes to the site's
      this.last = { at: ctx.now, place: [f.h, f.c, 0], eye: parts(f, sub(ctx.cam, ctx.P)), way: parts(f, scale(site(-e[8], -e[9], -e[10]), 100)), up: parts(f, site(e[4], e[5], e[6])) };
    }
    // the guard has stopped the craft over the floor and left it in the deck's hold, off whatever it was in: the lever, wherever that
    // left it, to its middle, or the hold would climb or sink by it at once (ring_guard.cpp, leaveIn)
    const flown = Boolean(core.guard) && core.guard.flying > 0.5, sas = Math.round(s.sas);
    if (leftHovering(this.was, { flown, sas }, s)) {
      input.hands.throttle = MIDDLE;
      ctx.say('The guard has stopped it, and it hovers: yours, in the deck hold');
    }
    this.was = { flown, sas };
    if (this.on && d && Math.round(s.sas) === SAS.deck) {
      const al = core.autoland, approach = Boolean(al) && byHand(s, al) && !aboutTheDeck(s, al);
      leverBack(input, ctx.dt, { onDeck: d.onDeck > 0.5, approach });
    }
  }

  // Which way the craft is going, for the page's marker: over the floor, inside the Ring.
  going(ctx) { return this.f && ctx.core.deck && (this.on || (ctx.core.ringAir.open > 0.5 && inBand(this.f))) ? goingOver(this.f, ctx.core.deck) : null; }

  // The words, where they are this flight's: not the deck hold's, not a mode's of its own (tv-hud.js).
  words(ctx) { return this.on && ownWay(ctx.s, ctx.core.deck) && !(ctx.core.tv && ctx.core.tv.on > 0.5); }
  hud(ctx) { return this.words(ctx) ? floorLines(ctx.s, ctx.core.deck, ctx.core.ringAir, window.innerWidth < 560) : []; }
  status(ctx, touch) { return this.words(ctx) ? floorStatus(ctx.s, ctx.core.deck, ctx.core.ringAir, { touch }) : null; }
}

// Leaving the deck's hold over the floor for another of the craft's holds: the throttle where the drive stands now, not the lever's
// middle, which would be half of a drive that could lift the craft twice over. True where it did it.
export function leverForWings(s, d, hands) {
  if (Math.round(s.auto) !== AUTO.off || Math.round(s.sas) !== SAS.deck || d.onDeck > 0.5 || !(s.ringRange < WITHIN_M)) return false;
  hands.throttle = s.throttle;
  return true;
}
