// sea-water.js — the Gulf's water near enough to have a shape: a fan of rings laid out round the point under the eye, out past the horizon,
// each corner lifted to the height the core is solid at there and then (sea-level.js, orbit_sea.h), and coloured pixel by pixel in the globe's
// own air: the sky it mirrors is the sky's table (earth-sky.js), the Sun's light that of the ground's, the haze before it that of
// everything's. The waves too small or too far off for a pixel to tell are not left out but counted: they roughen the mirror (Cox and Munk's
// slopes; Bruneton, Neyret and Holzschuch 2010 for what a rough sea mirrors on the mean). Far off it goes over into the globe's sea. MIT.

import * as THREE from 'three';
import { AIR_GLSL } from './earth-air.js';
import { PRINT_GLSL, SKY_VIEW_GLSL } from './earth-sky.js';
import { RE } from './frames.js';
import { CARRIED, GREAT, GREAT_LONG, GULF, REACH, SEA_WAVES, STEEPNESS, TO_SHORE } from './sea-level.js';

const f = (x) => { const t = String(x); return /[.e]/.test(t) ? t : `${t}.0`; };
export const RIPPLES = 14;

export const GREAT_GLSL = /* glsl */ `
  // The great wave (sea.cpp, greatAt). uGreat: the eye along the way it goes, from its crest, and to the right of that way, m; its height,
  // m (0: there is none); how far it has broken. uGreatLong: the lengths of its front and its back; the draw-down's depth, and how far ahead. uDrawLong: that one's length.
  uniform vec4 uGreat;
  uniform vec4 uGreatLong;
  uniform float uDrawLong;
  const vec2 SHOREWARD = vec2(${f(TO_SHORE[0].toFixed(9))}, ${f(TO_SHORE[1].toFixed(9))});
  const float E1 = ${f((0.75 * STEEPNESS).toFixed(6))}, E2 = ${f((0.625 * STEEPNESS * STEEPNESS).toFixed(6))}, E3 = ${f((1.2625 * STEEPNESS * STEEPNESS).toFixed(6))};
  vec2 alongAside(vec2 g) { return vec2(dot(g, SHOREWARD), g.x * SHOREWARD.y - g.y * SHOREWARD.x) + uGreat.xy; }
  float crestAhead(float b) { return 15.0 * sin(b / 377.0) + 9.0 * sin(b / 163.0 + 2.0) - b * b / ${f(2 * GREAT.bow)}; }
  float crestHigher(float b) { return 1.0 + 0.045 * sin(b / 510.0 + 1.1) + 0.03 * sin(b / 211.0 + 4.0); }
  // its height at p, m along and aside; and into on: how far ahead of its crest that is, in its own lengths there
  float greatHigh(vec2 p, out float on) {
    float x = p.x - crestAhead(p.y), u = x / (x > 0.0 ? uGreatLong.x : uGreatLong.y), v = (x - uGreatLong.w) / uDrawLong;
    on = u;
    float a = exp(-min(abs(u), 12.0)), s = 2.0 * a / (1.0 + a * a), s2 = s * s, t2 = 1.0 - s2;
    float b = exp(-min(abs(v), 12.0)), d = 2.0 * b / (1.0 + b * b);
    return (1.0 - smoothstep(${f(GREAT.full)}, ${f(GREAT.gone)}, abs(p.y))) * (uGreat.z * crestHigher(p.y) * (s2 - E1 * s2 * t2 + E2 * s2 * t2 - E3 * s2 * s2 * t2) - uGreatLong.z * d * d);
  }
  // how far on it has carried the water, m
  float greatCarried(float on, float aside) { return (1.0 - smoothstep(${f(GREAT.full)}, ${f(GREAT.gone)}, abs(aside))) * uGreat.z * ${f((GREAT_LONG / GULF.depth).toFixed(6))} * (1.0 - tanh(clamp(on, -9.0, 9.0))); }

  // What a ray from a place on the water, p m along and aside of the great wave's crest and h m up, meets of it on a way w (m along, aside and up for
  // each it goes): how much of the ray is clear, 0 to 1, and into inside how many metres of it lie in the water, with what share of its first few does.
  float greatClear(vec2 p, float h, vec3 w, float far, out vec2 inside) {
    float clear_ = 1.0, on, was = 0.0;
    inside = vec2(0.0);
    for (int i = 0; i < 12; i++) {
      float x = (float(i) + 0.6) / 12.0, t = far * x * x, over = h + w.z * t - greatHigh(p + w.xy * t, on);   // closer together near by
      clear_ = min(clear_, smoothstep(-0.02, 0.03, over / t));
      float in_ = smoothstep(1.0, -1.0, over);
      inside.x += (t - was) * in_;
      if (i < 3) inside.y = max(inside.y, in_);
      was = t;
    }
    return clear_;
  }
`;

