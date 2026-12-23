// The open Ring's land painted from its plan (ring-land.js) into three maps the land's shader reads, and the trees
// planted on it. Distances rather than edges are what most of a map holds: a shore or a path kept as the metres to
// it stays sharp between two samples 4 m apart, where a painted edge would be a smear. No three.js here. MIT.
//
//   colour     r g b the ground's colour (sRGB), a the lamplight that falls on it at night
//   distance   r metres of water inside its shore, g metres of path inside its edge, b the height of what stands
//              there (for the shadows it throws), a the height of the ground
//   detail     r g the ground's slope along the band and across it, b the way its rows run, a its woods
//
// Each map is w samples round the band by h across it, from -EDGE to EDGE.

import { rng } from './paint.js';
import {
  Column, DECK_S0, DECK_S1, EDGE, KIND, LAND, Layer, ROUND, STEP_M, STEP_W, TOP_M, WALL_LANE, WATER_M, along, bridgeRise, civicTall,
  heightAt, land, local, noise, reachAt, resample, smooth, toSegment, waterAt, woodTall, wrapS,
} from './ring-land.js';

// How the maps hold a length: value = (byte / 255) * span + from.
export const CODE = {
  water: { from: -30, span: 60 }, path: { from: -12, span: 24 }, top: { from: 0, span: 25.5 }, ground: { from: -4, span: 20 }, slope: { from: -0.5, span: 1 },
};
const enc = (code, v) => { const x = ((v - code.from) / code.span) * 255; return x < 0 ? 0 : x > 255 ? 255 : Math.round(x); };

// ---- colours, linear ----------------------------------------------------------------------------

const C = {
  meadow: [0.105, 0.175, 0.04], hay: [0.215, 0.21, 0.075], lawn: [0.08, 0.175, 0.038], flowers: [0.24, 0.21, 0.13],
  wood: [0.05, 0.1, 0.027], pine: [0.03, 0.066, 0.03], birch: [0.1, 0.145, 0.04], heather: [0.15, 0.085, 0.135], bracken: [0.15, 0.115, 0.05],
  soil: [0.13, 0.088, 0.055], sand: [0.5, 0.43, 0.3], reed: [0.15, 0.17, 0.06],
  gravel: [0.42, 0.365, 0.28], paving: [0.34, 0.315, 0.275], quay: [0.47, 0.44, 0.385], earth: [0.27, 0.21, 0.14], setts: [0.26, 0.24, 0.22],
  deep: [0.006, 0.05, 0.062], shoal: [0.04, 0.135, 0.115],
  wheat: [0.42, 0.315, 0.12], barley: [0.36, 0.32, 0.16], green: [0.085, 0.19, 0.04], ploughed: [0.125, 0.083, 0.053], rape: [0.5, 0.43, 0.035], lavender: [0.17, 0.115, 0.3],
  pasture: [0.095, 0.175, 0.045], orchard: [0.075, 0.14, 0.035], vines: [0.12, 0.13, 0.05],
};
const BEDS = [[0.42, 0.035, 0.04], [0.52, 0.4, 0.03], [0.55, 0.5, 0.47], [0.24, 0.05, 0.3], [0.5, 0.17, 0.26], [0.09, 0.13, 0.4], [0.5, 0.17, 0.03]];
// Roofs, a family to each town, so that a town is known from above by its colour: the Landing's clay, the lake
// villages' slate, the farms' warm mixed tiles and turf, the cabins' turf, the Round Town's copper and slate.
export const ROOFS = [
  [[0.34, 0.12, 0.062], [0.28, 0.1, 0.058], [0.39, 0.165, 0.085], [0.3, 0.13, 0.08]],
  [[0.1, 0.115, 0.135], [0.13, 0.145, 0.165], [0.085, 0.1, 0.12], [0.3, 0.13, 0.08]],
  [[0.31, 0.15, 0.085], [0.26, 0.17, 0.1], [0.13, 0.17, 0.065], [0.35, 0.17, 0.09]],
  [[0.12, 0.165, 0.06], [0.14, 0.12, 0.09], [0.1, 0.14, 0.055], [0.15, 0.17, 0.08]],
  [[0.13, 0.27, 0.225], [0.115, 0.135, 0.155], [0.165, 0.31, 0.255], [0.1, 0.115, 0.135]],
];
export const roofOf = (h) => ROOFS[h.tone][Math.floor(h.seed * 3.999)];

