// What is built on the flight deck (ring-deck-plan.js says where): the pads' bowed masts, the posts along the roads, the fences of
// slats, the sheds, the signal house, the glass walkways on their trestles, the tanks, what is stacked about. All of it is one mesh
// in one material: each corner carries what it is made of, its colour, where it is on its surface in metres, and how far it swings when the
// blast shakes the masts. Its light is the plating's own (ring-deck-floor.js, DECK_LIGHT), so that a thing and the
// deck under it are lit alike. MIT.

import * as THREE from 'three';
import {
  CLUTTER, DECK_ANGLE, FENCE, MAST, MASTS, PADS, RF, ROAD, SHEDS, SIGNAL, SOCKS, TANKS, WALKWAY, WALKWAYS, WALK_HANGAR, WALK_MAST, inRing, lamps,
} from './ring-deck-plan.js';
import { DECK_LIGHT } from './ring-deck-floor.js';
import { LAMP_LEVELS } from './ring-deck-lamps.js';
import { RING_LIGHT } from './ring-light.js';
import { DECK_AIR, DECK_SUN } from './ring-deck-sun.js';
import { rng } from './paint.js';

const f = (x) => { const t = Number(x).toFixed(5).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };
const TAU = 2 * Math.PI;

// What things are made of
export const STUFF = { paint: 0, steel: 1, sheet: 2, glass: 3, lens: 4, stripe: 5, rubber: 6, room: 7, signal: 8, light: 9, cloth: 10, slat: 11 };

// ---- a builder in the deck's own metres: (s, c, h) ------------------------------------------------------------------
export class Shapes {
  constructor() { this.pos = []; this.nor = []; this.kind = []; this.tint = []; this.idx = []; this.stuff = 0; this.colour = [0.5, 0.5, 0.5]; this.own = 0; this.sway = 0; this.at = [0, 0, 0]; this.turn = [1, 0]; }
  // what the next things are: made of, of this colour (linear), a number 0 to 1 of their own
  ink(stuff, colour, own = 0) { this.stuff = STUFF[stuff]; this.colour = colour; this.own = own; return this; }
  // where the next things are put down: their own x, y, z laid at (s, c, h), x turned `a` from spinward toward the axis
  place(s = 0, c = 0, h = 0, a = 0) { this.at = [s, c, h]; this.turn = [Math.cos(a), Math.sin(a)]; return this; }
  vertex(p, n, u, v) {
    const [cs, sn] = this.turn, s = this.at[0] + p[0] * cs - p[1] * sn, c = this.at[1] + p[0] * sn + p[1] * cs, h = this.at[2] + p[2];
    const a = DECK_ANGLE + s / RF, sa = Math.sin(a), ca = Math.cos(a), r = RF - h, ns = n[0] * cs - n[1] * sn, nc = n[0] * sn + n[1] * cs;
    this.pos.push(r * sa, c, r * ca);
    this.nor.push(ns * ca - n[2] * sa, nc, -ns * sa - n[2] * ca);
    this.kind.push(this.stuff, u, v, this.sway);
    this.tint.push(this.colour[0], this.colour[1], this.colour[2], this.own);
    return this.pos.length / 3 - 1;
  }
  // a flat four-sided face, its corners in turn; uv in metres along its first side and up its second
  quad(a, b, c, d, n = null, u0 = 0, v0 = 0) {
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], g = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    if (!n) { n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]]; const l = Math.hypot(...n) || 1; n = n.map((x) => x / l); }
    const U = Math.hypot(...e), V = Math.hypot(...g), o = this.vertex(a, n, u0, v0);
    this.vertex(b, n, u0 + U, v0); this.vertex(c, n, u0 + U, v0 + V); this.vertex(d, n, u0, v0 + V);
    this.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  // a box, x0 to x1 and so on; sides: which faces, of s S c C h H (the lesser and the greater of each)
  box(x0, x1, y0, y1, z0, z1, sides = 'sScCH') {
    if (sides.includes('C')) this.quad([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [0, 1, 0]);
    if (sides.includes('c')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
    if (sides.includes('S')) this.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]);
    if (sides.includes('s')) this.quad([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [-1, 0, 0]);
    if (sides.includes('H')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
    if (sides.includes('h')) this.quad([x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0], [0, 0, -1]);
  }
  // a round member along a run of points, each [x, y, z, radius, sway]
  tube(pts, sides = 8, cap = false) {
    const rows = [];
    let along = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1;
      d[0] /= l; d[1] /= l; d[2] /= l;
      if (i) along += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]);
      let e = Math.abs(d[2]) < 0.9 ? [d[1], -d[0], 0] : [1 - d[0] * d[0], -d[0] * d[1], -d[0] * d[2]];
      const m = Math.hypot(...e) || 1;
      e = e.map((x) => x / m);
      const g = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]], row = [];
      if (p.length > 4) this.sway = p[4];
      for (let k = 0; k <= sides; k++) { const t = (k / sides) * TAU, c = Math.cos(t), s = Math.sin(t), n = [0, 1, 2].map((q) => e[q] * c + g[q] * s); row.push(this.vertex([p[0] + n[0] * p[3], p[1] + n[1] * p[3], p[2] + n[2] * p[3]], n, (k / sides) * TAU * p[3], along)); }
      rows.push(row);
    }
    for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < sides; k++) { const a = rows[i][k], b = rows[i][k + 1], c = rows[i + 1][k], d = rows[i + 1][k + 1]; this.idx.push(a, b, c, b, d, c); }
    if (cap) { const p = pts[pts.length - 1], q = pts[pts.length - 2], d = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], l = Math.hypot(...d) || 1, n = d.map((x) => x / l), o = this.vertex(p, n, 0, 0), last = rows[rows.length - 1]; for (let k = 0; k < sides; k++) this.idx.push(last[k], last[k + 1], o); }
  }
  // a turned shape about an upright axis: profile [[radius, height], ...] from its foot up
  turned(x, y, profile, sides = 16) {
    const rows = profile.map(([r, z], i) => {
      const a = profile[Math.max(0, i - 1)], b = profile[Math.min(profile.length - 1, i + 1)], dr = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dr, dz) || 1, row = [];
      for (let k = 0; k <= sides; k++) { const t = (k / sides) * TAU, c = Math.cos(t), s = Math.sin(t); row.push(this.vertex([x + r * c, y + r * s, z], [(dz / l) * c, (dz / l) * s, -dr / l], (k / sides) * TAU * Math.max(r, 0.5), z)); }
      return row;
    });
    for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < sides; k++) { const a = rows[i][k], b = rows[i][k + 1], c = rows[i + 1][k], d = rows[i + 1][k + 1]; this.idx.push(a, b, c, b, d, c); }
  }
  geometry(G = new THREE.BufferGeometry()) {
    G.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    G.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    G.setAttribute('aKind', new THREE.Float32BufferAttribute(this.kind, 4));
    G.setAttribute('aTint', new THREE.Float32BufferAttribute(this.tint, 4));
    G.setIndex(this.idx);
    return G;
  }
  get triangles() { return this.idx.length / 3; }
}

