// open-ring.mjs — the open Ring for the plugin, made from the page's own plan of it (web/src/ring-land.js): as solid shapes,
// for the first day, and as maps and lists, for the days after. export-shapes.mjs writes both.
//
// The page draws its land with shaders: a fine mesh raised and coloured from three maps, woods that are pictures, houses
// that are one shape stretched a thousand times, walls whose arches are worked out for each pixel. None of that is a
// thing an engine can be handed. So here the same plan is made solid. The ground is cut in triangles, each the colour the
// page's paint has at its middle, gathered into a few tones of each kind; the water is a sheet at its level, and the shore
// is where the two meet; the ways are strips laid on the ground; every house stands, with its own walls and roof; of the
// trees as many as the tier says, the page's own thinning of its woods, each a few faces; and the walls
// are the page's blocks of stone. Close to, it is a model of the place; the
// maps and lists are there to make the place from.
//
// Places are the page's: s metres round the floor from spoke 0, spinward; c metres along the axis; h metres over the floor.
// In the Ring's frame that is (r sin a, c, r cos a), with r = the floor's radius - h and a = s over it. MIT.

import { Buffer } from 'node:buffer';

// What each tier has of it. cell: the ground's cells along the band and across, m; tones: the most tones to a kind;
// trees: how many; trails: whether the footpaths are drawn.
export const LAND_TIERS = {
  low: { cell: [30, 24], tones: 2, trees: 5000, trails: false },
  medium: { cell: [18, 14], tones: 4, trees: 20000, trails: true },
  high: { cell: [12, 10], tones: 5, trees: 45000, trails: true },
  ultra: { cell: [8, 7], tones: 6, trees: 90000, trails: true },
};

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const bright = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Shapes gathered by what they are made of, in the form export-shapes.mjs's glb() takes. */
class Parts {
  constructor() { this.by = new Map(); }
  of(name, colour, more = {}) {
    if (!this.by.has(name)) this.by.set(name, { material: { name, colour, alpha: 1, roughness: 0.9, metallic: 0, glow: [0, 0, 0], doubleSided: false, blend: false, ...more }, position: [], normal: [], uv: [], colour: [], index: [] });
    return this.by.get(name);
  }
  list() { return [...this.by.values()].filter((p) => p.index.length); }
}
const put = (p, at, n, uv = [0, 0]) => { p.position.push(...at); p.normal.push(...n); p.uv.push(...uv); return p.position.length / 3 - 1; };
/** A flat face of three or four corners, turned so that its front is the way n points. */
function face(p, corners, n) {
  const w = cross(sub(corners[1], corners[0]), sub(corners[2], corners[0]));
  const c = dot(w, n) < 0 ? [...corners].reverse() : corners, i = c.map((at) => put(p, at, n));
  p.index.push(i[0], i[1], i[2]);
  if (i.length > 3) p.index.push(i[0], i[2], i[3]);
}

/** The frame of a place on the floor: at(s, c, h), and at a place's own angle a way given as along, across, up. */
export function floorFrame(RF) {
  return {
    at: (s, c, h) => { const a = s / RF, r = RF - h; return [r * Math.sin(a), c, r * Math.cos(a)]; },
    way: (s, x, y, z) => { const a = s / RF, sn = Math.sin(a), cs = Math.cos(a); return [x * cs - z * sn, y, -x * sn - z * cs]; },
  };
}

// ---- the ground ----

/**
 * The ground's corners, once: heights and metres of water, on a grid from the deck's one end round to its other. The river
 * is narrower than a coarse cell, so the lines along the band go with it: one on each bank and one in the water each side,
 * the rest shared out between there and the walls.
 */
