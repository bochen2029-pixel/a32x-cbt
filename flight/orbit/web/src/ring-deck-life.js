// What moves on the flight deck, and the craft parked on it: people in helmets and bright coats, the trucks, the wind socks. Where
// each is comes from ring-deck-crew.js; here are their shapes, each drawn as often as it is wanted in one draw, their legs and wheels moved in the
// vertex shader. Lit as everything on the deck is (ring-deck-built.js), and they cast the Sun's shadows as it does. MIT.

import * as THREE from 'three';
import { BUILT_FRAGMENT, Shapes, TONE } from './ring-deck-built.js';
import { halfSpan, lowY, topY } from './craft-shape.js';
import { DYE, KINDS, POSE, person as someone, phaseAt } from './folk-shape.js';
import { SIZE } from './ring-deck-crew.js';
import { DECK_ANGLE, MAST, MASTS, PADS, RF, SISTERS, SOCKS, STANDS, inRing } from './ring-deck-plan.js';

const f = (x) => { const t = Number(x).toFixed(5).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };
const TAU = 2 * Math.PI;

// ---- shapes in their own axes: x ahead, y to the left of it as the deck's c runs, z up ------------------------------------
class Own extends Shapes {
  constructor() { super(); this.limb = []; this.part = 0; }
  vertex(p, n, u, v) {
    this.pos.push(p[0], p[1], p[2]);   // a tube's points carry a radius too
    this.nor.push(n[0], n[1], n[2]);
    this.kind.push(this.stuff, u, v, 0);
    this.tint.push(this.colour[0], this.colour[1], this.colour[2], this.own);
    this.limb.push(this.part);
    return this.pos.length / 3 - 1;
  }
  geometry() { const g = super.geometry(new THREE.InstancedBufferGeometry()); g.setAttribute('aLimb', new THREE.Float32BufferAttribute(this.limb, 1)); return g; }
}

// One of the crew: folk-shape.js's, in a coat with bright bands, a helmet, goggles and gloves, put into these axes and made of what the rest of the
// deck is made of. The limb a corner goes with is the shape's own bone, over PERSON, by which the shader knows a person from a truck.
const PERSON = 10;
function person(tier) {
  const G = new Own(), COAT = [1, 1, 1], { kit, bones, dyes } = someone(KINDS.crew, tier > 1 ? 1 : tier ? 0.62 : 0.42);
  const made = {
    [DYE.top]: ['cloth', COAT, 0.97], [DYE.legs]: ['cloth', [0.05, 0.055, 0.065], 0.2], [DYE.shoes]: ['rubber', TONE.dark], [DYE.glove]: ['rubber', TONE.dark], [DYE.band]: ['light', [0.62, 0.62, 0.55], 0.3],
    [DYE.helmet]: ['paint', COAT, 0.93], [DYE.glass]: ['glass', [0.02, 0.022, 0.026], 0.1], [DYE.lamp]: ['light', [3.2, 3.0, 2.6], 0.3], [DYE.wand]: ['light', [9, 2.6, 0.35], 0.9],
    [DYE.skin]: ['cloth', [0.4, 0.245, 0.17], 0.6], [DYE.hair]: ['cloth', [0.03, 0.02, 0.015], 0.6],
  };
  made[DYE.face] = made[DYE.ear] = made[DYE.skin];
  for (let i = 0; i < kit.nv; i++) {
    const p = i * 3, q = i * 4;
    G.ink(...made[dyes[i]]);
    G.part = PERSON + bones[i];
    G.vertex([kit.pos[p], -kit.pos[p + 2], kit.pos[p + 1]], [kit.nor[q] / 127, -kit.nor[q + 2] / 127, kit.nor[q + 1] / 127], kit.uv[i * 2], kit.uv[i * 2 + 1]);
    G.kind[q + 3] = dyes[i] === DYE.band || dyes[i] === DYE.lamp || dyes[i] === DYE.wand ? 0 : 1 - kit.look[q + 1] / 255;   // how much of the sky it does not see
  }
  G.part = 0;
  for (let i = 0; i < kit.ni; i++) G.idx.push(kit.idx[i]);
  return G;
}

