// The lifts' feet: round each of the six tubes that come down out of the sky, an open pavilion, which is where most
// people first set foot here. Twelve columns in a ring and a tiled roof like a wide hat with the tube up through its
// crown, a floor with the wheel laid in it, benches between the columns, lanterns, roses. Open on every side, since it is
// for leaving. What it is made of and what stops a walker in it are the same numbers. No three.js here. MIT.

import { Kit, MAT, turned } from './ground-kit.js';
import { rng } from './paint.js';
import { ROUND, along } from './ground-plan.js';
import { WALK } from './walk-core.js';
import { RING } from './core.js';

const TAU = 2 * Math.PI, N = 12;
export const STATION = { c: WALK.liftC, tube: WALK.car / 2 + WALK.shaftWall, columns: 8.2, r: 0.23, tall: 3.95, eaves: 10.3, floor: 9.7 };
const STONE = [0.55, 0.515, 0.445], IRON = [0.05, 0.062, 0.06], OAK = [0.42, 0.35, 0.27], BRONZE = [0.32, 0.25, 0.12];
const columnAt = (i) => (i + 0.5) * (TAU / N);          // from spinward toward +c: none stands before the door, nor in the street's way

// The six, or those within m of (s, c): { k, s, c }
export function stationsNear(s, c, m) {
  const out = [];
  for (let k = 0; k < RING.spokes; k++) { const at = (k / RING.spokes) * ROUND; if (Math.abs(along(at, s)) < m + STATION.eaves && Math.abs(c - STATION.c) < m + STATION.eaves) out.push({ k, s: at, c: STATION.c }); }
  return out;
}
// Where its lanterns hang and its benches stand
const LANTERNS = [0, 2, 3, 5, 6, 8, 9, 11].map((i) => i * (TAU / N)), BENCHES = [0, Math.PI];

// Posts and boxes for the walker's core, as ground-solid.js gives them
export function stationSolids(k) {
  const s = (k / RING.spokes) * ROUND, out = [];
  for (let i = 0; i < N; i++) { const a = columnAt(i); out.push({ s: s + STATION.columns * Math.cos(a), c: STATION.c + STATION.columns * Math.sin(a), r: 0.33, h0: 0, h1: STATION.tall, kind: 'column' }); }
  for (const b of BENCHES) for (const e of [-0.3, 0, 0.3]) out.push({ s: s + 6.75 * Math.cos(b + e), c: STATION.c + 6.75 * Math.sin(b + e), turn: b + e, l: 0.5, w: 2.1, h0: 0, h1: 0.46, kind: 'bench' });
  return out;
}
export const stationLamps = (k) => LANTERNS.map((a) => ({ s: (k / RING.spokes) * ROUND + 6.3 * Math.cos(a), c: STATION.c + 6.3 * Math.sin(a), h: 2.9 }));

// A ring of a turned shape: rows of [radius, height] swept round, n sides. A row that goes up is seen from outside, one that
// goes down from within, one that goes out from below; or the other way about (flip)
function swept(k, rows, n, flip = false, uv = null) { for (let i = 0; i + 1 < rows.length; i++) { const [r0, y0] = rows[i], [r1, y1] = rows[i + 1], l = Math.hypot(r1 - r0, y1 - y0); k.sheet(n, 1, (u, v) => { const a = -u * TAU, r = r0 + (r1 - r0) * v; return [r * Math.cos(a), y0 + (y1 - y0) * v, r * Math.sin(a), ...(uv ? uv(u, v, l) : [u * TAU * Math.max(r0, r1), v * l])]; }, { flip }); } }

