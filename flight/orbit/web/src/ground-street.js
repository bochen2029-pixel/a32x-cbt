// What stands along the ways and the water: the quays' walls with their coping and steps, bridges and jetties, lamps,
// benches, posts to tie up to and boats tied to them, troughs of flowers, reeds and stones where the shore is wild. Where
// each stands follows from the plan and from seeds, never from where one happens to be looking. No three.js here, so
// that ground-solid.js can say what a walker meets; ground-things.js draws it. MIT.

import { Kit, MAT, turned } from './ground-kit.js';
import { rng } from './paint.js';
import { RF, WATER_M, along, bridgeRise, toSegment, wrapS } from './ground-plan.js';

const TAU = 2 * Math.PI;
const IRON = [0.05, 0.062, 0.06], STONE = [0.5, 0.485, 0.45], OAK = [0.42, 0.35, 0.27];

// A number 0..1 from whole numbers, the same on every machine and for every visit
export function chance(a, b, c = 0) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---- shapes drawn many times, each about its own foot -------------------------------------------

const round = (k, x, z, rows, sides = 10) => {   // turned on a lathe: rows of [radius, height]
  for (let i = 0; i + 1 < rows.length; i++) k.tube(x, rows[i][1], z, x, rows[i + 1][1], z, rows[i][0], rows[i + 1][0], sides, { v0: rows[i][1] });
};

