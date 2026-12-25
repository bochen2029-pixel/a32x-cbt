// sound-alerts.js — what the craft tells a pilot by ear: four things worth a sound, and when. Pure: no browser, no audio,
// nothing kept but what the caller hands back in. MIT.
//
//   gear    down near the ground or the deck with the wheels still up
//   attack  the wing past the angle where its flow lets go, where nobody asked it to be
//   path    the glide path, once held, lost: with one tone for too low and another for too high
//   prop    propellant down to what a flight home from the deck needs, and again at the last of it
//
// They speak only to a person flying: a crew has its own. Few, distinct, and never nagging: each waits until its reason
// has held for a moment, says itself once, and says itself again only if the reason stands, each time after twice as
// long, three times at most; then it is quiet until the reason has been gone for a while. Two never speak at once, and
// the one that kills soonest speaks first (the order above).

import { ilsDeviation, ilsShown } from './fd-hud.js';

const num = (v) => (Number.isFinite(v) ? v : 0);

export const ALERTS = {
  gear: { hold: 0.4, again: 5, clear: 3 },
  attack: { hold: 0.5, again: 4, clear: 2.5 },
  path: { hold: 1.5, again: 8, clear: 4 },
  prop: { hold: 1, again: Infinity, clear: 30 },
};
export const ORDER = Object.keys(ALERTS);
export const TIMES = 3;            // the most often one says itself for one reason
export const GAP = 1.4;            // s: at least this from one alert to the next
export const PROP_LOW = 1500, PROP_LAST = 500;   // kg: enough to take off from the deck and fly home (orbit_autoland.h, OC_AL_RESERVE_KG); the least a take-off is let start with (orbit_deck.h, OC_DECK_TAKEOFF_PROP_MIN)
export const ATTACK_DEG = 22;      // the buffet has begun (sound-mix.js), the lift is at its last
export const DOTS = 1.6, HELD = 0.8;   // the glide path's needle: lost past the first, once it has been inside the second

// The glide path's needle that a person flying follows, in dots, + above it, or NaN with none up. To the Ring's pad, by hand:
// the autoland's (al, orbit_autoland.h: m off its path). To the field: the ILS's to the runway (field: ilsGeometry's), while the
// flight director's display is on to show it. Neither near the ground: there a pilot looks out, a flare leaves the path on
// purpose, and an angle's needle swings at nothing. P: the craft's place in the site frame.
const DOT_M = 5, PAD_LOW = 25, FIELD_LOW = 60;   // m a dot, on the way down to the Ring (RING_AIR_SPEC.md, 5.1); m up, for each
export function needleOf(s, P, al, field) {
  if (num(s.onGround) > 0.5) return NaN;
  if (al && al.fdValid > 0.5 && al.toGo > 0) return al.height > PAD_LOW ? al.gs / DOT_M : NaN;
  if (!field || !P || !(s.fdOn > 0.5) || !(s.alt < 3000)) return NaN;
  const dev = ilsDeviation(field, P, s.alt);
  return dev.gs.valid && dev.gs.height > FIELD_LOW && ilsShown(s, dev, field) ? dev.gs.dots : NaN;
}

export function newWatch() {
  const w = { t: -1, last: -1e9, held: 0, propSaid: Infinity, saying: '' };
  for (const k of ORDER) w[k] = { since: NaN, clear: NaN, said: 0, next: 0 };
  return w;
}

// What is so now, from the readouts: { gear, attack, path: -1 low, 1 high, prop: 0, 1, 2 }, whoever flies. s: the core's; d:
// { deck, tv, dots: the glide path's needle in dots, + above it, or NaN with none to follow }. watch.held: whether the path
// has been held.
export function reasons(s, d, watch) {
  const air = num(s.onGround) < 0.5, deck = d.deck || null, tv = d.tv || null, gearUp = num(s.gear) < 0.5;
  const overDeck = deck && num(deck.height) > 0 && num(deck.height) < 45 && num(deck.vertical) < -0.2 && Math.abs(num(deck.sectorS)) < 900;
  const overField = num(s.alt) < 170 && num(s.vs) < -1 && num(s.tas) < 170;
  const dots = d.dots;
  if (!Number.isFinite(dots)) watch.held = 0;
  else if (Math.abs(dots) < HELD) watch.held = 1;
  const past = Math.max(Math.abs(num(s.alpha)), tv ? num(tv.attack) : 0) > ATTACK_DEG, free = tv && num(tv.free) > 0.5, meant = tv && (num(tv.on) > 0.5 || (free && num(tv.shake) < 0.2));   // free hands pull to more than that and have the wing still
  return {
    gear: air && gearUp && (overDeck || overField) ? 1 : 0,
    // an entry flies belly first at forty degrees, and in thin air there is nothing to stall
    attack: air && past && !meant && num(s.qbar) > 1200 && num(s.mach) < 2.5 ? 1 : 0,
    path: watch.held && Math.abs(dots) > DOTS ? Math.sign(dots) : 0,
    prop: num(s.prop) < PROP_LAST ? 2 : num(s.prop) < PROP_LOW ? 1 : 0,
  };
}

