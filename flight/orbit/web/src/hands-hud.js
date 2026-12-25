// hands-hud.js — free hands on the page, without a browser (orbit_tv.h, oc_hands): whether a person's hands are free, a
// fighter's, or calm; the words for what the stick does now; and how the view shakes where the wing begins to let go.
// hands-view.js has the switch. And the eye that flies with them: behind the craft along the way it goes, up, down and over the
// top, so that a loop is seen as the pilot flies it and no angle makes the picture jump. MIT.

import { AUTO } from './core.js';
import { add, cross, dot, length, scale, sub, unit } from './frames.js';
import { climbsAway, coach } from './hud.js';

export const HANDS = { core: 0, free: 1, calm: 2 };   // orbit_tv.h's OC_HANDS_*: the core's own, which nobody asked for; and the page's two, its calm the core's easy

// ---- the switch ---------------------------------------------------------------------------------------------

export const KEPT = 'runway-to-ring.hands';   // where the browser keeps it

// Free, unless the address says otherwise (?hands=calm), or the pilot did, here, before; but calm on a phone until it is asked
// for: a thumb on glass is no stick, and has no keys to let go of.
export function wantedHands(query, kept, touch = false) {
  const asked = (new URLSearchParams(query || '').get('hands') || '').toLowerCase();
  const said = ['free', 'calm'].includes(asked) ? asked : ['free', 'calm'].includes(kept) ? kept : touch ? 'calm' : 'free';
  return HANDS[said];
}

// The hands a flight is given: the pilot's choice; but the challenge that glides home on a dry tank is a landing from first to
// last, its marks set with calm ones, and begins with them. asked: they have said since it began what they want in it.
export const handsFor = (want, challenge, asked = false) => (challenge === 'glide' && !asked ? HANDS.calm : want);

export const SWITCHED = {
  [HANDS.free]: 'Free hands: loops, rolls, stalls, all of it',
  [HANDS.calm]: 'Calm hands: the stick moves a pitch and a bank that are held; no loops, no rolls, no stall',
};

// ---- the words ----------------------------------------------------------------------------------------------

export const LETS_GO = 0.12, GONE = 0.35;   // of the shake: the wing is letting go; and of how far the craft flies on its wing: under this it has

const byHand = (s) => Math.round(s.auto) === AUTO.off && !(s.crashed > 0);

// The wing is on its way out, or gone: 'going', 'gone', or ''. Only with speed enough for there to be a wing to speak of.
export function stall(t, s) {
  if (!(t.free > 0.5) || !byHand(s) || s.onGround > 0.5) return '';
  if (t.wing < GONE) return 'gone';
  return t.shake > LETS_GO ? 'going' : '';
}

// The coach's hints are for the way up from the runway and down to it. Low over Dallas, twenty-six kilometres off, they came and
// went with every metre up and down: wheels down, fly it, wheels down.
const AT_FIELD_M = 9000;
const atField = (s) => !(Math.hypot(s.siteE, s.siteN) > AT_FIELD_M);

// The status line and its hint while free hands have the craft, or keep calm for a landing; null for the flight's own.
// home: the crew, asked, would fly it home from here.
export function handsStatus(t, s, hands, { touch = false, home = false } = {}) {
  if (Math.round(t.hands) !== HANDS.free || !byHand(s) || t.on > 0.5 || t.back > 0.5) return null;
  const near = coach(s, hands, touch);
  if (!(t.free > 0.5)) {
    if (s.onGround > 0.5 || !(s.gear > 0.5) || s.alt > 5000 || s.airLaw < 0.5) return null;   // on the runway, at the Ring, in space: the flight's own words
    return { line: 'HAND · CALM WHILE THE WHEELS ARE DOWN', hint: climbsAway(s, hands) ? `${touch ? 'GEAR' : 'G'}: wheels up, and the stick is free` : near };
  }
  const past = stall(t, s), open = hands && hands.throttle > 0.25;
  if (past === 'gone') {
    return s.tas < 45 && open
      ? { line: 'HAND · FREE · ON THE DRIVE ALONE', hint: touch ? 'stick: swings the nose · let go: it holds it' : 'W S: swing the nose · Q E: turn it · let go: it holds' }
      : { line: 'HAND · FREE · THE WING HAS LET GO', hint: open ? 'the drive turns it now · let go and it flies again' : `let go: the nose falls, and it flies again · ${touch ? 'THR' : '='}: power` };
  }
  if (past === 'going') return { line: 'HAND · FREE · THE WING IS LETTING GO', hint: touch ? 'ease the stick, or go on through' : 'ease off S, or go on through' };
  const how = touch ? 'back: a loop · side: roll · let go: it holds' : 'S: pull, right round · A D: roll · Q E: rudder · let go: it holds';   // a phone's in one line
  return { line: 'HAND · FREE', hint: near && s.alt < 700 && atField(s) ? near : home && !touch ? `${how} · Space: the crew flies home` : how };
}

