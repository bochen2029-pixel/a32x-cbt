// A small modelling kit for what stands near the walker: boxes, sheets, tubes, arches and vaults put down in a frame of
// their own (x along, y up, z across) into one set of growing arrays, so that a whole street is one mesh and one draw.
// Every corner carries where it is on its surface in metres (for the textures), what it is made of, its colour, how much
// of the sky it sees, and how much it moves in the wind. No three.js here, so that the tests can weigh what is built;
// ground-mesh.js makes the arrays into geometry. MIT.

// What things are made of. The first sixteen are painted (ground-paint.js), a layer of the texture arrays each; the rest
// are worked out in the shader.
export const MATS = ['ashlar', 'plaster', 'setts', 'flags', 'gravel', 'grass', 'soil', 'planks', 'tiles', 'slate', 'bark', 'metal', 'leafy', 'rubble', 'brick', 'moss',
  'glass', 'cloth', 'lamp', 'skin', 'water'];
export const MAT = Object.fromEntries(MATS.map((k, i) => [k, i]));

const enc = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : Math.round(255 * Math.sqrt(v)));   // a colour's root, as the shader reads it: finer in the dark

export const IDENTITY = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1];   // origin, x axis, y axis, z axis

// The frame at x, y, z in another, turned `a` about its up axis (from x toward z), tilted no way
export function turned(x, y, z, a, F = IDENTITY) {
  const c = Math.cos(a), s = Math.sin(a), o = point(F, x, y, z), X = [], Z = [];
  for (let i = 0; i < 3; i++) { X.push(F[3 + i] * c + F[9 + i] * s); Z.push(F[9 + i] * c - F[3 + i] * s); }
  return [...o, ...X, F[6], F[7], F[8], ...Z];
}
export const point = (F, x, y, z) => [F[0] + F[3] * x + F[6] * y + F[9] * z, F[1] + F[4] * x + F[7] * y + F[10] * z, F[2] + F[5] * x + F[8] * y + F[11] * z];

export class Kit {
  constructor(room = 4096) {
    this.nv = this.ni = 0;
    this.make(room, room * 2);
    this.F = IDENTITY;
    this.ink(MAT.plaster);
  }

  make(v, i) {
    const old = this.pos ? this : null, copy = (T, n, was) => { const a = new T(n); if (was) a.set(was); return a; };
    this.pos = copy(Float32Array, v * 3, old && old.pos);
    this.nor = copy(Int8Array, v * 4, old && old.nor);
    this.uv = copy(Float32Array, v * 2, old && old.uv);
    this.look = copy(Uint8Array, v * 4, old && old.look);
    this.tint = copy(Uint8Array, v * 4, old && old.tint);
    this.idx = copy(Uint32Array, i, old && old.idx);
    this.roomV = v;
    this.roomI = i;
  }
  room(v, i) { if (this.nv + v > this.roomV || this.ni + i > this.roomI) this.make(Math.max(this.roomV * 2, this.nv + v), Math.max(this.roomI * 2, this.ni + i)); }

  // What the next things are: made of mat, of this colour (linear), seen by the sky `ao` at the foot and `top` above,
  // a number 0..1 of their own (a window's light, a tile's shade), how much they sway
  ink(mat, r = 0.5, g = 0.5, b = 0.5, { ao = 1, top = ao, own = 0, sway = 0, gloss = 0 } = {}) {
    this.mat = mat;
    this.R = enc(r); this.G = enc(g); this.B = enc(b);
    this.A = Math.round(255 * gloss);
    this.a0 = Math.round(255 * ao);
    this.a1 = Math.round(255 * top);
    this.own = Math.round(255 * own);
    this.sway = Math.round(255 * sway);
    return this;
  }
  shade(ao, top = ao) { this.a0 = Math.round(255 * ao); this.a1 = Math.round(255 * top); return this; }
  tone(k) {   // the same stuff, a little lighter or darker
    const t = (v) => Math.min(255, Math.round(v * Math.sqrt(k)));
    this.R = t(this.R); this.G = t(this.G); this.B = t(this.B);
    return this;
  }

  // One corner, in the frame: its place, the way it faces, where it is on its surface (m)
  vertex(x, y, z, nx, ny, nz, u, v, ao = this.a1) {
    const n = this.nv++, F = this.F, p = n * 3, q = n * 4;
    this.pos[p] = F[0] + F[3] * x + F[6] * y + F[9] * z;
    this.pos[p + 1] = F[1] + F[4] * x + F[7] * y + F[10] * z;
    this.pos[p + 2] = F[2] + F[5] * x + F[8] * y + F[11] * z;
    this.nor[q] = Math.round(127 * (F[3] * nx + F[6] * ny + F[9] * nz));
    this.nor[q + 1] = Math.round(127 * (F[4] * nx + F[7] * ny + F[10] * nz));
    this.nor[q + 2] = Math.round(127 * (F[5] * nx + F[8] * ny + F[11] * nz));
    this.uv[n * 2] = u;
    this.uv[n * 2 + 1] = v;
    this.look[q] = this.mat; this.look[q + 1] = ao; this.look[q + 2] = this.own; this.look[q + 3] = this.sway;
    this.tint[q] = this.R; this.tint[q + 1] = this.G; this.tint[q + 2] = this.B; this.tint[q + 3] = this.A;
    return n;
  }
  tri(a, b, c) { this.idx[this.ni++] = a; this.idx[this.ni++] = b; this.idx[this.ni++] = c; }