export const SHAPES = {
  // a hoop on a post, a globe at its hub: the wheel, in every street
  lamp(k = new Kit(900)) {
    k.ink(MAT.ashlar, ...STONE, { ao: 0.7, top: 0.9 });
    k.box(-0.2, 0.2, 0, 0.28, -0.2, 0.2);
    k.ink(MAT.metal, ...IRON, { ao: 0.85, gloss: 0.4 });
    round(k, 0, 0, [[0.11, 0.28], [0.12, 0.5], [0.07, 0.62], [0.055, 2.2], [0.075, 2.26], [0.075, 2.34], [0.045, 2.42], [0.035, 4.58]]);
    const R = 0.42, y = 5.0;
    for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU, b = ((i + 1) / 28) * TAU; k.tube(R * Math.sin(a), y - R * Math.cos(a), 0, R * Math.sin(b), y - R * Math.cos(b), 0, 0.022, 0.022, 5); }
    for (const a of [0, 2.094, -2.094]) k.tube(0.13 * Math.sin(a), y - 0.13 * Math.cos(a), 0, R * Math.sin(a), y - R * Math.cos(a), 0, 0.011, 0.011, 4);
    k.ink(MAT.lamp, 1, 0.7, 0.4);
    k.sheet(12, 8, (u, v) => { const a = -u * TAU, e = (v - 0.5) * Math.PI, q = 0.135; return [q * Math.cos(e) * Math.cos(a), y + q * Math.sin(e), q * Math.cos(e) * Math.sin(a)]; });
    return k;
  },
  // the low one, by the walks: the same hoop laid flat, the light under it
  lampLow(k = new Kit(700)) {
    k.ink(MAT.ashlar, ...STONE, { ao: 0.7, top: 0.9 });
    k.box(-0.14, 0.14, 0, 0.14, -0.14, 0.14);
    k.ink(MAT.metal, ...IRON, { ao: 0.85, gloss: 0.4 });
    round(k, 0, 0, [[0.06, 0.14], [0.045, 0.4], [0.034, 3.5], [0.05, 3.54], [0.03, 3.6], [0.012, 3.76]], 8);
    for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, b = ((i + 1) / 20) * TAU; k.tube(0.3 * Math.cos(a), 3.5, 0.3 * Math.sin(a), 0.3 * Math.cos(b), 3.5, 0.3 * Math.sin(b), 0.016, 0.016, 5); }
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; k.tube(0.03 * Math.cos(a), 3.5, 0.03 * Math.sin(a), 0.3 * Math.cos(a), 3.5, 0.3 * Math.sin(a), 0.009, 0.009, 4); }
    k.ink(MAT.lamp, 1, 0.7, 0.4);
    k.tube(0, 3.32, 0, 0, 3.47, 0, 0.09, 0.09, 10, { cap: true });
    return k;
  },
  bench(k = new Kit(500)) {
    k.ink(MAT.ashlar, ...STONE, { ao: 0.7, top: 0.95 });
    for (const x of [-0.86, 0.7]) { k.box(x, x + 0.16, 0, 0.4, -0.24, 0.24); k.box(x + 0.03, x + 0.13, 0.4, 0.86, -0.25, -0.17); }
    k.ink(MAT.planks, ...OAK, { ao: 0.85, top: 1 });
    for (let i = 0; i < 4; i++) k.box(-0.98, 0.98, 0.4, 0.445, -0.22 + i * 0.12, -0.12 + i * 0.12);
    for (let i = 0; i < 3; i++) k.box(-0.98, 0.98, 0.54 + i * 0.12, 0.63 + i * 0.12, -0.17, -0.13);
    return k;
  },
  bollard(k = new Kit(200)) {
    k.ink(MAT.metal, ...IRON, { ao: 0.75, gloss: 0.3 });
    round(k, 0, 0, [[0.15, 0], [0.15, 0.06], [0.1, 0.1], [0.085, 0.4], [0.14, 0.46], [0.14, 0.54], [0.03, 0.6]], 10);
    return k;
  },
  trough(k = new Kit(200)) {
    k.ink(MAT.ashlar, ...STONE, { ao: 0.65, top: 1 });
    k.box(-0.8, 0.8, 0, 0.5, -0.3, 0.3, 'lrfb');
    k.box(-0.84, 0.84, 0.5, 0.58, -0.34, 0.34, 'lrfb');
    k.ink(MAT.soil, 0.5, 0.5, 0.5, { ao: 0.7 });
    k.box(-0.8, 0.8, 0.5, 0.54, -0.3, 0.3, 'u');
    return k;
  },
  // a rowing boat; and one that people live in
  skiff(k = new Kit(1500)) { hull(k, 4.6, 1.5, 0.55, [0.5, 0.44, 0.36], [0.62, 0.56, 0.44]); k.ink(MAT.planks, ...OAK, { ao: 0.7 }); for (const x of [-1.1, 0.1, 1.2]) k.box(x - 0.13, x + 0.13, 0.26, 0.3, -0.62, 0.62); for (const z of [-0.3, 0.34]) k.tube(-1.5, 0.36, z, 1.4, 0.34, z * 0.6, 0.022, 0.03, 5); return k; },
  barge(k = new Kit(5000)) {
    hull(k, 13.5, 2.9, 1.0, [0.12, 0.2, 0.17], [0.7, 0.62, 0.4]);
    const y = 0.62, T = 1.35, X0 = -4.6, X1 = 3.6, Z = 1.12;
    k.ink(MAT.metal, 0.42, 0.13, 0.085, { ao: 0.8, top: 0.95 });
    k.quad(X0, y, Z, X1, y, Z, X1, y + T, Z - 0.12, X0, y + T, Z - 0.12); k.quad(X1, y, -Z, X0, y, -Z, X0, y + T, -Z + 0.12, X1, y + T, -Z + 0.12);
    k.quad(X0, y, -Z, X0, y, Z, X0, y + T, Z - 0.12, X0, y + T, -Z + 0.12); k.quad(X1, y, Z, X1, y, -Z, X1, y + T, -Z + 0.12, X1, y + T, Z - 0.12);
    k.ink(MAT.metal, 0.3, 0.32, 0.27, { ao: 0.95 });
    k.box(X0 - 0.12, X1 + 0.12, y + T, y + T + 0.07, -Z + 0.05, Z - 0.05);
    const r = rng(31);
    for (const g of [1, -1]) for (let i = 0; i < 5; i++) {   // its windows, round-cornered brass
      const x = X0 + 0.95 + i * 1.6, z = g * (Z - 0.045), a = [x - 0.33 * g, y + 0.5, z], b = [x + 0.33 * g, y + 0.5, z], up = (y0) => [y + y0, g * (Z - 0.04 - 0.088 * y0 / 1.0)];
      k.ink(MAT.metal, 0.4, 0.32, 0.14, { gloss: 0.8 });
      const q = (x0, x1, y0, y1, e) => { const [Y0, z0] = up(y0), [Y1, z1] = up(y1); k.quad(x0 * g + x, Y0, z0 + g * e, x1 * g + x, Y0, z0 + g * e, x1 * g + x, Y1, z1 + g * e, x0 * g + x, Y1, z1 + g * e, 0, 0, x1 - x0, y1 - y0); };
      q(-0.4, 0.4, 0.42, 0.98, 0.012);
      k.ink(MAT.glass, 0.7 / 4, 0.46 / 4, 0, { own: r() });
      q(-0.35, 0.35, 0.47, 0.93, 0.02);
      void a; void b;
    }
    k.ink(MAT.brick, 0.55, 0.4, 0.3, {});
    for (const x of [-3.6, -2.7, 1.4, 2.6]) k.tube(x, y + T + 0.07, 0.3, x, y + T + 0.36, 0.3, 0.13, 0.17, 8, { cap: true });
    k.ink(MAT.metal, 0.06, 0.06, 0.06, {});
    k.tube(-1.2, y + T, -0.4, -1.2, y + T + 0.7, -0.4, 0.07, 0.07, 8, { cap: true });
    k.ink(MAT.planks, ...OAK, { ao: 0.8 });
    k.box(-5.9, -4.7, 0.55, 0.6, -0.95, 0.95); k.box(3.7, 5.4, 0.55, 0.6, -0.9, 0.9);
    k.tube(-5.6, 0.6, 0, -4.9, 1.25, 0, 0.035, 0.03, 6);
    return k;
  },
  rock(k = new Kit(200)) {
    k.ink(MAT.rubble, 0.42, 0.42, 0.4, { ao: 0.55, top: 1 });
    k.sheet(9, 6, (u, v) => { const a = -u * TAU, e = (v - 0.4) * Math.PI * 0.83, w = 1 + 0.2 * Math.sin(a * 3 + 1) + 0.14 * Math.sin(a * 5 + e * 4); return [w * Math.cos(e) * Math.cos(a), 0.62 * w * Math.sin(e), 0.8 * w * Math.cos(e) * Math.sin(a), u * 5, v * 2]; });
    return k;
  },
};