// The platform's boxes (rig-view.js, occluders) as what they keep the light from: how much of it comes to o along d, 0 to 1. Its own ways: along, up, aside.
export const BOXES = 24;
export const BOXES_GLSL = /* glsl */ `
  uniform vec4 uBoxLow[${BOXES}];   // a corner, and how much of the light it stops: a lattice lets most of it by
  uniform vec4 uBoxHigh[${BOXES}];  // the other
  uniform float uBoxes;             // how many there are now
  float boxesClear(vec3 o, vec3 d) {
    float lit = 1.0;
    vec3 inv = 1.0 / (d + vec3(lessThan(abs(d), vec3(1e-5))) * 1e-5);
    for (int i = 0; i < ${BOXES}; i++) {
      if (float(i) >= uBoxes) break;
      vec3 a = (uBoxLow[i].xyz - o) * inv, b = (uBoxHigh[i].xyz - o) * inv, m = min(a, b), M = max(a, b);
      float t0 = max(max(m.x, m.y), m.z), t1 = min(min(M.x, M.y), M.z);
      if (t0 > 0.02) lit *= 1.0 - uBoxLow[i].w * smoothstep(0.0, 0.25 + 0.012 * t0, t1 - t0);
    }
    return lit;
  }
`;

// The waves' height and slope at g, m east and north of the eye's place on the Gulf's level.
export const WAVES_GLSL = /* glsl */ `
  #define WAVES ${SEA_WAVES}
  uniform vec4 uWave[WAVES];     // the way each goes, rad/m east and north; m tall; its phase under the eye now
  uniform vec2 uSeaEye;          // the eye on the Gulf's level, m
  float seaShare(vec2 g) {
    vec2 at = uSeaEye + g;
    float to = dot(at, vec2(${f(TO_SHORE[0].toFixed(9))}, ${f(TO_SHORE[1].toFixed(9))}));
    return (1.0 - smoothstep(${f(REACH.full)}, ${f(REACH.gone)}, length(at))) * (1.0 - smoothstep(${f(REACH.shoal)}, ${f(REACH.shore)}, to))
      * smoothstep(${f(REACH.west)}, ${f(REACH.westFull)}, at.x) * (1.0 - smoothstep(${f(REACH.northFull)}, ${f(REACH.north)}, at.y));
  }
  ${GREAT_GLSL}
  // The height at g, m, where the mesh's corners stand so far apart: a wave they cannot carry is left to the colour.
  float seaHigh(vec2 g, float apart) {
    float c = 0.0, s = 0.0, ck = 0.0, sk = 0.0, much = seaShare(g), lifted = 0.0;
    if (uGreat.z > 0.0) {
      vec2 p = alongAside(g);
      float on;
      lifted = greatHigh(p, on);
      g -= SHOREWARD * greatCarried(on, p.y);   // where the water here was before it came
    }
    for (int i = 0; i < WAVES; i++) {
      float k = length(uWave[i].xy), keep = 1.0 - smoothstep(${f(CARRIED[0])}, ${f(CARRIED[1])}, k * apart);
      if (keep <= 0.0) continue;
      float at = dot(uWave[i].xy, g) + uWave[i].w, a = uWave[i].z * keep, ac = a * cos(at), as = a * sin(at);
      c += ac; s += as; ck += k * ac; sk += k * as;
    }
    return lifted + much * (c + 0.5 * much * (c * ck - s * sk));
  }
`;

