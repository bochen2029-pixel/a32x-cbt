// Makes data/earth.js, the numbers the globe's land is painted from, out of public-domain data (docs/provenance.md,
// 1h, "The Earth"): heights and shallow seas from NOAA's ETOPO 2022, and from NASA's MODIS, by way of its GIBS map
// service, the land's cover (the IGBP's classes), its greenness at the year's best (NDVI) and the tone of its bare
// ground. No picture is kept: each map becomes a coarse grid of small numbers, packed by src/earth-pack.js, and
// the page paints the colours itself (src/earth-map.js). MIT.
//
//   node tools/earth.mjs <folder>
//
// The folder holds, as downloaded:
//   ETOPO_2022_v1_60s_N90W180_surface.tif   https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/60s/60s_surface_elev_gtif/
//   igbp_W.png, igbp_E.png                  GIBS WMS, MODIS_Combined_L3_IGBP_Land_Cover_Type_Annual, 2020-01-01, 4096 x 4096 each,
//                                           west and east halves (BBOX=-180,-90,0,90 and 0,-90,180,90)
//   ndvi_01.png ... ndvi_12.png             the same, MODIS_Terra_L3_NDVI_Monthly, 2021, the whole globe at 2048 x 1024
//   bm.png                                  the same, BlueMarble_NextGeneration, 2004-08-01, 2048 x 1024: read only for how
//                                           light and how red bare ground is
//   MODIS_IGBP_Land_Cover_Type.xml, MODIS_NDVI.xml     https://gibs.earthdata.nasa.gov/colormaps/v1.3/: what each colour stands for
// where GIBS WMS is https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1
// &SRS=EPSG:4326&FORMAT=image/png&TRANSPARENT=true&LAYERS=...&BBOX=...&WIDTH=...&HEIGHT=...&TIME=...

import { createHash } from 'node:crypto';
import { closeSync, openSync, readFileSync, readSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { pack, sumOf } from '../src/earth-pack.js';

const here = dirname(fileURLToPath(import.meta.url));
const dir = process.argv[2];
if (!dir) {
  console.error('earth.mjs needs the folder of downloads: node tools/earth.mjs <folder>');
  process.exit(2);
}
const sources = [];
const read = (name) => {
  const raw = readFileSync(join(dir, name));
  sources.push(`${name} ${raw.length} bytes, SHA-256 ${createHash('sha256').update(raw).digest('hex')}`);
  return raw;
};

// ---- the files' formats, as much of each as these files use --------------------------------------------------

function png(raw) {   // 8 bits a channel, not interlaced -> { w, h, n, data }
  let at = 8, w = 0, h = 0, n = 0, palette = null, clear = null;
  const parts = [];
  while (at < raw.length) {
    const len = raw.readUInt32BE(at), type = raw.toString('latin1', at + 4, at + 8), body = raw.subarray(at + 8, at + 8 + len);
    if (type === 'IHDR') {
      w = body.readUInt32BE(0); h = body.readUInt32BE(4);
      if (body[8] !== 8 || body[12] !== 0) throw new Error('png: 8 bits a channel and no interlace, please');
      n = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[body[9]];
    } else if (type === 'PLTE') palette = body; else if (type === 'tRNS') clear = body; else if (type === 'IDAT') parts.push(body);
    at += 12 + len;
  }
  const z = inflateSync(Buffer.concat(parts)), data = new Uint8Array(w * h * n), row = w * n;
  for (let y = 0; y < h; y++) {
    const f = z[y * (row + 1)], from = y * (row + 1) + 1, to = y * row;
    for (let i = 0; i < row; i++) {
      const a = i >= n ? data[to + i - n] : 0, b = y ? data[to + i - row] : 0, c = i >= n && y ? data[to + i - row - n] : 0;
      let p = 0;
      if (f === 1) p = a; else if (f === 2) p = b; else if (f === 3) p = (a + b) >> 1;
      else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      data[to + i] = z[from + i] + p;
    }
  }
  if (!palette) return { w, h, n, data };
  const out = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) { const k = data[i]; out.set([palette[k * 3], palette[k * 3 + 1], palette[k * 3 + 2], clear && k < clear.length ? clear[k] : 255], i * 4); }
  return { w, h, n: 4, data: out };
}

