// hours.js — the hour of the day each flight begins at, chosen for its light. The core takes a date as an input
// (orbit_sky.h: nothing in the flight depends on it), and one hour cannot serve them all. The Ring's axis lies along the
// crew's track, so the hour they leave Dallas at is also how the Sun stands to the wheel:
//
//   the runway at    the Sun there     the Ring met with the Sun      a pad on the deck's middle line in the Sun, each turn
//   13:05 UTC        a degree up       28 degrees from its axis       never: the wall's shade is 700 m long. The wall across is lit whole
//   15:00 UTC        22 degrees up     55 degrees                     41 s of 142
//   19:00 UTC        38 degrees up     69 degrees                     51 s of 142
//
// So the runway begins at sunrise, for the take-off, the climb through lit cloud and the Sun breaking over the limb, and
// the two starts on that climb with it; those at the Ring at the core's own hour, for the light on the deck; the entry into a sunrise; and those that land
// at Dallas in the last of the afternoon. ?date= in the address is for all of them. No browser here: sky.js sets the hour. MIT.

import { parseDate } from './sky-model.js';

export const CORE = '2026-11-12T19:00Z';   // the core's own (OC_SKY_DEFAULT_EPOCH)
// The date and time at the clock's nought, by the start point's name (scenes-cards.js); what is not here has the core's.
export const HOURS = {
  runway: '2026-11-12T13:05Z',
  edge: '2026-11-12T13:05Z',         // the same climb, stopped: the Sun has come clear of the limb ahead
  orbit: '2026-11-12T13:05Z',        // and stopped again, the Sun beside the Ring and its light on the sea under it
  entry: '2026-11-12T17:28Z',        // over the western Pacific as the Sun rises there, ahead: the air's fire against the dark, then dawn on the cloud
  aerobatics: '2026-11-12T20:12Z',   // an hour before Dallas's sunset, and the same for the ways home to the runway
  final: '2026-11-12T20:12Z',
  glide: '2026-11-12T20:12Z',
  range: '2026-11-12T15:40Z',        // the Range's own morning: the Sun two hours up behind the right shoulder, its light raking the walls and the night still in the gorge
};
export const hourOf = (name) => parseDate(HOURS[name] ?? CORE);

// The start the address asks for, by name; null for one that names a moment or a walk (?at=, ?walk), which are for whoever
// comes to look at one thing and keep the core's hour, so that the same address is the same picture as it always was.
export function startOf(search) {
  const q = new URLSearchParams(search);
  return Number(q.get('at')) > 0 || q.has('walk') ? null : 'runway';
}
