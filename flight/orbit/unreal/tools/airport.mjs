#!/usr/bin/env node
// airport.mjs — the airport the flights begin at, KDFW, as files of its own, for a host that has an Earth but not this field on it: its seven
// runways with their paint and lights, its taxiways, its aprons, its five terminals and three towers, worked out by the same code the page draws
// it with (flight/web/src/airport-layout.js) and written as plain numbers. No browser, no three.js.
//
//     node flight/orbit/unreal/tools/airport.mjs --out <folder>
//
//   kdfw.json          the data itself, as it is in flight/web/data: each runway's two ends, the terminals' outlines, the towers, in degrees
//   kdfw-layout.json   all of it laid out: every place in metres east and north of the threshold end of 17C where the craft stands, and in degrees
//   kdfw-lights.csv    the lights, one to a line, for whoever would rather read a table
//   kdfw.glb           the same as a model, true to size: a mesh for each surface, a node for each terminal and each tower
//   flight/web/...     the page's own files that its split sources import, at the paths they import them from
//
// The numbers' sources are public domain (docs/provenance.md, 1f): OurAirports, the FAA's airport diagram and its circulars on markings and
// lights. Heights of buildings and the taxiways are this project's own estimates. Not for navigation. MIT.

import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), flightWeb = join(here, '..', '..', '..', 'web');
const { FAA, GLIDE, layoutBuildings, layoutRunway, runwayExtent, runwayFrame, validateAirport } = await import(join(flightWeb, 'src', 'airport-layout.js'));
const { origin } = await import(join(flightWeb, 'src', 'scene-math.js'));

export const START = { lat: 32.91569901, lon: -97.02600098, headingDeg: 180.3 };   // where a flight begins: 17C (core/scene.cpp, web/src/main.js)
const D = Math.PI / 180, r3 = (v) => Math.round(v * 1000) / 1000, r8 = (v) => Math.round(v * 1e8) / 1e8;
// The files the page's own sources import from flight/web, with what those import in turn.
export const BORROWED = ['data/kdfw.json', 'src/airport-layout.js', 'src/airport.js', 'src/atmosphere.js', 'src/haze.js', 'src/lights.js', 'src/scene-math.js'];

// ---- as numbers -------------------------------------------------------------------------------------------------