// The heights, averaged straight down to W by H cells as the file's tiles go by: 32-bit floats, deflated, with the
// floating-point predictor (TIFF 6.0 and its Technical Note 3), little-endian.
function heights(path, W, H) {
  const fd = openSync(path, 'r'), get = (at, len) => { const b = Buffer.alloc(len); readSync(fd, b, 0, len, at); return b; };
  const head = get(0, 8);
  if (head.toString('latin1', 0, 2) !== 'II' || head.readUInt16LE(2) !== 42) throw new Error('the heights are not a little-endian TIFF');
  const at = head.readUInt32LE(4), count = get(at, 2).readUInt16LE(0), dirBytes = get(at + 2, count * 12), tag = {};
  for (let i = 0; i < count; i++) {
    const e = dirBytes.subarray(i * 12, i * 12 + 12), type = e.readUInt16LE(2), n = e.readUInt32LE(4), size = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 12: 8 }[type] || 1;
    const body = size * n <= 4 ? e.subarray(8, 12) : get(e.readUInt32LE(8), size * n), out = [];
    for (let k = 0; k < n; k++) out.push(type === 3 ? body.readUInt16LE(k * 2) : type === 4 ? body.readUInt32LE(k * 4) : body[k]);
    tag[e.readUInt16LE(0)] = out;
  }
  const w = tag[256][0], h = tag[257][0], tiled = Boolean(tag[322]);
  const tw = tiled ? tag[322][0] : w, th = tiled ? tag[323][0] : tag[278][0], offs = tag[tiled ? 324 : 273], lens = tag[tiled ? 325 : 279];
  if (tag[258][0] !== 32 || ![8, 32946].includes(tag[259][0])) throw new Error(`the heights: ${tag[258][0]} bits, compression ${tag[259][0]}, which this does not read`);
  const predictor = tag[317] ? tag[317][0] : 1;
  const sum = new Float64Array(W * H), n = new Uint32Array(W * H), across = Math.ceil(w / tw);
  offs.forEach((o, k) => {
    const raw = inflateSync(get(o, lens[k])), x0 = (k % across) * tw, y0 = Math.floor(k / across) * th, rows = raw.length / (tw * 4);
    const line = Buffer.alloc(tw * 4);
    for (let y = 0; y < rows && y0 + y < h; y++) {
      const r = raw.subarray(y * tw * 4, (y + 1) * tw * 4);
      if (predictor === 3) {   // bytes differenced along the row, the most significant bytes of every number first
        for (let i = 1; i < r.length; i++) r[i] = (r[i] + r[i - 1]) & 255;
        for (let x = 0; x < tw; x++) for (let b = 0; b < 4; b++) line[x * 4 + b] = r[(3 - b) * tw + x];
      } else if (predictor === 1) r.copy(line);
      else throw new Error(`the heights: predictor ${predictor}`);
      const Y = Math.floor(((y0 + y + 0.5) * H) / h);
      for (let x = 0; x < tw && x0 + x < w; x++) {
        const v = line.readFloatLE(x * 4), i = Y * W + Math.floor(((x0 + x + 0.5) * W) / w);
        sum[i] += v; n[i]++;
      }
    }
  });
  closeSync(fd);
  return Float32Array.from(sum, (s, i) => s / n[i]);
}

// What each colour of a GIBS colour map stands for.
function colours(xml, value) {
  const out = new Map();
  for (const m of xml.matchAll(/<ColorMapEntry ([^>]*)\/>/g)) {
    const [r, g, b] = m[1].match(/rgb="(\d+),(\d+),(\d+)"/).slice(1).map(Number), v = value(m[1]);
    if (v !== null) out.set((r << 16) | (g << 8) | b, v);
  }
  return out;
}

// ---- the heights: under 16, how shallow the sea is (0 deeper than 200 m, 15 the shore); from 16, the land's -----
const LEVELS = 128, SHORE = 15, TOP = 8000;
const GW = 1440, GH = 720, KW = 2048, KH = 1024, SW = 480, SH = 240;
console.log('the heights…');
const ETOPO = 'ETOPO_2022_v1_60s_N90W180_surface.tif';
const height = heights(join(dir, ETOPO), GW, GH);
{
  const hash = createHash('sha256'), fd = openSync(join(dir, ETOPO), 'r'), b = Buffer.alloc(1 << 24);
  let n = 0, all = 0;
  while ((n = readSync(fd, b, 0, b.length, null)) > 0) { hash.update(b.subarray(0, n)); all += n; }
  closeSync(fd);
  sources.push(`${ETOPO} ${all} bytes, SHA-256 ${hash.digest('hex')}`);
}

