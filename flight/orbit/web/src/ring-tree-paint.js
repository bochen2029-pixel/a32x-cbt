// Trees as pictures: each kind drawn once by rays against a crown of leafy masses on a trunk, from COLUMNS heights of
// the eye, level to straight above, into two sheets the trees' shader reads: colour and cover, and which way each
// leaf faces with how open it is to the sky. The masses are balls broken up by noise until none is a ball: what the
// light falls on is found from the picture's own depths, so that it catches the clumps and leaves the gaps between dark. A tree on the land is then two triangles, lit leaf by leaf by a Sun
// that goes round it in 142 s. No three.js here. MIT.

import { rng } from './paint.js';
import { SPECIES } from './ring-land-paint.js';

export const COLUMNS = 6;              // the eye's heights: 0, 18, 36, 54, 72, 90 degrees up
export const REACH = 0.62;             // half a picture's side, in the tree's own height, about its middle

// A crown: where its balls go. Each kind: { balls, r: [least, most], at(random) -> [x, y (0 the foot, 1 the top), z],
// leaf: colour, trunk: [radius, how far up], under: how dark its inside is }
const inBall = (r) => { for (;;) { const p = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]; if (p[0] * p[0] + p[1] * p[1] + p[2] * p[2] < 1) return p; } };
const shell = (r, k = 0.55) => { const p = inBall(r), l = Math.hypot(...p) || 1, q = k + (1 - k) * r(); return p.map((v) => (v / l) * q); };
export const KINDS = {
  oak: { balls: 120, r: [0.06, 0.125], leaf: [0.056, 0.1, 0.022], trunk: [0.032, 0.5], at: (r) => { const p = shell(r), a = Math.atan2(p[2], p[0]), w = 0.375 + 0.028 * Math.sin(3 * a + 1) + 0.02 * Math.sin(5 * a); return [p[0] * w, 0.62 + p[1] * 0.27 + 0.025 * Math.sin(4 * a), p[2] * w]; } },
  lime: { balls: 110, r: [0.05, 0.105], leaf: [0.078, 0.138, 0.03], trunk: [0.024, 0.4], at: (r) => { const p = shell(r), w = 0.29 * (1.08 - 0.42 * p[1]); return [p[0] * w, 0.57 + p[1] * 0.35, p[2] * w]; } },
  poplar: { balls: 90, r: [0.032, 0.066], leaf: [0.06, 0.115, 0.03], trunk: [0.016, 0.25], at: (r) => { const y = r(), w = 0.105 * Math.sin(Math.PI * Math.min(1, 0.14 + 0.88 * y)), a = r() * 6.283; return [w * Math.cos(a), 0.1 + 0.84 * y, w * Math.sin(a)]; } },
  pine: { balls: 170, r: [0.03, 0.06], leaf: [0.026, 0.055, 0.026], trunk: [0.018, 0.75], at: (r) => { const y = Math.pow(r(), 1.2), t = Math.floor(y * 8) / 8, w = 0.27 * (1 - y) + 0.015, a = r() * 6.283, d = 0.35 + 0.65 * Math.sqrt(r()); return [w * d * Math.cos(a), 0.17 + 0.78 * (0.3 * y + 0.7 * t) - 0.05 * d * (1 - y), w * d * Math.sin(a)]; } },
  birch: { balls: 100, r: [0.026, 0.06], leaf: [0.108, 0.158, 0.04], trunk: [0.012, 0.8], pale: true, at: (r) => { const p = shell(r, 0.25), w = 0.24 * (1 - 0.35 * p[1]); return [p[0] * w, 0.6 + p[1] * 0.35, p[2] * w]; } },
  blossom: { balls: 110, r: [0.045, 0.09], leaf: [0.52, 0.36, 0.38], trunk: [0.026, 0.5], at: (r) => { const p = shell(r); return [p[0] * 0.41, 0.63 + p[1] * 0.24 - 0.09 * (p[0] * p[0] + p[2] * p[2]), p[2] * 0.41]; } },
  willow: { balls: 210, r: [0.03, 0.062], leaf: [0.1, 0.145, 0.05], trunk: [0.032, 0.5], at: (r) => { const top = r() < 0.4, a = top ? r() * 6.283 : (Math.floor(r() * 13) + 0.35 * r()) * 0.4833, d = top ? Math.sqrt(r()) * 0.9 : 0.66 + 0.34 * r(), y = top ? 0.9 - 0.2 * d * d + 0.03 * r() : 0.74 - 0.5 * r(); return [0.42 * d * Math.cos(a), y, 0.42 * d * Math.sin(a)]; } },
  shrub: { balls: 80, r: [0.08, 0.15], leaf: [0.055, 0.1, 0.026], trunk: [0.0, 0.1], at: (r) => { const p = shell(r, 0.2); return [p[0] * 0.42, 0.4 + p[1] * 0.34, p[2] * 0.42]; } },
};