const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// The colour of the open ground at a column's c, of its kind; v1, v2 slow and quick noise, 0 to 1.
function groundColour(kind, col, c, water, v1, v2) {
  switch (kind) {
    case KIND.water: return mix(C.shoal, C.deep, smooth(1, 13, water));
    case KIND.wood: return mix(mix(C.wood, C.birch, smooth(0.62, 0.8, v1) * 0.8), C.pine, col.reach === 4 ? smooth(0.6, 0.35, v1) : smooth(0.35, 0.2, v1));
    case KIND.beach: return mix(C.sand, C.reed, smooth(0.5, 0.75, v2));
    case KIND.heath: return mix(mix(C.heather, C.bracken, smooth(0.4, 0.7, v2)), C.meadow, smooth(0.6, 0.85, v1) * 0.7);
    case KIND.park: return mix(C.lawn, C.meadow, v1 * 0.6);
    case KIND.garden: return BEDS[Math.round(col.parcel.seed * 7) % 7];
    case KIND.orchard: return mix(C.orchard, C.hay, v1 * 0.25);
    case KIND.field: { const p = col.parcel, k = C[p.crop]; return mix(k, mix(k, C.hay, 0.5), v1 * 0.5 + p.seed * 0.3); }
    case KIND.town: return mix(mix(C.lawn, C.orchard, smooth(0.35, 0.7, v2)), C.hay, 0.18 * v1);   // gardens; the streets and the houses are laid on them
    case KIND.sport: return gameColour(col.game, col.s, c);
    case KIND.terrace: return C.wood;
    default: return mix(mix(C.meadow, C.hay, smooth(0.42, 0.8, v1)), C.flowers, smooth(0.62, 0.8, v2) * 0.45);
  }
}

function gameColour(g, s, c) {   // seen from afar, or under the sheet that has the lines (ring-games.js): lawn at its edge
  const [x, y] = local(g, s, c, g.turn), r = Math.hypot(x, y), round = g.type === 'maze' || g.type === 'rose' || g.type === 'bowl';
  if (round ? r > g.a - 4 : Math.abs(x) > g.a - 3 || Math.abs(y) > g.b - 3) return C.lawn;
  switch (g.type) {
    case 'pitch': return Math.floor((x + 200) / 8.6) % 2 ? [0.075, 0.18, 0.04] : [0.1, 0.215, 0.05];
    case 'track': { const d = Math.hypot(Math.max(0, Math.abs(x) - 42), y); return d > 36.5 && d < 46 ? [0.4, 0.13, 0.075] : d <= 36.5 ? [0.09, 0.2, 0.045] : C.lawn; }
    case 'courts': return Math.abs(((x + 76) % 38) - 19) < 13 && Math.abs(((y + 57) % 19) - 9.5) < 7 ? [0.05, 0.16, 0.24] : [0.06, 0.15, 0.1];
    case 'dial': return [0.45, 0.42, 0.37];
    case 'maze': return Math.abs((r % 6) - 3) < 1.5 && r > 5 ? C.wood : C.gravel;
    case 'rose': { const k = Math.floor((Math.atan2(y, x) / (2 * Math.PI) + 1) * 14), q = Math.floor(r / 13); return Math.abs((r % 13) - 6.5) > 5 || r < 21 ? C.gravel : BEDS[(k * 3 + q * 2) % 7]; }
    default: return x < 0 ? (Math.floor(r / 5) % 2 ? C.lawn : C.quay) : C.gravel;   // the bowl: seats in rows about a stage
  }
}

// ---- the painting -------------------------------------------------------------------------------

export class LandMaps {
  constructor(w, h) {
    Object.assign(this, { w, h, ds: ROUND / w, dc: (2 * EDGE) / h });
    const n = w * h;
    this.kind = new Uint8Array(n);
    this.water = new Float32Array(n);
    this.path = new Float32Array(n).fill(-99);
    this.ground = new Float32Array(n);
    this.top = new Float32Array(n);
    this.colour = new Float32Array(n * 3);
    this.lamp = new Float32Array(n);
    this.rows = new Float32Array(n);       // -1 rows across the band, 1 along it
    this.wood = new Float32Array(n);
  }

