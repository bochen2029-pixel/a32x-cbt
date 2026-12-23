// The globe's grain: two small blocks of noise, made once from a seed and repeated through space, that the
// shaders cut the sphere through for whatever the maps are too coarse to hold: the edges of woods, the ridges of a
// range, the billows of a cloud. One look into a block gives three octaves at once, where working the noise out in
// the shader took dozens of sums an octave, so a finer globe costs less than the old one. A block has no seam and
// no pole, being cut through and not wrapped round. No three.js here: the tests can read it. MIT.
//
//   grain   red, green: two unrelated fields of gradient noise (Perlin's, 1985 and 2002); blue: cells, brightest at
//           their middles (Worley's, 1996), for billows; alpha: ridges, bright along sharp lines
//   bump    red, green, blue: which way and how steeply a rough country falls, east, north and up in the block's
//           own axes; alpha: its height
// Every channel fills its byte evenly enough that a threshold t leaves about a share 1 - t of space over it
// (evened(), below): a cloud map's cover can be used as it stands.

export function rand3(seed) {   // a hash of whole numbers to 0..1: the same everywhere
  return (x, y, z) => {
    let h = (seed ^ Math.imul(x, 0x8da6b343) ^ Math.imul(y, 0xd8163841) ^ Math.imul(z, 0xcb1ab31f)) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x27d4eb2d) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
}

// Gradient noise repeating every `cells` cells, into out (n^3), times `amp`, added.
function gradientNoise(n, cells, seed, amp, out) {
  const r = rand3(seed), g = new Float32Array(cells ** 3 * 3);
  for (let i = 0, z = 0; z < cells; z++) for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++, i += 3) {
    const u = 2 * r(x, y, z) - 1, a = 2 * Math.PI * r(x + 77, y + 31, z + 13), q = Math.sqrt(1 - u * u);
    g[i] = q * Math.cos(a); g[i + 1] = q * Math.sin(a); g[i + 2] = u;
  }
  const at = new Int32Array(n), to = new Int32Array(n), f = new Float32Array(n), s = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = (i * cells) / n;
    at[i] = Math.floor(p); to[i] = (at[i] + 1) % cells; f[i] = p - at[i];
    s[i] = f[i] ** 3 * (f[i] * (f[i] * 6 - 15) + 10);
  }
  for (let k = 0, z = 0; z < n; z++) {
    const z0 = at[z] * cells * cells, z1 = to[z] * cells * cells, fz = f[z], sz = s[z];
    for (let y = 0; y < n; y++) {
      const y0 = at[y] * cells, y1 = to[y] * cells, fy = f[y], sy = s[y];
      const a = z0 + y0, b = z0 + y1, c = z1 + y0, d = z1 + y1;
      for (let x = 0; x < n; x++, k++) {
        const x0 = at[x], x1 = to[x], fx = f[x], sx = s[x];
        const dotAt = (i, dx, dy, dz) => { i *= 3; return g[i] * dx + g[i + 1] * dy + g[i + 2] * dz; };
        const v00 = dotAt(a + x0, fx, fy, fz), v10 = dotAt(a + x1, fx - 1, fy, fz), v01 = dotAt(b + x0, fx, fy - 1, fz), v11 = dotAt(b + x1, fx - 1, fy - 1, fz);
        const w00 = dotAt(c + x0, fx, fy, fz - 1), w10 = dotAt(c + x1, fx - 1, fy, fz - 1), w01 = dotAt(d + x0, fx, fy - 1, fz - 1), w11 = dotAt(d + x1, fx - 1, fy - 1, fz - 1);
        const p = v00 + sx * (v10 - v00), q = v01 + sx * (v11 - v01), t = w00 + sx * (w10 - w00), u = w01 + sx * (w11 - w01);
        const lo = p + sy * (q - p), hi = t + sy * (u - t);
        out[k] += amp * (lo + sz * (hi - lo));
      }
    }
  }
}

