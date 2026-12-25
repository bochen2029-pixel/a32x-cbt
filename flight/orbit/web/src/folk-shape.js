// folk-shape.js — a person, as a shape: built once, and drawn as often as there are people about, on the Ring's floor
// (ground-life.js) and on its flight deck (ring-deck-life.js). Lofted from ovals: what each height of a body is wide, and deep before and
// behind, so that there is a chin and a calf and a heel and not a peg for each; a limb is one skin over its joint, bent there by degrees;
// a face has a brow, a nose and a mouth, and is painted in the shader. The walk is worked out from the stride: a foot on the ground goes
// back exactly as fast as its owner goes forward. Feet at the origin, facing +x, y up, z to the right; m. No three.js here. MIT.

import { Kit, MAT } from './ground-kit.js';

const TAU = 2 * Math.PI, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const f = (x) => { const t = Number(x).toFixed(5).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };

// What a corner goes with, in aBone: which part, and after the point how much of the elbow's or the knee's bend it has.
export const BONE = { body: 0, legL: 1, legR: 2, armL: 3, armR: 4, head: 5, skirt: 6, wandL: 7, wandR: 8, bun: 9, pack: 10 };   // the last two only some have (pose, `with`)
// Which of a person's own colours a part has. The first seven go with the corner (aTint's fourth number), for ground-life.js's shader
export const DYE = { none: 0, skin: 1, top: 2, legs: 3, hair: 4, shoes: 5, face: 6, bag: 7, band: 8, glove: 9, helmet: 10, glass: 11, lamp: 12, wand: 13, ear: 14 };
export const JOINT = { hip: 0.9, knee: 0.5, shoulder: 1.4, elbow: 1.12, neck: 1.5 };   // m up
export const STEP_M = 0.72, SWING = Math.asin(STEP_M / 2 / JOINT.hip);   // a step at an ordinary walk, and how far a leg must swing for it, rad
export const reach = (pace) => clamp(pace / 1.5, 1, 1.4);                     // whoever hurries steps longer as well as oftener
/** Where someone is in their stride who has gone so many metres at a pace: rad, two steps to a turn. */
export const phaseAt = (metres, pace, scale = 1) => (metres / (STEP_M * reach(pace) * scale)) * Math.PI;
export const KINDS = { shirt: 0, dress: 1, pack: 2, crew: 3 };
const SMALL = 0.955;   // a head to its body as drawn below

// ---- the outlines: [height, the middle's place ahead and out, how far it goes before it, behind it and to each side] ----------------------
const TROUSER = [[0.064, -0.012, 0.083, 0.060, 0.070, 0.054], [0.12, -0.012, 0.082, 0.052, 0.063, 0.050], [0.28, -0.014, 0.084, 0.051, 0.066, 0.054], [0.42, -0.002, 0.086, 0.056, 0.060, 0.056], [0.5, 0.008, 0.087, 0.061, 0.057, 0.058],
  [0.62, 0.006, 0.089, 0.069, 0.066, 0.066], [0.76, 0.002, 0.090, 0.079, 0.083, 0.077], [0.88, 0, 0.084, 0.086, 0.101, 0.083], [0.95, 0, 0.076, 0.082, 0.102, 0.078]];
const BARE = [[0.07, -0.012, 0.078, 0.035, 0.038, 0.032], [0.12, -0.014, 0.078, 0.033, 0.038, 0.031], [0.2, -0.018, 0.079, 0.036, 0.049, 0.038], [0.31, -0.018, 0.080, 0.041, 0.061, 0.047], [0.42, -0.006, 0.083, 0.046, 0.050, 0.044],
  [0.5, 0.004, 0.085, 0.052, 0.046, 0.048], [0.62, 0.004, 0.087, 0.061, 0.059, 0.059], [0.78, 0, 0.088, 0.074, 0.079, 0.073]];
const SEAT = [[0.795, 0, 0, 0.012, 0.02, 0.012], [0.82, 0, 0, 0.05, 0.066, 0.055], [0.86, 0, 0, 0.083, 0.102, 0.135], [0.93, 0, 0, 0.097, 0.116, 0.160], [1.0, 0, 0, 0.096, 0.106, 0.154], [1.05, 0, 0, 0.09, 0.09, 0.142]];
const SHIRT = [[0.905, 0, 0, 0.115, 0.131, 0.173], [0.95, 0, 0, 0.110, 0.127, 0.168], [1.05, 0.004, 0, 0.102, 0.102, 0.152], [1.15, 0.006, 0, 0.110, 0.096, 0.157], [1.27, 0.006, 0, 0.121, 0.106, 0.171], [1.335, 0.002, 0, 0.113, 0.114, 0.190],
  [1.382, -0.004, 0, 0.096, 0.108, 0.199], [1.415, -0.009, 0, 0.076, 0.094, 0.170], [1.442, -0.013, 0, 0.062, 0.076, 0.112], [1.466, -0.012, 0, 0.055, 0.063, 0.067]];
