// The water the air gives up over the wing when the craft pulls hard: the two vortices off the leading edges, thin
// bright ropes in rolled-up sheets, the cloud over the whole upper side, and, past the stall, the torn white wake that
// takes their place. One volume in the craft's frame, looked through pixel by pixel, each of its parts only where it is: a
// tube round each length of a vortex, a slab over the wing, the air downstream. How thick each is comes from the physics of
// the air it is in (fx-math.js, leeMist). MIT.

import * as THREE from 'three';
import { RAY, Volume, noiseBlock } from './fx-volume.js';

const VERT = /* glsl */ `
  uniform vec3 uLow, uHigh;
  varying vec3 vHere;
  varying vec3 vView;
  flat varying vec3 vEye;
  void main() {
    vHere = mix(uLow, uHigh, position + 0.5);
    vec4 mv = modelViewMatrix * vec4(vHere, 1.0);
    vView = mv.xyz;
    vEye = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    gl_Position = projectionMatrix * mv;
  }`;

// The leading edge's half-span at x, craft-shape.js's.
export const SPAN_AT = /* glsl */ `
  float spanAt(float x) {
    if (x > 9.5) return 1.95 * pow(max(0.0, (16.0 - x) / 6.5), 0.62);
    return min(max(1.95 + 0.229 * (9.5 - x), 4.7 + 0.4526 * (-2.5 - x)), 9.0);
  }`;

