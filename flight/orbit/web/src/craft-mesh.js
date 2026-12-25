// A small modelling kit for the craft, plain numbers and no three.js: surfaces over a flat domain, cut along
// straight lines into panels, doors and windows that are real openings with real edges; turned shapes, tubes,
// boxes. Everything goes into one buffer (Shape), each corner with its place, its normal, its place in the
// paint, its colour and the one bone that moves it, so that the whole craft, moving parts and all, is drawn
// in one call (craft.js). MIT.

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// A maximum and a minimum rounded over a width k: how one surface grows out of another without a crease.
export const smax = (a, b, k) => { if (!(k > 0)) return Math.max(a, b); const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.max(a, b) + (h * h * k) / 4; };
export const smin = (a, b, k) => -smax(-a, -b, k);

export const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len3 = (a) => Math.hypot(a[0], a[1], a[2]);
export const unit3 = (a) => { const n = len3(a); if (Number.isNaN(n)) throw new Error('a direction that is not a number'); return n > 1e-12 ? [a[0] / n, a[1] / n, a[2] / n] : [0, 1, 0]; };

// A curve through points (x falling or rising), monotone between them: no overshoot where the points are
// level, so a drawn line keeps the height it was given (Fritsch and Carlson's limiter on a cubic Hermite).
export function curve(points) {
  const p = [...points].sort((a, b) => a[0] - b[0]);
  const n = p.length, h = [], d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) { h.push(p[i + 1][0] - p[i][0]); d.push((p[i + 1][1] - p[i][1]) / h[i]); }
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (3 * (h[i - 1] + h[i])) / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i]);
  return (x) => {
    if (x <= p[0][0]) return p[0][1];
    if (x >= p[n - 1][0]) return p[n - 1][1];
    let i = 0;
    while (x > p[i + 1][0]) i++;
    const t = (x - p[i][0]) / h[i], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p[i][1] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * p[i + 1][1] + (t3 - t2) * h[i] * m[i + 1];
  };
}

// ---- the buffer -----------------------------------------------------------------------------------

// What a corner looks like: a colour (linear), the zone whose pattern the paint gives it (craft-skin.js),
// how rough and how metallic, and its glow: a whole number for which of the craft's glows lights it, plus the
// share of it, 0 for none. mark: how far inside each of two painted areas it lies, m, negative outside (the
// dark one and the accent's): the paint draws their edges where these pass nought, so an edge is as sharp as
// the picture however coarse the mesh.
export const look = (c, zone = 0, rough = 0.6, metal = 0, glow = 0, mark = OFF) => ({ c, zone, rough, metal, glow, mark });
export const OFF = [-9, -9];

export class Shape {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.tone = [];   // r, g, b, zone
    this.surf = [];   // rough, metal, glow
    this.mark = [];   // the two painted areas
    this.bone = [];
    this.idx = [];
  }

  get corners() { return this.bone.length; }
  get triangles() { return this.idx.length / 3; }

  corner(p, n, uv, l, bone = 0) {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.uv.push(uv[0], uv[1]);
    this.tone.push(l.c[0], l.c[1], l.c[2], l.zone);
    this.surf.push(l.rough, l.metal, l.glow);
    this.mark.push(l.mark[0], l.mark[1]);
    this.bone.push(bone);
    return this.bone.length - 1;
  }

  at(i) { return [this.pos[3 * i], this.pos[3 * i + 1], this.pos[3 * i + 2]]; }
  normal(i) { return [this.nor[3 * i], this.nor[3 * i + 1], this.nor[3 * i + 2]]; }

  // A triangle, wound so that it faces the way its corners' normals do; one with no area is left out.
  tri(a, b, c) {
    const pa = this.at(a), n = cross3(sub3(this.at(b), pa), sub3(this.at(c), pa));
    if (len3(n) < 1e-9) return;
    const s = dot3(n, add3(add3(this.normal(a), this.normal(b)), this.normal(c)));
    if (s >= 0) this.idx.push(a, b, c);
    else this.idx.push(a, c, b);
  }

  // A flat four-cornered face, its normal its own, facing the way `out` points.
  quad(p, out, l, bone = 0, uvs = null) {
    let n = unit3(cross3(sub3(p[2], p[0]), sub3(p[3], p[1])));
    if (dot3(n, out) < 0) n = mul3(n, -1);
    const k = p.map((q, i) => this.corner(q, n, uvs ? uvs[i] : [0, 0], l, bone));
    this.tri(k[0], k[1], k[2]);
    this.tri(k[0], k[2], k[3]);
  }
}

