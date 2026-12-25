// What stands up round the start, for an eye low enough to see that things do: the sheds and stores along the highways,
// the houses and the trees of the suburbs. Each stands on the very roof or canopy the country's maps paint there
// (earth-country.js, town()), for its place comes of the same hashes of the same whole numbers and the same noise,
// worked out here on the processor; so nothing slides against the ground, and from higher up, where these go, the
// painting is what was under them all along. The layout needs no three.js; the tests read it. MIT.
//
// The sheds and a thinned-out belt of trees round the field are always there: they are the skyline from the runway. The
// houses and the full count of trees are laid out for the half-mile tracts round the eye as it comes over them.

import * as THREE from 'three';
import { LAKES, ROADS } from '../data/country.js';
import { AIR_GLSL } from './earth-air.js';
import { TILT, linesOf, offField } from './earth-country.js';
import { townMask } from './earth-lights.js';
import { PRINT_GLSL, SKY_VIEW_GLSL } from './earth-sky.js';
import { grainAt } from './earth-weather.js';
import { RE } from './frames.js';

const MILE = 1609.344, HALF = MILE / 2;
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The country shader's rnd(): a hash of whole numbers, 0 to 1. */
export function rnd(x, y, k) {
  const a = Math.imul((x + Math.imul(k, 7919)) | 0, 1597334677), b = Math.imul((y + Math.imul(k, 104729)) | 0, 3812015801 | 0);
  let n = Math.imul(a ^ b, 1597334677);
  n ^= n >>> 15;
  n = Math.imul(n, 2246822519 | 0);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
}

/** The country shader's grain(): the noise block cut by the same tilted plane. */
export const grainOf = (blocks, x, y, size, z, c) => grainAt(blocks, (TILT[0] * x + TILT[3] * y) / size, (TILT[1] * x + TILT[4] * y) / size, (TILT[2] * x + TILT[5] * y) / size + z, c);

/** A noise block averaged down to `to` texels a side, as the graphics card's own smaller copies of it are. */
export function smaller(blocks, to) {
  let { n, grain } = blocks;
  while (n > to) {
    const m = n >> 1, out = new Uint8Array(m ** 3 * 4);
    for (let z = 0, i = 0; z < m; z++) for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) for (let c = 0; c < 4; c++, i++) {
      let s = 0;
      for (let k = 0; k < 8; k++) s += grain[(((2 * z + (k >> 2)) * n + 2 * y + ((k >> 1) & 1)) * n + 2 * x + (k & 1)) * 4 + c];
      out[i] = Math.round(s / 8);
    }
    n = m;
    grain = out;
  }
  return { n, grain };
}

/** What the layout reads of the place: its towns, its highways, its lakes. */
export function placeOf(lat0) {
  const town = townMask(lat0), roads = offField(linesOf(ROADS, lat0)), lakes = linesOf(LAKES, lat0).map((l) => l.line), segs = [];
  for (const { kind, line } of roads) for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1], [bx, by] = line[i];
    if (Math.min(Math.abs(ax), Math.abs(bx)) < 40000 && Math.min(Math.abs(ay), Math.abs(by)) < 40000) segs.push([ax, ay, bx, by, kind]);
  }
  const off = ([ax, ay, bx, by], x, y) => { const u = bx - ax, v = by - ay, t = Math.min(1, Math.max(0, ((x - ax) * u + (y - ay) * v) / (u * u + v * v || 1))); return Math.hypot(x - ax - u * t, y - ay - v * t); };
  return {
    town,
    // the highways' margins, as the painter's marks have them: 1 beside one, nought a kilometre off
    margin: (x, y) => { let m = 0; for (const s of segs) { const w = s[4] ? 480 : 1100; if (Math.abs(x - (s[0] + s[2]) / 2) < w + Math.abs(s[0] - s[2]) / 2 && Math.abs(y - (s[1] + s[3]) / 2) < w + Math.abs(s[1] - s[3]) / 2) m = Math.max(m, 1 - smooth(0.35 * w, w, off(s, x, y))); } return m; },
    // on or beside a highway, or in a lake
    taken: (x, y, r) => segs.some((s) => off(s, x, y) < (s[4] ? 26 : 62) + r) || lakes.some((l) => { let odd = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i][1] > y) !== (l[j][1] > y) && x < ((l[j][0] - l[i][0]) * (y - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]) odd = !odd; return odd; }),
  };
}

