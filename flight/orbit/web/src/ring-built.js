// What is built on the open Ring's land: the houses, one shape drawn as many times as stand near the eye, each its
// own length, height, roof and colours; and the few things there is one of each (the halls, the glasshouses, the
// round garden's dome, the turn clock's mast, the bridges, the jetties), one mesh for all of them. MIT.

import * as THREE from 'three';
import { EDGE, LAND, RF, ROUND, STEP_W, WATER_M, bridgeRise, civicTall, heightAt, land, wrapS } from './ring-land.js';
import { BAY_M, STOREY_M, frontsOf, turnedAbout } from './ring-fronts.js';
import { roofOf } from './ring-land-paint.js';
import { RING_LIGHT, RING_OUT } from './ring-light.js';
import { LAND_REACH } from './ring-ground.js';

const f = (x) => { const t = Number(x).toFixed(6).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };

const VERTEX = /* glsl */ `
  ${RING_LIGHT}
  attribute vec2 aFace;        // 0 a long wall, 1 a gable, 2 the roof, 3 the chimney; and which side of it
  attribute vec4 aFoot;        // the foot of its middle, the Ring's frame; its length's turn from along the band
  attribute vec4 aSize;        // length, width, height to the eaves, the ridge over them
  attribute vec4 aRoof;        // the roof's colour, a number 0..1 of its own
  attribute vec4 aHouse;       // its row among the fronts (frontSheet), 1 or -1 as its street side is, its bays, its chimney's place
  varying vec3 vPos;
  varying vec3 vN;
  varying vec4 vAt;            // along the face m, up m, the face, the eaves' height
  varying vec4 vRoof;
  flat varying vec4 vHouse;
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
    if (aFace.x > 2.5) { l = 1.0; w = 0.75; h = q.y < 0.5 ? aSize.z + 0.4 * aSize.w : aSize.z + aSize.w + (aSize.w > 0.1 ? 0.95 : -3.0); q.x += (aHouse.w - 0.5) * 0.72 * aSize.x; }
    vec3 p = aFoot.xyz + along * (q.x * l) + across * (q.z * w) + up * h;
    vN = aFace.x < 0.5 ? across * aFace.y : aFace.x < 1.5 ? along * aFace.y : aFace.x > 2.5 ? normalize(along * position.x + across * position.z + up * 0.05) : normalize(up * (0.5 * aSize.y) + across * aFace.y * aSize.w);
    vAt = vec4(aFace.x < 0.5 || aFace.x > 1.5 ? q.x * l : q.z * w, h, aFace.x + 0.25 * aFace.y, aSize.z);
    vLong = aFace.x < 0.5 ? aSize.x : aSize.y;
    vPos = p;
    vRoof = aRoof;
    vHouse = aHouse;
    vVis = sunReach(p + up * 0.5, EDGE);
    vFill = fillLight(p, vN);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    if (uNearM.y > 0.0 && distance(aFoot.xyz, uNear) < uNearM.y) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  ${RING_LIGHT}
  uniform sampler2D uFronts;   // to each house a row, to each of its bays two texels: its front's wash and how its ground floor is, its trim
  varying vec3 vPos;
  varying vec3 vN;
  varying vec4 vAt;
  varying vec4 vRoof;
  flat varying vec4 vHouse;
  varying vec3 vFill;
  varying float vVis;
  varying float vLong;
  float box(float x, float lo, float hi, float e) { return smoothstep(lo - e, lo + e, x) * (1.0 - smoothstep(hi - e, hi + e, x)); }
  void main() {
    vec3 n = normalize(vN), up = upAt(vPos), albedo, emit = vec3(0.0);
    float sunUp = dot(up, uSun), night = dusk(sunUp), vis = vVis, face = floor(vAt.z + 0.5), ao = 1.0;
    int row = int(vHouse.x + 0.5);
    float bays = vHouse.z;
    if (face > 2.5) {
      albedo = vec3(0.3, 0.19, 0.135);
    } else if (face > 1.5) {
      // tiles in courses, no two houses' alike, and each front's a shade its own; a flat roof is a garden
      float d = fwidth(vAt.x), course = 1.0 - smoothstep(0.1, 0.5, d), b = clamp(floor((vHouse.y * vAt.x / vLong + 0.5) * bays), 0.0, bays - 1.0);
      vec4 A = texelFetch(uFronts, ivec2(2 * int(b), row), 0);
      albedo = vRoof.rgb * (0.86 + 0.2 * vnoise(vAt.xx * 0.7 + vRoof.a * 90.0) + 0.16 * fract(A.r * 37.0 + A.g * 11.0));
      albedo *= 1.0 - 0.22 * course * step(0.72, fract(vAt.x / 0.36));
      if (dot(n, up) > 0.995) albedo = mix(vec3(0.1, 0.135, 0.05), vec3(0.34, 0.31, 0.27), step(0.55, fract(vRoof.a * 13.0)));
    } else {
      float side = vAt.z - face > 0.0 ? 1.0 : -1.0, storey = ${f(STOREY_M)}, y = (vAt.y - 0.5) / storey, count = face < 0.5 ? bays : max(1.0, floor(vLong / ${f(BAY_M)}));
      float x = (vAt.x / vLong + 0.5) * count;
      vec2 id = vec2(floor(x), floor(y)), u = vec2(fract(x), fract(y));
      float dx = fwidth(x), dy = fwidth(y), sharp = 1.0 - smoothstep(0.35, 0.9, max(dx, dy));
      vec2 e = vec2(max(dx, 0.02), max(dy, 0.02)) * 0.75;
      // which front this is: a gable is the end front's
      float across_ = vHouse.y * vAt.x / vLong + 0.5, b = face < 0.5 ? clamp(floor(across_ * bays), 0.0, bays - 1.0) : side * vHouse.y > 0.0 ? bays - 1.0 : 0.0;
      vec4 A = texelFetch(uFronts, ivec2(2 * int(b), row), 0), B = texelFetch(uFronts, ivec2(2 * int(b) + 1, row), 0);
      float floor_ = floor(A.a * 255.0 + 0.5), first = step(128.0, floor_), ground = mod(floor_, 128.0);      // 0 a door and windows, 1 arcades, 2 shops
      bool street = face < 0.5 && side * vHouse.y > 0.0;
      if (!street) ground = 0.0;
      vec3 wash = A.rgb, paint = B.rgb * 1.6 + 0.02;
      vec2 lo = vec2(0.33, 0.27), hi = vec2(0.67, 0.8);
      float door = 0.0;
      if (id.y < 0.5) {
        if (ground > 1.5) { lo = vec2(0.12, 0.08); hi = vec2(0.88, 0.7); }
        else if (street && fract(b * 0.37 + vRoof.a * 7.0) < 0.36) { lo = vec2(0.34, 0.0); hi = vec2(0.66, 0.72); door = 1.0; }
      }
      float win = box(u.x, lo.x, hi.x, e.x) * box(u.y, lo.y, hi.y, e.y);
      if (id.y < 0.5 && ground > 0.5 && ground < 1.5) {                                      // an arcade: an arch to a bay
        vec2 q = vec2(u.x - 0.5, u.y - 0.46);
        win = (1.0 - smoothstep(0.4 - e.x, 0.4 + e.x, q.y > 0.0 ? length(q * vec2(1.0, 1.05)) : abs(q.x)));
      }
      float in_ = step(0.0, y) * step(vAt.y, vAt.w - 0.4), cover = mix(0.17, win, sharp) * in_;
      albedo = wash * (0.93 + 0.14 * vnoise(vPos.xy * 0.35));
      if (face < 0.5) {                                                                       // where one front ends and the next begins: a down-pipe's line of shade
        albedo *= 1.0 - 0.3 * first * (1.0 - smoothstep(0.03, 0.03 + max(dx, 0.02), fract(across_ * bays))) * sharp;
      }
      ao = 0.6 + 0.4 * smoothstep(-0.2, 2.6, vAt.y);                                          // darker at the foot
      ao *= 1.0 - 0.34 * smoothstep(vAt.w - 1.1, vAt.w - 0.1, vAt.y) * step(0.01, vAt.w);     // and under the eaves
      // shutters either side in the front's own paint, a sill, a string course between the floors
      float shut = box(u.y, lo.y, hi.y, e.y) * (box(u.x, lo.x - 0.16, lo.x - 0.01, e.x) + box(u.x, hi.x + 0.01, hi.x + 0.16, e.x)) * step(0.22, fract(A.g * 91.0)) * step(0.5, id.y);
      albedo = mix(albedo, paint, shut * in_ * sharp * 0.9);
      albedo *= 1.0 + 0.16 * box(u.y, 0.2, 0.25, e.y) * box(u.x, lo.x - 0.05, hi.x + 0.05, e.x) * step(0.5, id.y) * sharp;
      vec3 dark = id.y < 0.5 && ground > 0.5 && ground < 1.5 ? wash * 0.16 + 0.02 : mix(vec3(0.04, 0.05, 0.06), paint, door);
      albedo = mix(albedo, dark, cover);
      if (id.y < 0.5 && ground > 1.5) albedo = mix(albedo, mix(vec3(0.7, 0.68, 0.62), fract(B.a * 3.0) < 0.5 ? vec3(0.6, 0.12, 0.07) : vec3(0.12, 0.28, 0.3), step(0.5, fract(u.x * 4.0))), box(u.y, 0.72, 0.88, e.y) * sharp);   // an awning
      float lamp = hash12(id + floor(vec2(vRoof.a * 917.0, face * 31.0 + (side > 0.0 ? 7.0 : 0.0)) + 0.5));   // whole numbers: a hash of a value a hair off from pixel to pixel is noise
      float on = mix(0.4, step(lamp, id.y < 0.5 && ground > 0.5 ? 0.95 : 0.44), sharp) * (1.0 - door);
      vec3 tint = mix(uGlow, vec3(1.0, 0.8, 0.56), fract(lamp * 9.0) * 0.8);
      emit = tint * cover * on * night * mix(1.6, 2.6, fract(lamp * 5.0));
    }
    vec3 colour = albedo * (uSunLight * max(dot(n, uSun), 0.0) * vis * mix(1.0, ao, 0.35) + vFill * ao + uGlow * night * 0.2 * exp(-max(vAt.y, 0.0) * 0.22)) + emit;
    ${RING_OUT}
  }
`;

