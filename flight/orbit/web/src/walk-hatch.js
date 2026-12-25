// walk-hatch.js — the way out of the craft and back in: a hatch in its left flank under the canopy's tail, open, the cabin's
// light on inside, its door up over it on two struts, and the ladder down from its sill to where the walk's core has its foot
// (OC_WALK_LADDER_X_M, _Y_M). Cut to the skin as craft-shape.js has it, so that it lies in it whatever the hull becomes; in
// the craft's own axes: x forward, y up, z to the right wing, the centre of mass at the origin. The cabin is worked out in
// the opening's shader: whoever looks in sees a room, its floor, its lockers and a seat, from where they stand. MIT.

import * as THREE from 'three';
import { GROUND, halfSpan, topY } from './craft-shape.js';
import { WALK } from './walk-core.js';

const X = WALK.ladderX, WIDE = 0.92, SILL = -0.28, HEAD = 0.94, ROUND = 0.17;   // m: its middle, its width, its foot and its head, its corners
const f = (x) => Number(x).toFixed(4);

// How far out from the middle line the left flank is at x, `y` m up it: where the hull's top comes down to y.
export function flank(x, y) {
  let lo = 0.3, hi = halfSpan(x) - 0.02;
  if (topY(x, -hi) >= y) return hi;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (topY(x, -m) > y) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
// A place on the flank, and the way it faces: u along the craft from the opening's aft side, v up it, 0 to 1 in the opening
function onFlank(u, v, lift = 0) {
  const at = (a, b) => { const x = X + (a - 0.5) * WIDE, y = SILL + b * (HEAD - SILL); return [x, y, -flank(x, y)]; };
  const p = at(u, v), e = 0.02, a = at(u + e, v), b = at(u - e, v), c = at(u, v + e), d = at(u, v - e), U = a.map((x, i) => x - b[i]), V = c.map((x, i) => x - d[i]);
  const n = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]], l = -Math.hypot(...n);   // out of the hull, to the left
  return { p: p.map((x, i) => x + (n[i] / l) * lift), n: n.map((x) => x / l) };
}

