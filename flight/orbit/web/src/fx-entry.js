// The entry's fire: the air behind the bow shock, hot enough to shine, wrapped close round the windward side, brightest
// at the nose and the edges the air meets square; and what pours off behind, two sheets from the wings' edges that
// close in a neck a length back and run on as a streaming wake. One volume in the craft's frame, looked through pixel
// by pixel, its strength and its colours from the core's heating (fx-math.js, sheath). MIT.

import * as THREE from 'three';
import { SPAN_AT } from './fx-mist.js';
import { RAY, Volume, noiseBlock } from './fx-volume.js';

// Where any of it can be: a prism down the air from the craft, its section the plan's hull with a margin, drawn in as
// it goes. In "carried" axes (where the air would bring a point back to in the wings' plane, and how far down the air it
// is) it is a few flat planes, so the mesh and the shader's own ends of each ray are the same shape: [n.x, n.z, c], a
// point inside while n . (x, z) <= c - CLOSE back.
const HULL = [[1, 0, 18.4], [0.324, 0.946, 8.1], [0.324, -0.946, 8.1], [0, 1, 11.6], [0, -1, 11.6], [-1, 0, 18.0]];
const CORNERS = [[18.4, 2.26], [-10.2, 11.6], [-18.0, 11.6], [-18.0, -11.6], [-10.2, -11.6], [18.4, -2.26]];
const CLOSE = 0.06, AHEAD = -5.5;   // and how far up the air of the wings' plane the layer reaches

const VERT = /* glsl */ `
  uniform vec3 uFlow;
  uniform float uFar;
  varying vec3 vHere;
  varying vec3 vView;
  flat varying vec3 vEye;
  void main() {
    float back = mix(${AHEAD.toFixed(1)}, uFar, position.y), in_ = 1.0 - ${CLOSE.toFixed(3)} * back / 11.6;
    vHere = vec3(position.x * mix(1.0, in_, 0.5) + uFlow.x * back, back * max(uFlow.y, 0.12) - 0.5, position.z * in_ + uFlow.z * back);
    vec4 mv = modelViewMatrix * vec4(vHere, 1.0);
    vView = mv.xyz;
    vEye = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    gl_Position = projectionMatrix * mv;
  }`;

