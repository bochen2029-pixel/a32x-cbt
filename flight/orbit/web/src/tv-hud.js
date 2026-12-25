// tv-hud.js — thrust vectoring on the page, without a browser: orbit_tv.h's readouts and names, held equal to it by a
// test; its words and hints; what its instrument shows; and the way the chase camera looks while it flies. tv-view.js
// draws it. MIT.

import { AUTO } from './core.js';
import { cross, dot, length, scale, sub, unit } from './frames.js';
import { fixed } from './hud.js';

export const TV_OUT = ['on', 'flying', 'why', 'gimbalPitch', 'gimbalYaw', 'attack', 'burst', 'grip', 'rollRate', 'pitchRate', 'yawRate',
  'hang', 'back', 'gimbalRoll', 'swivel', 'hover', 'load', 'hands', 'free', 'wing', 'shake'];
export const TV_NO = { none: 0, crew: 1, ground: 2, thrust: 3, prop: 4, deck: 5 };
export const GIMBAL_DEG = 20, THROTTLE_IN = 0.25;   // orbit_tv.h's OC_TV_GIMBAL_DEG and OC_TV_THROTTLE_IN
export const CATCH = 0.12;                          // how near the hover the throttle is for the hang to take it (tv.cpp)
export const STILL = 15;                            // m/s: standing, and slower than this, an attack means nothing
export const BURST_DEG = [34, 51];                  // where the wing's vortices begin to burst, and where they are gone (internal.h)

export function whyText(why) {
  switch (Math.round(why)) {
    case TV_NO.crew: return 'the crew is flying';
    case TV_NO.ground: return 'on the ground';
    case TV_NO.thrust: return 'too little throttle';
    case TV_NO.prop: return 'no propellant';
    case TV_NO.deck: return 'the deck hold is flying';
    default: return '';
  }
}

// Where the mode is: off; waits (on, and another law flies: whyText says why); flies; stands (on its thrust, the
// throttle the law's); returns (bringing the craft back to level flight, the stick not the pilot's).
export function tvState(t) {
  if (t.free > 0.5) return 'off';   // free hands fly on the same law, and have their own words (hands-hud.js)
  if (t.flying > 0.5) return t.back > 0.5 ? 'returns' : t.hang > 0.5 ? 'stands' : 'flies';
  return t.on > 0.5 ? 'waits' : 'off';
}

// Seconds to the ground at the rate it is falling, when they are few enough to matter: or 0.
export const SOON = 7;
export function groundIn(s) {
  const secs = s.vs < -12 && s.onGround < 0.5 ? s.alt / -s.vs : 0;
  return secs > 0 && secs < SOON ? Math.max(1, Math.ceil(secs)) : 0;
}

// The status line and its hint while a person flies with the mode on, or null for the flight's own.
export function tvStatus(t, s, touch = false) {
  const state = tvState(t);
  if (state === 'off' || s.crashed > 0 || Math.round(s.auto) === AUTO.show || (Math.round(s.auto) !== AUTO.off && state !== 'returns')) return null;
  const off = touch ? 'TV: off' : '`: off', stand = `${(t.hover * 100).toFixed(0)}%`;
  const soon = state === 'waits' ? 0 : groundIn(s);
  if (soon && state !== 'returns') return { line: `TV · GROUND IN ${soon} S`, hint: `throttle open, nose up · ${touch ? 'TV' : '`'} brings it back to level flight, if there is the height` };
  if (state === 'returns') {
    const crew = Math.round(s.auto) !== AUTO.off;
    const again = crew ? 'then the crew has it' : t.on > 0.5 ? `throttle over ${THROTTLE_IN * 100}%: yours at once` : `${touch ? 'TV' : '`'}: yours at once`;
    return { line: `TV · BRINGING IT BACK${soon ? ` · GROUND IN ${soon} S` : ' TO LEVEL FLIGHT'}`, hint: `${t.on > 0.5 && !crew ? `${whyText(t.why)} · ` : ''}${again}` };
  }
  if (state === 'waits') {
    if (Math.round(t.why) === TV_NO.deck) return null;   // the deck hold's own line says more: its height and its speed
    const how = {
      [TV_NO.ground]: 'it takes up ten metres off the runway', [TV_NO.thrust]: touch ? `THR up, over ${THROTTLE_IN * 100}%: it wakes` : 'Z: full power, and it wakes', [TV_NO.prop]: 'the drive is out',
    }[Math.round(t.why)] || '';
    return { line: `HAND · TV WAITS: ${whyText(t.why)}`, hint: [how, off].filter(Boolean).join(' · ') };
  }
  if (state === 'stands') {
    return {
      line: s.tas > STILL ? 'TV · COMING TO A STAND ON THE THRUST' : 'TV · STANDING ON THE THRUST',
      hint: touch ? 'YAW: turn on the spot · stick: lean the nose · THR up: away' : `Q E: turn on the spot · W S: lean the nose · =: climb away · ${off}`,
    };
  }
  const slow = s.tas < 75 && s.alt < 60000 && Math.abs(s.throttle - t.hover) > CATCH;
  return {
    line: 'TV · THE STICK TURNS THE CRAFT',
    hint: touch ? `stick: nose, roll · YAW: swing it · nose high, THR ${stand}: it stands`
      : slow ? `to hang in the air: the nose straight up, the throttle at ${stand} · \`: level flight again` : `S: pull, past the stall · Q E: swing the nose · A D: roll · ${off}`,
  };
}

// What the page says as the mode changes state, or '' for nothing.
export function tvSays(was, now, t) {
  if (was === now) return '';
  if (now === 'stands') return 'The throttle is on the weight: it stands on its thrust and keeps its height';
  if (now === 'returns') return t.on > 0.5 ? `TV let go: ${whyText(t.why)}. Bringing the craft back to level flight` : 'Thrust vectoring off: bringing the craft back to level flight first';
  if (was === 'returns' && now === 'off') return 'Level: the craft is yours';
  if (was === 'waits' && now === 'flies') return 'Thrust vectoring: the stick turns the craft';
  return '';
}

const signed = (v) => `${v >= 0.5 ? '+' : ''}${fixed(v)}`;

// The readouts' own lines while the mode is on.
export function tvLines(t, s, narrow = false) {
  if (tvState(t) === 'off') return [];
  if (narrow) return [`TV ${fixed(t.attack)}°  ${s.g.toFixed(1)} g  hover ${(t.hover * 100).toFixed(0)}%`];
  return [
    `TV   attack ${fixed(t.attack)}°   wing ${fixed(t.load, 1)} g   surfaces ${(t.grip * 100).toFixed(0)}%   hover ${(t.hover * 100).toFixed(0)}%`,
    `     bells ${signed(t.gimbalPitch)}° ${signed(t.gimbalYaw)}°   swivel ${fixed(t.swivel)}°   turning ${signed(t.rollRate)} ${signed(t.pitchRate)} ${signed(t.yawRate)} °/s`,
  ];
}

// ---- the instrument -----------------------------------------------------------------------------------------

// The way the craft goes through the air, a unit vector in its body: forward, right, down.
export function wayInBody(alphaDeg, betaDeg) {
  const a = (alphaDeg * Math.PI) / 180, b = (betaDeg * Math.PI) / 180;
  return [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)];
}

