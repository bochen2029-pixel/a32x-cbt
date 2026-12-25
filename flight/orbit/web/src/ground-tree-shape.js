// Trees with a form of their own: a trunk that parts into branches as a real one does, each limb as thick as what it
// carries needs, out to clumps of leaves; the clumps where the pictures of the same kind of tree, seen from the air, have
// theirs (ring-tree-paint.js), so that a tree is the same tree as one walks up to it. And the leaves themselves, drawn
// into small sheets. All from seeds. No three.js here. MIT.

import { Kit, MAT } from './ground-kit.js';
import { rng } from './paint.js';
import { KINDS } from './ring-tree-paint.js';
import { SPECIES } from './ring-land-paint.js';

export const WOOD = 200;                 // aLook.x of a limb, where a leaf's is its kind's number
// The leaves there are, past the trees': each { sheet: which tree's leaves it is drawn with, leaf: its colour }
export const GREENS = { ivy: { sheet: 'ivy', leaf: [0.036, 0.078, 0.022] }, trail: { sheet: 'willow', leaf: [0.075, 0.13, 0.05] }, bloom: { sheet: 'flower', leaf: [0.5, 0.2, 0.22] }, tuft: { sheet: 'grass', leaf: [0.12, 0.17, 0.09] }, bush: { sheet: 'shrub', leaf: [0.06, 0.11, 0.03] }, reed: { sheet: 'reed', leaf: [0.12, 0.15, 0.05] } };
export const LEAVES = [...SPECIES, ...Object.keys(GREENS)];
export const SHEETS = [...SPECIES, 'reed', 'ivy', 'grass', 'flower'];   // the painted sheets, in their order

const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };

// One tree a metre tall, its foot at the origin, into a Kit. fine: 0 for near the eye, 1 for the middle distance; cards:
// how many pieces its leaves are in, each a picture of some hundreds of them.
export function growTree(name, seed, fine = 0, cards = fine ? 210 : 1350) {
  const k = KINDS[name], r = rng(seed), kit = new Kit(4096), row = SPECIES.indexOf(name), wood = k.pale ? [0.62, 0.6, 0.56] : [0.25, 0.245, 0.23];
  const balls = Array.from({ length: k.balls }, () => { const [x, y, z] = k.at(r); return { x, y, z, r: k.r[0] + (k.r[1] - k.r[0]) * r() }; });
  let low = 1, high = 0;
  for (const b of balls) { low = Math.min(low, b.y - b.r); high = Math.max(high, b.y + b.r); }

  if (k.trunk[0] > 0) {
    // the limbs: points, each hung from another. The trunk first, wandering a little, on up into the crown
    const P = [{ x: 0, y: -0.03, z: 0, up: -1, load: 0 }], leader = name === 'poplar' || name === 'pine' || name === 'birch' ? 0.9 * high : name === 'lime' ? 0.72 * high : Math.min(k.trunk[1], low + 0.12 * (high - low) + 0.05);
    const n = Math.max(4, Math.round(leader / 0.09)), lean = [(r() - 0.5) * 0.05, (r() - 0.5) * 0.05], sway = r() * 6.3;
    for (let i = 1; i <= n; i++) { const t = i / n; P.push({ x: lean[0] * t + 0.012 * Math.sin(sway + 5 * t), y: leader * t, z: lean[1] * t + 0.012 * Math.cos(sway * 2 + 4 * t), up: i - 1, load: 0 }); }
    const trunkEnd = P.length;
    // then a way out to each clump, the nearest first, from whatever limb it is easiest to reach from: below it, and near
    const order = balls.map((b, i) => i).sort((a, b) => Math.hypot(balls[a].x, balls[a].z, balls[a].y - leader) - Math.hypot(balls[b].x, balls[b].z, balls[b].y - leader));
    for (const i of order) {
      if (fine ? i % Math.ceil(balls.length / 34) : i % Math.ceil(balls.length / 130)) continue;   // a limb to every so many of them
      const b = balls[i];
      let best = 0, cost = Infinity;
      for (let j = 2; j < P.length; j++) {
        const p = P[j], d = Math.hypot(p.x - b.x, p.y - b.y, p.z - b.z), rise = b.y - p.y, c = d + (rise < 0.25 * d ? (0.25 * d - rise) * 1.6 : 0) + (j < trunkEnd ? 0 : 0.012);
        if (c < cost) { cost = c; best = j; }
      }
      const a = P[best], d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), steps = fine ? 1 : Math.max(1, Math.round(d / 0.09));
      let at = best;
      for (let s = 1; s <= steps; s++) {   // out first, then up, with a kink
        const t = s / steps, e = t * t * 0.35 + t * 0.65, w = (s < steps ? 0.018 : 0) * d * 5;
        P.push({ x: a.x + (b.x - a.x) * t + (r() - 0.5) * w, y: a.y + (b.y - a.y) * e + (r() - 0.5) * w, z: a.z + (b.z - a.z) * t + (r() - 0.5) * w, up: at, load: 0 });
        at = P.length - 1;
      }
      P[at].load = b.r * b.r;
    }
    // what each carries, and so how thick it is: the squares of the parts make the whole's, nearly (da Vinci's rule)
    for (let j = P.length - 1; j > 0; j--) P[P[j].up].load += P[j].load;
    const base = P[1].load, thick = (j) => Math.max(0.0016, k.trunk[0] * 0.92 * Math.pow(Math.max(P[j].load, 1e-9) / base, 0.47));
    kit.ink(MAT.bark, ...wood, { ao: 0.85 });
    for (let j = 1; j < P.length; j++) {
      const q = P[j], p = P[q.up], rq = thick(j), rp = q.up === 0 ? thick(1) * 1.5 : Math.min(thick(q.up), rq * 1.5);
      if (rq < (fine ? 0.0045 : 0.0022)) continue;
      const inner = 0.45 + 0.5 * Math.min(1, Math.hypot(q.x, q.z) / 0.3);
      kit.shade(j < trunkEnd ? (q.y < low ? 0.9 : 0.6) : inner * 0.8);
      kit.tube(p.x, p.y, p.z, q.x, q.y, q.z, rp, rq, fine ? (rq > 0.012 ? 5 : 3) : rq > 0.02 ? 9 : rq > 0.008 ? 6 : rq > 0.004 ? 4 : 3, { v0: q.y });
    }
    if (!fine) {   // the roots' flare at its foot
      const R = thick(1);
      for (let i = 0, m = 5 + Math.floor(r() * 3); i < m; i++) { const a = (i / m) * 6.283 + r() * 0.6, l = R * (2.0 + r() * 1.4); kit.shade(0.7); kit.tube(Math.cos(a) * R * 0.45, R * 1.7, Math.sin(a) * R * 0.45, Math.cos(a) * l, -0.012, Math.sin(a) * l, R * 0.55, R * 0.2, 5); }
    }
    for (let i = 0; i < kit.nv; i++) { kit.look[i * 4] = WOOD; kit.look[i * 4 + 3] = Math.round(255 * Math.min(0.12, 0.1 * kit.pos[i * 3 + 1] * kit.pos[i * 3 + 1])); }   // a tree gives a little, as the square of the height
  }

  // the leaves: cards about each clump, turned every way but mostly out, each corner lit as the crown's round face is
  const mid = (low + high) / 2, hang = name === 'willow';
  // as many to a clump as its share of the crown, and of a size that the crown is as closely covered however many there are
  const area = balls.reduce((a, b) => a + b.r * b.r, 0), most = cards * (name === 'blossom' ? (fine ? 1.9 : 1.1) : name === 'pine' ? 1.1 : name === 'shrub' ? 0.5 : 1), half = Math.sqrt(((fine ? (name === 'blossom' ? 5.2 : 7.2) : 5.4) * area) / most);
  for (const b of balls) {
    const count = Math.max(1, Math.round(((most * b.r * b.r) / area) * (0.7 + 0.6 * r()))), tone = r();
    for (let c = 0; c < count; c++) {
      let d;
      do d = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]; while (Math.hypot(...d) > 1 || Math.hypot(...d) < 0.05);
      d = unit(d);
      const out = fine ? 0.35 + 0.4 * r() : 0.42 + 0.68 * r(), x = b.x + d[0] * b.r * out, y = b.y + d[1] * b.r * out, z = b.z + d[2] * b.r * out;
      const size = half * (0.8 + 0.4 * r()) * (hang ? 1.25 : 1);
      // the card's own two ways: across a random line in the plane square to a way mostly outward
      const face = unit([d[0] + (r() - 0.5) * 1.3, d[1] * 0.7 + 0.25 + (r() - 0.5) * 1.1, d[2] + (r() - 0.5) * 1.3]);
      let u = hang ? unit([-face[2], 0, face[0]]) : unit([face[1] * (r() - 0.5) - face[2] * (r() - 0.5), face[2] * (r() - 0.5) - face[0] * (r() - 0.5), face[0] * (r() - 0.5) - face[1] * (r() - 0.5)]);
      const dot = u[0] * face[0] + u[1] * face[1] + u[2] * face[2];
      u = unit(u.map((q, i) => q - dot * face[i]));
      let w = [face[1] * u[2] - face[2] * u[1], face[2] * u[0] - face[0] * u[2], face[0] * u[1] - face[1] * u[0]];
      if (hang && w[1] < 0) { w = w.map((q) => -q); u = u.map((q) => -q); }
      const crown = unit([x, (y - mid) * 0.9 + 0.06, z]), n = unit([0, 1, 2].map((i) => crown[i] * 0.55 + d[i] * 0.45));
      const upf = (y - low) / (high - low), wide = Math.hypot(x, z) / 0.45, open = Math.min(1, Math.max(0.12, 0.2 + 0.5 * upf + 0.45 * Math.max(0, wide - 0.25)));
      kit.room(4, 6);
      const base = kit.nv, own = Math.round(255 * Math.min(1, tone * 0.6 + r() * 0.4)), sway = Math.round(255 * Math.min(1, 0.1 * y * y + 0.06 + 0.1 * r()));
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, e]) => {
        const v = kit.vertex(x + (u[0] * a + w[0] * e) * size, y + (u[1] * a + w[1] * e) * size, z + (u[2] * a + w[2] * e) * size, n[0], n[1], n[2], a * 0.5 + 0.5, e * 0.5 + 0.5, Math.round(255 * open));
        kit.look[v * 4] = row; kit.look[v * 4 + 2] = own; kit.look[v * 4 + 3] = sway;
      });
      kit.tri(base, base + 1, base + 2);
      kit.tri(base, base + 2, base + 3);
    }
  }
  return kit;
}