/**
 * The half-mile tract i east and j north: { i, j, x, y (its middle), a, kind: 'works', 'open', 'homes', or null where the
 * painter does not have a whole tract of town there, or where it is too near a thing between two kinds to be sure }.
 */
export function tractAt(place, i, j) {
  const x = (i + 0.5) * HALF, y = (j + 0.5) * HALF, t = rnd(i, j, 11), a = rnd(i, j, 12), tract = { i, j, x, y, a, kind: null };
  if (Math.max(Math.abs(x + 900) - 3500, Math.abs(y + 1150) - 4300) < 700) return tract;   // the airfield's own ground
  for (const [u, v] of [[0, 0], [900, 0], [-900, 0], [0, 900], [0, -900], [650, 650], [-650, 650], [650, -650], [-650, -650]]) if (!place.town.at(x + u, y + v)) return tract;
  const works = 0.09 + 0.42 * place.margin(x, y);
  if (Math.abs(t - works) < 0.03) return tract;
  tract.kind = t < works ? 'works' : t > 0.9 ? 'open' : 'homes';
  return tract;
}

const clearOfMiles = (x, y, r) => Math.min(Math.abs(x - Math.round(x / MILE) * MILE), Math.abs(y - Math.round(y / MILE) * MILE)) > r;

/** The sheds of a tract of works: { x, y, w, d (half its width and depth), h, turn, tone }, each the painter's own roof. */
export function shedsOf(place, tract) {
  const out = [], S = tract.a < 0.4 ? 155 : tract.a < 0.75 ? 235 : 340, x0 = tract.i * HALF, y0 = tract.j * HALF;
  for (let cx = Math.floor(x0 / S); cx * S < x0 + HALF; cx++) for (let cy = Math.floor(y0 / S); cy * S < y0 + HALF; cy++) {
    const r = rnd(cx, cy, 13), s = rnd(cx, cy, 14), x = (cx + 0.5) * S, y = (cy + 0.5) * S, w = (S / 2) * (0.45 + 0.38 * r), d = (S / 2) * (0.4 + 0.4 * s);
    if (x - w < x0 + 3 || x + w > x0 + HALF - 3 || y - d < y0 + 3 || y + d > y0 + HALF - 3 || !clearOfMiles(x, y, Math.max(w, d) + 12) || place.taken(x, y, Math.max(w, d))) continue;
    const tone = r < 0.24 ? [0.36, 0.35, 0.33].map((c) => c * (0.65 + 0.5 * s)) : r < 0.66 ? [0.215, 0.2, 0.177] : [0.14, 0.13, 0.12];
    out.push({ x, y, w, d, h: 6 + 6 * s, turn: 0, tone });
  }
  return out;
}

