// What moves in the open Ring, drawn: the launches and their wakes, the trams, the sheep, the birds (where each is,
// ring-moves.js says), and the water let down the terraces. MIT.

import * as THREE from 'three';
import { DECK_S0, DECK_S1, LAND, POOL, RF, TRAM_C, WATER_M, fallLean, land, wrapS } from './ring-land.js';
import { RING_LIGHT, RING_OUT } from './ring-light.js';
import { MIST } from './ring-mist.js';
import { TRAMS, TRAM_CAR, boats, flocks, sheep, trams } from './ring-moves.js';

const TAU = 2 * Math.PI;

// ---- drawn: boxes given a shape by what they are ----------------------------------------------------

const BOX = { tram: 2, sheep: 3 };
const VERTEX = /* glsl */ `
  ${RING_LIGHT}
  attribute vec4 aFoot;        // its middle on the ground, and which way it faces: rad from spinward toward +y
  attribute vec4 aSize;        // length, width, height, and what it is (BOX)
  attribute vec4 aTint;        // its colour, a number of its own
  varying vec3 vPos;
  varying vec3 vN;
  varying vec4 vAt;            // along it m, up it m, what it is, its own number
  varying vec3 vTint;
  varying vec3 vFill;
  varying float vVis;
  void main() {
    vec3 up = upAt(aFoot.xyz), spin = vec3(-up.z, 0.0, up.x), axis = vec3(0.0, 1.0, 0.0);
    float c = cos(aFoot.w), s = sin(aFoot.w), kind = aSize.w;
    vec3 ahead = spin * c + axis * s, aside = axis * c - spin * s, q = position, n = normal;
    vec3 p = aFoot.xyz + ahead * (q.x * aSize.x) + aside * (q.z * aSize.y) + up * (q.y * aSize.z);
    vN = ahead * n.x + aside * n.z + up * n.y;
    vAt = vec4(q.x * aSize.x, q.y * aSize.z, kind, aTint.w);
    vTint = aTint.rgb;
    vPos = p;
    vVis = sunReach(p + up, EDGE);
    vFill = fillLight(p, vN);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const FRAGMENT = /* glsl */ `
  ${RING_LIGHT}
  varying vec3 vPos;
  varying vec3 vN;
  varying vec4 vAt;
  varying vec3 vTint;
  varying vec3 vFill;
  varying float vVis;
  void main() {
    vec3 n = normalize(vN), up = upAt(vPos), albedo = vTint, emit = vec3(0.0);
    float vis = vVis, night = dusk(dot(up, uSun)), top = step(0.9, dot(n, up));
    if (vAt.z < 2.5) {                                                                        // a tram: a band of windows, lit at night
      float win = step(1.1, vAt.y) * step(vAt.y, 2.5) * (1.0 - top) * step(0.12, fract(vAt.x / 1.7));
      albedo = mix(albedo, vec3(0.04, 0.05, 0.06), win);
      emit = vec3(1.2, 0.86, 0.52) * win * mix(0.05, 1.7, night);
    } else {                                                                                        // a sheep: fleece, a dark face, dark legs
      float dark = max(step(0.66, vAt.x), step(vAt.y, 0.34));
      albedo = mix(albedo * (0.75 + 0.4 * hash12(floor(vec2(vAt.x, vAt.y) * 9.0) + vAt.w * 90.0)), vec3(0.05, 0.043, 0.037), dark);
      albedo *= 0.55 + 0.45 * smoothstep(0.2, 0.9, vAt.y);
    }
    vec3 colour = albedo * (uSunLight * max(dot(n, uSun), 0.0) * vis + vFill + uGlow * night * 0.1) + emit;
    ${RING_OUT}
  }