function wheels(G, xs, y, r, tier) { G.ink('rubber', TONE.dark); const n = tier > 1 ? 16 : tier ? 10 : 6; for (const x of xs) for (const g of [-1, 1]) { G.tube([[x, g * (y - 0.16), r, r], [x, g * (y + 0.16), r, r]], n); const o = G.vertex([x, g * (y + 0.165), r], [0, g, 0], 0, 0), row = []; for (let k = 0; k <= n; k++) { const t = (k / n) * TAU; row.push(G.vertex([x + r * Math.cos(t), g * (y + 0.16), r + r * Math.sin(t)], [0, g, 0], 0, 0)); } for (let k = 0; k < n; k++) G.idx.push(o, row[k], row[k + 1]); } }
// A cab's glass and body from a side profile: [[x, z], ...] round it, half its width at each
function pressed(G, pts, half, n = null) {
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; G.quad([a[0], half, a[1]], [a[0], -half, a[1]], [b[0], -half, b[1]], [b[0], half, b[1]]); }
  for (const g of [-1, 1]) { const m = [pts.reduce((t, p) => t + p[0], 0) / pts.length, pts.reduce((t, p) => t + p[1], 0) / pts.length], o = G.vertex([m[0], g * half, m[1]], [0, g, 0], m[0], m[1]), row = pts.map((p) => G.vertex([p[0], g * half, p[1]], [0, g, 0], p[0], p[1])); for (let i = 0; i < pts.length; i++) G.idx.push(o, row[i], row[(i + 1) % pts.length]); }
  void n;
}
const lampsOn = (G, x0, x1, y, z) => {   // head lamps ahead, red behind
  G.ink('light', [7, 6.6, 5.8], 0.5); for (const g of [-1, 1]) G.box(x1 - 0.02, x1 + 0.02, g * y - 0.16, g * y + 0.16, z - 0.08, z + 0.08, 'SCcH');
  G.ink('light', [4.2, 0.22, 0.1], 0.5); for (const g of [-1, 1]) G.box(x0 - 0.02, x0 + 0.02, g * y - 0.16, g * y + 0.16, z - 0.05, z + 0.05, 'sCcH');
};
const BEACON = [];   // where each truck's turning lamp is, by type: filled as they are made
export const TRUCK_TYPES = ['tug', 'cart', 'power', 'tanker', 'bus', 'fire'];
function truck(type, tier) {
  const G = new Own(), glass = [0.05, 0.06, 0.07];
  if (type === 'tug' || type === 'cart' || type === 'power') {
    G.ink('paint', TONE.yellow, 0.2);
    pressed(G, [[-2.5, 0.36], [2.5, 0.36], [2.55, 0.86], [2.3, 0.98], [-2.3, 0.98], [-2.55, 0.86]], 1.16);
    G.ink('paint', TONE.dark, 0.2).box(-2.2, 0.1, -0.8, 0.8, 0.98, 1.12);
    G.ink('paint', TONE.yellow, 0.2).box(0.55, 1.95, -1.0, 1.0, 0.98, 1.2);
    G.ink('glass', glass, 0.1); pressed(G, [[0.6, 1.2], [1.9, 1.2], [1.78, 2.02], [0.66, 2.02]], 0.94);
    G.ink('paint', TONE.yellow, 0.2).box(0.52, 1.9, -1.02, 1.02, 2.02, 2.12);
    G.ink('stripe', TONE.yellow).box(-2.56, -2.5, -1.1, 1.1, 0.45, 0.9, 'sCcH');
    wheels(G, [-1.6, 1.6], 1.0, 0.44, tier);
    lampsOn(G, -2.57, 2.57, 0.8, 0.8);
    BEACON[type === 'tug' ? 0 : type === 'cart' ? 1 : 2] = [1.2, 0, 2.26];
    if (type === 'cart') for (let i = 0; i < 3; i++) { const x = -5.2 - i * 3.6; G.ink('paint', TONE.steel, 0.2).box(x - 1.5, x + 1.5, -0.95, 0.95, 0.5, 0.62, 'sScCHh'); G.ink('sheet', [TONE.blue, TONE.sand, TONE.green][i], 0.3).box(x - 1.3, x + 1.3, -0.8, 0.8, 0.62, 1.7); G.ink('paint', TONE.dark).tube([[x + 1.5, 0, 0.5, 0.05], [x + 2.1, 0, 0.5, 0.05]], 4); wheels(G, [x - 1.0, x + 1.0], 0.85, 0.25, tier); }
    if (type === 'power') { G.ink('paint', TONE.steel, 0.2).box(-6.6, -3.1, -1.05, 1.05, 0.5, 0.66, 'sScCHh'); G.ink('sheet', TONE.white, 0.3).box(-6.5, -3.2, -0.98, 0.98, 0.66, 2.15); G.ink('light', [0.5, 1.7, 1.0], 0.4).box(-3.6, -3.24, -1.0, -0.98, 1.2, 1.7, 'c'); G.ink('stripe', TONE.yellow).box(-6.52, -3.18, -1.0, 1.0, 0.66, 0.86); wheels(G, [-5.8, -3.9], 0.95, 0.36, tier); }
  } else if (type === 'tanker') {
    G.ink('paint', TONE.white, 0.2); pressed(G, [[2.7, 0.5], [5.1, 0.5], [5.15, 1.5], [4.6, 2.7], [2.7, 2.75]], 1.25);
    G.ink('glass', glass, 0.1).box(4.0, 5.0, -1.27, 1.27, 1.55, 2.35, 'cC'); G.quad([5.17, -1.1, 1.5], [5.17, 1.1, 1.5], [4.68, 1.1, 2.6], [4.68, -1.1, 2.6]);
    G.ink('paint', TONE.dark).box(-5.2, 2.7, -1.0, 1.0, 0.55, 0.8);
    G.ink('sheet', TONE.white, 0.7).tube([[-5.1, 0, 1.95, 0.3], [-4.9, 0, 1.95, 1.05], [-4.6, 0, 1.95, 1.2], [2.0, 0, 1.95, 1.2], [2.3, 0, 1.95, 1.05], [2.5, 0, 1.95, 0.3]], tier > 1 ? 20 : 10);
    G.ink('paint', TONE.orange, 0.2).tube([[-1.6, 0, 1.95, 1.21], [-0.9, 0, 1.95, 1.21]], tier > 1 ? 20 : 10);
    wheels(G, [-4.1, -2.9, 3.8], 1.1, 0.52, tier); lampsOn(G, -5.22, 5.17, 1.0, 0.85); BEACON[3] = [3.4, 0, 2.88];
  } else if (type === 'bus') {
    G.ink('paint', TONE.white, 0.2).box(-5.6, 5.6, -1.4, 1.4, 0.4, 1.1, 'sScCh'); G.box(-5.6, 5.6, -1.4, 1.4, 2.9, 3.15);
    G.ink('room', [1.0, 0.66, 0.34], 0.8);
    G.quad([5.6, 1.4, 1.1], [-5.6, 1.4, 1.1], [-5.6, 1.4, 2.9], [5.6, 1.4, 2.9], [0, 1, 0]); G.quad([-5.6, -1.4, 1.1], [5.6, -1.4, 1.1], [5.6, -1.4, 2.9], [-5.6, -1.4, 2.9], [0, -1, 0]);
    G.quad([5.6, -1.4, 1.1], [5.6, 1.4, 1.1], [5.6, 1.4, 2.9], [5.6, -1.4, 2.9], [1, 0, 0]); G.quad([-5.6, 1.4, 1.1], [-5.6, -1.4, 1.1], [-5.6, -1.4, 2.9], [-5.6, 1.4, 2.9], [-1, 0, 0]);
    G.ink('paint', TONE.blue, 0.2).box(-5.62, 5.62, -1.42, 1.42, 0.62, 0.82, 'sScC');
    wheels(G, [-3.8, 3.8], 1.22, 0.5, tier); lampsOn(G, -5.62, 5.62, 1.1, 0.75); BEACON[4] = [4.6, 0, 3.3];
  } else {
    G.ink('paint', TONE.red, 0.2); pressed(G, [[2.6, 0.6], [5.4, 0.6], [5.45, 1.8], [4.9, 3.2], [2.6, 3.2]], 1.4);
    G.ink('glass', glass, 0.1).box(3.4, 5.0, -1.42, 1.42, 1.9, 2.8, 'cC'); G.quad([5.47, -1.2, 1.8], [5.47, 1.2, 1.8], [4.96, 1.2, 3.05], [4.96, -1.2, 3.05]);
    G.ink('paint', TONE.red, 0.2).box(-5.4, 2.6, -1.4, 1.4, 0.7, 2.7); G.ink('paint', TONE.white, 0.2).box(-5.42, 2.62, -1.42, 1.42, 1.5, 1.75, 'sScC');
    G.ink('sheet', TONE.steel, 0.3).box(-4.8, 2.0, -1.43, 1.43, 0.85, 1.4, 'cC');
    G.ink('paint', TONE.steel, 0.2).tube([[1.2, 0, 2.7, 0.2], [1.2, 0, 3.2, 0.18], [2.6, 0, 3.75, 0.11], [4.6, 0, 3.7, 0.09]], 8, true);
    for (const y of [-0.5, 0.5]) G.tube([[-5.0, y, 2.85, 0.05], [1.0, y, 2.85, 0.05]], 4);
    wheels(G, [-4.0, -2.6, 3.9], 1.25, 0.62, tier); lampsOn(G, -5.42, 5.47, 1.1, 1.0); BEACON[5] = [3.6, 0.7, 3.4];
  }
  return G;
}