const BODICE = [[1.0, 0.002, 0, 0.099, 0.101, 0.142], [1.07, 0.004, 0, 0.095, 0.088, 0.131], [1.17, 0.006, 0, 0.112, 0.090, 0.140], [1.255, 0.006, 0, 0.128, 0.100, 0.152], [1.325, 0.002, 0, 0.111, 0.105, 0.170], [1.372, -0.004, 0, 0.092, 0.100, 0.178], [1.404, -0.009, 0, 0.073, 0.088, 0.148], [1.428, -0.012, 0, 0.064, 0.075, 0.106]];
const SKIRT = [[0.5, 0, 0, 0.170, 0.182, 0.212], [0.6, 0, 0, 0.154, 0.170, 0.198], [0.75, 0, 0, 0.130, 0.147, 0.178], [0.88, 0, 0, 0.113, 0.130, 0.164], [0.97, 0, 0, 0.099, 0.108, 0.147], [1.03, 0.002, 0, 0.086, 0.086, 0.124]];
const JACKET = SHIRT.map(([y, x, z, a, b, c], i) => [i === 0 ? 0.865 : y, x, z, a + (i < 7 ? 0.014 : 0.008), b + (i < 7 ? 0.012 : 0.008), c + (i < 6 ? 0.012 : 0.006)]);
// an arm, from the hand's end up: to the cuff, the sleeve's hem or the wrist
const SLEEVE = [[0.9, 0.020, 0.204, 0.037, 0.037, 0.033], [1.0, 0.010, 0.208, 0.043, 0.042, 0.038], [1.12, -0.001, 0.206, 0.047, 0.048, 0.043], [1.21, -0.004, 0.199, 0.050, 0.052, 0.046], [1.29, -0.005, 0.189, 0.052, 0.055, 0.046], [1.345, -0.006, 0.176, 0.053, 0.057, 0.045], [1.385, -0.007, 0.160, 0.048, 0.054, 0.040], [1.41, -0.008, 0.144, 0.034, 0.040, 0.030], [1.42, -0.009, 0.132, 0.010, 0.012, 0.010]];
const SHORT = SLEEVE.slice(3);
const ARM = [[0.885, 0.020, 0.203, 0.026, 0.026, 0.020], [0.97, 0.012, 0.207, 0.033, 0.034, 0.029], [1.06, 0.003, 0.208, 0.041, 0.041, 0.036], [1.12, -0.001, 0.206, 0.039, 0.041, 0.036], [1.24, -0.004, 0.196, 0.042, 0.045, 0.039]];
const HAND = [[0.728, 0.036, 0.188, 0.004, 0.004, 0.003], [0.737, 0.037, 0.189, 0.017, 0.015, 0.009], [0.758, 0.035, 0.192, 0.028, 0.026, 0.0135], [0.788, 0.031, 0.196, 0.035, 0.034, 0.016], [0.822, 0.027, 0.199, 0.039, 0.037, 0.0175], [0.855, 0.023, 0.201, 0.034, 0.033, 0.018], [0.892, 0.020, 0.203, 0.026, 0.026, 0.0195]];
const SHOE = [[0, 0.03, 0.083, 0.01, 0.01, 0.005], [0.002, 0, 0.083, 0.170, 0.074, 0.038], [0.014, 0, 0.083, 0.178, 0.081, 0.0435], [0.036, 0, 0.083, 0.175, 0.080, 0.043], [0.056, 0, 0.083, 0.150, 0.078, 0.0415], [0.076, 0, 0.083, 0.106, 0.075, 0.040], [0.09, -0.004, 0.083, 0.060, 0.060, 0.038], [0.125, -0.008, 0.083, 0.040, 0.050, 0.034]];
const FLAT = SHOE.slice(0, 6).map(([y, x, z, a, b, c]) => [y * 0.8, x, z - 0.004, a * 0.93, b * 0.9, c * 0.86]);
const NECK = [[1.37, -0.004, 0, 0.082, 0.090, 0.140], [1.408, -0.010, 0, 0.066, 0.079, 0.112], [1.436, -0.012, 0, 0.0565, 0.069, 0.086], [1.46, -0.011, 0, 0.0500, 0.0585, 0.0605], [1.49, -0.004, 0, 0.0475, 0.054, 0.051], [1.545, 0.002, 0, 0.050, 0.060, 0.052]];
const HEAD = [[1.492, 0.005, 0, 0.050, 0.018, 0.024], [1.5, 0.005, 0, 0.078, 0.030, 0.036], [1.515, 0.005, 0, 0.087, 0.042, 0.045], [1.533, 0.005, 0, 0.084, 0.060, 0.053], [1.552, 0.005, 0, 0.087, 0.074, 0.058], [1.572, 0.005, 0, 0.087, 0.084, 0.063], [1.592, 0.005, 0, 0.087, 0.091, 0.067], [1.612, 0.005, 0, 0.084, 0.095, 0.070],
  [1.632, 0.005, 0, 0.089, 0.097, 0.0715], [1.656, 0.005, 0, 0.091, 0.098, 0.072], [1.685, 0.004, 0, 0.083, 0.093, 0.0675], [1.711, 0.002, 0, 0.066, 0.078, 0.055], [1.73, 0, 0, 0.042, 0.052, 0.036], [1.7415, -0.002, 0, 0.003, 0.003, 0.003]];

