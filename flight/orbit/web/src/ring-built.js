// What is built on the open Ring's land: the houses, one shape drawn as many times as stand near the eye, each its
// own length, height, roof and colours; and the few things there is one of each (the halls, the glasshouses, the
// round garden's dome, the turn clock's mast, the bridges, the jetties), one mesh for all of them. MIT.

import * as THREE from 'three';
import { LAND, RF, ROUND, STEP_W, WATER_M, bridgeRise, civicTall, heightAt, land, wrapS } from './ring-land.js';
import { roofOf } from './ring-land-paint.js';
import { RING_LIGHT, RING_OUT } from './ring-light.js';

// The walls' washes, a family to each town as their roofs are (ring-land-paint.js, ROOFS)
const WASHES = [
  [[0.62, 0.56, 0.46], [0.66, 0.61, 0.53], [0.58, 0.47, 0.35], [0.6, 0.5, 0.42]],
  [[0.6, 0.6, 0.58], [0.5, 0.53, 0.55], [0.62, 0.58, 0.5], [0.4, 0.45, 0.48]],
  [[0.52, 0.42, 0.31], [0.6, 0.55, 0.46], [0.45, 0.33, 0.24], [0.56, 0.5, 0.4]],
  [[0.24, 0.17, 0.11], [0.3, 0.22, 0.15], [0.2, 0.15, 0.1], [0.34, 0.27, 0.19]],
  [[0.62, 0.6, 0.55], [0.56, 0.54, 0.49], [0.64, 0.58, 0.48], [0.5, 0.48, 0.45]],
];