/** The whole field laid out: places [east, north], m from START on the level there; heights m over the field. */
export function airport() {
  const raw = JSON.parse(readFileSync(join(flightWeb, 'data', 'kdfw.json'), 'utf8')), a = validateAirport(raw), o = origin(START.lat, START.lon);
  const degrees = (e, n) => [r8(o.lat + n / o.mPerDegLat), r8(o.lon + e / o.mPerDegLon)];
  const runways = a.runways.map((rw) => {
    const f = runwayFrame(o, rw), h = f.headingDeg * D, way = [Math.sin(h), Math.cos(h)], right = [Math.cos(h), -Math.sin(h)];
    const at = (x, z) => [r3(f.x + right[0] * x - way[0] * z), r3(-f.z + right[1] * x - way[1] * z)];   // the runway's own frame: x to the right, -z the way one lands on its first end
    const turn = (v) => v && [r3(right[0] * v[0] - way[0] * v[2]), r3(right[1] * v[0] - way[1] * v[2]), r3(v[1])];
    const lay = layoutRunway(rw, a.arrivals, a.taxiwaySide[rw.ends[0].id] || 1), { start, end, half, thresholds } = runwayExtent(rw), surfaces = {};
    for (const r of lay.rects) (surfaces[r.kind] ||= []).push([at(r.x0, r.z0), at(r.x1, r.z0), at(r.x1, r.z1), at(r.x0, r.z1)]);
    const lights = lay.lights.map((l) => ({ at: [...at(l.x, l.z), r3(l.y)], colour: l.colour && l.colour.map(r3), ...(l.back ? { back: l.back.map(r3) } : {}), ...(l.axis ? { faces: turn(l.axis) } : {}), size: l.size, ...(l.flash ? { flash: l.flash } : {}) }));
    return {
      ids: rw.ends.map((e) => e.id), length_m: r3(rw.lengthM), width_m: r3(rw.widthM),
      ends: rw.ends.map((e, k) => {
        const threshold = at(0, thresholds[k]), pavement = at(0, k ? end : start);
        return { id: e.id, lands_heading_deg: e.headingDeg, elevation_m: r3(e.elevationFt * 0.3048), displaced_m: r3(e.displacedM), threshold, threshold_lat_lon: degrees(...threshold), pavement_end: pavement, pavement_end_lat_lon: degrees(...pavement), arrivals: a.arrivals.has(e.id) };
      }),
      corners: [at(-half, start), at(half, start), at(half, end), at(-half, end)],
      numbers: lay.designators.map((d) => ({ text: d.text, at: at(0, d.z), height_m: d.len, up_heading_deg: r3((rw.ends[0].headingDeg + (d.turn ? 180 : 0)) % 360) })),
      surfaces, boxes: lay.boxes.map((b) => ({ at: [...at(b.cx, b.cz), r3(b.cy)], size_m: [r3(b.w), r3(b.d), r3(b.h)], heading_deg: rw.ends[0].headingDeg })), lights,
      papi: lay.papi.map((l) => ({ end: l.end, unit: l.unit, at: [...at(l.x, l.z), r3(l.y)], white_above_deg: l.angle, faces: turn(l.axis) })),
    };
  });
  const b = layoutBuildings(a, o), en = ([x, z]) => [r3(x), r3(-z)];
  return {
    what: 'Dallas/Fort Worth International (KDFW), laid out by the page\'s own code. Places are [east, north] or [east, north, up], metres from `origin` on the level plane that touches the Earth there, the field at 0; `_lat_lon` are degrees, WGS 84.',
    not_for: 'navigation',
    origin: { ...START, what: 'where the craft stands on 17C as a flight begins', field_elevation_m: r3(raw.elevationFt * 0.3048), metres_per_degree: { latitude: o.mPerDegLat, longitude: o.mPerDegLon }, to_degrees: 'latitude = origin.lat + north / metres_per_degree.latitude; longitude = origin.lon + east / metres_per_degree.longitude' },
    on_a_globe: 'The plane is flat and the Earth is not: 2 km from the origin the ground is 0.3 m under it, at 5 km 2 m. Drape the field on the terrain, or lower each point by (east^2 + north^2) / 12742000.',
    unreal: 'centimetres, left-handed, Z up. With X north and Y east: X = 100 north, Y = 100 east, Z = 100 up; a heading is a yaw as it stands. kdfw.glb is x east, y up, z south, metres.',
    heights_of_surfaces_m: 'paint lies on the pavement: draw asphalt, then shoulder and taxiway, rubber, and white and yellow last, a few centimetres apart or as decals',
    real: { runways: raw.sources.runways, buildings: raw.sources.buildings }, estimated: { building_heights: raw.sources.heights, taxiways: raw.sources.taxiways },
    lights: 'colour and back are linear RGB; `faces` is the way the light shines (none: all round), `colour` seen from ahead of it, `back` from behind; `flash` is [every so many seconds, after so many, lit for this share of them]; `size` counts the page\'s own dots on the screen',
    numbers: 'painted on the runways: `at` is the middle of their near edge for who lands there; the letter stands first and the number 3 m beyond it, each `height_m` tall',
    markings_by: 'FAA AC 150/5340-1 and 150/5340-30', glide_path_deg: GLIDE.deg, threshold_crossing_m: r3(GLIDE.tchFt * 0.3048), papi_angles_deg: FAA.lights.papi.anglesDeg,
    runways,
    terminals: b.terminals.map((t) => ({ name: t.name, height_m: t.height, outline: t.points.map(en) })),
    ramps: b.ramps.map((ring) => ring.map(en)),
    spine: b.spine && { from: en([b.spine.x0, b.spine.z0]), to: en([b.spine.x1, b.spine.z1]), width_m: 32 },
    towers: b.towers.map((t) => ({ name: t.name, at: en([t.x, t.z]), lat_lon: degrees(t.x, -t.z), shaft_height_m: t.height, top_m: r3(t.height + 8.2) })),
  };
}

// ---- as a model -------------------------------------------------------------------------------------------------