// One of them at q of the way up its rows, the corners rounded off (Catmull and Rom's curve through them)
function outline(rows, q) {
  const n = rows.length - 1, i = Math.min(n - 1, Math.max(0, Math.floor(q))), t = q - i, a = rows[Math.max(0, i - 1)], b = rows[i], c = rows[i + 1], d = rows[Math.min(n, i + 2)];
  return b.map((_, k) => { const m = i > 0 ? (c[k] - a[k]) / 2 : c[k] - b[k], w = i < n - 1 ? (d[k] - b[k]) / 2 : c[k] - b[k]; return ((2 * t - 3) * t * t + 1) * b[k] + ((t - 2) * t + 1) * t * m + (3 - 2 * t) * t * t * c[k] + (t - 1) * t * t * w; });
}
const at = (r, t, square = 2) => { const c = Math.cos(t), s = Math.sin(t), e = 2 / square, p = (v) => Math.sign(v) * Math.pow(Math.abs(v), e); return [r[1] + (c > 0 ? r[3] : r[4]) * p(c), r[0], r[2] + r[5] * p(s)]; };

// What stands out from the oval of a head, m ahead: the nose, the sockets the eyes lie in, the lips, the chin
const NOSE = [[1.545, 0], [1.556, 0.005], [1.563, 0.0165], [1.571, 0.0205], [1.585, 0.0155], [1.6, 0.0095], [1.615, 0.005], [1.63, 0]];
const between = (pts, y) => { if (y <= pts[0][0] || y >= pts[pts.length - 1][0]) return 0; const i = pts.findIndex(([h]) => h > y) - 1, [a, u] = pts[i], [b, v] = pts[i + 1]; return lerp(u, v, (y - a) / (b - a)); };
const hump = (z, y, w, h) => Math.exp(-((z / w) ** 2) - ((y / h) ** 2));
export function features(z, y) {
  const wide = lerp(0.0105, 0.006, smooth(1.565, 1.605, y));
  return 0.92 * between(NOSE, y) * Math.exp(-((z / wide) ** 2)) - 0.0065 * hump(Math.abs(z) - 0.031, y - 1.61, 0.015, 0.011) + 0.0045 * hump(z, y - 1.5445, 0.021, 0.0065) + 0.004 * hump(z, y - 1.512, 0.016, 0.011) + 0.003 * hump(Math.abs(z) - 0.047, y - 1.585, 0.016, 0.016);
}
// Where the hair begins, by how far round from the brow, rad: high over the brow, down before the ear, up over it, low at the nape
const HAIRLINE = [[0, 1.678], [0.6, 1.676], [0.95, 1.655], [1.2, 1.604], [1.42, 1.588], [1.6, 1.618], [1.85, 1.6], [2.2, 1.55], [Math.PI, 1.53]];
const LONG = [[0, 1.678], [0.55, 1.672], [0.82, 1.6], [1.05, 1.49], [1.5, 1.455], [Math.PI, 1.44]];
const line = (pts, x) => { const a = Math.min(x, Math.PI - 1e-6), i = Math.max(0, Math.min(pts.length - 2, pts.findIndex(([h]) => h > a) - 1)), [p, u] = pts[i], [q, v] = pts[i + 1]; return lerp(u, v, smooth(0, 1, clamp((a - p) / (q - p)))); };