// ---- the land's cover --------------------------------------------------------------------------------------
// The IGBP's seventeen classes, gathered into the page's kinds (src/earth-map.js, KINDS): 0 water; 1 needle forest;
// 2 broad evergreen; 3 broadleaf and mixed; 4 shrub; 5 savanna; 6 grass; 7 wetland; 8 crops; 9 town; 10 crops among
// woods; 11 ice; 12 bare.
const KIND_OF = [0, 1, 2, 3, 3, 3, 4, 4, 5, 5, 6, 7, 8, 9, 10, 11, 12, 0];
console.log('the cover…');
const cover = colours(read('MODIS_IGBP_Land_Cover_Type.xml').toString('utf8'), (e) => { const v = /sourceValue="([^"]*)"/.exec(e); return v ? Number(v[1].split(',').pop()) : 255; });
const share = Array.from({ length: 13 }, () => new Float32Array(KW * KH));
for (const [half, name] of ['igbp_W.png', 'igbp_E.png'].entries()) {
  const im = png(read(name)), k = (im.w * 2) / KW;
  for (let y = 0; y < im.h; y++) {
    for (let x = 0; x < im.w; x++) {
      const i = (y * im.w + x) * im.n, c = cover.get((im.data[i] << 16) | (im.data[i + 1] << 8) | im.data[i + 2]);
      if (c === undefined) throw new Error(`${name}: a colour the map does not name at ${x}, ${y}`);
      share[c > 17 ? 0 : KIND_OF[c]][Math.floor(y / k) * KW + Math.floor((x + half * im.w) / k)] += 1 / (k * k);
    }
  }
}
const kinds = new Uint8Array(KW * KH);
for (let i = 0; i < kinds.length; i++) {
  let best = 0, most = 0, land = 0;
  for (let k = 1; k < 13; k++) { const s = share[k][i]; land += s; if (s > most) { most = s; best = k; } }
  kinds[i] = land < 0.25 ? 0 : share[9][i] > 0.16 ? 9 : best;   // a town shows where it takes a sixth of a cell
}
const kindAt = (x, y, W, H) => kinds[Math.min(KH - 1, Math.floor(((y + 0.5) * KH) / H)) * KW + Math.floor(((x + 0.5) * KW) / W)];

const relief = new Uint8Array(GW * GH);
for (let y = 0; y < GH; y++) {
  for (let x = 0; x < GW; x++) {
    const h = height[y * GW + x], n = LEVELS - 2 - SHORE;
    if (h <= 0) { relief[y * GW + x] = Math.round(SHORE * (1 - Math.sqrt(Math.min(200, -h) / 200))); continue; }
    const s = Math.sqrt(Math.min(TOP, h) / TOP) * n;   // even steps of the root: 0.5 m at the shore, 140 m on the peaks
    relief[y * GW + x] = SHORE + 1 + (kindAt(x, y, GW, GH) === 11 ? Math.round(s / 4) * 4 : Math.round(s));   // coarser over the ice, which is smooth
  }
}

// ---- how green it gets ----------------------------------------------------------------------------------------
console.log('the greenness…');
const ndvi = colours(read('MODIS_NDVI.xml').toString('utf8'), (e) => {
  const v = /[ ]value="[[(]([-\d.]+),([-\d.]+)/.exec(e);
  return v && !/transparent="true"/.test(e) ? (Number(v[1]) + Number(v[2])) / 2 : null;
});
let best = null, NW = 0, NH = 0;
for (let m = 1; m <= 12; m++) {
  const im = png(read(`ndvi_${String(m).padStart(2, '0')}.png`));
  if (!best) { NW = im.w; NH = im.h; best = new Float32Array(NW * NH).fill(-1); }
  for (let i = 0; i < NW * NH; i++) {
    const j = i * im.n, v = ndvi.get((im.data[j] << 16) | (im.data[j + 1] << 8) | im.data[j + 2]);
    if (v !== undefined && (im.n < 4 || im.data[j + 3] > 0) && v > best[i]) best[i] = v;
  }
}
const GREEN = 16, MOST = 0.92, green = new Uint8Array(GW * GH);
for (let y = 0; y < GH; y++) {
  for (let x = 0; x < GW; x++) {   // the mean of what the coarser cell covers
    let s = 0, n = 0;
    for (let v = Math.floor((y * NH) / GH); v < Math.max(Math.floor((y * NH) / GH) + 1, Math.ceil(((y + 1) * NH) / GH)); v++) {
      for (let u = Math.floor((x * NW) / GW); u < Math.max(Math.floor((x * NW) / GW) + 1, Math.ceil(((x + 1) * NW) / GW)); u++) { const g = best[v * NW + u]; if (g >= 0) { s += g; n++; } }
    }
    green[y * GW + x] = n ? Math.min(GREEN - 1, Math.round((Math.min(MOST, s / n) / MOST) * (GREEN - 1))) : 0;
  }
}