// ---- the colours, linear (chosen) -------------------------------------------------------------------------------------
export const TONE = {
  steel: [0.34, 0.345, 0.35], dark: [0.055, 0.058, 0.064], white: [0.62, 0.61, 0.58], yellow: [0.66, 0.4, 0.035], red: [0.5, 0.05, 0.03], blue: [0.05, 0.12, 0.28], sand: [0.42, 0.36, 0.27], green: [0.08, 0.2, 0.13], orange: [0.72, 0.22, 0.03], amber: [1.0, 0.5, 0.13],
};
const STACK = [TONE.sand, TONE.green, TONE.blue, [0.33, 0.33, 0.32], [0.46, 0.15, 0.06]];

// ---- the parts ------------------------------------------------------------------------------------------------------------

function mast(G, m, tier) {
  const sides = tier > 1 ? 14 : tier ? 9 : 6, steps = tier > 1 ? 12 : tier ? 7 : 4, w = m.i * m.j > 0 ? 1 : -1, ds = m.head[0] - m.s, dc = m.head[1] - m.c;
  G.place(m.s, m.c, 0, 0);
  G.sway = 0;
  G.ink('stripe', TONE.yellow).turned(0, 0, [[1.15, 0], [1.15, 0.75], [1.05, 0.9]], sides);
  G.ink('paint', TONE.steel).turned(0, 0, [[1.05, 0.9], [0, 0.92]], sides);
  const pts = [[0, 0, 0.9, 0.5, 0], [0, 0, 6, 0.44, 0], [0, 0, 12, 0.38, 0]];
  for (let i = 1; i <= steps; i++) { const t = i / steps; pts.push([ds * t * t, dc * t * t, 12 + (MAST.tall - 12) * t, 0.38 - 0.16 * t, w * t * t]); }
  G.ink('paint', TONE.white).tube(pts, sides);
  if (tier) {   // its ladder, and a box of switches at the foot
    G.sway = 0;
    G.ink('paint', TONE.steel);
    for (const e of [-0.22, 0.22]) G.tube([[-m.i * 0.62, e, 2.2, 0.03], [-m.i * 0.56, e, 12, 0.03]], 4);
    for (let h = 2.4; h < 12; h += tier > 1 ? 0.32 : 0.8) G.tube([[-m.i * 0.6, -0.22, h, 0.018], [-m.i * 0.6, 0.22, h, 0.018]], 4);
    G.ink('paint', TONE.dark).box(-m.i * 0.95 - 0.3, -m.i * 0.95 + 0.3, 0.75, 1.15, 0, 1.5);
  }
  // the head: a ring of cans hung about the mast's end, all turned to the pad
  G.sway = w;
  G.place(m.head[0], m.head[1], MAST.tall, 0);
  const n = Math.hypot(MAST.headAlong, MAST.headAcross), away = [-m.i * MAST.headAlong / n, -m.j * MAST.headAcross / n], cans = tier ? 8 : 6, R = 1.7;
  const hoop = Array.from({ length: (tier > 1 ? 24 : 12) + 1 }, (_, i, A = (i / (tier > 1 ? 24 : 12)) * TAU) => [R * Math.cos(A), R * Math.sin(A), -0.3, 0.09]);
  G.ink('paint', TONE.steel).tube(hoop, 5);
  if (tier) for (const A of [0, TAU / 3, (2 * TAU) / 3]) G.tube([[0, 0, -0.05, 0.05], [R * Math.cos(A), R * Math.sin(A), -0.3, 0.05]], 4);
  for (let i = 0; i < cans; i++) {
    const A = ((i + 0.5) / cans) * TAU, x = R * Math.cos(A), y = R * Math.sin(A), down = 0.5, L = Math.hypot(1, down), d = [away[0] / L, away[1] / L, -down / L], len = 0.62;
    G.ink('paint', TONE.dark).tube([[x - d[0] * 0.2, y - d[1] * 0.2, -0.6 - d[2] * 0.2, 0.2], [x + d[0] * len, y + d[1] * len, -0.6 + d[2] * len, 0.32]], tier > 1 ? 10 : 6);
    G.ink('lens', [m.pad, 0, 0]);
    const e = [-away[1], away[0], 0], g = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]], o = [x + d[0] * (len - 0.03), y + d[1] * (len - 0.03), -0.6 + d[2] * (len - 0.03)], q = 0.27;
    G.quad(...[[-q, -q], [q, -q], [q, q], [-q, q]].map(([a, b]) => [0, 1, 2].map((k) => o[k] + e[k] * a + g[k] * b)), d);
  }
  G.sway = 0;
}

function post(G, l, tier) {
  const [s, c] = l.foot, ds = l.s - s, dc = l.c - c;
  G.place(s, c, 0, 0);
  G.ink('paint', TONE.dark);
  if (tier) G.box(-0.2, 0.2, -0.2, 0.2, 0, 0.5);
  G.tube([[0, 0, 0, 0.09], [0, 0, l.h - 0.6, 0.075], [ds * 0.35, dc * 0.35, l.h + 0.1, 0.06], [ds, dc, l.h + 0.12, 0.05]], tier > 1 ? 8 : 5);
  G.box(ds - 0.36, ds + 0.36, dc - 0.2, dc + 0.2, l.h, l.h + 0.16);
  G.ink('light', l.colour.map((v) => v * 9)).quad([ds - 0.3, dc + 0.15, l.h - 0.01], [ds + 0.3, dc + 0.15, l.h - 0.01], [ds + 0.3, dc - 0.15, l.h - 0.01], [ds - 0.3, dc - 0.15, l.h - 0.01], [0, 0, -1]);
}