const srgb = (v) => { const c = Math.min(1, Math.max(0, v)); return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)); };

// size: a picture's side, texels. Returns { w, h, colour, facing }: the sheets, RGBA bytes, a row to a kind and a
// column to a height of the eye. colour: sRGB and cover. facing: the leaf's way out as the picture sees it (right,
// up, toward the eye) and how open it is.
export function paintTrees(size = 96, seed = 501) {
  const w = size * COLUMNS, h = size * SPECIES.length, n2 = size * size, colour = new Uint8Array(w * h * 4), facing = new Uint8Array(w * h * 4);
  const depth = new Float32Array(n2), which = new Int16Array(n2), soft = new Float32Array(n2), work = new Float32Array(n2), rough = new Float32Array(n2), grain = new Float32Array(n2);
  const step = (2 * REACH) / size, side = (i) => ((i + 0.5) / size * 2 - 1) * REACH, px = (x) => ((x / REACH + 1) / 2) * size - 0.5;   // a texel's place, and a place's texel
  // value noise over the picture, its cells `cell` texels wide, -0.5 to 0.5, times k, added into `into`
  const noise = (into, cell, k, r) => {
    const m = Math.ceil(size / cell) + 2, g = Float32Array.from({ length: m * m }, () => r() - 0.5);
    for (let j = 0, o = 0; j < size; j++) {
      const y = j / cell, jy = Math.floor(y), fy = (y - jy) ** 2 * (3 - 2 * (y - jy));
      for (let i = 0; i < size; i++, o++) {
        const x = i / cell, ix = Math.floor(x), fx = (x - ix) ** 2 * (3 - 2 * (x - ix)), q = jy * m + ix;
        const a = g[q] + (g[q + 1] - g[q]) * fx, b = g[q + m] + (g[q + m + 1] - g[q + m]) * fx;
        into[o] += k * (a + (b - a) * fy);
      }
    }
  };
  // the mean of a run of 2 m + 1 samples, along the rows and then the columns, of what is there (depth above -5)
  const blur = (from, to, m) => {
    for (const [src, dst, dx, dy] of [[from, work, 1, size], [work, to, size, 1]]) for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        let t = 0, k = 0;
        for (let q = Math.max(0, i - m); q <= Math.min(size - 1, i + m); q++) { const v = src[j * dy + q * dx]; if (v > -5) { t += v; k++; } }
        dst[j * dy + i * dx] = k ? t / k : -9;
      }
    }
  };
  SPECIES.forEach((name, row) => {
    const k = KINDS[name], r = rng(seed + row * 77), balls = [];
    for (let i = 0; i < k.balls; i++) {
      const [x, y, z] = k.at(r);
      balls.push({ x, y, z, r: k.r[0] + (k.r[1] - k.r[0]) * r(), tone: 0.86 + 0.28 * r(), hue: r() - 0.5 });
    }
    let low = 1, high = 0;
    for (const b of balls) { low = Math.min(low, b.y - b.r); high = Math.max(high, b.y + b.r); }
    for (let col = 0; col < COLUMNS; col++) {
      const el = (col / (COLUMNS - 1)) * (Math.PI / 2), ce = Math.cos(el), se = Math.sin(el), mid = (low + high) / 2 - 0.5;
      rough.fill(0);
      noise(rough, size / 11, 1.0, r); noise(rough, size / 24, 0.8, r); noise(rough, Math.max(1.5, size / 52), 0.7, r);
      grain.fill(0);
      noise(grain, Math.max(1, size / 70), 1, r);
      // each mass where it shows, the nearest kept. The picture's axes: right x, up (0, ce, -se), toward the eye (0, se, ce)
      depth.fill(-9);
      which.fill(-1);
      balls.forEach((b, n) => {
        const v0 = (b.y - 0.5) * ce - b.z * se, d0 = (b.y - 0.5) * se + b.z * ce, m = b.r * 1.45;
        const i0 = Math.max(0, Math.floor(px(b.x - m))), i1 = Math.min(size - 1, Math.ceil(px(b.x + m))), j0 = Math.max(0, Math.floor(px(v0 - m))), j1 = Math.min(size - 1, Math.ceil(px(v0 + m)));
        for (let j = j0; j <= j1; j++) for (let i = i0, o = j * size + i0; i <= i1; i++, o++) {
          const du = side(i) - b.x, dv = side(j) - v0, R = b.r * (1 + 0.62 * rough[o]), q = R * R - du * du - dv * dv;
          if (R <= 0 || q <= 0) continue;
          const d = d0 + 0.75 * Math.sqrt(q) + 0.045 * rough[o];
          if (d > depth[o]) { depth[o] = d; which[o] = n; }
        }
      });
      blur(depth, soft, Math.max(2, Math.round(size / 20)));
      for (let j = 0, o = 0; j < size; j++) for (let i = 0; i < size; i++, o++) {
        const u = side(i), v = side(j), at = ((row * size + j) * w + col * size + i) * 4, b = balls[which[o]];
        let deep = depth[o], post = null;
        // the trunk: an upright post from the foot, wider there
        const [t0, tall] = k.trunk, tr = t0 * (1 + 0.45 * Math.exp(-Math.max(0, v / Math.max(ce, 0.1) + 0.5) * 22));
        if (tr > 0 && Math.abs(u) < tr) {
          const td = Math.sqrt(tr * tr - u * u), y = ce > 0.02 ? (v + td * se) / ce + 0.5 : -1, d = (y - 0.5) * se + td * ce;
          if (y > 0 && y < tall + 0.2 && d > deep) { deep = d; post = [u / tr, 0, td / tr]; }
        }
        if (post) {
          const c = k.pale ? [0.42, 0.4, 0.36] : [0.085, 0.062, 0.042], shade = (0.75 + 0.5 * grain[o]) * (v * ce + 0.5 < 0.42 ? 1 : 0.6);
          colour.set([srgb(c[0] * shade), srgb(c[1] * shade), srgb(c[2] * shade), 255], at);
          facing.set([128 + 127 * post[0], 128 + 127 * se * 0.3, 128 + 100 * post[2], 150], at);
          continue;
        }
        if (!b) {   // the colour runs on past the edge, so that a blurred picture has no dark rim
          const l = Math.hypot(u, v - mid * ce) || 1;
          colour.set([srgb(k.leaf[0]), srgb(k.leaf[1]), srgb(k.leaf[2]), 0], at);
          facing.set([128 + (90 * u) / l, 128 + (90 * (v - mid * ce)) / l, 210, 190], at);
          continue;
        }
        // its height in the crown and how far out it is, for how much sky it sees; and whether it stands out of what is about it, or lies in a gap
        const y = 0.5 + (v * ce + deep * se), z = -v * se + deep * ce, out = Math.hypot(u, z) / 0.45, up = (y - low) / (high - low), proud = (deep - soft[o]) / 0.034;
        const open = Math.min(1, Math.max(0.03, (0.3 + 0.5 * up + 0.3 * Math.max(0, out - 0.3)) * (0.74 + 0.3 * Math.max(-1.9, Math.min(1, proud)))));
        const t = b.tone * (1 + 0.55 * grain[o] + 0.12 * Math.max(-1, Math.min(1, proud)));
        colour.set([srgb(k.leaf[0] * t * (1 + 0.3 * b.hue)), srgb(k.leaf[1] * t), srgb(k.leaf[2] * t * (1 - 0.25 * b.hue)), 255], at);
        // the leaves' facing: the lie of the picture's own depths there, eased toward the whole crown's
        const l_ = i > 0 && which[o - 1] >= 0 ? depth[o - 1] : deep, r_ = i < size - 1 && which[o + 1] >= 0 ? depth[o + 1] : deep, d_ = j > 0 && which[o - size] >= 0 ? depth[o - size] : deep, u_ = j < size - 1 && which[o + size] >= 0 ? depth[o + size] : deep;
        const gx = Math.max(-1.6, Math.min(1.6, (l_ - r_) / (2 * step))), gy = Math.max(-1.6, Math.min(1.6, (d_ - u_) / (2 * step))), gl = Math.hypot(gx, gy, 1);
        const cu = u, cv = v - mid * ce, cd = deep - mid * se, cl = Math.hypot(cu, cv, cd) || 1;
        const n = [gx / gl * 0.62 + cu / cl * 0.62, gy / gl * 0.62 + cv / cl * 0.62, 0.62 / gl + cd / cl * 0.62], l = Math.hypot(...n) || 1;
        facing.set([128 + (127 * n[0]) / l, 128 + (127 * n[1]) / l, 128 + (127 * n[2]) / l, 255 * open], at);
      }
    }
  });
  return { w, h, colour, facing };
}