const VERTEX = /* glsl */ `
  ${RING_LIGHT}
  attribute vec2 aFace;        // 0 a long wall, 1 a gable, 2 the roof; and which side of it
  attribute vec4 aFoot;        // the foot of its middle, the Ring's frame; its length's turn from along the band
  attribute vec4 aSize;        // length, width, height to the eaves, the ridge over them
  attribute vec4 aRoof;        // the roof's colour, a number 0..1 of its own
  attribute vec3 aWash;        // the walls'
  varying vec3 vPos;
  varying vec3 vN;
  varying vec4 vAt;            // along the face m, up m, the face, the eaves' height
  varying vec4 vRoof;
  varying vec3 vWash;
  varying vec3 vFill;
  varying float vVis;
  varying float vLong;
  void main() {
    vec3 up = upAt(aFoot.xyz), spin = vec3(-up.z, 0.0, up.x) , axis = vec3(0.0, 1.0, 0.0);
    float c = cos(aFoot.w), s = sin(aFoot.w);
    vec3 along = spin * c + axis * s, across = axis * c - spin * s;
    vec3 q = position;           // x along, z across: -0.5..0.5; y: 0 the foot, 1 the eaves, 2 the ridge
    float l = aSize.x, w = aSize.y, h = q.y < 0.5 ? -1.5 : q.y < 1.5 ? aSize.z : aSize.z + aSize.w;
    if (aFace.x > 1.5) {         // the roof goes out past the walls
      l += 0.9;
      if (q.y < 1.5) h -= 0.55 * aSize.w / (0.5 * w);
      w += 1.1;
    }
    vec3 p = aFoot.xyz + along * (q.x * l) + across * (q.z * w) + up * h;
    vN = aFace.x < 0.5 ? across * aFace.y : aFace.x < 1.5 ? along * aFace.y : normalize(up * (0.5 * aSize.y) + across * aFace.y * aSize.w);
    vAt = vec4(aFace.x < 0.5 ? q.x * l : q.z * w, h, aFace.x, aSize.z);
    vLong = aFace.x < 0.5 ? aSize.x : aSize.y;
    vPos = p;
    vRoof = aRoof;
    vWash = aWash;
    vVis = sunReach(p + up * 0.5, EDGE);
    vFill = fillLight(p, vN);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  ${RING_LIGHT}
  varying vec3 vPos;
  varying vec3 vN;
  varying vec4 vAt;
  varying vec4 vRoof;
  varying vec3 vWash;
  varying vec3 vFill;
  varying float vVis;
  varying float vLong;
  void main() {
    vec3 n = normalize(vN), up = upAt(vPos), albedo, emit = vec3(0.0);
    float vis = vVis, sunUp = dot(up, uSun), night = dusk(vis, sunUp);
    if (vAt.z > 1.5) {
      // tiles in courses, no two houses' alike; a flat roof is a garden
      float d = fwidth(vAt.x), course = 1.0 - smoothstep(0.1, 0.5, d);
      albedo = vRoof.rgb * (0.9 + 0.2 * vnoise(vAt.xx * 0.7 + vRoof.a * 90.0));
      albedo *= 1.0 - 0.22 * course * step(0.72, fract(vAt.x / 0.36));
      if (dot(n, up) > 0.995) albedo = mix(vec3(0.1, 0.135, 0.05), vec3(0.34, 0.31, 0.27), step(0.55, fract(vRoof.a * 13.0)));
    } else {
      float bays = max(1.0, floor(vLong / 2.9)), x = (vAt.x / vLong + 0.5) * bays, storey = 3.05, y = (vAt.y - 0.5) / storey;
      vec2 id = vec2(floor(x), floor(y)), u = vec2(fract(x), fract(y));
      float dx = fwidth(x), dy = fwidth(y), sharp = 1.0 - smoothstep(0.35, 0.9, max(dx, dy));
      vec2 lo = vec2(0.3, 0.26), hi = vec2(0.7, 0.8);
      if (id.y < 0.5) { lo = vec2(0.2, 0.0); hi = vec2(0.8, 0.78); }                       // the ground floor: doors and wide windows
      vec2 e = vec2(max(dx, 0.02), max(dy, 0.02)) * 0.75;
      float win = smoothstep(lo.x - e.x, lo.x + e.x, u.x) * (1.0 - smoothstep(hi.x - e.x, hi.x + e.x, u.x)) * smoothstep(lo.y - e.y, lo.y + e.y, u.y) * (1.0 - smoothstep(hi.y - e.y, hi.y + e.y, u.y));
      float in_ = step(0.0, y) * step(vAt.y, vAt.w - 0.4);
      float cover = mix(0.22, win, sharp) * in_;
      albedo = vWash * (0.94 + 0.12 * vnoise(vPos.xy * 0.35));
      albedo *= 0.62 + 0.38 * smoothstep(-0.2, 2.2, vAt.y);                                 // darker at the foot
      albedo *= 1.0 - 0.3 * smoothstep(vAt.w - 0.9, vAt.w, vAt.y) * step(0.01, vAt.w);      // and under the eaves
      // a frame round each window, and its shutters in the house's own colour
      vec2 g = vec2(0.09, 0.05);
      float frame_ = smoothstep(lo.x - g.x - e.x, lo.x - g.x + e.x, u.x) * (1.0 - smoothstep(hi.x + g.x - e.x, hi.x + g.x + e.x, u.x)) * smoothstep(lo.y - g.y - e.y, lo.y - g.y + e.y, u.y) * (1.0 - smoothstep(hi.y + g.y - e.y, hi.y + g.y + e.y, u.y)) * in_ * sharp;
      albedo = mix(albedo, mix(vWash * 1.25, vRoof.rgb * 1.2 + 0.03, step(0.5, fract(vRoof.a * 5.0))), frame_ * 0.75);
      albedo = mix(albedo, vec3(0.035, 0.045, 0.055), cover);
      float lamp = hash12(id + floor(vec2(vRoof.a * 917.0, vAt.z * 31.0 + (vN.y > 0.0 ? 7.0 : 0.0)) + 0.5));   // whole numbers: a hash of a value a hair off from pixel to pixel is noise
      float on = mix(0.42, step(lamp, 0.5), sharp);
      vec3 tint = mix(uGlow, vec3(1.0, 0.8, 0.56), fract(lamp * 9.0) * 0.8);
      emit = tint * cover * on * night * mix(1.5, 1.9, fract(lamp * 5.0));
    }
    vec3 colour = albedo * (uSunLight * max(dot(n, uSun), 0.0) * vis + vFill * (vAt.z > 1.5 ? 1.0 : 0.85) + uGlow * night * 0.16 * exp(-max(vAt.y, 0.0) * 0.22)) + emit;
    ${RING_OUT}
  }
`;

