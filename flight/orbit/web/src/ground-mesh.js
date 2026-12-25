// What ground-kit.js builds, made into meshes, and the one material that draws all of it: stone, render, boards, tiles,
// metal and leaves from the painted layers, cloth that the light comes through, lamps, and windows with a room behind
// each pane. A thing may be drawn where it was built, or many times, each where its own numbers put it on the curved
// floor. Each also has a twin that writes depth alone, for the shadows. MIT.

import * as THREE from 'three';
import { MAT } from './ground-kit.js';
import { MATERIAL, PAINTED } from './ground-paint.js';
import { LAMPLIGHT } from './ground-land.js';
import { NEAR_LIGHT, VERTEX_LIGHT } from './ground-light.js';
import { EDGE, RF, ROUND, WATER_M } from './ground-plan.js';

const f = (x) => { const t = Number(x).toFixed(8).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };

export function meshGeometry(kit) {
  const A = kit.arrays(), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(A.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(A.normal, 4, true));
  g.setAttribute('uv', new THREE.BufferAttribute(A.uv, 2));
  g.setAttribute('aLook', new THREE.BufferAttribute(A.look, 4));
  g.setAttribute('aTint', new THREE.BufferAttribute(A.tint, 4, true));
  g.setIndex(new THREE.BufferAttribute(A.index, 1));
  g.computeBoundingSphere();
  return g;
}

// The same shape drawn many times: room for `most` of them. aPut: x, y, z in the frame it is drawn in, and its turn about
// up; aSize: its scale along, up and across, and a number 0..1 of its own.
export function manyGeometry(kit, most) {
  const one = kit.isBufferGeometry ? kit : meshGeometry(kit), g = new THREE.InstancedBufferGeometry();
  for (const [k, a] of Object.entries(one.attributes)) g.setAttribute(k, a);
  g.setIndex(one.index);
  g.setAttribute('aPut', new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage));
  g.instanceCount = 0;
  g.userData.most = most;
  return g;
}
// list: [[x, y, z, turn, sx, sy, sz, own], ...]
export function putMany(g, list) {
  const n = Math.min(list.length, g.userData.most), P = g.attributes.aPut, S = g.attributes.aSize;
  for (let i = 0; i < n; i++) { const q = list[i], o = i * 4; P.array[o] = q[0]; P.array[o + 1] = q[1]; P.array[o + 2] = q[2]; P.array[o + 3] = q[3]; S.array[o] = q[4]; S.array[o + 1] = q[5]; S.array[o + 2] = q[6]; S.array[o + 3] = q[7]; }
  g.instanceCount = n;
  P.needsUpdate = S.needsUpdate = true;
  return n;
}

// Of a mesh's many, put down nearest first, only those within `to` m of the eye are drawn (0: all). userData.d: how far off each is
export function share(mesh, to) {
  const D = mesh.userData.d;
  if (!D) return;
  let n = Math.min(D.length, mesh.geometry.userData.most);
  if (to > 0) { let lo = 0; while (n > lo) { const m = (lo + n) >> 1; if (D[m] < to) lo = m + 1; else n = m; } }
  mesh.geometry.instanceCount = n;
}

// Where a corner goes: from the shape's own frame to the floor's, leaning as the floor does there; and, for the picture
// in the water, turned over about the water's own curved level.
export const PLACE = /* glsl */ `
  #ifdef MANY
  attribute vec4 aPut;
  attribute vec4 aSize;
  #endif
  uniform float uMirror;       // 1 while the water's picture is drawn
  void place(inout vec3 p, inout vec3 n) {
  #ifdef MANY
    float c = cos(aPut.w), s = sin(aPut.w), t = asin(clamp(aPut.x / ${f(RF)}, -1.0, 1.0)), ct = cos(t), st = sin(t);
    p *= aSize.xyz;
    n = normalize(n / max(aSize.xyz, vec3(1e-3)));
    p = vec3(p.x * c - p.z * s, p.y, p.z * c + p.x * s);
    n = vec3(n.x * c - n.z * s, n.y, n.z * c + n.x * s);
    p = vec3(p.x * ct - p.y * st, p.x * st + p.y * ct, p.z) + aPut.xyz;
    n = vec3(n.x * ct - n.y * st, n.x * st + n.y * ct, n.z);
  #endif
  }
  vec3 mirrored(vec3 w) {      // the Ring's frame
    float r = length(w.xz), k = (2.0 * ${f(RF - WATER_M)} - r) / r;
    return uMirror > 0.5 ? vec3(w.x * k, w.y, w.z * k) : w;
  }
`;