// Another craft, parked: a hull lofted from rings, wings, fins, its legs. type 0 a tender: short, blunt, high-shouldered; 1 a hauler: a long
// boxed waist with its drums, four bells behind.
function parked(type, tier) {
  const G = new Own(), n = tier > 1 ? 24 : tier ? 14 : 8;
  const loft = (st, sq) => {   // stations: [x, half width, half height, middle's height]
    const R = st.map(([x, a, b, z], i) => { const row = [], p = st[Math.max(0, i - 1)], q = st[Math.min(st.length - 1, i + 1)], dx = q[0] - p[0], da = (q[1] + q[2] - p[1] - p[2]) / 2; for (let k = 0; k <= n; k++) { const t = (k / n) * TAU, c = Math.cos(t), s = Math.sin(t), e = sq, y = Math.sign(c) * Math.abs(c) ** e * a, h = Math.sign(s) * Math.abs(s) ** e * b, l = Math.hypot(c, s, da / (Math.abs(dx) || 1)); row.push(G.vertex([x, y, z + h], [(-da / (dx || 1)) / l, c / l, s / l], (k / n) * TAU * (a + b) / 2, x)); } return row; });
    for (let i = 0; i + 1 < R.length; i++) for (let k = 0; k < n; k++) { const a = R[i][k], b = R[i][k + 1], c = R[i + 1][k], d = R[i + 1][k + 1]; G.idx.push(a, b, c, b, d, c); }
  };
  const wing = (pts, t) => { for (const g of [-1, 1]) { const [a, b, c, d] = pts.map(([x, y, z]) => [x, y * g, z]); G.quad(a, b, c, d); const o = (p) => [p[0], p[1], p[2] - t]; G.quad(o(a), o(b), o(c), o(d)); G.quad(a, o(a), o(b), b); G.quad(b, o(b), o(c), c); G.quad(c, o(c), o(d), d); } };
  const leg = (x, y, h, r) => { G.ink('paint', TONE.steel, 0.2).tube([[x, y, 0.4, 0.09], [x, y * 0.85, h, 0.13]], 6); G.ink('rubber', TONE.dark).tube([[x, y - 0.2, r, r], [x, y + 0.2, r, r]], n / 2, true); };
  if (!type) {
    G.ink('paint', TONE.white, 0.4); loft([[11.4, 0.1, 0.1, 2.9], [10.6, 0.9, 0.7, 2.95], [8.6, 1.7, 1.25, 3.1], [4, 2.25, 1.6, 3.3], [-3, 2.4, 1.65, 3.4], [-8, 2.2, 1.45, 3.5], [-9.4, 1.9, 1.2, 3.55]], 0.85);
    G.ink('paint', TONE.dark, 0.2); loft([[-9.4, 1.9, 1.2, 3.55], [-9.3, 1.2, 0.8, 3.55], [-8.6, 0.2, 0.2, 3.55]], 0.85);
    G.ink('glass', [0.03, 0.035, 0.04], 0.1); loft([[10.1, 0.7, 0.3, 3.55], [8.9, 1.15, 0.55, 3.9], [7.2, 1.2, 0.6, 4.25], [6.2, 0.8, 0.2, 4.55]], 0.9);
    G.ink('paint', TONE.white, 0.5); wing([[2, 2.0, 2.7], [-6.8, 2.0, 2.8], [-8.6, 8.6, 3.5], [-5.6, 8.6, 3.5]], 0.28);
    G.ink('paint', TONE.orange, 0.5); wing([[-4.8, 1.5, 4.6], [-9.2, 1.4, 4.6], [-10.6, 2.9, 7.8], [-8.4, 2.9, 7.8]], 0.2);
    G.ink('paint', TONE.steel, 0.2); for (const y of [-0.9, 0.9]) G.tube([[-9.2, y, 3.5, 0.62], [-10.6, y, 3.5, 0.78]], n / 2);
    leg(7.6, 0, 2.2, 0.36); leg(-3.8, 2.4, 2.4, 0.46); leg(-3.8, -2.4, 2.4, 0.46);
  } else {
    G.ink('paint', [0.5, 0.42, 0.3], 0.4); loft([[14.2, 0.2, 0.2, 3.4], [13.4, 1.4, 1.0, 3.4], [11.4, 2.3, 1.7, 3.6], [8.4, 2.5, 1.9, 3.7], [8.2, 1.2, 1.2, 3.7]], 0.6);
    G.ink('glass', [0.03, 0.035, 0.04], 0.1); loft([[13.0, 1.1, 0.35, 4.2], [11.9, 1.9, 0.6, 4.6], [10.4, 2.0, 0.55, 5.1], [9.8, 1.6, 0.2, 5.4]], 0.6);
    G.ink('paint', TONE.steel, 0.2); for (const y of [-1.0, 1.0]) for (const z of [2.7, 4.7]) G.tube([[8.4, y, z, 0.16], [-8.4, y, z, 0.16]], 6);
    for (let i = 0; i < 3; i++) for (const g of [-1, 1]) { G.ink('sheet', [TONE.white, TONE.blue, TONE.sand][(i + (g > 0)) % 3], 0.6).tube([[6.9 - i * 5, g * 2.2, 3.7, 0.4], [6.6 - i * 5, g * 2.2, 3.7, 1.35], [3.0 - i * 5, g * 2.2, 3.7, 1.35], [2.7 - i * 5, g * 2.2, 3.7, 0.4]], n / 2 + 4); }
    G.ink('paint', [0.5, 0.42, 0.3], 0.4); loft([[-8.2, 2.4, 1.9, 3.7], [-11.4, 2.6, 2.0, 3.7], [-12.2, 2.2, 1.7, 3.7]], 0.6);
    G.ink('paint', TONE.dark, 0.2); for (const y of [-1.2, 1.2]) for (const z of [2.75, 4.65]) G.tube([[-12.0, y, z, 0.5], [-13.8, y, z, 0.85]], n / 2);
    wing([[-8.6, 2.2, 5.2], [-12.0, 2.2, 5.2], [-13.0, 6.2, 7.6], [-11.2, 6.2, 7.6]], 0.2);
    for (const [x, y] of [[10.6, 2.6], [10.6, -2.6], [-10, 3.2], [-10, -3.2]]) leg(x, y, 2.4, 0.42);
  }
  return G;
}