// The house's shape: two long walls, two gables with their peaks, two slopes. x along, y 0 foot 1 eaves 2 ridge, z across.
function houseShape() {
  const pos = [], face = [], idx = [];
  const quad = (pts, a, b) => { const o = pos.length / 3; for (const p of pts) { pos.push(...p); face.push(a, b); } idx.push(o, o + 1, o + 2); if (pts.length > 3) idx.push(o, o + 2, o + 3); };
  for (const g of [-1, 1]) {
    quad([[-0.5, 0, g / 2], [0.5, 0, g / 2], [0.5, 1, g / 2], [-0.5, 1, g / 2]], 0, g);
    quad([[g / 2, 0, -0.5], [g / 2, 0, 0.5], [g / 2, 1, 0.5], [g / 2, 1, -0.5]], 1, g);
    quad([[g / 2, 1, -0.5], [g / 2, 1, 0.5], [g / 2, 2, 0]], 1, g);
    quad([[-0.5, 1, g / 2], [0.5, 1, g / 2], [0.5, 2, 0], [-0.5, 2, 0]], 2, g);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 2));
  g.setIndex(idx);
  return g;
}

export class Houses {
  constructor(light, q, tier) {
    this.q = q;
    this.material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { TIER: tier }, side: THREE.DoubleSide, uniforms: { ...light } });
    const g = houseShape(), n = q.houses, at = (k) => new THREE.InstancedBufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage);
    this.at = { aFoot: at(4), aSize: at(4), aRoof: at(4), aWash: at(3) };
    for (const [k, a] of Object.entries(this.at)) g.setAttribute(k, a);
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.name = 'open.houses';
    // every house as the shader takes it, once
    this.all = land().houses.map((h) => {
      const a = h.s / RF, r = RF - Math.max(0, heightAt(h.s, h.c)), wash = WASHES[h.tone][Math.floor(((h.seed * 7) % 1) * 3.999)];
      return { x: r * Math.sin(a), y: h.c, z: r * Math.cos(a), foot: [r * Math.sin(a), h.c, r * Math.cos(a), h.a], size: [h.l, h.w, h.h, h.ridge], roof: [...roofOf(h), h.seed], wash };
    });
    this.last = null;
  }

  refresh(eye) {
    if (this.last && Math.hypot(eye.x - this.last.x, eye.y - this.last.y, eye.z - this.last.z) < 20) return;
    this.last = eye.clone();
    const { q, all } = this, far = q.houseFar, near = [];
    for (const h of all) { h.d = Math.hypot(h.x - eye.x, h.y - eye.y, h.z - eye.z); if (h.d < far) near.push(h); }
    if (near.length > q.houses) near.sort((a, b) => a.d - b.d);
    const n = Math.min(near.length, q.houses);
    for (let i = 0; i < n; i++) {
      const h = near[i];
      this.at.aFoot.array.set(h.foot, i * 4);
      this.at.aSize.array.set(h.size, i * 4);
      this.at.aRoof.array.set(h.roof, i * 4);
      this.at.aWash.array.set(h.wash, i * 3);
    }
    this.mesh.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    for (const a of Object.values(this.at)) a.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}

// ---- the things there is one of ------------------------------------------------------------------

const ONE_VERTEX = /* glsl */ `
  ${RING_LIGHT}
  attribute vec3 aLook;        // what it is made of (0 stone, 1 glass on its frame, 2 timber, 3 metal), and where on it, m
  varying vec3 vPos;
  varying vec3 vN;
  varying vec3 vLook;
  varying float vVis;
  varying vec3 vFill;
  void main() {
    vPos = position;
    vN = normal;
    vLook = aLook;
    vVis = sunReach(position + upAt(position) * 0.5, EDGE);
    vFill = fillLight(position, normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const ONE_FRAGMENT = /* glsl */ `
  ${RING_LIGHT}
  varying vec3 vPos;
  varying vec3 vN;
  varying vec3 vLook;
  varying float vVis;
  varying vec3 vFill;
  void main() {
    vec3 n = normalize(vN), v = normalize(uEye - vPos), up = upAt(vPos), emit = vec3(0.0);
    if (dot(n, v) < 0.0) n = -n;
    float vis = vVis, night = dusk(vis, dot(up, uSun)), d = max(fwidth(vLook.y), fwidth(vLook.z)), fine = 1.0 - smoothstep(0.15, 1.0, d);
    vec3 albedo;
    if (vLook.x < 0.5) {
      albedo = vec3(0.5, 0.465, 0.4) * (0.88 + 0.24 * vnoise(vLook.yz * 0.8));
      albedo *= 1.0 - 0.25 * fine * max(step(0.94, fract(vLook.y / 1.6)), step(0.92, fract(vLook.z / 0.8)));
    } else if (vLook.x < 1.5) {
      float bar = max(step(0.9, fract(vLook.y / 2.4)), step(0.9, fract(vLook.z / 2.4)));
      bar = mix(0.19, bar, fine);
      albedo = mix(vec3(0.07, 0.12, 0.06), vec3(0.55, 0.56, 0.54), bar);
      vec3 r = reflect(-v, n);
      float fres = 0.05 + 0.6 * graze(max(dot(v, n), 0.0));
      emit = (1.0 - bar) * (fres * (uEarthLight * smoothstep(0.3, 0.45, dot(r, uEarth)) + uLamp * 2.0) + uSunLight * vis * 9.0 * pow(max(dot(r, uSun), 0.0), 500.0));
      emit += (1.0 - bar) * night * mix(uGlow, vec3(0.85, 0.9, 0.55), 0.55) * 0.75;                 // grown under lamps at night
    } else if (vLook.x < 2.5) albedo = vec3(0.2, 0.145, 0.095) * (0.8 + 0.4 * hash12(floor(vLook.yy / 0.2)));
    else albedo = vec3(0.62, 0.62, 0.6);
    vec3 colour = albedo * (uSunLight * max(dot(n, uSun), 0.0) * vis + vFill + uGlow * night * 0.1) + emit;
    ${RING_OUT}
  }
