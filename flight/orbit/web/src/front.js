// front.js — the page's front, without a browser: how the buttons are grouped and which key does the same, which of the
// crew's jobs can be asked for from where the craft is, what is on now, and which few go under a phone's thumbs.
// front-view.js shows it. MIT.

import { AUTO } from './core.js';
import { deckCommand, takeoffCommand } from './deck-hud.js';
import { dockCommand, docked, ridingDeck } from './dock-hud.js';
import { inReach } from './hud.js';
import { reachesOrbit } from './scenes-cards.js';

// The buttons, by the command each gives, in the order they stand in. A button no group names (another part's, new) goes to
// the end of the last, so none is lost.
export const GROUPS = {
  go: ['tour', 'tour-landing', 'scenes', 'challenges', 'show', 'world', 'wind', 'wave', 'replay'],
  crew: ['crew', 'orbit', 'approach', 'dock', 'autoland', 'deck', 'takeoff', 'return', 'walk'],
  craft: ['gear', 'brake', 'sas-next', 'tv', 'hands'],
  view: ['view', 'map', 'slower', 'faster'],
  page: ['help', 'sound', 'pads', 'clear', 'guard', 'reset', 'quality', 'more'],
};

// The key that does what the button does, shown on it where there is a keyboard, so that pressing it teaches the key.
export const KEYS = {
  tour: '0', 'tour-landing': 'Shift-0', scenes: '\\', show: 'F4', crew: 'Space', orbit: 'O', approach: 'T', dock: 'P', deck: 'C', autoland: 'Shift-C', takeoff: '7', return: 'R', walk: 'Enter',
  replay: '[', gear: 'G', brake: 'B', 'sas-next': '1–6', tv: '`', hands: 'Shift-F', guard: 'Shift-G', view: 'V', map: 'N', slower: ',', faster: '.', help: 'H', sound: 'Y', quality: '9', pads: '/', clear: ']', reset: 'Backspace',
};

// The jobs of the crew's own, each with the mode that is it being done.
const JOBS = { approach: AUTO.approach, dock: AUTO.dock, deck: AUTO.deck, autoland: AUTO.autoland, takeoff: AUTO.takeoff, return: AUTO.return };
const NOWHERE = { onDeck: 0, height: 1e9, sectorS: 1e9, c: 1e9, along: 1e9 };

// What of the crew's can be asked for from here, by the same rules as answer the key (dock-hud.js, deck-hud.js, scenes.js,
// return-view.js): a button that would only be refused is not shown. A job being done stays, lit.
//   at: { dock, deck: their readouts; home: whether the flight home may start (canReturn); skips: whether TO ORBIT would skip
//   the wait for the burn; stepOut: whether the ladder may be gone down from here (on a pad of the open Ring); walking }
export function offers(s, { dock = { docked: 0, phase: 0 }, deck = NOWHERE, home = false, skips = false, stepOut = false, walking = false } = {}) {
  const out = new Set(), auto = Math.round(s.auto), offer = (c, may) => { if (may || (JOBS[c] !== undefined && JOBS[c] === auto)) out.add(c); };
  if (walking) return new Set(['walk']);
  if (s.crashed > 0) return out;
  const held = docked(dock), riding = ridingDeck(s, deck), up = s.peri > 150000;
  offer('crew', !held);
  offer('orbit', skips || (!held && !riding && !up && reachesOrbit(s)));
  offer('approach', !held && !riding && up && inReach(s));
  offer('dock', dockCommand(s, dock).action !== 'none');
  const land = deckCommand(s, deck, dock).action === 'engage';
  offer('deck', land);
  offer('autoland', land);
  offer('takeoff', takeoffCommand(s, deck, dock).action === 'engage');
  offer('return', home);
  offer('walk', held || stepOut);
  return out;
}

// What is on now, for the buttons that show it: who flies and at what, the gear down, the pilot's brakes.
export function lit(s, hands, { dock = { docked: 0 }, skipping = false } = {}) {
  const auto = Math.round(s.auto), on = new Set();
  if (auto !== AUTO.off && !docked(dock)) on.add('crew');
  if (skipping) on.add('orbit');
  for (const [c, mode] of Object.entries(JOBS)) if (mode === auto) on.add(c);
  if (s.gear > 0.5) on.add('gear');
  if (hands.brake > 0 && auto === AUTO.off) on.add('brake');
  return on;
}
export const SHOWS = ['crew', 'orbit', ...Object.keys(JOBS), 'gear', 'brake'];

// The five buttons between a phone's stick and its throttle, beside MORE: CREW, VIEW and TIME + always in the same places, so
// that a thumb finds them unlooked, and two that go with the flight: what a pilot would reach for next. there: whether the
// page has a button for a command; again: a landing just made can be watched again (replay-view.js).
export function thumbs(s, offered, { deck = NOWHERE, hands = { brake: 0 }, there = () => true, again = false } = {}) {
  const auto = Math.round(s.auto), byHand = auto === AUTO.off, near = s.peri > 150000 && s.ringRange < 50000;
  let next;
  if (s.crashed > 0) next = ['reset', 'scenes', 'tour'];
  else if (offered.has('walk')) next = ['walk', 'return', 'dock'];                      // docked at the hub
  else if (deck.onDeck > 0.5) next = ['takeoff', 'sas-next'];
  else if (byHand && s.onGround > 0.5) next = hands.brake > 0 || s.tas < 1 ? ['brake', 'orbit'] : ['gear', 'brake'];
  else if (byHand) next = near ? ['sas-next', 'dock'] : s.alt < 60000 ? ['gear', 'tv'] : ['sas-next', 'return'];
  else if (auto === AUTO.return) next = ['return', 'map'];
  else if (near) next = ['dock', 'autoland', 'deck', 'return'];
  else next = ['orbit', 'return', 'map'];
  if (again && s.crashed === 0 && (s.onGround > 0.5 || deck.onDeck > 0.5 || offered.has('walk'))) next.unshift('replay');
  const may = (c) => there(c) && (!GROUPS.crew.includes(c) || offered.has(c));
  const follow = [...next, 'scenes', 'map', 'sound'].filter((c, i, a) => may(c) && a.indexOf(c) === i);
  const first = offered.has('crew') ? 'crew' : follow.shift();
  return [first, follow[0], follow[1], 'view', 'faster'];
}

// The line under the title: what happens if nothing is pressed.
export function waitLine(s) {
  const left = Math.ceil(Math.max(0, s.window));
  return left > 1 ? `Or only watch: the crew lets the brakes go in ${left} seconds, and flies it up` : 'Or only watch: the crew lets the brakes go now, and flies it up';
}
