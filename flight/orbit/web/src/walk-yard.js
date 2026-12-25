// walk-yard.js — the hangar, the mast and the gates by the open Ring's pads, drawn (walk-yard-parts.js has their shapes).
// One material for all of it, painted and lit by code: ribbed sheeting, painted steel, a worn and polished floor, boards,
// stone. Out of doors its light is the deck's: the Sun as far as it gets in over the Ring's walls, and what comes from up
// and down. In the hall it is worked out from the hall's own shape: the Sun by whether the way to it leaves through the
// mouth, the day by how much of the mouth is seen, the rows of lamps, and the one over the bench. MIT.
//
// Each part stands in axes of its own (x spinward, y up, z along the axis, from its place on the floor), so that the numbers
// the graphics card sees are small, in a group in the ring's frame.

import * as THREE from 'three';
import { RING } from './core.js';
import { HALL, MAST, STUFF, lamps, liftTube, yard } from './walk-yard-parts.js';
import { SCREEN, outward, overFloor, spinward } from './walk-math.js';
import { WALK } from './walk-core.js';

const f = (x) => { const t = Number(x).toFixed(5).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };
const S = STUFF;

const VERTEX = /* glsl */ `
  attribute vec4 aLook;        // what it is made of; how much of the light about it sees; a number of its own; 1 in the hall
  attribute vec3 aTint;
  uniform vec3 uSun;
  uniform vec3 uEye;
  flat varying int vStuff;
  varying vec3 vAt;            // m, in the part's own axes
  varying vec3 vN;
  varying vec2 vUv;
  varying vec3 vTint;
  varying vec3 vLook;
  varying vec3 vEye;
  flat varying vec3 vSun;
  void main() {
    mat3 out_ = mat3(modelMatrix);
    vStuff = int(aLook.x + 0.5);
    vAt = position;
    vN = normal;
    vUv = uv;
    vTint = aTint;
    vLook = aLook.yzw;
    vSun = transpose(out_) * uSun;
    vEye = transpose(out_) * (uEye - modelMatrix[3].xyz);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform vec3 uSunLight;      // the Sun's light here, off a white wall square to it: nothing in the walls' shade
  uniform vec3 uFill;          // from up: the lamps along the walls' tops, the Earth, the land overhead
  uniform vec3 uBounce;        // from down: what the deck gives back
  uniform vec3 uDay;           // how bright what the mouth looks out on is
  uniform float uNight;        // 1 while the lamps out of doors are on
  uniform float uTime;
  uniform vec3 uTube;          // the hangar's screen: its light
  uniform vec3 uAir;           // the air's light over a kilometre of it
  flat varying int vStuff;
  varying vec3 vAt;
  varying vec3 vN;
  varying vec2 vUv;
  varying vec3 vTint;
  varying vec3 vLook;
  varying vec3 vEye;
  flat varying vec3 vSun;

  const float FRONT = ${f(HALL.long / 2)};
  const vec2 MOUTH = vec2(${f(HALL.high)}, ${f(HALL.mouth / 2)});    // its height, and half its width
  const float LAMPS_Y = ${f(HALL.lampsH)};
  const float LAMPS_Z = ${f(HALL.lampsC)};
  const vec3 BENCH = vec3(${f(HALL.bench[0] - HALL.s)}, ${f(HALL.bench[2] - 0.02)}, ${f(HALL.bench[1] - HALL.c)});
  const vec3 TUBE = vec3(${f(WALK.screenS - HALL.s + 0.05)}, ${f(SCREEN.high)}, ${f(WALK.screenC - HALL.c)});
  const vec3 WHITE_LAMP = vec3(0.86, 0.95, 1.0);
  const vec3 WARM_LAMP = vec3(1.0, 0.66, 0.34);

  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p) { vec2 i = floor(p), u = fract(p); u = u * u * (3.0 - 2.0 * u); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y); }
  float fbm(vec2 p) { return 0.5 * noise(p) + 0.27 * noise(p * 2.13 + 7.1) + 0.15 * noise(p * 4.7 + 3.7) + 0.08 * noise(p * 9.9 + 1.3); }
  // a line of half-width w at 0, seen through a blur b wide
  float line_(float d, float w, float b) { return clamp((w - abs(d)) / max(b, 1e-4) + 0.5, 0.0, 1.0) * min(1.0, 2.0 * w / max(b, 1e-4)); }
  float every(float x, float p) { return x - p * floor(x / p + 0.5); }

  // The part of the Sun that comes in at the mouth and falls on q
  float sunIn(vec3 q) {
    if (vSun.x < 1e-3) return 0.0;
    float t = (FRONT - q.x) / vSun.x, soft = 0.02 + 0.0047 * t;
    vec2 o = q.yz + t * vSun.yz;
    return smoothstep(-soft, soft, MOUTH.x - o.x) * smoothstep(-soft, soft, MOUTH.y - abs(o.y)) * step(0.0, t);
  }
  // The day through the mouth on a surface at q facing n, and what goes round the hall after
  vec3 dayIn(vec3 q, vec3 n) {
    vec3 d = vec3(FRONT, 5.0, clamp(q.z, -16.0, 16.0)) - q;
    float l2 = max(dot(d, d), 1.0), l = sqrt(l2);
    float open_ = MOUTH.x * MOUTH.y * 2.0 * max(d.x / l, 0.0) / (3.1416 * l2 + 440.0);
    return uDay * open_ * (0.35 + 0.65 * max(dot(n, d / l), 0.0)) + uDay * 0.035;
  }
  vec3 lampsIn(vec3 q, vec3 n) {
    float e = 0.0;
    for (int i = -1; i <= 1; i++) {
      vec2 v = vec2(LAMPS_Y - q.y, float(i) * LAMPS_Z - q.z);
      float d2 = dot(v, v) + 0.12;
      e += max(dot(n.yz, v) / sqrt(d2), 0.0) / sqrt(d2);
    }
    float ends = smoothstep(-31.5, -24.0, q.x) * 0.55 + 0.45;
    return WHITE_LAMP * (e * 1.65 * ends + 0.05);
  }
  vec3 benchIn(vec3 q, vec3 n) {   // the lamp under the cupboard, a short tube; and the screen's own light
    vec3 to = vec3(BENCH.xy, clamp(q.z, BENCH.z - 0.55, BENCH.z + 0.55)) - q, tt = TUBE - q;
    float d2 = dot(to, to), t2 = dot(tt, tt);
    vec3 l = to / sqrt(max(d2, 1e-5)), m = tt / sqrt(max(t2, 1e-5));
    vec3 e = WARM_LAMP * 0.62 * max(dot(n, l), 0.0) * smoothstep(-0.25, 0.35, l.y) / (d2 + 0.09);
    return e + uTube * max(dot(n, m), 0.0) * smoothstep(-0.05, 0.5, -m.x) * 0.10 / (t2 + 0.06);
  }
  // What the floor shows of the hall, looking along r from q: the mouth's day, the lamps in their rows
  vec3 shown(vec3 q, vec3 r, float rough) {
    vec3 c = vec3(0.0);
    if (r.x > 1e-3) {
      float t = (FRONT - q.x) / r.x, b = 0.05 + rough * t;
      vec2 o = q.yz + t * r.yz;
      c += uDay * 1.3 * smoothstep(-b, b, MOUTH.x - o.x) * smoothstep(-b, b, MOUTH.y - abs(o.y));
    }
    if (r.y > 1e-3 && q.y < LAMPS_Y) {
      float t = (LAMPS_Y - q.y) / r.y, b = 0.04 + rough * t;
      vec2 o = q.xz + t * r.xz;
      float z = abs(o.y - LAMPS_Z * clamp(floor(o.y / LAMPS_Z + 0.5), -1.0, 1.0)), x = abs(every(o.x + 26.0, ${f(HALL.every)}));
      float row = clamp((0.11 + b - z) / (2.0 * b) , 0.0, 1.0) * min(1.0, 0.11 / b), tube = mix(clamp((0.77 + b - x) / (2.0 * b), 0.0, 1.0), ${f(HALL.lamp / HALL.every)}, smoothstep(0.8, 3.0, b));
      c += WHITE_LAMP * 6.0 * row * tube * step(abs(o.x), 27.0);
    }
    return c;
  }

  void main() {
    vec3 n = normalize(gl_FrontFacing ? vN : -vN), v = normalize(vEye - vAt), albedo = vTint, base = n, emit = vec3(0.0);
    float ao = vLook.x, own = vLook.y, far = distance(vEye, vAt), gloss = 0.0, tight = 40.0, polish = 0.0, rough = 0.02;
    bool hall = vLook.z > 0.5;
    vec2 uv = vUv, px = fwidth(vUv);
    float b = max(px.x, px.y);
    vec3 U = normalize(dFdx(vAt) * dFdy(vUv).y - dFdy(vAt) * dFdx(vUv).y + 1e-9);   // the way u runs over the surface

    if (vStuff == ${S.cladding}) {                       // ribbed sheets, screwed on, a joint every few metres
      float near = 1.0 - smoothstep(0.05, 0.14, px.x), a = uv.x * 6.28318 / 0.25;
      n = normalize(n + U * cos(a) * 0.42 * near);
      albedo *= 1.0 - 0.10 * near * (0.5 + 0.5 * sin(a));
      albedo *= 1.0 - 0.5 * line_(every(uv.x, 6.0), 0.012, px.x) - 0.42 * line_(every(uv.y - 1.2, 3.6), 0.012, px.y);
      float streak = noise(vec2(uv.x * 2.3, uv.y * 0.11 + 3.0)) * 0.65 + noise(vec2(uv.x * 9.0, uv.y * 0.4)) * 0.35;
      albedo *= 1.0 - 0.20 * smoothstep(0.42, 0.85, streak) * (own > 0.5 ? 0.6 : 1.0);
      float foot = 1.0 - smoothstep(1.17, 1.2, uv.y);    // the lowest sheet is painted dark, scuffed
      albedo = mix(albedo, vec3(0.075, 0.135, 0.165) * (1.0 + 0.9 * smoothstep(0.66, 0.78, fbm(uv * vec2(3.0, 7.0)))), foot);
      albedo *= 1.0 - 0.45 * exp(-uv.y * 7.0);
      gloss = 0.10;
    } else if (vStuff == ${S.steel}) {
      albedo *= 0.93 + 0.14 * noise(uv * 11.0) - 0.10 * smoothstep(0.62, 0.8, fbm(uv * 3.7));
      if (own > 0.5) { float k = line_(every(uv.x, 0.6), 0.02, px.x); albedo *= 1.0 - 0.25 * k; }
      gloss = 0.35; tight = 60.0;
    } else if (vStuff == ${S.hall}) {                    // a painted floor: joints, a walkway, tyres, wear, and a polish
      vec2 q = vAt.xz;
      float worn = fbm(q * 0.35), fine = fbm(q * 5.0);
      albedo = mix(vec3(0.20, 0.235, 0.235), vec3(0.34, 0.35, 0.34), smoothstep(0.35, 0.7, worn)) * (0.9 + 0.2 * fine);
      float bp = length(px) + 1e-4;
      albedo *= 1.0 - 0.5 * line_(every(q.x, 6.0), 0.01, bp) - 0.5 * line_(every(q.y, 6.0), 0.01, bp);
      float tyre = line_(abs(q.y + 1.5 + 0.8 * sin(q.x * 0.13)) - 2.1, 0.17, bp + 0.12) * smoothstep(0.25, 0.7, noise(q * vec2(0.5, 3.0)));
      albedo *= 1.0 - 0.45 * tyre;
      float scuffed = smoothstep(0.35, 0.6, fbm(q * 2.1 + 9.0));
      vec2 keep = vec2(${f(HALL.long / 2 - 4)}, ${f(HALL.wide / 2 - 4.2)});       // the walkway's lines, round by the walls and the bench
      float lane = max(line_(abs(q.y) - keep.y, 0.05, bp) * step(-keep.x, q.x), line_(q.x + keep.x, 0.05, bp) * step(abs(q.y), keep.y));
      albedo = mix(albedo, vec3(0.62, 0.40, 0.035), lane * (0.55 + 0.45 * scuffed));
      float stand = max(max(line_(q.y, 0.045, bp) * step(abs(q.x - 1.0), 24.0) * step(0.0, every(q.x, 2.4)), 0.0), line_(q.x - 14.0, 0.05, bp) * step(abs(q.y), 2.2));   // where a craft's nosewheel goes
      albedo = mix(albedo, vec3(0.66, 0.66, 0.62), stand * (0.5 + 0.5 * scuffed));
      float edge = smoothstep(29.4, 29.5, q.x) * (1.0 - smoothstep(30.5, 30.6, q.x));    // the sill, striped
      albedo = mix(albedo, mix(vec3(0.05), vec3(0.62, 0.38, 0.03), smoothstep(-0.02 - bp, 0.02 + bp, sin((q.x + q.y) * 5.0))), edge * step(abs(q.y), 22.0) * (0.6 + 0.4 * scuffed));
      float wall = min(min(q.x + 29.5, 25.5 - abs(q.y)), 30.0);
      ao *= 0.55 + 0.45 * smoothstep(0.0, 1.3, wall);
      polish = 0.55 * smoothstep(0.75, 0.35, worn) + 0.25;
      rough = 0.012 + 0.03 * smoothstep(0.3, 0.7, worn);
      n = normalize(n + 0.006 * (vec3(noise(q * 1.7), 0.5, noise(q * 1.7 + 31.0)) - 0.5) * vec3(1.0, 0.0, 1.0));
    } else if (vStuff == ${S.wood}) {
      vec2 w = own > 0.7 ? uv.yx : uv;                    // a crate's boards lie across it
      float board = floor(w.y / 0.14), g = noise(vec2(w.x * 2.0 + board * 7.0, w.y * 60.0)) * 0.6 + noise(vec2(w.x * 9.0, w.y * 170.0)) * 0.4;
      albedo *= (0.74 + 0.42 * g) * (0.86 + 0.28 * hash(vec2(board, 3.0)));
      albedo *= 1.0 - 0.6 * line_(every(w.y, 0.14), 0.0025, px.y + px.x);
      if (own < 0.2) albedo *= 1.0 - 0.35 * smoothstep(0.55, 0.75, fbm(uv * vec2(2.0, 5.0)));   // a bench's stains
      gloss = 0.12;
    } else if (vStuff == ${S.goods}) {                   // a box: its lid's edge, a label, tape
      albedo *= 0.92 + 0.12 * noise(uv * 23.0);
      albedo *= 1.0 - 0.18 * line_(fract(uv.y * 1.7 + own) - 0.5, 0.012, px.y * 1.7);
      vec2 l = fract(uv * vec2(2.1, 3.1) + own * 9.0);
      if (hash(vec2(own, 5.0)) > 0.35) albedo = mix(albedo, vec3(0.66, 0.65, 0.6), step(abs(l.x - 0.5), 0.13) * step(abs(l.y - 0.5), 0.12) * smoothstep(0.03, 0.01, b));
      gloss = 0.08;
    } else if (vStuff == ${S.lamp}) {
      float on = own > 2.5 ? 1.0 : own > 1.5 ? smoothstep(-0.2, 0.2, sin(uTime * 2.6)) : hall ? 1.0 : mix(0.12, 1.0, uNight);   // the pads' always; the mast's by turns; the rest at night
      emit = vTint * (own > 2.5 ? mix(1.6, 5.0, uNight) : own > 1.5 ? 7.0 : hall ? 6.0 : 7.5) * on;
      albedo = vTint * 0.4;
    } else if (vStuff == ${S.grating}) {                 // bars one way, rods the other; from afar, their share of it
      float pitch = 0.05, blur = smoothstep(0.012, 0.03, b);
      float bars = max(1.0 - step(0.007, abs(every(uv.x, pitch))), 1.0 - step(0.006, abs(every(uv.y, 0.16))));
      if (mix(bars, step(hash(floor(gl_FragCoord.xy)), 0.36), blur) < 0.5) discard;
      gloss = 0.4;
    } else if (vStuff == ${S.stone}) {                   // cast stone in lengths, rained on by nothing, sat on by many
      float seam = line_(every(uv.x, 2.5), 0.008, px.x) + 0.6 * line_(uv.y - 0.72, 0.006, px.y);
      albedo *= (0.86 + 0.26 * fbm(uv * 2.3)) * (0.95 + 0.1 * noise(uv * 40.0)) * (1.0 - 0.55 * min(seam, 1.0));
      vec2 h = vec2(abs(every(uv.x, 2.5)) - 0.34, abs(every(uv.y - 0.36, 0.76)) - 0.0);
      albedo *= 1.0 - 0.55 * smoothstep(0.035 + b, 0.03, length(h)) * step(uv.y, 1.6);
      float stain = noise(vec2(uv.x * 1.3, uv.y * 0.25));
      albedo *= 1.0 - 0.18 * smoothstep(0.5, 0.8, stain) - 0.35 * exp(-uv.y * 6.0);
      albedo = mix(albedo, albedo * vec3(0.78, 0.92, 0.66), 0.6 * exp(-uv.y * 2.2) * smoothstep(0.4, 0.7, fbm(uv * 1.1 + 5.0)));
    } else if (vStuff == ${S.paint}) {
      if (own > 0.9) albedo = mix(vec3(0.045), vTint, smoothstep(-0.03 - b * 3.0, 0.03 + b * 3.0, sin((uv.x + uv.y) * 9.0)));   // the warning's stripes
      albedo *= 0.94 + 0.1 * noise(uv * 17.0);
      if (own > 0.2 && own < 0.4) albedo *= 0.55 + 0.6 * noise(vAt.zy * 90.0);   // chalk
      if (own > 0.4 && own < 0.6) { if (noise(vAt.zy * 60.0 + vAt.x * 60.0) < 0.16) discard; }   // a stencil's gaps
      gloss = 0.06;
    } else if (vStuff == ${S.roof}) {                    // sheets with a standing seam between them
      float seam = line_(every(uv.x, 0.6), 0.018, px.x);
      albedo *= (0.9 + 0.16 * fbm(uv * vec2(1.2, 0.3))) * (own > 0.5 ? 1.0 - 0.25 * seam : 1.0 + 0.22 * seam);
      gloss = own > 0.5 ? 0.02 : 0.22;
    }

    // the light
    float nl = max(dot(n, vSun), 0.0) * step(0.0, dot(base, vSun)), sun = nl;
    vec3 light, sheen = vec3(0.0), refl = reflect(-v, n);
    if (hall) {
      sun *= sunIn(vAt + base * 0.01);
      vec3 day = dayIn(vAt, n);
      light = uSunLight * sun + (day + lampsIn(vAt, n)) * ao + benchIn(vAt, n);
      float fres = 0.035 + 0.965 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
      if (polish > 0.0) sheen += shown(vAt, refl, rough) * fres * polish;
      else if (gloss > 0.0) sheen += shown(vAt, refl, 0.35) * (0.03 + 0.4 * fres) * gloss;
    } else {
      light = uSunLight * sun + mix(uBounce, uFill, 0.5 + 0.5 * n.y) * ao;
      light += vec3(1.0, 0.62, 0.3) * uNight * 0.05 * ao * exp(-max(vAt.y - 3.0, 0.0) * 0.2);
      sheen += mix(uBounce, uFill, smoothstep(-0.2, 0.4, refl.y)) * (0.04 + 0.6 * pow(1.0 - max(dot(n, v), 0.0), 5.0)) * gloss * 2.0;
    }
    sheen += uSunLight * sun * gloss * pow(max(dot(refl, vSun), 0.0), tight) * 0.9;
    vec3 colour = albedo * light + sheen + emit;
    // the layer of air between
    float haze = 1.0 - exp(-far * 0.00021);
    colour = mix(colour, uAir, haze);
    gl_FragColor = vec4(colour, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function geometry(p) {
  const g = new THREE.BufferGeometry(), bytes = (a) => { const t = new Int8Array((a.length / 3) * 4); for (let i = 0; i < a.length / 3; i++) for (let k = 0; k < 3; k++) t[i * 4 + k] = Math.round(127 * a[i * 3 + k]); return t; };
  g.setAttribute('position', new THREE.Float32BufferAttribute(p.at, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(bytes(p.normal), 4, true));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(p.uv, 2));
  g.setAttribute('aLook', new THREE.Float32BufferAttribute(p.look, 4));
  g.setAttribute('aTint', new THREE.Float32BufferAttribute(p.tint, 3));
  g.setIndex(p.n > 65535 ? new THREE.Uint32BufferAttribute(p.index, 1) : new THREE.Uint16BufferAttribute(p.index, 1));
  g.computeBoundingSphere();
  return g;
}

// A place on the floor's own axes in the ring's frame: x spinward, y up, z along the axis
export function floorAxes(s, c, m = new THREE.Matrix4()) {
  const th = s / RING.floor, x = spinward(th), o = outward(th);
  return m.makeBasis(new THREE.Vector3(...x), new THREE.Vector3(-o[0], -o[1], -o[2]), new THREE.Vector3(0, 1, 0)).setPosition(...overFloor(th, 0, c, 0));
}

export class Yard {
  constructor(boxes) {
    this.group = new THREE.Group();   // in the ring's frame
    this.group.name = 'walk.yard';
    this.uniforms = {
      uSun: { value: new THREE.Vector3(0, 0, 1) }, uEye: { value: new THREE.Vector3() }, uSunLight: { value: new THREE.Vector3() }, uFill: { value: new THREE.Vector3() }, uBounce: { value: new THREE.Vector3() },
      uDay: { value: new THREE.Vector3() }, uNight: { value: 0 }, uTime: { value: 0 }, uTube: { value: new THREE.Vector3() }, uAir: { value: new THREE.Vector3() },
    };
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.DoubleSide });
    this.shade = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });   // its shape alone, for whoever draws shadows
    this.casters = [];
    this.triangles = 0;
    for (const p of yard(boxes)) {
      const m = new THREE.Mesh(geometry(p), this.material);
      m.name = `walk.${p.name}`;
      m.matrixAutoUpdate = false;
      floorAxes(p.s, p.c, m.matrix);
      this.group.add(m);
      this.triangles += p.index.length / 3;
      const twin = new THREE.Mesh(m.geometry, this.shade);
      twin.matrixAutoUpdate = false;
      twin.matrix.copy(m.matrix);
      this.casters.push(twin);
    }
    this.tube = null;   // the lift's, of the spoke one is near: built when first come to
  }

  // The tube of the nearest spoke's lift, from about its own height across; further off it is a hair among the spoke's own.
  // eye: ring frame.
  tubeNear(eye) {
    const sector = (2 * Math.PI) / RING.spokes, k = Math.round(Math.atan2(eye[0], eye[2]) / sector), th = k * sector, across = Math.hypot(eye[0] * Math.cos(th) - eye[2] * Math.sin(th), eye[1] - WALK.liftC);
    if (across > 1600) { if (this.tube) this.tube.visible = false; return; }
    if (!this.tube) {
      this.tube = new THREE.Mesh(geometry(liftTube()), this.material);
      this.tube.name = 'walk.tube';
      this.tube.matrixAutoUpdate = false;
      this.group.add(this.tube);
      this.spoke = null;
    }
    this.tube.visible = true;
    if (this.spoke !== k) { this.spoke = k; floorAxes(th * RING.floor, WALK.liftC, this.tube.matrix); this.tube.matrixWorldNeedsUpdate = true; }
  }

  // The light about it. eye, sun: ring frame; sunLight, fill, bounce: [r, g, b], the Sun's where it reaches the deck and
  // what comes from up and from down there; sunUp: the Sun's height over the deck's floor, -1 to 1; t: s; tube: the
  // hangar's screen's light.
  light({ eye, sun, sunLight, fill, bounce, sunUp, t, tube }) {
    const u = this.uniforms, bright = sunLight[1] * Math.max(0, sunUp);
    u.uEye.value.set(...eye);
    u.uSun.value.set(...sun);
    u.uSunLight.value.set(...sunLight);
    u.uFill.value.set(...fill);
    u.uBounce.value.set(...bounce);
    u.uDay.value.set(...sunLight.map((x, i) => x * Math.max(0, sunUp) * [0.30, 0.29, 0.27][i] + fill[i] * 0.55));
    u.uNight.value = 1 - 0.95 * Math.min(1, bright / 0.25);
    u.uTime.value = t % 1000;
    u.uAir.value.set(...sunLight.map((x, i) => x * [0.42, 0.44, 0.47][i] + fill[i] * 1.2));
    u.uTube.value.set(...tube);
  }

  dispose() {
    this.group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    this.material.dispose();
    this.shade.dispose();
    this.group.parent?.remove(this.group);
    for (const c of this.casters) c.parent?.remove(c);
  }
}

// The lamps let into the deck, from where they are in the ring's frame: [{ x, y, z, tint }].
export function padLamps(at, material) {
  const p = lamps(at), m = new THREE.Mesh(geometry(p), material);
  m.name = 'walk.lamps';
  m.matrixAutoUpdate = false;
  floorAxes(p.s, p.c, m.matrix);
  return m;
}
export { MAST };