// How the dial shows it. The way the craft goes is fixed, to the right; the craft is drawn turned from it by the attack,
// seen from the side while the wind comes at its belly or its back and from above while it comes at its flank. angle:
// radians, the nose anticlockwise (up, or to the left as seen from above) from the way. was: the view shown last, which
// is kept until the other is clearly the better, so that it does not flicker between them.
export function slideOf(alphaDeg, betaDeg, was = 'side') {
  const [f, r, d] = wayInBody(alphaDeg, betaDeg), side = Math.abs(d), flank = Math.abs(r);
  const view = was === 'side' ? (flank > 1.4 * side + 0.05 ? 'top' : 'side') : side > 1.4 * flank + 0.05 ? 'side' : 'top';
  const off = Math.atan2(Math.hypot(r, d), f);
  return { view, attack: (off * 180) / Math.PI, angle: view === 'side' ? (d >= 0 ? off : -off) : r >= 0 ? off : -off };
}

// The last seconds of the speed, for its trace, and how fast it is changing.
export class Trail {
  constructor(secs = 12, every = 0.1) { this.secs = secs; this.every = every; this.at = []; }

  clear() { this.at.length = 0; }

  push(t, v) {
    const last = this.at[this.at.length - 1];
    if (last && t < last[0]) this.clear();   // a new flight
    if (last && t - last[0] < this.every && t >= last[0]) return;
    this.at.push([t, v]);
    while (this.at.length > 2 && t - this.at[0][0] > this.secs) this.at.shift();
  }

  // m/s2 over the last second or so
  rate() {
    const n = this.at.length;
    if (n < 3) return 0;
    let i = n - 1;
    while (i > 0 && this.at[n - 1][0] - this.at[i][0] < 0.8) i--;
    const dt = this.at[n - 1][0] - this.at[i][0];
    return dt > 0 ? (this.at[n - 1][1] - this.at[i][1]) / dt : 0;
  }
}

// ---- the chase camera ---------------------------------------------------------------------------------------

// The way the chase camera looks, a level unit vector (site frame), a frame of dt seconds on from h. While the mode flies
// it looks along the way the craft goes, so that the nose swings and the craft slides across it, where a camera behind the
// nose would whip round at the first loop; too slow for that way to mean anything (under 12 m/s along the ground), it
// stays as it is, and a craft that turns on the spot is seen to turn. After, it comes round behind the nose again.
export function lookAlong(h, way, nose, up, flying, dt) {
  const level = (v) => sub(v, scale(up, dot(v, up)));
  const along = level(way), fore = level(nose);
  let to = flying ? (length(along) > 12 ? unit(along) : h) : length(fore) > 0.2 ? unit(fore) : h;
  if (!h) return length(to || [0, 0, 0]) > 0 ? to : null;
  if (!to) return h;
  let ang = Math.acos(Math.min(1, Math.max(-1, dot(h, to))));
  if (ang < 1e-6) return to;
  const turn = Math.min(ang, Math.max(1.8 * ang, 0.15) * dt);   // most of the way in half a second or so, and all of it
  if (ang > 3.1) to = unit(cross(up, h));                        // dead astern: go round by one side
  const across = unit(sub(to, scale(h, dot(to, h))));
  ang = turn;
  return unit([0, 1, 2].map((i) => h[i] * Math.cos(ang) + across[i] * Math.sin(ang)));
}
