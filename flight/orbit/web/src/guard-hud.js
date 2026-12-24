// guard-hud.js — the guard on the page, without a browser: orbit_guard.h's readouts and names, held equal to it by a test;
// whether it is on; its words; and the shape of its sign. The sign is a pair of hands about the mark of the way the craft
// goes: two arcs on the ground's side that close on each other as the seconds run out in which a pilot could still pull out
// first, meet when the guard takes the craft, and hold it there, open upward, while it flies. guard-view.js draws it. MIT.

import { AUTO } from './core.js';
import { fixed, fmtDistance } from './hud.js';

export const GUARD_OUT = ['on', 'flying', 'doing', 'silent', 'low', 'keep', 'left', 'close', 'wayE', 'wayN', 'wayU', 'load', 'saves', 'since', 'hopeless', 'off'];
export const GUARD_NO = { none: 0, crew: 1, ground: 2, deck: 3, high: 4, wreck: 5 };
export const GUARD_DO = { none: 0, roll: 1, pull: 2, stand: 3, flare: 4, ease: 5, glide: 6, brake: 7, away: 8, hover: 9 };
export const SHOW_S = 4;   // orbit_guard.h's OC_GUARD_SHOW_S: how long before it takes the craft the hands begin to close

// ---- the switch ---------------------------------------------------------------------------------------------

export const KEPT = 'runway-to-ring.guard';   // where the browser keeps it

// On, unless the address says otherwise (?guard=off), or the pilot did, here, before.
export function wanted(query, kept) {
  const asked = new URLSearchParams(query || '').get('guard');
  if (asked !== null) return !['off', '0', 'no', 'false'].includes(asked.toLowerCase());
  return kept !== 'off';
}

export const SWITCHED = {
  on: 'Guard on: it will not let you fly into the ground',
  off: 'Guard off: the ground is real now',
};

// ---- the words ----------------------------------------------------------------------------------------------

export function doingText(doing) {
  switch (Math.round(doing)) {
    case GUARD_DO.roll: return 'turning it upright';
    case GUARD_DO.pull: return 'pulling out';
    case GUARD_DO.stand: return 'standing it on the thrust';
    case GUARD_DO.flare: return 'letting it down softly';
    case GUARD_DO.ease: return 'clear: easing out of it';
    case GUARD_DO.glide: return 'gliding it down';
    case GUARD_DO.brake: return 'stopping it short';
    case GUARD_DO.away: return 'going round';
    case GUARD_DO.hover: return 'stopping it to a hover';
    default: return '';
  }
}

// What it keeps the craft off: near the Ring by orbit_dock.h's hits, over the Earth by orbit_guard.h's; '' for the ground, which goes without saying.
// wave: the great one is on its way, and what rises over the sea is it.
export function offText(off, wave = false) {
  if (wave && Math.round(off || 0) === 13) return 'the wave';
  return ['', 'the Ring\'s hull', 'the Ring\'s roof', 'a rim wall', 'a spoke', 'the hub', 'the port', 'the Ring\'s floor', 'a bulkhead', 'a radiator', 'the solar mast', 'a yoke', 'a tower', 'a hill'][Math.round(off || 0)] || '';
}
const nearRing = (g, s) => s.alt > 45000 && Math.round(g.doing) > 0;

const byHand = (s) => Math.round(s.auto) === AUTO.off && !(s.crashed > 0);

// It has the craft: from a person's hands, or for the crew they have just called, who has to wait.
const has = (g, s) => g.flying > 0.5 && !(s.crashed > 0);

// The readouts' line: on, off, or flying; nothing while a crew flies, or where there is no ground to fly into.
export function guardLines(g, s, narrow = false) {
  if (!byHand(s) && !has(g, s)) return [];
  const no = Math.round(g.silent);
  if (!(g.on > 0.5) && s.ringRange < 8000) return [narrow ? 'GUARD off' : 'GUARD off: the Ring is real'];
  if (!(g.on > 0.5)) return s.alt < 45000 ? [narrow ? 'GUARD off' : 'GUARD off: the ground is real'] : [];
  if (no === GUARD_NO.high || no === GUARD_NO.wreck) return [];
  if (g.flying > 0.5) return [`GUARD ${narrow ? 'FLIES' : `FLIES: ${doingText(g.doing)}`}  ${fixed(g.load, 1)} g`];
  const near = no === GUARD_NO.none && g.low < 1000 ? (narrow ? ` ${fmtDistance(Math.max(0, g.low))}` : `   pulled out from here, clear by ${fmtDistance(Math.max(0, g.low))}`) : '';
  return [`GUARD on${near}`];
}

