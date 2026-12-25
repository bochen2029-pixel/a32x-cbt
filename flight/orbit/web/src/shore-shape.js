// shore-shape.js — what stands on the island at the Gulf's shore (core/shore.cpp, orbit_shore.h), as a shape built by code round the core's own boxes: a
// lighthouse, wooden houses on stilts, sheds, a water tower, a pier with its mole, and boats; and the lie of the ground's rows for whoever draws that. Its own ways: x
// from the island's middle on the way inland, y up from the still sea, z to the right of that; m. No three.js here. MIT.

import { RE } from './frames.js';
import { Shape, STUFF } from './rig-shape.js';

export const SHORE = { along: 60600, long: 14500, wide: 1500 };          // orbit_shore.h's, held equal by a test
export const SHORE_KIND = { light: 0, house: 1, shed: 2, tank: 3, pier: 4, boat: 5 };
export const STAYS = [SHORE_KIND.light, SHORE_KIND.pier];                // when the great wave has been over it
/** How far the ground has fallen away from the middle's level at a place. */
export const falls = (x, z) => (x * x + z * z) / (2 * RE);

const WALLS = [[0.62, 0.60, 0.54], [0.50, 0.58, 0.60], [0.64, 0.55, 0.38], [0.58, 0.46, 0.42], [0.44, 0.54, 0.47], [0.66, 0.65, 0.62], [0.38, 0.44, 0.52]], ROOFS = [[0.20, 0.21, 0.22], [0.26, 0.13, 0.10], [0.14, 0.18, 0.16], [0.36, 0.35, 0.33]];
const WOOD = [0.20, 0.16, 0.12], WHITE = [0.74, 0.74, 0.71], BAND = [0.05, 0.17, 0.13], DARK = [0.03, 0.035, 0.04], STONE = [0.20, 0.19, 0.17], RUST = [0.34, 0.20, 0.13];
const any = (i, j) => { const v = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453; return v - Math.floor(v); };
const panes = (S, x0, x1, y0, y1, z0, z1, n, m) => {   // windows round a wall, so many to a side
  S.ink([0.012, 0.018, 0.024], STUFF.pane);
  for (let i = 0; i < n; i++) { const z = z0 + ((z1 - z0) * (i + 0.5)) / n; S.box(x0 - 0.04, x0, y0, y1, z - 0.5, z + 0.5, 'X'); S.box(x1, x1 + 0.04, y0, y1, z - 0.5, z + 0.5, 'x'); }
  for (let i = 0; i < m; i++) { const x = x0 + ((x1 - x0) * (i + 0.5)) / m; S.box(x - 0.5, x + 0.5, y0, y1, z0 - 0.04, z0, 'Z'); S.box(x - 0.5, x + 0.5, y0, y1, z1, z1 + 0.04, 'z'); }
};
const gable = (S, x0, x1, y0, y1, z0, z1, wall, roof) => {   // a roof with its ridge along the longer side
  const over = 0.45;
  if (x1 - x0 > z1 - z0) {
    const m = (z0 + z1) / 2;
    S.ink(roof).quad([x0 - over, y0, z0 - over], [x1 + over, y0, z0 - over], [x1 + over, y1, m], [x0 - over, y1, m]);
    S.quad([x0 - over, y1, m], [x1 + over, y1, m], [x1 + over, y0, z1 + over], [x0 - over, y0, z1 + over]);
    S.ink(wall); for (const x of [x0, x1]) S.quad([x, y0, z0], [x, y0, z1], [x, y1 - 0.15, m], [x, y1 - 0.15, m], [x === x0 ? -1 : 1, 0, 0]);
  } else {
    const m = (x0 + x1) / 2;
    S.ink(roof).quad([x0 - over, y0, z0 - over], [x0 - over, y0, z1 + over], [m, y1, z1 + over], [m, y1, z0 - over]);
    S.quad([m, y1, z0 - over], [m, y1, z1 + over], [x1 + over, y0, z1 + over], [x1 + over, y0, z0 - over]);
    S.ink(wall); for (const z of [z0, z1]) S.quad([x0, y0, z], [x1, y0, z], [m, y1 - 0.15, z], [m, y1 - 0.15, z], [0, 0, z === z0 ? -1 : 1]);
  }
};

