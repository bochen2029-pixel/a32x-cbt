// The open Ring's light and air, one set of rules that every surface in the band is drawn by: the Sun, let in over
// a rim wall's top and cut by the yokes and the spokes, so that their shadows go round the floor once a turn; the
// light the wall across gives back; the two lines of lamps along the walls' tops, which are all the light there is
// for most of a turn; the Earth's; and the layer of air on the floor, by the core's own density (ring-air.js's
// table: no formula for it here). The Sun's way in, in plain numbers, is ring-sun.js's. Everything is in the Ring's frame: y the axis, a point at angle a and radius r at (r sin a, y, r cos a). MIT.

import * as THREE from 'three';
import { RING } from './core.js';
import { EDGE, HALF, STEP, SUN, YOKE } from './ring-sun.js';

export { EDGE, HALF, YOKE };
export const LAMP_R = RING.rim + 4;        // m from the axis: the lamps along the walls' tops
export const AIR_TOP = 50;                 // m: the table's reach (OC_AIR_TOP_M)

const f = (x) => { const t = Number(x).toFixed(6).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// ---- the uniforms, shared by every material of the open Ring --------------------------------------

export function openLight() {
  return {
    uEye: { value: new THREE.Vector3(0, -2000, 0) },        // the eye, in the Ring's frame, m
    uSun: { value: new THREE.Vector3(0, -0.36, 0.93) },     // toward the Sun
    uSunLight: { value: new THREE.Vector3(1, 1, 1) },       // its light off a white wall square to it; nothing in the Earth's shadow
    uEarth: { value: new THREE.Vector3(0, 0, -1) },         // toward the Earth's middle
    uEarthLight: { value: new THREE.Vector3(0, 0, 0) },     // and its light, by how much of the face toward us is in the Sun
    uLamp: { value: new THREE.Vector3(0.078, 0.092, 0.115) },   // the lamps along the walls' tops, on level ground in the band's middle
    uGlow: { value: new THREE.Vector3(1.0, 0.62, 0.3) },    // the lamps along the ways, and the windows
    uAir: { value: null },                                  // the air's density over the floor's, by height: 0 to AIR_TOP across the texture
    uTime: { value: 0 },
  };
}

// The core's density by height as a texture: table[i] at height i / (n - 1) of AIR_TOP, over the floor's.
export function airTexture(table) {
  const n = table.length, bytes = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) bytes[i * 4] = bytes[i * 4 + 1] = bytes[i * 4 + 2] = Math.round(255 * clamp(table[i], 0, 1));
  const t = new THREE.DataTexture(bytes, n, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  return t;
}

// ---- as GLSL. TIER is the graphics tier: 0 low, 1 medium, 2 high --------------------------------

export const RING_LIGHT = /* glsl */ `
  #ifndef TIER
  #define TIER 1
  #endif
  const float RF = ${f(RING.floor)};
  const float RIM = ${f(RING.rim)};
  const float EDGE = ${f(EDGE)};
  const float HALF = ${f(HALF)};
  const float STEP_A = ${f(STEP)};
  uniform vec3 uEye;
  uniform vec3 uSun;
  uniform vec3 uSunLight;
  uniform vec3 uEarth;
  uniform vec3 uEarthLight;
  uniform vec3 uLamp;
  uniform vec3 uGlow;
  uniform sampler2D uAir;
  uniform float uTime;

  float hash12(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  vec2 hash22(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.xx + q.yz) * q.zy);
  }
  float sq(float x) { return x * x; }
  // Fresnel's rise toward a grazing look, c the cosine to the surface's own facing. (pow() of a number a hair under
  // nought is undefined: every base here is held to nought or more.)
  float graze(float c) { float m = clamp(1.0 - c, 0.0, 1.0); return m * m * m * m * m; }
  float vnoise(vec2 p) {
    vec2 i = floor(p), u = fract(p);
    u = u * u * (3.0 - 2.0 * u);
    return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
  }

  vec3 upAt(vec3 p) { float r = length(p.xz); return r > 0.01 ? vec3(-p.x, 0.0, -p.z) / r : vec3(0.0, 1.0, 0.0); }

  // Over the wall's top on the Sun's side, its inner edge edge metres from the plane, which cuts light on its way in
  // toward the axis; light on its way out is cut by the outer one.
  float wallReach(vec3 p, float edge) {
    float side = uSun.y < 0.0 ? -1.0 : 1.0, ay = max(abs(uSun.y), 1e-3);
    float t = (edge - side * p.y) / ay;
    vec2 q = p.xz + t * uSun.xz;
    if (dot(q, uSun.xz) > 0.0) { t += (HALF - edge) / ay; q = p.xz + t * uSun.xz; }
    float soft = 1.0 + ${f(SUN)} * t;
    return smoothstep(-soft, soft, RIM - length(q));
  }
  // The yokes' and the spokes' shadow at p: where the light crosses the yokes' two faces, how far round it is from
  // the spoke's line; where it crosses the spokes' plane, how far from the nearest one.
  float frameShade(vec3 p) {
    float shade = 0.0;
    float a = dot(uSun.xz, uSun.xz), b = dot(p.xz, uSun.xz), rr = dot(p.xz, p.xz);
    float D1 = b * b - a * (rr - ${f(YOKE.r1 * YOKE.r1)}), D0 = b * b - a * (rr - ${f(YOKE.r0 * YOKE.r0)});
    if (b < 0.0 && D1 > 0.0 && rr > ${f(YOKE.r1 * YOKE.r1)}) {
      float t1 = (-b - sqrt(D1)) / a, t0 = D0 > 0.0 ? (-b - sqrt(D0)) / a : -b / a;
      vec2 q1 = p.xz + t1 * uSun.xz, q0 = p.xz + t0 * uSun.xz;
      float a1 = atan(q1.x, q1.y), k = floor(a1 / STEP_A + 0.5) * STEP_A;
      vec2 e = vec2(cos(k), -sin(k)), o = vec2(sin(k), cos(k));
      float s1 = dot(q1, e), s0 = dot(q0, e), soft = 0.5 + ${f(SUN)} * t1;
      if (abs(p.y + t1 * uSun.y) < HALF && dot(q0, o) > 0.0)
        shade = smoothstep(-soft, soft, min(max(s0, s1), ${f(YOKE.half)}) - max(min(s0, s1), ${f(-YOKE.half)}));
    }
    float ts = -p.y / (abs(uSun.y) > 1e-4 ? uSun.y : 1e-4);
    if (ts > 0.0) {
      vec2 q = p.xz + ts * uSun.xz;
      float r = length(q), k = floor(atan(q.x, q.y) / STEP_A + 0.5) * STEP_A;
      vec2 e = vec2(cos(k), -sin(k)), o = vec2(sin(k), cos(k));
      if (dot(q, o) > ${f(RING.collar.r)} && r < ${f(YOKE.r0)}) {
        float slide = ${f(RING.spoke / 2)} * abs(dot(uSun.xz, e)) / max(abs(uSun.y), 0.05);
        float soft = 1.0 + ${f(SUN)} * ts, m = abs(dot(q, e)), h = ${f(RING.spoke / 2)} + slide;
        shade = max(shade, max(0.42 * (1.0 - smoothstep(h - soft, h + soft, m)), 0.9 * (1.0 - smoothstep(9.0 - soft, 9.0 + soft, m))));
      }
    }
    return shade;
  }

  // How much of the Sun reaches p.
  float sunReach(vec3 p, float edge) {
    float v = wallReach(p, edge);
    if (v > 0.0) v *= 1.0 - frameShade(p);
    return v;
  }

  // The light that is not the Sun's own, on a surface facing n at p: the lamps along the two walls' tops, the
  // Earth's, and what the wall across from the Sun gives back while the Sun is on it.
  vec3 fillLight(vec3 p, vec3 n) {
    float r = length(p.xz);
    vec3 up = vec3(-p.x, 0.0, -p.z) / max(r, 1.0);
    float rise = r - ${f(LAMP_R)}, a = EDGE - p.y, b = -EDGE - p.y, nu = dot(n, up);
    float da = rise * rise + a * a + 4900.0, db = rise * rise + b * b + 4900.0;   // a line of lamps spread over its rail: no point is at one
    float lamps = (max(nu * rise + n.y * a, 0.0) + 0.12 * sqrt(da)) / da + (max(nu * rise + n.y * b, 0.0) + 0.12 * sqrt(db)) / db;
    vec3 light = uLamp * lamps * 405.0;
    light += uEarthLight * (0.35 + 0.65 * max(dot(n, uEarth), 0.0)) * smoothstep(-0.3, 0.35, dot(up, uEarth));
    float side = uSun.y < 0.0 ? -1.0 : 1.0, high = max(dot(up, uSun), 0.0), ay = abs(uSun.y);
    float lit = clamp(2.0 * EDGE * high / (max(ay, 0.02) * (RF - RIM)), 0.0, 1.0);   // the share of that wall's height the Sun is on
    float x = EDGE + side * p.y;                                                    // m to it
    light += uSunLight * vec3(0.11, 0.115, 0.07) * high * wallReach(p, EDGE) * (0.9 - 0.9 * nu);   // off the sunlit ground, onto what stands on it
    light += uSunLight * vec3(0.5, 0.46, 0.4) * ay * lit * (1.0 - x / sqrt(x * x + 144400.0)) * (0.55 + 0.45 * n.y * side) * (0.6 + 0.4 * nu);
    return light;
  }

  // The layer of air between the eye and p: rgb the light it sends here, a the share of what is behind that comes
  // through. The line is in the layer outside the cylinder at its top and between the walls: its first part, where
  // the eye is itself in the air, and its last. vis: the Sun's reach at p, for where the line is too short to sample.
  const float AIR_R = ${f(RING.floor - AIR_TOP)};
  const vec3 AIR_B = vec3(0.00014, 0.00019, 0.00028);     // per metre of air as thick as the floor's (chosen: a hazy morning)
  float airAt(float h) { return textureLod(uAir, vec2(clamp(h / ${f(AIR_TOP)}, 0.004, 0.996), 0.5), 0.0).r; }
  vec4 airLight(vec3 p, float vis) {
    vec3 d = p - uEye;
    float L = length(d), A = max(dot(d.xz, d.xz), 1e-4), B = dot(uEye.xz, d.xz), C = dot(uEye.xz, uEye.xz) - AIR_R * AIR_R;
    float from = abs(uEye.y) > HALF ? clamp((HALF * sign(uEye.y) - uEye.y) / (abs(d.y) > 1e-3 ? d.y : 1e-3), 0.0, 1.0) : 0.0;
    float lo = 1.0, hi = 1.0, disc = B * B - A * C;
    if (disc > 0.0) { float q = sqrt(disc); lo = (-B - q) / A; hi = (-B + q) / A; }
    if (C > ${f((RING.floor + 1) ** 2 - (RING.floor - AIR_TOP) ** 2)}) lo = 0.0;          // an eye outside the hull: no air on its side
    float a1 = max(clamp(lo, 0.0, 1.0) - from, 0.0), h0 = max(clamp(hi, 0.0, 1.0), from), a2 = 1.0 - h0;
    float run = (a1 + a2) * L;
    if (run < 0.5) return vec4(0.0, 0.0, 0.0, 1.0);
    float ahead = dot(d / L, uSun);
    float phase = 0.55 + 0.45 * ahead * ahead + 0.9 * pow(max(ahead, 0.0), 8.0);        // brighter toward the Sun, as haze is
    vec3 up = upAt(p);
    vec3 fill = uLamp * 0.9 + uEarthLight * 0.6 * smoothstep(-0.3, 0.35, dot(up, uEarth)) + uSunLight * 0.05 * smoothstep(-0.05, 0.3, dot(up, uSun));
  #if TIER == 0
    const int N = 2;
  #elif TIER == 1
    const int N = 4;
  #else
    const int N = 7;
  #endif
    vec3 T = vec3(1.0), S = vec3(0.0);
    for (int i = 0; i < N; i++) {
      float x = (float(i) + 0.5) / float(N) * (a1 + a2), t = x < a1 ? from + x : h0 + (x - a1);
      vec3 q = uEye + t * d;
      float rho = airAt(RF - length(q.xz));
      float skin = 4.0 * rho * (1.0 - rho);                                              // where the air thins out: a faint sheet, the layer's top
      vec3 tau = AIR_B * (rho + 0.9 * skin) * run / float(N);
  #if TIER == 0
      float v = vis;
  #elif TIER == 1
      float v = wallReach(q, EDGE);
  #else
      float v = sunReach(q, EDGE);
  #endif
      vec3 e = exp(-tau);
      S += T * (1.0 - e) * (uSunLight * v * phase * 0.62 + fill);
      T *= e;
    }
    return vec4(S, dot(T, vec3(0.3333)));
  }

  // What a surface of this colour at p, facing n, sends to the eye: vis how much of the Sun reaches it, glow what
  // falls on it from the lamps by the ways.
  vec3 shine(vec3 albedo, vec3 p, vec3 n, float vis, vec3 glow) {
    return albedo * (uSunLight * max(dot(n, uSun), 0.0) * vis + fillLight(p, n) + glow);
  }
  // Lamps and windows are out while the Sun is on them, and come on as it leaves.
  float dusk(float vis, float sunUp) { return 1.0 - 0.975 * smoothstep(0.02, 0.5, vis * smoothstep(-0.02, 0.12, sunUp)); }
  // Which stretches of the walls' galleries are lit from top to bottom at night (ring-walls.js), 0 to 1: id the bay, g the
  // gallery, own the hall's own number; and what the walls at (s, h) shine with, seen from afar, in the water.
  float busyHall(float id, float g, float own) { return smoothstep(0.5, 0.64, vnoise(vec2(id * 0.19 + g * 17.0, g * 3.1)) + 0.2 * (own - 0.5)); }
  float wallGlow(float s, float h) {
    float y = (h - 66.0) / 74.0, g = floor(clamp(y, 0.0, 2.0)), u = y - g;
    return (0.06 + 0.4 * busyHall(s / 21.8166, g, 0.5)) * smoothstep(-0.08, 0.1, u) * (1.0 - smoothstep(0.7, 0.92, u));
  }
`;

// The end of every fragment shader of the open Ring: through the air, and out.
export const RING_OUT = /* glsl */ `
    vec4 air = airLight(vPos, vis);
    gl_FragColor = vec4(colour * air.a + air.rgb, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
`;