// The craft's own sister, by its own shape's functions (craft-shape.js), cut coarse: white above, dark tiles below, its fins in its owner's colour, on its wheels.
function sister(tier) {
  const G = new Own(), nx = tier > 1 ? 30 : tier ? 20 : 9, nz = tier > 1 ? 14 : tier ? 10 : 5, UP = 3;   // m: its middle over its wheels' feet
  const face = (y, over) => {
    const at = (i, k) => { const x = 16.4 - (31.7 * i) / nx, z = (1 - (2 * k) / nz) * halfSpan(x) * 0.995; return [x, z, UP + y(x, z)]; }, R = [];
    for (let i = 0; i <= nx; i++) { const row = []; for (let k = 0; k <= nz; k++) { const p = at(i, k), a = at(Math.max(0, i - 0.5), k), b = at(Math.min(nx, i + 0.5), k), c = at(i, Math.max(0, k - 0.5)), d = at(i, Math.min(nz, k + 0.5)), u = [0, 1, 2].map((j) => a[j] - b[j]), v = [0, 1, 2].map((j) => c[j] - d[j]); let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1, s = (n[2] > 0) === over ? 1 / l : -1 / l; row.push(G.vertex(p, n.map((q) => q * s), p[0], p[1])); } R.push(row); }
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const a = R[i][k], b = R[i][k + 1], c = R[i + 1][k], d = R[i + 1][k + 1]; G.idx.push(a, b, c, b, d, c); }
  };
  G.ink('paint', TONE.white, 0.5); face(topY, true);
  G.ink('paint', TONE.dark, 0.2); face(lowY, false);
  G.ink('glass', [0.03, 0.035, 0.04], 0.1).box(8.2, 11.6, -0.72, 0.72, UP + 1.0, UP + 1.42, 'sScCH');
  for (const g of [-1, 1]) {
    G.ink('paint', [1, 1, 1], 0.97).quad([-10.6, g * 4.1, 4.3], [-15.2, g * 4.1, 4.3], [-16.2, g * 5.6, 8.1], [-14.2, g * 5.6, 8.1]);
    G.ink('paint', TONE.steel, 0.2).tube([[-15.2, g * 1.35, UP, 1.0], [-17.6, g * 1.35, UP, 0.92]], tier > 1 ? 16 : 8);
    G.ink('rubber', TONE.dark).tube([[-3, g * 3.5 - 0.22, 0.45, 0.45], [-3, g * 3.5 + 0.22, 0.45, 0.45]], 8, true); G.ink('paint', TONE.steel, 0.2).tube([[-3, g * 3.5, 0.45, 0.1], [-3, g * 3.4, 2.4, 0.13]], 5);
  }
  G.ink('rubber', TONE.dark).tube([[10, -0.2, 0.45, 0.45], [10, 0.2, 0.45, 0.45]], 8, true); G.ink('paint', TONE.steel, 0.2).tube([[10, 0, 0.45, 0.09], [10, 0, 2.3, 0.12]], 5);
  return G;
}
const BANDS = [[0.5, 0.1, 0.05], [0.06, 0.2, 0.36], [0.07, 0.3, 0.26], [0.45, 0.3, 0.05]];