const FRAG = /* glsl */ `
  ${RAY}
  ${SPAN_AT}
  uniform vec3 uLow, uHigh;
  uniform vec4 uMist;       // what the cores, the sheets and the wake hide, 1/m, and how much of the vortices has burst
  uniform vec3 uFlow;       // the way the air goes past the craft, its frame
  uniform float uSpeed;     // m/s
  uniform vec3 uSun, uSunLight, uSkyLight;
  uniform vec4 uFloor;
  vec2 grain(vec3 p) { return textureLod(uNoise, p, 0.0).rg; }
  float up_, run_, burstFrom;      // how far the air comes from below, 0 to 1; how far it has gone; where along the craft the vortices burst

  // Where a vortex's core is at x, over the wing on one side: out along the strake and the wing, then away with the air.
  vec2 coreAt(float x) {
    float s = spanAt(max(x, -15.0)), past = max(0.0, -15.0 - x);
    return vec2(-0.35 + 0.30 * (s - 1.2) * up_ + past * uFlow.y / max(-uFlow.x, 0.25), s * mix(0.84, 0.70, up_) - 0.02 * past);
  }
  float coreSize(float x) {
    float s = spanAt(max(x, -15.0)), burst = 1.0 - smoothstep(burstFrom - 5.0, burstFrom + 4.0, x);
    return (0.10 + 0.135 * max(s - 1.7, 0.0) + 0.02 * max(0.0, -15.0 - x)) * (1.0 + 1.3 * burst);
  }
  // How thick the mist of a vortex is at q: a rope down its core, and the sheet that winds round it; burst, a torn swelling.
  float rope(vec3 q) {
    vec2 c = coreAt(q.x), e = vec2(q.y - c.x, abs(q.z) - c.y);
    float rc = coreSize(q.x), r = length(e), burst = 1.0 - smoothstep(burstFrom - 5.0, burstFrom + 4.0, q.x);
    float a = (q.x + run_ * 0.8) * 1.1 / (rc + 0.45);
    vec2 w = vec2(e.x * cos(a) - e.y * sin(a), e.x * sin(a) + e.y * cos(a)), n = grain(vec3(w * 0.13 / (0.35 + rc), (q.x + run_) * 0.035));
    float D = uMist.x * exp(-sq(r / (0.24 * rc + 0.07))) * (1.0 - 0.92 * burst);
    D += (0.30 * uMist.x + uMist.y) * 0.60 * exp(-sq((r - rc * 0.86) / (0.34 * rc))) * smoothstep(0.26, 0.62, n.x + 0.2 * n.y) * (1.0 - 0.5 * burst);
    D += uMist.x * 0.35 * burst * exp(-sq(r / (1.3 * rc))) * smoothstep(0.42, 0.75, n.x);
    return D * (1.0 - smoothstep(7.5, 9.8, q.x)) * smoothstep(uLow.x, uLow.x + 0.6 * (-15.0 - uLow.x) + 1.0, q.x);   // handed on to the strands behind (fx-ribbons.js)
  }
  // The cloud over the upper side: from where the wing begins to pull, thick over its middle, brought to nothing at the
  // trailing edge, where the pressure comes back.
  float haze(vec3 q) {
    float az = abs(q.z), s = spanAt(max(q.x, -15.0)), body = az < 2.1 ? 2.1 * sqrt(1.0 - az * az / 4.41) : 0.0, h = q.y + 0.35 - body;
    float on_ = smoothstep(0.0, 1.0, s - 0.7 - az) * (1.0 - smoothstep(1.0, 8.0, q.x)) * smoothstep(-15.6, -12.6, q.x);
    if (h < -0.3 || on_ <= 0.0) return 0.0;
    vec2 n = grain(vec3(q.z * 0.10, h * 0.10, (q.x + run_) * 0.022));
    return uMist.y * 1.05 * on_ * exp(-max(h, 0.0) / (0.5 + 0.7 * n.y)) * smoothstep(0.20, 0.66, n.x);
  }
  // The wake past the stall: whatever lies down the air from the craft, torn.
  float torn(vec3 q) {
    float t = (q.y + 0.4) / uFlow.y;
    if (t <= 0.0) return 0.0;
    vec3 p = q - uFlow * t;
    float edge = min(spanAt(p.x) - abs(p.z), p.x + 15.6) + 0.02 * t;
    vec2 n = grain((q - uFlow * run_) * 0.036), f = grain((q - uFlow * run_ * 1.15) * 0.11);
    float body = smoothstep(-1.2 - 0.12 * t, 1.6, edge) * exp(-t / 13.0) * smoothstep(0.0, 1.0, t);
    return uMist.z * body * smoothstep(min(0.38 + 0.012 * t, 0.78), 0.80, n.x * 0.72 + f.x * 0.42);
  }
  // In and out of a box, along a ray.
  vec2 through(vec3 o, vec3 inv, vec3 low, vec3 high) {
    vec3 a = (low - o) * inv, b = (high - o) * inv, lo = min(a, b), hi = max(a, b);
    return vec2(max(lo.x, max(lo.y, lo.z)), min(hi.x, min(hi.y, hi.z)));
  }

  void main() {
    vec3 o = vEye, d = normalize(vHere - o), inv = 1.0 / (d + vec3(1e-7));
    up_ = clamp(uFlow.y * 2.2, 0.15, 1.0);
    run_ = uClock * uSpeed;
    burstFrom = mix(-60.0, 11.0, uMist.w);
    float start = speck(), stop = min(toCraft(), toFloor(o, d, uFloor)), thick = 0.0, lit = 0.0;   // how much is hidden in all; and that, weighed by how lit it is
    float glance = dot(d, uSun);

    // each vortex a chain of straight lengths, and round each the ray's own way through a tube about it: the samples go
    // where the rope is, and nowhere else
    if (uMist.x + uMist.y > 0.02 && uMist.w < 0.999) for (int k = 0; k < 8; k++) {
      float side = k < 4 ? 1.0 : -1.0;
      int m = k < 4 ? k : k - 4;
      float x0 = m == 0 ? 9.8 : m == 1 ? -2.5 : m == 2 ? -9.0 : -15.0, x1 = m == 0 ? -2.5 : m == 1 ? -9.0 : m == 2 ? -15.0 : uLow.x;
      vec2 c0 = coreAt(x0), c1 = coreAt(x1);
      vec3 A = vec3(x0, c0.x, side * c0.y), B = vec3(x1, c1.x, side * c1.y), w = normalize(B - A);
      float R = 2.1 * coreSize(x1) + 0.15;
      vec3 dw = d - dot(d, w) * w, ow = (o - A) - dot(o - A, w) * w;
      float a = dot(dw, dw), b = dot(ow, dw), c = dot(ow, ow) - R * R, D2 = b * b - a * c;
      if (D2 <= 0.0 || a < 1e-7) continue;
      float g = sqrt(D2), t0 = max(uClear, (-b - g) / a), t1 = min(stop, (-b + g) / a);
      if (abs(d.x) > 1e-5) { float p = (x0 - o.x) / d.x, q = (x1 - o.x) / d.x; t0 = max(t0, min(p, q)); t1 = min(t1, max(p, q)); }   // its own length only
      if (t1 <= t0) continue;
      float dt = (t1 - t0) / float(ROPE);
      for (int i = 0; i < ROPE; i++) {
        vec3 q = o + d * (t0 + (float(i) + start) * dt);
        float D = rope(q) * dt;
        thick += D;
        lit += D * (0.76 + 0.24 * dot(normalize(vec3(0.0, q.y, abs(q.z)) - vec3(0.0, coreAt(q.x))), vec3(0.0, uSun.y, uSun.z * side)));
      }
    }
    if (uMist.y > 0.01) {
      vec2 t = through(o, inv, vec3(-15.6, -0.7, -9.2), vec3(8.0, 4.4, 9.2));
      float t0 = max(uClear, t.x), t1 = min(stop, t.y);
      if (t1 > t0) {
        float dt = (t1 - t0) / float(HAZE);
        for (int i = 0; i < HAZE; i++) {
          vec3 q = o + d * (t0 + (float(i) + start) * dt);
          float D = haze(q) * dt;
          thick += D;
          lit += D * (0.62 + 0.38 * smoothstep(0.0, 2.6, q.y));
        }
      }
    }
    if (uMist.z > 0.01 && uFlow.y > 0.25) {
      vec2 t = through(o, inv, uLow, uHigh);
      float t0 = max(uClear, t.x), t1 = min(stop, t.y);
      if (t1 > t0) {
        float dt = (t1 - t0) / float(WAKE);
        for (int i = 0; i < WAKE; i++) {
          vec3 q = o + d * (t0 + (float(i) + start) * dt);
          float D = torn(q) * dt * (1.0 - smoothstep(uHigh.y - 5.0, uHigh.y, q.y));
          thick += D;
          lit += D * (0.60 + 0.40 * exp(-0.35 * thick));
        }
      }
    }
    if (thick < 0.006) discard;
    float hides = 1.0 - exp(-0.42 * thick);
    vec3 light = uSunLight * (0.30 + 0.45 * pow(0.5 + 0.5 * glance, 6.0)) * lit / thick + uSkyLight;   // bright toward the Sun, as mist is
    gl_FragColor = vec4(light * hides, hides);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export class Mist {
  constructor(steps, depth) {
    this.uniforms = {
      ...depth.uniforms, uNoise: { value: noiseBlock() }, uClock: { value: 0 }, uLow: { value: new THREE.Vector3() }, uHigh: { value: new THREE.Vector3() },
      uMist: { value: new THREE.Vector4() }, uFlow: { value: new THREE.Vector3(-1, 0, 0) }, uSpeed: { value: 0 }, uFloor: { value: new THREE.Vector4(0, 1, 0, -1e6) },
      uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunLight: { value: new THREE.Vector3() }, uSkyLight: { value: new THREE.Vector3() },
    };
    this.volume = new Volume(new THREE.BoxGeometry(1, 1, 1), { vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, defines: { ROPE: Math.max(4, Math.round(steps * 0.32)), HAZE: Math.max(6, Math.round(steps * 0.55)), WAKE: Math.max(8, Math.round(steps * 0.8)) }, blending: THREE.CustomBlending, order: 4 });
    for (const m of [this.volume.outside, this.volume.inside]) Object.assign(m, { blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
    this.mesh = this.volume.mesh;
  }

  static shows(m) { return m.core + m.sheet + m.wake > 0.03; }

  // m: leeMist's; flow: the air's way past the craft, its frame; speed m/s; sun: the way to it, the craft's frame.
  update(m, flow, speed, clock, eye, sun, sunLight, skyLight, floor, near = 1) {
    this.mesh.visible = Mist.shows(m);
    if (!this.mesh.visible) return;
    const u = this.uniforms, steep = Math.max(0, flow[1]), top = 3.5 + 30 * steep, tail = -17 - 30 * Math.max(0, -flow[0]);
    u.uLow.value.set(tail, -1.6, -11.5);
    u.uHigh.value.set(10.5, top, 11.5);
    u.uMist.value.set(Math.min(m.core, 4), Math.min(m.sheet, 3), Math.min(m.wake, 2.2), m.burst);
    u.uFlow.value.set(...flow);
    u.uSpeed.value = Math.min(speed, 260);
    u.uClock.value = clock % 1000;
    u.uSun.value.set(...sun);
    u.uSunLight.value.set(...sunLight);
    u.uSkyLight.value.set(...skyLight);
    u.uFloor.value.set(...(floor ? [...floor.up, floor.w] : [0, 1, 0, -1e6]));
    const l = u.uLow.value, h = u.uHigh.value;
    this.volume.within(eye[0] > l.x - near && eye[0] < h.x + near && eye[1] > l.y - near && eye[1] < h.y + near && eye[2] > l.z - near && eye[2] < h.z + near);
  }

  dispose() { this.volume.dispose(); }
}