// ---- surfaces over a domain ------------------------------------------------------------------------
// A surface is { at(u, v) -> [x, y, z], normal(u, v) -> outward unit vector, uv(u, v) -> its paint's place }.
// What is drawn of it is a list of convex polygons in (u, v).

// A height over the plan: u is x, v is z; up is the outward side (1: a top, -1: an underside).
export function heightfield(y, up, uv = (x, z) => [x, z]) {
  const e = 0.004;
  return {
    at: (x, z) => [x, y(x, z), z],
    normal: (x, z) => {
      const dx = (y(x + e, z) - y(x - e, z)) / (2 * e), dz = (y(x, z + e) - y(x, z - e)) / (2 * e);
      return unit3([-dx * up, up, -dz * up]);
    },
    uv,
  };
}

// Any surface given by its places alone: the normal from its two slopes, turned to face `outward(p)`.
export function skin(at, outward, uv = (u, v) => [u, v], e = 0.002) {
  return {
    at,
    normal: (u, v) => {
      const a = sub3(at(u + e, v), at(u - e, v)), b = sub3(at(u, v + e), at(u, v - e));
      const n = unit3(cross3(a, b)), o = outward(at(u, v), u, v);
      return dot3(n, o) < 0 ? mul3(n, -1) : n;
    },
    uv,
  };
}

// The cells of a grid, as polygons. vs may be a function of u's index: lines that move from station to station.
export function grid(us, vs) {
  const out = [], line = typeof vs === 'function' ? vs : () => vs;
  for (let i = 0; i < us.length - 1; i++) {
    const a = line(i), b = line(i + 1);
    for (let j = 0; j < a.length - 1; j++) out.push([[us[i], a[j]], [us[i + 1], b[j]], [us[i + 1], b[j + 1]], [us[i], a[j + 1]]]);
  }
  return out.filter((p) => Math.abs(areaOf(p)) > 1e-9);
}

export function areaOf(p) {
  let s = 0;
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; }
  return s / 2;
}

// The part of a polygon on one side of the line through a and b (side 1: its left).
function half(p, a, b, side) {
  const out = [], f = (q) => side * ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]));
  for (let i = 0; i < p.length; i++) {
    const q = p[i], r = p[(i + 1) % p.length], fq = f(q), fr = f(r);
    if (fq >= 0) out.push(q);
    if ((fq > 0 && fr < 0) || (fq < 0 && fr > 0)) { const t = fq / (fq - fr); out.push([q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]); }
  }
  return out;
}

// Polygons cut by a convex outline: { inside, outside }. The two together cover what the polygons covered.
export function cut(polys, outline) {
  const c = areaOf(outline) < 0 ? [...outline].reverse() : outline;
  const lo = [Math.min(...c.map((q) => q[0])), Math.min(...c.map((q) => q[1]))], hi = [Math.max(...c.map((q) => q[0])), Math.max(...c.map((q) => q[1]))];
  const inside = [], outside = [], tiny = 1e-7;
  for (const p of polys) {
    if (p.every((q) => q[0] <= lo[0]) || p.every((q) => q[0] >= hi[0]) || p.every((q) => q[1] <= lo[1]) || p.every((q) => q[1] >= hi[1])) { outside.push(p); continue; }
    let rest = p;
    const off = [];
    for (let i = 0; i < c.length && rest.length > 2; i++) {
      const a = c[i], b = c[(i + 1) % c.length], away = half(rest, a, b, -1);
      if (away.length > 2 && Math.abs(areaOf(away)) > tiny) off.push(away);
      rest = half(rest, a, b, 1);
    }
    if (rest.length > 2 && Math.abs(areaOf(rest)) > tiny) { inside.push(rest); outside.push(...off); } else outside.push(p);
  }
  return { inside, outside };
}