// A wind sock: a cone of cloth hung from a hoop at the head of its post; the shader hangs it dead or stands it in the wind.
function sockCloth(tier) {
  const G = new Own(), n = tier > 1 ? 14 : 8, m = 8, rows = [];
  for (let i = 0; i <= m; i++) { const u = i / m, r = 0.42 * (1 - 0.55 * u), row = []; G.ink('cloth', i % 2 ? TONE.orange : [0.75, 0.74, 0.7], 0.2); for (let k = 0; k <= n; k++) { const t = (k / n) * TAU; row.push(G.vertex([u * 2.9, r * Math.cos(t), r * Math.sin(t)], [0.15, Math.cos(t), Math.sin(t)], u * 2.9, k)); } rows.push(row); }
  for (let i = 0; i < m; i++) for (let k = 0; k < n; k++) { const a = rows[i][k], b = rows[i][k + 1], c = rows[i + 1][k], d = rows[i + 1][k + 1]; G.idx.push(a, b, c, b, d, c); }
  return G;
}

// ---- the dark that people and trucks lay on the plating: under each, and from each of the pad's four floods a long thin one ----------------
// by night only; by day the Sun's are drawn (ring-deck-shade.js).
const DARK = 640;
class Darks {
  constructor(uniforms) {
    const g = new THREE.InstancedBufferGeometry(), at = (k) => new THREE.InstancedBufferAttribute(new Float32Array(DARK * k), k).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = { aDark: at(4), aLie: at(4), aHow: at(4) };
    for (const [k, a] of Object.entries(this.at)) g.setAttribute(k, a);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6,
      vertexShader: /* glsl */ `
        attribute vec4 aDark;        // where it starts, the Ring's frame, m; how long
        attribute vec4 aLie;         // the sine and cosine of its angle round the Ring, and of which way it lies
        attribute vec4 aHow;         // half its width at the start and at the end, how dark, 1: a blot under a thing (its middle at the start)
        varying vec2 vAt;
        varying vec2 vHow;
        void main() {
          float along = aHow.w > 0.5 ? (position.x - 0.5) * aDark.w : position.x * aDark.w, half_ = mix(aHow.x, aHow.y, position.x), sn = aLie.z, cs = aLie.w;
          float s = along * cs - position.y * half_ * sn, h = 0.012 + s * s * ${f(0.5 / RF)};
          vec3 at = aDark.xyz + vec3(s * aLie.y - h * aLie.x, along * sn + position.y * half_ * cs, -s * aLie.x - h * aLie.y);
          vAt = vec2(position.x, position.y);
          vHow = aHow.zw;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vAt;
        varying vec2 vHow;
        void main() {
          float across = 1.0 - smoothstep(0.35, 1.0, abs(vAt.y)), a = vHow.y > 0.5 ? across * smoothstep(0.0, 0.3, vAt.x) * (1.0 - smoothstep(0.7, 1.0, vAt.x)) : across * (1.0 - 0.75 * vAt.x) * (1.0 - smoothstep(0.8, 1.0, vAt.x));
          gl_FragColor = vec4(0.0, 0.0, 0.0, vHow.x * a);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.name = 'deck.darks';
  }
  begin() { this.n = 0; }
  put(s, c, turn, long, w0, w1, dark, blot = 0) { if (this.n >= DARK) return; const a = DECK_ANGLE + s / RF; this.at.aDark.array.set([...inRing(s, c, 0), long], this.n * 4); this.at.aLie.array.set([Math.sin(a), Math.cos(a), Math.sin(turn), Math.cos(turn)], this.n * 4); this.at.aHow.array.set([w0, w1, dark, blot], this.n * 4); this.n++; }
  end() { this.mesh.geometry.instanceCount = this.n; this.mesh.visible = this.n > 0; for (const a of Object.values(this.at)) a.needsUpdate = true; }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

// ---- drawn --------------------------------------------------------------------------------------------------------------------

const MOVE_HEAD = /* glsl */ `
  attribute vec4 aKind;
  attribute vec4 aTint;
  attribute float aLimb;
  attribute vec3 aPlace;       // its foot, in the Ring's frame, m
  attribute vec4 aWay;         // the sine and cosine of its angle round the Ring, and of its turn from spinward toward the axis (worked out on the page: a card's own are loose at 5 km)
  attribute vec4 aGait;        // how fast they go, m/s; where in the stride, rad; what the arms do; how large. Cloth: its own number in the second, 6 in the third
  attribute vec3 aCoat;
  uniform float uTime;
  uniform float uAirborne;     // 1 where there is air to stand a wind sock
`;
const MOVE = /* glsl */ `
  ${POSE}
  void moved(out vec3 p, out vec3 n) {
    p = position; n = normal;
    if (aGait.z > 5.5) {                                                                         // cloth: along x from its hoop, lifted as far as the air will
      float u = p.x / 2.9, wind = uAirborne * (0.78 + 0.14 * sin(uTime * 0.7 + aGait.y) + 0.06 * sin(uTime * 2.3 + aGait.y)), droop = mix(1.5, 0.16, wind) + 0.12 * wind * sin(u * 5.0 - uTime * 5.0 + aGait.y);
      p = vec3(p.x * cos(droop), p.y * mix(0.35, 1.0, wind) + 0.12 * wind * u * sin(u * 6.0 - uTime * 6.3), p.z * mix(0.5, 1.0, wind) * cos(droop) - p.x * sin(droop));
      n = normalize(vec3(n.x * cos(droop) + n.z * sin(droop), n.y, n.z * cos(droop)));
    } else if (aLimb > ${f(PERSON - 0.5)}) {                                                          // a person, posed in their shape's own axes
      vec3 q = vec3(p.x, p.z, -p.y), m = vec3(n.x, n.z, -n.y);
      pose(q, m, aLimb - ${f(PERSON)}, aGait.y, aGait.x, aGait.z, uTime, 0.0);
      p = vec3(q.x, -q.z, q.y);
      n = vec3(m.x, -m.z, m.y);
    }
    p *= aGait.w;
  }
  void onDeck(vec3 p, vec3 n, out vec3 at, out vec3 way) {
    float sa = aWay.x, ca = aWay.y, sn = aWay.z, cs = aWay.w, s = p.x * cs - p.y * sn, h = p.z + s * s * ${f(0.5 / RF)}, ns = n.x * cs - n.y * sn;
    at = aPlace + vec3(s * ca - h * sa, p.x * sn + p.y * cs, -s * sa - h * ca);
    way = vec3(ns * ca - n.z * sa, n.x * sn + n.y * cs, -ns * sa - n.z * ca);
  }
`;
const LIFE_VERTEX = /* glsl */ `
  ${MOVE_HEAD}
  varying vec3 vPos;
  varying vec3 vN;
  varying vec3 vKind;
  varying vec4 vTint;
  ${MOVE}
  void main() {
    vec3 p, n;
    moved(p, n);
    onDeck(p, n, vPos, vN);
    vKind = aKind.xyz;
    vTint = aTint;
    if (aTint.a > 0.9 && aTint.r > 0.99) vTint = vec4(aTint.a > 0.95 ? aCoat : mix(aCoat, vec3(0.7), 0.55), 0.1);      // a person's coat, and their helmet
    vTint.rgb *= 1.0 - aKind.w;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vPos, 1.0);
  }
`;
const DEPTH_VERTEX = /* glsl */ `
  ${MOVE_HEAD}
  ${MOVE}
  void main() { vec3 p, n, at, way; moved(p, n); onDeck(p, n, at, way); gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0); }