function patch(lift, nu, nv, grow = 0) {   // the opening's piece of the skin, a grid, `lift` over it
  const at = [], n = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = -grow + (1 + 2 * grow) * (i / nu), v = -grow + (1 + 2 * grow) * (j / nv), q = onFlank(u, v, lift);
    at.push(...q.p); n.push(...q.n); uv.push(u, v);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

const CUT = /* glsl */ `
  // how far outside the opening's rounded edge a place on it is, m; less than nothing within
  float outside(vec2 uv) { vec2 h = vec2(${f(WIDE / 2)}, ${f((HEAD - SILL) / 2)}), d = abs((uv - 0.5) * 2.0 * h) - h + ${f(ROUND)}; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - ${f(ROUND)}; }
`;
const VERTEX = /* glsl */ `
  varying vec3 vAt;
  varying vec3 vEye;
  varying vec2 vUv;
  void main() {
    vAt = position;
    vUv = uv;
    vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const CABIN = /* glsl */ `
  varying vec3 vAt;
  varying vec3 vEye;
  varying vec2 vUv;
  ${CUT}
  const vec3 LO = vec3(${f(X - 1.25)}, ${f(SILL - 0.05)}, -1.9), HI = vec3(${f(X + 1.2)}, 1.32, 1.02);
  const vec3 LAMP = vec3(${f(X - 0.05)}, 1.25, -0.15);
  float line_(float d, float w, float b) { return clamp((w - abs(d)) / max(b, 1e-4) + 0.5, 0.0, 1.0); }
  // where a line from p along d meets a box, or a long way off; n: the face it meets
  float hits(vec3 p, vec3 d, vec3 lo, vec3 hi, out vec3 n) {
    vec3 a = (lo - p) / d, b = (hi - p) / d, near = min(a, b), far = max(a, b);
    float t = max(max(near.x, near.y), near.z), u = min(min(far.x, far.y), far.z);
    n = -sign(d) * step(near.yzx, near) * step(near.zxy, near);
    return t < u && t > 0.0 ? t : 1e3;
  }
  void main() {
    float e = outside(vUv), px = fwidth(e);
    if (e > 0.0) discard;
    vec3 d = normalize(vAt - vEye), n, m;
    d += step(abs(d), vec3(1e-4)) * 1e-4;
    vec3 far = (mix(LO, HI, step(0.0, d)) - vAt) / d;
    float t = min(min(far.x, far.y), far.z);
    n = -sign(d) * vec3(t == far.x, t == far.y, t == far.z);
    vec3 h = vAt + d * t, c;
    if (n.y > 0.5) c = vec3(0.10, 0.105, 0.11) * (1.0 - 0.35 * line_(fract(h.x * 9.0) - 0.5, 0.12, 0.1));                 // the floor, ribbed
    else if (n.y < -0.5) c = vec3(0.62, 0.61, 0.57);
    else if (abs(n.z) > 0.5) {                                                                                              // the far side: lockers, their latches
      vec2 q = vec2(h.x * 1.9, h.y * 2.3 + 0.1), g = abs(fract(q) - 0.5);
      c = vec3(0.50, 0.50, 0.47) * (1.0 - 0.55 * smoothstep(0.455, 0.475, max(g.x, g.y)));
      c = mix(c, vec3(0.62, 0.20, 0.03), step(abs(fract(q.x) - 0.5), 0.07) * step(abs(fract(q.y) - 0.24), 0.035));
    } else if (n.x < -0.5) {                                                                                                // ahead, the way up to the seats, their panels alight
      c = vec3(0.34, 0.35, 0.36);
      vec2 q = vec2(h.z + 0.02, h.y - 0.42);
      float way = max(abs(q.x) - 0.36, abs(q.y) - 0.66);
      c = mix(c, vec3(0.03, 0.045, 0.06), step(way, 0.0));
    } else c = vec3(0.42, 0.42, 0.40) * (1.0 - 0.4 * line_(fract(h.z * 2.2) - 0.5, 0.012, 0.01));
    // a seat against the far side: its pan, its back, its straps
    float s = hits(vAt, d, vec3(${f(X - 0.62)}, 0.02, 0.36), vec3(${f(X - 0.12)}, 0.12, 0.9), m);
    if (s < t) { t = s; n = m; h = vAt + d * t; c = vec3(0.09, 0.13, 0.17); }
    s = hits(vAt, d, vec3(${f(X - 0.62)}, 0.12, 0.78), vec3(${f(X - 0.12)}, 0.92, 0.92), m);
    if (s < t) { t = s; n = m; h = vAt + d * t; c = mix(vec3(0.09, 0.13, 0.17), vec3(0.66, 0.30, 0.04), step(abs(abs(h.x - ${f(X - 0.37)}) - 0.12), 0.022)); }
    vec3 to = LAMP - h;
    float l2 = dot(to, to), lit = max(dot(n, to) / sqrt(l2), 0.0) / (0.35 + l2) + 0.16;
    vec3 light = vec3(1.0, 0.80, 0.56) * lit * 1.25, colour = c * light;
    float tube = max(abs(h.x - LAMP.x) - 0.5, abs(h.z - LAMP.z) - 0.045);
    if (n.y < -0.5) colour += vec3(1.0, 0.84, 0.62) * 4.5 * smoothstep(0.02, 0.0, tube);
    if (n.x < -0.5) { vec2 q = floor(vec2(h.z * 16.0, h.y * 16.0)); colour += step(abs(h.z + 0.02), 0.30) * step(abs(h.y - 0.36), 0.22) * vec3(0.10, 0.42, 0.50) * step(0.72, fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453)); }
    // the opening's own thickness: its reveal, and the seal round it
    colour = mix(colour, vec3(0.30, 0.25, 0.19) * (0.5 + 0.5 * vUv.y), smoothstep(-0.055 - px, -0.055 + px, e));
    colour = mix(colour, vec3(0.012), smoothstep(-0.018 - px, -0.018 + px, e));
    gl_FragColor = vec4(colour, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// A round member through places in the craft's axes
function rod(points, r, sides = 8) {
  const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.2);
  return new THREE.TubeGeometry(path, Math.max(1, (points.length - 1) * 6), r, sides, false);
}

export function hatchway() {
  const g = new THREE.Group();
  g.name = 'walk.ladder';
  const metal = new THREE.MeshStandardMaterial({ color: 0xaeb4bb, roughness: 0.35, metalness: 0.75 }), grip = new THREE.MeshStandardMaterial({ color: 0xd8a21c, roughness: 0.6, metalness: 0.1 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xd4d6d8, roughness: 0.42, metalness: 0.05, side: THREE.DoubleSide }), lining = new THREE.MeshStandardMaterial({ color: 0x8a8d8c, roughness: 0.7, metalness: 0.05, emissive: 0x3a2a18, side: THREE.DoubleSide });
  const add = (geometry, material, shadow = true) => { const m = new THREE.Mesh(geometry, material); m.castShadow = m.receiveShadow = shadow; g.add(m); return m; };
  // the opening, a hair over the skin, and the lip round it
  add(patch(0.010, 14, 18), new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: CABIN }), false);
  const h = [WIDE / 2, (HEAD - SILL) / 2], ring = [];
  for (let k = 0; k < 4; k++) for (let i = 0; i <= 5; i++) {   // its rounded edge, once round, in m from its middle
    const a = ((k + i / 5) * Math.PI) / 2, sx = k === 0 || k === 3 ? 1 : -1, sy = k < 2 ? 1 : -1;
    ring.push([sx * (h[0] - ROUND) + ROUND * Math.cos(a), sy * (h[1] - ROUND) + ROUND * Math.sin(a)]);
  }
  const edge = (m, grow, lift) => { const l = Math.hypot(...m), k = (l + grow) / l; return onFlank(0.5 + (m[0] * k) / WIDE, 0.5 + (m[1] * k) / (HEAD - SILL), lift).p; };
  const lip = [], lipIdx = [];
  ring.forEach((m, i) => {
    lip.push(...edge(m, 0, 0.004), ...edge(m, 0.012, 0.026), ...edge(m, 0.05, 0.026), ...edge(m, 0.062, 0.004));
    const a = i * 4, b = ((i + 1) % ring.length) * 4;
    for (let q = 0; q < 3; q++) lipIdx.push(a + q, a + q + 1, b + q, b + q, a + q + 1, b + q + 1);
  });
  const lipG = new THREE.BufferGeometry();
  lipG.setAttribute('position', new THREE.Float32BufferAttribute(lip, 3));
  lipG.setIndex(lipIdx);
  lipG.computeVertexNormals();
  add(lipG, skin);
  // the door: the piece of skin that was here, swung up about its head
  const hinge = onFlank(0.5, 1.06, 0.03).p, swing = 1.95, c = Math.cos(swing), s = Math.sin(swing);
  const up = (p) => { const y = p[1] - hinge[1], z = p[2] - hinge[2]; return [p[0], hinge[1] + y * c - z * s, hinge[2] + y * s + z * c]; };
  const turnUp = (geometry) => { const P = geometry.attributes.position; for (let i = 0; i < P.count; i++) P.setXYZ(i, ...up([P.getX(i), P.getY(i), P.getZ(i)])); geometry.computeVertexNormals(); return geometry; };
  const cut = (material) => { material.onBeforeCompile = (k) => { k.vertexShader = k.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCut = uv;'); k.fragmentShader = k.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vCut;\n${CUT}`).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (outside(vCut) > 0.0) discard;'); }; return material; };
  add(turnUp(patch(0.030, 10, 12)), cut(skin.clone()));
  add(turnUp(patch(-0.020, 10, 12)), cut(lining));
  for (const u of [-0.02, 1.02]) add(rod([onFlank(u, 0.62, 0.02).p, up(onFlank(u, 0.42, -0.02).p)], 0.012), metal);   // its struts
  // the ladder: from the deck to the sill, past the chine; its rails go on up to hold by
  const foot = [GROUND, -WALK.ladderY], sill = [SILL - 0.02, -(flank(X, SILL) + 0.24)], half = 0.24, on = (k) => [foot[0] + (sill[0] - foot[0]) * k, foot[1] + (sill[1] - foot[1]) * k];
  for (const side of [-half, half]) {
    add(rod([[X + side, ...on(0)], [X + side, ...on(0.5)], [X + side, ...on(1)], [X + side, SILL + 0.42, -(flank(X, SILL + 0.42) + 0.17)], [X + side, SILL + 0.58, -(flank(X, SILL + 0.58) + 0.02)]], 0.021), metal);
    add(new THREE.BoxGeometry(0.09, 0.02, 0.17).translate(X + side, GROUND + 0.01, foot[1]), grip);
  }
  const lean = Math.atan2(sill[1] - foot[1], sill[0] - foot[0]);
  for (let k = 0; k < 9; k++) { const [y, z] = on(0.085 + (k * 0.9) / 8); add(new THREE.BoxGeometry(2 * half, 0.026, 0.082).rotateX(lean * 0.35).translate(X, y, z), k < 8 ? grip : metal); }
  add(rod([[X - half, SILL - 0.06, sill[1] + 0.02], [X - half, SILL - 0.05, -(flank(X, SILL) - 0.02)]], 0.016), metal);   // its hooks over the sill
  add(rod([[X + half, SILL - 0.06, sill[1] + 0.02], [X + half, SILL - 0.05, -(flank(X, SILL) - 0.02)]], 0.016), metal);
  return g;
}