// Polygons that meet along a line but not at the same corners: on a curved surface the one's straight edge and the
// other's bent one leave a sliver of nothing between them. So every corner of any of the lists that lies on an edge of
// another polygon is put into that edge too. Takes lists of polygons and gives back the same lists, stitched.
export function stitch(lists) {
  const cell = 0.5, near = new Map(), at = (x, y) => `${x},${y}`, seen = new Set();
  for (const p of lists.flat()) for (const q of p) {
    if (seen.has(key(q))) continue;
    seen.add(key(q));
    const k = at(Math.floor(q[0] / cell), Math.floor(q[1] / cell));
    if (!near.has(k)) near.set(k, []);
    near.get(k).push(q);
  }
  const edge = (a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, on = [];
    if (L2 < 1e-9) return on;
    const e = 1e-4, lo = [Math.min(a[0], b[0]) - e, Math.min(a[1], b[1]) - e], hi = [Math.max(a[0], b[0]) + e, Math.max(a[1], b[1]) + e];
    for (let i = Math.floor(lo[0] / cell); i <= Math.floor(hi[0] / cell); i++) for (let j = Math.floor(lo[1] / cell); j <= Math.floor(hi[1] / cell); j++) for (const q of near.get(at(i, j)) || []) {
      const t = ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L2;
      if (t * t * L2 > e * e && (1 - t) * (1 - t) * L2 > e * e && t > 0 && t < 1 && Math.hypot(q[0] - a[0] - dx * t, q[1] - a[1] - dy * t) < e) on.push([t, q]);
    }
    return on.sort((u, v) => u[0] - v[0]).map(([, q]) => q);
  };
  return lists.map((list) => list.map((p) => p.flatMap((a, i) => [a, ...edge(a, p[(i + 1) % p.length])])));
}

const key = (q) => `${Math.round(q[0] * 2e4)},${Math.round(q[1] * 2e4)}`;

// The outline of a set of polygons: the edges that only one of them has, each [a, b].
export function rim(polys) {
  const seen = new Map();
  for (const p of polys) for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], ka = key(a), kb = key(b);
    if (ka === kb) continue;
    if (seen.has(`${kb}|${ka}`)) seen.delete(`${kb}|${ka}`);
    else seen.set(`${ka}|${kb}`, [a, b]);
  }
  return [...seen.values()];
}

const mirrored = (p) => [p[0], p[1], -p[2]];

// Draw polygons of a surface. mirror: the left wing's side of a part given for the right; lift: metres off
// the surface along its normal; flip: seen from behind (a door's inside).
export function draw(shape, polys, S, l, { bone = 0, mirror = false, lift = 0, flip = false } = {}) {
  const seen = new Map();
  const corner = (q) => {
    const k = key(q);
    let i = seen.get(k);
    if (i === undefined) {
      let n = S.normal(q[0], q[1]), p = S.at(q[0], q[1]);
      if (lift) p = add3(p, mul3(n, lift));
      if (flip) n = mul3(n, -1);
      if (mirror) { p = mirrored(p); n = mirrored(n); }
      i = shape.corner(p, n, S.uv(q[0], q[1]), typeof l === 'function' ? l(q[0], q[1]) : l, bone);
      seen.set(k, i);
    }
    return i;
  };
  for (const p of polys) {
    const k = p.map(corner);
    for (let i = 1; i < k.length - 1; i++) shape.tri(k[0], k[i], k[i + 1]);
  }
}

// A thin panel of a surface: its face, its back `thick` metres inside, and its edges. A door.
export function panel(shape, polys, S, thick, face, back, { bone = 0, mirror = false } = {}) {
  draw(shape, polys, S, face, { bone, mirror });
  draw(shape, polys, S, back, { bone, mirror, lift: -thick, flip: true });
  const m = mirror ? mirrored : (p) => p;
  const mid = polys.flat().reduce((s, q) => [s[0] + q[0], s[1] + q[1]], [0, 0]).map((v) => v / polys.flat().length), centre = S.at(mid[0], mid[1]);
  for (const [a, b] of rim(polys)) {
    const pa = S.at(a[0], a[1]), pb = S.at(b[0], b[1]), na = S.normal(a[0], a[1]), nb = S.normal(b[0], b[1]);
    const qa = add3(pa, mul3(na, -thick)), qb = add3(pb, mul3(nb, -thick));
    shape.quad([pa, pb, qb, qa].map(m), m(sub3(mul3(add3(pa, pb), 0.5), centre)), back, bone);
  }
}