// A boat's hull, its waterline at y = 0: long, wide, how much of it is over the water, its planks' and its rail's colour
function hull(k, L, B, up, tone, rail) {
  const half = (u) => (B / 2) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * u - 1), 2.6)), 0.75), sheer = (u) => up * (0.72 + 0.42 * Math.pow(Math.abs(2 * u - 1), 2.4)), deep = 0.35;
  for (const inside of [false, true]) {
    k.ink(MAT.planks, ...(inside ? tone.map((v) => Math.min(1, v * 1.35 + 0.05)) : tone), { ao: inside ? 0.45 : 0.75, top: 0.95 });
    for (const g of [1, -1]) k.sheet(16, 5, (u, v) => { const x = (u - 0.5) * L, w = half(u) * (0.55 + 0.45 * Math.pow(v, 0.55)) - (inside ? 0.045 : 0), y = -deep * (1 - Math.abs(2 * u - 1) ** 4) + (inside ? 0.12 : 0) + v * (sheer(u) + deep - (inside ? 0.12 : 0)); return [x, y, g * Math.max(w, 0.01), v * 1.4, (u - 0.5) * L]; }, { flip: (g > 0) === inside });
  }
  k.ink(MAT.planks, ...tone.map((v) => v * 1.2), { ao: 0.55 });
  k.sheet(16, 1, (u, v) => { const x = (u - 0.5) * L * 0.94; return [x, up * 0.12, (0.5 - v) * 2 * half(0.03 + 0.94 * u) * 0.82, v * B, x]; });
  k.ink(MAT.planks, ...rail, { ao: 1 });
  for (const g of [1, -1]) for (let i = 0; i < 16; i++) { const a = i / 16, b = (i + 1) / 16; k.tube((a - 0.5) * L, sheer(a), g * half(a), (b - 0.5) * L, sheer(b), g * half(b), 0.04, 0.04, 5); }
}

// ---- the water's edge ---------------------------------------------------------------------------

