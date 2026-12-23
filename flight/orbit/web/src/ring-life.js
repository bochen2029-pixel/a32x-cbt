// What moves in the open Ring, drawn: the launches and their wakes, the trams, the sheep, the birds (where each is,
// ring-moves.js says), and the water let down the terraces. MIT.

import * as THREE from 'three';
import { DECK_S0, DECK_S1, LAND, POOL, RF, TRAM_C, WATER_M, fallLean, land, wrapS } from './ring-land.js';
import { RING_LIGHT, RING_OUT } from './ring-light.js';
import { TRAMS, TRAM_CAR, boats, flocks, sheep, trams } from './ring-moves.js';

const TAU = 2 * Math.PI;

// ---- drawn: boxes given a shape by what they are ----------------------------------------------------

const BOX = { hull: 0, awning: 1, tram: 2, sheep: 3 };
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
    if (kind < 0.5) {            // a hull: drawn in to the bow, narrower at the keel, its sheer rising forward
      float bow = smoothstep(0.05, 0.5, q.x);
      q.z *= (1.0 - 0.9 * bow) * (0.72 + 0.28 * q.y);
      q.y += 0.35 * bow * q.y;
      n = normalize(n + vec3(0.55 * bow, 0.0, 0.0));
    } else if (kind > 2.5) {     // a sheep: a box with its corners off
      q.xz *= 1.0 - 0.3 * abs(q.y - 0.55);
      n = normalize(vec3(q.x, (q.y - 0.4) * 1.4, q.z) * 2.0 + n * 0.5);
    }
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
    float vis = vVis, night = dusk(vis, dot(up, uSun)), top = step(0.9, dot(n, up));
    if (vAt.z < 0.5) albedo = mix(albedo, vec3(0.42, 0.3, 0.17), top);                              // a wooden deck in a painted hull
    else if (vAt.z < 1.5) { albedo = mix(vTint, vec3(0.75), step(0.5, fract(vAt.x / 1.1)) * top); emit = uGlow * night * 0.9 * step(dot(n, up), -0.5); }
    else if (vAt.z < 2.5) {                                                                        // a tram: a band of windows, lit at night
      float win = step(1.1, vAt.y) * step(vAt.y, 2.5) * (1.0 - top) * step(0.12, fract(vAt.x / 1.7));
      albedo = mix(albedo, vec3(0.04, 0.05, 0.06), win);
      emit = vec3(1.2, 0.86, 0.52) * win * mix(0.05, 1.7, night);
    }
    vec3 colour = albedo * (uSunLight * max(dot(n, uSun), 0.0) * vis + vFill + uGlow * night * 0.1) + emit;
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
  attribute vec4 aAt;          // across it -1..1, along it 0..1, what it is (0 a wake, 1 a sheet, 2 foam), its own number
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
    vec3 up = upAt(vPos);
    float vis = sunReach(vPos, EDGE), a;
    if (vAt.z < 0.5) {           // two arms opening behind the stern, and the churned water between
      float x = abs(vAt.x), arm = exp(-sq((x - 0.12 - 0.8 * vAt.y) / (0.05 + 0.1 * vAt.y))), mid = exp(-sq(x / (0.1 + 0.16 * vAt.y))) * (1.0 - vAt.y);
      a = (0.55 * arm + 0.6 * mid) * pow(max(1.0 - vAt.y, 0.0), 1.4) * (0.6 + 0.7 * vnoise(vec2(vAt.x * 9.0, vAt.y * 22.0 - uTime * 1.5) + vAt.w * 50.0));
    } else if (vAt.z < 1.5) {
      float fallen = sqrt(vAt.y);
      float streak = vnoise(vec2(vAt.x * 14.0 + vAt.w * 40.0, fallen * 9.0 - uTime * 3.1)) * 0.6 + vnoise(vec2(vAt.x * 34.0, fallen * 24.0 - uTime * 7.0)) * 0.4;
      a = smoothstep(0.24, 0.72, streak + 0.24) * (1.0 - smoothstep(0.82, 1.0, abs(vAt.x) + 0.2 * streak * vAt.y)) * 0.86;
    } else {
      float r = length(vAt.xy);
      a = (1.0 - smoothstep(0.35, 1.0, r)) * (0.35 + 0.8 * vnoise(vAt.xy * 7.0 + vec2(vAt.w * 30.0, 0.0) - vAt.xy / max(r, 0.05) * uTime * 0.9));
    }
    if (a < 0.02) discard;
    float night = dusk(vis, dot(up, uSun));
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

    // the boxes: a hull and an awning to a boat, three cars to a tram, a sheep
    this.most = this.boats.length * 2 + TRAMS * 2 * 3 + this.sheep.length;
    this.at = { aFoot: buffer(this.most, 4), aSize: buffer(this.most, 4), aTint: buffer(this.most, 4) };
    this.boxes = mesh(instanced(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), this.most, this.at), material({ vertexShader: VERTEX, fragmentShader: FRAGMENT }), 'open.movers');

    // the wakes, a quad behind each boat, laid each frame; the falls and their foam, once
    const falls = land().falls, sheets = 8;
    const pos = [], at = [], idx = [];
    const quad = (pts, ats) => { const o = pos.length / 3; for (const p of pts) pos.push(...p); for (const a of ats) at.push(...a); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    this.wakes = this.boats.length;
    for (let i = 0; i < this.wakes; i++) quad([[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], [[-1, 0, 0, i / 7], [1, 0, 0, i / 7], [1, 1, 0, i / 7], [-1, 1, 0, i / 7]]);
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
    this.boats.forEach((b, i) => {
      const [s, c, a] = b.at(t), p = P(s, c, WATER_M - 0.25), seen = near(p), w = i * 4;
      const l = 8.5 + (i % 3) * 1.4;
      if (seen) {
        put(p, a, l, 2.5, 1.15, BOX.hull, ...HULLS[i % 4], i / 9);
        put(P(s, c, WATER_M + 1.95), a, l * 0.52, 2.2, 0.16, BOX.awning, ...AWNINGS[(i * 3) % 4], i / 9);
      }
      // the wake, on the water behind the stern: 34 m of it, opening
      const ca = Math.cos(a), sa = Math.sin(a), L = 42, W = 8.5, q = (x, y) => (seen ? P(s + x * ca - y * sa, c + x * sa + y * ca, WATER_M + 0.07) : [0, 0, 0]);
      [q(-l * 0.4, -W), q(-l * 0.4, W), q(-l * 0.4 - L, W), q(-l * 0.4 - L, -W)].forEach((v, k) => this.wakeAt.array.set(v, (w + k) * 3));
    });
    for (const [m, side, way] of trams(t)) for (let k = -1; k <= 1; k++) {
      const s = wrapS(m + k * (TRAM_CAR + 0.5));
      if (s > DECK_S0 - 8 && s < DECK_S1 + 8) continue;   // under the deck
      const p = P(s, side * TRAM_C, 0.35);
      if (near(p, 1.6)) put(p, way > 0 ? 0 : Math.PI, TRAM_CAR, 2.7, 3.3, BOX.tram, 0.62, 0.58, 0.5, 0);
    }
    if (n < this.most) for (const q of this.sheep) if (near(q.p, 0.3) && n < this.most) put(q.p, q.a, 1.25, 0.65, 0.95, BOX.sheep, 0.6, 0.58, 0.52, 0);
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