  // A flat four-sided face, its corners in turn as they are seen from its front, anticlockwise: a at the foot's left.
  // u0..v1: where it is on its surface; aoB, aoT: the sky seen at its foot (a, b) and its top (c, d)
  quad(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, u0 = 0, v0 = 0, u1 = null, v1 = null, aoB = this.a0, aoT = this.a1) {
    this.room(4, 6);
    const ex = bx - ax, ey = by - ay, ez = bz - az, fx = dx - ax, fy = dy - ay, fz = dz - az;
    let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    if (u1 === null) u1 = u0 + Math.hypot(ex, ey, ez);
    if (v1 === null) v1 = v0 + Math.hypot(fx, fy, fz);
    const a = this.vertex(ax, ay, az, nx, ny, nz, u0, v0, aoB);
    this.vertex(bx, by, bz, nx, ny, nz, u1, v0, aoB);
    this.vertex(cx, cy, cz, nx, ny, nz, u1, v1, aoT);
    this.vertex(dx, dy, dz, nx, ny, nz, u0, v1, aoT);
    this.tri(a, a + 1, a + 2);
    this.tri(a, a + 2, a + 3);
  }

  // A box from corner to corner. sides: which faces, of 'l' x0, 'r' x1, 'd' y0, 'u' y1, 'b' z0, 'f' z1
  box(x0, x1, y0, y1, z0, z1, sides = 'lrubf', u0 = 0, v0 = y0) {
    const W = x1 - x0, H = y1 - y0, D = z1 - z0;
    if (sides.includes('f')) this.quad(x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, u0 + x0, v0, u0 + x1, v0 + H);
    if (sides.includes('b')) this.quad(x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0, u0 - x1, v0, u0 - x0, v0 + H);
    if (sides.includes('r')) this.quad(x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1, u0 - z1, v0, u0 - z0, v0 + H);
    if (sides.includes('l')) this.quad(x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, u0 + z0, v0, u0 + z1, v0 + H);
    if (sides.includes('u')) this.quad(x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0, u0, 0, u0 + W, D, this.a1, this.a1);
    if (sides.includes('d')) this.quad(x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1, u0, 0, u0 + W, D, this.a0, this.a0);
  }