// A ring of [x, y] as triangles, by cutting ears; whichever way it goes round.
export function triangles(ring) {
  const p = ring.filter((q, i) => { const w = ring[(i + 1) % ring.length]; return Math.hypot(q[0] - w[0], q[1] - w[1]) > 1e-6; });
  const area = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let whole = 0;
  p.forEach((q, i) => { const w = p[(i + 1) % p.length]; whole += q[0] * w[1] - w[0] * q[1]; });
  if (whole < 0) p.reverse();
  const left = p.map((_, i) => i), out = [];
  for (let guard = 0; left.length > 3 && guard < 1e5; guard++) {
    let cut = -1, best = -Infinity;
    for (let i = 0; i < left.length; i++) {
      const [a, b, c] = [left[(i + left.length - 1) % left.length], left[i], left[(i + 1) % left.length]].map((k) => p[k]), s = area(a, b, c);
      if (s <= 1e-9) { if (Math.abs(s) <= 1e-9 && cut < 0) { cut = i; best = -1; } continue; }
      if (left.some((k) => { const q = p[k]; return q !== a && q !== b && q !== c && area(a, b, q) >= 0 && area(b, c, q) >= 0 && area(c, a, q) >= 0; })) continue;
      const fat = s / (Math.hypot(c[0] - a[0], c[1] - a[1]) + Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1])) ** 2;
      if (fat > best) { best = fat; cut = i; }
    }
    if (cut < 0) throw new Error('an outline that crosses itself');
    const n = left.length, t = [left[(cut + n - 1) % n], left[cut], left[(cut + 1) % n]].map((k) => p[k]);
    if (Math.abs(area(...t)) > 1e-9) out.push(t);
    left.splice(cut, 1);
  }
  out.push(left.map((k) => p[k]));
  return { flat: out, ring: p };
}

// The runway's figures as strokes, on a field one wide and two high: [x, y] pairs to be made as wide as the paint is.
const FIGURES = { 0: [[0, 0, 1, 0, 1, 2, 0, 2, 0, 0]], 1: [[0.5, 0, 0.5, 2]], 2: [[0, 2, 1, 2, 1, 1, 0, 1, 0, 0, 1, 0]], 3: [[0, 2, 1, 2, 1, 0, 0, 0], [0.2, 1, 1, 1]], 5: [[1, 2, 0, 2, 0, 1, 1, 1, 1, 0, 0, 0]], 6: [[1, 2, 0, 2, 0, 0, 1, 0, 1, 1, 0, 1]], 7: [[0, 2, 1, 2, 0.4, 0]], 8: [[0, 0, 1, 0, 1, 2, 0, 2, 0, 0], [0, 1, 1, 1]],
  L: [[0, 2, 0, 0, 1, 0]], R: [[0, 0, 0, 2, 1, 2, 1, 1, 0, 1], [0.35, 1, 1, 0]], C: [[1, 2, 0, 2, 0, 0, 1, 0]] };