`;

// Triangles in a place's own axes (x along, y across, h up), bent to the floor: each thing's shape as it is drawn.
class Shapes {
  constructor() { this.pos = []; this.nor = []; this.look = []; this.idx = []; }
  // the frame at (s, c): its length turned `a` from along the band, `base` m over the floor
  frame(s, c, a, base = 0) {
    const t = s / RF, up = [-Math.sin(t), 0, -Math.cos(t)], spin = [Math.cos(t), 0, -Math.sin(t)], ca = Math.cos(a), sa = Math.sin(a), r = RF - base;
    const o = [r * Math.sin(t), c, r * Math.cos(t)], X = [spin[0] * ca, sa, spin[2] * ca], Y = [-spin[0] * sa, ca, -spin[2] * sa];
    return { dir: (x, y, h) => [0, 1, 2].map((i) => X[i] * x + Y[i] * y + up[i] * h), at: (x, y, h) => [0, 1, 2].map((i) => o[i] + X[i] * x + Y[i] * y + up[i] * h) };
  }
  // a grid of points(u, v) -> { p: [x, y, h], n: [x, y, h], look: [along, up] }, nu by nv cells
  sheet(F, look, nu, nv, point) {
    const o = this.pos.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = point(i / nu, j / nv); this.pos.push(...F.at(...q.p)); this.nor.push(...F.dir(...q.n)); this.look.push(look, ...q.look); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; this.idx.push(a, b, c, b, d, c); }
  }
  // a box: x0..x1, y0..y1, h0..h1
  box(F, look, x0, x1, y0, y1, h0, h1) {
    const face = (a, b, c, d, n, l) => { const o = this.pos.length / 3; [a, b, c, d].forEach((p, i) => { this.pos.push(...F.at(...p)); this.nor.push(...F.dir(...n)); this.look.push(look, l[i][0], l[i][1]); }); this.idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    const L = x1 - x0, W = y1 - y0, H = h1 - h0;
    for (const [y, g] of [[y0, -1], [y1, 1]]) face([x0, y, h0], [x1, y, h0], [x1, y, h1], [x0, y, h1], [0, g, 0], [[0, 0], [L, 0], [L, H], [0, H]]);
    for (const [x, g] of [[x0, -1], [x1, 1]]) face([x, y0, h0], [x, y1, h0], [x, y1, h1], [x, y0, h1], [g, 0, 0], [[0, 0], [W, 0], [W, H], [0, H]]);
    face([x0, y0, h1], [x1, y0, h1], [x1, y1, h1], [x0, y1, h1], [0, 0, 1], [[0, 0], [L, 0], [L, W], [0, W]]);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('aLook', new THREE.Float32BufferAttribute(this.look, 3));
    g.setIndex(this.idx);
    return g;
  }
}

// fine: how finely round things are cut (OPEN_TIERS' `round`). They are made in SECTORS parts round the band, a mesh
// each, and only those near the eye are drawn (refresh).
const SECTORS = 24;
export class OneOffs {
  constructor(light, q, tier) {
    this.far = q.houseFar;
    this.group = new THREE.Group();
    this.material = new THREE.ShaderMaterial({ vertexShader: ONE_VERTEX, fragmentShader: ONE_FRAGMENT, defines: { TIER: tier }, side: THREE.DoubleSide, uniforms: { ...light } });
    const step = ROUND / SECTORS, L = land(), mine = (k, s) => Math.floor(wrapS(s) / step) === k;
    for (let k = 0; k < SECTORS; k++) {
      const G = shapesOf({ civic: L.civic.filter((h) => mine(k, h.s)), bridges: L.bridges.filter((b) => mine(k, (b.s0 + b.s1) / 2)), piers: L.piers.filter((b) => mine(k, (b.s0 + b.s1) / 2)), falls: L.falls.filter((f) => mine(k, f.s)) }, q.round, tier);
      if (!G.idx.length) continue;
      const m = new THREE.Mesh(G.geometry(), this.material), a = ((k + 0.5) * step) / RF;
      m.frustumCulled = false;
      m.name = 'open.oneoffs';
      m.userData.mid = [RF * Math.sin(a), RF * Math.cos(a)];
      this.group.add(m);
    }
  }

  refresh(eye) {
    for (const m of this.group.children) { const [x, z] = m.userData.mid; m.visible = Math.hypot(eye.x - x, eye.y, eye.z - z) < this.far + 700; }
  }

  dispose() {
    for (const m of this.group.children) m.geometry.dispose();
    this.material.dispose();
  }
}

function shapesOf(L, fine, tier) {
  const G = new Shapes(), TAU = 2 * Math.PI;
  for (const h of L.civic) {
    const F = G.frame(h.s, h.c, h.a, Math.max(0, heightAt(h.s, h.c)));
    if (h.type === 'hall') {   // a round hall: a colonnade, a drum of windows over it, a low dome
      const R = h.r, H = civicTall(h), drum = H * 0.48;
      G.sheet(F, 0, fine * 2, 1, (u, v) => { const a = u * TAU, r = R; return { p: [r * Math.cos(a), r * Math.sin(a), -1 + v * (H * 0.34 + 1)], n: [Math.cos(a), Math.sin(a), 0], look: [a * r, v * H * 0.34] }; });
      G.sheet(F, 0, fine * 2, 1, (u, v) => { const a = u * TAU, r = R + 0.8 - v * (R * 0.2 + 0.8); return { p: [r * Math.cos(a), r * Math.sin(a), H * 0.34], n: [0, 0, 1], look: [a * R, v * 3] }; });
      G.sheet(F, 1, fine * 2, 1, (u, v) => { const a = u * TAU, r = R * 0.8; return { p: [r * Math.cos(a), r * Math.sin(a), H * 0.34 + v * (drum - H * 0.34)], n: [Math.cos(a), Math.sin(a), 0], look: [a * r, v * 4] }; });
      G.sheet(F, 3, fine * 2, 6, (u, v) => { const a = u * TAU, e = v * Math.PI / 2, r = R * 0.84 * Math.cos(e); return { p: [r * Math.cos(a), r * Math.sin(a), drum + (H - drum) * Math.sin(e)], n: [Math.cos(a) * Math.cos(e) * 0.8, Math.sin(a) * Math.cos(e) * 0.8, Math.sin(e)], look: [a * R, v * 9] }; });
    } else if (h.type === 'dome') {
      const R = h.r, H = civicTall(h);
      G.sheet(F, 1, fine * 2, 8, (u, v) => { const a = u * TAU, e = v * Math.PI / 2, r = R * Math.cos(e); return { p: [r * Math.cos(a), r * Math.sin(a), H * Math.sin(e)], n: [Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)], look: [a * R, e * R] }; });
    } else if (h.type === 'glasshouse') {   // a vault of glass on a low wall
      const W = h.w / 2, H = h.h;
      G.sheet(F, 1, 1, 10, (u, v) => { const e = v * Math.PI, y = -W * Math.cos(e), z = H * Math.pow(Math.sin(e), 0.8); return { p: [(u - 0.5) * h.l, y, z], n: [0, -Math.cos(e) * 1.1, Math.sin(e)], look: [(u - 0.5) * h.l, v * W * 3] }; });
      for (const g of [-1, 1]) G.sheet(F, 1, 10, 1, (u, v) => { const e = u * Math.PI, y = -W * Math.cos(e), z = v * H * Math.pow(Math.sin(e), 0.8); return { p: [g * h.l / 2, y, z], n: [g, 0, 0], look: [y, z] }; });
      G.box(F, 0, -h.l / 2 - 0.3, h.l / 2 + 0.3, -W - 0.3, W + 0.3, -1, 0.7);
    } else if (h.type === 'clock') {   // the turn clock's bar, level along the Ring's axis, on two raked posts: its shadow is the hand
      const H = h.h - 0.7, y = h.w / 2;
      G.box(F, 3, -0.7, 0.7, -y, y, H - 0.7, H + 0.7);
      for (const g of [-1, 1]) G.sheet(F, 3, 8, 1, (u, v) => { const a = u * TAU, r = 1 - 0.55 * v; return { p: [r * Math.cos(a), g * (y - 1.2 + 1.6 * (1 - v)) + r * Math.sin(a), -0.5 + v * (H - 0.1)], n: [Math.cos(a), Math.sin(a), 0], look: [a, v * H] }; });
    }
  }
  // the bridges: a cambered deck on one low arch, a parapet on each side
  for (const b of L.bridges) {
    const ds = b.s1 - b.s0, dc = b.c1 - b.c0, len = Math.hypot(ds, dc), rise = bridgeRise(b), n = Math.max(4, Math.round(fine / 3)), w = b.half;
    const F = G.frame(wrapS((b.s0 + b.s1) / 2), (b.c0 + b.c1) / 2, Math.atan2(dc, ds)), crown = (x) => rise * (1 - (2 * x / len) ** 2), look = b.stone ? 0 : 2;
    const from = -len / 2, soffit = (x) => Math.min(crown(x) - 0.7, WATER_M - 0.4 + (rise - 0.7 - WATER_M + 0.4) * Math.sqrt(Math.max(0, 1 - (2.15 * x / len) ** 2)));
    G.sheet(F, look, n, 1, (u, v) => { const x = from + u * len; return { p: [x, (v - 0.5) * 2 * w, crown(x) + 0.06], n: [2 * rise * 4 * x / (len * len), 0, 1], look: [x, v * w * 2] }; });
    for (const g of [-1, 1]) {
      G.sheet(F, look, n, 1, (u, v) => { const x = from + u * len, h0 = soffit(x); return { p: [x, g * w, h0 + v * (crown(x) + 1.05 - h0)], n: [0, g, 0], look: [x, v * 3] }; });
      if (!tier) continue;
      G.sheet(F, look, n, 1, (u, v) => { const x = from + u * len; return { p: [x, g * (w - 0.35), crown(x) + v * 1.05], n: [0, -g, 0], look: [x, v] }; });
      G.sheet(F, look, n, 1, (u, v) => { const x = from + u * len; return { p: [x, g * (w - 0.35 * v), crown(x) + 1.05], n: [0, 0, 1], look: [x, v] }; });
    }
  }
  for (const f of L.falls) {   // the stone channel each fall leaves the second terrace by, out past the first
    const F = G.frame(f.s, 0, 0), y0 = f.side * (LAND + STEP_W + 1), y1 = f.side * (LAND - 1.5), lo = Math.min(y0, y1), hi = Math.max(y0, y1);
    G.box(F, 0, -f.w / 2 - 0.9, f.w / 2 + 0.9, lo, hi, f.h - 1.1, f.h + 0.25);
    for (const g of [-1, 1]) G.box(F, 0, g * (f.w / 2 + 0.55) - 0.35, g * (f.w / 2 + 0.55) + 0.35, lo, hi, f.h + 0.2, f.h + 0.95);
  }
  for (const b of L.piers) {   // a jetty: a deck of boards on posts
    const ds = b.s1 - b.s0, dc = b.c1 - b.c0, len = Math.hypot(ds, dc), F = G.frame(wrapS((b.s0 + b.s1) / 2), (b.c0 + b.c1) / 2, Math.atan2(dc, ds));
    G.box(F, 2, -len / 2, len / 2, -b.half, b.half, 0.15, 0.45);
    for (let x = -len / 2 + 2; x < len / 2; x += 6) for (const g of [-1, 1]) G.box(F, 2, x - 0.15, x + 0.15, g * b.half - 0.15, g * b.half + 0.15, -3, 1.1);
  }
  return G;
}