// The breeze's push on a thing that gives: how far, m, for one that may move `give` m, at a place and a clock
export const BREEZE = /* glsl */ `
  uniform vec4 uWind;
  vec3 breeze(vec3 w, float give, float own) {
    float t = uWind.w, g = sin(t * 0.9 + w.x * 0.05 + w.y * 0.07 + own * 6.0) + 0.6 * sin(t * 2.3 + w.y * 0.21 + w.z * 0.13 + own * 17.0) + 0.35 * sin(t * 5.1 + (w.x + w.z) * 0.9 + own * 40.0);
    vec3 spin = normalize(vec3(w.z, 0.0, -w.x));
    return (spin * uWind.x + vec3(0.0, uWind.y, 0.0)) * give * (0.55 + 0.45 * g) * uWind.z;
  }
`;

const VERTEX = /* glsl */ `
  attribute vec4 aLook;        // what it is made of; how much of the sky it sees; a number of its own; how much it sways
  attribute vec4 aTint;
  flat varying int vMat;
  varying vec3 vPos;
  varying vec3 vN;
  varying vec2 vUv;
  varying vec4 vTint;
  varying vec3 vLook;          // the sky it sees, its own number, the Sun's reach over the walls
  #if TIER < 2
  varying vec3 vFill;          // at the medium tier, by the corner: the light that is not the Sun's, and the air
  varying vec4 vAir;
  #endif
  ${VERTEX_LIGHT}
  ${PLACE}
  ${BREEZE}
  void main() {
    vec3 p = position, n = normal;
    place(p, n);
    vec4 w = modelMatrix * vec4(p, 1.0);
    vec3 N = mat3(modelMatrix) * n;
    float own = aLook.z / 255.0;
  #ifdef MANY
    own = fract(own + aSize.w);
  #endif
    vec3 push = aLook.w > 0.0 ? breeze(w.xyz, aLook.w / 255.0, own) : vec3(0.0);
    vMat = int(aLook.x + 0.5);
    vPos = w.xyz + push;
    vN = N;
    vUv = uv;
    vTint = vec4(aTint.rgb * aTint.rgb, aTint.a);
    vLook = vec3(aLook.y / 255.0, own, sunReach(vPos + upAt(vPos) * 0.5, EDGE));
  #if TIER < 2
    vFill = nearFill(vPos, N, 1.0);
    vAir = nearAir(vPos, vLook.z);
  #endif
    if (uMirror > 0.5) gl_Position = projectionMatrix * viewMatrix * vec4(mirrored(vPos), 1.0);
    else gl_Position = projectionMatrix * (modelViewMatrix * vec4(p, 1.0) + viewMatrix * vec4(push, 0.0));
  }
`;

// The world beyond, as a mirror sees it from p along r: the other side of the band, lit or lamplit, the wall on the way
// to it, the Earth. The near things are the water's own picture's to show.
export const FAR_AWAY = /* glsl */ `
  uniform sampler2D uColour;
  vec3 farAway(vec3 p, vec3 r) {
    vec3 seen = uEarthLight * vec3(0.55, 0.75, 1.0) * 1.3 * smoothstep(0.34, 0.42, dot(r, uEarth));
    float rr = max(dot(r.xz, r.xz), 1e-4), far = -2.0 * dot(p.xz, r.xz) / rr, side = r.y < 0.0 ? -1.0 : 1.0;
    float tw = (EDGE * side - p.y) / (abs(r.y) > 1e-4 ? r.y : 1e-4 * side);
    if (far < tw) {
      vec3 h = p + max(far, 0.0) * r, hu = upAt(h);
      vec3 land = textureLod(uColour, vec2(atan(h.x, h.z) * ${f(RF / ROUND)}, h.y * ${f(1 / (2 * EDGE))} + 0.5), 2.0).rgb;
      float near = (1.0 - smoothstep(200.0, 1500.0, far));
      seen = land * (uSunLight * max(dot(hu, uSun), 0.0) * wallReach(h, EDGE) + uLamp * 0.8) * mix(1.0, 0.7, near);
    } else {
      vec3 h = p + tw * r;
      float hr = length(h.xz);
      if (hr > RIM) {
        float under = 1.0 - smoothstep(RF - 34.0, RF - 24.0, hr);
        vec3 stone = mix(vec3(0.05, 0.09, 0.03), vec3(0.3, 0.29, 0.27), under);
        float reach = wallReach(h, EDGE);
        seen = stone * (uSunLight * max(-side * uSun.y, 0.0) * reach + fillLight(h, vec3(0.0, -side, 0.0)));
        seen += uGlow * 0.1 * under * dusk(reach, dot(upAt(h), uSun));
      }
    }
    return seen;
  }
`;

