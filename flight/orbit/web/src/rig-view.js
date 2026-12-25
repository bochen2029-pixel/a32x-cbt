// rig-view.js — the platform in the Gulf, drawn (rig-shape.js has its shape): in the globe's own light and air, as the water about it is
// (sea-water.js), its shadows cast by the core's own boxes, the great wave's shadow coming up its legs, its windows and lamps lit at dusk, and
// its flare burning. MIT.

import * as THREE from 'three';
import { AIR_GLSL } from './earth-air.js';
import { PRINT_GLSL, SKY_VIEW_GLSL } from './earth-sky.js';
import { RE } from './frames.js';
import { Lamps } from './lamps.js';
import { KIND, flareAt, platform, rigLamps, skySeen } from './rig-shape.js';
import { BOXES, BOXES_GLSL, GREAT_GLSL } from './sea-water.js';

const VERTEX = /* glsl */ `
  attribute vec3 way;
  attribute vec4 tint;           // its colour, and how much of the sky it sees
  attribute float stuff;
  varying vec3 vP;
  varying vec3 vN;
  varying vec4 vTint;
  varying float vStuff;
  varying vec3 vRel;
  void main() {
    vP = position;
    vN = way;
    vTint = vec4(tint.rgb * tint.rgb, tint.a);
    vStuff = stuff;
    vec4 at = modelMatrix * vec4(position, 1.0);
    vRel = at.xyz;
    gl_Position = projectionMatrix * viewMatrix * at;
  }
`;

// The name on the deck and on the house, as strokes in letters 4 wide and 6 high: ax, ay, bx, by.
const LETTERS = { P: [[0, 0, 0, 6], [0, 6, 3.4, 6], [3.4, 6, 3.4, 3], [3.4, 3, 0, 3]], A: [[0, 0, 0, 4.6], [0, 4.6, 1.7, 6], [1.7, 6, 3.4, 4.6], [3.4, 4.6, 3.4, 0], [0, 2.4, 3.4, 2.4]], T: [[0, 6, 3.4, 6], [1.7, 6, 1.7, 0]], I: [[1.7, 0, 1.7, 6]],
  E: [[0, 0, 0, 6], [0, 6, 3.4, 6], [0, 3, 2.6, 3], [0, 0, 3.4, 0]], N: [[0, 0, 0, 6], [0, 6, 3.4, 0], [3.4, 0, 3.4, 6]], C: [[3.4, 6, 0, 6], [0, 6, 0, 0], [0, 0, 3.4, 0]] };
export const NAME = 'PATIENCE';
const STROKES = [...NAME].flatMap((c, i) => LETTERS[c].map(([ax, ay, bx, by]) => [ax + i * 5, ay, bx + i * 5, by]));
const f = (x) => { const t = String(x); return /[.e]/.test(t) ? t : `${t}.0`; };