// Where the water meets the land near (s0, c0), as lines [[x, z, quay], ...] in metres from it, the land on the left as one
// goes along; from a field that answers at(s, c, 1) for the metres into the water and at(s, c, 2) for a quay.
export function shoreLines(field, s0, c0, m, step = 2) {
  const n = Math.round((2 * m) / step), W = new Float32Array((n + 1) * (n + 1)), S = Math.round(s0 / step) * step, C = Math.round(c0 / step) * step;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) W[j * (n + 1) + i] = field.at(S - m + i * step, C - m + j * step, 1);
  const segs = [], cut = (a, b) => a / (a - b);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = W[j * (n + 1) + i], b = W[j * (n + 1) + i + 1], c = W[(j + 1) * (n + 1) + i + 1], d = W[(j + 1) * (n + 1) + i], k = (a > 0 ? 1 : 0) | (b > 0 ? 2 : 0) | (c > 0 ? 4 : 0) | (d > 0 ? 8 : 0);
    if (k === 0 || k === 15) continue;
    const x = -m + i * step, z = -m + j * step, E = [() => [x + step * cut(a, b), z], () => [x + step, z + step * cut(b, c)], () => [x + step * cut(d, c), z + step], () => [x, z + step * cut(a, d)]];
    const T = { 1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 2], [1, 0]], 6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]], 9: [[2, 0]], 10: [[0, 3], [2, 1]], 11: [[2, 1]], 12: [[1, 3]], 13: [[1, 0]], 14: [[0, 3]] }[k];
    for (const [p, q] of T) segs.push([E[p](), E[q]()]);
  }
  // joined end to end
  const key = (p) => `${Math.round(p[0] * 50)},${Math.round(p[1] * 50)}`, from = new Map();
  for (const g of segs) from.set(key(g[0]), g);
  const into = new Set(segs.map((g) => key(g[1]))), lines = [], used = new Set();
  const follow = (g) => { const line = [g[0]]; while (g && !used.has(g)) { used.add(g); line.push(g[1]); g = from.get(key(g[1])); } return line; };
  for (const g of segs) if (!into.has(key(g[0])) && !used.has(g)) lines.push(follow(g));
  for (const g of segs) if (!used.has(g)) lines.push(follow(g));
  return lines.filter((l) => l.length > 2).map((l) => l.map(([x, z]) => [x + S - s0, z + C - c0, field.at(S + x, C + z, 2)]));
}

// A line's points at every `step` m along it: [x, z, the way along (cos, sin), m along, quay]
export function paced(line, step) {
  const out = [];
  let left = 0, u = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, az, q] = line[i], [bx, bz] = line[i + 1], l = Math.hypot(bx - ax, bz - az);
    if (l < 1e-6) continue;
    const dx = (bx - ax) / l, dz = (bz - az) / l;
    for (; left <= l; left += step) out.push([ax + dx * left, az + dz * left, dx, dz, u + left, q]);
    left -= l;
    u += l;
  }
  return out;
}

const bend = (x) => (x * x) / (2 * RF);   // how much higher the floor stands than the level, x m along the band