// ---- the tone of bare ground -----------------------------------------------------------------------------------
// Where the ground is bare or nearly (bare, shrub, or little green in the best month), how light it is and how red
// and how blue against its green; elsewhere spread from the nearest bare ground, for soil shows through everywhere.
console.log('the bare ground…');
const bm = png(read('bm.png')), linear = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
let tone = [0, 1, 2, 3].map(() => new Float32Array(SW * SH));   // red, green, blue, weight
for (let y = 0; y < bm.h; y++) {
  for (let x = 0; x < bm.w; x++) {
    const i = y * bm.w + x, k = kindAt(x, y, bm.w, bm.h), g = best[i];
    if (!(k === 12 || (k === 4 && g < 0.4) || ((k === 5 || k === 6) && g >= 0 && g < 0.28))) continue;
    const to = Math.floor((y * SH) / bm.h) * SW + Math.floor((x * SW) / bm.w);
    for (let c = 0; c < 3; c++) tone[c][to] += linear(bm.data[i * bm.n + c]);
    tone[3][to]++;
  }
}
for (let r = 1; r <= 64; r *= 2) {   // spread wider and wider into what has none yet
  const next = tone.map((t) => t.slice());
  for (let y = 0; y < SH; y++) {
    for (let x = 0; x < SW; x++) {
      const i = y * SW + x;
      if (tone[3][i] > 0) continue;
      const s = [0, 0, 0, 0];
      for (const [dx, dy] of [[-r, 0], [r, 0], [0, -r], [0, r], [-r, -r], [r, r], [-r, r], [r, -r]]) {
        const v = y + dy;
        if (v < 0 || v >= SH) continue;
        const j = v * SW + (((x + dx) % SW) + SW) % SW;
        if (tone[3][j] > 0) for (let c = 0; c < 4; c++) s[c] += tone[c][j] / tone[3][j];
      }
      if (s[3] > 0) for (let c = 0; c < 4; c++) next[c][i] = s[c] / s[3];
    }
  }
  tone = next;
}
const soilL = new Uint8Array(SW * SH), soilR = new Uint8Array(SW * SH), soilB = new Uint8Array(SW * SH);
const NL = 24, NC = 12;
for (let i = 0; i < SW * SH; i++) {
  const w = tone[3][i] || 1, [r, g, b] = [tone[0][i] / w || 0.2, tone[1][i] / w || 0.15, tone[2][i] / w || 0.09];
  soilL[i] = Math.min(NL - 1, Math.round(Math.sqrt(Math.min(0.6, g) / 0.6) * (NL - 1)));
  soilR[i] = Math.min(NC - 1, Math.max(0, Math.round((Math.log2(r / g) / 2) * (NC - 1))));          // red over green, 1 to 4
  soilB[i] = Math.min(NC - 1, Math.max(0, Math.round(((b / g - 0.1) / 0.8) * (NC - 1))));           // blue over green, 0.1 to 0.9
}

// ---- written ---------------------------------------------------------------------------------------------------
const grids = [
  ['RELIEF', relief, GW, GH, LEVELS, false, `heights: 0 the sea deeper than 200 m, to ${SHORE} at the shore; then the land's, ${SHORE + 1} + ${LEVELS - 2 - SHORE} sqrt(h / ${TOP} m)`],
  ['COVER', kinds, KW, KH, 13, true, 'the land\'s cover, by kind (src/earth-map.js, KINDS)'],
  ['GREEN', green, GW, GH, GREEN, false, `greenness (NDVI) in the year's best month, in ${GREEN - 1}ths of ${MOST}`],
  ['SOIL_LIGHT', soilL, SW, SH, NL, false, `bare ground's green reflectance: 0.6 (n / ${NL - 1})^2`],
  ['SOIL_RED', soilR, SW, SH, NC, false, `its red over its green: 2^(2 n / ${NC - 1})`],
  ['SOIL_BLUE', soilB, SW, SH, NC, false, `its blue over its green: 0.1 + 0.8 n / ${NC - 1}`],
];
let text = '// The land the globe is painted from: NOAA\'s ETOPO 2022 heights and NASA\'s MODIS land cover, greenness and the\n'
  + '// tone of bare ground (public domain), as coarse grids of small numbers, row by row from the north pole and the\n'
  + '// date line, packed by tools/earth.mjs with src/earth-pack.js; docs/provenance.md, 1h, "The Earth". sum: a check\n'
  + '// on each grid once unpacked. Generated: do not edit.\n' + sources.map((s) => `// ${s}\n`).join('');
for (const [name, v, w, h, levels, isKinds, note] of grids) {
  const data = pack(v, w, h, levels, isKinds);
  text += `// ${note}\nexport const ${name} = { w: ${w}, h: ${h}, levels: ${levels}, kinds: ${isKinds}, sum: ${sumOf(v)}, data: '${data}' };\n`;
  console.log(`${name.padEnd(11)} ${w} x ${h}, ${levels} levels: ${(data.length / 1024).toFixed(0)} KB`);
}
writeFileSync(join(here, '..', 'data', 'earth.js'), text);
console.log(`data/earth.js: ${(text.length / 1024).toFixed(0)} KB`);