// ---- the figure -------------------------------------------------------------------------------------------------------------

/**
 * One of KINDS: a shirt and trousers, a dress, a jacket and a pack, or the flight deck's crew in coats and helmets. fine: 1 to be stood beside;
 * less, of fewer pieces, for further off. Returns { kit, bones, dyes }: a bone and a dye to every corner.
 */
export function person(kind = 0, fine = 1) {
  const k = new Kit(2600), bones = [], dyes = [], crew = kind === KINDS.crew, dress = kind === KINDS.dress, pack = kind === KINDS.pack;
  const n = (x, least = 5) => Math.max(least, Math.round(x * fine));
  // a part: its bone (and how much of the joint each height bends with), its dye
  const part = (bone, dye, make, bend = null) => {
    const from = k.nv;
    k.ink(dye === DYE.skin || dye === DYE.ear || dye === DYE.face || dye === DYE.hair ? MAT.skin : MAT.cloth, 0.5, 0.5, 0.5, { ao: 1, top: 1 });
    make();
    if ((bone === BONE.head || bone === BONE.bun) && dye !== DYE.skin) for (let i = from; i < k.nv; i++) { k.pos[i * 3] *= SMALL; k.pos[i * 3 + 1] = 1.51 + (k.pos[i * 3 + 1] - 1.51) * SMALL; k.pos[i * 3 + 2] *= SMALL; }
    for (let i = from; i < k.nv; i++) { const y = k.pos[i * 3 + 1]; bones[i] = bone + (bend ? 0.98 * (1 - smooth(bend - 0.07, bend + 0.07, y)) : 0); dyes[i] = dye; k.tint[i * 4 + 3] = (dye === DYE.ear ? DYE.skin : Math.min(10, dye)) * 25; }
  };
  // a skin over rows: around by across, one ring to a row or `up` of them; dark: the sky it sees at a point
  const loft = (rows, around, { side = 1, square = 2, up = 0, dark = null, dip = 0, from = 1.38 } = {}) => {
    const R = side < 0 ? rows.map((r) => [r[0], r[1], -r[2], ...r.slice(3)]) : rows, last = rows.length - 1, m = up || Math.max(2, Math.round(last * (fine < 0.7 ? 0.7 : 1)));
    k.sheet(n(around), m, (u, v) => { const r = outline(R, v * last), t = -u * TAU, p = at(r, t, square); return [p[0], Math.max(0, p[1] - dip * smooth(from, R[last][0], p[1]) * (0.35 + 0.65 * Math.cos(t))), p[2], u * TAU * r[5], p[1]]; }, { ao: dark ? (u, v) => dark(at(outline(R, v * last), -u * TAU, square)) : null });
  };
  const egg = (x, y, z, a, b, c, m = 7) => k.sheet(n(m, 4), n(m - 2, 3), (u, v) => { const t = -u * TAU, e = (v - 0.5) * Math.PI; return [x + a * Math.cos(e) * Math.cos(t), y + b * Math.sin(e), z + c * Math.cos(e) * Math.sin(t)]; });

  for (const g of [-1, 1]) {
    const leg = g < 0 ? BONE.legL : BONE.legR, arm = g < 0 ? BONE.armL : BONE.armR, o = { side: g };
    const inner = (p) => lerp(0.42, 1, Math.max(smooth(0.0, 0.075, g * p[2]), 1 - smooth(0.35, 0.95, p[1])));   // dark between the thighs
    part(leg, dress ? DYE.skin : DYE.legs, () => loft(dress ? BARE : TROUSER, 11, { ...o, dark: inner }), JOINT.knee);
    part(leg, DYE.shoes, () => k.sheet(n(12), (dress ? FLAT : SHOE).length - 1, (u, v) => {   // the toes turned out a little
      const rows = dress ? FLAT : SHOE, r = outline(rows, v * (rows.length - 1)), p = at([r[0], r[1], g * r[2], r[3] * (crew ? 1.05 : 1), r[4], r[5] * (crew ? 1.12 : 1)], -u * TAU, 2.3);
      return [p[0], p[1], p[2] + g * 0.13 * Math.max(0, p[0]), p[0], p[2]];
    }), JOINT.knee);
    const long = pack || crew, fat = crew ? 0.009 : pack ? 0.005 : 0, under = (p) => lerp(0.5, 1, Math.max(smooth(0.15, 0.215, g * p[2]), smooth(1.38, 1.43, p[1])));   // and under the arm
    part(arm, DYE.top, () => loft((long ? SLEEVE : SHORT).map((r) => [r[0], r[1], r[2] + fat * 0.6, r[3] + fat, r[4] + fat, r[5] + fat]), 9, { ...o, dark: under }), JOINT.elbow);
    if (!long) part(arm, DYE.skin, () => loft(ARM, 8, { ...o, dark: under }), JOINT.elbow);
    part(arm, crew ? DYE.glove : DYE.skin, () => { loft(crew ? HAND.map((r) => [r[0], r[1], r[2], r[3] * 1.18, r[4] * 1.18, r[5] * 1.35]) : HAND, 7, o); k.tube(0.049, 0.862, g * 0.195, 0.070, 0.806, g * 0.187, crew ? 0.016 : 0.0125, crew ? 0.014 : 0.009, n(5, 4), { cap: true }); }, JOINT.elbow);
    if (crew) {
      part(arm, DYE.band, () => loft([[1.005, 0.010, 0.214, 0.054, 0.053, 0.049], [1.05, 0.005, 0.214, 0.055, 0.055, 0.050]], 9, { ...o, up: 1 }), JOINT.elbow);
      part(leg, DYE.band, () => loft([[0.3, -0.012, 0.084, 0.055, 0.069, 0.057], [0.35, -0.008, 0.085, 0.056, 0.067, 0.058]], 11, { ...o, up: 1 }), JOINT.knee);
      part(g < 0 ? BONE.wandL : BONE.wandR, DYE.wand, () => k.tube(0.05, 0.81, g * 0.19, 0.09, 0.33, g * 0.19, 0.021, 0.018, 6, { cap: true }));
    }
    part(BONE.head, DYE.ear, () => egg(-0.008, 1.596, g * 0.0725, 0.0145, 0.028, 0.0085, 6));   // the ear
  }
  const armpit = (p) => lerp(1, 0.55, smooth(0.13, 0.165, Math.abs(p[2])) * smooth(0.92, 1.0, p[1]) * (1 - smooth(1.33, 1.42, p[1])));
  if (dress) {
    part(BONE.skirt, DYE.top, () => loft(SKIRT, 18));
    part(BONE.body, DYE.top, () => loft(BODICE, 15, { square: 2.2, dark: armpit, dip: 0.045, from: 1.33 }));
  } else {
    part(BONE.body, DYE.legs, () => loft(SEAT, 13, { square: 2.3, up: 2 }));
    part(BONE.body, DYE.top, () => loft((crew ? JACKET.map((r) => [r[0], r[1], r[2], r[3] + 0.012, r[4] + 0.01, r[5] + 0.006]) : pack ? JACKET : SHIRT), 16, { square: 2.35, dark: armpit, dip: crew ? 0.004 : 0.022 }));
  }
  if (crew) for (const [y, d] of [[1.03, 0.004], [1.2, 0.004]]) part(BONE.body, DYE.band, () => { const q = (h) => { let i = 0; while (i < JACKET.length - 2 && JACKET[i + 1][0] < h) i++; const t = (h - JACKET[i][0]) / (JACKET[i + 1][0] - JACKET[i][0]), r = JACKET[i].map((v, j) => lerp(v, JACKET[i + 1][j], t)); return [h, r[1], 0, r[3] + 0.012 + d, r[4] + 0.01 + d, r[5] + 0.006 + d]; }; loft([q(y), q(y + 0.052)], 16, { square: 2.35, up: 1 }); });
  part(BONE.head, DYE.skin, () => loft(NECK, 10, { dark: (p) => lerp(0.95, 0.5, smooth(1.45, 1.53, p[1])) }));

  // the head: its rings close together before, where the face is
  const around = (u) => { const a = (u - 0.5) * TAU, x = a / Math.PI; return a * (0.36 + 0.64 * x * x); };
  const skull = (a, q) => { const r = outline(HEAD, q), p = at(r, -a), m = Math.abs(a), under = smooth(0.012, 0.05, p[1] - line(HAIRLINE, m)); if (m < 1.4) p[0] += features(p[2], p[1]); return [r[1] + (p[0] - r[1]) * (1 - 0.1 * under), p[1] - 0.006 * under, p[2] * (1 - 0.1 * under)]; };
  part(BONE.head, DYE.face, () => k.sheet(n(20, 10), Math.round((HEAD.length - 1) * (fine < 0.7 ? 0.7 : 1)), (u, v) => {
    const a = around(u), q = v * (HEAD.length - 1), p = skull(a, q);
    return [p[0], p[1], p[2], Math.abs(a) < 1.4 ? p[2] : -Math.sign(a) * (0.08 + 0.05 * (Math.abs(a) - 1.4)), p[1]];
  }, { ao: (u, v) => lerp(0.62, 1, smooth(1.495, 1.54, lerp(1.49, 1.73, v))) }));
  const up = (y) => { let i = 0; while (i < HEAD.length - 2 && HEAD[i + 1][0] < y) i++; return i + clamp((y - HEAD[i][0]) / (HEAD[i + 1][0] - HEAD[i][0])); };   // the row at a height
  if (crew) {
    // a bump cap with its peak and a lamp, cups over the ears, goggles
    part(BONE.head, DYE.helmet, () => {
      k.sheet(n(16, 8), n(6, 4), (u, v) => { const a = -(u - 0.5) * TAU, low = 1.652 - 0.022 * smooth(0.9, 2.4, Math.abs(a)), e = v * Math.PI / 2, y = low + (1.772 - low) * Math.sin(e), w = Math.pow(Math.cos(e), 0.8); return [0.003 + (Math.cos(a) > 0 ? 0.112 : 0.114) * w * Math.cos(a), y, 0.09 * w * Math.sin(a), u, v]; });
      k.sheet(n(8, 4), 2, (u, v) => { const a = (u - 0.5) * 2.1, o = v * 0.045 * Math.cos(a / 1.4); return [0.003 + (0.11 + o) * Math.cos(a), 1.656 - v * 0.012, (0.088 + 0.4 * o) * Math.sin(a), u, v]; });
    });
    part(BONE.head, DYE.shoes, () => { for (const g of [-1, 1]) egg(-0.006, 1.6, g * 0.088, 0.03, 0.041, 0.021, 7); });
    part(BONE.head, DYE.glass, () => k.sheet(n(12, 6), 3, (u, v) => { const a = -(u - 0.5) * 2.7, y = lerp(1.588, 1.636, v), r = outline(HEAD, up(y)), w = 0.011 + 0.008 * Math.sin(v * Math.PI) * Math.sqrt(Math.cos(a / 1.4)); return [r[1] + (r[3] + w) * Math.cos(a), y, (r[5] + w) * Math.sin(a), u, v]; }));
    part(BONE.head, DYE.lamp, () => k.box(0.112, 0.128, 1.69, 1.708, -0.016, 0.016, 'lrudfb'));
  }
  {
    const long = dress ? LONG : HAIRLINE, tied = pack;
    part(BONE.head, DYE.hair, () => {
      k.sheet(n(20, 11), n(8, 5), (u, v) => {
        const a = (u - 0.5) * TAU, m = Math.abs(a), low = line(long, m), e = Math.sin(v * Math.PI / 2), y = lerp(low, 1.741, e), hang = Math.max(y, 1.6), p = at(outline(HEAD, up(hang)), -a), r = Math.hypot(p[0], p[2]) || 1;
        // lies close at its edge, full above; what hangs swings in at its ends
        const full = lerp(0.004, tied || crew ? 0.007 : 0.014, smooth(0, 0.35, v)) * (dress ? 1.2 : 1) * (1 - 0.35 * smooth(1.0, 1.7, m) * (1 - smooth(1.64, 1.7, y)) * (dress ? 0 : 1)), ends = dress ? 0.005 * Math.sin(m * 7 + y * 31) * (1 - smooth(1.6, 1.7, y)) - 0.014 * (1 - smooth(1.44, 1.53, y)) : 0, w = (r + full + ends) / r;
        return [p[0] * w, y + full * e * e, p[2] * w, a * 0.09, y];
      }, { ao: (u, v) => lerp(0.6, 1, smooth(0, 0.4, v)) });
    });
    if (tied) part(BONE.bun, DYE.hair, () => egg(-0.112, 1.65, 0, 0.036, 0.034, 0.036, 8));
  }
  if (pack) {
    part(BONE.pack, DYE.bag, () => {
      loft([[1.0, -0.185, 0, 0.01, 0.01, 0.02], [1.005, -0.178, 0, 0.062, 0.05, 0.118], [1.06, -0.182, 0, 0.066, 0.066, 0.135], [1.2, -0.184, 0, 0.066, 0.068, 0.137], [1.33, -0.18, 0, 0.066, 0.056, 0.128], [1.39, -0.172, 0, 0.056, 0.036, 0.098], [1.402, -0.168, 0, 0.012, 0.01, 0.02]], 14, { square: 3.4 });
      for (const g of [-1, 1]) for (const [a, b] of [[[-0.118, 1.36, 0.078], [-0.028, 1.462, 0.09]], [[-0.028, 1.462, 0.09], [0.088, 1.405, 0.094]], [[0.088, 1.405, 0.094], [0.128, 1.27, 0.1]], [[0.128, 1.27, 0.1], [0.075, 1.09, 0.148]]]) k.tube(a[0], a[1], g * a[2], b[0], b[1], g * b[2], 0.013, 0.013, n(5, 4));
    });
  }
  return { kit: k, bones, dyes };
}