// The status line and its hint while it has the craft, or null for the flight's own.
export function guardStatus(g, s, touch = false, wave = false) {
  if (!has(g, s)) return null;
  const off = `${touch ? 'GUARD' : 'Shift-G'}: off`;
  const kept = offText(g.off, wave), from = kept ? ` · OFF ${kept.toUpperCase()}` : '';
  if (nearRing(g, s) && !(g.hopeless > 0.5)) return { line: `GUARD · ${doingText(g.doing).toUpperCase()}${from}`, hint: `yours again as soon as it is clear · ${off}` };
  if (!byHand(s) && !(g.hopeless > 0.5)) return { line: `GUARD · ${doingText(g.doing).toUpperCase()}`, hint: 'the crew has it as soon as it is clear of the ground' };
  if (g.hopeless > 0.5) return { line: nearRing(g, s) ? 'GUARD · TOO NEAR TO BE SURE' : 'GUARD · TOO LOW TO BE SURE', hint: 'it flies the best there is from here' };
  if (s.prop <= 0) return { line: `GUARD · NO PROPELLANT · ${doingText(g.doing).toUpperCase()}`, hint: 'the softest arrival there is from here: without thrust it cannot save everything' };
  return { line: `GUARD · ${doingText(g.doing).toUpperCase()}${from}`, hint: `yours again as soon as it is clear of ${kept ? kept.replace(/^a /, 'the ') : 'the ground'} · ${off}` };
}

// What the page says as things change, or '' for nothing: the first time it takes the craft in a flight, and when the tank is
// empty, for then it can no longer promise what it did.
export function guardSays(was, g, s) {
  if (!byHand(s) || !(g.on > 0.5)) return '';
  if (s.prop <= 0 && was.prop > 0 && !(s.onGround > 0.5)) return 'No propellant: the guard can glide it down, but without thrust it cannot save everything';
  if (g.flying > 0.5 && !(was.flying > 0.5) && Math.round(g.saves) === 1) return 'The guard has the craft: it pulls out, and gives it straight back';
  return '';
}

// ---- the sign -----------------------------------------------------------------------------------------------

const D2R = Math.PI / 180;
export const OPEN_AT = 118 * D2R, HAND = 38 * D2R, HELD = 78 * D2R;   // the hands' leading ends when they first show, off the ground's side; how long each is; and how far each reaches once they hold it
export const TAKES_S = 0.18, LETS_GO_S = 0.55;                       // the closing of the grip, and its opening

// The seconds run evenly, but a look at the ground can jump from one step to the next: the hands follow without a start.
export function followClose(shown, close, dt) {
  const by = (v) => Math.min(Math.abs(close - shown), v * dt) * Math.sign(close - shown);
  return shown + (close > shown ? by(6) : by(2.5));
}

// The two arcs, each [from, to] in radians on the canvas (y down), about the mark: way, the angle the recovery bends the path
// toward; close, 0 to 1; held, s since the guard took the craft, or -1; gone, s since it gave it back, or -1. And how clearly
// they show, 0 to 1.
export function handsAt(way, close, held = -1, gone = -1) {
  const foot = way + Math.PI;
  let lead = OPEN_AT * (1 - Math.min(1, Math.max(0, close))), reach = HAND, seen = Math.min(1, Math.max(0, close) * 4);
  if (held >= 0) {
    const k = Math.min(1, held / TAKES_S);
    lead = 0;
    reach = HAND + (HELD - HAND) * k * (2 - k);
    seen = 1;
  } else if (gone >= 0 && gone < LETS_GO_S) {   // opened again, and gone
    const k = gone / LETS_GO_S, soft = k * (2 - k);
    lead = Math.min(lead, OPEN_AT * soft);
    reach = HELD + (HAND - HELD) * soft;
    seen = Math.max(seen, 1 - k);
  }
  return { arcs: [[foot + lead, foot + lead + reach], [foot - lead - reach, foot - lead]], seen };
}

// The arrowheads that run the way the craft is being taken: how clearly each shows, of so many, at a time; steady where the
// viewer has asked for less movement.
export function runs(count, secs, still = false) {
  return Array.from({ length: count }, (_, i) => (still ? 0.85 : 0.3 + 0.7 * Math.max(0, Math.cos(2 * Math.PI * (secs * 2.2 - i / count))) ** 2));
}