const FRAG = /* glsl */ `
  ${RAY}
  ${SPAN_AT}
  uniform vec3 uFlow, uHot, uRim;
  uniform float uStrength, uFar, uAboard;   // uAboard: 1 for an eye in the cockpit
  // The craft as a slab, near enough for its glow: how far out of it q is, and the way out.
  vec4 offCraft(vec3 q) {
    float s = spanAt(clamp(q.x, -15.4, 15.99)), side = abs(q.z) - s, fore = q.x - 15.9, aft = -15.4 - q.x;
    float body = 2.3 * sqrt(max(0.0, 1.0 - q.z * q.z / 4.4)) * step(q.x, 12.5), top = q.y - (-0.35 + body), low = -0.95 - q.y;
    vec3 out_ = vec3(max(fore, 0.0) - max(aft, 0.0) + max(side, 0.0) * 0.27, max(top, 0.0) - max(low, 0.0), sign(q.z) * max(side, 0.0));
    float far = length(out_);
    if (far < 1e-3) return vec4(0.0, q.y > -0.6 ? 1.0 : -1.0, 0.0, 0.0);
    return vec4(out_ / far, far);
  }
  void main() {
    vec3 o = vEye, d = normalize(vHere - o);
    float up = max(uFlow.y, 0.12), t0 = uClear, t1 = toCraft(), start = speck();
    // the ray in the carried axes, where it is a straight line too: cut to the hull
    float b0 = (o.y + 0.5) / up, b1 = d.y / up;
    vec2 p0 = o.xz - uFlow.xz * b0, p1 = d.xz - uFlow.xz * b1;
    vec4 cuts[8];
    ${HULL.map(([x, z, c], i) => `cuts[${i}] = vec4(${x.toFixed(3)}, ${z.toFixed(3)}, ${CLOSE.toFixed(3)}, ${c.toFixed(2)});`).join(' ')}
    cuts[6] = vec4(0.0, 0.0, 1.0, uFar); cuts[7] = vec4(0.0, 0.0, -1.0, ${(-AHEAD).toFixed(1)});
    for (int i = 0; i < 8; i++) {
      float at = dot(cuts[i].xy, p0) + cuts[i].z * b0 - cuts[i].w, by = dot(cuts[i].xy, p1) + cuts[i].z * b1;
      if (abs(by) < 1e-7) { if (at > 0.0) discard; } else if (by > 0.0) t1 = min(t1, -at / by); else t0 = max(t0, -at / by);
    }
    if (t1 <= t0) discard;
    vec3 sum = vec3(0.0);
    // the layer: hottest where the air is met square; the shock stands further off back along the craft, a brighter skin
    // to it; at the tail it does not end but is carried on down the air. It is thin, so the ray is stepped by how far it
    // is from the craft: long strides from afar, short ones through it.
    float from = t0, to = t1;
    if (abs(b1) > 1e-6) { float s = (2.4 - b0) / b1; if (b1 > 0.0) to = min(to, s); else from = max(from, s); } else if (b0 > 2.4) to = from;
    float t = from;
    for (int i = 0; i < LAYER && t < to; i++) {
      vec3 q = o + d * t;
      vec4 off = offCraft(q);
      float dt = clamp(off.w * 0.62, 0.26, 5.0) * (i == 0 ? 0.35 + 0.65 * start : 1.0), past = max(0.0, -15.4 - q.x);
      float square_ = clamp((0.22 - dot(off.xyz, uFlow)) / 1.22, 0.0, 1.0), stand = 0.42 + 0.042 * (16.0 - max(q.x, -16.0));
      float close_ = exp(-off.w / (stand * 0.42)), shock = exp(-sq((off.w - stand) / (0.34 * stand)));
      // fiercest and thinnest at the nose, fading back along the belly; past the tail it is torn off into the wake
      float ahead = smoothstep(-15.0, 16.0, q.x), lick = 0.80 + 0.9 * (textureLod(uNoise, vec3(q.x * 0.045 + uClock * 1.7, q.z * 0.11, off.w * 0.2), 0.0).r - 0.5);
      float layer = (close_ + 0.34 * shock) * square_ * square_ * exp(-past / 3.2) * lick * (0.55 + 0.75 * ahead + 1.7 * smoothstep(10.5, 16.0, q.x));
      sum += (uHot * layer * (1.0 + 0.9 * layer) + uRim * layer * 0.75) * min(dt, to - t);
      t += dt;
    }
    vec3 near_ = sum;
    // what streams away behind: two sheets from the edges, dark between them close behind the craft, that meet some way
    // back; torn along their length
    from = t0; to = t1;
    if (abs(b1) > 1e-6) { float s = -b0 / b1; if (b1 > 0.0) from = max(from, s); else to = min(to, s); } else if (b0 < 0.0) to = from;
    if (to > from) {
      float dt = (to - from) / float(WAKE), run = uClock * 0.54;
      t = from + dt * start;
      for (int i = 0; i < WAKE; i++, t += dt) {
        float back = b0 + b1 * t;
        vec2 p = p0 + p1 * t;
        float edge = min(min(spanAt(p.x) - sqrt(p.y * p.y + 0.4), (p.x + 15.6) * up), 16.0 - p.x), draw_ = 0.105 * back;
        vec3 along = vec3(back * 0.0060 + p.x * uFlow.x * 0.006 - run, p.x * 0.030, p.y * 0.046);
        #if WAKE > 8
          float ribs = smoothstep(0.32, 0.80, textureLod(uNoise, along, 0.0).r * 0.75 + textureLod(uNoise, along * vec3(2.1, 2.2, 1.9), 0.0).r * 0.35);
        #else
          float ribs = smoothstep(0.30, 0.72, textureLod(uNoise, along * 1.3, 0.0).r);
        #endif
        float sheet = exp(-sq((edge - draw_) / (0.85 + 0.06 * back)));
        float middle = smoothstep(draw_ - 0.5, draw_ + 5.0, edge) * smoothstep(14.0, 40.0, back) * 0.42;
        // it leaves the edges as the layer's own fire, thins as it is drawn out, and gathers again where the sheets meet
        float root = 0.8 * exp(-back / 5.0) * smoothstep(-0.2, 1.8, back);
        float wake = (sheet * (0.34 + root) + middle) * ribs * exp(-back / 26.0) * (1.0 - smoothstep(uFar - 16.0, uFar, back));
        #if WAKE > 8
          // sparks: shreds of the hot layer, quick and thin, each gone in a few lengths
          float spark = textureLod(uNoise, vec3(back * 0.012 - uClock * 2.9, p.x * 0.17, p.y * 0.19), 0.0).g * textureLod(uNoise, vec3(back * 0.009 - uClock * 2.4, p.y * 0.12, p.x * 0.14), 0.0).r;
          wake += 2.0 * pow(smoothstep(0.34, 0.62, spark), 1.5) * (sheet + 0.6 * middle) * exp(-back / 20.0);
        #endif
        if (uAboard > 0.5) {
          // from the seat it is close overhead: threads of it no wider than a hand, racing back, that gather and break
          float fine = textureLod(uNoise, vec3(back * 0.011 - uClock * 2.3, p.x * 0.16, p.y * 0.19), 0.0).g * textureLod(uNoise, vec3(back * 0.017 - uClock * 3.1, p.y * 0.41, p.x * 0.33), 0.0).g;
          wake *= 0.03 + 6.5 * pow(smoothstep(0.16, 0.50, fine), 1.6);
        }
        sum += (uRim * vec3(1.0, 1.0 - 0.55 * smoothstep(4.0, 34.0, back), 1.0 - 0.7 * smoothstep(4.0, 34.0, back)) + uHot * 1.1 * exp(-back / 6.5)) * wake * dt;   // yellow, orange, deep red
      }
    }
    // the sheet on the near side lies between the eye and the craft: thinned there, so that the craft stands dark in its fire (chosen)
    if (uAboard < 0.5 && toCraft() < 1e8) sum = near_ * 0.75 + (sum - near_) * 0.22;
    float quiver = 1.0 + 0.10 * (textureLod(uNoise, vec3(uClock * 0.9, 0.3, uClock * 0.37), 0.0).r - 0.5);
    // and now and then a flash: the wake behind lighting up at once, a few times a second, never twice alike
    if (uAboard > 0.5) quiver *= 0.72 + 1.5 * smoothstep(0.60, 0.80, textureLod(uNoise, vec3(uClock * 0.41, 0.71, uClock * 0.23), 0.0).g);
    sum *= uStrength * quiver;
    gl_FragColor = vec4(sum, 1.0 - exp(-0.30 * dot(sum, vec3(0.5, 0.4, 0.1))));   // and what is behind the thick of it is hidden
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

function prism() {
  const g = new THREE.BufferGeometry(), n = CORNERS.length, pos = [], idx = [];
  for (const y of [0, 1]) for (const [x, z] of CORNERS) pos.push(x, y, z);
  const face = (a, b, c) => {   // wound to face out, as the hull stands when the air comes from below
    const P = [a, b, c].map((i) => new THREE.Vector3(pos[3 * i], pos[3 * i + 1] * 30, pos[3 * i + 2])), m = new THREE.Vector3(-3, 15, 0);
    const N = P[1].clone().sub(P[0]).cross(P[2].clone().sub(P[0]));
    idx.push(...(N.dot(P[0].clone().sub(m)) > 0 ? [a, b, c] : [a, c, b]));
  };
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; face(i, j, i + n); face(j, j + n, i + n); }
  for (let i = 1; i < n - 1; i++) { face(0, i, i + 1); face(n, n + i, n + i + 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

export class Sheath {
  constructor(steps, depth) {
    this.uniforms = {
      ...depth.uniforms, uNoise: { value: noiseBlock() }, uClock: { value: 0 }, uFar: { value: 40 },
      uFlow: { value: new THREE.Vector3(-1, 0, 0) }, uHot: { value: new THREE.Vector3() }, uRim: { value: new THREE.Vector3() }, uStrength: { value: 0 }, uAboard: { value: 0 },
    };
    this.volume = new Volume(prism(), { vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, defines: steps < 10 ? { LAYER: 4, WAKE: 4 } : { LAYER: Math.min(18, Math.round(steps * 0.8) + 2), WAKE: Math.min(30, Math.round(steps * 1.5) + 1) }, blending: THREE.CustomBlending, order: 4 });
    for (const m of [this.volume.outside, this.volume.inside]) Object.assign(m, { blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
    this.mesh = this.volume.mesh;
    this.reach = steps < 10 ? 0.55 : 1;
  }

  // glow: sheath's; flow: the air's way past the craft, the craft's frame; eye: in that frame; near: how close to the
  // eye the picture starts, m; aboard: whether it is in the cockpit.
  update(glow, flow, clock, eye, near = 1, aboard = false) {
    this.mesh.visible = glow.strength > 0.004;
    if (!this.mesh.visible) return;
    const u = this.uniforms, far = (14 + 44 * glow.strength) * this.reach, up = Math.max(flow[1], 0.12), back = (eye[1] + 0.5) / up;   // far: how far back the wake is drawn
    const x = eye[0] - flow[0] * back, z = eye[2] - flow[2] * back;
    u.uFar.value = far;
    u.uFlow.value.set(...flow);
    u.uClock.value = clock % 1000;
    u.uHot.value.set(...glow.core).multiplyScalar(4.6);
    u.uRim.value.set(...glow.edge).multiplyScalar(1.9);
    u.uStrength.value = glow.strength;
    u.uAboard.value = aboard ? 1 : 0;
    this.volume.within(back > AHEAD - near / up && back < far + near / up && HULL.every(([a, b, c]) => a * x + b * z < c + 1.6 * near));
  }

  dispose() { this.volume.dispose(); }
}