  s(i) { return (i + 0.5) * this.ds; }
  c(j) { return (j + 0.5) * this.dc - EDGE; }
  // the sample a place falls in
  index(s, c) {
    const i = Math.min(this.w - 1, Math.floor(wrapS(s) / this.ds)), j = Math.max(0, Math.min(this.h - 1, Math.floor((c + EDGE) / this.dc)));
    return j * this.w + i;
  }
  // every sample whose middle may be within m of the box: f(index, s, c)
  each(s0, s1, c0, c1, m, f) {
    const { w, h, ds, dc } = this;
    const i0 = Math.floor((s0 - m) / ds), i1 = Math.ceil((s1 + m) / ds), j0 = Math.max(0, Math.floor((c0 - m + EDGE) / dc)), j1 = Math.min(h - 1, Math.ceil((c1 + m + EDGE) / dc));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = ((i % w) + w) % w; f(j * w + x, (x + 0.5) * ds, (j + 0.5) * dc - EDGE); }
  }

  paint() {
    this.open();
    this.build();
    return this;
  }

  // The open ground, a column of samples at a time.
  open() {
    const { w, h, colour } = this, col = new Column(), slow = new Layer(240, 71), quick = new Layer(26, 72), fine = new Layer(9, 73);
    for (let i = 0; i < w; i++) {
      const s = this.s(i);
      col.set(s);
      slow.set(s);
      quick.set(s);
      fine.set(s);
      for (let j = 0; j < h; j++) {
        const c = this.c(j), k = j * w + i;
        if (col.deck) { this.kind[k] = KIND.deck; colour[k * 3] = colour[k * 3 + 1] = colour[k * 3 + 2] = 0.09; this.water[k] = -30; continue; }
        const water = col.water(c), kind = col.ground(c, water), g = col.height(c, water), v1 = slow.at(c), v2 = quick.at(c), v3 = fine.at(c);
        this.kind[k] = kind;
        this.water[k] = water;
        this.ground[k] = g;
        let ink = groundColour(kind, col, c, water, v1, v2), shade = 0.8 + 0.22 * v2 + 0.18 * v3;
        let top = Math.max(g, WATER_M);
        if (kind === KIND.water) shade = 1;
        else if (kind === KIND.wood) { this.wood[k] = 1; top = g + col.tall(c) * (0.72 + 0.28 * v3); shade = 0.62 + 0.7 * v3; }
        else if (kind === KIND.orchard) { this.wood[k] = 0.45; top = g + 3; }
        const p = col.parcel;
        if (p && p.crop !== 'flowers') {
          if (p.crop !== 'pasture') this.rows[k] = p.across ? -0.8 : 0.8;
          // hedges round a farm's parcels, and a strip of grass inside them
          if (col.edge < 2.4) { ink = C.wood; shade = 0.7 + 0.5 * v3; top = g + 2.2; this.wood[k] = 0.5; this.rows[k] = 0; } else if (col.edge < 4.6) ink = mix(ink, C.meadow, 0.6);
        } else if (p) this.rows[k] = 1;
        if (water > -7 && (col.inTheatre(c) || col.inRound(c))) this.rows[k] = 1;   // a quay: deep at once, and stone (ring-ground.js)
        this.top[k] = top;
        colour[k * 3] = ink[0] * shade; colour[k * 3 + 1] = ink[1] * shade; colour[k * 3 + 2] = ink[2] * shade;
      }
    }
  }

  // What is built on it: ways, houses, bridges, lamps.
  build() {
    const L = land(), texel = Math.min(this.ds, this.dc), { colour } = this;
    const tint = { walk: C.gravel, lane: C.gravel, street: C.paving, quay: C.quay, trail: C.earth, tram: C.setts };
    const lay = (k, col, a) => { for (let q = 0; q < 3; q++) colour[k * 3 + q] += (col[q] - colour[k * 3 + q]) * a; };
    // a way narrower than the samples are apart would come out as a row of dashes: none is kept narrower than this
    const least = texel * 0.56;
    for (const p of L.paths) {
      const col = tint[p.kind], half = Math.max(p.half, least);
      for (let q = 0; q + 1 < p.pts.length; q++) {
        const a = p.pts[q], b = p.pts[q + 1], g = { s0: a[0], c0: a[1], s1: b[0], c1: b[1] };
        this.each(Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1]), half + 10, (k, s, c) => {
          const d = half - toSegment(g, s, c);
          if (d <= this.path[k]) return;
          const was = Math.min(1, Math.max(0, 0.5 + this.path[k] / texel)), now = Math.min(1, Math.max(0, 0.5 + d / texel));
          this.path[k] = d;
          if (now > was && this.kind[k] !== KIND.deck && (this.water[k] < 0 || p.kind === 'street' || p.kind === 'quay')) {
            if (this.water[k] < 0.5) lay(k, col, now);
            if (d > 0) { this.wood[k] = 0; this.top[k] = Math.max(this.ground[k], WATER_M); this.rows[k] = p.kind === 'street' || p.kind === 'quay' || p.kind === 'tram' ? 1 : p.kind === 'walk' || p.kind === 'lane' ? 0 : -1; }   // on a way: how paved it is
          }
        });
      }
    }
    for (const b of [...L.bridges, ...L.piers]) {
      const rise = b.span ? bridgeRise(b) : 0.5;
      this.each(Math.min(b.s0, b.s1), Math.max(b.s0, b.s1), Math.min(b.c0, b.c1), Math.max(b.c0, b.c1), b.half + 2, (k, s, c) => {
        const d = b.half - toSegment(b, s, c), a = Math.min(1, Math.max(0, 0.5 + d / texel));
        if (a <= 0) return;
        lay(k, b.span ? C.quay : C.earth, a);
        this.top[k] = Math.max(this.top[k], rise * a);
      });
    }
    // a garden's green round each house, then the house: its roof, as tall as it is
    for (const h of L.houses) {
      const m = Math.hypot(h.l, h.w) / 2, roof = roofOf(h), g = Math.max(0, heightAt(h.s, h.c));
      this.each(h.s - m, h.s + m, h.c - m, h.c + m, 2, (k, s, c) => {
        const [x, y] = local(h, s, c), d = Math.min(h.l / 2 - Math.abs(x), h.w / 2 - Math.abs(y)), a = Math.min(1, Math.max(0, 0.5 + d / texel));
        if (a <= 0) return;
        lay(k, roof, a);
        if (a > 0.4) { this.top[k] = g + h.h + h.ridge * 0.55; this.kind[k] = KIND.house; this.wood[k] = 0; this.path[k] = Math.min(this.path[k], -1); this.rows[k] = 0; }
      });
      // its windows' light on the ground about it
      this.each(h.s - m, h.s + m, h.c - m, h.c + m, 7, (k, s, c) => { const [x, y] = local(h, s, c), d = Math.hypot(Math.max(0, Math.abs(x) - h.l / 2), Math.max(0, Math.abs(y) - h.w / 2)); if (d > 0 && d < 9) this.lamp[k] = Math.max(this.lamp[k], 0.3 * (1 - d / 9)); });
    }
    for (const h of L.civic) {
      const m = h.r || Math.hypot(h.l || 2, h.w || 2) / 2, tall = Math.max(0, heightAt(h.s, h.c)) + civicTall(h);
      this.each(h.s - m, h.s + m, h.c - m, h.c + m, 1, (k, s, c) => {
        const [x, y] = local(h, s, c), d = h.r ? h.r - Math.hypot(x, y) : Math.min((h.l || 2) / 2 - Math.abs(x), (h.w || 2) / 2 - Math.abs(y));
        if (d < 0) return;
        if (h.type === 'clock') return;   // a bar in the air: its shadow is the dial's own (ring-games.js)
        lay(k, h.type === 'hall' ? [0.5, 0.47, 0.41] : [0.2, 0.27, 0.25], 1);
        this.top[k] = Math.max(this.top[k], tall * (h.r ? Math.sqrt(Math.max(0.1, 1 - (Math.hypot(x, y) / h.r) ** 2)) : 1));
        this.kind[k] = KIND.house;
        this.lamp[k] = 0.65;
        this.wood[k] = 0;
      });
    }
    for (const l of lamps()) {   // the pool of light under each lamp
      this.each(l.s, l.s, l.c, l.c, l.reach, (k, s, c) => {
        const d = Math.hypot(along(s, l.s), c - l.c) / l.reach;
        if (d < 1) this.lamp[k] = Math.min(1, this.lamp[k] + l.power * (1 - d) * (1 - d));
      });
    }
  }

  colourBytes() {
    const n = this.w * this.h, out = new Uint8Array(n * 4), srgb = new Uint8Array(4097);
    for (let i = 0; i <= 4096; i++) { const v = i / 4096; srgb[i] = Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)); }
    const e = (v) => srgb[v <= 0 ? 0 : v >= 1 ? 4096 : Math.round(v * 4096)];
    for (let k = 0; k < n; k++) {
      out[k * 4] = e(this.colour[k * 3]);
      out[k * 4 + 1] = e(this.colour[k * 3 + 1]);
      out[k * 4 + 2] = e(this.colour[k * 3 + 2]);
      out[k * 4 + 3] = Math.round(255 * Math.min(1, this.lamp[k]));
    }
    return out;
  }

  distanceBytes() {
    const n = this.w * this.h, out = new Uint8Array(n * 4);
    for (let k = 0; k < n; k++) {
      out[k * 4] = enc(CODE.water, this.water[k]);
      out[k * 4 + 1] = enc(CODE.path, this.path[k]);
      out[k * 4 + 2] = enc(CODE.top, Math.max(0, this.top[k]));
      out[k * 4 + 3] = enc(CODE.ground, this.ground[k]);
    }
    return out;
  }

  detailBytes() {
    const { w, h, ds, dc, ground } = this, out = new Uint8Array(w * h * 4);
    for (let j = 0; j < h; j++) {
      const up = Math.min(h - 1, j + 1) * w, dn = Math.max(0, j - 1) * w, row = j * w;
      for (let i = 0; i < w; i++) {
        const k = row + i, r = row + ((i + 1) % w), l = row + ((i - 1 + w) % w), wet = this.water[k] > 0;
        out[k * 4] = enc(CODE.slope, wet ? 0 : (ground[r] - ground[l]) / (2 * ds));
        out[k * 4 + 1] = enc(CODE.slope, wet ? 0 : (ground[up + i] - ground[dn + i]) / (2 * dc));
        out[k * 4 + 2] = Math.round(127.5 + 127.5 * this.rows[k]);
        out[k * 4 + 3] = Math.round(255 * this.wood[k]);
      }
    }
    return out;
  }
}