// The hole a cut leaves, given a floor: walls from its outline in to `depth(u, v)` (a height, y), and the far
// face there. Seen from outside, through the hole.
export function well(shape, polys, S, depth, l, { mirror = false, bone = 0 } = {}) {
  const m = mirror ? mirrored : (p) => p;
  const all = polys.flat(), mid = all.reduce((s, q) => [s[0] + q[0], s[1] + q[1]], [0, 0]).map((v) => v / all.length);
  const inward = S.at(mid[0], mid[1]);
  for (const [a, b] of rim(polys)) {
    const pa = S.at(a[0], a[1]), pb = S.at(b[0], b[1]), qa = [pa[0], depth(a[0], a[1]), pa[2]], qb = [pb[0], depth(b[0], b[1]), pb[2]];
    shape.quad([pa, pb, qb, qa].map(m), m(sub3(inward, mul3(add3(pa, pb), 0.5))), l, bone, [[pa[0] + pa[2], pa[1]], [pb[0] + pb[2], pb[1]], [qb[0] + qb[2], qb[1]], [qa[0] + qa[2], qa[1]]]);
  }
  const flat = { at: (u, v) => { const p = S.at(u, v); return [p[0], depth(u, v), p[2]]; }, normal: () => [0, Math.sign(S.normal(mid[0], mid[1])[1]) || 1, 0], uv: (u, v) => [u, v] };
  draw(shape, polys, flat, l, { bone, mirror });
}

// ---- turned and extruded parts ---------------------------------------------------------------------

// Two unit vectors square to d and to each other.
export function square(d) {
  const a = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], u = unit3(cross3(a, d));
  return [u, cross3(d, u)];
}

// A shape turned about the line from p along d (a unit vector): profile [[along, radius], ...]; flat gives
// each length its own normals (a hard edge at every corner of the profile), else they are shared; inside
// turns it to be seen from within. waves: { n, depth } presses n lobes into the radius (a nozzle's petals).
export function lathe(shape, p, d, profile, l, { n = 16, bone = 0, flat = false, inside = false, waves = null, arc = [0, Math.PI * 2], lookAt = null, up = null } = {}) {
  const [u, v] = up ? [up, cross3(d, up)] : square(d);
  const ring = (k) => arc[0] + ((arc[1] - arc[0]) * k) / n;
  const place = (a, r, th) => {
    const rr = waves ? r * (1 - waves.depth * (0.5 - 0.5 * Math.cos(th * waves.n))) : r;
    return add3(add3(p, mul3(d, a)), add3(mul3(u, Math.cos(th) * rr), mul3(v, Math.sin(th) * rr)));
  };
  const face = (da, dr, th) => {   // the outward normal where the profile runs (da, dr)
    const radial = add3(mul3(u, Math.cos(th)), mul3(v, Math.sin(th))), n0 = unit3(add3(mul3(radial, da), mul3(d, -dr)));
    return inside ? mul3(n0, -1) : n0;
  };
  const m = profile.length, L = lookAt || (() => l);
  const slope = (i) => {
    const a = profile[Math.max(0, i - 1)], b = profile[Math.min(m - 1, i + 1)];
    return [b[0] - a[0], b[1] - a[1]];
  };
  let run = 0;
  for (let i = 0; i < m - 1; i++) {
    const a = profile[i], b = profile[i + 1], size = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (size < 1e-6) continue;
    // a profile that runs backwards along d, or a flat washer, still faces outward by its own order
    const rows = [[a, i, run], [b, i + 1, run + size]].map(([q, k, w]) => {
      const s = flat ? [b[0] - a[0], b[1] - a[1]] : slope(k), out = [];
      for (let j = 0; j <= n; j++) out.push(shape.corner(place(q[0], q[1], ring(j)), face(s[0], s[1], ring(j)), [w, j / n], L(q[0], j / n), bone));
      return out;
    });
    for (let j = 0; j < n; j++) { shape.tri(rows[0][j], rows[1][j], rows[1][j + 1]); shape.tri(rows[0][j], rows[1][j + 1], rows[0][j + 1]); }
    run += size;
  }
}

// A rod from a to b, its ends closed.
export function rod(shape, a, b, r, l, { n = 10, bone = 0, r1 = r, caps = true } = {}) {
  const d = sub3(b, a), L = len3(d);
  lathe(shape, a, unit3(d), caps ? [[0, 0], [0, r], [L, r1], [L, 0]] : [[0, r], [L, r1]], l, { n, bone, flat: true });
}