// A pad's fences: slats between posts, leaning back from the pad, a light along the top on the side away from it.
function fence(G, pad, tier) {
  for (const j of [-1, 1]) for (const g of [-1, 1]) for (let i = 0; i < FENCE.slats; i++) {
    const at = (k, r, h) => { const a = g * (FENCE.from + ((FENCE.to - FENCE.from) * k) / FENCE.slats); return [r * Math.sin(a), j * r * Math.cos(a), h]; };
    G.place(PADS[pad], 0, 0, 0);
    const R = FENCE.r, H = FENCE.tall, back = 0.9, flip = g * j > 0, face = (a, b, c, d) => (flip ? G.quad(b, a, d, c) : G.quad(a, b, c, d));
    if (!tier) { G.ink('slat', TONE.steel); face(at(i, R, 0.1), at(i + 1, R, 0.1), at(i + 1, R + back, H), at(i, R + back, H)); continue; }
    const n = tier > 1 ? 7 : 5;
    G.ink('sheet', TONE.steel);
    for (let q = 0; q < n; q++) {   // each slat a blade, its upper edge set back
      const z0 = 0.16 + ((H - 0.3) * q) / n, z1 = z0 + ((H - 0.3) / n) * 0.62, x0 = R + back * (z0 / H), x1 = x0 + 0.34;
      face(at(i + 0.04, x0, z0), at(i + 0.96, x0, z0), at(i + 0.96, x1, z1), at(i + 0.04, x1, z1));
      face(at(i + 0.96, x0 + 0.05, z0), at(i + 0.04, x0 + 0.05, z0), at(i + 0.04, x1 + 0.05, z1), at(i + 0.96, x1 + 0.05, z1));
    }
    G.ink('paint', TONE.dark);
    G.tube([at(i, R - 0.03, 0).concat(0.07), at(i, R + back + 0.12, H).concat(0.06)], 5);
    G.tube([at(i, R + back + 1.0, 0).concat(0.05), at(i, R + back * 0.75, H * 0.72).concat(0.05)], 4);
    if (i === FENCE.slats - 1) G.tube([at(i + 1, R - 0.03, 0).concat(0.07), at(i + 1, R + back + 0.12, H).concat(0.06)], 5);
    G.ink('stripe', TONE.yellow);
    face(at(i, R + back + 0.0, H - 0.02), at(i + 1, R + back + 0.0, H - 0.02), at(i + 1, R + back + 0.1, H + 0.16), at(i, R + back + 0.1, H + 0.16));
    G.ink('light', TONE.amber.map((v) => v * 1.7));
    face(at(i + 1, R + back + 0.18, H - 0.02), at(i, R + back + 0.18, H - 0.02), at(i, R + back + 0.16, H + 0.05), at(i + 1, R + back + 0.16, H + 0.05));
  }
}

function shed(G, h, tier) {
  const L = h.s1 - h.s0, W = h.c1 - h.c0, H = h.tall, w = h.wall;
  G.place(h.s0, h.c0, 0, 0);
  G.ink('sheet', [0.3, 0.315, 0.33], 0.3);
  G.box(0, L, 0, W, 0, H + 0.6, 'scC');                                                         // outside: the back and the sides
  G.quad([L, 0, H - 2], [L, W, H - 2], [L, W, H + 0.6], [L, 0, H + 0.6], [1, 0, 0]);               // over the mouth
  G.quad([L, 0, 0], [L, 4, 0], [L, 4, H - 2], [L, 0, H - 2], [1, 0, 0]);
  G.quad([L, W - 4, 0], [L, W, 0], [L, W, H - 2], [L, W - 4, H - 2], [1, 0, 0]);
  G.ink('paint', TONE.dark);
  G.quad([0, 0, H + 0.6], [L, 0, H + 0.6], [L, W, H + 0.6], [0, W, H + 0.6], [0, 0, 1]);
  if (tier) {   // lights in its roof, in three rows, and what draws its air
    for (let i = 0; i < 3; i++) { G.ink('sheet', [0.34, 0.35, 0.36]).box(6, L - 6, 9 + i * 14, 13 + i * 14, H + 0.6, H + 2.4); G.ink('light', [0.5, 0.36, 0.2]).quad([7, 13.02 + i * 14, H + 0.9], [L - 7, 13.02 + i * 14, H + 0.9], [L - 7, 13.02 + i * 14, H + 2.1], [7, 13.02 + i * 14, H + 2.1], [0, 1, 0]); }
  }
  // inside: pale walls with their frames, lamps in rows under the roof
  G.ink('paint', [0.42, 0.41, 0.385], 0.5);
  G.quad([w, W - w, 0], [w, w, 0], [w, w, H - 0.4], [w, W - w, H - 0.4], [1, 0, 0]);
  G.quad([w, w, 0], [L, w, 0], [L, w, H - 0.4], [w, w, H - 0.4], [0, 1, 0]);
  G.quad([L, W - w, 0], [w, W - w, 0], [w, W - w, H - 0.4], [L, W - w, H - 0.4], [0, -1, 0]);
  G.quad([w, W - w, H - 0.4], [L, W - w, H - 0.4], [L, w, H - 0.4], [w, w, H - 0.4], [0, 0, -1]);
  G.quad([L - w, W - 4, 0], [L - w, w, 0], [L - w, w, H - 2], [L - w, W - 4, H - 2], [-1, 0, 0]);
  G.ink('paint', TONE.steel);
  if (tier) for (let x = 6; x < L; x += 6) { G.box(x - 0.15, x + 0.15, w, w + 0.4, 0, H - 0.4, 'sSC'); G.box(x - 0.15, x + 0.15, W - w - 0.4, W - w, 0, H - 0.4, 'sSc'); G.box(x - 0.15, x + 0.15, w, W - w, H - 1.1, H - 0.4, 'sSh'); }
  G.ink('light', [5.6, 4.5, 3.1]);
  for (let x = 9; x < L; x += tier ? 6 : 12) for (const y of [12, 26, 40]) G.quad([x - 1.3, y + 0.16, H - 1.15], [x + 1.3, y + 0.16, H - 1.15], [x + 1.3, y - 0.16, H - 1.15], [x - 1.3, y - 0.16, H - 1.15], [0, 0, -1]);
  // the mouth's edge, striped
  G.ink('stripe', TONE.yellow).quad([L + 0.02, 3.4, 0], [L + 0.02, 4, 0], [L + 0.02, 4, H - 2], [L + 0.02, 3.4, H - 2], [1, 0, 0]);
  G.quad([L + 0.02, W - 4, 0], [L + 0.02, W - 3.4, 0], [L + 0.02, W - 3.4, H - 2], [L + 0.02, W - 4, H - 2], [1, 0, 0]);
  G.ink('light', TONE.amber.map((v) => v * 2.2)).quad([L + 0.04, 4, H - 1.7], [L + 0.04, W - 4, H - 1.7], [L + 0.04, W - 4, H - 1.5], [L + 0.04, 4, H - 1.5], [1, 0, 0]);
}

