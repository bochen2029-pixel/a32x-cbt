// The light that the deck's own lamps throw on its plating, worked out once from the plan (ring-deck-plan.js) into maps,
// so that every pool lies under its lamp and every shadow behind its thing, at the price of one look-up a pixel. Two maps:
// the whole deck's, of all the lamps that burn the same all night (with how open to the sky each place is in its fourth
// channel); and one mast's over a pad, used four times over, mirrored, for the floods come up and go down with a landing, and
// the craft stands in them. No three.js here, so the tests can read the light. MIT.

import { FENCE, HALF_C, HALF_S, LIGHT, MAST, MOUTHS, PADS, SHEDS, SIGNAL, TANKS, CLUTTER, STANDS, WALKWAY, WALKWAYS, lamps, mouthShines, mouthTop } from './ring-deck-plan.js';

export const MOST = 4;                       // the brightest a map can hold, as a share of what a white wall in the Sun gives
const enc = (v) => Math.round(255 * Math.sqrt(Math.min(1, Math.max(0, v) / MOST)));   // its root: finer in the dark
export const dec = (b) => MOST * (b / 255) ** 2;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- shadows on the plating --------------------------------------------------------------------------
// The shadow of a thing from a lamp, on level plating, is a convex shape: its corners, each thrown from the lamp. shapes: lists of
// [s, c] in order round, and how dark each is.
function thrown(l, s, c, h) { const k = l.h / Math.max(l.h - h, 0.2); return [l.s + (s - l.s) * k, l.c + (c - l.c) * k]; }
function hull(pts) {
  pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (list) => { const o = []; for (const p of list) { while (o.length > 1 && turn(o[o.length - 2], o[o.length - 1], p) <= 0) o.pop(); o.push(p); } o.pop(); return o; };
  return [...half(pts), ...half(pts.reverse())];
}
function boxShadow(l, b) {
  const p = [];
  for (const s of [b.s0, b.s1]) for (const c of [b.c0, b.c1]) { p.push(thrown(l, s, c, Math.min(b.h1, l.h - 0.3))); p.push(b.h0 > 0 ? thrown(l, s, c, b.h0) : [s, c]); }
  return hull(p);
}

// How much of a lamp's light a grid of places loses to the shapes between: a mask over the lamp's own box of the map, 1 for none.
class Mask {
  constructor(x0, y0, nx, ny, step, stepY) { Object.assign(this, { x0, y0, nx, ny, step, stepY }); this.a = new Float32Array(nx * ny).fill(1); }
  shade(shape, dark, soft) {   // shape: anticlockwise, in metres
    const { x0, y0, nx, ny, step, stepY, a } = this;
    let lo0 = Infinity, hi0 = -Infinity, lo1 = Infinity, hi1 = -Infinity;
    for (const [x, y] of shape) { lo0 = Math.min(lo0, x); hi0 = Math.max(hi0, x); lo1 = Math.min(lo1, y); hi1 = Math.max(hi1, y); }
    const i0 = Math.max(0, Math.floor((lo0 - soft - x0) / step)), i1 = Math.min(nx - 1, Math.ceil((hi0 + soft - x0) / step));
    const j0 = Math.max(0, Math.floor((lo1 - soft - y0) / stepY)), j1 = Math.min(ny - 1, Math.ceil((hi1 + soft - y0) / stepY));
    const edges = shape.map((p, k) => { const q = shape[(k + 1) % shape.length], dx = q[0] - p[0], dy = q[1] - p[1], n = Math.hypot(dx, dy) || 1; return [p[0], p[1], -dy / n, dx / n]; });
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = x0 + (i + 0.5) * step, y = y0 + (j + 0.5) * stepY;
      let in_ = Infinity;
      for (const e of edges) { const d = (x - e[0]) * e[2] + (y - e[1]) * e[3]; if (d < in_) in_ = d; if (in_ < -soft) break; }
      if (in_ > -soft) { const k = j * nx + i; a[k] = Math.min(a[k], 1 - dark * smooth(-soft, soft, in_)); }
    }
  }
}