export function grid(P, q) {
  const { DECK_S0, DECK_S1, LAND, ROUND, Column, riverAt, wrapS } = P.land, long = ROUND - (DECK_S1 - DECK_S0), BANK = 5, BED = 3;
  const nu = Math.round(long / q.cell[0]), side = Math.round(((2 * LAND) / q.cell[1] - 4) / 2), nv = 2 * side + 4, S = (i) => DECK_S1 + (i / nu) * long, k = (i, j) => i * (nv + 1) + j;
  const across = new Float64Array((nu + 1) * (nv + 1)), high = new Float64Array(across.length), wet = new Float64Array(across.length), col = new Column();
  for (let i = 0; i <= nu; ++i) {
    const s = wrapS(S(i)), r = riverAt(s), lo = r.c - r.half - BANK, hi = r.c + r.half + BANK, lines = [];
    for (let j = 0; j < side; ++j) lines.push(-LAND + (j / side) * (lo + LAND));
    lines.push(lo, r.c - r.half + BED, r.c, r.c + r.half - BED, hi);
    for (let j = 1; j <= side; ++j) lines.push(hi + (j / side) * (LAND - hi));
    col.set(s);
    lines.forEach((c, j) => { across[k(i, j)] = c; wet[k(i, j)] = col.water(c); high[k(i, j)] = col.height(c, wet[k(i, j)]); });
  }
  const C = (i, j) => across[k(i, j)], turned = (i, j) => (i + j) % 2 === 1;   // which way a cell is cut in two: by turns, so that the cuts do not line up
  // the two triangles of a cell, as corners
  const cell = (i, j) => { const a = [i, j], b = [i + 1, j], d = [i, j + 1], e = [i + 1, j + 1]; return turned(i, j) ? [[a, b, d], [b, e, d]] : [[a, b, e], [a, e, d]]; };
  // the mesh's own height at a place, which is not the plan's between its corners
  const height = (s, c) => {
    const x = Math.min(nu - 1e-9, Math.max(0, ((s - DECK_S1) / long) * nu)), i = Math.floor(x), u = x - i, line = (j) => C(i, j) + (C(i + 1, j) - C(i, j)) * u;
    let j = 0, top = nv;
    while (top - j > 1) { const m = (j + top) >> 1; if (line(m) <= c) j = m; else top = m; }
    let best = null, least = -Infinity;
    for (const t of cell(i, j)) {   // the plane of the triangle it is in, or most nearly in
      const [A, B, D] = t.map(([m, n]) => [S(m), C(m, n), high[k(m, n)]]), area = (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]);
      const v = ((s - A[0]) * (D[1] - A[1]) - (c - A[1]) * (D[0] - A[0])) / area, w = ((B[0] - A[0]) * (c - A[1]) - (B[1] - A[1]) * (s - A[0])) / area, in_ = Math.min(v, w, 1 - v - w);
      if (in_ > least) { least = in_; best = A[2] + (B[2] - A[2]) * v + (D[2] - A[2]) * w; }
    }
    return best;
  };
  return { nu, nv, S, C, k, high, wet, cell, height, long };
}