/** The field as triangles: { name: { material, at: [[e, n, u] * 3 ...] } }. */
export function model(A) {
  const parts = {}, put = (name, material, ...tris) => { (parts[name] ||= { material, at: [] }).at.push(...tris); };
  const HIGH = { asphalt: 0.10, shoulder: 0.08, taxiway: 0.10, rubber: 0.12, white: 0.15, yellow: 0.15, apron: 0.06 };
  const quad = (name, q, u) => { const [a, b, c, d] = q.map((p) => [...p, u]), up = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0; put(name, name, ...(up ? [[a, b, c], [a, c, d]] : [[a, c, b], [a, d, c]])); };
  const wall = (name, material, a, b, u0, u1) => put(name, material, [[...a, u0], [...b, u0], [...b, u1]], [[...a, u0], [...b, u1], [...a, u1]]);
  for (const rw of A.runways) {
    for (const [kind, quads] of Object.entries(rw.surfaces)) for (const q of quads) quad(kind, q, HIGH[kind] ?? 0.1);
    for (const d of rw.numbers) {   // each figure a stroke of paint 0.9 m wide, d.height_m high, side by side
      const h = d.up_heading_deg * D, up = [Math.sin(h), Math.cos(h)], right = [Math.cos(h), -Math.sin(h)], tall = d.height_m, wide = tall / 3, lines = /^\d+/.exec(d.text)[0], letter = d.text.slice(lines.length);
      const figure = (c, x0, y0) => { for (const s of FIGURES[c] || []) for (let i = 0; i + 3 < s.length; i += 2) {
        const p = [x0 + s[i] * wide, y0 + (s[i + 1] / 2) * tall], q = [x0 + s[i + 2] * wide, y0 + (s[i + 3] / 2) * tall], l = Math.hypot(q[0] - p[0], q[1] - p[1]), w = 0.75, t = [((q[0] - p[0]) / l) * w, ((q[1] - p[1]) / l) * w], n = [-t[1], t[0]];
        quad('white', [[p[0] - t[0] - n[0], p[1] - t[1] - n[1]], [q[0] + t[0] - n[0], q[1] + t[1] - n[1]], [q[0] + t[0] + n[0], q[1] + t[1] + n[1]], [p[0] - t[0] + n[0], p[1] - t[1] + n[1]]].map(([x, y]) => [d.at[0] + right[0] * x + up[0] * y, d.at[1] + right[1] * x + up[1] * y]), HIGH.white);
      } };
      // as who lands there reads it from the near edge on: the letter that tells the parallel ones apart, and beyond it the number
      const row = (text, y0) => { const step = wide * 1.55, x0 = -(text.length * wide + (text.length - 1) * (step - wide)) / 2; [...text].forEach((c, i) => figure(c, x0 + i * step, y0)); };
      if (letter) row(letter, 0);
      row(lines, letter ? tall + 3 : 0);
    }
    for (const b of rw.boxes) box(put, 'fixtures', b);
  }
  for (const ring of A.ramps) for (const t of triangles(ring).flat) put('apron', 'apron', t.map((p) => [...p, HIGH.apron]));
  if (A.spine) { const { from: a, to: b } = A.spine; quad('asphalt', [[a[0] - 16, a[1]], [a[0] + 16, a[1]], [b[0] + 16, b[1]], [b[0] - 16, b[1]]], HIGH.asphalt); }
  for (const t of A.terminals) {
    const name = `terminal_${t.name}`, { flat, ring } = triangles(t.outline);
    for (const f of flat) put(name, 'concrete', f.map((p) => [...p, t.height_m]));
    ring.forEach((p, i) => wall(name, 'concrete', p, ring[(i + 1) % ring.length], 0, t.height_m));
  }
  for (const t of A.towers) {
    const name = `tower_${t.name}`, h = t.shaft_height_m, N = 12, at = (r, k) => [t.at[0] + r * Math.cos((2 * Math.PI * k) / N), t.at[1] + r * Math.sin((2 * Math.PI * k) / N)];
    const drum = (material, r0, u0, r1, u1) => { for (let k = 0; k < N; k++) { const a = [...at(r0, k), u0], b = [...at(r0, k + 1), u0], c = [...at(r1, k + 1), u1], d = [...at(r1, k), u1]; put(`${name}_${material}`, material, [a, b, c], [a, c, d]); } };
    const lid = (material, r, u) => { for (let k = 0; k < N; k++) put(`${name}_${material}`, material, [[...t.at, u], [...at(r, k), u], [...at(r, k + 1), u]]); };
    drum('concrete', 7, 0, 5, h); drum('glass', 7.5, h, 10, h + 7); drum('concrete', 11, h + 7, 11, h + 8.2); lid('concrete', 11, h + 8.2);
  }
  return parts;
}
function box(put, name, { at, size_m: [w, l, h], heading_deg }) {
  const a = heading_deg * D, way = [Math.sin(a), Math.cos(a)], right = [Math.cos(a), -Math.sin(a)];
  const p = (x, y, z) => [at[0] + right[0] * x * w / 2 + way[0] * y * l / 2, at[1] + right[1] * x * w / 2 + way[1] * y * l / 2, at[2] + z * h / 2];
  for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) for (const s of [-1, 1]) {
    const k = 3 - i - j, c = (u, v) => { const q = [0, 0, 0]; q[i] = u; q[j] = v; q[k] = s; return p(...q); }, q = [c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)];
    if (s < 0) q.reverse();
    put(name, 'fixtures', [q[0], q[1], q[2]], [q[0], q[2], q[3]]);
  }
}

const PAINT = { asphalt: [0.10, 0.10, 0.105, 0.95], taxiway: [0.235, 0.235, 0.225, 0.95], shoulder: [0.07, 0.07, 0.072, 0.97], rubber: [0.028, 0.028, 0.03, 0.9], white: [0.78, 0.78, 0.76, 0.7], yellow: [0.80, 0.52, 0.02, 0.7], apron: [0.28, 0.28, 0.265, 0.95], concrete: [0.42, 0.405, 0.37, 0.85], glass: [0.03, 0.05, 0.06, 0.08], fixtures: [0.05, 0.05, 0.05, 0.7] };

