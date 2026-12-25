// walk-land.js — the open land told to the walk's core (orbit_walk.h, oc_walk_tile), a tile at a time, ahead of whoever
// walks through it. The land is not this file's: it asks a plan, the same one the near world is drawn from, so that what
// stops a walker is what they see. What a tile holds is a matter of its place alone, never of when it was told or by which
// way it was come to, so the same walk is the same walk however fast the page that shows it. No three.js here. MIT.
//
// A plan is an object with
//   groundAt(s, c)   m over the floor, the ground as if there were no water: carried on level over it from the shore
//   wetAt(s, c)      m of water from here to its shore, positive in the water
//   solids(s0, s1)   what stands between two places along the band: a list of
//                    { s, c, turn, l, w, h0, h1, kind }   a box, l long and w wide, turned from spinward toward the axis
//                    { s, c, r, h0, h1 }                  a post
//                    { kind: 'bridge', s, c, turn, l, w, h0, h1 }   a way over water, h0 up at its ends and h1 at its crown

import { DECK_ANGLE, HALF_S, RF, WALK_HANGAR, standing } from './ring-deck-plan.js';
import { SOLID, SOLID_FIELDS, WALK } from './walk-core.js';
import { HALF, S_RIM, wrapPi } from './walk-math.js';

export const TILE_S = S_RIM / WALK.tilesRound, TILE_C = (2 * HALF) / WALK.tilesAcross;   // m: a tile's sides
const N = WALK.tileN, KEPT = 7, FIELDS = SOLID_FIELDS.length;
const MARGIN = WALK.radius + 0.1;   // m: a solid is told to every tile it comes this near

const mod = (a, b) => ((a % b) + b) % b;
export const tileOf = (s, c) => [mod(Math.floor(mod(s, S_RIM) / TILE_S), WALK.tilesRound), Math.min(WALK.tilesAcross - 1, Math.max(0, Math.floor((c + HALF) / TILE_C)))];

// The tile's ground: [ground, water] at each corner of its squares, column by column spinward, as the core reads it.
export function groundOf(plan, i, j, out = new Float64Array(2 * (N + 1) * (N + 1))) {
  let k = 0;
  for (let x = 0; x <= N; x++) {
    const s = mod((i + x / N) * TILE_S, S_RIM);
    for (let y = 0; y <= N; y++) {
      const c = -HALF + (j + y / N) * TILE_C;
      out[k++] = plan.groundAt(s, c);
      out[k++] = plan.wetAt(s, c);
    }
  }
  return out;
}

// A solid of the plan's as the core reads one.
function fieldsOf(k) {
  if (k.kind === 'bridge') return [SOLID.bridge, k.s, k.c, k.turn || 0, k.l / 2, k.w / 2, k.h0, k.h1];
  if (k.r) return [SOLID.post, k.s, k.c, 0, k.r, k.r, k.h0 || 0, k.h1];
  return [SOLID.box, k.s, k.c, k.turn || 0, k.l / 2, k.w / 2, k.h0 || 0, k.h1];
}

// Those of a list that come near a tile, as the core reads them: { data, n, left }, left how many there was no room for,
// which is said rather than passed over (a tile holds WALK.tileSolids; the largest are kept).
export function solidsOf(list, i, j) {
  const mid = (i + 0.5) * TILE_S, c0 = -HALF + j * TILE_C - MARGIN, c1 = c0 + TILE_C + 2 * MARGIN, near = [];
  for (const k of list) {
    const a = k.r || Math.abs((k.l / 2) * Math.cos(k.turn || 0)) + Math.abs((k.w / 2) * Math.sin(k.turn || 0));
    const b = k.r || Math.abs((k.l / 2) * Math.sin(k.turn || 0)) + Math.abs((k.w / 2) * Math.cos(k.turn || 0));
    const ds = wrapPi(((k.s - mid) / S_RIM) * 2 * Math.PI) * (S_RIM / (2 * Math.PI));
    if (Math.abs(ds) < TILE_S / 2 + a + MARGIN && k.c + b > c0 && k.c - b < c1) near.push(k);
  }
  if (near.length > WALK.tileSolids) near.sort((p, q) => (q.r || Math.max(q.l, q.w)) - (p.r || Math.max(p.l, p.w)));
  const n = Math.min(near.length, WALK.tileSolids), data = new Float64Array(n * FIELDS);
  for (let k = 0; k < n; k++) data.set(fieldsOf(near[k]), k * FIELDS);
  return { data, n, left: near.length - n };
}