// ---- the walk ------------------------------------------------------------------------------------------------------------------

// Where a leg is in its stride, w: whole strides, from the heel's touch: how far forward of straight down the thigh is, and how far the knee is
// bent, rad. The first half it bears, and goes back so that the foot keeps its place on the ground; the second it swings.
export function stride(w, far = 1) {
  const s = w - Math.floor(w), q = clamp((s - 0.5) * 2), e = q * q * (3 - 2 * q), sine = Math.sin(SWING) * far, most = Math.asin(sine);
  return { hip: s < 0.5 ? Math.asin(sine * (1 - 4 * s)) : lerp(-most, most, e), knee: s < 0.5 ? 0.05 + 0.1 * Math.sin(TAU * s) : 0.05 + 0.86 * Math.sin(Math.PI * Math.pow(q, 0.78)) };
}

// The same in the shader, and the rest of a pose. bone: the corner's (aBone); phase: rad, two steps to a turn; pace: m/s, 0 standing, under 0 sitting; arms: 0 they swing, 1 raised and
// beckoning with lit wands, 2 at work before the chest, and between nought and one, standing, how far the hands are up (a cup, a page).
export const POSE = /* glsl */ `
  void turnAt(inout vec3 p, inout vec3 n, float y, float a) {   // about the axis across the body, y up it: over nought, what hangs goes back
    float c = cos(a), s = sin(a);
    p = vec3(p.x * c + (p.y - y) * s, (p.y - y) * c - p.x * s + y, p.z);
    n = vec3(n.x * c + n.y * s, n.y * c - n.x * s, n.z);
  }
  vec2 stride(float w, float far) {
    float s = fract(w), q = clamp((s - 0.5) * 2.0, 0.0, 1.0), sine = ${f(Math.sin(SWING))} * far, most = asin(sine);
    return s < 0.5 ? vec2(asin(sine * (1.0 - 4.0 * s)), 0.05 + 0.1 * sin(6.28319 * s)) : vec2(mix(-most, most, q * q * (3.0 - 2.0 * q)), 0.05 + 0.86 * sin(3.14159 * pow(q, 0.78)));
  }
  // has: 1 a bun, 2 a pack, 3 both, 0 neither
  void pose(inout vec3 p, inout vec3 n, float bone, float phase, float pace, float arms, float time, float has) {
    int b = int(bone + 0.005);
    if (b >= ${BONE.bun}) {
      if (b == ${BONE.bun} ? mod(has, 2.0) < 0.5 : has < 1.5) { p = vec3(0.0, 1.2, 0.0); return; }
      b = b == ${BONE.bun} ? ${BONE.head} : ${BONE.body};
    }
    float k = clamp((bone + 0.005 - float(b)) * 1.03, 0.0, 1.0), side = b == ${BONE.legL} || b == ${BONE.armL} || b == ${BONE.wandL} ? 0.5 : 0.0, w = phase / 6.28319 + side;
    bool leg = b == ${BONE.legL} || b == ${BONE.legR}, arm = b == ${BONE.armL} || b == ${BONE.armR}, wand = b == ${BONE.wandL} || b == ${BONE.wandR};
    if (wand) { k = 1.0; if (arms < 0.95 || arms > 1.05) { p = vec3(0.0, 1.2, 0.0); return; } }
    if (pace < -0.5) {         // sitting: the thighs level, the shins down, the hands in the lap
      if (leg) { turnAt(p, n, ${f(JOINT.knee)}, 1.45 * k); turnAt(p, n, ${f(JOINT.hip)}, -1.5); }
      if (b == ${BONE.skirt} && p.y < 0.9) { float d = (0.9 - p.y) / 0.4; p = vec3(0.12 + d * 0.36 + p.x * 0.4, 0.89 - 0.1 * d * step(0.0, -p.x) + p.x * 0.35, p.z * 0.85); }
      if (arm) { turnAt(p, n, ${f(JOINT.elbow)}, -1.15 * k); turnAt(p, n, ${f(JOINT.shoulder)}, -0.3); }
      if (b == ${BONE.head}) turnAt(p, n, ${f(JOINT.neck)}, 0.12 * sin(phase + 1.0) - 0.05);
      p.y -= 0.46;
      p.x -= 0.02;
      return;
    }
    float go = smoothstep(0.0, 0.6, pace), beat = 6.28319 * w, far = clamp(pace / 1.5, 1.0, 1.4);
    if (leg) { vec2 a = stride(w, far) * go; turnAt(p, n, ${f(JOINT.knee)}, a.y * k); turnAt(p, n, ${f(JOINT.hip)}, -a.x); }
    if (arm || wand) {
      float brisk = go * clamp(0.45 + 0.4 * pace, 0.6, 1.2), elbow = 0.16 + brisk * (0.04 + 0.22 * (0.5 - 0.5 * cos(beat))), up = -0.02 + brisk * 0.29 * cos(beat);
      if (arms > 1.5) { elbow = 1.5 + 0.12 * sin(time * 1.7 + phase + side * 5.0); up = -0.42; }              // at work
      else if (arms > 0.95) { elbow = 0.35 + 0.2 * sin(time * 2.6); up = -2.5 - 0.22 * sin(time * 2.6); }     // both raised, beckoning
      else if (arms > 0.0 && b == ${BONE.armR}) { elbow = mix(0.16, 1.75, arms); up = -0.35 * arms; }        // one hand up, with something in it
      turnAt(p, n, ${f(JOINT.elbow)}, -elbow * k);
      turnAt(p, n, ${f(JOINT.shoulder)}, up);
    }
    if (b == ${BONE.skirt} && p.y < 0.92) {   // pushed out before and behind by the legs in it, one to a side
      float d = (0.92 - p.y) / 0.42, sway = cos(phase);
      p.x *= 1.0 + 0.6 * d * go * abs(sway);
      p.x += d * 0.1 * go * sway * clamp(p.z * 9.0, -1.0, 1.0);
    }
    if (!leg) {   // the shoulders go round against the hips; the head keeps looking where it was
      float y = (b == ${BONE.head} ? 0.0 : 0.075) * go * cos(phase) * smoothstep(0.95, 1.35, b == ${BONE.body} || b == ${BONE.skirt} ? p.y : 1.4), c = cos(y), s = sin(y);
      p = vec3(p.x * c - p.z * s, p.y, p.z * c + p.x * s);
      n = vec3(n.x * c - n.z * s, n.y, n.z * c + n.x * s);
      if (b == ${BONE.head}) { float t = (1.0 - go) * (0.35 * sin(time * 0.21 + phase) + 0.12 * sin(time * 0.53 + phase * 3.0)), cc = cos(t), ss = sin(t); p = vec3(p.x * cc - p.z * ss, p.y, p.z * cc + p.x * ss); n = vec3(n.x * cc - n.z * ss, n.y, n.z * cc + n.x * ss); }
    }
    // the hips come down as the legs spread, and over the foot that bears; at rest the weight is on one of them
    float bears = fract(phase / 3.14159), a = asin(${f(Math.sin(SWING))} * far * (1.0 - 2.0 * bears)) * go;
    p.y -= ${f(JOINT.hip)} * (1.0 - cos(a)) * 0.85;
    p.z += (0.018 * go * sin(phase) + (1.0 - go) * 0.014 * sin(phase * 7.0)) * smoothstep(0.0, 0.9, p.y);
    p.x += max(p.y - 0.9, 0.0) * (0.045 + 0.1 * (far - 1.0)) * go;
  }
`;