// The shadow a house throws, or any box, worked out exactly from its walls and its roof, and the dark where it meets the
// ground: laid over the ground, which it darkens to what is left there without the Sun.
const SHADE_VERTEX = /* glsl */ `
  ${RING_LIGHT}
  attribute vec4 aFoot;
  attribute vec4 aSize;
  varying vec3 vPos;
  varying vec2 vAt;            // m along the house and across it
  varying vec2 vSc;
  flat varying vec4 vSize;
  flat varying vec3 vWay;      // toward the Sun: along, across, up
  void main() {
    vec3 up = upAt(aFoot.xyz), spin = vec3(-up.z, 0.0, up.x), axis = vec3(0.0, 1.0, 0.0);
    float c = cos(aFoot.w), s = sin(aFoot.w);
    vec3 along = spin * c + axis * s, across = axis * c - spin * s;
    vWay = vec3(dot(uSun, along), dot(uSun, across), max(dot(uSun, up), 0.0));
    float tall = aSize.z + aSize.w;
    vec2 throw_ = vWay.z > 0.03 ? -vWay.xy / max(vWay.z, 0.28) * tall : vec2(0.0), lo = -0.5 * aSize.xy - 3.0 + min(throw_, 0.0), hi = 0.5 * aSize.xy + 3.0 + max(throw_, 0.0);
    vAt = mix(lo, hi, position.xy);
    vSize = aSize;
    vPos = aFoot.xyz + along * vAt.x + across * vAt.y;
    float r = length(vPos.xz), a = atan(vPos.x, vPos.z);
    vPos.xz *= (length(aFoot.xz) - 0.14) / r;                                                 // bent to the floor
    vSc = vec2(a * RF, vPos.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vPos, 1.0);
  }
`;
const SHADE_FRAGMENT = /* glsl */ `
  ${RING_LIGHT}
  ${LAND_REACH}
  varying vec3 vPos;
  varying vec2 vAt;
  varying vec2 vSc;
  flat varying vec4 vSize;
  flat varying vec3 vWay;
  void main() {
    vec3 up = upAt(vPos);
    float d = length(max(abs(vAt) - 0.5 * vSize.xy, 0.0)), foot = length(vec2(dFdx(vAt.x), dFdy(vAt.x))) + length(vec2(dFdx(vAt.y), dFdy(vAt.y)));
    float open_ = 1.0 - 0.42 * sq(1.0 - clamp(d / 3.0, 0.0, 1.0)), shade = 0.0;
    if (vWay.z > 0.03) {
      // the way to the Sun, by its height t: between the walls, and under both slopes of the roof
      vec2 u = vWay.xy / vWay.z, a = (-0.5 * vSize.xy - vAt) / (abs(u) + 1e-4) * sign(u + 1e-6), b = (0.5 * vSize.xy - vAt) / (abs(u) + 1e-4) * sign(u + 1e-6);
      float t0 = max(max(min(a.x, b.x), min(a.y, b.y)), 0.0), t1 = min(max(a.x, b.x), max(a.y, b.y)), k = vSize.w / (0.5 * vSize.y), top = vSize.z + vSize.w;
      vec2 g = 1.0 + k * vec2(u.y, -u.y), e = top - k * vec2(vAt.y, -vAt.y);                  // t g <= e, a slope each
      for (int i = 0; i < 2; i++) { float gi = i == 0 ? g.x : g.y, ei = i == 0 ? e.x : e.y; if (gi > 1e-3) t1 = min(t1, ei / gi); else if (gi < -1e-3) t0 = max(t0, ei / gi); }
      shade = smoothstep(0.0, 0.25 + 0.5 * foot / max(length(u), 0.4), t1 - t0);
    }
    float sun = max(dot(up, uSun), 0.0) * sunReach(vPos, WALL), l = max(length(vWay.xy), 1e-3);
    float was = sun > 0.0 ? landReach(vSc, 0.0, vWay.z / l, vec2(dot(uSun, vec3(-up.z, 0.0, up.x)), uSun.y) / l, 0.0) : 1.0;
    vec3 fill = fillLight(vPos, up), before = uSunLight * sun * was + fill, after = uSunLight * sun * min(was, 1.0 - 0.94 * shade) + fill * open_;
    float keep = dot(after, vec3(0.3333)) / max(dot(before, vec3(0.3333)), 1e-4);
    keep = mix(1.0, keep, airLight(vPos, 1.0).a);
  #if TIER == 0
    keep = pow(max(keep, 0.0), 0.45);                                                                   // over a picture already toned for the screen
  #endif
    gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0 - keep);
  }
`;