// The distance to the nearest of one point a cell, 0 at the point to about 1, times `amp`, taken off.
function cellNoise(n, cells, seed, amp, out) {
  const r = rand3(seed), px = new Float32Array(cells ** 3 * 3);
  for (let i = 0, z = 0; z < cells; z++) for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++, i += 3) {
    px[i] = x + r(x, y, z); px[i + 1] = y + r(x + 51, y, z + 7); px[i + 2] = z + r(x, y + 29, z + 3);
  }
  const step = cells / n, near = new Float32Array(27 * 3);
  // cell by cell, so its 27 neighbours' points are fetched once for every texel in it
  const per = n / cells;
  for (let cz = 0; cz < cells; cz++) for (let cy = 0; cy < cells; cy++) for (let cx = 0; cx < cells; cx++) {
    let m = 0;
    for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const X = cx + dx, Y = cy + dy, Z = cz + dz, wx = (X + cells) % cells, wy = (Y + cells) % cells, wz = (Z + cells) % cells, i = ((wz * cells + wy) * cells + wx) * 3;
      near[m++] = px[i] + X - wx; near[m++] = px[i + 1] + Y - wy; near[m++] = px[i + 2] + Z - wz;
    }
    for (let z = Math.ceil(cz * per); z < (cz + 1) * per; z++) for (let y = Math.ceil(cy * per); y < (cy + 1) * per; y++) for (let x = Math.ceil(cx * per); x < (cx + 1) * per; x++) {
      const X = x * step, Y = y * step, Z = z * step;
      let least = 9;
      for (let i = 0; i < 81; i += 3) { const a = near[i] - X, b = near[i + 1] - Y, c = near[i + 2] - Z, d = a * a + b * b + c * c; if (d < least) least = d; }
      out[(z * n + y) * n + x] += amp * (1 - Math.sqrt(least));
    }
  }
}

// The field's values put evenly over 0..255 by their rank, by way of a fine histogram: a share t of space lies under t.
export function evened(v) {
  let lo = Infinity, hi = -Infinity;
  for (const x of v) { if (x < lo) lo = x; if (x > hi) hi = x; }
  const B = 4096, bins = new Uint32Array(B + 1), k = (B - 1) / (hi - lo || 1), out = new Uint8Array(v.length);
  for (const x of v) bins[Math.floor((x - lo) * k) + 1]++;
  for (let i = 1; i <= B; i++) bins[i] += bins[i - 1];
  for (let i = 0; i < v.length; i++) { const b = Math.floor((v[i] - lo) * k); out[i] = Math.min(255, Math.round((255 * (bins[b] + bins[b + 1])) / (2 * v.length))); }
  return out;
}

/** The two blocks, n texels a side (a multiple of 16), four bytes a texel each: { n, grain, bump }. */
export function noiseBlocks(n = 64, seed = 1974) {
  const N = n ** 3, top = n >= 64 ? 16 : 8;
  const grain = new Uint8Array(N * 4), bump = new Uint8Array(N * 4);
  const put = (to, c, v) => { for (let i = 0; i < N; i++) to[i * 4 + c] = v[i]; };
  const fbm = (s) => { const f = new Float32Array(N); for (let c = 4, a = 1; c <= top; c *= 2, a /= 2) gradientNoise(n, c, s + c, a, f); return f; };
  put(grain, 0, evened(fbm(seed)));
  put(grain, 1, evened(fbm(seed + 1000)));
  const cells = new Float32Array(N);
  for (let c = 4, a = 1; c <= top; c *= 2, a *= 0.5) cellNoise(n, c, seed + 2000 + c, a, cells);
  put(grain, 2, evened(cells));
  // ridges: each octave folded about nought, so its zero lines stand up sharp, the finer ones strongest on the heights
  const ridge = new Float32Array(N), one = new Float32Array(N);
  let hold = null;
  for (let c = 4, a = 1; c <= top; c *= 2, a *= 0.5) {
    one.fill(0);
    gradientNoise(n, c, seed + 3000 + c, 1, one);
    const next = new Float32Array(N);
    for (let i = 0; i < N; i++) { const v = (1 - Math.min(1, Math.abs(one[i]) * 2.2)) ** 2; next[i] = v; ridge[i] += a * v * (hold ? 0.35 + 0.65 * hold[i] : 1); }
    hold = next;
  }
  put(grain, 3, evened(ridge));
  // the slopes of that same country, by differences across the block, wrapped round
  let most = 0;
  const g = [0, 1, 2].map(() => new Float32Array(N)), at = (x, y, z) => ridge[(((z + n) % n) * n + ((y + n) % n)) * n + ((x + n) % n)];
  for (let i = 0, z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    g[0][i] = at(x + 1, y, z) - at(x - 1, y, z); g[1][i] = at(x, y + 1, z) - at(x, y - 1, z); g[2][i] = at(x, y, z + 1) - at(x, y, z - 1);
    most = Math.max(most, Math.abs(g[0][i]), Math.abs(g[1][i]), Math.abs(g[2][i]));
  }
  for (let i = 0; i < N; i++) {
    for (let c = 0; c < 3; c++) bump[i * 4 + c] = Math.round(127.5 + (127 * g[c][i]) / most);
    bump[i * 4 + 3] = grain[i * 4 + 3];
  }
  return { n, grain, bump };
}
