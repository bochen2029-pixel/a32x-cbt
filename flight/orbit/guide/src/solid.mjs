// solid.mjs: a solid thing drawn in lines, as a draughtsman would and by the same rules: its outline, the folds where a
// smooth surface turns away, the edges where two faces meet, the seams of what opens, and, where asked, contours: the lines
// in which planes a given distance apart cut its skin. What is behind something else is left out: every line is tried
// against a depth buffer before it is drawn. In come triangles with a normal at each corner and a bone each
// (web/src/craft-mesh.js, Shape); out come SVG paths. Orthographic: a drawing has a scale. MIT.

import { line } from './pen.mjs';

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };

// Where it is looked at from. R is to the right on the page, U up it, F toward the eye. The craft's own frame: x ahead, y up,
// z to the right wing (craft-shape.js). Nose to the right in all but the last two.
const face = (R, U) => ({ R, U, F: cross(R, U) });
export const VIEWS = { side: face([1, 0, 0], [0, 1, 0]), above: face([1, 0, 0], [0, 0, -1]), below: face([1, 0, 0], [0, 0, 1]), ahead: face([0, 0, -1], [0, 1, 0]), astern: face([0, 0, 1], [0, 1, 0]) };
/** From az, degrees round from the nose toward the right wing, and up, degrees above level. */
export function from(az, up) {
  const a = (az * Math.PI) / 180, e = (up * Math.PI) / 180, F = [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)], R = unit(cross([0, 1, 0], F));
  return { R, U: cross(F, R), F };
}

/** The triangles where they stand: posed by their bones, moved as asked, some left out. matrices: a pose, twelve numbers a
    bone; keep({ bone, zone, part, c }) and move(the same) are asked of every connected part of it. */
export function stand(shape, { matrices = null, keep = null, move = null, cutBy = null } = {}) {
  const nv = shape.bone.length, pos = new Float64Array(nv * 3), nor = new Float64Array(nv * 3);
  for (let i = 0; i < nv; i++) {
    const m = matrices?.[shape.bone[i]], [x, y, z] = [shape.pos[3 * i], shape.pos[3 * i + 1], shape.pos[3 * i + 2]], [a, b, c] = [shape.nor[3 * i], shape.nor[3 * i + 1], shape.nor[3 * i + 2]];
    if (!m) { pos.set([x, y, z], 3 * i); nor.set([a, b, c], 3 * i); continue; }
    pos.set([m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]], 3 * i);
    nor.set([m[0] * a + m[1] * b + m[2] * c, m[4] * a + m[5] * b + m[6] * c, m[8] * a + m[9] * b + m[10] * c], 3 * i);
  }
  // corners in one place, of one bone, are one; what they join is one part
  const at = new Map(), weld = new Uint32Array(nv);
  for (let i = 0; i < nv; i++) { const k = `${shape.bone[i]},${Math.round(shape.pos[3 * i] * 2e4)},${Math.round(shape.pos[3 * i + 1] * 2e4)},${Math.round(shape.pos[3 * i + 2] * 2e4)}`; if (!at.has(k)) at.set(k, i); weld[i] = at.get(k); }
  const up = new Uint32Array(nv).map((_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  const idx = shape.idx, nt = idx.length / 3;
  for (let t = 0; t < nt; t++) { const a = root(weld[idx[3 * t]]); for (const q of [1, 2]) { const b = root(weld[idx[3 * t + q]]); if (a !== b) up[b] = a; } }
  const parts = new Map();
  for (let t = 0; t < nt; t++) {
    const r = root(weld[idx[3 * t]]), v = idx[3 * t];
    if (!parts.has(r)) parts.set(r, { id: parts.size, bone: shape.bone[v], zones: new Set(), lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], n: 0 });
    const p = parts.get(r); p.n++; p.zones.add(shape.tone[4 * v + 3]);
    for (let q = 0; q < 3; q++) for (let j = 0; j < 3; j++) { const w = shape.pos[3 * idx[3 * t + q] + j]; if (w < p.lo[j]) p.lo[j] = w; if (w > p.hi[j]) p.hi[j] = w; }
  }
  for (const p of parts.values()) { p.c = p.lo.map((v, j) => (v + p.hi[j]) / 2); p.kept = keep ? keep(p) : true; p.move = move ? move(p) : null; }
  const tri = [], own = [], shift = new Uint8Array(nv);
  for (let t = 0; t < nt; t++) {
    const p = parts.get(root(weld[idx[3 * t]])), v = [idx[3 * t], idx[3 * t + 1], idx[3 * t + 2]];
    if (!p.kept) continue;
    if (cutBy && cutBy(p, [0, 1, 2].map((j) => (shape.pos[3 * v[0] + j] + shape.pos[3 * v[1] + j] + shape.pos[3 * v[2] + j]) / 3))) continue;
    if (p.move) for (const i of v) if (!shift[i]) { shift[i] = 1; for (let j = 0; j < 3; j++) pos[3 * i + j] += p.move[j]; }
    tri.push(...v); own.push(p.id);
  }
  return { pos, nor, weld, tri: Uint32Array.from(tri), own: Uint32Array.from(own), zone: Uint8Array.from({ length: nv }, (_, i) => shape.tone[4 * i + 3]), bone: Uint16Array.from(shape.bone), parts: [...parts.values()] };
}

