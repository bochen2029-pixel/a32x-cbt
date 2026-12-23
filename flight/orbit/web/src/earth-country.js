// The country round the start: north Texas under the climb and the way home, out to 300 km. The lakes, rivers,
// highways and the towns' outlines are Natural Earth's (data/country.js); the airfield is flight/web's drawing of
// KDFW, painted flat; everything between them is made up from a seed: fields cut out of mile-square sections with
// roads along their edges, creeks with woods along them, stock ponds, belts of timber and of black-soil prairie as
// they lie there from west to east, and in the towns arterial roads a mile apart with streets, houses and yards
// between them, and big flat roofs along the highways. It claims no more of the place than those lines give.
//
// Drawn from straight above into four square maps, each about five times as fine as the next, centred under the eye
// and drawn again as it moves: 640 km across at about 600 m a texel down to 5 km at about 5 m. A pixel takes the
// finest map it lies in, eased into the next at its edge, so there is no line between them, and the graphics card's
// own filtering keeps a field a hundred kilometres off from shimmering. Finer than the finest map, the globe's
// shader adds its own grain. Past 180 km the country is eased into the globe's painting of the same ground. MIT.

import * as THREE from 'three';
import { LAKES, RIVERS, ROADS, TOWNS, UNIT } from '../data/country.js';
import KDFW from '../../../web/data/kdfw.json' with { type: 'json' };
import { layoutBuildings, layoutRunway, runwayFrame, validateAirport } from '../../../web/src/airport-layout.js';
import { origin } from '../../../web/src/scene-math.js';
import { RE } from './frames.js';
import { decodePoints } from './land.js';

const D = Math.PI / 180;
export const LEVELS = [640000, 128000, 25600, 5120];   // m across, coarsest first
export const REACH = { full: 170000, none: 305000 };    // m from the start: where the country gives way to the globe

// ---- the lines, in metres east and north of the start on the plane that touches the Earth there ---------------
export function flat(dLon, dLat, lat0) {   // straight down onto that plane: what the shader's p is
  const la = (lat0 + dLat) * D, lo = dLon * D, l0 = lat0 * D;
  return [RE * Math.cos(la) * Math.sin(lo), RE * (Math.cos(l0) * Math.sin(la) - Math.sin(l0) * Math.cos(la) * Math.cos(lo))];
}
export function linesOf(set, lat0) {
  const pts = decodePoints(set.points), out = [];
  let k = 0;
  set.lengths.forEach((n, i) => {
    const line = [];
    for (let j = 0; j < n; j++, k++) line.push(flat(pts[2 * k] * UNIT, pts[2 * k + 1] * UNIT, lat0));
    out.push({ kind: set.kinds[i], line });
  });
  return out;
}

// A line as a strip of quads: at each corner the point, the way across it, how far along; the shader gives it width.
function strip(lines, out = { at: [], side: [], kind: [] }) {
  for (const { kind, line } of lines) {
    for (let i = 0; i + 1 < line.length; i++) {
      const [ax, ay] = line[i], [bx, by] = line[i + 1], l = Math.hypot(bx - ax, by - ay);
      if (l < 1) continue;
      const nx = -(by - ay) / l, ny = (bx - ax) / l, tx = (bx - ax) / l, ty = (by - ay) / l;
      // each piece runs on a little past its ends, so that a bend shows no notch; side: across, then along past the end
      const c = [[ax, ay, -1, -1], [bx, by, -1, 1], [bx, by, 1, 1], [ax, ay, -1, -1], [bx, by, 1, 1], [ax, ay, 1, -1]];
      for (const [x, y, s, e] of c) { out.at.push(x, y); out.side.push(nx * s, ny * s, tx * e, ty * e); out.kind.push(kind, s); }
    }
  }
  return out;
}
function areas(rings) {
  const at = [];
  for (const line of rings) {
    const v = line.map(([x, y]) => new THREE.Vector2(x, y));
    if (THREE.ShapeUtils.area(v) < 0) v.reverse();
    for (const t of THREE.ShapeUtils.triangulateShape(v, [])) for (const i of t) at.push(v[i].x, v[i].y);
  }
  return at;
}
const attr = (g, name, a, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, n));