// at: the instances' aFoot (the foot of its middle, its turn) and aSize (length, width, height to the eaves, the ridge over
// them); wall: how far from the plane the rim walls stand there, m.
export function boxShades(light, maps, tier, at, wall = EDGE) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aFoot', at.aFoot);
  g.setAttribute('aSize', at.aSize);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    vertexShader: SHADE_VERTEX, fragmentShader: SHADE_FRAGMENT, defines: { TIER: tier, WALL: f(wall) }, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    uniforms: { ...light, uDistance: { value: maps.distance }, uColour: { value: maps.colour } },
  }));
  m.frustumCulled = false;
  return m;
}

// Each house's fronts as the shader takes them: a row to a house, two texels to a bay.
const MOST_BAYS = 16;
function frontSheet(houses) {
  const w = 2 * MOST_BAYS, data = new Uint8Array(w * houses.length * 4), byte = (v) => Math.round(255 * Math.min(1, Math.max(0, v)));
  houses.forEach((h, j) => {
    const town = h.tone === 0 || (h.tone === 4 && !h.big), storeys = Math.max(1, Math.round((h.h - 0.5) / STOREY_M));
    for (const q of frontsOf(h)) for (let b = q.from; b < Math.min(MOST_BAYS, q.from + q.n); b++) {
      const ground = town && storeys > 1 && q.kind < 0.5 ? 1 : town && q.kind < 0.78 ? 2 : 0;
      data.set([...q.wash.map(byte), ground + (b === q.from ? 128 : 0)], 4 * (j * w + 2 * b));
      data.set([...q.paint.map(byte), byte(q.roll)], 4 * (j * w + 2 * b + 1));
    }
  });
  const t = new THREE.DataTexture(data, w, houses.length, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}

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
  const C = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  for (let i = 0; i < 4; i++) { const [a, b] = C[i], [c, d] = C[(i + 1) % 4]; quad([[a, 0, b], [c, 0, d], [c, 1, d], [a, 1, b]], 3, 1); }
  quad(C.map(([a, b]) => [a, 1, b]), 3, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 2));
  g.setIndex(idx);
  return g;
}