// What throws a shadow under the lamps, as boxes; low things only: what is higher than a lamp is beside it.
function casters() {
  const out = CLUTTER.map((b) => ({ s0: b.s - b.l / 2, s1: b.s + b.l / 2, c0: b.c - b.w / 2, c1: b.c + b.w / 2, h0: b.h0, h1: b.h0 + b.tall }));
  for (const h of SHEDS) for (const [s0, s1, c0, c1] of [[h.s0, h.s0 + h.wall, h.c0, h.c1], [h.s0, h.s1, h.c0, h.c0 + h.wall], [h.s0, h.s1, h.c1 - h.wall, h.c1]]) out.push({ s0, s1, c0, c1, h0: 0, h1: h.tall, shed: true });
  for (const t of TANKS) out.push({ s0: t.s - t.r * 0.9, s1: t.s + t.r * 0.9, c0: t.c - t.r * 0.9, c1: t.c + t.r * 0.9, h0: 0, h1: t.tall });
  for (const x of SIGNAL.legs) for (const c of [SIGNAL.c0 + 1.2, SIGNAL.c1 + 6.5]) out.push({ s0: x - 0.8, s1: x + 0.8, c0: c - 0.8, c1: c + 0.8, h0: 0, h1: 12 });
  for (const k of STANDS) { out.push({ s0: k.s - 1.8, s1: k.s + 1.8, c0: k.c - 11, c1: k.c + 11, h0: 1.2, h1: 4.2 }); out.push({ s0: k.s - 7, s1: k.s + 7, c0: k.c - (k.c > 0 ? 0 : 9), c1: k.c + (k.c > 0 ? 9 : 0), h0: 1.6, h1: 2.6 }); }
  return out;
}

// A lit upright rectangle's light on level plating at its foot's height: the share of the sky it fills, as the plating sees it,
// from d metres before it, x along from its middle; half its width, tall its height. (The form factor of a rectangle square to a small patch.)
export function mouthLight(d, x, half, tall) {
  d = Math.max(d, 0.4);
  const k = Math.hypot(d, tall), one = (w) => Math.atan(w / d) - (d / k) * Math.atan(w / k);
  return (one(half - x) + one(half + x)) / (2 * Math.PI);
}

// The deck's map, w by h: RGBA8, each colour's root over MOST; the fourth how open to the sky the place is, 0 to 1.
export function bakeDeck(w, h) {
  const step = (2 * HALF_S) / w, stepY = (2 * HALF_C) / h, n = w * h, rgb = new Float32Array(n * 3), open = new Float32Array(n).fill(1), things = casters();
  for (const l of lamps()) {
    const i0 = Math.max(0, Math.floor((l.s - l.far + HALF_S) / step)), i1 = Math.min(w - 1, Math.ceil((l.s + l.far + HALF_S) / step));
    const j0 = Math.max(0, Math.floor((l.c - l.far + HALF_C) / stepY)), j1 = Math.min(h - 1, Math.ceil((l.c + l.far + HALF_C) / stepY));
    if (i1 < i0 || j1 < j0) continue;
    const nx = i1 - i0 + 1, ny = j1 - j0 + 1, m = new Mask(i0 * step - HALF_S, j0 * stepY - HALF_C, nx, ny, step, stepY);
    for (const b of things) {
      if (b.s1 < l.s - l.far || b.s0 > l.s + l.far || b.c1 < l.c - l.far || b.c0 > l.c + l.far || b.h0 >= l.h - 0.4 || (l.inside && b.shed && !(b.s1 <= l.inside.s0 + 1 || b.c1 - b.c0 < 1))) continue;
      m.shade(boxShadow(l, b), 0.9, Math.max(step * 0.8, 0.5));
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = (i0 + i + 0.5) * step - HALF_S - l.s, y = (j0 + j + 0.5) * stepY - HALF_C - l.c, d2 = x * x + y * y + l.h * l.h, r = Math.sqrt(x * x + y * y);
      if (r > l.far) continue;
      const v = ((l.power * l.h) / (d2 * Math.sqrt(d2))) * m.a[j * nx + i] * (1 - smooth(l.far * 0.6, l.far, r)), k = ((j0 + j) * w + i0 + i) * 3;
      rgb[k] += v * l.colour[0]; rgb[k + 1] += v * l.colour[1]; rgb[k + 2] += v * l.colour[2];
    }
  }
  // the hangars' mouths
  for (const q of MOUTHS) {
    const shine = mouthShines(q) * 1.25, tall = mouthTop(q), far = 190;
    const i0 = Math.max(0, Math.floor((q.s - 150 + HALF_S) / step)), i1 = Math.min(w - 1, Math.ceil((q.s + 150 + HALF_S) / step));
    for (let j = 0; j < h; j++) {
      const c = (j + 0.5) * stepY - HALF_C, d = HALF_C - q.side * c;
      if (d > far) continue;
      for (let i = i0; i <= i1; i++) {
        const x = (i + 0.5) * step - HALF_S - q.s, v = shine * mouthLight(d, x, q.half, tall) * (1 - smooth(far * 0.5, far, Math.hypot(d, x))), k = (j * w + i) * 3;
        rgb[k] += v * LIGHT.mouth[0]; rgb[k + 1] += v * LIGHT.mouth[1]; rgb[k + 2] += v * LIGHT.mouth[2];
      }
    }
  }
  // where things stand close about, less of the sky: under them, and round their feet by about their height
  const near = [...things, { s0: SIGNAL.s0, s1: SIGNAL.s1, c0: SIGNAL.c0, c1: SIGNAL.c1 + 8, h0: SIGNAL.floor, h1: SIGNAL.floor + SIGNAL.tall }, ...WALKWAYS.map((x) => ({ s0: x.s - WALKWAY.half, s1: x.s + WALKWAY.half, c0: WALKWAY.c1, c1: WALKWAY.c0, h0: WALKWAY.floor, h1: WALKWAY.floor + 3 }))];
  for (const b of near) {
    const reach = b.h0 > 1 ? b.h0 * 0.7 : Math.min(7, 0.8 + (b.h1 - b.h0) * 0.7), deep = b.h0 > 1 ? 0.5 : 0.72;
    const i0 = Math.max(0, Math.floor((b.s0 - reach + HALF_S) / step)), i1 = Math.min(w - 1, Math.ceil((b.s1 + reach + HALF_S) / step));
    const j0 = Math.max(0, Math.floor((b.c0 - reach + HALF_C) / stepY)), j1 = Math.min(h - 1, Math.ceil((b.c1 + reach + HALF_C) / stepY));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = (i + 0.5) * step - HALF_S, y = (j + 0.5) * stepY - HALF_C, d = Math.hypot(Math.max(b.s0 - x, 0, x - b.s1), Math.max(b.c0 - y, 0, y - b.c1));
      open[j * w + i] *= 1 - deep * (1 - smooth(-reach * 0.15, reach, d));
    }
  }
  const out = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) out[i * 4 + k] = enc(rgb[i * 3 + k]); out[i * 4 + 3] = Math.round(255 * open[i]); }
  return out;
}