// The alert to sound now, or '': its name, and for the path 'path low' or 'path high', for the propellant's last 'prop
// last'. flying: a person has the controls, in the flight, the clock near real time.
export function watchFor(watch, s, d, flying) {
  const t = num(s.t), dt = t - watch.t;
  watch.t = t;
  watch.saying = '';
  if (!(dt >= 0) || dt > 1) {   // a restart, a skip, the sound put off for a while: nothing that was waiting counts. Only that the tank is low is not said again, unless time went back
    Object.assign(watch, newWatch(), { t, propSaid: dt >= 0 ? watch.propSaid : Infinity });
    return '';
  }
  const now = reasons(s, d, watch);
  if (!flying) { for (const k of ORDER) Object.assign(watch[k], { since: NaN, clear: NaN, said: 0, next: 0 }); return ''; }
  for (const k of ORDER) {
    const a = ALERTS[k], w = watch[k], on = k === 'prop' ? now.prop > 0 && now.prop > (watch.propSaid === Infinity ? 0 : watch.propSaid) : now[k] !== 0;
    if (!on) {   // the reason gone: forgotten at once if nothing was said of it yet, else once it has been gone a while
      if (w.said === 0) w.since = NaN;
      if (Number.isNaN(w.clear)) w.clear = t;
      if (t - w.clear > a.clear) { w.since = NaN; w.said = 0; w.next = 0; if (k === 'prop' && now.prop === 0) watch.propSaid = Infinity; }
      continue;
    }
    w.clear = NaN;
    if (Number.isNaN(w.since)) { w.since = t; w.next = t + a.hold; }
    if (watch.saying || t < w.next || w.said >= TIMES || t - watch.last < GAP) continue;
    watch.last = t;
    w.said++;
    w.next = t + a.again * 2 ** (w.said - 1);
    if (k === 'prop') { watch.propSaid = now.prop; w.said = 0; w.since = NaN; }
    watch.saying = k === 'path' ? (now.path < 0 ? 'path low' : 'path high') : k === 'prop' && now.prop === 2 ? 'prop last' : k;
  }
  return watch.saying;
}

// What each sounds like. A voice without words: a glottis's buzz shaped by two resonances, as a mouth shapes one, so
// that it is heard as someone speaking and found at once under a drive's roar, where a pure tone is lost. Each has a
// tune of its own that says which way to act. Syllables: { at s, for s, from Hz, to Hz: the pitch; mouth: [first, second]
// resonance, Hz, and where they move to }. Made up; no recording and nobody's words.
const OO = [330, 800], AH = [720, 1180], EE = [300, 2200], UH = [560, 1300], OH = [460, 880];
export const SAYINGS = {
  gear: [{ at: 0, for: 0.13, from: 196, to: 196, mouth: [UH, UH] }, { at: 0.19, for: 0.13, from: 196, to: 196, mouth: [UH, UH] }, { at: 0.38, for: 0.34, from: 262, to: 247, mouth: [AH, OH] }],            // da-da-DOWN
  attack: [{ at: 0, for: 0.62, from: 118, to: 104, mouth: [OH, UH], rough: 17 }],                                                     // a growl
  'path low': [{ at: 0, for: 0.26, from: 208, to: 330, mouth: [OO, EE] }, { at: 0.36, for: 0.3, from: 208, to: 392, mouth: [OO, EE] }],    // up, up
  'path high': [{ at: 0, for: 0.3, from: 349, to: 220, mouth: [EE, OH] }, { at: 0.4, for: 0.32, from: 330, to: 196, mouth: [EE, OO] }],     // and down
  prop: [{ at: 0, for: 0.3, from: 294, to: 292, mouth: [OH, OO] }, { at: 0.42, for: 0.55, from: 220, to: 212, mouth: [OH, OO] }],     // two soft notes, falling
  'prop last': [{ at: 0, for: 0.2, from: 294, to: 290, mouth: [AH, OH] }, { at: 0.27, for: 0.2, from: 247, to: 243, mouth: [AH, OH] }, { at: 0.54, for: 0.5, from: 196, to: 184, mouth: [AH, OO] }],
};