function signalHouse(G, tier) {
  const { s0, s1, c0, c1, floor: F, tall: T, legs, top } = SIGNAL, C1 = c1 + 8, lean = 0.55;
  G.place();
  // four legs, splayed, tied across under the floor
  for (const x of legs) {
    for (const [c, foot] of [[c0 + 3.4, c0 + 1.2], [C1 - 3.4, C1 - 1.5]]) G.ink('paint', TONE.white).tube([[x * 1.06, foot, 0, 0.75], [x, c, F, 0.5]], tier > 1 ? 14 : 8);
    G.ink('paint', TONE.steel).tube([[x, c0 + 3.2, F - 2.3, 0.22], [x, C1 - 3.2, F - 2.3, 0.22]], 6);
    for (const foot of [c0 + 1.2, C1 - 1.5]) G.ink('stripe', TONE.yellow).turned(x * 1.06, foot, [[1.15, 0], [1.15, 0.8], [0.8, 0.95]], 12);
  }
  // the floor and the roof, thin and overhanging; between them glass that leans out over the way
  G.ink('paint', TONE.white).box(s0 - 0.6, s1 + 0.6, c0 - 0.4, C1 + 0.4, F - 0.7, F, 'sScCHh');
  G.box(s0 - 1.6, s1 + 1.6, c0 - 1.7, C1 + 1.2, F + T, F + T + 0.55, 'sScCHh');
  G.ink('light', [2.6, 1.5, 0.62]).quad([s0 - 0.5, c0 - 0.42, F - 0.5], [s1 + 0.5, c0 - 0.42, F - 0.5], [s1 + 0.5, c0 - 0.42, F - 0.34], [s0 - 0.5, c0 - 0.42, F - 0.34], [0, -1, 0]);
  G.ink('room', [0.42, 0.62, 0.8], 0.2);
  G.quad([s0, c0, F], [s1, c0, F], [s1, c0 - lean * 1.6, F + T], [s0, c0 - lean * 1.6, F + T]);
  G.quad([s1, C1, F], [s0, C1, F], [s0, C1, F + T], [s1, C1, F + T]);
  G.quad([s1, c0, F], [s1, C1, F], [s1, C1, F + T], [s1, c0 - lean * 1.6, F + T], [1, 0, 0]);
  G.quad([s0, C1, F], [s0, c0, F], [s0, c0 - lean * 1.6, F + T], [s0, C1, F + T], [-1, 0, 0]);
  // on the roof: two dishes, a turning bar, a mast; along its front three great signals, one to a pad
  G.ink('paint', TONE.steel).tube([[0, c1 + 2, F + T, 0.16], [0, c1 + 2, top, 0.07]], 6);
  for (const x of [-12, 13]) G.ink('paint', TONE.white).turned(x, c0 + 9, [[0.3, F + T + 0.5], [0.3, F + T + 1.1], [1.5, F + T + 1.2], [1.75, F + T + 2.2], [1.2, F + T + 3.3], [0, F + T + 3.7]], tier ? 14 : 8);
  G.ink('paint', TONE.dark).box(-22, -16, c0 + 4, c0 + 8, F + T + 0.5, F + T + 1.7);
  PADS.forEach((_, k) => {
    const x = (k - 1) * 6.5, y = c0 - 0.6, z = F - 2.0;
    G.ink('paint', TONE.dark).box(x - 1.35, x + 1.35, y, y + 1.1, z - 1.35, z + 1.25, 'sScCHh');
    G.ink('signal', [k, 0, 0]);
    G.quad([x - 1.15, y - 0.03, z - 1.15], [x + 1.15, y - 0.03, z - 1.15], [x + 1.15, y - 0.03, z + 1.15], [x - 1.15, y - 0.03, z + 1.15], [0, -1, 0], -1.15, -1.15);
    G.ink('paint', TONE.dark);
    if (tier) { G.box(x - 1.35, x + 1.35, y - 0.9, y, z + 1.15, z + 1.25, 'sScHh'); G.box(x - 1.35, x - 1.25, y - 0.9, y, z - 1.35, z + 1.25, 'sSc'); G.box(x + 1.25, x + 1.35, y - 0.9, y, z - 1.35, z + 1.25, 'sSc'); }
  });
  // a stair up to it at its spinward end
  G.ink('sheet', TONE.steel);
  G.quad([s1 + 14, C1 - 3.2, 0], [s1 + 14, C1 - 1.4, 0], [s1, C1 - 1.4, F], [s1, C1 - 3.2, F]);
  for (const e of [C1 - 3.2, C1 - 1.4]) G.ink('paint', TONE.yellow).tube([[s1 + 14, e, 1, 0.05], [s1, e, F + 1, 0.05]], 4);
}