const VERTEX = /* glsl */ `
  attribute vec2 aAt;            // how far round the fan, 0 to 1, and how far out
  uniform vec4 uFan;             // the first ring's radius and the last's, m; the fan's middle and its half width, rad
  uniform vec3 uEyeUp;           // the vertical at the eye, and two level ways
  uniform vec3 uOne;
  uniform vec3 uTwo;
  uniform mat2 uToGulf;          // what a step along those is on the Gulf's level
  uniform float uEyeHigh;        // m: the eye over the sphere
  uniform vec2 uGrid;            // the fan's steps, round and out
  const float RE = ${f(RE.toFixed(1))};
  ${WAVES_GLSL}
  varying vec3 vRel;
  varying vec2 vG;
  varying float vOut;
  #if RIDGE
    // The great wave's own mesh: strips along its crest, close together about the top, so that it is a line and not a saw's edge however far off. Its
    // corners are laid out on the Gulf's level, and lifted off it straight up.
    uniform vec3 uGulfE;
    uniform vec3 uGulfN;
    uniform vec3 uGulfU;
    uniform vec2 uRidge;           // where along it the strips are closest, m aside; and how close, m
    varying float vEdge;
    void main() {
      float w = aAt.x * 2.0 - 1.0, v = aAt.y * 2.0 - 1.0, wide = ${f(GREAT.gone)} * 2.0, k = log(1.0 + wide / uRidge.y);
      float aside = clamp(uRidge.x + sign(w) * uRidge.y * (exp(k * abs(w)) - 1.0), -${f(GREAT.gone)}, ${f(GREAT.gone)});
      float x = v * abs(v) * (v > 0.0 ? 3.6 * uGreatLong.x : 3.2 * uGreatLong.y);
      vec2 p = vec2(x + crestAhead(aside), aside) - uGreat.xy;                     // along and aside, from the eye
      vec2 g = vec2(p.x * SHOREWARD.x + p.y * SHOREWARD.y, p.x * SHOREWARD.y - p.y * SHOREWARD.x);
      float high = seaHigh(g, 2.0 * max(2.0 * abs(v) * 3.4 * max(uGreatLong.x, uGreatLong.y) / uGrid.y, (abs(aside - uRidge.x) + uRidge.y) * k / uGrid.x));
      vec2 at = uSeaEye + g;
      float z0 = sqrt(RE * RE - dot(uSeaEye, uSeaEye)), z1 = sqrt(RE * RE - dot(at, at));
      vec3 up = (uGulfE * at.x + uGulfN * at.y + uGulfU * z1) / RE;
      vRel = uGulfE * g.x + uGulfN * g.y - uGulfU * (dot(g, 2.0 * uSeaEye + g) / (z0 + z1)) + up * high - uEyeUp * uEyeHigh;
      vG = g;
      vOut = 0.0;
      vEdge = abs(v);
      gl_Position = projectionMatrix * viewMatrix * vec4(vRel, 1.0);
    }
  #else
  void main() {
    float a = uFan.z + (aAt.x * 2.0 - 1.0) * uFan.w, steep = log(uFan.y / uFan.x), r = uFan.x * exp(steep * aAt.y);
    vec2 w = vec2(cos(a), sin(a));
    float rho = r / RE, sn = rho * (1.0 - rho * rho / 6.0), fall = 0.5 * rho * rho * (1.0 - rho * rho / 12.0);   // sine, and one less the cosine
    vec2 g = uToGulf * w * (RE * sn) - uSeaEye * fall;
    float high = seaHigh(g, r * max(steep / uGrid.y, 2.0 * uFan.w / uGrid.x));
    vRel = uEyeUp * (high * (1.0 - fall) - uEyeHigh - RE * fall) + (uOne * w.x + uTwo * w.y) * ((RE + high) * sn);
    vG = g;
    vOut = r / uFan.y;
    gl_Position = projectionMatrix * viewMatrix * vec4(vRel, 1.0);
  }
  #endif
`;

