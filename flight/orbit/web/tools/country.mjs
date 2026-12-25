// Makes data/country.js, the real lines the country round the start is drawn on, out of Natural Earth's 1:10m
// lakes, rivers, roads and urban areas (public domain; docs/provenance.md, 1h, "The Earth"): whatever comes within
// 300 km of KDFW, simplified (Douglas and Peucker) and kept as thousandths of a degree from the start in 16-bit
// integers. What lies between the lines, the fields, woods, creeks and streets, is made up from a seed by the
// page (src/earth-country.js); Natural Earth's own lines are good to about a kilometre, and claim no more. MIT.
//
//   node tools/country.mjs <folder with ne_10m_lakes.geojson, ne_10m_lakes_north_america.geojson,
//       ne_10m_rivers_lake_centerlines.geojson, ne_10m_rivers_north_america.geojson, ne_10m_roads.geojson and
//       ne_10m_urban_areas.geojson, from nvkelso/natural-earth-vector at ca96624>

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const dir = process.argv[2];
if (!dir) { console.error('country.mjs needs the folder of GeoJSON files'); process.exit(2); }
const LAT = 32.91569901, LON = -97.02600098, REACH = 300, UNIT = 0.001;   // KDFW 17C; km; degrees
const KX = 111.195 * Math.cos((LAT * Math.PI) / 180), KY = 111.195;
const sources = [];

function simplify(p, tol) {   // in km
  if (p.length < 3) return p;
  const keep = new Uint8Array(p.length), stack = [[0, p.length - 1]];
  keep[0] = keep[p.length - 1] = 1;
  while (stack.length) {
    const [a, b] = stack.pop(), [ax, ay] = p[a], dx = (p[b][0] - ax) * KX, dy = (p[b][1] - ay) * KY, len = Math.hypot(dx, dy);
    let far = 0, at = -1;
    for (let i = a + 1; i < b; i++) {
      const x = (p[i][0] - ax) * KX, y = (p[i][1] - ay) * KY, d = len > 1e-9 ? Math.abs(x * dy - y * dx) / len : Math.hypot(x, y);
      if (d > far) { far = d; at = i; }
    }
    if (far > tol) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return p.filter((_, i) => keep[i]);
}
const within = ([lon, lat]) => Math.hypot((lon - LON) * KX, (lat - LAT) * KY) < REACH;
function runs(line) {   // the stretches of a line that come within reach, a point past the edge kept each end
  const out = [];
  let run = null;
  line.forEach((p, i) => {
    if (within(p)) { if (!run) run = i > 0 ? [line[i - 1]] : []; run.push(p); } else if (run) { run.push(p); out.push(run); run = null; }
  });
  if (run) out.push(run);
  return out.filter((r) => r.length > 1);
}
function features(name) {
  const raw = readFileSync(join(dir, name));
  sources.push(`${name} ${raw.length} bytes, SHA-256 ${createHash('sha256').update(raw).digest('hex')}`);
  return JSON.parse(raw.toString('utf8')).features.filter((f) => f.geometry).map((f) => {
    const g = f.geometry, c = g.coordinates, t = g.type;
    return { rings: t === 'Polygon' ? c : t === 'MultiPolygon' ? c.flat() : t === 'LineString' ? [c] : t === 'MultiLineString' ? c : [], polys: t === 'Polygon' ? [c] : t === 'MultiPolygon' ? c : [], p: Object.fromEntries(Object.entries(f.properties).map(([k, v]) => [k.toLowerCase(), v])) };
  });
}
function set(list) {   // [{ kind, line }] -> kinds, lengths and points
  const pts = list.flatMap((l) => l.line), a = new Int16Array(pts.length * 2);
  pts.forEach(([lon, lat], i) => { a[2 * i] = Math.round((lon - LON) / UNIT); a[2 * i + 1] = Math.round((lat - LAT) / UNIT); });
  return { kinds: list.map((l) => l.kind), lengths: list.map((l) => l.line.length), points: Buffer.from(a.buffer).toString('base64') };
}
// outlines: only the outer ring, holes being islands too small to matter here
const outline = (f, tol, kind) => f.polys.map((poly) => poly[0]).filter((r) => r.some(within)).map((r) => ({ kind, line: simplify(r.slice(0, -1), tol) })).filter((l) => l.line.length > 3);

const lakes = ['ne_10m_lakes.geojson', 'ne_10m_lakes_north_america.geojson'].flatMap((n) => features(n).flatMap((f) => outline(f, 0.12, 0)));
const towns = features('ne_10m_urban_areas.geojson').flatMap((f) => outline(f, 0.25, 0));
const rivers = ['ne_10m_rivers_lake_centerlines.geojson', 'ne_10m_rivers_north_america.geojson'].flatMap((n) => features(n).filter((f) => /river/i.test(f.p.featurecla || '') && !/centerline/i.test(f.p.featurecla))
  .flatMap((f) => f.rings.flatMap(runs).map((r) => ({ kind: Number(f.p.scalerank) <= 8 ? 0 : 1, line: simplify(r, 0.1) }))));
const roads = features('ne_10m_roads.geojson').flatMap((f) => f.rings.flatMap(runs).map((r) => ({ kind: /major/i.test(f.p.type) || Number(f.p.expressway) === 1 ? 0 : 1, line: simplify(r, 0.12) })));
const sets = { LAKES: lakes, TOWNS: towns, RIVERS: rivers, ROADS: roads };
writeFileSync(join(here, '..', 'data', 'country.js'), '// The country round the start: Natural Earth 1:10m lakes, urban areas, rivers and roads (public domain) within 300 km of\n'
  + '// KDFW, simplified by tools/country.mjs; docs/provenance.md, 1h, "The Earth". points: [lon, lat] from the start in thousandths\n'
  + '// of a degree, little-endian 16-bit integers, base64; lengths[i] how many of them line i has; kinds: of the rivers 0 a large one,\n'
  + '// of the roads 0 an interstate or expressway. Generated: do not edit.\n' + sources.map((s) => `// ${s}\n`).join('')
  + `export const ORIGIN = [${LON}, ${LAT}];\nexport const UNIT = ${UNIT};\n`
  + Object.entries(sets).map(([n, l]) => { const s = set(l); console.log(`${n}: ${l.length} lines, ${s.lengths.reduce((a, b) => a + b, 0)} points`); return `export const ${n} = { kinds: ${JSON.stringify(s.kinds)}, lengths: ${JSON.stringify(s.lengths)}, points: '${s.points}' };\n`; }).join(''));