const FRAGMENT = /* glsl */ `
  precision highp float;
  uniform vec3 uSun;
  uniform float uSunE;
  uniform float uEyeHigh;
  uniform vec3 uEyeUp;
  uniform highp sampler3D uGrain;
  uniform float uGrainN;
  uniform vec3 uRigSun;          // toward the Sun in the platform's own ways
  uniform vec3 uRigEye;          // the eye there, m
  uniform vec2 uCrest;           // the platform's middle from the great wave's crest, along and aside, m
  uniform float uDark;           // 0 by day to 1 by night
  uniform float uPixel;          // rad a pixel
  uniform vec4 uFlame;           // the flare's fire, and how bright
  const float RE = ${RE.toFixed(1)};
  const float PI = 3.14159265;
  ${AIR_GLSL}
  ${SKY_VIEW_GLSL}
  ${PRINT_GLSL}
  ${GREAT_GLSL}
  ${BOXES_GLSL}
  varying vec3 vP;
  varying vec3 vN;
  varying vec4 vTint;
  varying float vStuff;
  varying vec3 vRel;
  #define WHEN(c) for (int once = 0; once < 1 && (c); once++)

  vec4 grain(vec3 p, float size, float foot) { return textureLod(uGrain, p / size, log2(max(foot * uGrainN / size, 1.0))); }
  // The name, its first letter's foot at the origin, a letter 4 wide and 6 high: 1 on a stroke.
  float name(vec2 p, float foot) {
    if (p.x < -1.0 || p.y < -1.0 || p.x > ${f(NAME.length * 5)} || p.y > 7.0) return 0.0;
    float d = 1e3;
    const vec4 S[${STROKES.length}] = vec4[${STROKES.length}](${STROKES.map((s) => `vec4(${s.map(f).join(', ')})`).join(', ')});
    for (int i = 0; i < ${STROKES.length}; i++) {
      vec2 a = S[i].xy, b = S[i].zw - a, q = p - a;
      d = min(d, length(q - b * clamp(dot(q, b) / dot(b, b), 0.0, 1.0)));
    }
    return 1.0 - smoothstep(0.46 - foot, 0.46 + foot, d);
  }
  float band(float x, float low, float high, float foot) { return smoothstep(low - foot, low + foot, x) * (1.0 - smoothstep(high - foot, high + foot, x)); }

  void main() {
    float t = length(vRel), foot = max(t * uPixel, 1e-3);
    vec3 d = vRel / t, N = normalize(vN), V = normalize(uRigEye - vP), c = vTint.rgb;
    if (dot(N, V) < 0.0) N = -N;
    int stuff = int(vStuff + 0.5);
    float gloss = 0.05, wet = smoothstep(7.5, 4.0, vP.y), glow = 0.0;
    vec4 g = grain(vP * vec3(1.0, 0.16, 1.0) + 3.0, 26.0, foot), h = grain(vP.zxy, 3.1, foot);
    vec3 lampLit = vec3(0.0);
    if (stuff == 4) c = mix(vec3(0.030, 0.034, 0.022), vec3(0.085, 0.075, 0.05), smoothstep(0.45, 0.8, h.b)) * (0.5 + g.r);   // weed and mussels
    else {
      // rust runs down from the seams; a coat of paint is never quite one colour
      float rust = smoothstep(0.70, 0.94, 0.62 * g.r + 0.38 * h.g) * (stuff == 2 ? 0.22 : 0.7);
      c = mix(c * (0.92 + 0.10 * h.r + 0.08 * g.g), vec3(0.17, 0.075, 0.035) * (0.6 + 0.8 * h.g), rust);
      if (stuff == 2) c *= 1.0 - 0.16 * band(fract((vP.y - 33.0) / 4.1), 0.965, 1.0, foot / 4.1) - 0.05 * band(fract(vP.x / 3.1 + vP.z / 3.1 + 0.02), 0.985, 1.0, foot / 3.1);   // the plates' seams
    }
    if (stuff == 1) c *= 0.8 + 0.4 * band(fract(vP.x * 0.5) + 0.0 * vP.z, 0.06, 0.94, foot * 0.5);
    if (stuff == 2 && abs(N.y) < 0.5) {   // a wall with windows, a floor every 4.1 m
      vec2 u = vec2(abs(N.x) > 0.5 ? vP.z : vP.x, vP.y - 33.0), cell = vec2(3.1, 4.1), at = floor(u / cell), in_ = u - at * cell;
      float pane = band(in_.x, 0.75, 2.35, foot) * band(in_.y, 1.55, 2.75, foot) * step(0.0, u.y) * (1.0 - smoothstep(0.5, 1.6, foot));
      float own = fract(sin(dot(at, vec2(12.9, 78.2)) + 3.0 * floor(N.x + 2.0 * N.z)) * 4375.5);
      c = mix(c, vec3(0.012, 0.016, 0.02), pane);
      gloss = mix(gloss, 0.55, pane);
      glow = pane * step(0.42, own) * uDark;
      if (N.x < -0.5) c = mix(c, vec3(0.03, 0.05, 0.09), 0.9 * name((vec2(vP.z, vP.y) - vec2(-13.0, 45.2)) / 0.66, foot / 0.66));   // the name over the landing deck
    }
    if (stuff == 3 && N.y > 0.5) {   // the landing deck: a ring, a bar across it, the name at its landward side
      vec2 p = vec2(vP.x + 46.0, vP.z);
      float far = length(p), ring = band(far, 18.6, 20.0, foot) + band(far, 0.0, 1.1, foot) + band(abs(p.y), 0.0, 0.35, foot) * band(abs(p.x), 9.0, 18.6, foot);
      float edge = band(max(abs(p.x), abs(p.y)), 26.6, 27.2, foot), word = name(vec2(-(p.y) + 13.7, p.x - 21.0) / vec2(0.7, 0.7) + vec2(0.0, 0.0), foot / 0.7);
      c = mix(vTint.rgb * (0.86 + 0.14 * h.r + 0.14 * grain(vP, 0.6, foot).r), vec3(0.055, 0.058, 0.055), 0.55 * smoothstep(0.55, 0.9, g.g) * smoothstep(24.0, 4.0, far));   // worn dark where they come down
      c = mix(c, vec3(0.62, 0.62, 0.58) * (0.75 + 0.35 * g.r), clamp(ring + edge, 0.0, 1.0));
      c = mix(c, vec3(0.62, 0.42, 0.05), word);
    }
    if (stuff == 6) c = mix(c, vec3(0.6), band(vP.y, 38.2, 38.6, foot));
    c *= 1.0 - 0.45 * wet;
    gloss = mix(gloss, 0.35, wet);

    vec3 up = normalize(uEyeUp * (RE + uEyeHigh) + vRel), T, unused;
    float mus = dot(up, uSun);
    vec3 sun = airSun(max(vP.y, 0.0), mus), sky = airSky(mus);
    float ndl = max(dot(N, uRigSun), 0.0), lit = ndl > 0.0 ? boxesClear(vP + N * 0.06, uRigSun) : 0.0;
    WHEN(uGreat.z > 1.0 && uCrest.x > -2500.0 && uCrest.x < 6000.0) { vec2 inside; lit *= greatClear(uCrest + vP.xz, vP.y, vec3(uRigSun.x, uRigSun.z, max(uRigSun.y, 0.02)), clamp((uGreat.z * 1.08 - vP.y) / max(uRigSun.y, 0.02), 4.0, 2600.0), inside); }
    float seen = vTint.a;
    // the sky from above, and from below what the sea sends back of it
    vec3 round_ = sky * (seen * (0.55 + 0.45 * N.y) + 0.075 * (0.5 - 0.5 * N.y)) + sun * max(mus, 0.0) * 0.03 * (0.5 - 0.5 * N.y);
    vec3 back = c * (sun * ndl * lit + round_) / PI;
    vec3 H = normalize(V + uRigSun);
    float fres = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0), shine = mix(18.0, 260.0, gloss);
    back += sun * lit * ndl * fres * gloss * (shine + 8.0) / 25.0 * pow(max(dot(N, H), 0.0), shine);
    vec3 r = reflect(d, normalize(vRel * 0.0 + (dot(N, vec3(0.0, 1.0, 0.0)) > 0.99 ? up : up * N.y)));   // what glass and wet steel mirror: the sky's own light, mean
    back += fres * gloss * seen * sky / PI * (0.6 + 0.8 * max(N.y, 0.0)) * step(-9.0, r.x);
    vec3 light = uSunE * skyLight(d, dot(d, uUp) < uSkyView.x, dot(d, uSun), T);
    float hm = max(abs(uEyeHigh - vP.y), 1.0), lo = max(0.0, min(uEyeHigh, vP.y));
    vec3 ext = AIR_R * exp(-lo / 8000.0) * (8000.0 / hm) * (1.0 - exp(-hm / 8000.0)) + AIR_MX * exp(-lo / 1200.0) * (1200.0 / hm) * (1.0 - exp(-hm / 1200.0)), Tc = exp(-ext * t);
    vec3 natural = uSunE * back * Tc + light * clamp((1.0 - Tc) / max(1.0 - T, vec3(1e-3)), 0.0, 1.0);

    // by its own lamps: the flare's light, the floods on the deck and under the decks, the windows
    vec3 toFire = uFlame.xyz - vP;
    float fire = uFlame.w * max(dot(N, normalize(toFire)), 0.0) / max(dot(toFire, toFire), 60.0);
    float flood = 0.0;
    if (vP.x < -16.9) for (int i = 0; i < 4; i++) { vec3 l = vec3(-16.1, 48.0, -20.0 + 13.4 * float(i)) - vP; flood += max(dot(N, normalize(l)), 0.0) / max(dot(l, l), 12.0); }
    float inner = (vP.x > -18.0 && vP.y > 21.0 && vP.y < 33.2) ? 0.012 : 0.0;
    vec3 lamps = c * uDark * (vec3(1.0, 0.82, 0.6) * (26.0 * flood + inner * 5.0 + 0.012) + vec3(1.0, 0.45, 0.14) * fire * 40.0) + vec3(1.0, 0.72, 0.42) * glow * 0.9;
    gl_FragColor = vec4(print(natural) + lamps * Tc, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// The flare's fire: a card that turns to the eye about the way it burns, and burns on it.
const FIRE_VERTEX = /* glsl */ `
  uniform vec3 uFireAt;          // its mouth, from the eye, m
  uniform vec3 uFireWay;
  varying vec2 vAt;
  void main() {
    vec3 side = normalize(cross(uFireWay, uFireAt));
    vAt = position.xy;
    vec3 p = uFireAt + uFireWay * (position.y * 17.0 - 0.6) + side * position.x * 5.2;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;
const FIRE_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform highp sampler3D uGrain;
  uniform float uTime;
  uniform float uFire;
  varying vec2 vAt;
  void main() {
    float y = vAt.y, x = vAt.x;
    vec2 off = textureLod(uGrain, vec3(x * 0.35, y * 0.55 - uTime * 0.85, uTime * 0.13), 0.0).rg - 0.5;
    float curl = textureLod(uGrain, vec3(x * 0.9 + off.x * 0.3, y * 1.3 - uTime * 1.7, 0.4 + uTime * 0.21), 0.0).b;
    x += off.x * (0.25 + 1.1 * y) * 0.8 + 0.12 * y * y;
    float wide = 0.16 + 0.62 * sqrt(max(y, 0.0)) * (1.0 - 0.55 * y), core = 1.0 - smoothstep(wide * 0.35, wide, abs(x));
    float a = core * smoothstep(0.0, 0.05, y) * (1.0 - smoothstep(0.35 + 0.5 * curl, 1.0, y)) * smoothstep(0.12 + 0.55 * y, 0.62 + 0.4 * y, curl + 0.55 * core * (1.0 - y));
    vec3 c = mix(vec3(1.0, 0.17, 0.02), vec3(1.0, 0.50, 0.12), clamp(core * 1.2 - 0.9 * y, 0.0, 1.0));
    gl_FragColor = vec4(c * a * uFire, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// What the boxes keep the light from (sea-water.js, boxesClear): the decks as their floor and their roof, the lattices as a veil.
export function occluders(boxes, gone) {
  const out = [], put = (x0, x1, y0, y1, z0, z1, k = 1) => out.push([x0, y0, z0, k, x1, y1, z1]);
  for (const b of boxes) {
    if (b.kind !== KIND.leg && (b.kind === KIND.left) !== gone) continue;
    if (b.kind === KIND.leg) put(b.x0 + 0.5, b.x1 - 0.5, -60, gone ? Math.min(b.y1, 16) : b.y1, b.z0 + 0.5, b.z1 - 0.5);
    else if (b.kind === KIND.landing) put(b.x0, b.x1, b.y1 - 0.5, b.y1 - 0.02, b.z0, b.z1);
    else if (b.kind === KIND.decks && b.y0 < 30) { put(b.x0, b.x1, b.y1 - 0.9, b.y1 - 0.02, b.z0, b.z1); put(b.x0, b.x1, b.y0 + 0.8, b.y0 + 1.18, b.z0, b.z1); }
    else if (b.kind === KIND.quarters) put(b.x0 + 1.5, b.x1 - 0.5, b.y0, b.y1 - 1.3, b.z0 + 4.2, b.z1 - 4.2);
    else if (b.kind === KIND.derrick || b.kind === KIND.flare || (b.kind === KIND.crane && b.x1 - b.x0 > 12)) put(b.x0 + 0.6, b.x1 - 0.6, b.y0, b.y1, b.z0 + 0.6, b.z1 - 0.6, 0.32);
    else put(b.x0, b.x1, b.y0, b.y1 - 0.02, b.z0, b.z1);
  }
  if (out.length > BOXES) throw new Error(`the platform casts ${out.length} shadows, and the shader has room for ${BOXES}`);
  return out;
}

export class Rig {
  // air: the globe's uniforms; water: the sea's (the great wave, the boxes); boxes: rig-shape.js's boxesOf the core's block; fine: 0 to 2
  constructor(air, water, boxes, fine = 1) {
    this.boxes = boxes;
    const take = ['uAirT', 'uAirM', 'uAirE', 'uSkyView', 'uSkyR', 'uSkyS', 'uSkyT', 'uUp', 'uSunFlat', 'uSun', 'uSunE', 'uGain', 'uLook', 'uGrain', 'uGrainN'];
    this.uniforms = {
      ...Object.fromEntries(take.map((n) => [n, air[n]])), ...Object.fromEntries(['uGreat', 'uGreatLong', 'uDrawLong', 'uEyeUp', 'uEyeHigh', 'uBoxLow', 'uBoxHigh', 'uBoxes', 'uRigSun'].map((n) => [n, water[n]])),
      uRigEye: { value: new THREE.Vector3() }, uCrest: { value: new THREE.Vector2(1e6, 0) }, uDark: { value: 0 }, uPixel: { value: 0.001 }, uFlame: { value: new THREE.Vector4() },
    };
    this.material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: this.uniforms, side: THREE.DoubleSide });
    this.group = new THREE.Group();
    this.group.name = 'rig';
    this.group.matrixAutoUpdate = false;
    this.fine = fine;
    this.whole = this.made(platform(boxes, { fine }));
    this.broken = null;   // made when it is wanted
    this.lamps = new Lamps(rigLamps(boxes), 0.5);
    const fire = flareAt(boxes);
    this.fire = { at: fire.at, way: new THREE.Vector3(...fire.way).normalize() };
    this.uniforms.uFlame.value.set(fire.at[0], fire.at[1] + 6, fire.at[2] + 3, 1);
    this.fireUniforms = { uGrain: air.uGrain, uTime: { value: 0 }, uFire: { value: 6 }, uFireAt: { value: new THREE.Vector3(0, 0, -1) }, uFireWay: { value: new THREE.Vector3(0, 1, 0) } };
    this.flame = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0], 3)),
      new THREE.ShaderMaterial({ vertexShader: FIRE_VERTEX, fragmentShader: FIRE_FRAGMENT, uniforms: this.fireUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    Object.assign(this.flame, { frustumCulled: false, renderOrder: 4, matrixAutoUpdate: false });
    this.group.add(this.whole, this.lamps.points);
    this.gone = null;
  }

  made(shape) {
    const g = new THREE.BufferGeometry(), n = shape.at.length / 3, sky = skySeen(shape, this.boxes, this.fine > 1 ? 20 : 12), tint = new Uint8Array(n * 4), way = new Int8Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < 3; c++) { tint[i * 4 + c] = Math.round(255 * Math.sqrt(Math.min(1, shape.tint[i * 3 + c]))); way[i * 4 + c] = Math.round(127 * shape.way[i * 3 + c]); }
      tint[i * 4 + 3] = Math.round(255 * sky[i]);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(shape.at, 3));
    g.setAttribute('way', new THREE.BufferAttribute(way, 4, true));
    g.setAttribute('tint', new THREE.BufferAttribute(tint, 4, true));
    g.setAttribute('stuff', new THREE.Uint8BufferAttribute(shape.stuff, 1));
    g.setIndex(shape.index);
    const m = new THREE.Mesh(g, this.material);
    m.name = 'rig.shape';
    m.frustumCulled = false;
    return m;
  }

  // Whole, or as the great wave has left it.
  stand(gone) {
    if (gone === this.gone) return;
    this.gone = gone;
    if (gone && !this.broken) { this.broken = this.made(platform(this.boxes, { gone: true, fine: this.fine })); this.group.add(this.broken); }
    this.whole.visible = !gone;
    if (this.broken) this.broken.visible = gone;
    this.lamps.points.visible = this.flame.visible = !gone;
    const o = occluders(this.boxes, gone), u = this.uniforms;
    o.forEach((b, i) => { u.uBoxLow.value[i].set(b[0], b[1], b[2], b[3]); u.uBoxHigh.value[i].set(b[4], b[5], b[6], 0); });
    this.casts = o.length;
  }

  dispose() {
    this.group.removeFromParent();
    this.flame.removeFromParent();
    for (const m of [this.whole, this.broken, this.flame, this.lamps.points]) if (m) { m.geometry.dispose(); m.material.dispose(); }
  }
}