// ---- one mast over its pad ---------------------------------------------------------------------------------
export const PAD_MAP = 112;   // m: the pad's map reaches this far from its middle each way

// What the mast at (+along, +across) gives level plating at (x, y) from the pad's middle, nothing between: a long pool laid
// over the pad from the mast's foot out past the far side, as such a head's own glasses shape it, so that the four together light the
// pad evenly to its rim and are gone soon past the fences: a bright round stage, and the dark about it for the wet plating to mirror it in.
// And a little that spills about the foot.
export const POOL = { on: 0.33, long: 56, wide: 38, inner: 0.55, past: 4, spill: 110 };   // inner: the share of it that is even
export function mastLight(x, y) {
  const n = Math.hypot(MAST.headAlong, MAST.headAcross), ux = -MAST.headAlong / n, uy = -MAST.headAcross / n;
  const a = x * ux + y * uy - POOL.past, b = -x * uy + y * ux, e = Math.hypot(a / POOL.long, b / POOL.wide), dx = x - MAST.headAlong, dy = y - MAST.headAcross, h = MAST.tall - 0.7;
  const near = 1 + 0.35 * smooth(20, -50, a);                              // brighter toward the mast
  return POOL.on * near * (1 - smooth(POOL.inner, 1, e)) + (POOL.spill * h) / (dx * dx + dy * dy + h * h) ** 1.5;
}
// The map: one channel, its root over MOST, n by n; the fences' slats in its way. all: the four masts together, for the low tier's one look-up.
export function bakeMast(n, all = false) {
  const step = (2 * PAD_MAP) / n, out = new Uint8Array(n * n), l = { s: MAST.headAlong, c: MAST.headAcross, h: MAST.tall - 0.7 }, m = new Mask(-PAD_MAP, -PAD_MAP, n, n, step, step);
  for (const j of [-1, 1]) for (const g of [-1, 1]) for (let i = 0; i < FENCE.slats; i++) {
    const at = (k) => { const a = g * (FENCE.from + ((FENCE.to - FENCE.from) * k) / FENCE.slats); return [FENCE.r * Math.sin(a), j * FENCE.r * Math.cos(a)]; }, a = at(i), b = at(i + 1);
    m.shade(hull([a, b, thrown(l, ...a, FENCE.tall), thrown(l, ...b, FENCE.tall)]), 0.72, Math.max(step * 0.6, 0.35));
  }
  const one = (i, j) => mastLight((i + 0.5) * step - PAD_MAP, (j + 0.5) * step - PAD_MAP) * m.a[j * n + i], k = n - 1;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) out[j * n + i] = enc(all ? one(i, j) + one(k - i, j) + one(i, k - j) + one(k - i, k - j) : one(i, j));
  return out;
}
export { LIGHT, PADS };