/** Several of them as one. */
export function together(...list) {
  const out = { pos: [], nor: [], weld: [], tri: [], own: [], zone: [], bone: [], parts: [] };
  for (const m of list) {
    const v = out.bone.length, p = out.parts.length;
    for (const x of m.pos) out.pos.push(x); for (const x of m.nor) out.nor.push(x); for (const x of m.weld) out.weld.push(x + v);
    for (const x of m.tri) out.tri.push(x + v); for (const x of m.own) out.own.push(x + p); for (const x of m.zone) out.zone.push(x); for (const x of m.bone) out.bone.push(x);
    out.parts.push(...m.parts);
  }
  return out;
}

/** Drawn. view: VIEWS or from(); k: points a metre; at: where the model's origin falls on the page. contours: [{ axis, step, from,
    to, zones }]; curves: lines through space, each a list of places, drawn where they can be seen; inside: faces are seen from
    behind too, for a thing cut open. Gives { outline, folds, edges, contours, curves, hidden } as paths, and P(p), a place's place on the page. */
export function drawn(m, view, { k, at: [x0, y0], res = 6, crease = 26, bias = 0.045, contours = [], curves = [], hidden = false, inside = false, folds = true, least = 0.5 } = {}) {
  const { R, U, F } = view, nv = m.bone.length ?? m.bone.byteLength, X = new Float64Array(nv), Y = new Float64Array(nv), Z = new Float64Array(nv);
  let xa = 1e9, xb = -1e9, ya = 1e9, yb = -1e9;
  const used = new Uint8Array(nv); for (const i of m.tri) used[i] = 1;
  for (let i = 0; i < nv; i++) {
    const p = [m.pos[3 * i], m.pos[3 * i + 1], m.pos[3 * i + 2]]; X[i] = x0 + dot(p, R) * k; Y[i] = y0 - dot(p, U) * k; Z[i] = dot(p, F);
    if (used[i]) { xa = Math.min(xa, X[i]); xb = Math.max(xb, X[i]); ya = Math.min(ya, Y[i]); yb = Math.max(yb, Y[i]); }
  }
  const pad = 2, w = Math.ceil((xb - xa + 2 * pad) * res), h = Math.ceil((yb - ya + 2 * pad) * res), deep = new Float32Array(w * h).fill(-Infinity), PX = (x) => (x - xa + pad) * res, PY = (y) => (y - ya + pad) * res;
  const nt = m.tri.length / 3, N = new Float64Array(nt * 3);
  for (let t = 0; t < nt; t++) {
    const [a, b, c] = [m.tri[3 * t], m.tri[3 * t + 1], m.tri[3 * t + 2]], e = [0, 1, 2].map((j) => m.pos[3 * b + j] - m.pos[3 * a + j]), f = [0, 1, 2].map((j) => m.pos[3 * c + j] - m.pos[3 * a + j]);
    N.set(unit(cross(e, f)), 3 * t);
    const ax = PX(X[a]), ay = PY(Y[a]), bx = PX(X[b]), by = PY(Y[b]), cx = PX(X[c]), cy = PY(Y[c]), D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(D) < 1e-9) continue;
    const i0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) - 0.5)), i1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx) + 0.5)), j0 = Math.max(0, Math.floor(Math.min(ay, by, cy) - 0.5)), j1 = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy) + 0.5));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = i + 0.5, py = j + 0.5, u = ((px - ax) * (cy - ay) - (cx - ax) * (py - ay)) / D, v = ((bx - ax) * (py - ay) - (px - ax) * (by - ay)) / D;
      if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
      const z = Z[a] + u * (Z[b] - Z[a]) + v * (Z[c] - Z[a]);
      if (z > deep[j * w + i]) deep[j * w + i] = z;
    }
  }
  // seen, if nothing nearer covers it or one of the places round it: a line on the very edge of a thing is half off it
  const seen = (x, y, z) => { const i = Math.floor(PX(x)), j = Math.floor(PY(y)); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= w || q >= h || deep[q * w + p] <= z + bias) return true; } return false; };
  const E = new Map(), key = (a, b) => (a < b ? a * 4294967 + b : b * 4294967 + a);
  for (let t = 0; t < nt; t++) for (let q = 0; q < 3; q++) { const a = m.tri[3 * t + q], b = m.tri[3 * t + ((q + 1) % 3)], ka = m.weld[a], kb = m.weld[b]; if (ka === kb) continue; const id = key(ka, kb); if (!E.has(id)) E.set(id, []); E.get(id).push([t, a, b]); }
  const segs = { edges: [], folds: [], contours: [], curves: [], hidden: [] }, faceOf = (t) => [N[3 * t], N[3 * t + 1], N[3 * t + 2]], norOf = (i) => [m.nor[3 * i], m.nor[3 * i + 1], m.nor[3 * i + 2]], sharp = Math.cos((crease * Math.PI) / 180);
  const put = (into, p, q) => {   // [x, y, z] on the page and toward the eye; the parts of it that are seen
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), steps = Math.max(1, Math.ceil(L * res * 0.8)), P = (s) => [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s, p[2] + (q[2] - p[2]) * s];
    let start = null;
    for (let i = 0; i < steps; i++) { const c = P((i + 0.5) / steps), v = seen(c[0], c[1], c[2]); if (v && start === null) start = i; if ((!v || i === steps - 1) && start !== null) { into.push([P(start / steps), P((v ? i + 1 : i) / steps)]); start = null; } if (!v && hidden) segs.hidden.push([P(i / steps), P((i + 1) / steps)]); }
  };
  const V = (i) => [X[i], Y[i], Z[i]], lone = [];
  for (const list of E.values()) {
    if (list.length === 1) { lone.push(list[0]); continue; }
    if (list.length > 2) { put(segs.edges, V(list[0][1]), V(list[0][2])); continue; }
    const [[t, a, b], [s, c, d]] = list, same = m.weld[a] === m.weld[c] ? [c, d] : [d, c];
    if (dot(faceOf(t), faceOf(s)) > sharp) continue;
    if (dot(norOf(a), norOf(same[0])) > sharp && dot(norOf(b), norOf(same[1])) > sharp) continue;   // one smooth surface, coarsely cut
    if (!inside && !hidden && dot(faceOf(t), F) <= 0 && dot(faceOf(s), F) <= 0) continue;   // on the far side of it
    put(segs.edges, V(a), V(b));
  }
  // an edge with one face: a seam, or a place where a neighbour's edge is cut in two and this one is not
  const cell = 0.25, bins = new Map(), bin = (p) => p.map((v) => Math.floor(v / cell)).join(), B3 = (i) => [m.pos[3 * i], m.pos[3 * i + 1], m.pos[3 * i + 2]];
  lone.forEach(([t, a, b], id) => { const p = B3(a), q = B3(b), L = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), n = Math.max(1, Math.ceil(L / cell)); for (let i = 0; i <= n; i++) { const c = bin(p.map((v, j) => v + ((q[j] - v) * i) / n)); if (!bins.has(c)) bins.set(c, new Set()); bins.get(c).add(id); } });
  const near = (p, id) => { const [t] = lone[id], out = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let l = -1; l <= 1; l++) for (const o of bins.get(bin(p.map((v, q) => v + [i, j, l][q] * cell * 0.5))) ?? []) if (o !== id && !out.includes(o)) out.push(o); return out.filter((o) => { const [s, c, d] = lone[o]; if (m.own[s] !== m.own[t] || dot(faceOf(s), faceOf(t)) < sharp) return false; const a = B3(c), b = B3(d), ab = b.map((v, q) => v - a[q]), L2 = dot(ab, ab), u = L2 ? Math.min(1, Math.max(0, dot(p.map((v, q) => v - a[q]), ab) / L2)) : 0; return Math.hypot(...p.map((v, q) => v - a[q] - ab[q] * u)) < 0.004; }).length > 0; };
  lone.forEach(([t, a, b], id) => {
    const p = B3(a), q = B3(b); if ([0.25, 0.5, 0.75].every((s) => near(p.map((v, j) => v + (q[j] - v) * s), id))) return;
    put(segs.edges, V(a), V(b));
  });
  // folds: where a smooth surface's own normal turns square to the eye
  if (folds) for (let t = 0; t < nt; t++) {
    const v = [0, 1, 2].map((q) => m.tri[3 * t + q]), g = v.map((i) => dot(norOf(i), F)), hit = [];
    if ((g[0] > 0) === (g[1] > 0) && (g[1] > 0) === (g[2] > 0)) continue;
    for (let q = 0; q < 3; q++) { const r = (q + 1) % 3; if ((g[q] > 0) !== (g[r] > 0)) { const s = g[q] / (g[q] - g[r]), A = V(v[q]), B = V(v[r]); hit.push([0, 1, 2].map((j) => A[j] + (B[j] - A[j]) * s)); } }
    if (hit.length === 2) put(segs.folds, hit[0], hit[1]);
  }
  for (const c of contours) for (let t = 0; t < nt; t++) {
    if (c.zones && !c.zones.includes(m.zone[m.tri[3 * t]])) continue;
    if (!inside && dot(faceOf(t), F) <= 0.02) continue;
    const v = [0, 1, 2].map((q) => m.tri[3 * t + q]), d = v.map((i) => dot(B3(i), c.axis)), lo = Math.min(...d), hi = Math.max(...d);
    for (let s = Math.ceil((Math.max(lo, c.from ?? -1e9) - (c.off ?? 0)) / c.step) * c.step + (c.off ?? 0); s < Math.min(hi, c.to ?? 1e9); s += c.step) {
      const hit = []; for (let q = 0; q < 3; q++) { const r = (q + 1) % 3; if ((d[q] > s) !== (d[r] > s)) { const u = (s - d[q]) / (d[r] - d[q]), A = V(v[q]), B = V(v[r]); hit.push([0, 1, 2].map((j) => A[j] + (B[j] - A[j]) * u)); } }
      if (hit.length === 2) put(segs.contours, hit[0], hit[1]);
    }
  }
  for (const c of curves) { const q = c.map((p) => [x0 + dot(p, R) * k, y0 - dot(p, U) * k, dot(p, F)]); for (let i = 1; i < q.length; i++) put(segs.curves, q[i - 1], q[i]); }
  const out = { P: (p) => [x0 + dot(p, R) * k, y0 - dot(p, U) * k], box: [xa, ya, xb, yb], k, seen: (p) => { const q = [x0 + dot(p, R) * k, y0 - dot(p, U) * k]; return seen(q[0], q[1], dot(p, F)); } };
  for (const [name, list] of Object.entries(segs)) out[name] = join(list, name === 'folds' ? 0.05 : 0.03, name === 'edges' ? 0.15 : least);
  out.outline = outline(deep, w, h).map((p) => smooth(p.map(([a, b]) => [a / res + xa - pad, b / res + ya - pad]))).map((p) => line(thin(p, 0.045), true)).join('');
  return out;
}