// ---- lamps and trees ----------------------------------------------------------------------------

// The lamps along the ways: { s, c, h, power, reach (m of ground it lights), warm }.
let lampList = null;
export function lamps() {
  if (lampList) return lampList;
  const L = land(), out = [];
  for (const p of L.paths) {
    if (!p.lamps) continue;
    const pts = resample(p.pts, 4), every = Math.max(1, Math.round(p.lamps / 4)), broad = p.kind === 'quay' || p.kind === 'street';
    for (let i = Math.floor(every / 2), side = 1; i < pts.length; i += every, side = -side) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const m = side * (p.half + 0.6), s = pts[i][0] - ((b[1] - a[1]) / l) * m, c = pts[i][1] + ((b[0] - a[0]) / l) * m;
      if (s > DECK_S0 && s < DECK_S1) continue;
      if (waterAt(wrapS(s), c) > 0) continue;
      out.push({ s: wrapS(s), c, h: broad ? 5 : 3.4, power: broad ? 0.75 : 0.5, reach: broad ? 19 : 13, kind: p.kind });
    }
  }
  for (const b of [...L.bridges]) for (const f of [0.12, 0.5, 0.88]) for (const g of [-1, 1]) {
    const dx = b.s1 - b.s0, dy = b.c1 - b.c0, l = Math.hypot(dx, dy);
    out.push({ s: wrapS(b.s0 + dx * f - (dy / l) * g * b.half), c: b.c0 + dy * f + (dx / l) * g * b.half, h: bridgeRise(b) + 3, power: 0.4, reach: 12, kind: 'bridge' });
  }
  lampList = out;
  return out;
}