`;

export const COATS = [[0.85, 0.24, 0.02], [0.62, 0.66, 0.03], [0.85, 0.24, 0.02], [0.05, 0.2, 0.5], [0.62, 0.05, 0.03], [0.7, 0.7, 0.66]];

export class Life {
  // uniforms: the deck's; tier: its level; open: whether there is air; shade: the Sun's shadows (ring-deck-shade.js), or null
  constructor(uniforms, tier, open, shade) {
    this.group = new THREE.Group();
    this.own = { uAirborne: { value: open ? 1 : 0 } };
    const all = { ...uniforms, ...this.own };
    this.material = new THREE.ShaderMaterial({ vertexShader: LIFE_VERTEX, fragmentShader: BUILT_FRAGMENT, defines: { TIER: tier, OPEN: open ? 1 : 0, ...(shade ? { SHADE: 1 } : {}) }, side: THREE.DoubleSide, uniforms: all });
    this.depth = shade ? new THREE.ShaderMaterial({ vertexShader: DEPTH_VERTEX, fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }', side: THREE.DoubleSide, uniforms: { uTime: uniforms.uTime, uAirborne: this.own.uAirborne } }) : null;
    this.sets = {};
    const make = (name, shape, most) => {
      const g = shape.geometry(), at = (k) => new THREE.InstancedBufferAttribute(new Float32Array(most * k), k).setUsage(THREE.DynamicDrawUsage);
      const a = { aPlace: at(3), aWay: at(4), aGait: at(4), aCoat: at(3) };
      for (const [k, v] of Object.entries(a)) g.setAttribute(k, v);
      g.instanceCount = 0;
      const m = new THREE.Mesh(g, this.material);
      m.frustumCulled = false;
      m.name = `deck.${name}`;
      this.group.add(m);
      if (shade) shade.add(m, this.depth);
      this.sets[name] = { mesh: m, at: a, n: 0, most };
    };
    make('people', person(tier), 140);
    for (const t of TRUCK_TYPES) make(t, truck(t, tier), t === 'fire' ? 3 : 24);
    make('tender', parked(0, tier), 16);
    make('hauler', parked(1, tier), 16);
    make('sister', sister(tier), 24);
    make('sock', sockCloth(tier), SOCKS.length);
    this.beacons = [];
    this.darks = new Darks({});
    this.group.add(this.darks.mesh);
    // what stands still, put down once
    this.begin(['tender', 'hauler', 'sister', 'sock']);
    for (const k of STANDS) this.put(k.type ? 'hauler' : 'tender', k.s, k.c, 0, k.turn, [0, 0, 0, 1], [1, 1, 1]);
    for (const k of SISTERS) this.put('sister', k.s, k.c, 0, k.turn, [0, 0, 0, 1], BANDS[Math.floor(k.seed * 3.999)]);
    SOCKS.forEach((k, i) => this.put('sock', k.s, k.c, k.tall, 2.6 + 0.3 * i, [0, i * 2.1, 6, 1], [1, 1, 1]));
    this.end(['tender', 'hauler', 'sister', 'sock']);
  }

  begin(names) { for (const k of names) this.sets[k].n = 0; }
  put(name, s, c, h, turn, gait, coat) {
    const S = this.sets[name];
    if (S.n >= S.most) return;
    const a = DECK_ANGLE + s / RF;
    S.at.aPlace.array.set(inRing(s, c, h), S.n * 3);
    S.at.aWay.array.set([Math.sin(a), Math.cos(a), Math.sin(turn), Math.cos(turn)], S.n * 4);
    S.at.aGait.array.set(gait, S.n * 4);
    S.at.aCoat.array.set(coat, S.n * 3);
    S.n++;
  }
  end(names) { for (const k of names) { const S = this.sets[k]; S.mesh.geometry.instanceCount = S.n; S.mesh.visible = S.n > 0; for (const a of Object.values(S.at)) a.needsUpdate = true; } }

  // people and trucks: ring-deck-crew.js's, together; t: the flight's clock, s; near: how far from (s, c) a person is still drawn, m
  // night: how much of the light is the lamps', 0 to 1; floods: how bright each pad's are.
  update({ people, trucks }, t, eye = { s: 0, c: 0, h: 0 }, near = 700, { night = 0, floods = [0, 0, 0] } = {}) {
    const moving = ['people', ...TRUCK_TYPES], D = this.darks;
    this.begin(moving);
    D.begin();
    // the dark a thing tall m high, half_ across, lays on the plating at (s, c), a way from each flood of the nearest pad
    const thrown = (s, c, tall, half_) => {
      if (night < 0.05 || Math.hypot(s - eye.s, c - eye.c, eye.h) > 260) return;
      const k = PADS.reduce((b, p, i) => (Math.abs(s - p) < Math.abs(s - PADS[b]) ? i : b), 0), level = floods[k];
      if (level < 0.1 || Math.hypot(s - PADS[k], c) > 78) return;
      for (const m of MASTS) if (m.pad === k) { const ds = s - m.head[0], dc = c - m.head[1], l = Math.hypot(ds, dc), long = Math.min(9, (tall * l) / (MAST.tall - tall)); D.put(s, c, Math.atan2(dc, ds), long, half_, half_ * 1.25 + 0.05, 0.3 * night * Math.min(1, level * 1.2)); }
    };
    people.forEach((q, i) => {
      if (Math.hypot(q.s - eye.s, q.c - eye.c, eye.h) > near) return;
      const seed = q.seed ?? (i * 0.377) % 1, size = 0.95 + 0.1 * seed, arms = q.what === 'wands' && q.there !== 0 ? 1 : q.there && (q.what === 'hands' || q.what === 'hose' || q.what === 'chock') ? 2 : q.go > 0 || seed > 0.45 ? 0 : 0.5 + 0.9 * seed;
      this.put('people', q.s, q.c, 0, q.turn, [q.go, (q.go > 0 ? phaseAt(q.go * t, q.go, size) : 0) + seed * 9, arms, size], COATS[Math.floor(seed * 97) % COATS.length]);
      if (Math.hypot(q.s - eye.s, q.c - eye.c, eye.h) < 120) D.put(q.s, q.c, q.turn, 0.8, 0.3, 0.3, 0.5, 1);
      thrown(q.s, q.c, 1.72, 0.17);
    });
    this.beacons.length = 0;
    trucks.forEach((q, i) => {
      this.put(q.type, q.s, q.c, 0, q.turn, [0, 0, 0, 1], [1, 1, 1]);
      const [x, long, wide, tall] = SIZE[q.type];
      D.put(q.s + x * Math.cos(q.turn), q.c + x * Math.sin(q.turn), q.turn, long + 1.6, wide + 0.55, wide + 0.55, 0.66, 1);
      thrown(q.s, q.c, tall, wide * 0.9);
      const b = BEACON[TRUCK_TYPES.indexOf(q.type)];
      if (b) this.beacons.push({ s: q.s + b[0] * Math.cos(q.turn) - b[1] * Math.sin(q.turn), c: q.c + b[0] * Math.sin(q.turn) + b[1] * Math.cos(q.turn), h: b[2], phase: (i * 0.618) % 1, fire: q.type === 'fire', turn: q.turn });
    });
    this.end(moving);
    D.end();
  }

  dispose() { for (const S of Object.values(this.sets)) S.mesh.geometry.dispose(); this.material.dispose(); this.darks.dispose(); }
}