// KDFW as flat pieces of one tone each: [triangles' corners], tone. The same layout the airfield's meshes are made from.
const TONES = { asphalt: [0.245, 0.243, 0.225], taxiway: [0.205, 0.203, 0.188], apron: [0.225, 0.223, 0.205], shoulder: [0.145, 0.15, 0.125], white: [0.7, 0.69, 0.65], yellow: [0.5, 0.36, 0.05], roof: [0.42, 0.41, 0.39] };
export function airfield(lat, lon) {
  const o = origin(lat, lon), ap = validateAirport(KDFW), at = [], tone = [];
  const put = (pts, c, y) => { for (const [x, z] of pts) { at.push(x, -z, y); tone.push(...c); } };
  for (const rw of ap.runways) {
    const f = runwayFrame(o, rw), h = f.headingDeg * D, c = Math.cos(h), s = Math.sin(h);
    const world = (x, z) => [f.x + x * c - z * s, f.z + x * s + z * c];   // the runway's frame turned to its heading
    for (const r of layoutRunway(rw, ap.arrivals, ap.taxiwaySide[rw.ends[0].id] || 1).rects) {
      const T = TONES[r.kind];
      if (!T) continue;
      const a = world(r.x0, r.z0), b = world(r.x1, r.z0), e = world(r.x1, r.z1), g = world(r.x0, r.z1);
      put([a, b, e, a, e, g], T, r.kind === 'white' || r.kind === 'yellow' ? 3 : r.kind === 'asphalt' ? 2 : 1);
    }
  }
  const b = layoutBuildings(ap, o);
  const poly = (points, T, y) => {
    const v = points.map(([x, z]) => new THREE.Vector2(x, z));
    for (const t of THREE.ShapeUtils.triangulateShape(v, [])) put(t.map((i) => [v[i].x, v[i].y]), T, y);
  };
  for (const r of b.ramps) poly(r, TONES.apron, 0);
  for (const t of b.terminals) poly(t.points, TONES.roof, 4);
  if (b.spine) put([[b.spine.x0 - 16, b.spine.z0], [b.spine.x0 + 16, b.spine.z0], [b.spine.x0 + 16, b.spine.z1], [b.spine.x0 - 16, b.spine.z0], [b.spine.x0 + 16, b.spine.z1], [b.spine.x0 - 16, b.spine.z1]], TONES.taxiway, 0);
  // painted lowest first, by a stable sort of whole triangles
  const tri = [];
  for (let i = 0; i < at.length; i += 9) tri.push({ y: at[i + 2], at: at.slice(i, i + 9), tone: tone.slice(i, i + 9) });
  tri.sort((p, q) => p.y - q.y);
  return { at: tri.flatMap((t) => [t.at[0], t.at[1], t.at[3], t.at[4], t.at[6], t.at[7]]), tone: tri.flatMap((t) => t.tone) };
}

// ---- the shaders ---------------------------------------------------------------------------------------------
// Hashes of whole numbers, the same on every graphics card.
export const HASH_GLSL = /* glsl */ `
  uint mixed(uvec2 v) { v = v * uvec2(1597334677u, 3812015801u); uint n = (v.x ^ v.y) * 1597334677u; n ^= n >> 15; n *= 2246822519u; return n ^ (n >> 13); }
  float rnd(vec2 c, float k) { return float(mixed(uvec2(ivec2(c)) + uvec2(uint(k) * 7919u, uint(k) * 104729u))) * (1.0 / 4294967296.0); }
`;