export const SPECIES = ['oak', 'lime', 'poplar', 'pine', 'birch', 'blossom', 'willow', 'shrub'];
export const TREE = Object.fromEntries(SPECIES.map((k, i) => [k, i]));

// The trees, planted by the maps' own samples: a list of numbers, STRIDE to a tree, in order round the band, and
// `from`, where each CELL metres of it starts. Within a cell they are in no order, so the first part of a cell is
// a thinning of the whole. spacing: m between trees in a wood.
export const STRIDE = 6;   // s, c, the ground's height, its own height, its species, a number 0..1 of its own
export const CELL = 64;
export function plant(maps, { spacing = 9 } = {}) {
  const r = rng(90210), cells = Math.ceil(ROUND / CELL), bins = Array.from({ length: cells }, () => []);
  const L = land();
  const add = (s, c, tall, kind) => {
    s = Math.fround(wrapS(s));   // as it will be kept, so that it is counted in the cell it is kept in
    const k = maps.index(s, c), g = Math.max(0, maps.ground[k]);
    const h = Math.min(tall, TOP_M - 0.5 - g);
    bins[Math.min(cells - 1, Math.floor(s / CELL))].push([s, c, g, h, kind, r()]);
  };
  // whether a tree may stand at (s, c): on dry open ground, clear of ways and houses
  const free = (s, c, m) => { const k = maps.index(s, c); return maps.water[k] < -1.5 && (maps.water[k] < -9 || waterAt(wrapS(s), c) < -1.5) && maps.path[k] < -m && maps.kind[k] !== KIND.house && maps.kind[k] !== KIND.deck && maps.kind[k] !== KIND.sport; };
  // the woods, the parks' clumps, single trees in the meadows and the gardens
  const across = Math.floor((2 * LAND) / spacing), round = Math.floor(ROUND / spacing);
  for (let i = 0; i < round; i++) for (let j = 0; j < across; j++) {
    const s = (i + 0.15 + 0.7 * r()) * spacing, c = -LAND + (j + 0.15 + 0.7 * r()) * spacing, k = maps.index(s, c), kind = maps.kind[k], u = r();
    if (s > DECK_S0 - 40 && s < DECK_S1 + 40) continue;
    const reach = reachAt(s), slow = noise(s, c, 240, 71);
    if (kind === KIND.wood) {
      if (!free(s, c, 2.5)) continue;
      const pine = reach === 4 ? slow < 0.47 : slow < 0.28, birch = slow > 0.7;
      add(s, c, (woodTall(s, c) + 1) * (0.72 + 0.36 * r()), pine ? TREE.pine : birch ? TREE.birch : u < 0.62 ? TREE.oak : TREE.lime);
    } else if (kind === KIND.park) {
      const clump = noise(s, c, 78, 81);
      if ((clump > 0.66 ? u < 0.55 : u < 0.03) && free(s, c, 3)) add(s, c, 8 + 6 * r(), clump > 0.8 ? TREE.birch : r() < 0.5 ? TREE.lime : TREE.oak);
    } else if (kind === KIND.meadow || kind === KIND.heath) {
      const low = s > DECK_S1 && s < DECK_S1 + 1500 && Math.abs(c) < 190;
      if (!low && u < (kind === KIND.heath ? 0.025 : 0.035) && free(s, c, 3)) add(s, c, 6 + 6 * r(), kind === KIND.heath ? (r() < 0.6 ? TREE.pine : TREE.birch) : r() < 0.7 ? TREE.oak : TREE.birch);
      else if (!low && maps.water[k] > -16 && u < 0.2 && free(s, c, 2)) add(s, c, 6 + 4 * r(), TREE.willow);
    } else if (kind === KIND.town) {
      if (u < 0.17 && free(s, c, 1.5)) add(s, c, 4.5 + 4.5 * r(), r() < 0.25 ? TREE.blossom : r() < 0.5 ? TREE.lime : TREE.oak);
    } else if (kind === KIND.beach && u < 0.12 && free(s, c, 2)) add(s, c, 5 + 4 * r(), TREE.willow);
  }
  // the avenues, and the lanes' own trees
  for (const p of L.paths) {
    const every = p.trees || (p.bare ? 0 : p.kind === 'lane' ? 34 : p.kind === 'walk' ? 40 : 0);
    if (!every) continue;
    const pts = resample(p.pts, 1.5), n = Math.max(1, Math.round(every / 1.5)), kind = p.trees ? (p.kind === 'quay' ? TREE.lime : TREE.poplar) : TREE.oak;
    for (let i = Math.floor(n / 2); i < pts.length; i += n) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      for (const side of [-1, 1]) {
        if (!p.trees && r() < 0.45) continue;
        const m = side * (p.half + 1.7), s = pts[i][0] - ((b[1] - a[1]) / l) * m, c = pts[i][1] + ((b[0] - a[0]) / l) * m, k = maps.index(s, c);
        if (s > DECK_S0 - 20 && s < DECK_S1 + 20) continue;
        if (waterAt(wrapS(s), c) > -1 || maps.kind[k] === KIND.house || maps.kind[k] === KIND.sport || maps.path[k] > 0.4 || Math.abs(c) > LAND - 4) continue;
        add(s, c, p.trees ? (p.kind === 'quay' ? 9 : 10) + r() * 1.5 : 7 + 5 * r(), kind);
      }
    }
  }
  // the orchards, in rows; hedgerow trees and hedges round the parcels
  for (const p of L.parcels) {
    if (p.crop === 'flowers') continue;
    const mid = (p.s0 + p.s1) / 2, lo = Math.abs(L.walkAt(mid, p.side)) + 8, wide = WALL_LANE - 8 - lo;
    if (p.crop === 'orchard') {
      const bloom = p.seed < 0.55;
      for (let s = p.s0 + 6; s < p.s1 - 4; s += 7.6) {
        const a = Math.abs(L.walkAt(s, p.side)) + 8, d = WALL_LANE - 8 - a;
        for (let c = a + p.v0 * d + 6; c < a + p.v1 * d - 4; c += 7) if (free(s, p.side * c, 1.5) && r() < 0.95) add(s + (r() - 0.5) * 0.7, p.side * (c + (r() - 0.5) * 0.7), 3.8 + r() * 0.9, bloom ? TREE.blossom : TREE.shrub);
      }
    }
    const hedge = (s, c) => { if (free(s, c, 0.8)) add(s, c, r() < 0.1 ? 7 + 4 * r() : 1.9 + r() * 1.1, r() < 0.1 ? TREE.oak : TREE.shrub); };
    for (let v = p.v0; v < p.v1; v += 3.4 / wide) hedge(p.s0 + 1, p.side * (lo + v * wide));
    for (let s = p.s0; s < p.s1; s += 3.4) hedge(s, p.side * (Math.abs(L.walkAt(s, p.side)) + 8 + p.v1 * (WALL_LANE - 16 - Math.abs(L.walkAt(s, p.side))) - 1));
  }
  // the terraces along the walls' feet: small trees on the first two, shrubs and hanging green on the last
  for (const side of [-1, 1]) for (let t = 0; t < 3; t++) {
    const every = t === 2 ? 5.5 : 9.5, h = STEP_M * (t + 1);
    for (let at = r() * every; at < ROUND; at += every * (0.75 + 0.5 * r())) {
      const s = Math.fround(at);
      if (s > DECK_S0 - 8 && s < DECK_S1 + 8) continue;
      if (L.falls.some((f) => f.side === side && Math.abs(along(s, f.s)) < f.w)) continue;
      const c = side * (LAND + t * STEP_W + 3.2 + r() * 4), cell = Math.min(cells - 1, Math.floor(s / CELL));
      bins[cell].push([s, c, h, t === 2 ? 0.9 : t === 1 ? 4 + 3 * r() : 5 + 5 * r(), t === 2 ? TREE.shrub : r() < 0.4 ? TREE.poplar : r() < 0.5 ? TREE.blossom : TREE.lime, r()]);
    }
  }
  let n = 0;
  for (const b of bins) n += b.length;
  const data = new Float32Array(n * STRIDE), from = new Uint32Array(cells + 1);
  let k = 0;
  bins.forEach((b, i) => {
    from[i] = k;
    for (let j = b.length - 1; j > 0; j--) { const q = Math.floor(r() * (j + 1)), t = b[j]; b[j] = b[q]; b[q] = t; }   // in no order
    for (const t of b) { data.set(t, k * STRIDE); k++; }
  });
  from[cells] = k;
  return { data, from, count: n };
}
