// Trees as pictures: each kind drawn once by rays against a crown of leafy balls on a trunk, from COLUMNS heights of
// the eye, level to straight above, into two sheets the trees' shader reads: colour and cover, and which way each
// leaf faces with how open it is to the sky. A tree on the land is then two triangles, lit leaf by leaf by a Sun
// that goes round it in 142 s. No three.js here. MIT.

import { rng } from './paint.js';
import { SPECIES } from './ring-land-paint.js';

export const COLUMNS = 6;              // the eye's heights: 0, 18, 36, 54, 72, 90 degrees up
export const REACH = 0.62;             // half a picture's side, in the tree's own height, about its middle

// A crown: where its balls go. Each kind: { balls, r: [least, most], at(random) -> [x, y (0 the foot, 1 the top), z],
// leaf: colour, trunk: [radius, how far up], under: how dark its inside is }
const inBall = (r) => { for (;;) { const p = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]; if (p[0] * p[0] + p[1] * p[1] + p[2] * p[2] < 1) return p; } };
const shell = (r, k = 0.55) => { const p = inBall(r), l = Math.hypot(...p) || 1, q = k + (1 - k) * r(); return p.map((v) => (v / l) * q); };
const KINDS = {
  oak: { balls: 70, r: [0.09, 0.16], leaf: [0.052, 0.098, 0.022], trunk: [0.035, 0.4], at: (r) => { const p = shell(r); return [p[0] * 0.42, 0.6 + p[1] * 0.3, p[2] * 0.42]; } },
  lime: { balls: 64, r: [0.08, 0.14], leaf: [0.075, 0.135, 0.03], trunk: [0.026, 0.35], at: (r) => { const p = shell(r); return [p[0] * 0.3 * (1.1 - 0.35 * p[1]), 0.56 + p[1] * 0.36, p[2] * 0.3 * (1.1 - 0.35 * p[1])]; } },
  poplar: { balls: 60, r: [0.05, 0.085], leaf: [0.06, 0.115, 0.03], trunk: [0.018, 0.2], at: (r) => { const y = r(), w = 0.12 * Math.sin(Math.PI * Math.min(1, 0.12 + 0.9 * y)), a = r() * 6.283; return [w * Math.cos(a), 0.1 + 0.85 * y, w * Math.sin(a)]; } },
  pine: { balls: 84, r: [0.045, 0.085], leaf: [0.026, 0.055, 0.026], trunk: [0.02, 0.6], at: (r) => { const y = Math.pow(r(), 1.25), t = Math.floor(y * 7) / 7, w = 0.29 * (1 - y) + 0.02, a = r() * 6.283; return [w * Math.cos(a) * (0.6 + 0.4 * r()), 0.17 + 0.78 * (0.35 * y + 0.65 * t), w * Math.sin(a) * (0.6 + 0.4 * r())]; } },
  birch: { balls: 66, r: [0.045, 0.085], leaf: [0.105, 0.155, 0.04], trunk: [0.013, 0.7], pale: true, at: (r) => { const p = shell(r, 0.3); return [p[0] * 0.25, 0.6 + p[1] * 0.36, p[2] * 0.25]; } },
  blossom: { balls: 56, r: [0.09, 0.15], leaf: [0.5, 0.36, 0.38], trunk: [0.03, 0.4], at: (r) => { const p = shell(r); return [p[0] * 0.42, 0.62 + p[1] * 0.26, p[2] * 0.42]; } },
  willow: { balls: 90, r: [0.05, 0.1], leaf: [0.1, 0.145, 0.05], trunk: [0.035, 0.4], at: (r) => { const a = r() * 6.283, d = Math.sqrt(r()), y = 0.86 - 0.62 * d * r() - 0.1 * d; return [0.46 * d * Math.cos(a), y, 0.46 * d * Math.sin(a)]; } },
  shrub: { balls: 40, r: [0.14, 0.24], leaf: [0.055, 0.1, 0.026], trunk: [0.0, 0.1], at: (r) => { const p = shell(r, 0.2); return [p[0] * 0.44, 0.42 + p[1] * 0.36, p[2] * 0.44]; } },
};

const srgb = (v) => { const c = Math.min(1, Math.max(0, v)); return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)); };