// What the page says as free hands take the craft or the wing goes, or '' for nothing. was, now: { free, past }.
export function handsSay(was, now, touch = false) {
  if (!was.free && now.free) return touch ? 'The stick is free' : 'The stick is free: hold S for a loop, D for a roll';
  return '';
}

// ---- the shake ----------------------------------------------------------------------------------------------

// The buffet, as the eye has it: how far the picture is off, in radians across and up, at the time t of the flight, for this
// much shake. A function of the flight's time alone, so that a flight looked at again shakes the same.
export const SHAKES = 0.0075;   // rad at the most
export function buffet(t, k) {
  if (!(k > 0.01)) return [0, 0];
  const a = Math.sin(t * 71.3) * 0.6 + Math.sin(t * 113.9 + 1.7) * 0.4, b = Math.sin(t * 83.7 + 0.6) * 0.55 + Math.sin(t * 131.1 + 2.9) * 0.45;
  return [a * 0.6 * k * SHAKES, b * k * SHAKES];
}

// ---- the eye behind it --------------------------------------------------------------------------------------

const turn = (v, axis, by) => add(add(scale(v, Math.cos(by)), scale(cross(axis, v), Math.sin(by))), scale(axis, dot(axis, v) * (1 - Math.cos(by))));   // about a unit axis
const between = (a, b) => Math.atan2(length(cross(a, b)), dot(a, b));

export const FOLLOWS = 0.22, RIGHTS = 1.7, RIGHTS_MOST = 2.4, STEADY = 0.1;   // s: how far behind the way it looks; 1/s and rad/s: how it rights itself; rad/s: slower than this the way goes straight on

// Where the chase camera looks and what is up in its picture. It looks along the way the craft goes, and is carried with it: over
// the top of a loop upside down, the craft all the while the same way up in the picture. It rights itself as a rider's head
// does: always while it leans by less than a right angle; from upside down, as soon as the craft is the right way up or its
// way has stopped bending. So a loop turns the world right round, once, and nothing in the picture jumps.
export class Chase {
  constructor() { this.dir = null; this.up = null; this.was = null; this.bends = 0; this.side = 1; }

  clear() { this.dir = this.up = this.was = null; this.bends = 0; }

  // to: the way it goes, a unit vector; skin: the craft's own up; up: the world's; dt: s. heading, level: where it starts from.
  step(to, skin, up, dt, heading) {
    if (!this.dir) { this.dir = unit(heading); this.up = unit(sub(up, scale(this.dir, dot(up, this.dir)))); this.was = to; }
    const bent = dt > 0 ? between(this.was, to) / dt : 0;
    this.was = to;
    this.bends += (bent - this.bends) * (1 - Math.exp(-dt / 0.3));
    // toward the way, by the shorter side, and what is up carried with it
    const off = between(this.dir, to);
    if (off > 1e-6) {
      const axis = off > 3.1 ? this.up : unit(cross(this.dir, to)), by = off * (1 - Math.exp(-dt / FOLLOWS));
      this.dir = unit(turn(this.dir, axis, by));
      this.up = turn(this.up, axis, by);
    }
    this.up = unit(sub(this.up, scale(this.dir, dot(this.up, this.dir))));
    // and upright again
    const flat = sub(up, scale(this.dir, dot(up, this.dir))), much = length(flat);
    if (much > 0.05) {
      const w = scale(flat, 1 / much), lean = Math.atan2(dot(cross(this.up, w), this.dir), dot(this.up, w)), far = Math.abs(lean);
      if (far < 2.9) this.side = Math.sign(lean) || 1;   // nearly upside down either way will do: the one it has begun
      if (far < Math.PI / 2 || dot(skin, up) > 0.2 || this.bends < STEADY) {
        const by = Math.min(far, Math.min(RIGHTS * far, RIGHTS_MOST) * much * dt);
        this.up = unit(turn(this.up, this.dir, by * (far < 2.9 ? Math.sign(lean) || 1 : this.side)));
      }
    }
    return this;
  }

  // Whether it stands where the page's own camera would, level behind this heading, near enough to be given back.
  level(heading, up) { return !this.dir || (between(this.dir, heading) < 0.01 && dot(this.up, up) > 0.9999); }

  // The eye and what it looks at, for a craft at P: turned about it and raised as the hand has dragged it.
  eye(P, { az, el, dist }) {
    const side = cross(this.dir, this.up), dir = add(scale(this.dir, Math.cos(az)), scale(side, Math.sin(az)));
    return { eye: add(P, add(scale(dir, -Math.cos(el) * dist), scale(this.up, Math.sin(el) * dist))), target: add(P, scale(this.up, 2.5)), up: this.up };
  }
}
