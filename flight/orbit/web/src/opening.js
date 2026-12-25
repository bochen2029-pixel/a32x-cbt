// opening.js — the first frame, and the first half minute after it: where the eye stands while the craft waits on 17C, how
// it drifts behind the title, and how it comes round behind the craft once that rolls. Somebody with a long lens in the
// grass north-west of the threshold, at sunrise: the Sun, then Dallas, then the craft, from left to right, its nose toward
// the runway it is about to take. On a narrow screen there is no room for the three side by side, and the eye goes round to
// have the Sun behind the craft. The framing is worked out from the angles, so it holds at any size of window. Plain
// numbers; opening-view.js is the page's part. MIT.

import { add, scale, sub } from './frames.js';

const D = Math.PI / 180;
export const REST = { az: 0, el: 0.2, dist: 70 };   // the look round the craft as a flight starts, behind it (main.js, reset)
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// wide: a screen half as wide again as it is high, and wider; tall: a phone held up. Chosen by looking.
//   az      the way the eye looks at the craft's middle, degrees from north; dist how far off it stands, m; high over the ground, m
//   across  the angle the picture takes in from side to side, degrees
//   x, y    where the craft's middle stands across the picture, and the horizon down it, as shares of its size
//   drift   degrees round the craft in the twenty seconds the crew holds the brakes, and m nearer
export const OPENING = {
  wide: { az: 139.0, dist: 101, high: 2.3, across: 46, x: 0.725, y: 0.625, drift: 3.5, nearer: 7 },
  tall: { az: 116.0, dist: 114, high: 2.3, across: 20.5, x: 0.49, y: 0.505, drift: 3, nearer: 6 },
  hold: 20,        // s: the crew's, with the brakes on (PH.hold's window)
  stays: 26,       // s of the flight's clock until which the eye keeps its place and only turns after the craft
  after: 4.5,      // s to come up behind the craft then, of the page's time
  taken: 1.8,      // s to do so when somebody takes the controls or turns the view
};
// The eye t seconds into the flight, the craft at P (site frame), the picture `aspect` times as wide as high; start: where the
// craft stood, from which the eye keeps its place. Returns { eye, target, up, fov }, fov the angle from top to bottom, degrees.
export function openingPose(t, P, aspect, start = P) {
  const w = smooth(0.85, 1.5, aspect), k = {};
  for (const name of Object.keys(OPENING.wide)) k[name] = mix(OPENING.tall[name], OPENING.wide[name], w);
  const u = Math.min(1, Math.max(0, t / OPENING.hold)), az = (k.az - k.drift * (0.5 - u)) * D, dist = k.dist - k.nearer * u;
  const eye = [start[0] - dist * Math.sin(az), start[1] - dist * Math.cos(az), k.high];
  // a very wide window takes in a little more, and no lens is so long or so short that it looks like another place
  const across = k.across * D * Math.min(1.12, Math.max(1, aspect / 1.9)), fov = Math.min(52, Math.max(13, (2 * Math.atan(Math.tan(across / 2) / aspect)) / D)) * D;
  const half = Math.tan(fov / 2), way = sub(P, eye), to = Math.atan2(way[0], way[1]);
  // once it rolls the craft is let run ahead in the picture, toward the middle, and the horizon with it
  const run = smooth(0, 90, Math.hypot(P[0] - start[0], P[1] - start[1])), x = mix(k.x, 0.55, run);
  const yaw = to - Math.atan((2 * x - 1) * half * aspect), pitch = Math.atan((2 * k.y - 1) * half);
  const d = [Math.sin(yaw) * Math.cos(pitch), Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch)];
  return { eye, target: add(eye, scale(d, 100)), up: [0, 0, 1], fov: fov / D };
}

// How much of the picture is still the opening's: 1 its own, 0 the page's camera. was: the share last frame; dt: s of the
// page's time since; held: whether anything keeps it (the title up, or the crew flying and the craft not yet away); taken:
// whether a person has the controls or has turned the view, who is let go to them sooner.
export function openingShare(was, dt, { held, taken }) {
  if (held && !taken) return was;
  return Math.max(0, was - dt / (taken ? OPENING.taken : OPENING.after));
}
export const eased = (share) => share * share * share * (share * (6 * share - 15) + 10);
// The lens between two, by its size on the picture and not by its angle, so that nothing seems to lurch
export const lensBetween = (a, b, k) => (2 * Math.atan(Math.exp(mix(Math.log(Math.tan((a * D) / 2)), Math.log(Math.tan((b * D) / 2)), k)))) / D;