/** The houses of a tract of homes, on the painter's roofs along its curving streets. soft: smaller(blocks, n / 4). */
export function homesOf(place, tract, soft) {
  const out = [], th = tract.a < 0.45 ? 0 : (tract.a - 0.72) * 1.7, c = Math.cos(th), s = Math.sin(th), x0 = tract.i * HALF, y0 = tract.j * HALF;
  // the painter adds 0.7 to all three of the block's axes here
  const bend = (x, y) => [0, 1].map((k) => 210 * (grainAt(soft, (TILT[0] * x + TILT[3] * y) / 5200 + 0.7, (TILT[1] * x + TILT[4] * y) / 5200 + 0.7, (TILT[2] * x + TILT[5] * y) / 5200 + 0.7, k) - 0.5));
  let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (const [x, y] of [[x0, y0], [x0 + HALF, y0], [x0, y0 + HALF], [x0 + HALF, y0 + HALF]]) { const u = c * x - s * y, v = s * x + c * y; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  let last = bend(tract.x, tract.y);
  for (let row = Math.floor((v0 - 110) / 76); row * 76 < v1 + 110; row++) for (let lot = Math.floor((u0 - 110) / 20); lot * 20 < u1 + 110; lot++) for (const side of [0, 1]) {
    const id = row * 2 + side, r = rnd(lot, id, 16), k = rnd(lot, id, 17);
    if (r < 0.06) continue;
    const qx = (lot + 0.5) * 20 - 1.5 * (k - 0.5), qy = (row + 0.5) * 76 + (side ? 17.5 : -17.5);
    if (115 - Math.abs(qx / 230 - Math.floor(qx / 230) - 0.5) * 230 < 13) continue;   // a cross street
    // where on the ground the painter's bent grid has this lot
    let w = last, x = 0, y = 0;
    for (let n = 0; n < 6; n++) {
      const u = qx - w[0], v = qy - w[1];
      x = c * u + s * v;
      y = -s * u + c * v;
      if (n === 0 && (x < x0 - 130 || x > x0 + HALF + 130 || y < y0 - 130 || y > y0 + HALF + 130)) break;
      w = bend(x, y);
    }
    if (x < x0 + 8 || x > x0 + HALF - 8 || y < y0 + 8 || y > y0 + HALF - 8 || !clearOfMiles(x, y, 24) || place.taken(x, y, 14)) continue;
    last = w;
    out.push({ x, y, w: 5.6 + 1.6 * r, d: 5.4 + 2 * k, h: 4.8, turn: -th, tone: r < 0.4 ? [0.13, 0.115, 0.1] : r < 0.75 ? [0.19, 0.165, 0.135] : [0.085, 0.08, 0.078], seed: k });
  }
  return out;
}

/** Trees where the painter has canopy in a tract of homes or of open ground: { x, y, w (across), h, seed }. */
export function treesOf(place, tract, blocks, soft, count) {
  const out = [];
  for (let k = 0; k < count; k++) {
    const x = (tract.i + rnd(tract.i * 4096 + k, tract.j, 31)) * HALF, y = (tract.j + rnd(tract.i * 4096 + k, tract.j, 32)) * HALF, s = rnd(tract.i * 4096 + k, tract.j, 33);
    const canopy = tract.kind === 'open' ? grainOf(blocks, x, y, 2400, 0.3, 2) - 0.67 : grainOf(soft, x, y, 118, 0.2, 2) - 0.63;
    if (canopy < 0 || !clearOfMiles(x, y, 18) || place.taken(x, y, 6)) continue;
    out.push({ x, y, w: 6.5 + 6 * s, h: 6 + 7 * s, seed: s });
  }
  return out;
}

// How far a place is from the nearest runway's line, m: the country shader's offRunways().
export const offRunways = (x, y) => Math.min(Math.abs(x), Math.abs(x + 365), Math.abs(x + 2310), Math.abs(x + 2676), Math.abs(x - 1515), Math.abs((x - 555) * 0.711 + (y + 479) * 0.703), Math.abs((x + 5341) * 0.755 + (y + 676) * 0.656));

/** The copses along the airfield's fence, where the painter has them: trees, as treesOf gives them. */
export function fence(blocks, count, seed = 1974) {
  const out = [];
  for (let k = 0; k < count; k++) {
    const x = -900 + (rnd(k, seed, 41) - 0.5) * 7000, y = -1150 + (rnd(k, seed, 42) - 0.5) * 8600, s = rnd(k, seed, 43);
    if (Math.max(Math.abs(x + 900) - 3500, Math.abs(y + 1150) - 4300) < -780 || offRunways(x, y) < 250 || grainOf(blocks, x, y, 900, 0.45, 2) < 0.66) continue;
    out.push({ x, y, w: 10 + 8 * s, h: 11 + 8 * s, seed: s });
  }
  return out;
}

// ---- drawn --------------------------------------------------------------------------------------------------
const COMMON = /* glsl */ `
  const float RE = ${RE.toFixed(1)};
  uniform vec3 uEarthC;
  uniform vec3 uSun;
  uniform float uAlt;
  uniform float uSunE;
`;
const SEEN = /* glsl */ `
  // The light on a face: the Sun's, the sky's by how much of it the face is open to, and what the sunlit grass hands back
  // up, without which a wall in shadow would be black.
  vec3 lightOn(vec3 n, float soft) {
    float mus = dot(uUp, uSun), up = dot(n, uUp);
    vec3 sun = airSun(0.0, mus), sky = airSky(mus);
    return sun * max(mix(dot(n, uSun), 1.0, soft), 0.0) + sky * (0.6 + 0.4 * up) + (0.5 - 0.5 * up) * vec3(0.26, 0.23, 0.15) * (sun * max(mus, 0.0) + sky);
  }
  // and the air before it, as the globe's own shader has it
  vec3 seenIn(vec3 back, vec3 world) {
    float dist = length(world);
    vec3 d = world / dist, through;
    vec3 T = exp(-dist * (AIR_R * exp(-0.5 * uAlt / 8000.0) + AIR_MX * exp(-0.5 * uAlt / 1200.0)));
    vec3 veil = skyLight(normalize(d - uUp * (dot(d, uUp) - 0.004)), false, dot(d, uSun), through) * (1.0 - T) / max(1.0 - through, vec3(0.02));
    return print(uSunE * (back * T + veil));
  }
`;
const BOX_VERTEX = /* glsl */ `
  attribute vec4 box;          // half its width and depth, its height, a roof's pitch
  attribute vec4 stand;        // m east and north, the turn's cosine and sine
  attribute vec3 tone;
  uniform float uKeep;         // how much of these stands: they sink into the painting as the eye climbs away
  uniform vec3 uEyeAt;         // the eye, m east and north of the start, and how far round it these stand
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vTone;
  varying vec2 vWall;          // m along the face and up it
  void main() {
    float round_ = distance(stand.xy, uEyeAt.xy), keep = uKeep * (1.0 - smoothstep(0.8, 1.0, round_ / uEyeAt.z));
    float ridge = position.y > 0.75 ? 1.0 : 0.0, eaves = box.z * keep, up = position.y <= 0.0 ? 0.0 : eaves + ridge * box.w * keep;
    vec3 s = vec3(position.x * box.x, up, position.z * box.y);
    vec2 q = vec2(s.x * stand.z - s.z * stand.w, s.x * stand.w + s.z * stand.z);
    vec3 at = vec3(stand.x + q.x, s.y - dot(stand.xy, stand.xy) / (2.0 * ${RE.toFixed(1)}), -(stand.y - q.y));
    vec3 n = normal;
    if (normal.y > 0.1) n = normalize(vec3(0.0, box.y, sign(normal.z) * box.w));   // the two slopes of a roof, or a flat one
    vNormal = vec3(n.x * stand.z - n.z * stand.w, n.y, n.x * stand.w + n.z * stand.z);
    vec4 w = modelMatrix * vec4(at, 1.0);
    vWorld = w.xyz;
    vTone = tone;
    vWall = vec2(abs(normal.x) > 0.5 ? s.z : s.x, normal.y > 0.1 ? -1.0 : s.y);
    gl_Position = keep > 0.004 ? projectionMatrix * viewMatrix * w : vec4(2.0, 2.0, 2.0, 1.0);
  }
`;
const BOX_FRAGMENT = /* glsl */ `
  precision highp float;
  ${COMMON}
  ${AIR_GLSL}
  ${SKY_VIEW_GLSL}
  ${PRINT_GLSL}
  ${SEEN}
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vTone;
  varying vec2 vWall;
  void main() {
    // brick, siding or stone, by the house; a darker band of windows and doors, where they are big enough to see
    float kind = fract(vTone.r * 977.0 + vTone.g * 311.0), lod = length(vWorld);
    vec3 wall = kind < 0.45 ? vec3(0.27, 0.17, 0.125) : kind < 0.75 ? vec3(0.36, 0.33, 0.28) : vec3(0.30, 0.27, 0.225);
    float pane = step(0.9, vWall.y) * step(vWall.y, 2.3) * step(0.55, fract(vWall.x / 3.3)) * (1.0 - smoothstep(250.0, 600.0, lod));
    vec3 tone = vWall.y < 0.0 ? vTone * 1.2 : wall * (1.0 - 0.72 * pane);
    gl_FragColor = vec4(seenIn(tone * lightOn(normalize(vNormal), 0.0) / 3.14159265, vWorld), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
const TREE_VERTEX = /* glsl */ `
  attribute vec4 tree;         // m east and north, across, high
  attribute float seed;
  uniform float uKeep;
  uniform vec3 uEyeAt;
  varying vec3 vWorld;
  varying vec2 vAt;
  varying float vSeed;
  varying vec3 vRight;
  varying vec3 vOver;
  void main() {
    float round_ = distance(tree.xy, uEyeAt.xy), keep = uKeep * (1.0 - smoothstep(0.8, 1.0, round_ / uEyeAt.z));
    vec4 w = modelMatrix * vec4(tree.x, tree.w * 0.56 * keep - dot(tree.xy, tree.xy) / (2.0 * ${RE.toFixed(1)}), -tree.y, 1.0);
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), over = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    w.xyz += keep * (right * position.x * tree.z * 0.56 + over * position.y * tree.w * 0.5);
    vWorld = w.xyz;
    vAt = position.xy;
    vSeed = seed;
    vRight = right;
    vOver = over;
    gl_Position = keep > 0.004 ? projectionMatrix * viewMatrix * w : vec4(2.0, 2.0, 2.0, 1.0);
  }
