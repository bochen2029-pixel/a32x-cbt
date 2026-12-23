// The drive's exhaust, and the lift jet's and the roll posts' when the craft is jet-borne: each a volume of glowing gas
// looked through along every pixel's ray, its shape the gas dynamics of fx-math.js: a column pinched by thick air, with
// the shocks standing in it; a long swelling one in thin air; a wide faint fan where there is none. All of them are one
// mesh drawn as many times as there are jets lit, one draw call. MIT.

import * as THREE from 'three';
import { bulk, exhaust, plumeBox } from './fx-math.js';
import { RAY, Volume, noiseBlock } from './fx-volume.js';

const JETS = 5;   // two ducts, the lift jet, two roll posts

// The bulk's radius, fx-math.js's.
const BULK = /* glsl */ `
  float bulk(float x) {
    if (uGas.x <= 1.0) return mix(1.0, uGas.x, smoothstep(0.0, max(0.5, uGas.y * 0.5), x)) + 0.045 * x;
    float o = 1.0 + x * uGas.w, c = uGas.x;
    return o * c / pow(o * o * o + c * c * c, 0.33333) + 0.02 * x;
  }`;

const VERT = /* glsl */ `
  attribute vec3 aPlace;     // the mouth, the craft's frame
  attribute vec3 aWay;       // the way the gas goes, a unit vector
  attribute vec2 aSize;      // the jet's size over the drive's own, and its strength
  uniform vec2 uBox;         // length and radius of the volume, m, for a jet of the drive's size
  uniform vec4 uGas;
  uniform vec4 uFloor;       // the floor in the craft's frame
  ${BULK}
  varying vec3 vHere;
  varying vec3 vView;
  flat varying vec3 vEye;
  flat varying vec4 vFloor;
  flat varying vec2 vJet;
  void main() {
    vec3 w = aWay, u = normalize(abs(w.y) < 0.9 ? cross(vec3(0.0, 1.0, 0.0), w) : cross(vec3(1.0, 0.0, 0.0), w)), v = cross(w, u);
    float x = position.z * uBox.x;
    vHere = vec3(position.xy * min(uBox.y, 2.75 * bulk(x) + 0.05), x - 0.06);   // the volume follows the gas
    vec4 mv = modelViewMatrix * vec4(aPlace + (u * vHere.x + v * vHere.y + w * vHere.z) * aSize.x, 1.0);
    vView = mv.xyz;
    vec3 eye = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz - aPlace;
    vEye = vec3(dot(eye, u), dot(eye, v), dot(eye, w)) / aSize.x;
    vFloor = vec4(dot(uFloor.xyz, u), dot(uFloor.xyz, v), dot(uFloor.xyz, w), (uFloor.w - dot(uFloor.xyz, aPlace)) / aSize.x);
    vJet = aSize;
    gl_Position = projectionMatrix * mv;
  }`;