const FRAGMENT = /* glsl */ `
  precision highp float;
  #define RIPPLES ${RIPPLES}
  uniform vec4 uRipple[RIPPLES];
  uniform vec3 uEyeUp;
  uniform vec3 uOne;
  uniform vec3 uTwo;
  uniform mat2 uToGulf;
  uniform float uEyeHigh;
  uniform vec3 uSun;
  uniform float uSunE;
  uniform float uRough;          // the variance of the slopes of all the waves shorter than the ripples
  uniform float uShown;          // how much of it is shown: all, but high up, where the globe's own sea does
  const float RE = ${f(RE.toFixed(1))};
  const float PI = 3.14159265;
  ${AIR_GLSL}
  ${SKY_VIEW_GLSL}
  ${PRINT_GLSL}
  ${WAVES_GLSL}
  ${BOXES_GLSL}
  uniform vec3 uRigSun;          // toward the Sun in the platform's ways
  varying vec3 vRel;
  varying vec2 vG;
  varying float vOut;
  #if RIDGE
    varying float vEdge;
  #endif

  #define WHEN(c) for (int once = 0; once < 1 && (c); once++)   // done once where it holds: a loop no pixel of a group enters costs nothing (earth-ground.js)

  void main() {
    float t = length(vRel);
    vec3 d = vRel / t, up = normalize(uEyeUp * (RE + uEyeHigh) + vRel);
    vec2 gx = dFdx(vG), gy = dFdy(vG);
    float much = seaShare(vG), lost = uRough, lifted = 0.0, on = 9.0, drawn = 1.0;
    vec2 at_ = vG, hill = vec2(0.0), p = vec2(1e6);
    WHEN(uGreat.z > 0.0) {
      p = alongAside(vG);
      lifted = greatHigh(p, on);
      float off;
      hill = vec2(greatHigh(p + vec2(1.0, 0.0), off) - greatHigh(p - vec2(1.0, 0.0), off), greatHigh(p + vec2(0.0, 4.0), off) - greatHigh(p - vec2(0.0, 4.0), off)) * vec2(0.5, 0.125);
      at_ -= SHOREWARD * greatCarried(on, p.y);
      drawn = 1.0 + max(0.0, lifted) / ${f(GULF.depth)};   // the waves on it are drawn together, as the water under them stands up
    }

    // the solid waves: height and slope; a wave a pixel is too wide for goes to the roughness
    float c = 0.0, s = 0.0, ck = 0.0, sk = 0.0;
    vec2 cd = vec2(0.0), sd = vec2(0.0), ckd = vec2(0.0), skd = vec2(0.0);
    for (int i = 0; i < WAVES; i++) {
      vec2 k2 = uWave[i].xy;
      float k = length(k2), wide = abs(dot(k2, gx)) + abs(dot(k2, gy)), keep = 1.0 - smoothstep(0.8, 2.8, wide), a = uWave[i].z;
      lost += (1.0 - keep * keep) * 0.5 * a * a * k * k * much * much;
      if (keep <= 0.0) continue;
      a *= keep;
      float at = dot(k2, at_) + uWave[i].w, ac = a * cos(at), as = a * sin(at);
      c += ac; s += as; ck += k * ac; sk += k * as;
      cd += k2 * ac; sd += k2 * as; ckd += k * k2 * ac; skd += k * k2 * as;
    }
    float high = much * (c + 0.5 * much * (c * ck - s * sk));
    vec2 slope = much * (-sd + 0.5 * much * (-sd * ck - c * skd - cd * sk - s * ckd));
    // the ripples: slope alone
    float still = mix(0.35, 1.0, much);
    for (int i = 0; i < RIPPLES; i++) {
      vec2 k2 = uRipple[i].xy;
      float k = length(k2), wide = abs(dot(k2, gx)) + abs(dot(k2, gy)), keep = 1.0 - smoothstep(0.8, 2.8, wide), a = uRipple[i].z * still;
      lost += (1.0 - keep * keep) * 0.5 * a * a * k * k;
      if (keep <= 0.0) continue;
      slope -= k2 * (a * keep * sin(dot(k2, at_) + uRipple[i].w));
    }
    // what the great wave draws together stands steeper along its way; and its own slope
    slope += SHOREWARD * (drawn - 1.0) * dot(slope, SHOREWARD) + SHOREWARD * hill.x + vec2(SHOREWARD.y, -SHOREWARD.x) * hill.y;
    vec2 lean = slope * uToGulf;   // along the eye's own two level ways
    vec3 n = normalize(up - uOne * lean.x - uTwo * lean.y);

    // the mean of what a sea so rough sends back: more of the sky from higher up, and less of it, the lower one looks along it
    float s2 = max(lost, 1e-4), sv = sqrt(0.5 * s2);
    float cv = dot(-d, n);
    vec3 level_ = normalize(d - up * dot(d, up) + 1e-5 * uOne);
    n = normalize(n - level_ * (1.25 * sv * sv / (sv + max(cv, 0.0)) + max(0.0, 0.03 - cv)));
    cv = max(dot(-d, n), 0.015);
    float fres = 0.02 + 0.98 * pow(1.0 - cv, 5.0 * exp(-2.69 * sv)) / (1.0 + 22.7 * pow(sv, 1.5));
    vec3 r = reflect(d, n);
    r = normalize(r + up * max(0.0, 0.01 - dot(r, up)));
    vec3 T, unused;
    vec3 mirrored = skyLight(r, false, dot(r, uSun), unused);
    float mus = dot(up, uSun);
    vec3 sun = airSun(0.0, mus), sky = airSky(mus);

    // the great wave stands before the Sun, and before the sky that the water ahead of it would mirror
    vec3 body = vec3(0.0016, 0.0072, 0.0150), through = vec3(0.0);
    float crest = smoothstep(0.9, 3.2, high), against = pow(max(dot(d, uSun), 0.0), 4.0) * max(0.0, 0.25 - dot(n, uSun));
    WHEN(uGreat.z > 1.0 && abs(on) < 14.0) {
      vec2 lv = vec2(dot(uSun, uOne), dot(uSun, uTwo)), rv = vec2(dot(r, uOne), dot(r, uTwo));
      vec2 sg = uToGulf * lv, rg = uToGulf * rv;
      vec3 ws = vec3(dot(sg, SHOREWARD), sg.x * SHOREWARD.y - sg.y * SHOREWARD.x, max(mus, 0.02)), wr = vec3(dot(rg, SHOREWARD), rg.x * SHOREWARD.y - rg.y * SHOREWARD.x, max(dot(r, up), 0.03));
      float tall = uGreat.z * 1.08;
      vec2 inside, unused_;
      float lit = greatClear(p, lifted + 0.5, ws, clamp((tall - lifted) / ws.z, 4.0, 2600.0), inside);
      // the light that comes through it: green where it is thin, and blue, and none
      vec3 comes = exp(-inside.x * vec3(0.16, 0.021, 0.024)) * inside.y;
      through += (1.0 - lit) * comes * vec3(0.05, 0.42, 0.40) * 0.10 * (0.35 + 0.65 * pow(max(dot(d, uSun), 0.0), 2.0)) * (1.0 - fres);
      sun *= lit;
      float open_ = greatClear(p, lifted + 0.5, wr, clamp((tall - lifted) / wr.z, 4.0, 1800.0), unused_);
      mirrored = mix(body * sky * 1.6 + 0.045 * skyLight(up, false, mus, unused), mirrored, open_);
    }

    // the Sun off the facets that face it
    vec3 h = normalize(uSun - d);
    float ch = max(dot(n, h), 1e-3), t2 = (1.0 - ch * ch) / (ch * ch), fsun = 0.02 + 0.98 * pow(1.0 - max(dot(h, uSun), 0.0), 5.0);
    float glint = fsun * exp(-t2 / s2) / (4.0 * PI * s2 * sqrt(cv * cv + 0.16 * s2) * ch * ch * ch * ch) * smoothstep(-0.02, 0.05, dot(n, uSun) + 0.1);

    // the water's own light, from below: dark and blue where it is deep; green through a crest that stands between the eye and the Sun
    // and the platform, in its shadow and in the mirror
    vec2 place = uSeaEye + vG;
    vec3 rig = vec3(dot(place, SHOREWARD), high, place.x * SHOREWARD.y - place.y * SHOREWARD.x);
    WHEN(uBoxes > 0.5 && dot(rig.xz, rig.xz) < 640000.0) {
      sun *= boxesClear(rig + vec3(0.0, 0.05, 0.0), uRigSun);
      vec2 rg = uToGulf * vec2(dot(r, uOne), dot(r, uTwo));
      float open_ = boxesClear(rig + vec3(0.0, 0.05, 0.0), normalize(vec3(dot(rg, SHOREWARD), max(dot(r, up), 0.02), rg.x * SHOREWARD.y - rg.y * SHOREWARD.x)));
      mirrored = mix(0.045 * sky + 0.02 * sun, mirrored, open_);
    }
    through += sun * vec3(0.004, 0.050, 0.040) * crest * against * (1.0 - fres);
    vec3 back = (1.0 - fres) * body * (sun * max(mus, 0.0) + sky) / PI + through + fres * mirrored + sun * glint;

    // the air before it: what of the whole ray's light lies nearer than it does
    vec3 light = uSunE * skyLight(d, true, dot(d, uSun), T);
    float over = max(uEyeHigh, 1.0);
    vec3 ext = AIR_R * (8000.0 / over) * (1.0 - exp(-over / 8000.0)) + AIR_MX * (1200.0 / over) * (1.0 - exp(-over / 1200.0));
    vec3 Tc = exp(-ext * t);
    vec3 natural = uSunE * back * Tc + light * clamp((1.0 - Tc) / max(1.0 - T, vec3(1e-3)), 0.0, 1.0);
    #if RIDGE
      gl_FragColor = vec4(print(natural), 1.0 - smoothstep(0.86, 1.0, vEdge));
    #else
      gl_FragColor = vec4(print(natural), uShown * (1.0 - smoothstep(0.62, 0.98, vOut)));
    #endif
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// The fan's corners: round, and out; ring by ring from the eye, so that what is near is drawn first and hides what is behind it.
function fan(around, out) {
  const at = new Float32Array((around + 1) * (out + 1) * 2), index = new Uint32Array(around * out * 6);
  let k = 0;
  for (let j = 0; j <= out; j++) for (let i = 0; i <= around; i++) { at[k++] = i / around; at[k++] = j / out; }
  k = 0;
  for (let j = 0; j < out; j++) for (let i = 0; i < around; i++) { const a = j * (around + 1) + i, b = a + around + 1; index.set([a, a + 1, b, b, a + 1, b + 1], k); k += 6; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('aAt', new THREE.BufferAttribute(at, 2));
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((around + 1) * (out + 1) * 3), 3));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}

// The heights the shader gives, for a test to hold against the core's: at: places, m from the eye's on the Gulf's level.
export function heightsDrawn(renderer, uniforms, at, apart) {
  const n = at.length, target = new THREE.WebGLRenderTarget(n, 1, { type: THREE.FloatType, depthBuffer: false });
  const places = new Float32Array(n * 4);
  at.forEach((p, i) => places.set([p[0], p[1], 0, 0], i * 4));
  const map = new THREE.DataTexture(places, n, 1, THREE.RGBAFormat, THREE.FloatType);
  map.needsUpdate = true;
  const m = new THREE.ShaderMaterial({
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', toneMapped: false, depthTest: false, depthWrite: false,
    fragmentShader: `precision highp float; uniform sampler2D uPlaces; uniform float uApart; ${WAVES_GLSL} void main() { gl_FragColor = vec4(seaHigh(texelFetch(uPlaces, ivec2(gl_FragCoord.xy), 0).xy, uApart)); }`,
    uniforms: { uWave: uniforms.uWave, uSeaEye: uniforms.uSeaEye, uGreat: uniforms.uGreat, uGreatLong: uniforms.uGreatLong, uDrawLong: uniforms.uDrawLong, uPlaces: { value: map }, uApart: { value: apart } },
  });
  const tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), m), scene = new THREE.Scene(), out = new Float32Array(n * 4), was = renderer.getRenderTarget();
  tri.frustumCulled = false;
  scene.add(tri);
  renderer.setRenderTarget(target);
  renderer.render(scene, new THREE.Camera());
  renderer.readRenderTargetPixels(target, 0, 0, n, 1, out);
  renderer.setRenderTarget(was);
  for (const x of [target, map, m, tri.geometry]) x.dispose();
  return at.map((_, i) => out[i * 4]);
}

export class Water {
  // air: the globe's own uniforms (earth.uniforms), taken by reference, so that it is lit and hazed as the globe is this frame
  // ridge: the great wave's strips, along it and across
  constructor(air, { around = 192, out = 320, ridge = [200, 72] } = {}) {
    const take = ['uAirT', 'uAirM', 'uAirE', 'uSkyView', 'uSkyR', 'uSkyS', 'uSkyT', 'uUp', 'uSunFlat', 'uSun', 'uSunE', 'uGain', 'uLook'];
    for (const n of take) if (!air[n]) throw new Error(`the globe has no ${n}: the sea cannot be lit as it is`);
    this.uniforms = {
      ...Object.fromEntries(take.map((n) => [n, air[n]])),
      uWave: { value: new Float32Array(SEA_WAVES * 4) }, uRipple: { value: new Float32Array(RIPPLES * 4) }, uSeaEye: { value: new THREE.Vector2() },
      uFan: { value: new THREE.Vector4(1, 1e4, 0, Math.PI) }, uGrid: { value: new THREE.Vector2(around, out) },
      uEyeUp: { value: new THREE.Vector3(0, 1, 0) }, uOne: { value: new THREE.Vector3(1, 0, 0) }, uTwo: { value: new THREE.Vector3(0, 0, -1) },
      uGreat: { value: new THREE.Vector4() }, uGreatLong: { value: new THREE.Vector4(1, 1, 0, 1) }, uDrawLong: { value: 1 },
      uBoxLow: { value: Array.from({ length: BOXES }, () => new THREE.Vector4()) }, uBoxHigh: { value: Array.from({ length: BOXES }, () => new THREE.Vector4()) }, uBoxes: { value: 0 }, uRigSun: { value: new THREE.Vector3(0, 1, 0) },
      uGulfE: { value: new THREE.Vector3(1, 0, 0) }, uGulfN: { value: new THREE.Vector3(0, 0, -1) }, uGulfU: { value: new THREE.Vector3(0, 1, 0) }, uRidge: { value: new THREE.Vector2(0, 100) },
      uToGulf: { value: new THREE.Matrix2() }, uEyeHigh: { value: 1 }, uRough: { value: 0.03 }, uShown: { value: 1 },
    };
    const made = (grid, defines, name, renderOrder, own = {}) => {
      const m = new THREE.Mesh(fan(...grid), new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...this.uniforms, ...own }, defines, transparent: true, depthWrite: true, side: THREE.DoubleSide }));
      return Object.assign(m, { frustumCulled: false, renderOrder, name });
    };
    this.level = made([around, out], { RIDGE: 0 }, 'sea.water', -11);   // first, for the ridge's edges are blended over it
    this.ridge = made(ridge, { RIDGE: 1 }, 'sea.ridge', -10, { uGrid: { value: new THREE.Vector2(...ridge) } });
    this.ridge.visible = false;
    this.mesh = new THREE.Group();
    this.mesh.name = 'sea';
    this.mesh.add(this.level, this.ridge);
  }

  dispose() { this.mesh.removeFromParent(); for (const m of [this.level, this.ridge]) { m.geometry.dispose(); m.material.dispose(); } }
}