function walkway(G, w, tier) {
  const { c0, c1, half: b, floor: F, tall: T, every } = WALKWAY, n = tier > 1 ? 5 : 3;
  G.place(w.s, 0, 0, 0);
  G.ink('paint', TONE.white).box(-b, b, c1, c0, F - 0.5, F, 'sSCh');
  // glass over it: a low vault, its walls drawn with the people who go along inside
  const arc = (i) => { const t = (i / n) * Math.PI; return [-b * Math.cos(t), F + 1.7 + (T - 1.7) * Math.sin(t)]; };
  G.ink('room', [1.0, 0.6, 0.28], 0.8);
  G.quad([b, c1, F], [b, c0, F], [b, c0, F + 1.7], [b, c1, F + 1.7], [1, 0, 0], c1, 0);
  G.quad([-b, c0, F], [-b, c1, F], [-b, c1, F + 1.7], [-b, c0, F + 1.7], [-1, 0, 0], -c0, 0);
  G.ink('glass', [0.7, 0.52, 0.32], 0.5);
  for (let i = 0; i < n; i++) { const p = arc(i), q = arc(i + 1); G.quad([p[0], c0, p[1]], [p[0], c1, p[1]], [q[0], c1, q[1]], [q[0], c0, q[1]]); }
  G.ink('light', [2.3, 1.55, 0.85]).quad([b + 0.02, c1, F - 0.28], [b + 0.02, c0, F - 0.28], [b + 0.02, c0, F - 0.16], [b + 0.02, c1, F - 0.16], [1, 0, 0]);
  // its trestles
  for (let c = c0 - 2; c > c1; c -= every) {
    if (Math.abs(-c - ROAD.c) < ROAD.half + 1) continue;
    G.ink('paint', TONE.white);
    for (const e of [-1, 1]) G.tube([[e * 1.5, c, 0, 0.17], [e * 0.9, c, F - 0.5, 0.14]], tier ? 7 : 4);
    if (tier) G.tube([[-1.32, c, 1.6, 0.07], [1.02, c, F - 1, 0.07]], 4), G.tube([[1.32, c, 1.6, 0.07], [-1.02, c, F - 1, 0.07]], 4);
  }
  // where people come down to the deck: a stair and a lift in a glass house, its door to the pad
  G.ink('room', [1.0, 0.62, 0.3], 0.6);
  const H = F + T + 0.1;
  G.quad([3, c0, 0], [-3, c0, 0], [-3, c0, H], [3, c0, H], [0, 1, 0]);
  G.quad([3, c0 - 6.5, 0], [3, c0, 0], [3, c0, H], [3, c0 - 6.5, H], [1, 0, 0]);
  G.quad([-3, c0, 0], [-3, c0 - 6.5, 0], [-3, c0 - 6.5, H], [-3, c0, H], [-1, 0, 0]);
  G.ink('paint', TONE.white).box(-3.3, 3.3, c0 - 6.8, c0 + 0.9, H, H + 0.3, 'sScCHh');
  G.ink('light', [3.2, 2.3, 1.4]).quad([-1.6, c0 + 0.8, H - 0.02], [1.6, c0 + 0.8, H - 0.02], [1.6, c0 + 0.3, H - 0.02], [-1.6, c0 + 0.3, H - 0.02], [0, 0, -1]);
}

function tank(G, t, tier) {
  const n = tier > 1 ? 28 : tier ? 18 : 10, R = t.r;
  G.place(t.s, t.c, 0, 0);
  G.ink('paint', TONE.dark).turned(0, 0, [[R * 0.8, 0], [R * 0.86, 1.6]], n);
  G.ink('sheet', TONE.white, 0.7).turned(0, 0, [[R * 0.7, 1.2], [R * 0.95, 2.0], [R, 3], [R, t.tall - 3.4], [R * 0.93, t.tall - 1.8], [R * 0.62, t.tall - 0.6], [0, t.tall]], n);
  if (!tier) return;
  G.ink('paint', TONE.orange).turned(0, 0, [[R + 0.03, 9.2], [R + 0.03, 10.1]], n);
  G.ink('paint', TONE.steel);
  for (const a of [0.3, 0.42]) G.tube([[(R + 0.25) * Math.cos(a), (R + 0.25) * Math.sin(a), 0, 0.07], [(R + 0.25) * Math.cos(a), (R + 0.25) * Math.sin(a), t.tall - 2.4, 0.07]], 4);
  G.tube([[R * 0.9, -1.2, 0.5, 0.22], [R * 1.15, -1.2, 0.5, 0.22], [R * 1.15, R + 4, 0.5, 0.22]], 8);
}

function sock(G, k) {
  G.place(k.s, k.c, 0, 0);
  G.ink('stripe', TONE.yellow).box(-0.3, 0.3, -0.3, 0.3, 0, 0.5);
  G.ink('paint', TONE.white).tube([[0, 0, 0.4, 0.07], [0, 0, k.tall, 0.045]], 6);
}

function walkMast(G, tier) {   // the walk's own (core/orbit_walk.h): a lattice up out of the air, a ladder on its side toward the deck's middle, two gratings
  const { s, c, tall, half: h, grates, grate: g } = WALK_MAST;
  G.place(s, c, 0, 0);
  G.ink('paint', TONE.white);
  const cs = [[-h, -h], [h, -h], [h, h], [-h, h]], bay = tier ? 2.4 : 4.8;
  for (const [x, y] of cs) G.tube([[x, y, 0, 0.08], [x, y, tall, 0.06]], tier ? 6 : 4);
  for (let z = 0; z + bay <= tall + 0.01; z += bay) cs.forEach((p, i) => { const q = cs[(i + 1) % 4]; G.tube([[...p, z + bay, 0.04], [...q, z + bay, 0.04]], 4); if (tier) G.tube([[...p, z, 0.035], [...q, z + bay, 0.035]], 4); });
  G.ink('paint', TONE.yellow);
  for (const e of [-0.24, 0.24]) G.tube([[e, -h - 0.2, 0, 0.03], [e, -h - 0.2, tall, 0.03]], 4);
  if (tier) for (let z = 0.3; z < tall; z += tier > 1 ? 0.3 : 0.6) G.tube([[-0.24, -h - 0.2, z, 0.018], [0.24, -h - 0.2, z, 0.018]], 4);
  for (const z of grates) {
    G.ink('sheet', TONE.steel).box(-g, g, -g, g, z - 0.12, z, 'sScCHh');
    G.ink('paint', TONE.yellow);
    for (const e of [0.55, 1.1]) G.tube([[-g, -g, z + e, 0.03], [g, -g, z + e, 0.03], [g, g, z + e, 0.03], [-g, g, z + e, 0.03], [-g, -g, z + e, 0.03]], 4);
  }
}