const GROUND = /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp sampler3D;
  uniform vec4 uAt;            // the map's middle, m east and north; half its side; a texel, m
  uniform sampler2D uMarks;    // red: towns; green: rivers' valleys; blue: highways' margins
  uniform highp sampler3D uGrain;
  uniform float uGrainN;
  varying vec2 vNdc;
  const float MILE = 1609.344;
  ${HASH_GLSL}
  float foot;
  vec4 grain(vec2 p, float size, float z) { return textureLod(uGrain, vec3(p / size, z), log2(max(foot * uGrainN / size, 1.0))); }
  mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

  // A section's fields: its tone, how near the nearest edge, m.
  vec3 fields(vec2 p, float black, float red, out float edge) {
    vec2 s = floor(p / MILE), f = p / MILE - s;
    float h = rnd(s, 1.0);
    vec2 cut = h < 0.26 ? vec2(2.0, 2.0) : h < 0.42 ? vec2(4.0, 2.0) : h < 0.56 ? vec2(2.0, 4.0) : h < 0.68 ? vec2(1.0, 2.0) : h < 0.78 ? vec2(3.0, 2.0) : h < 0.9 ? vec2(3.0, 4.0) : vec2(5.0, 1.0);
    vec2 c = floor(f * cut), g = f * cut - c, e = min(g, 1.0 - g) * MILE / cut;
    edge = min(e.x, e.y);
    vec2 id = s * 8.0 + c;
    float k = rnd(id, 2.0), v = rnd(id, 3.0);
    vec3 pasture = mix(vec3(0.142, 0.126, 0.060), vec3(0.108, 0.112, 0.046), v);
    vec3 bare = mix(mix(vec3(0.120, 0.092, 0.060), vec3(0.058, 0.048, 0.038), black), vec3(0.170, 0.092, 0.050), red);
    vec3 wheat = mix(vec3(0.052, 0.092, 0.026), vec3(0.075, 0.112, 0.034), v), straw = mix(vec3(0.225, 0.178, 0.100), vec3(0.180, 0.146, 0.084), v);
    float tilled = mix(0.2, 0.68, max(black, red * 0.8));
    vec3 tone = k > tilled ? pasture : k > tilled * 0.62 ? bare : k > tilled * 0.3 ? wheat : straw;
    // the plough's lines and the mower's, close to
    float rows = 1.0 - smoothstep(1.0, 4.0, foot);
    if (rows > 0.0) { vec2 q = turn(v < 0.5 ? 0.0 : 1.5708) * p; tone *= 1.0 + rows * (k > tilled ? 0.05 : 0.13) * sin(q.x * 6.2832 / (k > tilled ? 11.0 : 5.5)); }
    return tone * (0.92 + 0.16 * v);
  }

  // A town: arterial roads a mile apart, and between them half-mile tracts of houses or of big roofs or of open grass.
  vec3 town(vec2 p, float near, vec3 grass, vec3 trees, float wood) {
    vec2 tract = floor(p / (0.5 * MILE)), f = p / (0.5 * MILE) - tract;
    float t = rnd(tract, 11.0), a = rnd(tract, 12.0);
    vec4 g = grain(p, 2400.0, 0.3);
    vec3 road = vec3(0.235, 0.225, 0.2), c;
    bool works = t < 0.09 + 0.42 * near, open = !works && t > 0.9;
    float sharp = 1.0 - smoothstep(5.0, 15.0, foot);
    if (works) {   // sheds, stores and their car parks
      vec2 q = p / (a < 0.4 ? 155.0 : a < 0.75 ? 235.0 : 340.0), cell = floor(q), u = abs(q - cell - 0.5) * 2.0;
      float r = rnd(cell, 13.0), s = rnd(cell, 14.0);
      vec2 size = vec2(0.45 + 0.38 * r, 0.4 + 0.4 * s);
      vec3 roof = r < 0.34 ? vec3(0.40, 0.39, 0.37) * (0.7 + 0.5 * s) : r < 0.7 ? vec3(0.235, 0.22, 0.195) : vec3(0.15, 0.14, 0.13);
      float on = (1.0 - smoothstep(size.x - 0.04, size.x + 0.04, u.x)) * (1.0 - smoothstep(size.y - 0.04, size.y + 0.04, u.y));
      vec3 lot = mix(vec3(0.13, 0.13, 0.125), grass, step(0.78, rnd(cell, 15.0)));
      c = mix(vec3(0.225, 0.215, 0.195), mix(lot, roof, on), 1.0 - smoothstep(40.0, 130.0, foot));
    } else if (open) {
      c = mix(grass * 0.9, trees, smoothstep(0.62, 0.72, g.b));
    } else {   // streets that curve a little, houses either side of them, yards and trees
      vec2 q = turn(a < 0.45 ? 0.0 : (a - 0.72) * 1.7) * p + 210.0 * (textureLod(uGrain, vec3(p / 5200.0, 0.7), max(2.0, log2(uGrainN / 16.0))).rg - 0.5);
      float row = floor(q.y / 76.0), y = q.y - (row + 0.5) * 76.0, lot = floor(q.x / 20.0), x = q.x - (lot + 0.5) * 20.0;
      vec2 id = vec2(lot, row * 2.0 + step(0.0, y));
      float r = rnd(id, 16.0), s = rnd(id, 17.0), cross_ = abs(fract(q.x / 230.0) - 0.5) * 230.0;
      float street = max(1.0 - smoothstep(4.2, 6.5, 38.0 - abs(y)), 1.0 - smoothstep(4.2, 6.5, 115.0 - cross_));
      vec3 roof = r < 0.4 ? vec3(0.13, 0.115, 0.1) : r < 0.75 ? vec3(0.19, 0.165, 0.135) : vec3(0.085, 0.08, 0.078);
      float house = (1.0 - smoothstep(5.2 + 1.6 * r, 7.0 + 1.6 * r, abs(x + 1.5 * (s - 0.5)))) * (1.0 - smoothstep(5.0 + 2.0 * s, 6.6 + 2.0 * s, abs(abs(y) - 17.5))) * step(0.06, r);
      float leafy = smoothstep(0.60 - 0.16 * wood, 0.72 - 0.16 * wood, grain(p, 118.0, 0.2).b);
      vec3 yard = mix(grass * 0.95, vec3(0.062, 0.088, 0.032), 0.65 * s);
      c = mix(mix(mix(yard, roof, house), road * 0.85, street), trees * 1.25, leafy * (1.0 - 0.75 * street));
      c = mix(vec3(0.118, 0.113, 0.077) * (0.85 + 0.3 * g.r), c, sharp);
    }
    // the arterial roads, along the miles
    vec2 m = abs(fract(p / MILE + 0.5) - 0.5) * MILE;
    float wide = 13.0 + 0.5 * foot, d = min(m.x, m.y);
    return mix(c, road * 1.1, (1.0 - smoothstep(wide - 0.5 * foot - 1.0, wide + 0.5 * foot + 1.0, d)) * min(1.0, 26.0 / max(26.0, foot)));
  }

  void main() {
    vec2 p = uAt.xy + vNdc * uAt.z;
    foot = uAt.w;
    float east = p.x * 0.001 + 15.0 * (grain(p, 210000.0, 0.3).r - 0.5);   // km, the belts' edges wandering
    float black = smoothstep(-3.0, 9.0, east) * (1.0 - smoothstep(64.0, 88.0, east));
    float timber = smoothstep(-27.0, -17.0, east) * (1.0 - smoothstep(-7.0, 2.0, east)) + 0.75 * smoothstep(-185.0, -160.0, east) * (1.0 - smoothstep(-100.0, -78.0, east));
    float piney = smoothstep(78.0, 150.0, east), red = 1.0 - smoothstep(-215.0, -165.0, east);
    float wood = 0.1 * black + 0.55 * timber + 0.8 * piney + 0.2 * (1.0 - black) * (1.0 - timber) * (1.0 - piney);

    vec4 a = grain(p, 61000.0, 0.11), b = grain(p + 900.0 * (a.gb - 0.5), 17000.0, 0.57), c = grain(p, 4300.0, 0.83), e = grain(p, 640.0, 0.21);
    vec4 marks = textureLod(uMarks, vNdc * 0.5 + 0.5 + (b.rg - 0.5) * 900.0 / (2.0 * uAt.z), 0.0);

    float edge;
    vec3 field = fields(p, black, red, edge);
    vec3 pasture = mix(vec3(0.134, 0.120, 0.058), vec3(0.150, 0.120, 0.064), a.r) * (0.86 + 0.28 * c.r);
    vec3 trees = mix(mix(vec3(0.040, 0.043, 0.019), vec3(0.060, 0.048, 0.024), c.g), vec3(0.020, 0.034, 0.013), 0.75 * piney);
    trees *= 0.8 + 0.5 * e.b;
    // rough ground, where the plough does not go: near the creeks and in the timber
    float rough = smoothstep(0.42, 0.62, b.a * 0.45 + wood * 0.75);
    vec3 land = mix(field * (0.93 + 0.14 * e.r), pasture, rough);
    // hedges and fence lines, some of the fields' edges
    vec2 near_ = floor(p / (MILE / 4.0) + 0.5);
    float hedge = (1.0 - smoothstep(3.0, 9.0 + 0.7 * foot, edge)) * step(0.62, rnd(near_, 5.0)) * min(1.0, 14.0 / max(14.0, foot)) * step(0.4, e.g);
    land = mix(land, trees, hedge * (1.0 - rough));
    // creeks along the noise's level lines, big ones and their branches, the woods along them wider in the timber
    float big = abs(a.r - 0.5) * 9000.0, small = abs(b.g - 0.5) * 2600.0;
    float strip_ = max(1.0 - smoothstep(0.6, 1.0, big / (150.0 + 520.0 * wood + 260.0 * c.b)), (1.0 - smoothstep(0.55, 1.0, small / (38.0 + 150.0 * wood + 60.0 * c.b))) * smoothstep(0.75, 0.45, big / 9000.0 + 0.25));
    float woods = max(strip_ * smoothstep(0.12, 0.3, e.b + 0.25 * wood), smoothstep(1.02 - wood * 0.95, 1.14 - wood * 0.95, 0.55 * c.b + 0.45 * b.r));
    woods = max(woods, marks.g * smoothstep(0.35, 0.6, c.b + 0.2));
    // stock ponds in the grass
    vec2 cell = floor(p / 1150.0), at = (cell + 0.2 + 0.6 * vec2(rnd(cell, 6.0), rnd(cell, 7.0))) * 1150.0;
    float r = 16.0 + 62.0 * pow(rnd(cell, 8.0), 2.0), pond = rnd(cell, 9.0) < 0.42 ? 1.0 - smoothstep(r - 2.0, r + 2.0 + foot * 0.4, length((p - at) * vec2(1.0, 1.0 + 0.5 * rnd(cell, 10.0))) * (0.8 + 0.45 * e.r)) : 0.0;
    pond *= min(1.0, r / max(r, foot));

    float built = smoothstep(0.42, 0.58, marks.r + 0.22 * (c.g - 0.5));
    vec3 all = mix(land, trees, clamp(woods, 0.0, 1.0) * (1.0 - 0.75 * built));
    if (built > 0.0) all = mix(all, town(p, marks.b, pasture * 0.95, trees, wood), built * (1.0 - 0.7 * strip_ * (1.0 - built * 0.4)));
    pond *= 1.0 - 0.8 * built;
    // the section roads, a light thread where the pixel is wide: some gravel, some paved, some never built
    vec2 line = floor(p / MILE + 0.5), m = abs(p - line * MILE), run = floor(p / MILE);
    float rx = step(0.36, rnd(vec2(line.x, run.y), 20.0)), ry = step(0.36, rnd(vec2(run.x, line.y), 21.0));
    float half_ = 5.0, w = half_ + 0.6 * foot;
    float lane = max((1.0 - smoothstep(half_ * 0.8, w, m.x)) * rx, (1.0 - smoothstep(half_ * 0.8, w, m.y)) * ry) * min(1.0, half_ * 1.7 / max(half_, foot));
    all = mix(all, mix(vec3(0.27, 0.235, 0.175), vec3(0.15, 0.147, 0.138), step(0.5, rnd(line, 22.0))), lane * (1.0 - built) * (1.0 - 0.75 * clamp(woods, 0.0, 1.0)));

    // the airfield's own grass, mown, and nothing planted or dug on it
    vec2 fieldAt = abs(p - vec2(-900.0, -1150.0)) - vec2(3500.0, 4300.0);
    float mown = 1.0 - smoothstep(-300.0, 250.0, max(fieldAt.x, fieldAt.y) + 500.0 * (b.b - 0.5));
    vec3 lawn = mix(vec3(0.146, 0.133, 0.094), vec3(0.116, 0.118, 0.074), c.r) * (0.86 + 0.28 * e.r);
    lawn *= 1.0 + 0.025 * (1.0 - smoothstep(2.0, 12.0, foot)) * sin(p.x * 6.2832 / 24.0);
    all = mix(all, lawn, mown);
    pond *= 1.0 - mown;
    all = mix(all * 1.2, vec3(0.034, 0.042, 0.032), pond);
    gl_FragColor = vec4(sqrt(clamp(all, 0.0, 1.0)), pond);
  }