// A clump of green a metre or so across, for what grows on houses and in pots and at the water: ivy flat on a wall (facing
// +z) or lying over a frame (up), strands that hang from the origin, tufts and reeds that stand on it, bushes and flowers.
export function growClump(name, seed = 5) {
  const r = rng(seed), kit = new Kit(256), kind = LEAVES.indexOf(name === 'ivyUp' ? 'ivy' : name), card = (x, y, z, face, up, sx, sy, n, open, sway) => {
    const d = up[0] * face[0] + up[1] * face[1] + up[2] * face[2], w = unit([0, 1, 2].map((i) => up[i] - d * face[i])), u = [w[1] * face[2] - w[2] * face[1], w[2] * face[0] - w[0] * face[2], w[0] * face[1] - w[1] * face[0]], N = unit(n), own = Math.round(255 * r());
    kit.room(4, 6);
    const base = kit.nv;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, e]) => {
      const v = kit.vertex(x + u[0] * a * sx + w[0] * e * sy, y + u[1] * a * sx + w[1] * e * sy, z + u[2] * a * sx + w[2] * e * sy, N[0], N[1], N[2], a * 0.5 + 0.5, e * 0.5 + 0.5, Math.round(255 * open));
      kit.look[v * 4] = kind; kit.look[v * 4 + 2] = own; kit.look[v * 4 + 3] = Math.round(255 * sway * (name === 'trail' ? (e < 0 ? 1 : 0) : e > 0 ? 1 : name === 'reed' || name === 'tuft' ? 0 : 0.5));   // what stands gives at its top, what hangs at its foot
    });
    kit.tri(base, base + 1, base + 2); kit.tri(base, base + 2, base + 3);
  };
  const any = (k) => (r() - 0.5) * 2 * k;
  if (name === 'ivy' || name === 'ivyUp') {
    for (let i = 0; i < 9; i++) {
      const a = r() * 6.283, d = 0.62 * Math.sqrt(r()), out = 0.1 + 0.3 * r(), face = name === 'ivy' ? unit([any(0.6), any(0.5) + 0.2, 1]) : unit([any(0.5), 1, any(0.5)]);
      if (name === 'ivy') card(d * Math.cos(a), d * Math.sin(a), out, face, [any(0.6), -1, 0], 0.55, 0.55, [any(0.4), 0.35, 1], 0.55 + 0.4 * out, 0.05); else card(d * Math.cos(a), out - 0.2, d * Math.sin(a), face, [any(1), 0, any(1)], 0.6, 0.6, [any(0.5), 1, any(0.5)], 0.6 + 0.4 * out, 0.05);
    }
  } else if (name === 'trail') for (let i = 0; i < 10; i++) { const a = any(1.3), l = 0.35 + 0.75 * r(), x = any(0.55); card(x, -l * 0.92 + 0.12, 0.06 + 0.22 * r(), unit([Math.sin(a), 0.15, Math.cos(a)]), [any(0.14), 1, 0], 0.15 + 0.2 * r(), l, [Math.sin(a), 0.5, 1], 0.62 + 0.35 * r(), 0.12); }   // strands, no two as long
  else if (name === 'tuft' || name === 'reed') for (let i = 0, n = name === 'reed' ? 9 : 7; i < n; i++) {   // pictures of blades, stood on their feet round about
    const a = (i / n) * 6.283 + any(0.4), l = name === 'reed' ? 1.05 + 0.25 * r() : 0.6 + 0.2 * r(), out = name === 'reed' ? 0.34 * r() : 0.12 * r();
    card(Math.cos(a) * out, l * 0.97, Math.sin(a) * out, unit([Math.sin(a), 0.06, Math.cos(a)]), [any(0.16), 1, any(0.16)], l * (name === 'reed' ? 0.5 : 0.62), l, [Math.sin(a) * 0.35, 1, Math.cos(a) * 0.35], 0.9, 0.2);
  }
  else for (let i = 0, n = name === 'bush' ? 22 : 13; i < n; i++) {   // bushes and flowers: a ball of cards
    const p = unit([any(1), any(1) * 0.8 + 0.25, any(1)]), d = 0.45 + 0.25 * r();
    card(p[0] * d, p[1] * d * 0.85, p[2] * d, unit([p[0] + any(0.5), p[1] + any(0.4) + 0.2, p[2] + any(0.5)]), [any(1), any(1) + 0.3, any(1)], 0.46, 0.46, [p[0], p[1] + 0.35, p[2]], 0.45 + 0.4 * (p[1] * 0.5 + 0.5) + 0.15, 0.06);
  }
  return kit;
}