// The quays' walls and coping along such a line, put into k in the frame about (s0, c0). at: the quays' own numbers come
// from where they are, so a flight of steps stays where it was seen. Returns the steps' places, for what is solid.
export function quayWall(k, line, s0, c0) {
  const P = paced(line, 1.5), steps = [];
  for (let i = 0; i + 1 < P.length; i++) {
    const [x, z, dx, dz, , q] = P[i], [x1, z1, ex, ez] = P[i + 1];
    if (q < 0.5 || Math.hypot(x1 - x, z1 - z) > 3) continue;
    // the land is on the left of the line: out over the water is to its right, (-dz, dx) turned
    const ox = dz, oz = -dx, px = ez, pz = -ex, y = bend(x), y1 = bend(x1), id = chance(Math.round((s0 + x) / 1.5), Math.round((c0 + z) / 1.5), 5);
    const rim = q < 0.96, over = 0.05, deep = 0.55, t = rim ? 0.44 : 0.13;           // a basin's rim is one to sit on
    k.ink(MAT.ashlar, 0.52, 0.5, 0.46, { ao: 0.95, top: 1 }).tone(0.9 + 0.2 * id);
    const A = (o, h) => [x + ox * o, y + h, z + oz * o], B = (o, h) => [x1 + px * o, y1 + h, z1 + pz * o], u = (P[i][4] % 12) + 0, v = u + 1.5;
    const face = (a, b, c, d, u0, v0, u1, v1) => k.quad(...a, ...b, ...c, ...d, u0, v0, u1, v1);
    face(B(over, t), A(over, t), A(-deep, t), B(-deep, t), v, 0.05, u, 0.05 + deep);         // the coping's top
    face(B(over, t - 0.16), A(over, t - 0.16), A(over, t), B(over, t), v, 0, u, 0.16);       // its nose
    k.shade(0.7); face(A(-deep, rim ? -0.3 : 0), B(-deep, rim ? -0.3 : 0), B(-deep, t), A(-deep, t), u, 0, v, t);       // and its back, over the paving
    k.shade(0.45); face(A(over, t - 0.16), B(over, t - 0.16), B(0, t - 0.16), A(0, t - 0.16), u, 0, v, 0.05);
    // the wall: dry, then wet and green at the water, then under it
    k.ink(MAT.ashlar, 0.45, 0.43, 0.39, { ao: 0.62, top: 0.8 });
    face(B(0, WATER_M + 0.32), A(0, WATER_M + 0.32), A(0, t - 0.16), B(0, t - 0.16), v, WATER_M + 0.32, u, t - 0.16);
    k.ink(MAT.moss, 0.34, 0.36, 0.28, { ao: 0.5, top: 0.65 });
    face(B(0.02, WATER_M - 0.05), A(0.02, WATER_M - 0.05), A(0, WATER_M + 0.32), B(0, WATER_M + 0.32), v, 0, u, 0.37);
    k.ink(MAT.ashlar, 0.2, 0.24, 0.17, { ao: 0.35, top: 0.5 });
    face(B(0, -3), A(0, -3), A(0, WATER_M - 0.05), B(0, WATER_M - 0.05), v, -3, u, WATER_M);
    if (!rim && id < 0.03 && i + 5 < P.length) {   // steps down along the wall to the water
      k.ink(MAT.ashlar, 0.5, 0.48, 0.44, { ao: 0.6, top: 0.85 });
      const F = k.F, turn = Math.atan2(dz, dx);
      k.F = turned(x, y, z, turn, F);
      for (let j = 0; j < 7; j++) { k.box(j * 0.42, 3.4, -2, t - 0.16 * (j + 1), -0.95, 0, 'lub', 0, 0); }
      k.ink(MAT.metal, ...IRON, { gloss: 0.3 });
      for (const q of [0.4, 2.6]) k.tube(q, 0.12, 0.12, q, 0.95, 0.12, 0.02, 0.02, 6);
      k.tube(0.4, 0.95, 0.12, 2.6, 0.95, 0.12, 0.022, 0.022, 6);
      k.F = F;
      steps.push([x, z, turn]);
    }
  }
  return steps;
}

// ---- bridges and jetties ------------------------------------------------------------------------