export function clutter(G) {
  for (const b of CLUTTER) {
    G.place(b.s, b.c, b.h0, 0);
    const big = b.l > 11;
    G.ink(big ? 'sheet' : 'paint', STACK[b.tone], big ? 0.9 : 0.1).box(-b.l / 2, b.l / 2, -b.w / 2, b.w / 2, big ? 0.12 : 0.1, b.tall);
    if (!big) G.ink('rubber', TONE.dark).box(-b.l / 2 + 0.1, b.l / 2 - 0.1, -b.w / 2 + 0.08, b.w / 2 - 0.08, 0, 0.12, 'sScC');
  }
}

// walks: only the hangar and the mast the walk has of its own (core/orbit_walk.h), or all but those
export function builtShapes(tier, walks = false) {
  const G = new Shapes();
  if (walks) { for (const h of SHEDS) if (h.walk) shed(G, h, tier); walkMast(G, tier); return G; }
  for (const m of MASTS) mast(G, m, tier);
  for (const l of lamps()) if (l.post) post(G, l, tier);
  PADS.forEach((_, k) => fence(G, k, tier));
  for (const h of SHEDS) if (!h.walk) shed(G, h, tier);
  signalHouse(G, tier);
  for (const w of WALKWAYS) walkway(G, w, tier);
  for (const t of TANKS) tank(G, t, tier);
  for (const k of SOCKS) sock(G, k);
  clutter(G);
  return G;
}

// ---- the material ------------------------------------------------------------------------------------------------------------

export const BUILT_VERTEX_HEAD = /* glsl */ `
  attribute vec4 aKind;        // what it is made of, where on its surface (m), how far it swings with the masts
  attribute vec4 aTint;        // its colour, and a number of its own
  uniform vec4 uSway;
  varying vec3 vPos;
  varying vec3 vN;
  varying vec3 vKind;
  varying vec4 vTint;
`;
const VERTEX = /* glsl */ `
  ${BUILT_VERTEX_HEAD}
  void main() {
    vec3 p = position;
    if (aKind.w != 0.0) {
      vec2 w = abs(aKind.w) * (aKind.w > 0.0 ? uSway.xy : uSway.zw);
      float r = length(p.xz);
      vec3 out_ = vec3(p.x, 0.0, p.z) / r;
      p += vec3(out_.z, 0.0, -out_.x) * w.x + vec3(0.0, w.y, 0.0);
    }
    vPos = p;
    vN = normal;
    vKind = aKind.xyz;
    vTint = aTint;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

// What anything that stands on the deck is lit by: p, facing n; sc and h its place. Used by what moves on it too (ring-deck-life.js).
export const STAND_LIGHT = /* glsl */ `
  uniform vec4 uFire[3];
  uniform vec3 uFireLight[3];
  vec3 standLight(vec3 p, vec3 n, vec3 up, vec2 sc, float h, float night, out vec3 best) {
    float k = nearestPad(sc.x), nu = dot(n, up);
    vec2 q = vec2(sc.x - padS(k), sc.y);
    vec4 lit = litAt(sc);
    vec3 light = lit.rgb * (0.5 + 0.42 * nu) * mix(1.0, 0.08, smoothstep(6.5, 9.5, h));
    best = up;
    float level = padLevel(k), most = 0.0;
  #if TIER == 0
    if (abs(q.x) < 110.0 && abs(q.y) < 110.0) light += LAMP_FLOOD * level * mastAt(q) * (0.55 + 0.45 * nu) * (1.0 - smoothstep(18.0, 24.0, h));
  #else
    if (h < ${f(MAST.tall - 2)} && abs(q.x) < 110.0 && abs(q.y) < 110.0) {
      for (int i = 0; i < 4; i++) {
        vec2 g = vec2(i < 2 ? 1.0 : -1.0, i == 0 || i == 2 ? 1.0 : -1.0), hd = g * vec2(${f(MAST.headAlong)}, ${f(MAST.headAcross)});
        vec2 foot = q + (q - hd) * h / (${f(MAST.tall)} - h);                          // where the light that passes here meets the plating
        float m = mastAt(foot * g);
        if (m < 0.004) continue;
        vec2 d = hd - q;
        float l = length(vec3(d, ${f(MAST.tall)} - h)), cs = (${f(MAST.tall)} - h) / l;
        vec3 spin = vec3(-up.z, 0.0, up.x), way = (spin * d.x + vec3(0.0, d.y, 0.0) + up * (${f(MAST.tall)} - h)) / l;
        float b = m / max(cs, 0.25) * level;
        light += LAMP_FLOOD * b * max(dot(n, way), 0.0);
        if (b > most) { most = b; best = way; }
      }
    }
  #endif
    light *= night;
    for (int i = 0; i < 3; i++) {
      vec3 d = uFire[i].xyz - p;
      float l2 = dot(d, d);
      if (uFireLight[i].b > 0.0 && l2 < 90000.0) light += uFireLight[i] / (l2 + 4.0) * max(dot(n, d / sqrt(l2)), 0.0) * (1.0 - smoothstep(30000.0, 90000.0, l2));
    }
    return light;
  }
