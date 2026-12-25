// What the effects need to know this frame, worked out from the core's readouts without a browser: what floor is under
// the craft and how it moves against it, which way the air comes at it, what air that is, and which jets are lit, how
// strongly and where they point. fx.js draws from it; the tests read it. MIT.

import { RING } from './core.js';
import { add, cross, dot, length, scale, sub, unit } from './frames.js';
import { ENGINES, mouth } from './craft-shape.js';

const D2R = Math.PI / 180;

// The way the air goes past the craft, a unit vector in the craft's drawing axes (forward, up, right): dead astern at
// no attack; from the belly up through it at 90 degrees.
export function flowPast(alphaDeg, betaDeg) {
  const a = alphaDeg * D2R, b = betaDeg * D2R;
  return [-Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), -Math.sin(b)];
}

// The floor under the craft, or null when there is none within 400 m: { kind: 'earth' | 'deck', up (site axes),
// height (the centre of mass over it, m), speed (m/s along it) }. P: the craft's place and up, the Earth's up there,
// site frame; deck and ringAir: the core's blocks. The Ring's floor is its flight deck, and in the open world all of it.
export function floorUnder({ s, P, up, deck, ringAir }) {
  if (s.alt < 400) return { kind: 'earth', up, height: s.alt, speed: Math.sqrt(Math.max(0, s.tas * s.tas - s.vs * s.vs)) };
  if (!deck || !(s.ringRange < RING.hull + 800)) return null;
  const R = [s.ringE, s.ringN, s.ringU], axis = [s.ringAxE, s.ringAxN, s.ringAxU], rel = sub(P, R), along = dot(rel, axis);
  const out = sub(rel, scale(axis, along)), r = length(out), height = RING.floor - r;
  if (!(height > -1 && height < 400) || Math.abs(along) > RING.width / 2 - 5) return null;
  const open = ringAir && ringAir.open > 0.5;
  if (!open && Math.abs(deck.sectorS) > RING.deck.arc / 2 - 5) return null;
  return { kind: 'deck', up: scale(out, -1 / r), height, speed: Math.hypot(deck.along, deck.across), axis, spinward: unit(cross(axis, out)) };
}

// The jets that are lit: [{ p, d, size, power }] in the craft's drawing frame. The two ducts, always; and jet-borne the
// lift jet under the nose and a roll post under each wing, which share out what the ducts bleed. How bright those burn
// is chosen for the picture; how the posts trade with each other is the roll the step asked for.
export function jetsNow({ throttle, swivel, gimbalPitch = 0, gimbalYaw = 0, gimbalRoll = 0, jet = 0, turnX = 0 }) {
  if (!(throttle > 0.004)) return [];
  const pose = { swivel, gimbalPitch, gimbalYaw, gimbalRoll }, out = ENGINES.map((e) => ({ ...mouth(Math.sign(e.z), pose), size: 1, power: 1 }));
  const down = Math.sin(swivel) * jet;
  if (down > 0.05) {
    out.push({ p: [6.48, -1.0, 0], d: [0, -1, 0], size: 0.42, power: 0.75 * down });
    for (const s of [-1, 1]) out.push({ p: [-6.1, -0.98, s * 4.5], d: [0, -1, 0], size: 0.2, power: down * Math.min(1, Math.max(0.12, 0.35 - 0.65 * s * turnX)) });
  }
  return out;
}

// A point of the craft's drawing frame in the site's: axes are frames.js's bodyAxes (forward, right, down).
export function atCraft(P, axes, p) {
  return add(P, add(add(scale(axes.fwd, p[0]), scale(axes.down, -p[1])), scale(axes.right, p[2])));
}
export const alongCraft = (axes, v) => [dot(v, axes.fwd), -dot(v, axes.down), dot(v, axes.right)];