// Pieces end to end made into lines, straightened by no more than `tol` points, and those shorter than `least` dropped.
function join(segs, tol, least) {
  const q = (p) => `${Math.round(p[0] * 25)},${Math.round(p[1] * 25)}`, ends = new Map(), done = new Set(), had = new Set(), list = [];
  for (const s of segs) { const a = q(s[0]), b = q(s[1]); if (a === b) continue; const id = a < b ? `${a}|${b}` : `${b}|${a}`; if (had.has(id)) continue; had.add(id); list.push(s); }
  list.forEach((s, i) => { for (const p of s) { const c = q(p); if (!ends.has(c)) ends.set(c, []); ends.get(c).push(i); } });
  const out = [];
  const next = (p, way) => {   // the piece that goes on most nearly straight
    let best = -1, turn = 0.55, to = null;
    for (const i of ends.get(q(p)) ?? []) { if (done.has(i)) continue; const [a, b] = list[i], far = q(a) === q(p) ? b : a, d = [far[0] - p[0], far[1] - p[1]], L = Math.hypot(...d) || 1, c = (d[0] * way[0] + d[1] * way[1]) / L; if (c > turn) { turn = c; best = i; to = far; } }
    return best < 0 ? null : [best, to];
  };
  const grow = (line0) => { for (;;) { const a = line0[line0.length - 2], b = line0[line0.length - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = next(b, [(b[0] - a[0]) / L, (b[1] - a[1]) / L]); if (!n) return line0; done.add(n[0]); line0.push(n[1]); } };
  list.forEach((s, i) => { if (done.has(i)) return; done.add(i); let l = grow([s[0], s[1]]); l = grow(l.reverse()); let len = 0; for (let j = 1; j < l.length; j++) len += Math.hypot(l[j][0] - l[j - 1][0], l[j][1] - l[j - 1][1]); if (len >= least) out.push(line(thin(l, tol))); });
  return out.join('');
}
export function thin(p, tol) {
  if (p.length < 3) return p;
  const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1;
  const go = [[0, p.length - 1]];
  while (go.length) { const [a, b] = go.pop(); let m = 0, at = -1; const dx = p[b][0] - p[a][0], dy = p[b][1] - p[a][1], L = Math.hypot(dx, dy); for (let i = a + 1; i < b; i++) { const d = L > 1e-9 ? Math.abs((p[i][0] - p[a][0]) * dy - (p[i][1] - p[a][1]) * dx) / L : Math.hypot(p[i][0] - p[a][0], p[i][1] - p[a][1]); if (d > m) { m = d; at = i; } } if (m > tol) { keep[at] = 1; go.push([a, at], [at, b]); } }
  return p.filter((_, i) => keep[i]);
}
// The covered part of the page's own edge, followed round, pixel corner by pixel corner: every loop of it, holes too.
function outline(deep, w, h) {
  const on = (i, j) => i >= 0 && j >= 0 && i < w && j < h && deep[j * w + i] > -Infinity, next = new Map(), id = (i, j) => j * (w + 1) + i, add = (a, b) => { if (!next.has(a)) next.set(a, []); next.get(a).push(b); };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (!on(i, j)) continue; if (!on(i, j - 1)) add(id(i, j), id(i + 1, j)); if (!on(i + 1, j)) add(id(i + 1, j), id(i + 1, j + 1)); if (!on(i, j + 1)) add(id(i + 1, j + 1), id(i, j + 1)); if (!on(i - 1, j)) add(id(i, j + 1), id(i, j)); }
  const loops = [];
  for (const start of next.keys()) {
    while (next.get(start)?.length) { const l = []; let a = start; do { l.push([a % (w + 1), Math.floor(a / (w + 1))]); a = next.get(a).pop(); } while (a !== start && next.get(a)?.length); if (l.length > 24) loops.push(l); }
  }
  return loops;
}
// A stair of pixels made the line it stands for: the middles of its steps, each averaged with its neighbours.
function smooth(p) {
  let q = p.map((a, i) => { const b = p[(i + 1) % p.length]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; });
  for (let r = 0; r < 3; r++) q = q.map((b, i) => { const a = q[(i + q.length - 1) % q.length], c = q[(i + 1) % q.length]; return [(a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4]; });
  return q;
}