  // A sheet of nu by nv cells: at(u, v) gives [x, y, z] and optionally where it is on its surface; smooth over it.
  // flip: it faces the other way
  sheet(nu, nv, at, { flip = false, ao = null } = {}) {
    this.room((nu + 1) * (nv + 1), nu * nv * 6);
    const e = 1e-3, base = this.nv;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = at(u, v), a = at(Math.min(1, u + e), v), b = at(Math.max(0, u - e), v), c = at(u, Math.min(1, v + e)), d = at(u, Math.max(0, v - e));
      const ex = a[0] - b[0], ey = a[1] - b[1], ez = a[2] - b[2], fx = c[0] - d[0], fy = c[1] - d[1], fz = c[2] - d[2];
      let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx;
      const l = (Math.hypot(nx, ny, nz) || 1) * (flip ? -1 : 1);
      this.vertex(p[0], p[1], p[2], nx / l, ny / l, nz / l, p.length > 3 ? p[3] : u, p.length > 4 ? p[4] : v, ao ? Math.round(255 * ao(u, v)) : Math.round(this.a0 + (this.a1 - this.a0) * v));
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      if (flip) { this.tri(a, c, b); this.tri(b, c, d); } else { this.tri(a, b, c); this.tri(b, d, c); }
    }
  }

  // A round member from one point to another, r0 and r1 its radii at each end
  tube(x0, y0, z0, x1, y1, z1, r0, r1 = r0, sides = 6, { v0 = 0, cap = false } = {}) {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, l = Math.hypot(dx, dy, dz) || 1, ax = dx / l, ay = dy / l, az = dz / l;
    // two ways square to it
    let bx = Math.abs(ay) < 0.9 ? az : 0, by = Math.abs(ay) < 0.9 ? 0 : -az, bz = Math.abs(ay) < 0.9 ? -ax : ay;
    const m = Math.hypot(bx, by, bz) || 1;
    bx /= m; by /= m; bz /= m;
    const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
    this.room((sides + 1) * 2 + sides, sides * 6 + sides * 3);
    const base = this.nv;
    for (let k = 0; k <= sides; k++) {
      const t = (k / sides) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), nx = bx * c + cx * s, ny = by * c + cy * s, nz = bz * c + cz * s, u = (k / sides) * 2 * Math.PI * Math.max(r0, r1);
      this.vertex(x0 + nx * r0, y0 + ny * r0, z0 + nz * r0, nx, ny, nz, u, v0, this.a0);
      this.vertex(x1 + nx * r1, y1 + ny * r1, z1 + nz * r1, nx, ny, nz, u, v0 + l, this.a1);
    }
    for (let k = 0; k < sides; k++) { const a = base + k * 2; this.tri(a, a + 2, a + 1); this.tri(a + 1, a + 2, a + 3); }
    if (cap) {
      const top = this.nv;
      for (let k = 0; k < sides; k++) { const t = (k / sides) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t); this.vertex(x1 + (bx * c + cx * s) * r1, y1 + (by * c + cy * s) * r1, z1 + (bz * c + cz * s) * r1, ax, ay, az, r1 * c, r1 * s); }
      for (let k = 1; k + 1 < sides; k++) this.tri(top, top + k, top + k + 1);
    }
  }

  // A shape cut from a wall's face: a run of points [x, y] along its upper edge, the wall going up from there to y = H; the
  // strip from x0 to x1 over an arch, at depth z, facing +z.
  above(pts, H, z) {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [xa, ya] = pts[i], [xb, yb] = pts[i + 1];
      if (H - Math.max(ya, yb) < 1e-6 && Math.abs(ya - yb) < 1e-6) continue;
      this.quad(xa, ya, z, xb, yb, z, xb, H, z, xa, H, z, xa, ya, xb, H);
      // the texture stays square to the wall though the foot of the face slopes
      const n = this.nv - 4;
      this.uv[(n + 1) * 2 + 1] = yb;
    }
  }

  // Another kit's shape put down here: moved, turned `a` about up, scaled; its tint times this one's if asked
  stamp(k, x, y, z, a = 0, sx = 1, sy = sx, sz = sx, own = null) {
    this.room(k.nv, k.ni);
    const F = turned(x, y, z, a, this.F), base = this.nv, n = k.nv;
    for (let i = 0; i < n; i++) {
      const p = i * 3, q = i * 4, t = (base + i) * 3, w = (base + i) * 4, X = k.pos[p] * sx, Y = k.pos[p + 1] * sy, Z = k.pos[p + 2] * sz;
      this.pos[t] = F[0] + F[3] * X + F[6] * Y + F[9] * Z;
      this.pos[t + 1] = F[1] + F[4] * X + F[7] * Y + F[10] * Z;
      this.pos[t + 2] = F[2] + F[5] * X + F[8] * Y + F[11] * Z;
      const nx = k.nor[q], ny = k.nor[q + 1], nz = k.nor[q + 2];
      this.nor[w] = F[3] * nx + F[6] * ny + F[9] * nz;
      this.nor[w + 1] = F[4] * nx + F[7] * ny + F[10] * nz;
      this.nor[w + 2] = F[5] * nx + F[8] * ny + F[11] * nz;
      this.uv[(base + i) * 2] = k.uv[i * 2];
      this.uv[(base + i) * 2 + 1] = k.uv[i * 2 + 1];
      this.look[w] = k.look[q]; this.look[w + 1] = k.look[q + 1]; this.look[w + 2] = own === null ? k.look[q + 2] : own; this.look[w + 3] = k.look[q + 3];
      this.tint[w] = k.tint[q]; this.tint[w + 1] = k.tint[q + 1]; this.tint[w + 2] = k.tint[q + 2]; this.tint[w + 3] = k.tint[q + 3];
    }
    this.nv += n;
    for (let i = 0; i < k.ni; i++) this.idx[this.ni + i] = k.idx[i] + base;
    this.ni += k.ni;
  }

  // The arrays at their own length: { position, normal, uv, look, tint, index }
  arrays() {
    const n = this.nv;
    return { position: this.pos.slice(0, n * 3), normal: this.nor.slice(0, n * 4), uv: this.uv.slice(0, n * 2), look: this.look.slice(0, n * 4), tint: this.tint.slice(0, n * 4), index: this.idx.slice(0, this.ni) };
  }
  get triangles() { return this.ni / 3; }
  clear() { this.nv = this.ni = 0; this.F = IDENTITY; }
}

// A half-round arch's edge from x0 to x1, springing at y: points [x, y] from left to right
export function archEdge(x0, x1, y, n = 8, rise = (x1 - x0) / 2) {
  const out = [], m = (x0 + x1) / 2, r = (x1 - x0) / 2;
  for (let i = 0; i <= n; i++) { const t = Math.PI * (1 - i / n); out.push([m + r * Math.cos(t), y + rise * Math.sin(t)]); }
  return out;
}