`;

export const BUILT_FRAGMENT = /* glsl */ `
  ${RING_LIGHT}
  ${DECK_SUN}
  ${LAMP_LEVELS}
  ${DECK_LIGHT}
  ${STAND_LIGHT}
  varying vec3 vPos;
  varying vec3 vN;
  varying vec3 vKind;
  varying vec4 vTint;
  float edge(float d, float px) { return 1.0 - smoothstep(-0.75 * px, 0.75 * px, d); }
  float cell(float x, float w) { return (fract(x / w) - 0.5) * w; }
  float lineAt(float x, float period, float w, float px) {
    float d = abs(cell(x + 0.5 * period, period));
    return mix(edge(d - w, px), min(1.0, 2.0 * w / period), smoothstep(period * 0.3, period, px));
  }
  // A person standing or walking, dark against a light: x from their middle, y up from their feet, m; the distance to their outline.
  float person(vec2 p, float who) {
    float tall = 1.62 + 0.2 * who, w = 0.2 + 0.04 * fract(who * 7.0);
    p.y /= tall / 1.75;
    float body = max(abs(p.x) - w * (1.0 - 0.35 * (1.0 - smoothstep(0.1, 1.0, p.y))), max(p.y - 1.47, -p.y)), head = length(p - vec2(0.0, 1.63)) - 0.115;
    return min(body, head);
  }
  void main() {
    vec3 n = normalize(vN), up = upAt(vPos), v = uEye - vPos, emit = vec3(0.0), albedo = vTint.rgb;
    float far = length(v);
    v /= far;
    if (dot(n, v) < 0.0) n = -n;
    vec2 u = vKind.yz, sc = vec2((atan(vPos.x, vPos.z) - ${f(DECK_ANGLE)}) * RF, vPos.y);
    float what = floor(vKind.x + 0.5), px = max(fwidth(u.x), 1e-4), py = max(fwidth(u.y), 1e-4), p1 = max(px, py), h = RF - length(vPos.xz);
    float vis = deckReach(vPos + n * 0.4), sunUp = dot(up, uSun), rough = 0.55, metal = 0.0, own = vTint.a;
    if (vis > 0.0 && dot(n, uSun) > 0.0) vis *= deckShade(vPos + n * 0.06) * pastCraft(vPos, vPos + uSun * 6000.0, 28.0);
    float night = deckDusk(sunUp), glass = 0.0, near1 = 1.0 - smoothstep(0.02, 0.2, p1);
    float grime = 0.6 * vnoise(u * 0.7 + own * 40.0) + 0.4 * vnoise(u * vec2(2.9, 0.6) + own * 17.0);

    if (what < 0.5) {                                             // painted
      albedo *= 0.8 + 0.34 * grime;
      albedo *= 1.0 - 0.3 * exp(-h * 1.6);                        // grubby at the foot
      rough = 0.5;
    } else if (what < 1.5) { metal = 0.8; rough = 0.35; albedo *= 0.8 + 0.3 * grime;
    } else if (what < 2.5) {                                      // ribbed sheet
      float rib = own > 0.8 ? 0.28 : 0.34, w = cell(u.x, rib) / rib, fade = 1.0 - smoothstep(rib * 0.2, rib * 0.7, px);
      n = normalize(n + cross(up, n) * 0.55 * sin(w * 6.2831853) * fade);
      albedo *= (0.82 + 0.3 * grime) * (1.0 - 0.12 * lineAt(u.y, 3.0, 0.03, py)) * (1.0 - 0.22 * vnoise(vec2(u.x * 1.7, u.y * 0.12) + own * 9.0));
      rough = 0.42;
      metal = 0.25;
    } else if (what < 3.5) {                                      // glass over a lit way
      float bar = max(lineAt(u.x, 2.75, 0.06, px), lineAt(u.y, 1.6, 0.04, py));
      glass = 1.0 - bar;
      emit = vTint.rgb * mix(0.16, 0.62, night) * (0.7 + 0.5 * vnoise(vec2(u.x * 0.23, 3.0))) * glass;
      albedo = mix(vec3(0.03), vec3(0.4), bar);
      rough = 0.12;
    } else if (what < 4.5) {                                      // a flood's lens, as bright as its pad's are
      emit = LAMP_FLOOD * (0.5 + 26.0 * padLevel(vTint.r)) * night;
      albedo = vec3(0.3);
    } else if (what < 5.5) {                                      // stripes of warning
      float t = fract((u.x + u.y) / 0.9), e = p1 / 0.9;
      albedo = mix(vTint.rgb, vec3(0.03), mix(smoothstep(0.5 - e, 0.5 + e, t) * (1.0 - smoothstep(1.0 - e, 1.0 + e, t)), 0.5, smoothstep(0.3, 0.9, e)));
      albedo *= 0.75 + 0.35 * grime;
    } else if (what < 6.5) { albedo = vec3(0.022); rough = 0.8;
    } else if (what < 7.5) {
      // glass, and the lit room behind it, worked out where the look through it ends: floor, ceiling with its lamps, back wall, the people in it
      vec3 way = cross(up, n), e = vec3(dot(-v, way), dot(-v, up), max(dot(-v, -n), 0.03));
      float deep = own > 0.7 ? 4.0 : own > 0.5 ? 6.0 : 9.0, tall = own > 0.7 ? 1.7 : own > 0.5 ? 8.6 : 5.2;
      vec2 a0 = u;
      float t = deep / e.z, ty = e.y > 0.0 ? (tall - a0.y) / e.y : -a0.y / min(e.y, -1e-4);
      bool level = ty < t;
      t = min(t, ty);
      vec2 w = a0 + e.xy * t;
      float dz = e.z * t;
      vec3 room;
      if (own > 0.5) {                                            // a warm way or a stairhead: pale walls, a line of lamps
        room = vTint.rgb * (level ? (e.y > 0.0 ? vec3(1.25) : vec3(0.3)) : vec3(0.62) * (0.75 + 0.5 * step(0.5, fract(w.x / 5.5))));
        for (int i = 0; i < 2; i++) {                               // people, on two lines
          float z = (0.3 + 0.36 * float(i)) * deep, tt = z / e.z;
          if (tt > t) continue;
          vec2 q = a0 + e.xy * tt;
          float cellW = own > 0.7 ? 6.5 : 2.6, go = (float(i) * 2.0 - 1.0) * (own > 0.7 ? 1.25 : 0.0) * uTime, id = floor((q.x + go) / cellW), who = hash12(vec2(id, 7.0 + float(i) * 3.0));
          if (who > 0.62) continue;
          float x = cell(q.x + go, cellW) + (who - 0.3) * cellW * 0.6;
          room = mix(room, vTint.rgb * vec3(0.09, 0.1, 0.12), edge(person(vec2(x, q.y), fract(who * 13.0)), p1));
        }
      } else {                                                    // the signal room: dim, blue at the desks, a warm line over the back wall
        room = level ? (e.y > 0.0 ? vec3(0.1, 0.13, 0.16) + vec3(1.0, 0.72, 0.4) * 0.9 * step(0.42, abs(fract(w.x / 4.0) - 0.5)) * step(abs(dz - 5.5), 0.5) : vec3(0.05, 0.06, 0.075)) : vec3(0.15, 0.18, 0.22) + vec3(0.9, 0.55, 0.25) * 0.35 * smoothstep(2.6, 3.4, w.y);
        if (!level) room += vec3(0.1, 0.45, 0.75) * step(abs(fract(w.x / 3.2) - 0.5), 0.4) * step(abs(w.y - 1.9), 0.62) * (0.35 + 0.65 * hash12(floor(vec2(w.x / 0.4, w.y / 0.16)) + floor(uTime * 0.7)));
        float zd = 1.7, td = zd / e.z;                              // the desks under the window, lit from their faces, and the people at them
        if (td < t) {
          vec2 q = a0 + e.xy * td;
          float id = floor(q.x / 2.6), who = hash12(vec2(id, 5.0));
          float m2 = edge(person(vec2(cell(q.x, 2.6) + (who - 0.5), q.y + 0.1), who), p1) * step(who, 0.6);
          room = mix(room, vec3(0.03, 0.055, 0.075), m2);
          if (q.y < 1.05) room = mix(vec3(0.02, 0.03, 0.035), vec3(0.12, 0.5, 0.72) * 1.1, smoothstep(0.82, 1.03, q.y) * step(0.25, fract(q.x / 1.3)));
        }
      }
      float bar = max(lineAt(u.x, own > 0.7 ? 2.75 : 2.0, own > 0.5 ? 0.06 : 0.05, px), edge(min(u.y, tall - u.y) - 0.08, py));
      glass = 1.0 - bar;
      emit = room * glass * mix(0.4, 1.0, night) * (own > 0.5 ? 0.72 : 1.0);
      albedo = mix(vec3(0.02), vec3(0.45, 0.45, 0.43), bar);
      rough = 0.1;
    } else if (what < 8.5) {                                      // a signal: green for the pad that is yours, red for one that is not
      float d = length(u), k = vTint.r, mine = (1.0 - step(0.5, abs(k - uYours.x))) * uYours.y;
      vec3 c = mix(vec3(1.0, 0.05, 0.02), mix(vec3(0.1, 1.0, 0.42), vec3(1.0, 0.55, 0.08), uYours.z), mine);
      emit = c * (edge(d - 0.92, p1) * mix(1.6, 5.5, mine) * (0.75 + 0.25 * step(0.35, fract(d * 7.0))));
      albedo = vec3(0.02);
    } else if (what < 9.5) { emit = vTint.rgb * mix(0.22, 1.0, night); albedo = vec3(0.2);
    } else if (what < 10.5) {                                     // cloth: near by, its folds; and skin, which has none (own over a half)
      albedo *= 0.8 + 0.3 * grime;
      rough = 0.9;
      float near2 = own < 0.5 ? 1.0 - smoothstep(0.008, 0.03, p1) : 0.0;
      if (near2 > 0.0) {
        float fold = 0.62 * vnoise(vec2(u.x * 15.0 + own * 40.0, u.y * 5.0)) + 0.38 * vnoise(vec2(u.x * 36.0, u.y * 13.0));
        vec3 gx = dFdx(vPos), gy = dFdy(vPos), ga = cross(gy, n), gb = cross(n, gx);
        float gd = dot(gx, ga), high = 0.012 * near2 * fold;
        n = normalize(abs(gd) * n - sign(gd) * (dFdx(high) * ga + dFdy(high) * gb));
        albedo *= mix(1.0, 0.72 + 0.56 * fold, near2);
      }
    } else {                                                      // slats drawn, where they are not built
      if (fract(u.y / 0.36) > 0.68 && p1 < 0.2) discard;
      metal = 0.2;
    }

    vec3 best, lamps = standLight(vPos, n, up, sc, h, night, best);
    float open_ = mix(litAt(sc).a, 1.0, smoothstep(0.5, 5.0, h));
    vec3 light = uSunLight * max(dot(n, uSun), 0.0) * vis + fillLight(vPos, n) * open_ * (0.75 + 0.25 * dot(n, up)) + lamps;
    // the lit plating gives some back, onto what faces down and stands low
  #if TIER > 0
    light += (litAt(sc).rgb * night + LAMP_FLOOD * padLevel(nearestPad(sc.x)) * night * mastAt(abs(vec2(sc.x - padS(nearestPad(sc.x)), sc.y))) * 2.0) * 0.1 * (0.6 - 0.4 * dot(n, up)) * exp(-h * 0.12);
  #endif
    vec3 colour = albedo * light * (1.0 - 0.5 * metal);
    // a sheen: the Sun's, and the nearest flood's
    vec3 f0 = mix(vec3(0.04), albedo, metal), r = reflect(-v, n);
    float a = rough * rough, a2 = a * a, nv = max(dot(n, v), 0.03);
  #if TIER > 0
    for (int i = 0; i < 2; i++) {
      vec3 l = i == 0 ? uSun : best, hh = normalize(l + v), e = i == 0 ? uSunLight * vis : lamps;
      float nl = max(dot(n, l), 0.0), nh = max(dot(n, hh), 0.0), d = nh * nh * (a2 - 1.0) + 1.0;
      colour += e * f0 * nl * min(a2 / (d * d), 60.0) * 0.25 / (max(nl, nv) * 0.5 + 0.1);
    }
  #endif
    if (glass > 0.0) {
      float fres = 0.05 + 0.85 * graze(max(dot(v, n), 0.0));
      vec3 seen = uEarthLight * vec3(0.55, 0.75, 1.0) * 1.2 * smoothstep(0.32, 0.45, dot(r, uEarth)) + vec3(0.06) * (uLamp * 3.0 + uSunLight * max(sunUp, 0.0) * 0.5) * (1.0 - smoothstep(-0.2, 0.3, dot(r, up)));
      colour = mix(colour, colour + seen * fres, glass) + glass * uSunLight * vis * 16.0 * pow(max(dot(r, uSun), 0.0), 1400.0);
    }
    colour += emit;
    ${DECK_AIR}
  }
`;

export function builtMaterial(uniforms, tier, open, vertexShader = VERTEX) {
  return new THREE.ShaderMaterial({ vertexShader, fragmentShader: BUILT_FRAGMENT, defines: { TIER: tier, OPEN: open ? 1 : 0 }, side: THREE.DoubleSide, uniforms });
}
export function builtMesh(material, tier, walks = false) {
  const m = new THREE.Mesh(builtShapes(tier, walks).geometry(), material);
  m.frustumCulled = false;
  m.name = walks ? 'deck.walks' : 'deck.built';
  return m;
}
export { rng, WALK_HANGAR };