const FRAGMENT = /* glsl */ `
  ${NEAR_LIGHT}
  ${MATERIAL}
  ${FAR_AWAY}
  ${LAMPLIGHT}
  uniform float uMirror;
  flat varying int vMat;
  varying vec3 vPos;
  varying vec3 vN;
  varying vec2 vUv;
  varying vec4 vTint;
  varying vec3 vLook;
  #if TIER < 2
  varying vec3 vFill;
  varying vec4 vAir;
  #define FILL_HERE(ao) (vFill * (ao))
  #define AIR_HERE vAir
  #else
  #define FILL_HERE(ao) nearFill(vPos, n, ao)
  #define AIR_HERE nearAir(vPos, vis)
  #endif

  // The surface's two ways along its own metres, in the Ring's frame, from how both change across the picture
  mat3 ways(vec3 n) {
    vec3 px = dFdx(vPos), py = dFdy(vPos);
    vec2 ux = dFdx(vUv), uy = dFdy(vUv);
    vec3 a = cross(py, n), b = cross(n, px), t = a * ux.x + b * uy.x, s = a * ux.y + b * uy.y;
    float k = 1.0 / sqrt(max(max(dot(t, t), dot(s, s)), 1e-20));
    return mat3(t * k, s * k, n);
  }

  // A room behind a pane: what is seen along d (across, up, in) from the point q of a window w metres wide and h high.
  // Four walls, a floor, a ceiling with its lamp; curtains at the sides. rgb its look with its light on, a unused
  vec3 room(vec2 q, vec3 d, vec2 size, float own, float lit) {
    float deep = 3.2 + 2.2 * fract(own * 7.3), wide = 0.9 + 0.8 * fract(own * 3.1);
    vec3 lo = vec3(-wide, -0.95, 0.0), hi = vec3(size.x + wide, size.y + 0.45, deep), o = vec3(q, 0.0);
    vec3 far = mix(lo, hi, step(0.0, d)), t3 = (far - o) / (abs(d) + 1e-4) * sign(d + 1e-6) * sign(d + 1e-6);
    t3 = (far - o) / mix(vec3(-1e-4), d, step(1e-4, abs(d)));
    float t = min(min(t3.x, t3.y), t3.z);
    vec3 h = o + d * t;
    vec3 wall = mix(vec3(0.62, 0.5, 0.36), vec3(0.42, 0.5, 0.46), step(0.6, fract(own * 13.7)));
    vec3 c = t == t3.y ? (d.y < 0.0 ? vec3(0.3, 0.19, 0.11) : vec3(0.7, 0.66, 0.6)) : wall;
    if (t == t3.z) {   // on the far wall: a picture, a shelf, a door
      float x = (h.x - lo.x) / (hi.x - lo.x), y = h.y + 0.95, k = fract(own * 29.0);
      if (abs(x - 0.3 - 0.4 * k) < 0.11 && y > 1.2 && y < 1.95) c = mix(vec3(0.2, 0.28, 0.33), vec3(0.45, 0.25, 0.15), k);
      if (k > 0.4 && abs(x - 0.75) < 0.12 && y < 2.0) c = vec3(0.24, 0.16, 0.1);
      if (k < 0.5 && x > 0.55 && x < 0.95 && y < 1.7) c = mix(vec3(0.22, 0.14, 0.09), vec3(0.5, 0.35, 0.22) * (0.5 + hash12(floor(vec2(x * 60.0, y * 3.4)))), step(0.2, fract(y * 3.4)));
    }
    vec3 lamp = vec3(mix(lo.x, hi.x, 0.35 + 0.3 * fract(own * 5.7)), hi.y - 0.5, deep * 0.5);
    float near = distance(h, lamp), bulb = exp(-24.0 * pow(length(cross(lamp - o, d)), 2.0));
    vec3 light = mix(uGlow, vec3(1.0, 0.82, 0.58), 0.35 + 0.4 * fract(own * 17.0));
    return c * light * lit * 1.7 / (0.5 + 0.5 * near * near) + light * lit * bulb * vec3(0.5, 0.33, 0.17) + c * 0.018 * (1.0 - h.z / deep);
  }

  void main() {
  #ifdef WALLS
    if (uMirror < 0.5 && distance(vPos, uNear) > uNearM.w) discard;      // further off they are the land's from the air
  #endif
    vec3 n = normalize(gl_FrontFacing ? vN : -vN), v = normalize(uEye - vPos), up = upAt(vPos);
    float d = distance(uEye, vPos), ao = vLook.x, own = vLook.y, vis = vLook.z, sunUp = dot(up, uSun), night = dusk(vis, sunUp);
    vec3 albedo = vTint.rgb, emit = vec3(0.0), shine_ = vec3(0.0), base = n;
    float rough = 0.9, through = 0.0, spec = 0.035;
    if (vMat < ${PAINTED}) {
      vec4 T = stuffAt(vMat, vUv), R = reliefAt(vMat, vUv);
      mat3 W = ways(n);
      float calm = 1.0 - smoothstep(50.0, 200.0, d);
      n = normalize(W[2] - (W[0] * -R.x + W[1] * -R.y) * calm);
      albedo = T.rgb * vTint.rgb * 2.0;
      rough = R.b;
      ao *= mix(1.0, R.a, calm);
      if (vMat == ${MAT.metal}) { rough = mix(0.55, 0.3, vTint.a); spec = mix(0.05, 0.5, vTint.a); }
      if (vMat == ${MAT.leafy}) through = 0.35;
      // weather on a wall: grey and green at its foot, streaks down it
      if (abs(dot(base, up)) < 0.3 && (vMat == ${MAT.ashlar} || vMat == ${MAT.plaster} || vMat == ${MAT.brick} || vMat == ${MAT.rubble})) {
  #if TIER < 2
        float streak = vnoise(vec2(vUv.x * 2.7, vUv.y * 0.16));
  #else
        float streak = vnoise(vec2(vUv.x * 2.7, vUv.y * 0.16)) * 0.6 + vnoise(vec2(vUv.x * 9.0, vUv.y * 0.5 + 7.0)) * 0.4;
  #endif
        float foot = exp(-max(vUv.y, 0.0) * 1.5);
        albedo *= 1.0 - 0.16 * smoothstep(0.45, 0.8, streak) - 0.34 * foot;
        albedo = mix(albedo, albedo * vec3(0.72, 0.86, 0.55), foot * smoothstep(0.3, 0.7, streak));
      }
    } else if (vMat == ${MAT.glass}) {
      mat3 W = ways(n);
      vec3 in_ = vec3(dot(-v, normalize(W[0])), dot(-v, normalize(W[1])), max(dot(v, n), 0.02));
      float on = step(own, 0.62) * night;
      vec3 inside = room(vUv, in_, max(vTint.rg * 4.0, vec2(0.4)), own, on);
      // a little of each pane out of true, as old glass is
      vec2 wob = (vec2(vnoise(vUv * 1.6 + own * 60.0), vnoise(vUv * 1.6 + own * 90.0 + 5.0)) - 0.5) * 0.012;
      vec3 rn = normalize(n + W[0] * wob.x + W[1] * wob.y), r = reflect(-v, rn);
      float fres = 0.05 + 0.95 * pow(max(1.0 - max(dot(v, rn), 0.0), 0.0), 5.0);
      vec3 seen = farAway(vPos, r) + uSunLight * vis * nearSun(vPos, base) * 14.0 * pow(max(dot(r, uSun), 0.0), 2200.0);
      seen = mix(seen, vec3(0.05, 0.07, 0.04) * (uSunLight * max(sunUp, 0.0) * vis + uLamp), (1.0 - smoothstep(-0.1, 0.02, dot(r, up))));
      vec3 colour = mix(inside, seen, fres);
      vec4 air = AIR_HERE;
      gl_FragColor = vec4(colour * air.a + air.rgb, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      return;
    } else if (vMat == ${MAT.cloth}) {
      albedo *= 0.9 + 0.2 * vnoise(vUv * 42.0);
      through = 0.55;
      rough = 0.95;
    } else if (vMat == ${MAT.lamp}) {
      emit = vTint.rgb * mix(0.35, 9.0, night);
      albedo = vTint.rgb * 0.6;
    } else if (vMat == ${MAT.skin}) rough = 0.8;

    float sn = dot(n, uSun), sun = vis > 0.001 && (sn > 0.0 || through > 0.0) ? vis * nearSun(vPos, sn > 0.0 ? base : -base) : 0.0;
    vec3 light = uSunLight * sun * (max(sn, 0.0) + through * max(-sn, 0.0)) + FILL_HERE(ao);
    if (night > 0.02) light += uGlow * night * (0.4 + 0.6 * ao) * 1.25 * (lampAt(vPos, base) + 0.03);
    vec3 colour = albedo * light + emit;
  #if TIER > 1
    if (sun > 0.0 && sn > 0.0) colour += uSunLight * sun * glint(n, v, max(rough, 0.2), spec) * (vMat == ${MAT.metal} ? mix(vec3(1.0), vTint.rgb * 2.0, vTint.a) : vec3(1.0)) * 0.6;
  #endif
    vec4 air = AIR_HERE;
    gl_FragColor = vec4(colour * air.a + air.rgb, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const CAST_VERTEX = /* glsl */ `
  attribute vec4 aLook;
  ${PLACE}
  ${BREEZE}
  void main() {
    vec3 p = position, n = normal;
    place(p, n);
    vec4 w = modelMatrix * vec4(p, 1.0);
    if (aLook.w > 0.0) w.xyz += breeze(w.xyz, aLook.w / 255.0, aLook.z / 255.0);
    gl_Position = projectionMatrix * viewMatrix * w;
    if (abs(aLook.x - ${f(MAT.glass)}) < 0.5) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
  }