// size: a picture's side, texels. Returns { w, h, colour, facing }: the sheets, RGBA bytes, a row to a kind and a
// column to a height of the eye. colour: sRGB and cover. facing: the leaf's way out as the picture sees it (right,
// up, toward the eye) and how open it is.
export function paintTrees(size = 96, seed = 501) {
  const w = size * COLUMNS, h = size * SPECIES.length, colour = new Uint8Array(w * h * 4), facing = new Uint8Array(w * h * 4);
  const depth = new Float32Array(size * size), which = new Int16Array(size * size), slipU = new Float32Array(size * size), slipV = new Float32Array(size * size);
  const side = (i) => ((i + 0.5) / size * 2 - 1) * REACH, px = (x) => ((x / REACH + 1) / 2) * size - 0.5;   // a texel's place, and a place's texel
  SPECIES.forEach((name, row) => {
    const k = KINDS[name], r = rng(seed + row * 77), balls = [];
    for (let i = 0; i < k.balls; i++) {
      const [x, y, z] = k.at(r);
      balls.push({ x, y, z, r: k.r[0] + (k.r[1] - k.r[0]) * r(), tone: 0.72 + 0.56 * r(), hue: r() - 0.5 });
    }
    let low = 1, high = 0;
    for (const b of balls) { low = Math.min(low, b.y - b.r); high = Math.max(high, b.y + b.r); }
    // the leaves are not round: each place in the picture is moved a little, as leaves would break a ball's edge
    for (let j = 0, o = 0; j < size; j++) for (let i = 0; i < size; i++, o++) {
      const u = side(i), v = side(j);
      slipU[o] = u + Math.sin(u * 151 + v * 63 + row) * Math.sin(v * 179 - u * 41) * 0.016;
      slipV[o] = v + Math.sin(v * 163 - u * 71 + row * 2) * Math.sin(u * 193 + v * 37) * 0.016;
    }
    for (let col = 0; col < COLUMNS; col++) {
      const el = (col / (COLUMNS - 1)) * (Math.PI / 2), ce = Math.cos(el), se = Math.sin(el);
      // each ball where it shows, the nearest kept. The picture's axes: right x, up (0, ce, -se), toward the eye (0, se, ce)
      depth.fill(-9);
      which.fill(-1);
      balls.forEach((b, n) => {
        b.v = (b.y - 0.5) * ce - b.z * se;
        b.d = (b.y - 0.5) * se + b.z * ce;
        const m = b.r + 0.017, r2 = b.r * b.r, i0 = Math.max(0, Math.floor(px(b.x - m))), i1 = Math.min(size - 1, Math.ceil(px(b.x + m)));
        const j0 = Math.max(0, Math.floor(px(b.v - m))), j1 = Math.min(size - 1, Math.ceil(px(b.v + m)));
        for (let j = j0; j <= j1; j++) for (let i = i0, o = j * size + i0; i <= i1; i++, o++) {
          const du = slipU[o] - b.x, dv = slipV[o] - b.v, q = r2 - du * du - dv * dv;
          if (q <= 0) continue;
          const d = b.d + Math.sqrt(q);
          if (d > depth[o]) { depth[o] = d; which[o] = n; }
        }
      });
      for (let j = 0, o = 0; j < size; j++) for (let i = 0; i < size; i++, o++) {
        const u = side(i), v = side(j), at = ((row * size + j) * w + col * size + i) * 4, b0 = balls[which[o]];
        let deep = depth[o], hit = b0 ? { b: b0, du: slipU[o] - b0.x, dv: slipV[o] - b0.v, dd: deep - b0.d } : null;
        // the trunk: an upright post from the foot
        const [tr, tall] = k.trunk;
        if (tr > 0 && Math.abs(u) < tr) {
          const td = Math.sqrt(tr * tr - u * u), y = ce > 0.02 ? (v + td * se) / ce + 0.5 : -1, d = (y - 0.5) * se + td * ce;
          if (y > 0 && y < tall + 0.25 && d > deep) { deep = d; hit = { trunk: true, n: [u / tr, 0, td / tr], y }; }
        }
        if (!hit) {   // the colour runs on past the edge, so that a blurred picture has no dark rim
          colour.set([srgb(k.leaf[0]), srgb(k.leaf[1]), srgb(k.leaf[2]), 0], at);
          facing.set([128, 128, 255, 128], at);
          continue;
        }
        if (hit.trunk) {
          const c = k.pale ? [0.42, 0.4, 0.36] : [0.085, 0.062, 0.042], s = hit.y < 0.1 ? 0.7 : 0.9;
          colour.set([srgb(c[0] * s), srgb(c[1] * s), srgb(c[2] * s), 255], at);
          facing.set([128 + 127 * hit.n[0], 128 + 127 * se * 0.3, 128 + 100 * hit.n[2], 150], at);
          continue;
        }
        // its height in the crown and how far out it is, for how much sky it sees
        const b = hit.b, y = 0.5 + (v * ce + deep * se), z = -v * se + deep * ce, out = Math.hypot(u, z) / 0.45, up = (y - low) / (high - low);
        const open = Math.min(1, Math.max(0, 0.22 + 0.5 * up + 0.42 * Math.max(0, out - 0.25)));
        const grain = 0.8 + 0.4 * (((Math.sin(i * 12.9898 + j * 78.233 + row * 3.7 + col) * 43758.5453) % 1 + 1) % 1);
        const t = b.tone * grain;
        colour.set([srgb(k.leaf[0] * t * (1 + 0.35 * b.hue)), srgb(k.leaf[1] * t), srgb(k.leaf[2] * t * (1 - 0.3 * b.hue)), 255], at);
        // the leaf's facing: its ball's, eased toward the whole crown's
        const cu = u, cv = v - ((low + high) / 2 - 0.5) * ce, cd = deep - ((low + high) / 2 - 0.5) * se, cl = Math.hypot(cu, cv, cd) || 1;
        let n = [hit.du / b.r * 0.62 + cu / cl * 0.38, hit.dv / b.r * 0.62 + cv / cl * 0.38, hit.dd / b.r * 0.62 + cd / cl * 0.38];
        const l = Math.hypot(...n) || 1;
        n = n.map((x) => x / l);
        facing.set([128 + 127 * n[0], 128 + 127 * n[1], 128 + 127 * n[2], 255 * open], at);
      }
    }
  });
  return { w, h, colour, facing };
}