// A bridge of the plan's, its middle at the origin, x along it: a cambered deck on one low arch of cut stones, or of
// timber where a lane crosses; parapets, with their lamps the plan's own
export function buildBridge(b) {
  const L = Math.hypot(b.s1 - b.s0, b.c1 - b.c0), rise = bridgeRise(b), W = b.half, k = new Kit(6000), n = Math.max(12, Math.round(L / 1.6));
  const crown = (x) => rise * (1 - (2 * x / L) ** 2), at = (i) => -L / 2 + (L * i) / n, up = 1.02;
  if (b.stone) {
    const H = 0.34, R = L * 0.465, spring = WATER_M - 0.3, top = rise - 0.55, under = (x) => (Math.abs(x) >= R ? -3 : spring + (top - spring) * Math.sqrt(1 - (x / R) ** 2));
    for (let i = 0; i < n; i++) {
      const a = at(i), c = at(i + 1), ya = crown(a), yc = crown(c);
      k.ink(MAT.setts, 0.5, 0.5, 0.48, { ao: 0.9 });
      k.quad(a, ya, W - 0.4, c, yc, W - 0.4, c, yc, -W + 0.4, a, ya, -W + 0.4, a, 0, c, 2 * W - 0.8);
      for (const g of [1, -1]) {
        const z = g * W, zi = g * (W - 0.36), Q = (p, q, r, s, ...uv) => (g > 0 ? k.quad(...p, ...q, ...r, ...s, ...uv) : k.quad(...q, ...p, ...s, ...r, uv[2], uv[1], uv[0], uv[3]));
        k.ink(MAT.ashlar, 0.51, 0.49, 0.45, { ao: 0.8, top: 0.95 });
        const ua = under(a), uc = under(c);
        Q([a, ua, z], [c, uc, z], [c, yc + 0.02, z], [a, ya + 0.02, z], a, ua, c, yc);              // the spandrel
        k.shade(0.95, 1);
        Q([a, ya + 0.02, z], [c, yc + 0.02, z], [c, yc + up - 0.12, z], [a, ya + up - 0.12, z], a, 0, c, up);   // the parapet, outside and in
        Q([c, yc, zi], [a, ya, zi], [a, ya + up - 0.12, zi], [c, yc + up - 0.12, zi], c, 0, a, up);
        k.ink(MAT.ashlar, 0.56, 0.54, 0.5, { ao: 1 });
        const ze = g * (W + 0.06), zn = g * (W - 0.42);
        Q([a, ya + up, ze], [c, yc + up, ze], [c, yc + up, zn], [a, ya + up, zn], a, 0, c, 0.48);
        Q([a, ya + up - 0.12, ze], [c, yc + up - 0.12, ze], [c, yc + up, ze], [a, ya + up, ze], a, 0, c, 0.12);
        Q([c, yc + up - 0.12, zn], [a, ya + up - 0.12, zn], [a, ya + up, zn], [c, yc + up, zn], c, 0, a, 0.12);
        k.shade(0.9); Q([a, ya - 0.1, g * (W + 0.05)], [c, yc - 0.1, g * (W + 0.05)], [c, yc + 0.06, g * (W + 0.05)], [a, ya + 0.06, g * (W + 0.05)], a, 0, c, 0.16);
      }
      if (Math.abs((a + c) / 2) < R) { k.ink(MAT.ashlar, 0.44, 0.42, 0.38, { ao: 0.42, top: 0.5 }); const ua = under(a), uc = under(c); k.quad(a, ua, -W, c, uc, -W, c, uc, W, a, ua, W, a, 0, c, 2 * W); }
    }
    // the ring of the arch, stone by stone, standing proud
    const m = 2 * Math.round(R * 1.7) + 1;
    for (let i = 0; i < m; i++) {
      const t0 = Math.PI * (1 - i / m), t1 = Math.PI * (1 - (i + 1) / m), V = (t, e) => [(R + e) * Math.cos(t), spring + (top - spring + e) * Math.sin(t)], [ax, ay] = V(t0, 0), [bx, by] = V(t1, 0), [cx, cy] = V(t1, H), [dx, dy] = V(t0, H);
      k.ink(MAT.ashlar, 0.55, 0.53, 0.48, { ao: 0.9 }).tone(i === (m - 1) / 2 ? 1.25 : 0.92 + 0.16 * chance(i, Math.round(b.s0)));
      for (const g of [1, -1]) { const z = g * (W + 0.05), Q = (...p) => (g > 0 ? k.quad(...p[0], ...p[1], ...p[2], ...p[3], i * 0.5, 0, i * 0.5 + 0.48, H) : k.quad(...p[1], ...p[0], ...p[3], ...p[2], i * 0.5, 0, i * 0.5 + 0.48, H)); Q([ax, ay, z], [bx, by, z], [cx, cy, z], [dx, dy, z]); }
    }
    for (const e of [-1, 1]) for (const g of [-1, 1]) { k.ink(MAT.ashlar, 0.54, 0.52, 0.47, { ao: 0.75, top: 1 }); const x = e * (L / 2 + 0.2), z = g * (W - 0.18); k.box(x - 0.34, x + 0.34, -0.2, 1.25, z - 0.34, z + 0.34); k.box(x - 0.42, x + 0.42, 1.25, 1.37, z - 0.42, z + 0.42); }
  } else {
    k.ink(MAT.planks, ...OAK, { ao: 0.9 });
    for (let i = 0; i < n; i++) {
      const a = at(i), c = at(i + 1), ya = crown(a) + 0.05, yc = crown(c) + 0.05;
      k.ink(MAT.planks, ...OAK, { ao: 0.9 });
      k.quad(a, ya, W, c, yc, W, c, yc, -W, a, ya, -W, 0, a, 2 * W, c);
      { const q = k.nv - 4; [[0, a], [0, c], [2 * W, c], [2 * W, a]].forEach(([u, v], j) => { k.uv[(q + j) * 2] = v; k.uv[(q + j) * 2 + 1] = u; }); }
      k.shade(0.5); k.quad(a, ya - 0.3, -W, c, yc - 0.3, -W, c, yc - 0.3, W, a, ya - 0.3, W, a, 0, c, 2 * W);
      for (const g of [1, -1]) {
        const z = g * W;
        k.ink(MAT.planks, 0.36, 0.3, 0.23, { ao: 0.8 });
        if (g > 0) k.quad(a, ya - 0.3, z, c, yc - 0.3, z, c, yc, z, a, ya, z, a, 0, c, 0.3); else k.quad(c, yc - 0.3, z, a, ya - 0.3, z, a, ya, z, c, yc, z, c, 0, a, 0.3);
        k.tube(a, ya + up, z, c, yc + up, z, 0.05, 0.05, 6);
        k.tube(a, ya + up * 0.55, z, c, yc + up * 0.55, z, 0.028, 0.028, 5);
        if (i % 2 === 0) k.box(a - 0.05, a + 0.05, ya, ya + up, z - 0.05, z + 0.05, 'lrfb');
      }
    }
    for (const x of [-L * 0.24, L * 0.24]) for (const z of [-W + 0.2, W - 0.2]) { k.ink(MAT.bark, 0.4, 0.38, 0.34, { ao: 0.5, top: 0.8 }); k.tube(x, -3, z, x, crown(x) - 0.2, z, 0.17, 0.15, 8); }
  }
  return k;
}