`;
const TREE_FRAGMENT = /* glsl */ `
  precision highp float;
  ${COMMON}
  ${AIR_GLSL}
  ${SKY_VIEW_GLSL}
  ${PRINT_GLSL}
  ${SEEN}
  varying vec3 vWorld;
  varying vec2 vAt;
  varying float vSeed;
  varying vec3 vRight;
  varying vec3 vOver;
  float h(float k) { return fract(sin(vSeed * 91.7 + k * 12.99) * 43758.5453); }
  void main() {
    // a crown of five billows, each a ball that takes the light on its own
    float best = -1.0;
    vec3 n = vec3(0.0, 0.0, 1.0);
    for (int i = 0; i < 5; i++) {
      float k = float(i), a = 6.2832 * (k * 0.2 + 0.13 * h(k)), far = i == 0 ? 0.0 : 0.42 + 0.12 * h(k + 9.0), r = 0.44 + 0.13 * h(k + 5.0);
      vec2 q = (vAt - vec2(cos(a), sin(a)) * far) / r;
      float z = 1.0 - dot(q, q);
      if (z > 0.0) { float front = sqrt(z) * r + 0.1 * h(k + 3.0); if (front > best) { best = front; n = vec3(q, sqrt(z)); } }
    }
    if (best < 0.0) discard;
    vec3 toEye = cross(vRight, vOver), N = normalize(n.x * vRight + n.y * vOver + n.z * toEye);
    // leaves let light through: a crown's far side from the Sun is never as dark as a wall's
    vec3 tone = mix(vec3(0.080, 0.092, 0.036), vec3(0.150, 0.105, 0.045), h(21.0) * h(22.0)) * (0.75 + 0.5 * h(23.0));
    gl_FragColor = vec4(seenIn(tone * lightOn(N, 0.24) / 3.14159265, vWorld), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// A box with no floor and, over it, the two slopes of a roof whose pitch may be nought.
function boxGeometry() {
  const at = [], n = [], quad = (a, b, c, d, m) => { for (const p of [a, b, c, a, c, d]) { at.push(...p); n.push(...m); } };
  quad([-1, 0, 1], [1, 0, 1], [1, 0.5, 1], [-1, 0.5, 1], [0, 0, 1]);
  quad([1, 0, -1], [-1, 0, -1], [-1, 0.5, -1], [1, 0.5, -1], [0, 0, -1]);
  quad([1, 0, 1], [1, 0, -1], [1, 0.5, -1], [1, 0.5, 1], [1, 0, 0]);
  quad([-1, 0, -1], [-1, 0, 1], [-1, 0.5, 1], [-1, 0.5, -1], [-1, 0, 0]);
  quad([-1, 0.5, 1], [1, 0.5, 1], [1, 1, 0], [-1, 1, 0], [0, 1, 1]);
  quad([1, 0.5, -1], [-1, 0.5, -1], [-1, 1, 0], [1, 1, 0], [0, 1, -1]);
  for (const x of [1, -1]) for (const [p, m] of [[[x, 0.5, x], [x, 0, 0]], [[x, 0.5, -x], [x, 0, 0]], [[x, 1, 0], [x, 0, 0]]]) { at.push(...p); n.push(...m); }
  return { at, n };
}

const BELT = { reach: 9000, trees: 14000, seen: 22000 };   // m from the start: the sheds and the belt of trees always there; how many; from how far
const ROUND = { high: 900, gone: 1500 };     // m: as the eye climbs from one height to the next the houses and trees round it sink away

export class Standing {
  // uniforms: the globe's own; start: [lat, lon]
  constructor(uniforms, start) {
    this.start = start;
    this.uniforms = uniforms;
    this.group = new THREE.Group();
    this.group.name = 'orbit.standing';
    this.share = 0;
    this.cache = new Map();
    this.at = '';
    const of = (vertexShader, fragmentShader, own) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...uniforms, ...own }, side: THREE.DoubleSide });
    this.belt = { uKeep: { value: 1 }, uEyeAt: { value: new THREE.Vector3(0, 0, 1e9) } };
    this.round = { uKeep: { value: 1 }, uEyeAt: { value: new THREE.Vector3(0, 0, 1) } };
    this.materials = { sheds: of(BOX_VERTEX, BOX_FRAGMENT, this.belt), belt: of(TREE_VERTEX, TREE_FRAGMENT, this.belt), homes: of(BOX_VERTEX, BOX_FRAGMENT, this.round), trees: of(TREE_VERTEX, TREE_FRAGMENT, this.round) };
  }

  boxes(name, all) {
    const { at, n } = this.box || (this.box = boxGeometry()), g = new THREE.InstancedBufferGeometry(), f = (a, k) => new THREE.InstancedBufferAttribute(Float32Array.from(a), k);
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute('box', f(all.flatMap((b) => [b.w, b.d, b.h, b.seed === undefined ? 0 : 1.6 + 1.2 * b.seed]), 4));
    g.setAttribute('stand', f(all.flatMap((b) => [b.x, b.y, Math.cos(b.turn), Math.sin(b.turn)]), 4));
    g.setAttribute('tone', f(all.flatMap((b) => b.tone), 3));
    this.put(name, g, all.length);
  }

  crowns(name, all) {
    const g = new THREE.InstancedBufferGeometry(), f = (a, k) => new THREE.InstancedBufferAttribute(Float32Array.from(a), k);
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setAttribute('tree', f(all.flatMap((t) => [t.x, t.y, t.w, t.h]), 4));
    g.setAttribute('seed', f(all.map((t) => t.seed), 1));
    this.put(name, g, all.length);
  }

  put(name, geometry, count) {
    geometry.instanceCount = count;
    let m = this.group.children.find((c) => c.name === name);
    if (!m) { m = Object.assign(new THREE.Mesh(geometry, this.materials[name]), { name, frustumCulled: false }); this.group.add(m); } else { m.geometry.dispose(); m.geometry = geometry; }
    m.userData.count = count;
  }

  // The noise the maps were painted with, the tier's share of trees, and how far round the eye the houses stand, m (0:
  // none); laid out afresh when any changes.
  set(blocks, share, homes) {
    if (this.blocks === blocks && this.share === share && this.homes === homes) return;
    Object.assign(this, { blocks, share, homes, soft: smaller(blocks, blocks.n >> 1), softer: smaller(blocks, blocks.n >> 2), place: this.place || placeOf(this.start[0]), at: '' });
    this.cache.clear();
    const n = Math.ceil(BELT.reach / HALF), tracts = [];
    for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) { const t = tractAt(this.place, i, j); if (t.kind && Math.hypot(t.x, t.y) < BELT.reach) tracts.push(t); }
    this.boxes('sheds', tracts.filter((t) => t.kind === 'works').flatMap((t) => shedsOf(this.place, t)));
    // tall ones, and thickest by the airfield's fence, whence the runway sees them
    const wooded = tracts.filter((t) => t.kind !== 'works').map((t) => ({ t, by: Math.max(Math.abs(t.x + 900) - 3500, Math.abs(t.y + 1150) - 4300) < 2100 ? 4 : 1 })), all = wooded.reduce((a, b) => a + b.by, 0);
    this.crowns('belt', fence(this.blocks, Math.round(24000 * share)).concat(wooded.flatMap(({ t, by }) => treesOf(this.place, t, this.blocks, this.soft, Math.ceil((BELT.trees * share * 2.7 * by) / Math.max(1, all))).map((b) => ({ ...b, w: b.w * 1.5, h: b.h * 1.5 })))));
  }

  // The tracts round the eye, laid out as it comes to them and kept for a while.
  near(east, north) {
    const I = Math.floor(east / HALF), J = Math.floor(north / HALF), at = `${I},${J}`;
    if (at === this.at) return;
    this.at = at;
    const n = Math.ceil(this.homes / HALF), homes = [], trees = [];
    for (let i = I - n; i <= I + n; i++) for (let j = J - n; j <= J + n; j++) {
      const key = `${i},${j}`;
      let c = this.cache.get(key);
      if (!c) {
        const t = tractAt(this.place, i, j);
        c = { homes: t.kind === 'homes' ? homesOf(this.place, t, this.softer) : [], trees: t.kind === 'homes' || t.kind === 'open' ? treesOf(this.place, t, this.blocks, this.soft, Math.round(1500 * this.share)) : [] };
        this.cache.set(key, c);
        if (this.cache.size > 320) this.cache.delete(this.cache.keys().next().value);
      }
      homes.push(...c.homes);
      trees.push(...c.trees);
    }
    this.boxes('homes', homes);
    this.crowns('trees', trees);
  }

  // Each frame: the eye, m east and north of the start and up.
  update(east, north, alt) {
    const off = Math.hypot(east, north), belt = this.share > 0 && alt < 9000 && off < BELT.seen, round = belt && this.homes > 0 && alt < ROUND.gone && off < BELT.reach * 3;
    this.group.visible = belt;
    if (round) this.near(east, north);
    this.belt.uKeep.value = 1 - smooth(5000, 9000, alt);
    this.round.uKeep.value = 1 - smooth(ROUND.high, ROUND.gone, alt);
    this.round.uEyeAt.value.set(east, north, this.homes || 1);
    for (const c of this.group.children) c.visible = c.name === 'sheds' || c.name === 'belt' ? belt : round;
  }
}