/** Triangles as a glTF 2.0 file: x east, y up, z south, metres; flat normals; a node for each part. */
export function glb(parts) {
  const names = Object.keys(parts), kinds = [...new Set(names.map((n) => parts[n].material))], chunks = [], views = [], accessors = [];
  let bytes = 0;
  const add = (array, type, more) => { const b = Buffer.from(array.buffer, array.byteOffset, array.byteLength); views.push({ buffer: 0, byteOffset: bytes, byteLength: b.length, target: 34962 }); chunks.push(b); bytes += b.length; accessors.push({ bufferView: views.length - 1, componentType: 5126, count: array.length / (type === 'VEC3' ? 3 : 2), type, ...more }); return accessors.length - 1; };
  const meshes = names.map((name) => {
    const { material, at } = parts[name], p = new Float32Array(9 * at.length), n = new Float32Array(9 * at.length), uv = new Float32Array(6 * at.length), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    at.forEach((t, i) => {
      const q = t.map(([e, no, u]) => [e, u, -no]), a = q[1].map((v, k) => v - q[0][k]), b = q[2].map((v, k) => v - q[0][k]), c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...c) || 1;
      q.forEach((v, j) => v.forEach((x, k) => { p[9 * i + 3 * j + k] = x; n[9 * i + 3 * j + k] = c[k] / l; }));
      const side = Math.abs(c[1] / l) < 0.7;   // ten metres of ground or of wall to each turn of a texture
      t.forEach(([e, no, u], j) => { uv[6 * i + 2 * j] = (side ? (Math.abs(c[0]) > Math.abs(c[2]) ? no : e) : e) / 10; uv[6 * i + 2 * j + 1] = (side ? u : no) / 10; });
    });
    for (let i = 0; i < p.length; i++) { lo[i % 3] = Math.min(lo[i % 3], p[i]); hi[i % 3] = Math.max(hi[i % 3], p[i]); }
    return { name, primitives: [{ attributes: { POSITION: add(p, 'VEC3', { min: lo, max: hi }), NORMAL: add(n, 'VEC3'), TEXCOORD_0: add(uv, 'VEC2') }, material: kinds.indexOf(material) }] };
  });
  const json = {
    asset: { version: '2.0', generator: 'runway-to-ring airport.mjs' }, scene: 0, scenes: [{ name: 'KDFW', nodes: names.map((_, i) => i) }], nodes: names.map((name, mesh) => ({ name, mesh })), meshes,
    materials: kinds.map((name) => ({ name, pbrMetallicRoughness: { baseColorFactor: [...PAINT[name].slice(0, 3), 1], metallicFactor: 0, roughnessFactor: PAINT[name][3] } })), accessors, bufferViews: views, buffers: [{ byteLength: bytes }],
  };
  const pad = (b, fill) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, fill)]), j = pad(Buffer.from(JSON.stringify(json)), 0x20), bin = pad(Buffer.concat(chunks), 0), head = Buffer.alloc(12), hj = Buffer.alloc(8), hb = Buffer.alloc(8);
  head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + j.length + bin.length, 8);
  hj.writeUInt32LE(j.length, 0); hj.write('JSON', 4); hb.writeUInt32LE(bin.length, 0); hb.write('BIN\0', 4);
  return Buffer.concat([head, hj, j, hb, bin]);
}

/** Everything into a folder; what was written. */
export function write(out) {
  const A = airport(), parts = model(A), file = glb(parts);
  mkdirSync(out, { recursive: true });
  cpSync(join(flightWeb, 'data', 'kdfw.json'), join(out, 'kdfw.json'));
  writeFileSync(join(out, 'kdfw-layout.json'), `${JSON.stringify(A)}\n`);
  writeFileSync(join(out, 'kdfw.glb'), file);
  const lamps = A.runways.flatMap((rw) => rw.lights.map((l) => [rw.ids.join('/'), ...l.at, ...(l.colour || ['', '', '']), ...(l.back || ['', '', '']), ...(l.faces || ['', '', '']), l.size, ...(l.flash || ['', '', ''])].join(',')));
  writeFileSync(join(out, 'kdfw-lights.csv'), `runway,east_m,north_m,up_m,red,green,blue,back_red,back_green,back_blue,faces_east,faces_north,faces_up,size,flash_every_s,flash_after_s,flash_lit_share\n${lamps.join('\n')}\n`);
  for (const f of BORROWED) { const to = join(out, 'flight', 'web', f); mkdirSync(dirname(to), { recursive: true }); cpSync(join(flightWeb, f), to); }
  return { runways: A.runways.length, terminals: A.terminals.length, towers: A.towers.length, lights: lamps.length, triangles: Object.values(parts).reduce((s, p) => s + p.at.length, 0), nodes: Object.keys(parts).length, bytes: file.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--out');
  if (i < 0) { console.error('node airport.mjs --out <folder>'); process.exit(2); }
  console.log(write(resolve(process.argv[i + 1])));
}