function ground(P, q, G, bare, parts, F) {
  const { KIND, KINDS, WATER_M, Column, wrapS } = P.land, { nu, nv, S, C, k, high, wet, cell } = G, col = [new Column(), new Column()], found = new Map(), ds = G.long / nu;
  const normal = (i, j) => {
    const i0 = Math.max(0, i - 1), i1 = Math.min(nu, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(nv, j + 1);
    return F.way(S(i), ...unit([-(high[k(i1, j)] - high[k(i0, j)]) / ((i1 - i0) * ds), -(high[k(i, j1)] - high[k(i, j0)]) / (C(i, j1) - C(i, j0)), 1]));
  };
  // each triangle: what the plan has at its middle, and the page's colour there
  for (let i = 0; i < nu; ++i) {
    col.forEach((c, h) => c.set(wrapS(S(i) + ((h + 1) / 3) * ds)));
    for (let j = 0; j < nv; ++j) for (const t of cell(i, j)) {
      if (t.every(([x, y]) => wet[k(x, y)] > 0)) continue;   // under water: not seen
      const u = t.reduce((n, [x]) => n + x - i, 0) - 1;       // a third of the way along the cell, or two
      let s = wrapS(S(i) + ((u + 1) / 3) * ds), c = t.reduce((n, [x, y]) => n + C(x, y) / 3, 0), kind = col[u].ground(c);
      const crop = kind === KIND.field && col[u].parcel ? col[u].parcel.crop : null;
      if (kind === KIND.water) {   // a bank: the colour of its driest corner
        const [x, y] = t.reduce((m, p) => (wet[k(...p)] < wet[k(...m)] ? p : m));
        [s, c] = [wrapS(S(x)), C(x, y)];
        kind = bare.kind[bare.index(s, c)] === KIND.water ? KIND.beach : bare.kind[bare.index(s, c)];
      }
      const m = bare.index(s, c), key = crop || KINDS[kind];
      if (!found.has(key)) found.set(key, []);
      found.get(key).push({ t, colour: [0, 1, 2].map((n) => bare.colour[3 * m + n]) });
    }
  }
  let all = 0;
  for (const l of found.values()) all += l.length;
  for (const [key, list] of found) {
    list.sort((x, y) => bright(x.colour) - bright(y.colour));
    const tones = Math.max(1, Math.min(q.tones, Math.round((list.length / all) * 40)));
    for (let n = 0; n < tones; ++n) {
      const some = list.slice(Math.floor((n * list.length) / tones), Math.floor(((n + 1) * list.length) / tones));
      if (!some.length) continue;
      const p = parts.of(tones > 1 ? `${key} ${n + 1}` : key, [0, 1, 2].map((x) => some.reduce((sum, f) => sum + f.colour[x], 0) / some.length), { roughness: 0.95 }), seen = new Map();
      for (const { t } of some) {
        const i = t.map(([x, y]) => { const id = k(x, y); if (!seen.has(id)) seen.set(id, put(p, F.at(S(x), C(x, y), high[id]), normal(x, y), [x / nu, y / nv])); return seen.get(id); });
        const [A, B, D] = i.map((n1) => p.position.slice(3 * n1, 3 * n1 + 3)), up = p.normal.slice(3 * i[0], 3 * i[0] + 3);
        if (dot(cross(sub(B, A), sub(D, A)), up) < 0) i.reverse();
        p.index.push(...i);
      }
    }
  }
  // the water: a sheet at its level wherever there is some, or some a step away; the ground comes up through it at the shore
  const deep = [0, 0, 0];
  let n = 0;
  for (let m = 0; m < bare.kind.length; ++m) if (bare.kind[m] === KIND.water) { for (let x = 0; x < 3; ++x) deep[x] += bare.colour[3 * m + x]; ++n; }
  const water = parts.of('water', deep.map((v) => v / n), { roughness: 0.08 }), seen = new Map();
  const corner = (i, j) => { const id = k(i, j); if (!seen.has(id)) seen.set(id, put(water, F.at(S(i), C(i, j), WATER_M), F.way(S(i), 0, 0, 1), [i / nu, j / nv])); return seen.get(id); };
  for (let i = 0; i < nu; ++i) for (let j = 0; j < nv; ++j) {
    if (![k(i, j), k(i + 1, j), k(i, j + 1), k(i + 1, j + 1)].some((id) => wet[id] > 0)) continue;
    const [a, b, d, e] = [corner(i, j), corner(i + 1, j), corner(i, j + 1), corner(i + 1, j + 1)];
    water.index.push(...upward(water, [a, b, e]), ...upward(water, [a, e, d]));
  }
}
function upward(p, i) {
  const [A, B, D] = i.map((n) => p.position.slice(3 * n, 3 * n + 3));
  return dot(cross(sub(B, A), sub(D, A)), p.normal.slice(3 * i[0], 3 * i[0] + 3)) < 0 ? [i[0], i[2], i[1]] : i;
}

// ---- the ways ----

function ways(P, q, G, whole, parts, F) {
  const { DECK_S1, land, resample, wrapS } = P.land, L = land(), sums = new Map(), LIFT = 0.25;
  for (const p of L.paths) {
    if (p.kind === 'trail' && !q.trails) continue;
    const pts = resample(p.pts, Math.min(8, q.cell[0] / 2));
    const from = (s) => { const d = (((s - DECK_S1) % P.land.ROUND) + P.land.ROUND) % P.land.ROUND; return DECK_S1 + d; };   // as the ground's grid counts it
    if (!sums.has(p.kind)) sums.set(p.kind, { sum: [0, 0, 0], n: 0, strips: [] });
    const w = sums.get(p.kind), strip = [];
    pts.forEach(([s, c], i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (-(b[1] - a[1]) / l) * p.half, y = ((b[0] - a[0]) / l) * p.half;
      strip.push([-1, 1].map((g) => { const u = from(s + g * x), v = c + g * y; return F.at(u, v, Math.max(G.height(u, v), P.land.WATER_M + 0.3) + LIFT); }));
      const m = whole.index(wrapS(s), c);   // the page's own colour of it, where its paint has it whole
      if (whole.path[m] > 0.5) { for (let k = 0; k < 3; ++k) w.sum[k] += whole.colour[3 * m + k]; ++w.n; }
    });
    w.strips.push({ strip, s: pts.map((v) => v[0]) });
  }
  for (const [kind, w] of sums) {
    const p = parts.of(`way: ${kind}`, w.sum.map((v) => v / Math.max(1, w.n)), { roughness: 0.9 });
    for (const { strip, s } of w.strips) {
      let last = null;
      strip.forEach((two, i) => {
        const now = two.map((at, g) => put(p, at, F.way(s[i], 0, 0, 1), [g, i]));
        if (last) p.index.push(...upward(p, [last[0], now[0], now[1]]), ...upward(p, [last[0], now[1], last[1]]));
        last = now;
      });
    }
  }
}

// ---- what is built ----

// The page's house: two long walls, two gables, two slopes that go out past them (ring-built.js).
function houses(P, parts, F) {
  const names = { wall: new Map(), roof: new Map() }, named = (kind, c) => { const k = c.join(), m = names[kind]; if (!m.has(k)) m.set(k, m.size + 1); return parts.of(`houses: ${kind} ${m.get(k)}`, c); };
  for (const h of P.land.land().houses) {
    const s = h.s, c0 = h.c, foot = Math.max(0, P.land.heightAt(h.s, h.c)), { l, w, h: tall, ridge } = h, cs = Math.cos(h.a), sn = Math.sin(h.a), wash = P.WASHES[h.tone % P.WASHES.length];
    const at = (x, y, z) => { const along = x * cs - y * sn, across = x * sn + y * cs, o = F.at(s, c0, foot), v = F.way(s, along, across, z); return [o[0] + v[0], o[1] + v[1], o[2] + v[2]]; };
    const way = (x, y, z) => F.way(s, ...unit([x * cs - y * sn, x * sn + y * cs, z])), wall = named('wall', wash[Math.floor(h.seed * 7) % wash.length]), roof = named('roof', P.paint.roofOf(h));
    for (const g of [-1, 1]) {
      face(wall, [at(-l / 2, (g * w) / 2, -1.5), at(l / 2, (g * w) / 2, -1.5), at(l / 2, (g * w) / 2, tall), at(-l / 2, (g * w) / 2, tall)], way(0, g, 0));
      face(wall, [at((g * l) / 2, -w / 2, -1.5), at((g * l) / 2, w / 2, -1.5), at((g * l) / 2, w / 2, tall), at((g * l) / 2, -w / 2, tall)], way(g, 0, 0));
      if (ridge > 0) face(wall, [at((g * l) / 2, -w / 2, tall), at((g * l) / 2, w / 2, tall), at((g * l) / 2, 0, tall + ridge)], way(g, 0, 0));
      const L = l / 2 + 0.45, W = (w + 1.1) / 2, eaves = tall - (0.55 * ridge) / (0.5 * w), top = tall + ridge + (ridge > 0 ? 0 : 0.02);
      face(roof, [at(-L, g * W, eaves), at(L, g * W, eaves), at(L, 0, top), at(-L, 0, top)], way(0, g * ridge, w / 2));
    }
  }
}

// What there is one of: halls, glasshouses, bridges, jetties, the falls' channels. The page's shapes; what each is made of
// is its shader's, by the first number of aLook, and the colours here are what that shader comes to, by eye.
const MADE = [
  { name: 'stone', colour: [0.47, 0.44, 0.38], roughness: 0.9 }, { name: 'glasshouse', colour: [0.17, 0.23, 0.17], roughness: 0.15 },
  { name: 'timber', colour: [0.2, 0.145, 0.095], roughness: 0.8 }, { name: 'metalwork', colour: [0.6, 0.6, 0.58], roughness: 0.5, metallic: 0.5 },
];
function ones(P, tier, parts) {
  const O = new P.built.OneOffs(P.light(), P.OPEN_TIERS[tier], P.OPEN_TIERS[tier].level);
  for (const m of O.group.children) solid(m.geometry, (i) => MADE[Math.round(m.geometry.attributes.aLook.getX(i))], parts, true);
}
/** A geometry of the page's whose corners say what they are: its triangles into parts, fronts the way their normals point; both: seen from behind as well. */
function solid(g, look, parts, both = false) {
  const { position, normal } = g.attributes, seen = new Map(), corner = (m, i, k) => {
    const id = `${m.name}:${i}:${k}`;
    if (!seen.has(id)) seen.set(id, put(parts.of(m.name, m.colour, { ...m }), [position.getX(i), position.getY(i), position.getZ(i)], unit([normal.getX(i), normal.getY(i), normal.getZ(i)].map((v) => v * k))));
    return seen.get(id);
  };
  for (let t = 0; t < g.index.count; t += 3) {
    const v = [0, 1, 2].map((k) => g.index.getX(t + k)), m = look(v[0]);
    if (!m) continue;
    const p = parts.of(m.name, m.colour, { ...m }), [a, b, c] = v.map((i) => corner(m, i, 1)), A = p.position.slice(3 * a, 3 * a + 3), B = p.position.slice(3 * b, 3 * b + 3), C = p.position.slice(3 * c, 3 * c + 3);
    const w = cross(sub(B, A), sub(C, A));
    if (Math.hypot(...w) < 1e-9) continue;
    const front = dot(w, p.normal.slice(3 * a, 3 * a + 3)) >= 0;
    p.index.push(a, ...(front ? [b, c] : [c, b]));
    if (both) { const [x, y, z] = v.map((i) => corner(m, i, -1)); p.index.push(x, ...(front ? [z, y] : [y, z])); }
  }
}

// ---- the walls, the yokes and the deck ----

// The rim walls are the page's own mesh (ring-walls.js): blocks of one height and depth and another over the terraces, the plain
// wall behind them, the yokes across; what a face is, is the third number of its aAt, and its stone's colour is in aStone. The
// windows are its shader's: here each face has its stone, a little darkened for them.
const PART = { wall: 0, riser: 1, tread: 2, block: 4, yoke: 5, top: 6 };
const PLAIN = {
  [PART.riser]: { name: 'terrace walls', colour: [0.3, 0.31, 0.2] }, [PART.tread]: { name: 'terraces', colour: [0.1, 0.15, 0.05] },
  [PART.yoke]: { name: 'yokes', colour: [0.5, 0.5, 0.48], roughness: 0.6 }, [PART.top]: { name: 'wall roofs', colour: [0.3, 0.29, 0.26] },
};
const NO_MAPS = { colour: null, distance: null, detail: null };   // the land's, which only the page's shaders read

function walls(P, tier, parts, F) {
  const around = P.SETTINGS[tier].ring.around;
  const g = P.walls.wallMesh(P.light(), NO_MAPS, around, P.OPEN_TIERS[tier].level).geometry, { aAt, aStone } = g.attributes, step = 0.06;
  solid(g, (i) => {
    const part = Math.round(aAt.getZ(i));
    if (PLAIN[part]) return PLAIN[part];
    const c = [aStone.getX(i), aStone.getY(i), aStone.getZ(i)].map((v) => Math.max(step, Math.round(v / step) * step));   // stones near enough alike are one
    return { name: `wall ${c.map((v) => Math.round(v * 100)).join(' ')}`, colour: c.map((v) => v * 0.8) };
  }, parts);
  deck(P, tier, parts, F);
  shell(P, tier, parts);
}

// What the band shows to space: the hull, its two ends, and the walls' lips at the rim. In the open world the page draws them with shaders.
function shell(P, tier, parts) {
  const { HALF, rim, hull } = P.wall, { EDGE } = P.land, n = P.SETTINGS[tier].ring.around, at = (r, a, y) => [r * Math.sin(a), y, r * Math.cos(a)];
  const skin = parts.of('hull', [0.33, 0.35, 0.37], { roughness: 0.6, metallic: 0.3 }), ends = parts.of('end walls', [0.42, 0.43, 0.44], { roughness: 0.7, metallic: 0.2 });
  for (let i = 0; i < n; ++i) {
    const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI, m = (a + b) / 2, out = [Math.sin(m), 0, Math.cos(m)];
    face(skin, [at(hull, a, -HALF), at(hull, b, -HALF), at(hull, b, HALF), at(hull, a, HALF)], out);
    for (const side of [-1, 1]) {
      face(ends, [at(rim, a, side * HALF), at(rim, b, side * HALF), at(hull, b, side * HALF), at(hull, a, side * HALF)], [0, side, 0]);
      face(ends, [at(rim, a, side * EDGE), at(rim, b, side * EDGE), at(rim, b, side * HALF), at(rim, a, side * HALF)], out.map((v) => -v));
    }
  }
}

/** The flight deck by itself, for the roofed Ring's file. */
export function deckParts(P, tier) { const parts = new Parts(); deck(P, tier, parts, floorFrame(P.land.RF)); return parts.list(); }

function deck(P, tier, parts, F) {
  const { DECK_S0, DECK_S1, RF } = P.land, { HALF, rim } = P.wall, around = P.SETTINGS[tier].ring.around;
  // the flight deck and its sides: hangar doors 72 m wide and 30 tall, a window over each (the page's have a module of their own, ring-deck.js)
  const TALL = RF - rim, w = (DECK_S1 - DECK_S0) / 14, plate = { name: 'deck walls', colour: [0.33, 0.33, 0.32] }, door = { name: 'hangar doors', colour: [0.24, 0.255, 0.27], roughness: 0.6 }, glass = { name: 'deck windows', colour: [0.05, 0.06, 0.07], roughness: 0.12 };
  const upright = (y, s0, s1, h0, h1, look) => face(parts.of(look.name, look.colour, { ...look }), [F.at(s0, y, h0), F.at(s1, y, h0), F.at(s1, y, h1), F.at(s0, y, h1)], [0, y > 0 ? -1 : 1, 0]);
  const floor = parts.of('flight deck', [0.09, 0.09, 0.095], { roughness: 0.85 }), n = Math.max(24, Math.round(around / 4));
  for (let k = 0; k < n; ++k) {
    const s0 = DECK_S0 + (k / n) * (DECK_S1 - DECK_S0), s1 = DECK_S0 + ((k + 1) / n) * (DECK_S1 - DECK_S0);
    face(floor, [F.at(s0, -HALF, 0), F.at(s1, -HALF, 0), F.at(s1, HALF, 0), F.at(s0, HALF, 0)], F.way((s0 + s1) / 2, 0, 0, 1));
  }
  for (const [s, k] of [[DECK_S0, -1], [DECK_S1, 1]]) face(floor, [F.at(s, -HALF, 0), F.at(s, HALF, 0), F.at(s, HALF, -4), F.at(s, -HALF, -4)], F.way(s, k, 0, 0));
  for (const side of [-1, 1]) for (let k = 0; k < 14; ++k) {
    const s0 = DECK_S0 + k * w, s1 = s0 + w, mid = (s0 + s1) / 2, y = side * HALF;
    upright(y, s0, mid - 36, 0, TALL, plate);
    upright(y, mid + 36, s1, 0, TALL, plate);
    for (const [h0, h1, look] of [[0, 30, door], [30, 38, plate], [38, 42, glass], [42, TALL, plate]]) for (let m = 0; m < 4; ++m) upright(y, mid - 36 + 18 * m, mid - 18 + 18 * m, h0, h1, look);
  }
}

// ---- the trees ----

// Each kind in a few faces: how wide its crown is for its height, where it is widest, where it begins, and whether it comes to a
// point. The colours are the page's pictures' (ring-tree-paint.js), a mean of each kind's leaves.
const CROWN = {
  oak: { wide: 0.4, at: 0.55, from: 0.22, sides: 5 }, lime: { wide: 0.3, at: 0.5, from: 0.14, sides: 5 }, poplar: { wide: 0.12, at: 0.45, from: 0.06, sides: 4 }, pine: { wide: 0.26, at: 0.16, from: 0.1, sides: 4 },
  birch: { wide: 0.24, at: 0.55, from: 0.2, sides: 4 }, blossom: { wide: 0.42, at: 0.55, from: 0.28, sides: 5 }, willow: { wide: 0.45, at: 0.42, from: 0.12, sides: 5 }, shrub: { wide: 0.5, at: 0.3, from: 0, sides: 4 },
};
function leafColours(P) {
  const { colour, w } = P.paintTrees(32), side = 32, out = {};
  P.paint.SPECIES.forEach((name, row) => {
    const sum = [0, 0, 0];
    let n = 0;
    for (let j = 0; j < side; ++j) for (let i = 0; i < side; ++i) {
      const k = 4 * ((row * side + j) * w + i);
      if (colour[k + 3] > 128) { for (let c = 0; c < 3; ++c) { const v = colour[k + c] / 255; sum[c] += v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; } ++n; }
    }
    out[name] = sum.map((v) => v / n);
  });
  return out;
}
/** The first `most` of the page's trees, taken evenly round the band: within each of its cells they are in no order, so the first of each is a thinning of the wood. */
function thinned(P, planted, most) {
  const { STRIDE } = P.paint, share = Math.min(1, most / planted.count), out = [];
  for (let k = 0, owed = 0; k + 1 < planted.from.length; ++k) {
    owed += (planted.from[k + 1] - planted.from[k]) * share;
    const n = Math.min(planted.from[k + 1] - planted.from[k], Math.floor(owed));
    owed -= n;
    for (let i = planted.from[k]; i < planted.from[k] + n; ++i) out.push([...planted.data.subarray(i * STRIDE, (i + 1) * STRIDE)]);
  }
  return out;
}
function trees(P, planted, q, G, parts, F) {
  const colours = leafColours(P);
  for (const [s, c, g, tall, kind, u] of thinned(P, planted, q.trees)) {
    const name = P.paint.SPECIES[kind], w = CROWN[name], p = parts.of(`trees: ${name}`, colours[name], { roughness: 1 });
    const foot = Math.abs(c) < P.land.LAND ? G.height(s < P.land.DECK_S1 ? s + P.land.ROUND : s, c) : g, o = F.at(s, c, foot), at = (x, y, z) => { const v = F.way(s, x, y, z); return [o[0] + v[0], o[1] + v[1], o[2] + v[2]]; };
    const r = w.wide * tall * (0.85 + 0.3 * u), ring = Array.from({ length: w.sides }, (_, k) => { const a = (k / w.sides + u) * 2 * Math.PI; return [r * Math.cos(a), r * Math.sin(a)]; });
    const top = at(0, 0, tall), low = at(0, 0, w.from * tall), rise = (1 - w.at) * tall, drop = (w.at - w.from) * tall;
    ring.forEach(([x, y], k) => {
      const [x1, y1] = ring[(k + 1) % w.sides], a = at(x, y, w.at * tall), b = at(x1, y1, w.at * tall), mx = (x + x1) / 2, my = (y + y1) / 2, m = Math.hypot(mx, my) || 1;
      face(p, [a, b, top], F.way(s, ...unit([(mx / m) * rise, (my / m) * rise, m])));
      if (drop > 0) face(p, [a, b, low], F.way(s, ...unit([(mx / m) * drop, (my / m) * drop, -m])));
    });
  }
}

/** The open Ring as nodes for glb(). structure: what turns with it outside its band, from the page's Ring (export-shapes.mjs). */
export function openRing(P, tier, structure) {
  const q = LAND_TIERS[tier], F = floorFrame(P.land.RF), [w, h] = P.OPEN_TIERS[tier].map, parts = new Parts();
  const bare = new P.paint.LandMaps(w, h), whole = new P.paint.LandMaps(w, h).paint(), G = grid(P, q);
  bare.open();
  ground(P, q, G, bare, parts, F);
  ways(P, q, G, whole, parts, F);
  houses(P, parts, F);
  ones(P, tier, parts);
  walls(P, tier, parts, F);
  trees(P, P.paint.plant(whole, { spacing: P.OPEN_TIERS[tier].spacing }), q, G, parts, F);
  return [{ name: 'ring', parts: structure }, { name: 'land', parts: parts.list() }];
}

// ---- the maps and the lists ----

/** Sixteen bits of grey: what keeps a height. */
const bytes16 = (n, at) => { const b = Buffer.alloc(2 * n); for (let i = 0; i < n; ++i) b.writeUInt16BE(at(i), 2 * i); return b; };

/**
 * The land's maps and what stands on it, as files: { name: Buffer }. png(width, height, channels, bytes, depth) is
 * export-shapes.mjs's. A map is once round the band across its width, from s = 0, and from the -c wall to the +c one down
 * its height; land.json has every scale and the way from (s, c, h) to the Ring actor's own axes.
 */
export function landFiles(P, tier, png, [w, h] = P.OPEN_TIERS[tier].map) {
  const { DECK_S0, DECK_S1, EDGE, KINDS, RF, ROUND, WATER_M, wrapS } = P.land, { CODE, LandMaps, SPECIES, lamps, plant } = P.paint;
  const maps = new LandMaps(w, h).paint(), n = w * h, out = {}, F = floorFrame(RF), rows = (b, stride) => (i, k) => b[i * stride + k];
  let low = Infinity, high = -Infinity;
  for (let i = 0; i < n; ++i) { low = Math.min(low, maps.ground[i]); high = Math.max(high, maps.ground[i]); }
  const from = Math.floor(low) - 1, span = Math.ceil(high) + 1 - from, colour = maps.colourBytes(), distance = maps.distanceBytes(), detail = maps.detailBytes();
  out['height.png'] = png(w, h, 1, null, bytes16(n, (i) => Math.round(((maps.ground[i] - from) / span) * 65535)));
  out['colour.png'] = png(w, h, 3, rows(colour, 4));
  out['lamplight.png'] = png(w, h, 1, (i) => colour[4 * i + 3]);
  out['distance.png'] = png(w, h, 4, rows(distance, 4));
  out['detail.png'] = png(w, h, 4, rows(detail, 4));
  out['kinds.png'] = png(w, h, 1, (i) => maps.kind[i]);

  // a place in the Ring actor's axes, cm, and the turn of a thing that stands there, its Z toward the axis: the page's frame
  // with y and z changed over, which turns every turn about
  const place = (s, c, up, turn) => {
    const [x, y, z] = F.at(s, c, up), X = F.way(s, Math.cos(turn), Math.sin(turn), 0), Z = F.way(s, 0, 0, 1), swap = ([a, b, d]) => [a, d, b];
    const q = quaternion(swap(X), swap(Z));
    return [x * 100, z * 100, y * 100, ...q];
  };
  const table = (head, list) => Buffer.from(`${['Name', 'X', 'Y', 'Z', 'QX', 'QY', 'QZ', 'QW', ...head].join(',')}\n${list.map((r, i) => [i + 1, ...r.map((v) => (typeof v === 'number' ? +v.toFixed(Math.abs(v) <= 1 ? 6 : 2) : v))].join(',')).join('\n')}\n`);
  const planted = plant(maps, { spacing: P.OPEN_TIERS[tier].spacing }), all = [];
  for (let i = 0; i < planted.count; ++i) { const [s, c, g, tall, kind, u] = planted.data.subarray(6 * i, 6 * i + 6); all.push([...place(s, c, g, 2 * Math.PI * u), SPECIES[kind], tall]); }
  out['trees.csv'] = table(['Kind', 'Tall'], all);
  out['houses.csv'] = table(['Kind', 'Long', 'Wide', 'Tall', 'Ridge', 'Town'], P.land.land().houses.map((b) => [...place(b.s, b.c, Math.max(0, P.land.heightAt(b.s, b.c)), b.a), b.ridge > 0 ? 'gabled' : 'flat', b.l, b.w, b.h, b.ridge, b.tone]));
  out['lamps.csv'] = table(['Kind', 'Tall', 'Reach', 'Power'], lamps().map((l) => [...place(l.s, l.c, l.kind === 'bridge' ? 0 : Math.max(0, P.land.heightAt(wrapS(l.s), l.c)), 0), l.kind, l.h, l.reach, l.power]));
  const code = (c) => ({ from: c.from, span: c.span });
  out['land.json'] = Buffer.from(`${JSON.stringify({
    what: 'The open Ring\'s land, from the page\'s own plan of it (flight/orbit/web/src/ring-land.js). Made by flight/orbit/unreal/tools/export-shapes.mjs --land. MIT.',
    metres: { floor: RF, round: ROUND, edge: EDGE, land: P.land.LAND, water: WATER_M, deck: [DECK_S0, DECK_S1] },
    maps: {
      size: [w, h], u: 's / round, from 0; it goes on where it ended', v: '(c + edge) / (2 edge), from the -c wall at the top row to the +c wall',
      'height.png': { metres: { from, span }, of: 'the ground over the floor: from + span x value / 65535. Bare metres, not a colour: no sRGB' },
      'colour.png': { of: 'the ground with its ways and roofs, sRGB' },
      'lamplight.png': { of: 'how much of the lamps\' light falls there at night, 0 to 255' },
      'distance.png': { r: { of: 'm of water inside its shore, negative on land', ...code(CODE.water) }, g: { of: 'm of a way inside its edge', ...code(CODE.path) }, b: { of: 'm, the height of what stands there', ...code(CODE.top) }, a: { of: 'm, the ground', ...code(CODE.ground) }, read: 'from + span x value / 255. No sRGB' },
      'detail.png': { r: { of: 'the ground\'s slope along the band', ...code(CODE.slope) }, g: { of: 'and across it', ...code(CODE.slope) }, b: 'the way its rows run: 0 across the band, 255 along it, 128 no rows', a: 'how much of a wood it is' },
      'kinds.png': { kinds: KINDS, read: 'the value is the number of a kind: read it without filtering' },
    },
    lists: {
      'trees.csv': 'X Y Z: the foot, cm, in the Ring actor\'s axes; QX QY QZ QW: its turn, Z toward the axis; Kind; Tall, m',
      'houses.csv': 'the same; its X is its length; Long, Wide, Tall to the eaves, Ridge over them, m; Town: 0 the Landing, 1 the lake villages, 2 the farms, 3 the cabins, 4 the Round Town',
      'lamps.csv': 'the same; Tall, m; Reach, m of ground it lights; Power, 0 to 1',
    },
    place: 'a = s / floor, r = floor - h: X = 100 r sin a, Y = 100 r cos a, Z = 100 c, cm in the Ring actor\'s axes; up is (-sin a, -cos a, 0), spinward (cos a, -sin a, 0)',
  }, null, 1)}\n`);
  return out;
}

/** The turn that takes X to x and Z to z, x and z unit and square to each other, in axes where Y is Z cross X worked out in components (Unreal's). */
export function quaternion(x, z) {
  const y = cross(z, x), m = [[x[0], y[0], z[0]], [x[1], y[1], z[1]], [x[2], y[2], z[2]]], t = m[0][0] + m[1][1] + m[2][2];
  if (t > 0) { const s = 2 * Math.sqrt(t + 1); return [(m[2][1] - m[1][2]) / s, (m[0][2] - m[2][0]) / s, (m[1][0] - m[0][1]) / s, s / 4]; }
  const i = m[0][0] > m[1][1] && m[0][0] > m[2][2] ? 0 : m[1][1] > m[2][2] ? 1 : 2, j = (i + 1) % 3, k = (i + 2) % 3, s = 2 * Math.sqrt(1 + m[i][i] - m[j][j] - m[k][k]), q = [0, 0, 0, 0];
  q[i] = s / 4;
  q[j] = (m[j][i] + m[i][j]) / s;
  q[k] = (m[k][i] + m[i][k]) / s;
  q[3] = (m[k][j] - m[j][k]) / s;
  return q;
}