export class Houses {
  // maps: the land's (ring-open.js), for the shadows already on the ground
  constructor(light, maps, q, tier) {
    this.q = q;
    const list = land().houses, n = q.houses;
    this.fronts = frontSheet(list);
    this.material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { TIER: tier }, side: THREE.DoubleSide, uniforms: { ...light, uFronts: { value: this.fronts } } });
    const g = houseShape(), at = (k) => new THREE.InstancedBufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage);
    this.at = { aFoot: at(4), aSize: at(4), aRoof: at(4), aHouse: at(4) };
    for (const [k, a] of Object.entries(this.at)) g.setAttribute(k, a);
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.name = 'open.houses';
    this.shade = boxShades(light, maps, tier, this.at);
    this.shade.name = 'open.shade.houses';
    // every house as the shader takes it, once
    this.all = list.map((h, i) => {
      const a = h.s / RF, r = RF - Math.max(0, heightAt(h.s, h.c)), bays = Math.min(MOST_BAYS, Math.max(1, Math.floor(h.l / BAY_M)));
      return { x: r * Math.sin(a), y: h.c, z: r * Math.cos(a), foot: [r * Math.sin(a), h.c, r * Math.cos(a), h.a], size: [h.l, h.w, h.h, h.ridge], roof: [...roofOf(h), h.seed], house: [i, turnedAbout(h) ? -1 : 1, bays, (h.seed * 61.7) % 1] };
    });
    this.last = null;
  }

  refresh(eye) {
    if (this.last && Math.hypot(eye.x - this.last.x, eye.y - this.last.y, eye.z - this.last.z) < 20) return;
    this.last = eye.clone();
    const { q, all } = this, far = q.houseFar, near = [];
    for (const h of all) { h.d = Math.hypot(h.x - eye.x, h.y - eye.y, h.z - eye.z); if (h.d < far) near.push(h); }
    near.sort((a, b) => a.d - b.d);                   // the nearest first: their shadows are the first of them, and what they hide is not drawn
    const n = Math.min(near.length, q.houses);
    let shaded = 0;
    for (let i = 0; i < n; i++) {
      const h = near[i];
      this.at.aFoot.array.set(h.foot, i * 4);
      this.at.aSize.array.set(h.size, i * 4);
      this.at.aRoof.array.set(h.roof, i * 4);
      this.at.aHouse.array.set(h.house, i * 4);
      if (h.d < q.shadeFar) shaded = i + 1;
    }
    this.mesh.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    this.shade.geometry.instanceCount = shaded;
    this.shade.visible = shaded > 0;
    for (const a of Object.values(this.at)) a.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.shade.geometry.dispose();
    this.material.dispose();
    this.shade.material.dispose();
    this.fronts.dispose();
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
    float vis = vVis, night = dusk(dot(up, uSun)), d = max(fwidth(vLook.y), fwidth(vLook.z)), fine = 1.0 - smoothstep(0.15, 1.0, d);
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
