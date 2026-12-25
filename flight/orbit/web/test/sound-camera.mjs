// Where the eye is, for the sound's laboratory (sound-lab-page.mjs, in a browser) and for the page stood in for (sound-stand.mjs, in
// node): main.js's camera; over the Ring's deck deck-view.js's; and on the autoland's approach autoland-view.js's, behind the craft or
// beside the pad. Pure. Not a test itself. MIT.

import { AL_PH, onApproach } from '../src/autoland-hud.js';
import { approachEye, ringFrame, standEye, velocityOver } from '../src/autoland-math.js';
import { AUTO, HUB_PORT_M, SAS } from '../src/core.js';
import { DECK_PH } from '../src/deck-hud.js';
import { RE, add, cross, dot, length, scale, sub, three, unit } from '../src/frames.js';
import { keepAbove } from '../src/view-math.js';

// L: { ctx, core, eye (a camera of the moment's own, or none), heading (kept here) }. Gives { eye, target, up }, site frame.
export function cameraPose(L, s, axes, P, up) {
  const { look } = L.ctx.input, view = L.ctx.VIEWS[L.ctx.state.view];
  if (L.eye) return L.eye(s, axes, P, up);
  if (view === 'cockpit') {
    const bodyUp = scale(axes.down, -1), eye = add(add(P, scale(axes.fwd, 11.6)), scale(bodyUp, 1.85));
    return { eye, target: add(eye, add(axes.fwd, scale(bodyUp, -0.12))), up: bodyUp };
  }
  const al = L.core.autoland, d = L.core.deck;
  if (al && (onApproach(s, al) || (Math.round(al.phase) === AL_PH.landed && d.onDeck > 0.5)) && !(s.crashed > 0)) {   // autoland-view.js, pose()
    const F = ringFrame(s), place = F.place(P), pad = al.pad >= 0 ? Math.round(al.pad) : 1;
    const e = view === 'chase' ? approachEye({ place, velocity: velocityOver(place, d), pad, toGo: al.toGo }, look) : standEye({ place, pad }, look);
    return { eye: F.point(e.eye), target: F.point(e.target), up: F.fromRing(e.up) };
  }
  if (view === 'from the Ring') {
    const eye = sub([s.ringE, s.ringN, s.ringU], scale([s.ringAxE, s.ringAxN, s.ringAxU], HUB_PORT_M + 120));
    return { eye, target: P, up: unit(add(eye, [0, 0, RE])) };
  }
  if (overDeck(s, d)) return deckPose(s, P, look);
  let h = sub(axes.fwd, scale(up, dot(axes.fwd, up)));
  if (length(h) < 0.2 && L.heading) h = L.heading;
  h = unit(h);
  L.heading = h;
  const side = cross(h, up), dir = add(scale(h, Math.cos(look.az)), scale(side, Math.sin(look.az)));
  const back = add(scale(dir, -Math.cos(look.el)), scale(up, Math.sin(look.el)));
  return { eye: keepAbove(add(P, scale(back, look.dist)), up), target: add(P, scale(up, 2.5)), up };
}

// deck-view.js, pose(): when the chase view is the deck's, and what it is then: behind the craft on its track over the deck, and some
// way over it, looking along the deck.
function overDeck(s, d) {
  const auto = Math.round(s.auto);
  return (auto === AUTO.deck && Math.round(d.phase) >= DECK_PH.depart) || auto === AUTO.takeoff || d.onDeck > 0.5 || (auto === AUTO.off && Math.round(s.sas) === SAS.deck && s.ringRange < 9000);
}
function deckPose(s, P, look) {
  const axis = [s.ringAxE, s.ringAxN, s.ringAxU], rel = sub(P, [s.ringE, s.ringN, s.ringU]), out = unit(sub(rel, scale(axis, dot(rel, axis))));
  const up = scale(out, -1), dir = add(scale(unit(cross(axis, out)), Math.cos(look.az)), scale(axis, Math.sin(look.az))), dist = Math.max(30, look.dist * 1.3);
  return { eye: add(P, add(scale(dir, dist * Math.cos(look.el)), scale(up, dist * Math.sin(look.el) + 6))), target: add(P, scale(up, 2.5)), up };
}

// three.js's matrixWorldInverse for a camera at the origin looking from eye to target, in its column order: only its turn, which is
// all the sound reads.
export function viewMatrix({ eye, target, up }) {
  const z = unit(three(sub(eye, target))), x = unit(cross(three(up), z)), y = cross(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, 0, 0, 0, 1];
}