`;

// A sheep, in lengths of itself: x -0.5 to 0.7 along it, y up from the grass in heights of itself, z across in widths.
function sheepShape() {
  const pos = [], nor = [], idx = [], N = 9, M = 6;
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
    const a = (i / N) * TAU, e = (j / M - 0.5) * Math.PI, n = [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)];
    pos.push(n[0] * 0.5, 0.64 + n[1] * 0.34, n[2] * 0.5); nor.push(...n);
  }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const box = (x0, x1, y0, y1, z0, z1) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), o = pos.length / 3; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); idx.push(...Array.from(g.index.array, (k) => k + o)); g.dispose(); };
  box(0.44, 0.7, 0.68, 0.96, -0.2, 0.2);
  for (const x of [-0.3, 0.28]) for (const z of [-0.28, 0.28]) box(x - 0.05, x + 0.05, 0, 0.4, z - 0.09, z + 0.09);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

// The launches: a slim hull with a sheer to it, a boarded deck, a cabin of varnished wood and glass with a pale roof, and an
// awning on posts over the stern. One shape, 10 m long, scaled to each. Its faces: x along it, y up, z across, metres.
const LOOK = { hull: 0, deck: 1, cabin: 2, roof: 3, awning: 4, lamp: 5 };
function boatShape(fine) {
  const pos = [], nor = [], look = [], idx = [], n = Math.max(4, fine);
  const sheet = (kind, nu, nv, f) => {
    const o = pos.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = f(u, v), e = 1e-3, a = f(Math.min(1, u + e), v), b = f(Math.max(0, u - e), v), c = f(u, Math.min(1, v + e)), d = f(u, Math.max(0, v - e));
      const x = [0, 1, 2].map((k) => a[k] - b[k]), y = [0, 1, 2].map((k) => c[k] - d[k]), m = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...m) || 1;
      pos.push(...p); nor.push(m[0] / l, m[1] / l, m[2] / l); look.push(kind);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  };
  const beam = (u) => 1.28 * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, (u - 0.32) / 0.68), 2.3)), 0.8) * (0.86 + 0.14 * Math.min(1, u / 0.2)), sheer = (u) => 0.82 + 0.42 * u * u;
  for (const g of [-1, 1]) sheet(LOOK.hull, n, 2, (u, v) => [-5 + 10 * u + 0.35 * v * u, -0.3 + v * (sheer(u) + 0.3), g * beam(u) * (0.66 + 0.34 * Math.sqrt(v))]);
  sheet(LOOK.hull, 1, 1, (u, v) => [-5, -0.3 + v * (sheer(0) + 0.3), (2 * u - 1) * beam(0) * (0.66 + 0.34 * Math.sqrt(v))]);
  sheet(LOOK.deck, n, 1, (u, v) => [-5 + 10.35 * u, sheer(u) - 0.07, (2 * v - 1) * beam(u)]);
  const C = [-0.9, 2.3], W = (x) => 0.82 - 0.05 * Math.max(0, x), y0 = 0.8, y1 = 1.95;
  for (const g of [-1, 1]) sheet(LOOK.cabin, 1, 1, (u, v) => { const x = C[0] + u * (C[1] - C[0] - 0.55 * v); return [x, y0 + v * (y1 - y0), g * (W(x) - 0.12 * v)]; });
  sheet(LOOK.cabin, 1, 1, (u, v) => [C[1] - 0.55 * v, y0 + v * (y1 - y0), (2 * u - 1) * (W(C[1]) - 0.12 * v)]);
  sheet(LOOK.cabin, 1, 1, (u, v) => [C[0], y0 + v * (y1 - y0), (2 * u - 1) * (W(C[0]) - 0.12 * v)]);
  sheet(LOOK.roof, 1, 4, (u, v) => [C[0] - 0.15 + u * (C[1] - C[0] - 0.35), y1 + 0.16 * Math.sin(Math.PI * v), (2 * v - 1) * 0.8]);
  sheet(LOOK.awning, 2, 4, (u, v) => [-4.5 + u * 3.3, 2.12 + 0.2 * Math.sin(Math.PI * v), (2 * v - 1) * 1.02]);
  for (const x of [-4.4, -1.3]) for (const g of [-1, 1]) sheet(LOOK.cabin, 1, 1, (u, v) => [x + 0.06 * u, 0.75 + 1.4 * v, g * 0.98]);
  sheet(LOOK.lamp, 1, 1, (u, v) => [2.0 + 0.24 * u, 2.3 + 0.24 * v, 0]);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aLook', new THREE.Float32BufferAttribute(look, 1));
  g.setIndex(idx);
  return g;
}
const BOAT_VERTEX = /* glsl */ `
  ${RING_LIGHT}
  attribute vec4 aFoot;
  attribute vec4 aHull;        // the hull's colour, and how long it is over 10 m
  attribute vec4 aTint;        // the awning's, and a number of its own
  attribute float aLook;
  varying vec3 vPos;
  varying vec3 vN;
  varying vec3 vAt;
  varying float vLook;
  flat varying vec3 vHull;
  flat varying vec4 vTint;
  varying vec3 vFill;
  varying float vVis;
  void main() {
    vec3 up = upAt(aFoot.xyz), spin = vec3(-up.z, 0.0, up.x), axis = vec3(0.0, 1.0, 0.0);
    float c = cos(aFoot.w), s = sin(aFoot.w), roll = 0.02 * sin(uTime * 1.1 + aTint.w * 40.0), trim = 0.012 * sin(uTime * 0.83 + aTint.w * 90.0);
    vec3 ahead = spin * c + axis * s, aside = axis * c - spin * s, q = position * vec3(aHull.w, 1.0, 1.0);
    q.y += q.z * roll + q.x * trim;
    vec3 p = aFoot.xyz + ahead * q.x + aside * q.z + up * q.y;
    vN = ahead * normal.x + aside * normal.z + up * normal.y;
    vAt = position;
    vLook = aLook;
    vHull = aHull.rgb;
    vTint = aTint;
    vPos = p;
    vVis = sunReach(p + up, EDGE);
    vFill = fillLight(p, up);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const BOAT_FRAGMENT = /* glsl */ `
  ${RING_LIGHT}
  ${MIST}
  varying vec3 vPos;
  varying vec3 vN;
  varying vec3 vAt;
  varying float vLook;
  flat varying vec3 vHull;
  flat varying vec4 vTint;
  varying vec3 vFill;
  varying float vVis;
  void main() {
    vec3 n = normalize(vN), up = upAt(vPos), v = normalize(uEye - vPos), emit = vec3(0.0), albedo;
    if (dot(n, v) < 0.0) n = -n;
    float vis = vVis, night = dusk(dot(up, uSun)), gloss = 0.0, px = fwidth(vAt.x), ao = 1.0;
    vec3 wood = vec3(0.3, 0.14, 0.055) * (0.85 + 0.3 * vnoise(vAt.xz * vec2(1.3, 9.0)));
    if (vLook < 0.5) { albedo = mix(vHull, vec3(0.62, 0.6, 0.55), step(0.52, vAt.y - 0.04 * vAt.x)); albedo = mix(vec3(0.12, 0.03, 0.02), albedo, step(0.02, vAt.y)); gloss = 0.6; ao = 0.75 + 0.25 * smoothstep(-0.1, 0.8, vAt.y); }
    else if (vLook < 1.5) { albedo = vec3(0.4, 0.27, 0.14) * (1.0 - 0.35 * step(0.88, fract(vAt.z / 0.16)) * (1.0 - smoothstep(0.02, 0.12, px))); ao = vAt.x > -4.5 && vAt.x < -1.2 ? 0.55 : 0.9; }
    else if (vLook < 2.5) {
      float win = step(1.12, vAt.y) * step(vAt.y, 1.78) * step(0.14, fract(vAt.x / 0.74 + 0.1)) * step(-0.75, vAt.x) * step(vAt.x, 2.4);
      albedo = mix(wood, vec3(0.03, 0.045, 0.055), win);
      emit = vec3(1.2, 0.8, 0.42) * win * night * 1.5;
      gloss = 0.4 + 0.6 * win;
    } else if (vLook < 3.5) { albedo = vec3(0.7, 0.68, 0.62); gloss = 0.2; }
    else if (vLook < 4.5) { albedo = mix(vTint.rgb, vec3(0.74, 0.72, 0.66), step(0.5, fract(vAt.z / 0.41 + 0.25))); emit = uGlow * night * 0.5 * step(dot(normalize(vN), up), 0.0); }
    else { albedo = vec3(0.5); emit = vec3(1.0, 0.9, 0.75) * mix(0.0, 9.0, night); if (length(vAt.xy - vec2(2.12, 2.42)) > 0.12) discard; }
    vec3 r = reflect(-v, n);
    vec3 colour = albedo * (uSunLight * max(dot(n, uSun), 0.0) * vis + vFill * ao * (0.65 + 0.35 * dot(n, up)) + uGlow * night * 0.1) + emit;
    colour += gloss * uSunLight * vis * (0.04 + 0.5 * graze(max(dot(n, v), 0.0))) * 6.0 * pow(max(dot(r, uSun), 0.0), 120.0);
    float hour = mistHour(up, vec3(-up.z, 0.0, up.x));
    if (hour > 0.0) colour = mix(colour, mistLight(v, up, vis), 0.55 * hour * exp(-max(vAt.y, 0.0) * 0.6));
    ${RING_OUT}
  }
`;

// Birds: two wings that beat, white, a pair of triangles each.
const BIRD_VERTEX = /* glsl */ `
  ${RING_LIGHT}
  attribute vec4 aFoot;
  attribute float aBeat;
  varying vec3 vLight;
  void main() {
    vec3 up = upAt(aFoot.xyz), spin = vec3(-up.z, 0.0, up.x), axis = vec3(0.0, 1.0, 0.0);
    float c = cos(aFoot.w), s = sin(aFoot.w), d = distance(uEye, aFoot.xyz);
    vec3 ahead = spin * c + axis * s, aside = axis * c - spin * s;
    float flap = sin(uTime * (7.0 + 2.0 * fract(aBeat * 9.0)) + aBeat * 60.0) * step(0.35, fract(uTime * 0.09 + aBeat * 3.0)), wing = abs(position.x);
    vec3 p = aFoot.xyz + ahead * position.z + aside * position.x * (1.0 - 0.15 * abs(flap)) + up * (wing * flap * 0.55 + 0.1 * wing);
    float vis = sunReach(p, EDGE);
    vLight = vec3(0.75, 0.76, 0.78) * (uSunLight * vis * (0.35 + 0.4 * max(dot(up, uSun), 0.0)) + fillLight(p, up));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    if (d > 900.0) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
  }
`;
const BIRD_FRAGMENT = /* glsl */ `
  varying vec3 vLight;
  void main() {
    gl_FragColor = vec4(vLight, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// White water, seen through: a boat's wake; a fall's sheet, its streaks quickening as it drops; the foam at its foot.
const FOAM_VERTEX = /* glsl */ `
  attribute vec4 aAt;          // across it -1..1, along it 0..1, what it is (0 a wake, 1 a sheet, 2 foam), its own number (a wake: the boat's speed)
  varying vec3 vPos;
  varying vec4 vAt;
  void main() {
    vPos = position;
    vAt = aAt;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    mv.xyz *= 1.0 - 0.012 * step(abs(aAt.z - 1.0), 0.5) - 0.02 * step(0.5, abs(aAt.z - 1.0));   // a little toward the eye: the water under it is drawn in facets
    gl_Position = projectionMatrix * mv;
  }
`;
const FOAM_FRAGMENT = /* glsl */ `
  ${RING_LIGHT}
  varying vec3 vPos;
  varying vec4 vAt;
  void main() {
    if (uNearM.w > 0.0 && vAt.z > 0.5 && distance(vPos, uNear) < uNearM.w + 6.0) discard;   // a fall by someone on foot: ground-falls.js has it
    vec3 up = upAt(vPos);
    float vis = sunReach(vPos, EDGE), a;
    if (vAt.z < 0.5) {
      // A wake, in metres: X from its middle, Y behind the stern. The foam lies still on the water and the boat leaves it: two
      // arms of short crests that open a third as fast as it goes, and the screw's churn between them, soon gone.
      float X = vAt.x * 8.5, Y = vAt.y * 42.0, x = abs(X), run = Y - uTime * vAt.w, arm = x - 0.7 - 0.33 * Y;
      float crest = vnoise(vec2(run * 0.55 + x * 0.9, X * 0.5 + vAt.w * 31.0)), froth = vnoise(vec2(run * 2.3, X * 2.7)) * 0.6 + vnoise(vec2(run * 5.1, X * 5.7)) * 0.4;
      float arms = exp(-sq(arm / (0.12 + 0.018 * Y))) * exp(-Y / 15.0) * smoothstep(0.42, 0.78, crest * 0.75 + froth * 0.5);
      float churn = exp(-sq(X / (0.55 + 0.03 * Y))) * exp(-Y / 6.0) * smoothstep(0.34, 0.8, froth + 0.3 * exp(-Y / 3.0));
      float slick = 0.06 * exp(-sq(X / (0.9 + 0.1 * Y))) * exp(-Y / 16.0);
      a = max(0.62 * max(arms, churn) + slick - 0.02, 0.0);
    } else if (vAt.z < 1.5) {
      float fallen = sqrt(vAt.y);
      float streak = vnoise(vec2(vAt.x * 14.0 + vAt.w * 40.0, fallen * 9.0 - uTime * 3.1)) * 0.6 + vnoise(vec2(vAt.x * 34.0, fallen * 24.0 - uTime * 7.0)) * 0.4;
      a = smoothstep(0.24, 0.72, streak + 0.24) * (1.0 - smoothstep(0.82, 1.0, abs(vAt.x) + 0.2 * streak * vAt.y)) * 0.86;
    } else {
      float r = length(vAt.xy);
      a = (1.0 - smoothstep(0.35, 1.0, r)) * (0.35 + 0.8 * vnoise(vAt.xy * 7.0 + vec2(vAt.w * 30.0, 0.0) - vAt.xy / max(r, 0.05) * uTime * 0.9));
    }
    if (a < 0.004) discard;
    float night = dusk(dot(up, uSun));
    vec3 light = uSunLight * vis * (0.35 + 0.5 * max(dot(up, uSun), 0.0)) + fillLight(vPos, up) * 1.1 + uGlow * night * (vAt.z > 0.5 ? 0.28 : 0.03);
    vec4 air = airLight(vPos, vis);
    gl_FragColor = vec4(vec3(0.8, 0.86, 0.88) * light * air.a + air.rgb, min(a, 0.95));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const frame = (s, h) => { const a = s / RF, r = RF - h; return { o: [r * Math.sin(a), 0, r * Math.cos(a)], spin: [Math.cos(a), 0, -Math.sin(a)], up: [-Math.sin(a), 0, -Math.cos(a)] }; };
const P = (s, c, h) => { const f = frame(s, h); return [f.o[0], c, f.o[2]]; };

export class Life {
  // q: the tier's (OPEN_TIERS): lifeFar, how far off it is drawn, m; birds: whether there are any
  constructor(light, q, tier) {
    this.far = q.lifeFar;
    this.group = new THREE.Group();
    this.boats = boats();
    this.sheep = sheep().map(([s, c, a]) => ({ p: P(s, c, 0), a }));
    this.materials = [];
    const material = (o) => { const m = new THREE.ShaderMaterial({ defines: { TIER: Math.min(tier, 1) }, uniforms: { ...light }, ...o }); this.materials.push(m); return m; };
    const buffer = (n, k) => new THREE.InstancedBufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage);
    const instanced = (g, n, at) => { const o = new THREE.InstancedBufferGeometry(); o.setAttribute('position', g.attributes.position); if (g.attributes.normal) o.setAttribute('normal', g.attributes.normal); if (g.index) o.setIndex(g.index); for (const [k, a] of Object.entries(at)) o.setAttribute(k, a); o.instanceCount = 0; return o; };
    const mesh = (g, m, name) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.name = name; this.group.add(x); return x; };

    // the trams, three cars each, and the sheep
    this.most = TRAMS * 2 * 3;
    const movers = material({ vertexShader: VERTEX, fragmentShader: FRAGMENT }), three = (n) => ({ aFoot: buffer(n, 4), aSize: buffer(n, 4), aTint: buffer(n, 4) });
    this.at = three(this.most);
    this.boxes = mesh(instanced(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), this.most, this.at), movers, 'open.movers');
    this.herd = three(this.sheep.length);
    this.flock = mesh(instanced(sheepShape(), this.sheep.length, this.herd), movers, 'open.sheep');

    this.boatAt = { aFoot: buffer(this.boats.length, 4), aHull: buffer(this.boats.length, 4), aTint: buffer(this.boats.length, 4) };
    const hull = boatShape(q.round);
    for (const [k, a] of Object.entries(this.boatAt)) hull.setAttribute(k, a);
    hull.instanceCount = 0;
    this.launches = mesh(hull, material({ vertexShader: BOAT_VERTEX, fragmentShader: BOAT_FRAGMENT, side: THREE.DoubleSide }), 'open.boats');

    // the wakes, a quad behind each boat, laid each frame; the falls and their foam, once
    const falls = land().falls, sheets = 8;
    const pos = [], at = [], idx = [];
    const quad = (pts, ats) => { const o = pos.length / 3; for (const p of pts) pos.push(...p); for (const a of ats) at.push(...a); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    this.wakes = this.boats.length;
    for (let i = 0; i < this.wakes; i++) quad([[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], [[-1, 0, 0, this.boats[i].speed], [1, 0, 0, this.boats[i].speed], [1, 1, 0, this.boats[i].speed], [-1, 1, 0, this.boats[i].speed]]);
    falls.forEach((f, i) => {
      // from a spout past the lowest terrace's edge, straight down but for the turning of the frame (fallLean), to the pool
      const c = f.side * (LAND - 1.6), drop = f.h - WATER_M + 0.3, own = (i * 0.618) % 1;
      const s = (y) => f.s - fallLean(y * drop), h = (y) => f.h + 0.3 - y * drop, grow = (y) => (f.w / 2) * (1 + 0.14 * y);
      for (let k = 0; k < sheets; k++) {
        const a = (k / sheets) ** 1.3, b = ((k + 1) / sheets) ** 1.3, out = (y) => c - f.side * 1.1 * Math.sqrt(y);
        quad([P(s(a) - grow(a), out(a), h(a)), P(s(a) + grow(a), out(a), h(a)), P(s(b) + grow(b), out(b), h(b)), P(s(b) - grow(b), out(b), h(b))], [[-1, a, 1, own], [1, a, 1, own], [1, b, 1, own], [-1, b, 1, own]]);
      }
      const R = f.w * 0.62 + 1, Q = POOL.b - 0.5, m = s(1), y0 = f.side * POOL.c, H = WATER_M + 0.12;
      quad([P(m - R, y0 - Q, H), P(m + R, y0 - Q, H), P(m + R, y0 + Q, H), P(m - R, y0 + Q, H)], [[-1, -1, 2, own], [1, -1, 2, own], [1, 1, 2, own], [-1, 1, 2, own]]);
    });
    const g = new THREE.BufferGeometry();
    this.wakeAt = new THREE.Float32BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.wakeAt);
    g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 4));
    g.setIndex(idx);
    this.foam = mesh(g, material({ vertexShader: FOAM_VERTEX, fragmentShader: FOAM_FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide }), 'open.foam');
    this.foam.renderOrder = 1;

    if (q.birds) {
      this.flocks = flocks();
      const n = this.flocks.reduce((t, f) => t + f.n, 0), shape = new THREE.BufferGeometry();
      // a wing each side: root fore and aft, elbow, tip
      const w = [];
      for (const k of [-1, 1]) w.push([0, 0, 0.16], [0, 0, -0.14], [k * 0.34, 0, 0.1], [k * 0.34, 0, 0.1], [0, 0, -0.14], [k * 0.72, 0, -0.16]);
      shape.setAttribute('position', new THREE.Float32BufferAttribute(w.flat().map((x) => x * 1.35), 3));
      this.birdAt = { aFoot: buffer(n, 4), aBeat: buffer(n, 1) };
      let i = 0;
      for (const f of this.flocks) for (const o of f.own) this.birdAt.aBeat.array[i++] = o[3];
      this.birds = mesh(instanced(shape, n, this.birdAt), material({ vertexShader: BIRD_VERTEX, fragmentShader: BIRD_FRAGMENT, side: THREE.DoubleSide }), 'open.birds');
    }
    this.last = { t: NaN };
  }

  // Where everything is at the flight's time t, for an eye in the Ring's frame.
  refresh(eye, t) {
    const over = Math.hypot(eye.x, eye.z) > RF - this.far && Math.abs(eye.y) < 500 + this.far;   // within reach of the land at all
    this.group.visible = over;
    if (!over || (this.last.t === t && this.last.x === eye.x && this.last.y === eye.y && this.last.z === eye.z)) return;
    this.last = { t, x: eye.x, y: eye.y, z: eye.z };
    const far = this.far, near = (p, k = 1) => Math.hypot(p[0] - eye.x, p[1] - eye.y, p[2] - eye.z) < far * k;
    let n = 0;
    const put = (p, a, l, w, h, kind, r, g, b, own) => { this.at.aFoot.array.set([p[0], p[1], p[2], a], n * 4); this.at.aSize.array.set([l, w, h, kind], n * 4); this.at.aTint.array.set([r, g, b, own], n * 4); n++; };
    const HULLS = [[0.6, 0.6, 0.57], [0.06, 0.13, 0.24], [0.36, 0.07, 0.05], [0.09, 0.2, 0.15]], AWNINGS = [[0.55, 0.12, 0.08], [0.1, 0.26, 0.36], [0.55, 0.42, 0.12], [0.16, 0.32, 0.2]];
    let m = 0;
    this.boats.forEach((b, i) => {
      const [s, c, a] = b.at(t), p = P(s, c, WATER_M), seen = near(p), w = i * 4;
      const l = 8.5 + (i % 3) * 1.4;
      if (seen) {
        this.boatAt.aFoot.array.set([p[0], p[1], p[2], a], m * 4);
        this.boatAt.aHull.array.set([...HULLS[i % 4], l / 10], m * 4);
        this.boatAt.aTint.array.set([...AWNINGS[(i * 3) % 4], (i * 0.618) % 1], m++ * 4);
      }
      // the wake, on the water behind the stern: 34 m of it, opening
      const ca = Math.cos(a), sa = Math.sin(a), L = 42, W = 8.5, q = (x, y) => (seen ? P(s + x * ca - y * sa, c + x * sa + y * ca, WATER_M + 0.07) : [0, 0, 0]);
      [q(-l * 0.4, -W), q(-l * 0.4, W), q(-l * 0.4 - L, W), q(-l * 0.4 - L, -W)].forEach((v, k) => this.wakeAt.array.set(v, (w + k) * 3));
    });
    this.launches.geometry.instanceCount = m;
    this.launches.visible = m > 0;
    for (const a of Object.values(this.boatAt)) a.needsUpdate = true;
    for (const [mid, side, way] of trams(t)) for (let k = -1; k <= 1; k++) {
      const s = wrapS(mid + k * (TRAM_CAR + 0.5));
      if (s > DECK_S0 - 8 && s < DECK_S1 + 8) continue;   // under the deck
      const p = P(s, side * TRAM_C, 0.35);
      if (near(p, 1.6)) put(p, way > 0 ? 0 : Math.PI, TRAM_CAR, 2.7, 3.3, BOX.tram, 0.62, 0.58, 0.5, 0);
    }
    let w = 0;
    for (const q of this.sheep) if (near(q.p, 0.3)) { this.herd.aFoot.array.set([...q.p, q.a], w * 4); this.herd.aSize.array.set([1.15, 0.62, 0.92, BOX.sheep], w * 4); this.herd.aTint.array.set([0.6, 0.57, 0.5, (w * 0.618) % 1], w++ * 4); }
    this.flock.geometry.instanceCount = w;
    this.flock.visible = w > 0;
    for (const a of Object.values(this.herd)) a.needsUpdate = true;
    this.boxes.geometry.instanceCount = n;
    this.boxes.visible = n > 0;
    for (const a of Object.values(this.at)) a.needsUpdate = true;
    this.wakeAt.needsUpdate = true;
    if (this.birds) {
      let i = 0;
      for (const f of this.flocks) for (const [lag, off, lift] of f.own) {
        const u = f.from + f.way * ((t * 8.5) / f.R - lag), R = f.R + off, s = f.s + R * Math.cos(u), c = f.c + 0.8 * R * Math.sin(u);
        this.birdAt.aFoot.array.set([...P(s, c, f.up + lift + 2 * Math.sin(t * 0.21 + lag * 9)), Math.atan2(0.8 * Math.cos(u) * f.way, -Math.sin(u) * f.way)], i++ * 4);
      }
      this.birds.geometry.instanceCount = i;
      this.birdAt.aFoot.needsUpdate = true;
    }
  }

  // where the i-th tram is at time t, m round the floor: for whoever wants to look at one
  tramAt(t, i) { return trams(t)[i][0]; }

  dispose() {
    for (const m of this.group.children) m.geometry.dispose();
    for (const m of this.materials) m.dispose();
  }
}
