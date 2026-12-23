// The craft's lettering and its emblem, drawn by code: letters as strokes on a small grid, cut-cornered like a
// stencil's, and the Ring as a wheel of six spokes. They are kept as distances, not as ink: each texel says how
// far it is from the nearest stroke's edge, so that the shader can cut an edge there as sharp as the picture is,
// from a small texture and at any distance. No font file, no canvas, no three.js. MIT.

// Each letter's strokes on a grid 4 wide and 6 tall, y up, c the cut corner.
const c = 1.1;
const box = [[c, 0], [4 - c, 0], [4, c], [4, 6 - c], [4 - c, 6], [c, 6], [0, 6 - c], [0, c], [c, 0]];
const GLYPHS = {
  A: [[[0, 0], [0, 6 - c], [c, 6], [4 - c, 6], [4, 6 - c], [4, 0]], [[0, 2.4], [4, 2.4]]],
  C: [[[4, c], [4 - c, 0], [c, 0], [0, c], [0, 6 - c], [c, 6], [4 - c, 6], [4, 6 - c]]],
  E: [[[4, 0], [0, 0], [0, 6], [4, 6]], [[0, 3], [3.2, 3]]],
  G: [[[4, 6 - c], [4 - c, 6], [c, 6], [0, 6 - c], [0, c], [c, 0], [4 - c, 0], [4, c], [4, 2.8], [2.3, 2.8]]],
  I: [[[0.6, 0], [0.6, 6]]],
  N: [[[0, 0], [0, 6], [4, 0], [4, 6]]],
  O: [box],
  P: [[[0, 0], [0, 6], [4 - c, 6], [4, 6 - c], [4, 2.7 + c], [4 - c, 2.7], [0, 2.7]]],
  R: [[[0, 0], [0, 6], [4 - c, 6], [4, 6 - c], [4, 2.7 + c], [4 - c, 2.7], [0, 2.7]], [[1.9, 2.7], [4, 0]]],
  S: [[[0, c], [c, 0], [4 - c, 0], [4, c], [4, 3 - c * 0.6], [4 - c, 3], [c, 3], [0, 3 + c * 0.6], [0, 6 - c], [c, 6], [4 - c, 6], [4, 6 - c]]],
  T: [[[0, 6], [4, 6]], [[2, 6], [2, 0]]],
  U: [[[0, 6], [0, c], [c, 0], [4 - c, 0], [4, c], [4, 6]]],
  W: [[[0, 6], [0.9, 0], [2.4, 4.2], [3.9, 0], [4.8, 6]]],
  Y: [[[0, 6], [2, 3], [4, 6]], [[2, 3], [2, 0]]],
  0: [box, [[1.35, 1.5], [2.65, 4.5]]],
  1: [[[0.2, 4.7], [1.5, 6], [1.5, 0]]],
};
const WIDTH = { I: 1.2, W: 4.8, 1: 1.5 };

// A line of text as strokes, its height 6 units, letters 1.35 units apart: { strokes: [[p, q], ...], width }.
export function lettering(text) {
  const strokes = [];
  let x = 0;
  for (const ch of text) {
    if (ch === ' ') { x += 2.6; continue; }
    const g = GLYPHS[ch];
    if (!g) throw new Error(`no letter ${ch} is drawn`);
    for (const line of g) for (let i = 0; i < line.length - 1; i++) strokes.push([[line[i][0] + x, line[i][1]], [line[i + 1][0] + x, line[i + 1][1]]]);
    x += (WIDTH[ch] ?? 4) + 1.35;
  }
  return { strokes, width: x - 1.35 };
}

// The Ring's emblem in a circle of radius 1: its band, its hub and six spokes, as distances inside (+) the ink.
export function emblem(x, y) {
  const r = Math.hypot(x, y), a = Math.atan2(y, x), k = Math.PI / 3, off = Math.abs(((((a % k) + k) % k) + k / 2) % k - k / 2);
  const band = 0.085 - Math.abs(r - 0.9), hub = 0.2 - r, spoke = Math.min(0.036 - r * Math.sin(off), r - 0.1, 0.9 - r);
  return Math.max(band, hub, spoke);
}

function segment(px, py, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.min(1, Math.max(0, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t);
}

// The sheet: 8 by 2 square cells. The name fills the upper row; below it the number, the emblem and a small
// warning line. Each texel holds the distance to the ink's edge in cell heights, 0.5 at the edge, SPREAD a unit.
export const SPREAD = 0.16;
export const SHEET = { name: [0, 0.5, 1, 0.5], number: [0, 0, 0.1875, 0.5], emblem: [0.1875, 0, 0.125, 0.5], step: [0.375, 0, 0.5, 0.25] };   // u, v, width, height

export function marksSheet(size = 1024) {
  const w = size, h = size / 4, out = new Uint8Array(w * h), cell = h / 2;
  const put = (i, j, d) => { const v = Math.round(255 * Math.min(1, Math.max(0, 0.5 + d / (2 * SPREAD)))), k = j * w + i; if (v > out[k]) out[k] = v; };
  const line = (text, x0, y0, tall, wide, stroke) => {   // text into a box, its strokes `stroke` units wide
    const { strokes, width } = lettering(text), k = Math.min((tall * 0.72) / 6, (wide * 0.96) / width), ox = x0 + (wide - width * k) / 2, oy = y0 + (tall - 6 * k) / 2;
    const reach = SPREAD * cell + stroke * k;
    for (const [a, b] of strokes) {
      const A = [ox + a[0] * k, oy + a[1] * k], B = [ox + b[0] * k, oy + b[1] * k];
      for (let j = Math.max(0, Math.floor(Math.min(A[1], B[1]) - reach)); j < Math.min(h, Math.max(A[1], B[1]) + reach); j++) {
        for (let i = Math.max(0, Math.floor(Math.min(A[0], B[0]) - reach)); i < Math.min(w, Math.max(A[0], B[0]) + reach); i++) {
          put(i, j, ((stroke * k) / 2 - segment(i + 0.5, j + 0.5, A, B)) / cell);
        }
      }
    }
  };
  line('RUNWAY TO RING', 0, cell, cell, w, 1.0);
  line('01', 0, 0, cell, cell * 1.5, 1.25);
  line('NO STEP', cell * 3, 0, cell / 2, cell * 4, 0.9);
  for (let j = 0; j < cell; j++) for (let i = 0; i < cell; i++) {
    const x = ((i + 0.5) / cell) * 2 - 1, y = ((j + 0.5) / cell) * 2 - 1;
    put(Math.floor(cell * 1.5) + i, j, emblem(x / 0.92, y / 0.92) * 0.46);
  }
  return { bytes: out, width: w, height: h };
}
