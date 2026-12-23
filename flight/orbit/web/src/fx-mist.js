// The water the air gives up over the wing when the craft pulls hard: the two vortices off the leading edges, thin
// bright ropes in rolled-up sheets, the haze over the whole upper side, and, past the stall, the torn white wake that
// takes their place. One volume in the craft's frame, looked through pixel by pixel; how thick each part of it is
// comes from the physics of the air it is in (fx-math.js, leeMist). MIT.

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
  float mist(vec3 q) {
    float D = 0.0, run = uClock * uSpeed, up = clamp(uFlow.y * 2.2, 0.15, 1.0), az = abs(q.z);
    float tail = smoothstep(uLow.x, uLow.x + 0.6 * (-15.0 - uLow.x) + 1.0, q.x);   // it is handed on to the strands behind (fx-ribbons.js)
    float s = spanAt(max(q.x, -15.0)), past = max(0.0, -15.0 - q.x);
    // the vortex over this side: out along the strake and the wing, then away with the air
    vec2 c = vec2(-0.35 + 0.30 * (s - 1.2) * up + past * uFlow.y / max(-uFlow.x, 0.25), s * mix(0.84, 0.70, up) - 0.02 * past);
    float rc = 0.10 + 0.135 * max(s - 1.7, 0.0) + 0.02 * past;
    float from = mix(-60.0, 11.0, uMist.w), burst = smoothstep(from + 4.0, from - 5.0, q.x);
    rc *= 1.0 + 1.3 * burst;
    vec2 e = vec2(q.y - c.x, az - c.y);
    float r = length(e), on = smoothstep(9.8, 7.5, q.x);
    if (r < 2.6 * rc && on > 0.0) {
      float a = (q.x + run * 0.8) * 1.1 / (rc + 0.45);   // the sheet winds round the core as it goes
      vec2 w = vec2(e.x * cos(a) - e.y * sin(a), e.x * sin(a) + e.y * cos(a));
      vec2 n = grain(vec3(w * 0.13 / (0.35 + rc), (q.x + run) * 0.035));
      float rope = exp(-pow(r / (0.20 * rc + 0.05), 2.0)) * (1.0 - 0.92 * burst);
      float roll = exp(-pow((r - rc * 0.86) / (0.30 * rc), 2.0)) * smoothstep(0.30, 0.62, n.x + 0.2 * n.y);
      D += on * (uMist.x * rope + (0.30 * uMist.x + uMist.y) * 0.55 * roll * (1.0 - 0.5 * burst));
      D += on * uMist.x * 0.35 * burst * exp(-pow(r / (1.3 * rc), 2.0)) * smoothstep(0.42, 0.75, n.x);
    }
    // the haze over the upper side: thickest where the wing is, gone where the flow is brought back at the trailing edge
    if (uMist.y > 0.001 && q.x < 7.0 && q.x > -16.0) {
      float body = az < 2.1 ? 2.1 * sqrt(1.0 - az * az / 4.41) : 0.0, h = q.y + 0.35 - body;
      float on2 = smoothstep(0.0, 1.0, s - 0.7 - az) * smoothstep(7.0, 0.0, q.x) * smoothstep(-15.4, -13.4, q.x);
      if (h > -0.3 && on2 > 0.0) {
        float n = grain(vec3(q.z * 0.10, h * 0.13, (q.x + run) * 0.022)).r;
        D += uMist.y * 0.45 * on2 * exp(-max(h, 0.0) / 0.55) * smoothstep(0.28, 0.72, n);
      }
    }
    // the wake past the stall: whatever lies down the air from the craft, torn
    if (uMist.z > 0.001 && uFlow.y > 0.25) {
      float t = (q.y + 0.4) / uFlow.y;
      if (t > 0.0) {
        vec3 p = q - uFlow * t;
        float edge = min(spanAt(p.x) - abs(p.z), p.x + 15.6) + 0.02 * t;
        vec2 n = grain((q - uFlow * run) * 0.036), f = grain((q - uFlow * run * 1.15) * 0.11);
        float body = smoothstep(-1.2 - 0.12 * t, 1.6, edge) * exp(-t / 13.0) * smoothstep(0.0, 1.0, t);
        D += uMist.z * body * smoothstep(0.38 + 0.012 * t, 0.80, n.x * 0.72 + f.x * 0.42);
      }
    }
    return D * tail * smoothstep(uHigh.y, uHigh.y - 5.0, q.y);
  }
  void main() {
    vec3 o = vEye, d = normalize(vHere - o), inv = 1.0 / (d + vec3(1e-7));
    vec3 a = (uLow - o) * inv, b = (uHigh - o) * inv, lo = min(a, b), hi = max(a, b);
    float t0 = max(0.0, max(lo.x, max(lo.y, lo.z))), t1 = min(min(hi.x, min(hi.y, hi.z)), min(toCraft(), toFloor(o, d, uFloor)));
    if (t1 <= t0) discard;
    float dt = (t1 - t0) / float(STEPS), t = t0 + dt * speck(), clear = 1.0;
    float glance = dot(d, uSun);
    vec3 sum = vec3(0.0), light = uSunLight * (0.30 + 0.45 * pow(0.5 + 0.5 * glance, 6.0));   // bright toward the Sun, as mist is
    for (int i = 0; i < STEPS; i++, t += dt) {
      vec3 q = o + d * t;
      float D = mist(q);
      if (D > 0.002) {
        float take = 1.0 - exp(-D * dt * 0.42), shade = 0.55 + 0.45 * exp(-mist(q + uSun * 0.9) * 0.55);
        sum += clear * take * (light * shade + uSkyLight);
        clear *= 1.0 - take;
        if (clear < 0.02) break;
      }
    }
    if (clear > 0.997) discard;
    gl_FragColor = vec4(sum, 1.0 - clear);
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
    this.volume = new Volume(new THREE.BoxGeometry(1, 1, 1), { vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, defines: { STEPS: steps }, blending: THREE.CustomBlending, order: 4 });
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