// ---- the leaves ---------------------------------------------------------------------------------

// How wide a leaf is at t of its length, 0 its stalk's end to 1 its tip, half its width over its length
const LEAF = {
  oak: { wide: 0.3, long: 0.058, n: 760, at: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75)), 0.7) * (0.76 + 0.24 * Math.cos(t * 26)) },
  lime: { wide: 0.42, long: 0.05, n: 800, at: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.5)), 0.8) },
  poplar: { wide: 0.44, long: 0.046, n: 820, at: (t) => Math.min(1, t * 3.4) * Math.pow(1 - t, 0.8) * 1.15 },
  pine: { needles: true, n: 120, long: 0.24 },
  birch: { wide: 0.38, long: 0.042, n: 800, at: (t) => Math.min(1, t * 3.4) * (1 - t) * 1.25 },
  blossom: { petals: true, n: 150, long: 0.052, twigs: 9 },
  willow: { wide: 0.1, long: 0.1, n: 640, at: (t) => Math.sin(Math.PI * Math.pow(t, 0.8)) },
  shrub: { wide: 0.36, long: 0.044, n: 980, at: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.7) },
  reed: { blades: 46, long: 0.98, wide: 0.0085, heads: 7 },
  ivy: { wide: 0.5, long: 0.075, n: 460, at: (t) => Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, 0.55))), 0.75) * (0.8 + 0.2 * Math.cos(t * 14)) },   // five blunt points
  grass: { blades: 64, long: 0.95, wide: 0.007, heads: 0 },
  flower: { petals: true, n: 34, long: 0.095, green: 330 },
};

// Marks whatever is drawn between its two calls as thick through (b: 255): a seed head, not a blade
function k0(px, size) { const was = px.slice(); return () => { for (let k = 0; k < size * size * 4; k += 4) if (px[k] !== was[k] || px[k + 3] !== was[k + 3]) px[k + 2] = 255; }; }