const FRAG = /* glsl */ `
  ${RAY}
  uniform vec2 uBox;
  uniform vec4 uGas;       // the column's radius, a cell's length, how far the glow lasts, the slope it spreads at
  uniform vec2 uShocks;    // how strong the diamonds are, how rough the edge
  uniform vec3 uCore, uKnot, uSheath;
  uniform float uSkin;     // the barrel's: none where the jet is squeezed, none where there is nothing to stand in
  flat varying vec4 vFloor;
  flat varying vec2 vJet;
  ${BULK}
  void main() {
    vec3 o = vEye, d = normalize(vHere - o);
    // in and out of the cylinder
    float a = dot(d.xy, d.xy), b = dot(o.xy, d.xy), c = dot(o.xy, o.xy) - uBox.y * uBox.y, in0 = 0.0, out0 = 1e9;
    if (a > 1e-7) { float q = sqrt(max(0.0, b * b - a * c)); in0 = (-b - q) / a; out0 = (-b + q) / a; }
    if (abs(d.z) > 1e-6) { float s = -o.z / d.z, e = (uBox.x - o.z) / d.z; in0 = max(in0, min(s, e)); out0 = min(out0, max(s, e)); }
    in0 = max(in0, 0.0);
    out0 = min(out0, min(toCraft() / vJet.x, toFloor(o, d, vFloor)));
    if (out0 <= in0) discard;
    // within the cone the gas widens in, 2.6 times its bulk: past that there is nothing to see
    float s_ = uGas.x <= 1.0 ? 0.045 : uGas.w + 0.02, K = 6.8, h0 = 1.0 + s_ * o.z, A = a - K * s_ * s_ * d.z * d.z, B = b - K * h0 * s_ * d.z, C = dot(o.xy, o.xy) - K * h0 * h0, D2 = B * B - A * C;
    if (A > 0.0) {
      if (D2 <= 0.0) discard;
      float q = sqrt(D2);
      in0 = max(in0, (-B - q) / A); out0 = min(out0, (-B + q) / A);
    } else if (D2 > 0.0 && A < -1e-9) {
      float q = sqrt(D2), r1 = (-B + q) / A, r2 = (-B - q) / A;   // r1 < r2: inside before the one or after the other
      if (d.z > 0.0) in0 = max(in0, r2); else out0 = min(out0, r1);
    }
    if (out0 <= in0) discard;
    // the samples evenly in angle as seen from the mouth, so that they crowd where the light is, close to it (Kulla and
    // Fajardo's equi-angular sampling)
    float mid = -dot(o, d), away = max(0.35, length(o + d * mid)), g0 = atan((in0 - mid) / away), g1 = atan((out0 - mid) / away), jitter = speck();
    vec3 sum = vec3(0.0);
    for (int i = 0; i < STEPS; i++) {
      float run = away * tan(mix(g0, g1, (float(i) + jitter) / float(STEPS))), dt = (away * away + run * run) / away * (g1 - g0) / float(STEPS);
      vec3 q = o + d * (mid + run);
      float x = max(q.z, 0.0), w = bulk(x), r = length(q.xy);
      #if STEPS > 8
        vec2 n = textureLod(uNoise, vec3(q.xy * 0.13 / vJet.x, x * 0.045 - uClock * 1.9), 0.0).rg - 0.5;   // it streams: the pattern goes down the jet
      #else
        vec2 n = vec2(0.22 * sin(x * 1.7 - uClock * 71.0 + q.x), 0.0);
      #endif
      float rough = 1.0 + uShocks.y * (n.x * 1.5 + n.y * 0.6) * smoothstep(0.02, 0.9, x / (uGas.z * 1.6));   // clean at the mouth, ragged as the air mixes in
      float e = r * rough / w, burn = exp(-x / uGas.z) * (1.0 - smoothstep(0.55, 1.0, q.z / uBox.x)) * (1.0 - smoothstep(0.62, 1.0, r / uBox.y));
      float gas = exp(-e * e * 1.25) / (w * w);
      vec3 light = mix(uCore, uSheath, smoothstep(0.0, 0.85, x / uGas.z)) * gas * burn;
      light += uSheath * exp(-e * e * 0.42) / (w * w) * smoothstep(0.0, 1.2, x) * burn * 0.16;   // the mantle: air it has drawn in and lit
      #if STEPS > 8   // a swollen jet's edge is a shock of its own, the barrel it stands in: a skin a little brighter than what it holds
        light += uSheath * uSkin * burn * exp(-pow((e - 1.32) * 5.5, 2.0)) / w * smoothstep(0.5, 6.0, x);
      #endif
      if (uShocks.x > 0.01) {
        // the diamonds: a bright double cone where the shocks cross on the axis, blunt ahead and drawn out behind, each
        // fainter than the last, and the oblique shocks between them
        float ph = x / uGas.y - 0.62, k = floor(ph + 0.5), u = ph - k, fade = exp(-max(k, 0.0) * 0.26) * step(-0.5, k) * burn;
        float cone = 1.0 - abs(u) / (u < 0.0 ? 0.19 : 0.42) - r / (1.12 * min(uGas.x, w));
        light *= 1.0 - 0.45 * uShocks.x * exp(-pow((abs(u) - 0.5) * 4.0, 2.0));   // dimmer between them, where the gas has cooled
        light += uKnot * uShocks.x * fade * smoothstep(0.0, 0.75, cone);
        #if STEPS > 8
          light += uSheath * uShocks.x * fade * 0.7 * exp(-pow((r / min(uGas.x, w) - 1.8 * abs(u)) * 5.0, 2.0)) * step(r, w);
        #endif
      }
      sum += light * dt;
    }
    gl_FragColor = vec4(sum * vJet.y, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export class Plumes {
  constructor(steps, depth) {
    this.reach = steps > 8 ? 1 : 0.42;   // how much of the thin far part is drawn: a phone does without most of it
    const g = new THREE.InstancedBufferGeometry(), tube = new THREE.CylinderGeometry(1.03, 1.03, 1, 18, 9, false).translate(0, 0.5, 0).rotateX(Math.PI / 2);
    g.setAttribute('position', tube.attributes.position);
    g.setIndex(tube.index);
    this.place = new THREE.InstancedBufferAttribute(new Float32Array(3 * JETS), 3).setUsage(THREE.DynamicDrawUsage);
    this.way = new THREE.InstancedBufferAttribute(new Float32Array(3 * JETS), 3).setUsage(THREE.DynamicDrawUsage);
    this.size = new THREE.InstancedBufferAttribute(new Float32Array(2 * JETS), 2).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aPlace', this.place);
    g.setAttribute('aWay', this.way);
    g.setAttribute('aSize', this.size);
    this.geometry = g;
    this.uniforms = {
      ...depth.uniforms, uNoise: { value: noiseBlock() }, uClock: { value: 0 }, uFloor: { value: new THREE.Vector4(0, 1, 0, -1e6) }, uBox: { value: new THREE.Vector2(1, 1) },
      uGas: { value: new THREE.Vector4(1, 1, 1, 0) }, uSkin: { value: 0 }, uShocks: { value: new THREE.Vector2() },
      uCore: { value: new THREE.Vector3() }, uKnot: { value: new THREE.Vector3() }, uSheath: { value: new THREE.Vector3() },
    };
    this.volume = new Volume(g, { vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, defines: { STEPS: steps }, order: 4 });
    this.mesh = this.volume.mesh;
  }

  // jets: [{ p, d, size, power }] in the craft's frame; throttle and the pressure round the mouths give the gas its
  // shape, one for all of them. eye: in the craft's frame; floor: { up, w } there, or null; near: how close to the eye the
  // picture starts, m.
  update(jets, throttle, pressure, clock, eye, floor, near = 1) {
    const lit = jets.filter((j) => j.power > 0.003), e = exhaust(throttle, pressure);
    this.gas = e;
    this.mesh.visible = lit.length > 0 && e.throttle > 0;
    if (!this.mesh.visible) return e;
    const u = this.uniforms, box = plumeBox(e, this.reach), thin = Math.min(1, Math.max(0, Math.log10(Math.max(e.radius, 1)) / 1.3));   // 0 in thick air, 1 in none
    let within = false;
    lit.forEach((j, i) => {
      this.place.setXYZ(i, ...j.p);
      this.way.setXYZ(i, ...j.d);
      this.size.setXY(i, j.size, j.power);
      const q = eye.map((v, k) => v - j.p[k]), x = q[0] * j.d[0] + q[1] * j.d[1] + q[2] * j.d[2], r = Math.hypot(q[0] - x * j.d[0], q[1] - x * j.d[1], q[2] - x * j.d[2]);
      within ||= x > -near && x < box.length * j.size + near && r < Math.min(box.width, 2.75 * bulk(e, Math.max(0, x / j.size))) * j.size * 1.05 + near;
    });
    this.place.needsUpdate = this.way.needsUpdate = this.size.needsUpdate = true;
    this.geometry.instanceCount = lit.length;
    this.volume.within(within);
    u.uClock.value = clock % 1000;
    u.uBox.value.set(box.length, box.width);
    const last = 1 / (1 / Math.max(0.5, 0.95 * e.reach) + 1 / 75);
    u.uGas.value.set(e.mach < 1 ? 1 : Math.max(e.radius, 0.45), Math.max(0.5, e.cell), last, e.spread);
    u.uShocks.value.set(e.cell > 0 ? e.diamonds * (1 - Math.min(1, Math.max(0, (e.cell - 14) / 60))) * Math.min(1, e.throttle * 1.6) : 0, 1 - 0.75 * thin);
    u.uSkin.value = 0.055 * Math.min(1, Math.max(0, (e.radius - 1.2) / 1.5)) * Math.min(1, Math.max(0, (40 - e.radius) / 30));
    // blue-white, and a paler, more violet light where it is thin; brighter than white, so that it blooms
    const t = Math.pow(e.throttle, 0.85);
    u.uCore.value.set(1.9, 3.0, 5.9).multiplyScalar(t * (1 + 0.4 * thin));
    u.uSheath.value.set(0.26 + 0.30 * thin, 0.62, 2.4).multiplyScalar(t * (1 + 0.9 * thin));
    u.uKnot.value.set(8.6, 7.4, 8.2).multiplyScalar(t);
    const f = floor ? [...floor.up, floor.w] : [0, 1, 0, -1e6];
    u.uFloor.value.set(...f);
    return e;
  }

  dispose() { this.volume.dispose(); }
}
export { bulk };