`;
const FULL_VERTEX = /* glsl */ `
  varying vec2 vNdc;
  void main() { vNdc = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const AREA_VERTEX = /* glsl */ `
  uniform vec4 uAt;
  #ifdef TONED
    attribute vec3 tone;
    varying vec3 vTone;
  #endif
  void main() {
    #ifdef TONED
      vTone = tone;
    #endif
    gl_Position = vec4((position.xy - uAt.xy) / uAt.z, 0.0, 1.0);
  }
`;
const AREA_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform vec4 uTone;          // the tone, already its root; the water in it
  #ifdef TONED
    varying vec3 vTone;
  #endif
  void main() {
    #ifdef TONED
      gl_FragColor = vec4(sqrt(vTone), 0.0);
    #else
      gl_FragColor = uTone;
    #endif
  }
`;
// Lines of a real width, never drawn thinner than a texel but fainter instead, so that a road far narrower than a texel
// is a thread and not a dashed line. kind 0 is the greater of its sort.
const LINE_VERTEX = /* glsl */ `
  uniform vec4 uAt;
  uniform vec2 uWide;          // half the width of kind 0 and of kind 1, m
  attribute vec4 side;
  attribute vec2 kind;
  varying vec3 vAcross;        // m across, half the true width, half the drawn width
  varying float vKind;
  void main() {
    float w = kind.x < 0.5 ? uWide.x : uWide.y, drawn = max(w, 0.75 * uAt.w) + 0.75 * uAt.w;
    vec2 p = position.xy + side.xy * drawn + side.zw * min(w, 60.0);
    vAcross = vec3(kind.y * drawn, w, drawn);
    vKind = kind.x;
    gl_Position = vec4((p - uAt.xy) / uAt.z, 0.0, 1.0);
  }
`;
const LINE_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform vec4 uAt;
  uniform int uSort;           // 0 marks a valley or a margin, 1 water, 2 a highway
  uniform vec4 uTone;
  varying vec3 vAcross;
  varying float vKind;
  float band(float x, float at, float half_) { float t = uAt.w * 0.6 + 0.4; return (1.0 - smoothstep(half_ - t, half_ + t, abs(x - at))) * min(1.0, half_ / t * 1.2); }
  void main() {
    float x = vAcross.x, w = vAcross.y;
    if (uSort == 0) { gl_FragColor = uTone * (1.0 - smoothstep(0.35 * w, w, abs(x))); return; }
    if (uSort == 1) { gl_FragColor = vec4(uTone.rgb, uTone.a) * vec4(1.0, 1.0, 1.0, 1.0); gl_FragColor.a = band(x, 0.0, w); return; }
    // a highway: two carriageways of concrete with grass between, and a road along each side of it, as in Texas
    vec3 grass = sqrt(vec3(0.142, 0.132, 0.062)), concrete = sqrt(vec3(0.30, 0.29, 0.26)), tar = sqrt(vec3(0.115, 0.113, 0.108));
    float a;
    vec3 c;
    if (vKind < 0.5) {
      float way = max(band(x, -13.0, 9.0), band(x, 13.0, 9.0)), by = max(band(x, -46.0, 5.0), band(x, 46.0, 5.0));
      c = mix(grass, concrete, max(way, by * 0.85));
      a = max(max(way, by), band(x, 0.0, w) * 0.9);
    } else {
      float way = band(x, 0.0, 8.0);
      c = mix(grass, tar, way);
      a = max(way, 0.6 * band(x, 0.0, w));
    }
    gl_FragColor = vec4(c, a);
  }
`;

/** What the globe's shader reads the country with: countryAt(p, foot, share). */
export const COUNTRY_GLSL = /* glsl */ `
  precision highp sampler2DArray;
  uniform highp sampler2DArray uCountry;
  uniform vec4 uCountryAt[${LEVELS.length}];   // each map's middle, m east and north of the start; half its side; a texel, m
  uniform vec2 uCountryOn;     // how many of them are drawn; nought: none
  uniform vec2 uEyeSite;       // the eye, m east and north of the start
  // The country at p: its tone, and in the last how much of it is water. finest first, each eased into the next.
  vec4 countryAt(vec2 p, float foot) {
    vec4 c = vec4(0.0);
    float left = 1.0;
    for (int k = ${LEVELS.length - 1}; k >= 0; k--) {
      if (left < 0.004) break;
      if (k >= int(uCountryOn.x)) continue;
      vec4 at = uCountryAt[k];
      vec2 u = (p - at.xy) / at.z;
      float w = k == 0 ? 1.0 : 1.0 - smoothstep(0.78, 0.96, max(abs(u.x), abs(u.y)));
      WHEN(w > 0.0) {
        vec4 s = textureLod(uCountry, vec3(u * 0.5 + 0.5, float(k)), log2(max(foot / at.w, 1.0)));
        c += left * w * vec4(s.rgb * s.rgb, s.a);
        left *= 1.0 - w;
      }
    }
    return c;
  }
`;

export class Country {
  constructor(lat, lon) {
    this.lat = lat;
    this.lon = lon;
    this.at = LEVELS.map(() => new THREE.Vector4(0, 0, 1, 1));
    this.reads = { uCountry: { value: null }, uCountryAt: { value: this.at }, uCountryOn: { value: new THREE.Vector2(0, 0) }, uEyeSite: { value: new THREE.Vector2() } };
    this.uAt = { value: new THREE.Vector4(0, 0, 1, 1) };
    this.camera = new THREE.Camera();
    this.size = 0;
    this.drawn = LEVELS.map(() => null);
    this.wanted = LEVELS.map(() => null);
    this.redraws = 0;
  }

  // The scenes the maps are drawn from: made once, on first use.
  build(grain, grainN) {
    const mat = (fragmentShader, vertexShader, uniforms, extra = {}) => new THREE.ShaderMaterial({
      fragmentShader, vertexShader, uniforms: { uAt: this.uAt, ...uniforms }, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.NoBlending, ...extra,
    });
    const mesh = (scene, g, m, order) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = order; scene.add(x); return x; };
    const area = (rings) => { const a = areas(rings), v = new Float32Array((a.length / 2) * 3); for (let i = 0; i < a.length / 2; i++) { v[i * 3] = a[i * 2]; v[i * 3 + 1] = a[i * 2 + 1]; } return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(v, 3)); };
    const line = (lines) => { const s = strip(lines), g = new THREE.BufferGeometry(), v = []; for (let i = 0; i < s.at.length; i += 2) v.push(s.at[i], s.at[i + 1], 0); attr(g, 'position', v, 3); attr(g, 'side', s.side, 4); attr(g, 'kind', s.kind, 2); return g; };
    const tone = (c, a) => ({ value: new THREE.Vector4(Math.sqrt(c[0]), Math.sqrt(c[1]), Math.sqrt(c[2]), a) });
    const lakes = linesOf(LAKES, this.lat), towns = linesOf(TOWNS, this.lat), rivers = linesOf(RIVERS, this.lat), all = linesOf(ROADS, this.lat);
    // Natural Earth's roads are good to a kilometre: none is let run over the airfield
    const clear = ([x, y]) => Math.abs(x + 900) < 4300 && Math.abs(y + 1150) < 5200;
    const roads = all.flatMap(({ kind, line: l }) => { const out = []; let run = []; for (const p of l) { if (clear(p)) { if (run.length > 1) out.push({ kind, line: run }); run = []; } else run.push(p); } if (run.length > 1) out.push({ kind, line: run }); return out; });
    const add = { blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };
    // the marks: what the ground's shader must know of the lines
    this.marks = new THREE.Scene();
    const riverLine = line(rivers), roadLine = line(roads);
    mesh(this.marks, area(towns.map((t) => t.line)), mat(AREA_FRAGMENT, AREA_VERTEX, { uTone: { value: new THREE.Vector4(1, 0, 0, 1) } }, add), 0);
    mesh(this.marks, riverLine, mat(LINE_FRAGMENT, LINE_VERTEX, { uWide: { value: new THREE.Vector2(1300, 620) }, uSort: { value: 0 }, uTone: { value: new THREE.Vector4(0, 1, 0, 1) } }, add), 1);
    mesh(this.marks, roadLine, mat(LINE_FRAGMENT, LINE_VERTEX, { uWide: { value: new THREE.Vector2(1100, 480) }, uSort: { value: 0 }, uTone: { value: new THREE.Vector4(0, 0, 1, 1) } }, add), 1);
    // the ground, then the water, the highways and the airfield over it
    this.scene = new THREE.Scene();
    const tri = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.ground = mesh(this.scene, tri, mat(GROUND, FULL_VERTEX, { uMarks: { value: null }, uGrain: grain, uGrainN: grainN }), 0);
    const over = { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquationAlpha: THREE.AddEquation, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
    const wet = { ...over, blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };
    mesh(this.scene, riverLine, mat(LINE_FRAGMENT, LINE_VERTEX, { uWide: { value: new THREE.Vector2(55, 14) }, uSort: { value: 1 }, uTone: tone([0.060, 0.054, 0.034], 1) }, wet), 1);
    mesh(this.scene, area(lakes.map((l) => l.line)), mat(AREA_FRAGMENT, AREA_VERTEX, { uTone: tone([0.030, 0.040, 0.034], 1) }), 2);
    mesh(this.scene, roadLine, mat(LINE_FRAGMENT, LINE_VERTEX, { uWide: { value: new THREE.Vector2(56, 19) }, uSort: { value: 2 }, uTone: { value: new THREE.Vector4() } }, over), 3);
    const field = airfield(this.lat, this.lon), g = new THREE.BufferGeometry(), v = [];
    for (let i = 0; i < field.at.length; i += 2) v.push(field.at[i], field.at[i + 1], 0);
    attr(g, 'position', v, 3);
    attr(g, 'tone', field.tone, 3);
    mesh(this.scene, g, mat(AREA_FRAGMENT, AREA_VERTEX, { uTone: { value: new THREE.Vector4() } }, { defines: { TONED: 1 } }), 4);
  }

  setSize(size) {
    if (this.size === size) return;
    this.target?.dispose();
    this.marksTarget?.dispose();
    this.size = size;
    this.target = new THREE.WebGLArrayRenderTarget(size, size, LEVELS.length, { depthBuffer: false, stencilBuffer: false });
    Object.assign(this.target.texture, { name: 'orbit.country', format: THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    this.marksTarget = new THREE.WebGLRenderTarget(size >> 1, size >> 1, { depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.reads.uCountry.value = this.target.texture;
    this.drawn.fill(null);
  }

  // Where the eye is (m east and north of the start, and up): which maps are wanted, and where.
  look(east, north, alt) {
    this.reads.uEyeSite.value.set(east, north);
    const off = Math.hypot(east, north), on = alt < 2.5e6 && off < REACH.none + 3.6e6 && this.seen !== false;
    LEVELS.forEach((side, k) => {
      const texel = side / this.size, half = side / 2;
      // the coarsest stands over the start; the finer follow the eye while it is low enough and near enough to want them
      const use = on && (k === 0 || (alt < side * 0.9 && off < REACH.none + half));
      if (!use) { this.wanted[k] = null; return; }
      if (k === 0) { this.wanted[k] = { x: 0, y: 0 }; return; }
      const was = this.drawn[k], step = side / 16;
      if (was && Math.max(Math.abs(east - was.x), Math.abs(north - was.y)) < step) { this.wanted[k] = was; return; }
      this.wanted[k] = { x: Math.round(east / texel / 8) * texel * 8, y: Math.round(north / texel / 8) * texel * 8 };
    });
  }

  // The maps that are wanted and stale, drawn; how many are drawn in a row from the coarsest is what the shader reads.
  draw(renderer, grain, grainN) {
    if (!this.wanted[0]) { this.reads.uCountryOn.value.x = 0; return; }
    if (!this.scene) this.build(grain, grainN);
    const was = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel(), auto = renderer.autoClear;
    let touched = false;
    LEVELS.forEach((side, k) => {
      const w = this.wanted[k], d = this.drawn[k];
      if (!w || (d && d.x === w.x && d.y === w.y)) return;
      if (!touched) { renderer.autoClear = false; touched = true; }
      const texel = side / this.size;
      this.uAt.value.set(w.x, w.y, side / 2, texel);
      renderer.setRenderTarget(this.marksTarget);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(this.marks, this.camera);
      this.ground.material.uniforms.uMarks.value = this.marksTarget.texture;
      renderer.setRenderTarget(this.target, k);
      renderer.render(this.scene, this.camera);
      this.at[k].set(w.x, w.y, side / 2, texel);
      this.drawn[k] = { x: w.x, y: w.y };
      this.redraws++;
    });
    if (touched) { renderer.setRenderTarget(was, face, mip); renderer.autoClear = auto; renderer.setClearColor(0x000000, 1); }
    let n = 0;
    while (n < LEVELS.length && this.wanted[n]) n++;
    this.reads.uCountryOn.value.x = n;
  }

  bytes() { return this.size ? Math.round(this.size * this.size * LEVELS.length * 4 * (4 / 3)) + this.size * this.size : 0; }
}