// What stands on the flight deck (ring-deck-plan.js has the list, for the walk to walk round), as a plan's solids: the fences, the
// crates, the sheds, the tanks, posts and trestles. Not what is over a head, nor the walk's own hangar, which the core has. Of a
// parked craft its body, for its box holds its wings, and somebody would walk into nothing under them.
const HEAD = 2.2, BODY = 2.6;
let deckThings = null;
export function deckSolids(s0, s1) {
  deckThings ||= standing().filter((b) => b.h0 < HEAD && !(b.what === 'shed' && b.s0 >= WALK_HANGAR.s0 && b.s1 <= WALK_HANGAR.s1 && b.c0 >= WALK_HANGAR.c0 && b.c1 <= WALK_HANGAR.c1))
    .map((b) => ({ kind: b.what, turn: 0, s: DECK_ANGLE * RF + (b.s0 + b.s1) / 2, c: (b.c0 + b.c1) / 2, l: b.what === 'craft' ? 2 * BODY : b.s1 - b.s0, w: b.c1 - b.c0, h0: b.h0, h1: b.h1 }));
  const mid = (s0 + s1) / 2, half = (s1 - s0) / 2;
  return deckThings.filter((q) => Math.abs(wrapPi(((q.s - mid) / S_RIM) * 2 * Math.PI) * (S_RIM / (2 * Math.PI))) < half + q.l / 2);
}
// A plan with the deck's things among its solids, and nothing else of its own over the deck, where none of the land is drawn.
const offDeck = (q) => Math.abs(wrapPi(q.s / RF - DECK_ANGLE)) * RF > HALF_S;
export const withDeck = (plan) => plan && { groundAt: (s, c) => plan.groundAt(s, c), wetAt: (s, c) => plan.wetAt(s, c), solids: (s0, s1) => plan.solids(s0, s1).filter(offDeck).concat(deckSolids(s0, s1)) };

export class LandTeller {
  // walk: a WalkCore; plan: as above, or null: then nothing is told, and off the deck the land is bare floor
  constructor(walk, plan, reach = 2) {
    this.walk = walk;
    this.plan = plan;
    this.reach = reach;                                  // tiles told each way of the walker's
    this.slots = new Int32Array(KEPT * KEPT).fill(-1);   // which tile each of the core's places holds
    this.land = new Float64Array(2 * (N + 1) * (N + 1));
    this.column = { i: -1, list: null };                 // what stands along one tile's length of the band, last asked for
    this.told = 0;
    this.left = 0;                                       // solids there was no room for: none, or the plan is too thick there
  }

  // Tell what is missing round (s, c), nearest first: the walker's own tile and those that touch it at once, and up to
  // `more` of the rest. Returns how many were told.
  round(s, c, more = 1) {
    if (!this.plan) return 0;
    const [i0, j0] = tileOf(s, c), R = this.reach;
    let n = 0;
    for (let ring = 0; ring <= R; ring++) {
      for (let a = -ring; a <= ring; a++) {
        for (let b = -ring; b <= ring; b++) {
          if (Math.max(Math.abs(a), Math.abs(b)) !== ring) continue;
          const i = mod(i0 + a, WALK.tilesRound), j = j0 + b;
          if (j < 0 || j >= WALK.tilesAcross) continue;
          const slot = (i % KEPT) * KEPT + (j % KEPT), id = i * WALK.tilesAcross + j;
          if (this.slots[slot] === id) continue;
          if (ring > 1 && more-- <= 0) return n;
          this.tell(i, j);
          this.slots[slot] = id;
          n++;
        }
      }
    }
    return n;
  }

  tell(i, j) {
    if (this.column.i !== i) this.column = { i, list: this.plan.solids(i * TILE_S - 1, (i + 1) * TILE_S + 1) };
    const { data, n, left } = solidsOf(this.column.list, i, j);
    if (left) { this.left += left; console.warn(`the walk: tile ${i}, ${j} has ${n + left} solid things and holds ${n}`); }
    if (!this.walk.tile(i, j, groundOf(this.plan, i, j, this.land), data, n)) throw new Error(`the walk's core would not take tile ${i}, ${j} of the land`);
    this.told++;
  }
}
