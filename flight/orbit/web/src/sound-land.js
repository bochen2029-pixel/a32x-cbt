// sound-land.js — the open Ring as a place to stand in, by ear: what grows, runs and stands near the listener, how loud
// each is from there and from which side. It asks the land's own plan (ring-land.js: what the drawing is made from) what lies
// about, so that a wood that is seen is a wood that is heard. Pure: no browser, no audio, nothing kept but the caller's. MIT.
//
// Four sounds make the place, each as strong as its sources are near:
//   leaves   every wood, orchard, park and garden, in the breeze. The air soon takes their high notes: a wood is heard from in
//            it and a little way off.
//   a town   its streets. Its murmur is low and the air leaves it alone, so here it is heard a very long way off (below).
//   water    the nearest shore: a line, so 3 dB less each time it is twice as far.
//   falls    where water is let down the rim walls: points, whose sound fills the fifty metres of air and then goes along it
//            (sound-ring.js, inBand).
//
// What lies about a listener counts by rings of ground, each ring twice as wide as the last. Near by, a ring twice as far off is four
// times the crowd at a quarter of the strength, and all rings count alike. But past the air's own depth what a source gives goes
// round the band and not up, and is weakened by its distance and not its distance's square: then each ring counts for twice the
// last, until the ground it skims over has taken it. So in the open Ring most of what is heard of a town is heard from far away,
// and on the bare middle of the flight deck, half a mile from anything, the whole country murmurs.

import { RING } from './core.js';
import { DECK_S0, DECK_S1, FALLS, KINDS, POOL, groundAt, waterAt, wrapS } from './ring-land.js';
import { TOP_M, arcTo, inBand } from './sound-ring.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const sat = (v) => clamp(v, 0, 1);

// Where the ground is asked for: at these distances, m, in WAYS directions; and how much each ring of it counts for, by the
// law above with a loss of 10 dB a kilometre for a murmur and 31 for leaves (chosen: the air's and the ground's together).
const RINGS = [6, 14, 32, 75, 170, 380, 800, 1600], WAYS = 10;
export function shares(perKm) {
  const w = RINGS.map((r) => {
    const from = r / 1.45, to = r * 1.45;   // near by, by its octaves; far, by its width over the air's depth
    const near = Math.log(Math.max(1, Math.min(to, TOP_M) / Math.min(from, TOP_M))), far = Math.max(0, to - Math.max(from, TOP_M)) / TOP_M;
    return (near + far) * Math.pow(10, (-perKm * r) / 10000);
  }), all = w.reduce((a, b) => a + b, 0);
  return w.map((v) => v / all);
}
const LEAF_SHARE = shares(31), TOWN_SHARE = shares(10);
export const LEAFY = { wood: 1, orchard: 0.7, park: 0.45, garden: 0.35, terrace: 0.5, heath: 0.25, field: 0.18, meadow: 0.12, town: 0.12 };   // how much there is to rustle
const SHORE_M = 4;    // m: an ear this far from the water's edge hears it full
const FALL_M = 9;     // m: and this far from a fall

export function newPlace() { return { leaves: 0, leavesPan: 0, water: 0, waterPan: 0, falls: 0, fallsPan: 0, town: 0, townPan: 0 }; }

// What is heard from (s, c), h m over the floor, by someone whose right hand points along `right` = [spinward, +c], a
// unit vector. plan: { kindAt(s, c) -> one of ring-land.js's KINDS, waterAt(s, c) -> m to the shore, inside positive,
// falls: [{ s, c, w }] }. breeze: m/s, what moves the leaves (1.1 on the mean). Into out: 0..1 each, and its side, -1..1.
export function landHeard(plan, s, c, h, right, breeze, out) {
  const up2 = Math.max(0, h - 1.7) ** 2;
  let leaves = 0, leafSide = 0, town = 0, townSide = 0;
  for (let k = 0; k < RINGS.length; k++) {
    const d = RINGS[k], far = (d * d) / (d * d + up2);   // from a height the near ground is no longer near
    for (let j = 0; j < WAYS; j++) {
      const a = (2 * Math.PI * (j + 0.37 * k)) / WAYS, ds = d * Math.cos(a), dc = d * Math.sin(a), y = c + dc;
      if (Math.abs(y) > RING.width / 2) continue;
      const kind = plan.kindAt(s + ds, y), side = Math.cos(a) * right[0] + Math.sin(a) * right[1];
      const leaf = ((LEAFY[kind] || 0) * LEAF_SHARE[k] * far) / WAYS, street = kind === 'town' ? (TOWN_SHARE[k] * far) / WAYS : 0;
      leaves += leaf; leafSide += leaf * side;
      town += street; townSide += street * side;
    }
  }
  // leaves sound as the wind on them to about the square; a town is never silent where there are streets
  out.leaves = sat(Math.sqrt(leaves) * clamp(breeze / 1.1, 0, 2.5) ** 1.5);
  out.leavesPan = leaves > 1e-6 ? clamp((1.2 * leafSide) / leaves, -0.9, 0.9) : 0;
  out.town = sat(Math.sqrt(town));
  out.townPan = town > 1e-6 ? clamp((1.2 * townSide) / town, -0.9, 0.9) : 0;

  // the shore: its distance, and the way to it by how that changes from one step to the next
  const w = plan.waterAt(s, c), edge = Math.sqrt(w * w + up2 + 1.7 * 1.7);
  out.water = Math.abs(w) < 1200 ? sat(Math.sqrt(SHORE_M / Math.max(SHORE_M, edge))) * (edge > 60 ? Math.exp(-(edge - 60) / 320) : 1) : 0;
  const gs = plan.waterAt(s + 1.5, c) - plan.waterAt(s - 1.5, c), gc = plan.waterAt(s, clamp(c + 1.5, -499, 499)) - plan.waterAt(s, clamp(c - 1.5, -499, 499)), g = Math.hypot(gs, gc), way = w > 0 ? -1 : 1;
  out.waterPan = g > 1e-6 ? clamp((way * (gs * right[0] + gc * right[1])) / g, -1, 1) * 0.75 * sat(edge / (2 * SHORE_M)) : 0;

  // the falls: all of them within two kilometres, as powers
  let falls = 0, fallSide = 0;
  for (const f of plan.falls) {
    const ds = arcTo(s, f.s), dc = f.c - c, d = Math.sqrt(ds * ds + dc * dc + up2);
    if (d > 2000) continue;
    const p = inBand(d, FALL_M) ** 2 * ((f.w || 8) / 8) * Math.exp(-d / 900);
    falls += p;
    fallSide += (p * (ds * right[0] + dc * right[1])) / Math.max(1, d);
  }
  out.falls = sat(Math.sqrt(falls));
  out.fallsPan = falls > 1e-9 ? clamp((1.1 * fallSide) / falls, -0.85, 0.85) : 0;
  return out;
}

// The Ring's own land, as the drawing, the walk and the map have it (ring-land.js). Under the flight deck its water runs in a
// culvert and is not heard: there the shores are where it comes out, past the deck's ends.
function shoreAt(s, c) {
  const at = wrapS(s);
  return at > DECK_S0 - 15 && at < DECK_S1 + 16 ? -Math.min(at - DECK_S0 + 15, DECK_S1 + 16 - at) : waterAt(at, c);
}
export const LAND_PLAN = { kindAt: (s, c) => KINDS[groundAt(s, c)], waterAt: shoreAt, falls: FALLS.map((f) => ({ s: f.s, c: f.side * POOL.c, w: f.w })) };
