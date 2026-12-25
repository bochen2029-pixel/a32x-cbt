// tv-figures.js — the display on the page, without a browser: orbit_show.h's readouts and names, held equal to it by a test;
// each figure's name and what is said of it; where it is watched from; and the lens of whoever stands by the runway.
// tv-show.js draws it. MIT.

import { AUTO } from './core.js';

export const SHOW_OUT = ['figure', 'setting', 'number', 'of', 'turned', 'secs', 'centreE', 'centreN', 'line', 'why'];
export const SHOW = { none: 0, roll: 1, up: 2, stand: 3, cobra: 4, somersault: 5, over: 6, round: 7, rolls: 8, slide: 9, spin: 10, home: 11 };
export const SHOW_NO = { none: 0, high: 1, place: 2, prop: 3, craft: 4 };

// Each figure is called what it is. text(s, t, w): the flight's readouts, thrust vectoring's and the display's. from: the
// field, by the runway with a long lens, or the chase, behind the way the craft goes.
export const FIGURES = {
  [SHOW.roll]: { name: 'The take-off', from: 'field', text: (s) => (s.tas < 1 ? 'Loaded light for the display: 44 tonnes, on a drive that could stand it on its tail' : `Loaded light, on full thrust: ${s.tas.toFixed(0)} m/s`) },
  [SHOW.up]: { name: 'Straight up', from: 'field', text: (s) => `Off the runway, the nose to the zenith, and the throttle back to the weight: ${s.alt.toFixed(0)} m` },
  [SHOW.stand]: {
    name: 'The stand', from: 'chase',
    text: (s, t, w) => (w.turned > 1 ? `Once round on the spot, on nothing but thrust: ${w.turned.toFixed(0)}°` : s.tas < 6 ? 'No airspeed at all. The drive carries the craft and its bells keep it upright' : `Slowing to nothing: ${s.tas.toFixed(0)} m/s`),
  },
  [SHOW.cobra]: { name: 'The cobra', from: 'chase', text: (s, t) => `The nose past square to the wind and back, the craft flying on belly first: ${t.attack.toFixed(0)}° of attack` },
  [SHOW.somersault]: { name: 'The somersault', from: 'field', text: (s, t, w) => `Right over its own tail, and on the way it was going: ${w.turned.toFixed(0)}°` },
  [SHOW.over]: { name: 'Over the top', from: 'chase', text: () => 'The nose to the other horizon, rolled upright, and the drive takes it back the way it came' },
  [SHOW.round]: { name: 'Right round', from: 'chase', text: (s, t, w) => `The nose once round the horizon, the wings level, the craft flying on: ${w.turned.toFixed(0)}°` },
  [SHOW.rolls]: { name: 'Two rolls', from: 'field', text: (s, t, w) => `About its own nose, at ${Math.abs(t.rollRate).toFixed(0)}° a second: ${w.turned.toFixed(0)}°` },
  [SHOW.slide]: {
    name: 'The tail slide', from: 'chase',   // it comes down on whoever stands by the runway
    text: (s) => (s.vs < -3 ? `Back down the way it came, on its tail: ${(-s.vs).toFixed(0)} m/s` : 'Stood on its thrust, and then the throttle closed on it'),
  },
  [SHOW.spin]: { name: 'The flat spin', from: 'chase', text: (s, t, w) => `Falling flat, and turning: ${w.turned.toFixed(0)}°. The stick let go and the throttle opened, it ends` },
  [SHOW.home]: { name: 'Home', from: 'field', text: () => 'That is the display. The crew lands it on 17C' },
};
export const nameOf = (f) => (FIGURES[Math.round(f)] || { name: '' }).name;

const lower = (name) => name.charAt(0).toLowerCase() + name.slice(1);

// The caption: a title and a sentence, or null when no display is on.
export function captionOf(s, t, w) {
  const f = FIGURES[Math.round(w.figure)];
  if (!f || Math.round(s.auto) !== AUTO.show) return null;
  return w.setting > 0.5 ? { title: 'Next', text: f === FIGURES[SHOW.home] ? 'Home: the crew lands it on 17C' : f.name } : { title: f.name, text: f.text(s, t, w) };
}

export function showStatus(s, w, touch = false) {
  if (Math.round(s.auto) !== AUTO.show || s.crashed > 0) return null;
  const f = Math.round(w.figure), count = w.number > 0.5 ? ` · ${Math.min(w.number, w.of).toFixed(0)} of ${w.of.toFixed(0)}` : '';
  return {
    line: `DISPLAY · ${w.setting > 0.5 ? 'next, ' : ''}${nameOf(f).toUpperCase()}${f === SHOW.home || f === SHOW.roll ? '' : count}`,
    hint: touch ? 'the stick, or CREW: yours, in the middle of anything' : 'a hand on the stick, or Space: yours, in the middle of anything · V: the view',
  };
}

// Asked again soon after a refusal, it starts from the runway, and the flight there was is over: soon, because later on the
// same key is asked afresh, of another place.
export const AGAIN_S = 12;
export const startsOver = (refusedAt, now) => refusedAt >= 0 && now - refusedAt < AGAIN_S * 1000;

export function refusedText(why, touch = false) {
  const again = `${touch ? 'SHOW' : 'F4 or SHOW'} again starts it from the runway`;
  switch (Math.round(why)) {
    case SHOW_NO.high: return `The display is flown low over the field. ${again}`;
    case SHOW_NO.place: return `The display starts from 17C, with room ahead. ${again}`;
    case SHOW_NO.prop: return `Too little propellant for the display and the landing. ${again}`;
    case SHOW_NO.craft: return `Not with the craft where it is. ${again}`;
    default: return '';
  }
}

// A hand on the stick, whatever it is of: the keys, a pad's, a thumb on the screen's.
export const handOn = (h) => Math.max(Math.abs(h.pitch), Math.abs(h.roll), Math.abs(h.yaw)) > 0.3;

// ---- by the runway ------------------------------------------------------------------------------------------

export const CRAFT_M = 34;
export const STAND_M = { aside: 420, along: 250, height: 9 };   // where one stands: to the side of the display's middle, a little short of it, off the grass

// The lens, degrees top to bottom, that shows the craft a quarter of the screen's height long at this distance: never
// longer than a photographer could hold still, nor wider than the eye's.
export const lensFor = (distance) => Math.min(48, Math.max(3.2, (2 * Math.atan((0.5 * CRAFT_M) / 0.25 / Math.max(1, distance)) * 180) / Math.PI));

// Where one stands, site frame, from the display's middle and its line (a true heading, degrees).
export function standAt(w) {
  const h = (w.line * Math.PI) / 180, along = [Math.sin(h), Math.cos(h)], aside = [-Math.cos(h), Math.sin(h)];
  return [w.centreE + aside[0] * STAND_M.aside - along[0] * STAND_M.along, w.centreN + aside[1] * STAND_M.aside - along[1] * STAND_M.along];
}