// The pavilion at spoke k, its floor's middle at the origin, x spinward, z toward +c. { kit, greens }
export function buildStation(k0) {
  const k = new Kit(9000), greens = [], r = rng(700 + k0 * 31), put = (kind, x, y, z, turn, size) => greens.push([kind, x, y, z, turn, size, r()]);
  const { columns: R, tall: H, eaves: E, tube } = STATION, top = 0.05;
  // the floor: wedges of two stones, a rim, and the wheel in bronze: two rings and twelve spokes
  for (let i = 0; i < N; i++) for (const [q0, q1, tone] of [[2.2, 5.1, 0], [5.35, 8.95, 1]]) {
    const a0 = (i / N) * TAU, a1 = ((i + 1) / N) * TAU, light = (i + tone) % 2;
    k.ink(light ? MAT.flags : MAT.ashlar, ...(light ? [0.52, 0.5, 0.46] : [0.43, 0.4, 0.35]), { ao: 0.8 });
    const n = 3;
    for (let j = 0; j < n; j++) { const a = a0 + ((a1 - a0) * j) / n, b = a0 + ((a1 - a0) * (j + 1)) / n, P = (q, t) => [q * Math.cos(t), top, q * Math.sin(t)]; k.quad(...P(q1, a), ...P(q0, a), ...P(q0, b), ...P(q1, b), 0, j * 0.7, q1 - q0, j * 0.7 + 0.7); }
  }
  k.ink(MAT.metal, ...BRONZE, { ao: 0.9, gloss: 0.8 });
  swept(k, [[5.35, top + 0.004], [5.1, top + 0.004]], 48);
  for (let i = 0; i < N; i++) { const a = (i / N) * TAU, c = Math.cos(a), s = Math.sin(a), w = 0.035, P = (q, e) => [q * c - s * e, top + 0.005, q * s + c * e]; k.quad(...P(8.95, -w), ...P(2.2, -w), ...P(2.2, w), ...P(8.95, w)); }
  k.ink(MAT.ashlar, ...STONE, { ao: 0.85 });
  swept(k, [[STATION.floor, -0.35], [STATION.floor, top], [8.95, top]], 48);
  // the columns
  for (let i = 0; i < N; i++) {
    const a = columnAt(i), x = R * Math.cos(a), z = R * Math.sin(a), q = STATION.r;
    k.ink(MAT.ashlar, ...STONE.map((v) => v * 1.06), { ao: 0.75, top: 0.85 });
    k.F = turned(x, top, z, a);
    k.box(-0.34, 0.34, 0, 0.14, -0.34, 0.34); k.box(-0.33, 0.33, H - 0.16, H, -0.33, 0.33, 'lrdfb');
    const rows = [[q * 1.42, 0.14], [q * 1.42, 0.24], [q * 1.12, 0.32], [q, 0.42], [q * 1.03, 1.5], [q * 0.86, H - 0.5], [q * 0.98, H - 0.44], [q * 0.88, H - 0.38], [q * 1.36, H - 0.16]];
    for (let j = 0; j + 1 < rows.length; j++) k.tube(0, rows[j][1], 0, 0, rows[j + 1][1], 0, rows[j][0], rows[j + 1][0], 14, { v0: rows[j][1] });
    k.F = turned(0, 0, 0, 0);
    // a rose up every third one
    if ((i + k0) % 3 === 0) for (let j = 0; j < 26; j++) { const t = Math.pow(r(), 0.8), b = r() * TAU; put(r() < 0.3 ? 'bloom' : 'ivy', x + 0.3 * Math.cos(b), 0.2 + t * (H + 0.3), z + 0.3 * Math.sin(b), Math.PI / 2 - b, 0.24 + 0.2 * t * r() + 0.1 * t); }
  }
  // the ring beam they carry, and the rafters out from the tube
  k.ink(MAT.ashlar, ...STONE, { ao: 0.7, top: 0.95 });
  swept(k, [[R + 0.34, H + top], [R + 0.34, H + 0.42], [R + 0.44, H + 0.46], [R + 0.44, H + 0.56]], 48);
  swept(k, [[R - 0.32, H + 0.5], [R - 0.32, H + top], [R + 0.34, H + top]], 48);
  const crown = 6.35, inner = tube + 1.1, y0 = H + 0.62, slope = (q) => crown - ((q - inner) * (crown - y0 + 0.35)) / (E - inner);
  k.ink(MAT.planks, ...OAK, { ao: 0.5, top: 0.62 });
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * TAU, F = turned(0, 0, 0, a);
    k.F = F;
    const n = 1, w = i % 3 ? 0.045 : 0.08, d = i % 3 ? 0.14 : 0.24, p = [inner, slope(inner) - 0.09], q = [E - 0.12, slope(E - 0.12) - 0.09];
    for (const g of [-1, 1]) { const z = g * w; if (g > 0) k.quad(p[0], p[1] - d, z, q[0], q[1] - d * 0.6, z, q[0], q[1], z, p[0], p[1], z); else k.quad(q[0], q[1] - d * 0.6, z, p[0], p[1] - d, z, p[0], p[1], z, q[0], q[1], z); }
    k.quad(p[0], p[1] - d, -w, q[0], q[1] - d * 0.6, -w, q[0], q[1] - d * 0.6, w, p[0], p[1] - d, w);
    void n;
  }
  k.F = turned(0, 0, 0, 0);
  // the boards on them, the tiles on those, a gutter, and at the crown a ring of glass between the roof and the tube
  k.ink(MAT.planks, ...OAK.map((v) => v * 1.15), { ao: 0.55, top: 0.62 });
  swept(k, [[inner, slope(inner) - 0.08], [E, slope(E) - 0.08]], 60, false, (u, v, l) => [v * l, u * TAU * 7]);
  k.ink(MAT.tiles, 0.52, 0.5, 0.48, { ao: 1 });
  k.sheet(72, 5, (u, v) => { const a = -u * TAU, q = E + 0.06 + (inner - E - 0.06) * v; return [q * Math.cos(a), slope(q) + 0.05, q * Math.sin(a), u * 12 * 2.4 * 2, v * (E - inner) * 1.05]; });
  k.ink(MAT.metal, 0.16, 0.2, 0.18, { ao: 0.85, gloss: 0.4 });
  swept(k, [[E - 0.02, slope(E) - 0.12], [E + 0.1, slope(E) - 0.1], [E + 0.12, slope(E) + 0.03], [E + 0.02, slope(E) + 0.05]], 60);
  swept(k, [[inner + 0.1, crown - 0.12], [inner + 0.1, crown + 0.16], [inner - 0.02, crown + 0.2]], 40);
  k.ink(MAT.lamp, 0.95, 0.8, 0.6);
  swept(k, [[inner - 0.02, crown - 0.2], [inner - 0.02, crown - 0.04]], 40, true);          // the light under its edge, seen from within
  // benches: two bows of oak on stone, their backs to the columns
  for (const b of BENCHES) {
    const n = 7, wide = 0.92, at = (q, t, y) => [q * Math.cos(b + t), y, q * Math.sin(b + t)];
    k.ink(MAT.ashlar, ...STONE, { ao: 0.6, top: 0.9 });
    for (const t of [-0.4, 0, 0.4]) { k.F = turned(6.75 * Math.cos(b + t), top, 6.75 * Math.sin(b + t), b + t); k.box(-0.24, 0.24, 0, 0.38, -0.12, 0.12, 'lrfb'); }
    k.F = turned(0, 0, 0, 0);
    k.ink(MAT.planks, ...OAK, { ao: 0.85, top: 1 });
    for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) {
      const t0 = -wide / 2 + (wide * i) / n, t1 = -wide / 2 + (wide * (i + 1)) / n, q0 = 6.5 + j * 0.13, q1 = q0 + 0.105, y = top + 0.43;
      k.quad(...at(q1, t0, y), ...at(q0, t0, y), ...at(q0, t1, y), ...at(q1, t1, y));
      if (j === 0) k.quad(...at(q0, t0, y - 0.05), ...at(q0, t1, y - 0.05), ...at(q0, t1, y), ...at(q0, t0, y));
    }
    for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const t0 = -wide / 2 + (wide * i) / n, t1 = -wide / 2 + (wide * (i + 1)) / n, y = top + 0.56 + j * 0.13; for (const [q, g] of [[7.04, 1], [7.08, -1]]) if (g > 0) k.quad(...at(q, t0, y), ...at(q, t1, y), ...at(q, t1, y + 0.1), ...at(q, t0, y + 0.1)); else k.quad(...at(q, t1, y), ...at(q, t0, y), ...at(q, t0, y + 0.1), ...at(q, t1, y + 0.1)); }
    for (const t of [-0.42, 0.42]) k.box(...((c) => [c[0] - 0.03, c[0] + 0.03, top, top + 0.95, c[2] - 0.03, c[2] + 0.03])(at(7.12, t, 0)), 'lrufb');
  }
  // lanterns under the beam, and jars of flowers by the door
  for (const a of LANTERNS) {
    const x = 6.3 * Math.cos(a), z = 6.3 * Math.sin(a), y = 2.75;
    k.ink(MAT.metal, ...IRON, { ao: 0.8, gloss: 0.4 });
    k.tube(x, y + 0.34, z, x, slope(6.3) - 0.2, z, 0.012, 0.012, 4); k.box(x - 0.13, x + 0.13, y + 0.3, y + 0.34, z - 0.13, z + 0.13, 'lrudfb'); k.box(x - 0.11, x + 0.11, y - 0.03, y, z - 0.11, z + 0.11, 'lrudfb');
    for (const g of [-1, 1]) for (const h of [-1, 1]) k.box(x + g * 0.105 - 0.008, x + g * 0.105 + 0.008, y, y + 0.3, z + h * 0.105 - 0.008, z + h * 0.105 + 0.008, 'lrfb');
    k.ink(MAT.lamp, 1, 0.7, 0.4); k.box(x - 0.07, x + 0.07, y + 0.02, y + 0.26, z - 0.07, z + 0.07, 'lrudfb');
  }
  for (const [x, z] of [[-2.3, 3.75], [2.3, 3.75], [-3.8, -2.4], [3.8, -2.4]]) {
    k.ink(MAT.brick, 0.62, 0.42, 0.33, { ao: 0.65, top: 1 });
    k.F = turned(x, top, z, 0); for (const [a, b] of [[[0.2, 0], [0.33, 0.28]], [[0.33, 0.28], [0.34, 0.5]], [[0.34, 0.5], [0.39, 0.54]], [[0.39, 0.54], [0.39, 0.6]]]) k.tube(0, a[1], 0, 0, b[1], 0, a[0], b[0], 14, { v0: a[1] }); k.F = turned(0, 0, 0, 0);
    put('bush', x, top + 0.86, z, r() * 6, 0.5); put('bloom', x + 0.05, top + 0.98, z, r() * 6, 0.46);
  }
  return { kit: k, greens };
}