export function ball(shape, p, r, l, { n = 12, bone = 0, squash = [1, 1, 1], from = 0, to = Math.PI } = {}) {
  const S = {
    at: (a, b) => add3(p, [r * squash[0] * Math.sin(a) * Math.cos(b), r * squash[1] * Math.cos(a), r * squash[2] * Math.sin(a) * Math.sin(b)]),
    normal: (a, b) => unit3([(Math.sin(a) * Math.cos(b)) / squash[0], Math.cos(a) / squash[1], (Math.sin(a) * Math.sin(b)) / squash[2]]),
    uv: (a, b) => [a, b],
  };
  const rows = Math.max(3, Math.round(n / 2)), as = [], bs = [];
  for (let i = 0; i <= rows; i++) as.push(from + ((to - from) * i) / rows);
  for (let j = 0; j <= n; j++) bs.push((Math.PI * 2 * j) / n);
  draw(shape, grid(as, bs), S, l, { bone });
}

// A box about c, its half sizes h along the three axes given (unit vectors; the body's own by default).
export function box(shape, c, h, l, { bone = 0, axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], skip = [] } = {}) {
  const at = (i, j, k) => add3(add3(c, mul3(axes[0], i * h[0])), add3(mul3(axes[1], j * h[1]), mul3(axes[2], k * h[2])));
  const faces = {
    front: [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]], back: [[-1, -1, -1], [-1, 1, -1], [-1, 1, 1], [-1, -1, 1]],
    top: [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]], bottom: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]],
    right: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], left: [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1]],
  };
  const out = { front: axes[0], back: mul3(axes[0], -1), top: axes[1], bottom: mul3(axes[1], -1), right: axes[2], left: mul3(axes[2], -1) };
  for (const [name, f] of Object.entries(faces)) if (!skip.includes(name)) shape.quad(f.map((q) => at(...q)), out[name], l, bone, [[0, 0], [1, 0], [1, 1], [0, 1]]);
}

// A plate: a flat outline in the plane of two unit vectors about c, given a thickness either side.
export function plate(shape, c, u, v, outline, thick, l, { bone = 0 } = {}) {
  const n = unit3(cross3(u, v)), at = (q, s) => add3(add3(c, add3(mul3(u, q[0]), mul3(v, q[1]))), mul3(n, (s * thick) / 2));
  for (const s of [1, -1]) {
    const k = outline.map((q) => shape.corner(at(q, s), mul3(n, s), q, l, bone));
    for (let i = 1; i < k.length - 1; i++) shape.tri(k[0], k[i], k[i + 1]);
  }
  const mid = outline.reduce((s, q) => [s[0] + q[0] / outline.length, s[1] + q[1] / outline.length], [0, 0]);
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length], out = add3(mul3(u, (a[0] + b[0]) / 2 - mid[0]), mul3(v, (a[1] + b[1]) / 2 - mid[1]));
    shape.quad([at(a, 1), at(b, 1), at(b, -1), at(a, -1)], out, l, bone);
  });
}

// ---- bones -----------------------------------------------------------------------------------------
// A pose is a matrix of twelve numbers for each bone, rows [r00 r01 r02 tx ...], in the craft's own frame: what
// takes a corner from where it was drawn to where it is.

export const still = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

export function times(a, b) {
  const o = new Array(12);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) {
    o[i * 4 + j] = a[i * 4] * b[j] + a[i * 4 + 1] * b[4 + j] + a[i * 4 + 2] * b[8 + j] + (j === 3 ? a[i * 4 + 3] : 0);
  }
  return o;
}

export const shift = (d) => [1, 0, 0, d[0], 0, 1, 0, d[1], 0, 0, 1, d[2]];

// A turn by `angle` about the line through p along the unit vector d (right-handed).
export function turn(p, d, angle) {
  const c = Math.cos(angle), s = Math.sin(angle), t = 1 - c, [x, y, z] = d;
  const r = [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
  const q = [r[0] * p[0] + r[1] * p[1] + r[2] * p[2], r[3] * p[0] + r[4] * p[1] + r[5] * p[2], r[6] * p[0] + r[7] * p[1] + r[8] * p[2]];
  return [r[0], r[1], r[2], p[0] - q[0], r[3], r[4], r[5], p[1] - q[1], r[6], r[7], r[8], p[2] - q[2]];
}

export const moved = (m, p) => [
  m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11],
];
export const turned = (m, d) => [m[0] * d[0] + m[1] * d[1] + m[2] * d[2], m[4] * d[0] + m[5] * d[1] + m[6] * d[2], m[8] * d[0] + m[9] * d[1] + m[10] * d[2]];