export function buildPier(b) {
  const L = Math.hypot(b.s1 - b.s0, b.c1 - b.c0), W = b.half, k = new Kit(1500);
  k.ink(MAT.planks, ...OAK, { ao: 0.9 });
  k.box(-L / 2, L / 2, 0.3, 0.42, -W, W);
  for (let i = k.nv - 24; i < k.nv; i++) { const u = k.uv[i * 2]; k.uv[i * 2] = k.uv[i * 2 + 1]; k.uv[i * 2 + 1] = u; }   // the boards lie across it
  for (let x = -L / 2 + 0.4; x <= L / 2; x += 3.2) for (const z of [-W, W]) { k.ink(MAT.bark, 0.42, 0.4, 0.36, { ao: 0.6, top: 0.95 }); k.tube(x, -3, z, x, 0.95, z, 0.12, 0.11, 8, { cap: true }); }
  return k;
}

// ---- what stands where --------------------------------------------------------------------------

// Whether (s, c) is on another of the ways than p: where two run side by side one keeps its middle clear of the other's
const onOther = (place, p, s, c) => place.waysNear(s, 4).some((q) => q !== p && place.offWay(q, s, c) < -0.2);

// Along the ways near (s, c), within m along the band and mc across it: benches facing the water or the way, posts and troughs. Each { kind, s, c, turn },
// from the way's own metres.
export function furniture(place, s, c, m, mc = m) {
  const out = [], free = (x, z, d) => place.wetAt(x, z) < -d && !place.housesNear(x, z, 1).some((h) => { const a = Math.cos(h.a), b = Math.sin(h.a), X = along(x, h.s), Z = z - h.c; return Math.abs(X * a + Z * b) < h.l / 2 + 0.8 && Math.abs(Z * a - X * b) < h.w / 2 + 0.8; });
  for (const p of place.waysNear(s, m)) {
    if (p.kind !== 'quay' && p.kind !== 'walk' && p.kind !== 'street') continue;
    let u = 0;
    const every = p.kind === 'quay' ? 9 : p.kind === 'walk' ? 33 : 16;
    for (let i = 0; i + 1 < p.pts.length; i++) {
      const [a, z0] = p.pts[i], [b, z1] = p.pts[i + 1], l = Math.hypot(b - a, z1 - z0), x0 = along(a, s);
      if (Math.max(x0, x0 + b - a) < -m || Math.min(x0, x0 + b - a) > m) { u += l; continue; }
      const dx = (b - a) / l, dz = (z1 - z0) / l;
      for (let q = Math.ceil(u / every); q * every < u + l; q++) {
        const t = q * every - u, x = a + dx * t, z = z0 + dz * t, id = Math.round(p.pts[0][0] * 7 + p.pts[0][1] * 13);
        if (Math.abs(along(x, s)) > m || Math.abs(z - c) > mc) continue;
        for (const g of [-1, 1]) {
          const roll = chance(q, id, g + 3), e = p.half - 0.55, sx = x - dz * g * e, sz = z + dx * g * e, face = Math.atan2(dz, dx) + (g > 0 ? Math.PI : 0);   // its back to the way's edge
          if (p.kind === 'quay' ? roll < 0.3 : p.kind === 'walk' ? roll < 0.4 : roll < 0.12) { if (free(sx, sz, 1) && !onOther(place, p, sx, sz)) out.push({ kind: 'bench', s: wrapS(sx), c: sz, turn: face }); } else if (p.kind !== 'walk' && roll > 0.86 && free(sx, sz, 1) && !onOther(place, p, sx, sz)) out.push({ kind: 'trough', s: wrapS(sx), c: sz, turn: face, own: roll });
        }
      }
      u += l;
    }
  }
  return out;
}