// The sheets, size texels square each, one after another: r how light the leaf is there, g its hue's lean to yellow, b how
// thick (a vein, a stalk: no light through), a cover.
export function paintLeaves(size = 256, seed = 77) {
  const out = new Uint8Array(size * size * 4 * SHEETS.length);
  SHEETS.forEach((name, row) => {
    const L = LEAF[name], r = rng(seed + row * 131), o0 = row * size * size * 4, px = out.subarray(o0, o0 + size * size * 4);
    for (let i = 0; i < size * size; i++) { px[i * 4] = 120; px[i * 4 + 1] = 110; px[i * 4 + 2] = 60; px[i * 4 + 3] = 0; }
    // one leaf from (x, y) along angle a, l long, by the shape
    const leaf = (x, y, a, l, shape, wide, light, hue) => {
      const c = Math.cos(a), s = Math.sin(a), ex = x + c * l, ey = y + s * l, m = l * wide + 0.01;
      const i0 = Math.max(0, Math.floor((Math.min(x, ex) - m) * size)), i1 = Math.min(size - 1, Math.ceil((Math.max(x, ex) + m) * size)), j0 = Math.max(0, Math.floor((Math.min(y, ey) - m) * size)), j1 = Math.min(size - 1, Math.ceil((Math.max(y, ey) + m) * size));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const dx = (i + 0.5) / size - x, dy = (j + 0.5) / size - y, t = (dx * c + dy * s) / l, w = (dy * c - dx * s) / l;
        if (t < 0 || t > 1) continue;
        const h = shape(t) * wide, d = (h - Math.abs(w)) * l * size;   // texels inside its edge
        if (d < -0.5) continue;
        const k = (j * size + i) * 4, cover = Math.min(1, d + 0.5);
        if (cover < 0.5 && px[k + 3] > 0) continue;
        const rib = Math.abs(w) * l * size < 0.8 ? 0.16 : 0, vein = Math.abs(((t * 6 + Math.abs(w) * 9) % 1) - 0.5) < 0.09 ? 0.05 : 0, half_ = w > 0 ? 0.07 : -0.05;
        px[k] = Math.min(255, 255 * Math.max(0, light * (0.86 + 0.14 * t) + rib + vein + half_) * 0.62);
        px[k + 1] = 255 * hue;
        px[k + 2] = rib ? 200 : 40;
        px[k + 3] = Math.max(px[k + 3], Math.round(255 * cover));
      }
    };
    const twig = (x0, y0, x1, y1, w) => { const l = Math.hypot(x1 - x0, y1 - y0); leaf(x0, y0, Math.atan2(y1 - y0, x1 - x0), l, () => 1, w / l, 0.35, 0.3); };
    if (L.needles) {   // sprays of needles along a few twigs
      for (let q = 0; q < 15; q++) {
        const a = r() * 6.283, l = 0.26 + 0.2 * r(), x0 = 0.5 - 0.12 * Math.cos(a) + 0.1 * (r() - 0.5), y0 = 0.5 - 0.12 * Math.sin(a) + 0.1 * (r() - 0.5);
        twig(x0, y0, x0 + Math.cos(a) * l, y0 + Math.sin(a) * l, 0.004);
        for (let i = 0; i < 90; i++) { const t = r(), side = r() < 0.5 ? -1 : 1; leaf(x0 + Math.cos(a) * l * t, y0 + Math.sin(a) * l * t, a + side * (0.5 + 0.5 * r()), 0.045 + 0.03 * r(), (u) => 1 - 0.7 * u, 0.055, (0.55 + 0.6 * r()) * (0.75 + 0.5 * (q / 15)), r()); }
      }
    } else if (L.blades) {   // blades from the sheet's foot, each bowing over a little more as it goes up; and seed heads, b full
      for (let i = 0; i < L.blades + L.heads; i++) {
        const head = i >= L.blades, tall = L.long * (head ? 0.86 + 0.12 * r() : 0.35 + 0.6 * Math.pow(r(), 0.6)), x0 = 0.5 + 0.8 * (r() - 0.5), lean = (r() - 0.5) * (head ? 0.1 : 0.34) + (x0 - 0.5) * 0.25, bow = (r() - 0.5) * (head ? 0.04 : 0.3), steps = 9, light = 0.62 + 0.75 * r(), hue = r();
        let x = x0, y = 0.002;
        for (let q = 0; q < steps; q++) {
          const t = (q + 1) / steps, nx = x0 + lean * t + bow * t * t, ny = tall * (t - 0.12 * Math.abs(bow) * t * t), l = Math.hypot(nx - x, ny - y), w = head ? 0.0035 : L.wide * (1 - 0.92 * t * t) + 0.0012;
          leaf(x, y, Math.atan2(ny - y, nx - x), l * 1.08, () => 1, w / l, light * (0.55 + 0.6 * t), hue);
          x = nx; y = ny;
        }
        if (head) {
          const from = k0(px, size);
          leaf(x, y - 0.13, Math.PI / 2 - lean * 0.4, 0.15, (t) => Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, 0.06 + 0.94 * t))), 0.35), 0.085, 0.75, 1);
          from();
        }
      }
    } else if (L.petals) {   // flowers in clusters, and a few leaves behind them
      for (let i = 0; i < (L.green || 90); i++) { const a = r() * 6.283, d = 0.46 * Math.sqrt(r()); leaf(0.5 + d * Math.cos(a), 0.5 + d * Math.sin(a), r() * 6.283, L.green ? 0.085 : 0.06, (t) => Math.sin(Math.PI * t), 0.3, L.green ? 0.4 + 0.75 * r() : 0.35, 1); }
      const T = Array.from({ length: L.twigs || 0 }, (_, q) => ({ a: (q / L.twigs) * 6.283 + r() * 0.7, l: 0.3 + 0.16 * r() }));
      for (const t of T) twig(0.5, 0.5, 0.5 + Math.cos(t.a) * t.l, 0.5 + Math.sin(t.a) * t.l, 0.004);
      for (let i = 0; i < L.n; i++) {   // in bunches along the twigs, if there are twigs; else anywhere
        const t = T.length ? T[i % T.length] : null, a = t ? t.a + (r() - 0.5) * 0.34 : r() * 6.283, d = t ? t.l * (0.25 + 0.75 * Math.sqrt(r())) : 0.41 * Math.sqrt(r()), x = 0.5 + d * Math.cos(a), y = 0.5 + d * Math.sin(a), turn = r() * 6.283, light = 0.95 + 0.5 * r();
        for (let p = 0; p < 5; p++) leaf(x, y, turn + (p * 6.283) / 5, L.long * 0.5, (t) => Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * t)), 0.6), 0.42, light * (0.9 + 0.2 * r()), 0);
        if (L.green) leaf(x - 0.008, y, 0, 0.016, (t) => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)), 0.5, 1.4, 0.45);   // its eye
      }
    } else {
      // a spray of twigs, each parting into four or five, so that a card's outline is leaves and not a few great bunches of them
      const T = [];
      if (name === 'willow') for (let q = 0; q < 9; q++) T.push({ x: 0.08 + 0.1 * q + 0.04 * r(), y: 0.99, a: -Math.PI / 2 + (r() - 0.5) * 0.14, l: 0.7 + 0.26 * r() });
      else for (let q = 0; q < 8; q++) {
        const a = (q / 8) * 6.283 + r() * 0.7, l = 0.2 + 0.16 * r(), x = 0.5 + 0.1 * (r() - 0.5), y = 0.5 + 0.1 * (r() - 0.5);
        T.push({ x, y, a, l });
        for (let e = 0, m = 3 + Math.floor(2.5 * r()); e < m; e++) { const u = 0.25 + (0.75 * (e + r())) / m, b = a + (e % 2 ? 1 : -1) * (0.35 + 0.55 * r()); T.push({ x: x + Math.cos(a) * l * u, y: y + Math.sin(a) * l * u, a: b, l: Math.min(0.1 + 0.13 * r(), 0.475 - Math.hypot(x + Math.cos(a) * l * u - 0.5, y + Math.sin(a) * l * u - 0.5) + 0.03) }); }
      }
      const twigs = T.length;
      for (const t of T) twig(t.x, t.y, t.x + Math.cos(t.a) * t.l, t.y + Math.sin(t.a) * t.l, 0.0032);
      for (let i = 0; i < L.n; i++) {   // leaves off the twigs, either side by turns, the last ones over the first
        const t = T[i % twigs], u = Math.sqrt(r()) * 0.98, side = i % 2 ? 1 : -1, x = t.x + Math.cos(t.a) * t.l * u, y = t.y + Math.sin(t.a) * t.l * u;
        leaf(x, y, t.a + side * (name === 'willow' ? 0.35 : 0.9) * (0.6 + 0.7 * r()), L.long * (0.75 + 0.5 * r()), L.at, L.wide, 0.72 + 0.62 * (i / L.n) * (0.6 + 0.8 * r()), r());
      }
    }
  });
  return out;
}