/** boxes: rig-shape.js's boxesOf the core's block (oc_shore_boxes_out); swept: as the great wave leaves it. */
export function village(boxes, { swept = false, fine = 1 } = {}) {
  const S = new Shape(), light = boxes.filter((b) => b.kind === SHORE_KIND.light);
  boxes.forEach((b, i) => {
    if (swept && !STAYS.includes(b.kind)) return;
    const d = falls((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2), y0 = b.y0 - d, y1 = b.y1 - d, x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2;
    if (b.kind === SHORE_KIND.house) {
      const wall = WALLS[Math.floor(any(i, 1) * 6.999)], roof = ROOFS[Math.floor(any(i, 2) * 3.999)], floor = y0 + 0.5 + 2.1, eaves = floor + (y1 - floor) * 0.56, e = 0.5;
      S.ink(WOOD);
      for (const u of [0.04, 0.5, 0.96]) for (const v of [0.04, 0.5, 0.96]) { const px = b.x0 + (b.x1 - b.x0) * u, pz = b.z0 + (b.z1 - b.z0) * v; S.box(px - 0.14, px + 0.14, y0, floor, pz - 0.14, pz + 0.14, 'yY'); }
      S.ink(WOOD, STUFF.plank).box(b.x0, b.x1, floor - 0.22, floor, b.z0, b.z1);
      S.ink(wall).box(b.x0 + 2, b.x1 - e, floor, eaves, b.z0 + e, b.z1 - e, 'yY');   // its porch looks to the sea
      panes(S, b.x0 + 2, b.x1 - e, floor + 0.9, floor + 2.1, b.z0 + e, b.z1 - e, 3, 2);
      gable(S, b.x0 + 0.5, b.x1 - 0.5, eaves, y1, b.z0 + 0.5, b.z1 - 0.5, wall, roof);
      S.ink(WHITE);
      for (const v of [0.05, 0.35, 0.65, 0.95]) { const pz = b.z0 + (b.z1 - b.z0) * v; S.box(b.x0 + 0.1, b.x0 + 0.26, floor, eaves, pz - 0.08, pz + 0.08, 'yY'); }
      if (fine) S.rail([[b.x0 + 0.18, floor, b.z0 + 0.2], [b.x0 + 0.18, floor, b.z1 - 0.2]], 0.95);
    } else if (b.kind === SHORE_KIND.shed) {
      const wall = [RUST, [0.30, 0.34, 0.36], [0.16, 0.24, 0.30]][i % 3];
      S.ink(wall, STUFF.deck).box(b.x0, b.x1, y0, y1 - 2.2, b.z0, b.z1, 'yY');
      gable(S, b.x0, b.x1, y1 - 2.2, y1, b.z0, b.z1, wall, ROOFS[3]);
      S.ink(DARK).box(b.x1, b.x1 + 0.05, y0 + 0.5, y0 + 4.6, z - 2.4, z + 2.4, 'x');
    } else if (b.kind === SHORE_KIND.tank) {
      if (b.y0 < 12) { S.ink([0.45, 0.47, 0.48]).lattice([x, y0, z], [x, y1, z], b.x1 - b.x0 - 0.4, 3.4, 5, 0.17, 0.07, [1, 0, 0]); S.tube([x, y0, z], [x, y1, z], 0.45, 0.45, 10); }
      else { S.ink([0.56, 0.62, 0.64]); const r = (b.x1 - b.x0) / 2, h = y1 - y0; for (const [a, c, p, q] of [[0, 0.16, 0.45, 0.92], [0.16, 0.34, 0.92, 1], [0.34, 0.62, 1, 1], [0.62, 0.86, 1, 0.72], [0.86, 1, 0.72, 0.06]]) S.tube([x, y0 + a * h, z], [x, y0 + c * h, z], p * r, q * r, 20); }
    } else if (b.kind === SHORE_KIND.pier) {
      const wood = b.z1 - b.z0 < 6;
      if (wood) { S.ink(WOOD, STUFF.plank).box(b.x0, b.x1, y1 - 0.3, y1, b.z0, b.z1); S.ink(WOOD); for (let px = b.x0 + 2; px < b.x1; px += 8) for (const pz of [b.z0 + 0.3, b.z1 - 0.3]) S.tube([px, y0, pz], [px, y1 + 0.7, pz], 0.2, 0.2, 7, true); }
      else { S.ink(STONE); const long = b.x1 - b.x0 > b.z1 - b.z0; S.quad([b.x0, y0, b.z0], [b.x1, y0, b.z0], [b.x1 - (long ? 0 : 2.4), y1, b.z0 + (long ? 2.4 : 0)], [b.x0 + (long ? 0 : 2.4), y1, b.z0 + (long ? 2.4 : 0)]); S.quad([b.x1, y0, b.z1], [b.x0, y0, b.z1], [b.x0 + (long ? 0 : 2.4), y1, b.z1 - (long ? 2.4 : 0)], [b.x1 - (long ? 0 : 2.4), y1, b.z1 - (long ? 2.4 : 0)]); S.quad([b.x1, y0, b.z0], [b.x1, y0, b.z1], [b.x1 - 2.4, y1, b.z1 - 2.4], [b.x1 - 2.4, y1, b.z0 + 2.4]); S.quad([b.x0, y0, b.z1], [b.x0, y0, b.z0], [b.x0 + 2.4, y1, b.z0 + 2.4], [b.x0 + 2.4, y1, b.z1 - 2.4]); S.ink([0.27, 0.26, 0.24]).box(b.x0 + 2.4, b.x1 - 2.4, y1 - 0.1, y1, b.z0 + 2.4, b.z1 - 2.4, 'xXyzZ'); }
    } else if (b.kind === SHORE_KIND.boat) {
      const l = (b.x1 - b.x0) / 2, w = (b.z1 - b.z0) / 2, hull = [[0.70, 0.71, 0.70], [0.05, 0.13, 0.22], [0.42, 0.06, 0.04], [0.66, 0.60, 0.44]][Math.floor(any(i, 5) * 3.999)], way = any(i, 6) < 0.5 ? 1 : -1, side = 1.05 - d;
      for (const g of [-1, 1]) { const at = (u, y, out) => [x + way * u * l, y - d, z + g * out * w]; S.ink(hull); S.quad(at(-1, -0.4, 0.8), at(0.35, -0.4, 0.8), at(0.35, 1.05, 1), at(-1, 1.05, 0.9)); S.quad(at(0.35, -0.4, 0.8), at(0.9, -0.4, 0.02), at(1, 1.3, 0.02), at(0.35, 1.05, 1)); }
      S.ink(hull).box(x - way * l - 0.02, x - way * l + 0.02, -0.4 - d, side, z - 0.85 * w, z + 0.85 * w);
      S.ink([0.40, 0.34, 0.26], STUFF.plank).quad([x - l * 0.98, side - 0.25, z - 0.86 * w], [x + l * 0.98, side - 0.25, z - 0.5 * w], [x + l * 0.98, side - 0.25, z + 0.5 * w], [x - l * 0.98, side - 0.25, z + 0.86 * w], [0, 1, 0]);
      S.ink(WHITE).box(x - way * 0.05 * l - 0.32 * l, x - way * 0.05 * l + 0.32 * l, side - 0.25, side + 1.7, z - 0.55 * w, z + 0.55 * w, 'y');
      panes(S, x - way * 0.05 * l - 0.32 * l, x - way * 0.05 * l + 0.32 * l, side + 0.7, side + 1.35, z - 0.55 * w, z + 0.55 * w, 2, 2);
      S.ink([0.5, 0.5, 0.48]).tube([x, side + 1.7, z], [x, y1 - 0.05, z], 0.05, 0.03, 5);
    }
  });
  if (light.length) {   // the lighthouse, over all its boxes: a stone foot, a shaft that draws in, one broad band, its gallery and its lantern
    const [foot, , , top] = light, x = (foot.x0 + foot.x1) / 2, z = (foot.z0 + foot.z1) / 2, d = falls(x, z), y = (v) => v - d, sides = [16, 26, 36][fine], from = foot.y1, to = top.y0, r = (v) => 4.6 - 1.55 * ((v - from) / (to - from));
    S.ink(STONE).tube([x, y(foot.y0), z], [x, y(foot.y1), z], 6.4, 5.4, sides); S.tube([x, y(foot.y1), z], [x, y(foot.y1 + 0.02), z], 5.4, 4.4, sides);
    const n = 9; for (let i = 0; i < n; i++) { const a = from + ((to - from) * i) / n, b = from + ((to - from) * (i + 1)) / n; S.ink(i > 3 && i < 6 ? BAND : WHITE).tube([x, y(a), z], [x, y(b), z], r(a), r(b), sides); }
    S.ink([0.012, 0.018, 0.024], STUFF.pane); for (const v of [0.2, 0.5, 0.8]) { const h = from + (to - from) * v; S.box(x - r(h) - 0.03, x - r(h) + 0.3, y(h), y(h + 1.3), z - 0.4, z + 0.4); }
    S.ink([0.10, 0.11, 0.12]).tube([x, y(to), z], [x, y(to + 0.35), z], 3.1, 4.2, sides); S.tube([x, y(to + 0.35), z], [x, y(to + 0.36), z], 4.2, 0.1, sides);
    if (fine) { const ring = Array.from({ length: 13 }, (_, i) => [x + 4 * Math.cos((i * Math.PI) / 6), y(to + 0.36), z + 4 * Math.sin((i * Math.PI) / 6)]); S.rail(ring, 1.05); }
    S.ink([0.10, 0.11, 0.12]).tube([x, y(to + 0.36), z], [x, y(to + 1.3), z], 2.2, 2.2, sides);
    S.ink([0.30, 0.34, 0.34], STUFF.pane).tube([x, y(to + 1.3), z], [x, y(to + 4), z], 2.05, 2.05, sides);
    S.ink([0.10, 0.11, 0.12]); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; S.tube([x + 2.1 * Math.cos(a), y(to + 1.3), z + 2.1 * Math.sin(a)], [x + 2.1 * Math.cos(a), y(to + 4), z + 2.1 * Math.sin(a)], 0.07, 0.07, 4); }
    S.ink(BAND).tube([x, y(to + 4), z], [x, y(to + 6.1), z], 2.6, 0.25, sides); S.tube([x, y(to + 6.1), z], [x, y(top.y1 - 0.2), z], 0.12, 0.05, 6);
  }
  return S;
}
/** The lighthouse's lamp, and the lamps of the pier and the street. */
export function shoreLamps(boxes, swept = false) {
  const top = boxes.filter((b) => b.kind === SHORE_KIND.light).pop(), x = (top.x0 + top.x1) / 2, z = (top.z0 + top.z1) / 2, out = [{ p: [x, top.y0 + 2.6 - falls(x, z), z], colour: [2.4, 2.2, 1.8], run: 0.5, size: 16 }];
  if (!swept) for (const b of boxes) if (b.kind === SHORE_KIND.house) out.push({ p: [b.x0 + 0.6, b.y0 + 4.6 - falls(b.x0, b.z0), (b.z0 + b.z1) / 2], colour: [1, 0.72, 0.42], run: -1, size: 5 });
  const pier = boxes.find((b) => b.kind === SHORE_KIND.pier);
  for (let i = 0; i < 5; i++) { const px = pier.x0 + ((pier.x1 - pier.x0) * (i + 0.5)) / 5; out.push({ p: [px, 4.2 - falls(px, pier.z0), pier.z0 + 0.3], colour: [1, 0.86, 0.6], run: -1, size: 6 }); }
  return out;
}

/** The ground's rows, m in from the sea's edge: close together where it is uneven, and over the edge into the water and the bay. */
export function rows(wide) {
  const out = [-420, -260, -150, -90, -50, -25, -10, 0, 8, 18, 30, 44, 60, 76];
  for (let v = 90; v < 340; v += 7) out.push(v);
  for (let v = 340; v < wide - 40; v += 24) out.push(v);
  out.push(wide - 30, wide - 15, wide - 5, wide, wide + 8, wide + 30, wide + 90, wide + 170);
  return out;
}
/** Where the sea's edge lies, m from the platform on the way in, and how wide the island is there: core/shore.cpp's edge() and across(). */
export const edge = (z) => 60000 + 120 * Math.sin(z / 2900 + 1) + 45 * Math.sin(z / 930) + (z * z) / 3e5;
export function across(z) { const u = (z / SHORE.long) ** 2; return u >= 1 ? 0 : SHORE.wide * Math.sqrt(1 - u ** 3) * (1 + 0.17 * Math.sin(z / 2100 + 2) + 0.08 * Math.sin(z / 770)); }