// The things of a shore: posts and boats along a quay, reeds and stones along a bank. line: from shoreLines, about (s0, c0).
export function shoreThings(line, s0, c0) {
  const out = [];
  for (const [x, z, dx, dz, , quay] of paced(line, 1.0)) {
    const S = Math.round(s0 + x), C = Math.round(c0 + z), roll = chance(S, C, 11), ox = dz, oz = -dx, turn = Math.atan2(dz, dx);
    if (quay > 0.5 && quay < 0.96) continue;                    // a basin's rim is left clear
    if (quay > 0.5) {
      if ((S + C) % 9 === 0 && roll < 0.9) out.push({ kind: 'bollard', x: x - ox * 0.3, z: z - oz * 0.3, y: 0.13, turn, size: 1, own: roll });
      if (roll < 0.012) out.push({ kind: 'barge', x: x + ox * 1.75, z: z + oz * 1.75, y: WATER_M, turn: turn + (roll < 0.006 ? 0 : Math.PI), size: 1, own: roll * 80 });
      else if (roll < 0.034) out.push({ kind: 'skiff', x: x + ox * 1.05, z: z + oz * 1.05, y: WATER_M, turn: turn + (roll < 0.024 ? 0 : Math.PI), size: 1, own: roll * 29 });
    } else {
      const patch = chance(Math.round(S / 9), Math.round(C / 9), 21);
      if (patch < 0.62) for (let i = 0; i < 3; i++) { const r = chance(S, C, 30 + i), o = -0.6 + 2.6 * chance(S, C, 40 + i); if (r < 0.75) out.push({ kind: 'reed', x: x + ox * o + dx * r, z: z + oz * o + dz * r, y: WATER_M - 0.12 + Math.max(0, -o) * 0.2, turn: r * 90, size: 0.8 + 0.55 * chance(S, C, 50 + i), own: r }); }
      if (roll > 0.9) out.push({ kind: 'rock', x: x + ox * (roll * 30 - 27.8), z: z + oz * (roll * 30 - 27.8), y: WATER_M - 0.05, turn: roll * 70, size: 0.18 + 0.5 * chance(S, C, 60), own: roll });
    }
  }
  return out;
}

export { toSegment };