`;

// The material and its depth-only twin, for things drawn where they were built and for things drawn many times
export function stuffMaterials(uniforms, defines) {
  const make = (many, more = {}) => new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: many ? { ...defines, ...more, MANY: 1 } : { ...defines }, uniforms: { ...uniforms }, side: THREE.FrontSide });
  const cast = (many) => new THREE.ShaderMaterial({ vertexShader: CAST_VERTEX, fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }', defines: many ? { MANY: 1 } : {}, uniforms: { ...uniforms, uMirror: { value: 0 } }, side: THREE.DoubleSide, colorWrite: false });
  return { one: make(false), many: make(true), walls: make(true, { WALLS: 1 }), castOne: cast(false), castMany: cast(true), dispose() { for (const k of ['one', 'many', 'walls', 'castOne', 'castMany']) this[k].dispose(); } };
}

// A mesh in the scene and its twin among the casters, moving together. parent: where the mesh goes; both sides: whether
// its back is drawn too
export function stand(parent, casters, geometry, material, castMaterial) {
  const m = new THREE.Mesh(geometry, material);
  parent.add(m);
  if (!casters || !castMaterial) return m;
  const twin = new THREE.Mesh(geometry, castMaterial);
  twin.matrixAutoUpdate = false;
  twin.frustumCulled = m.frustumCulled;
  casters.add(twin);
  m.userData.twin = twin;
  return m;
}
export function removeStood(m) {
  m.parent?.remove(m);
  if (m.userData.twin) m.userData.twin.parent?.remove(m.userData.twin);
}
