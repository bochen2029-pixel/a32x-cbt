// walk-shade.js — what the craft and the hangar keep off the deck's plates: the Sun, which goes round once in 142 s and
// takes their shadows with it, and the light of the sky under and beside them. Worked out from their shapes on the plates
// themselves (the craft's outline as craft-shape.js has it, at the heights its body stands; the hangar as a block), so that
// it is there at every graphics tier and has no edges to crawl. A sheet of dark laid a finger's breadth over the deck. And
// what they give it: the hall's light out of its mouth, and the cabin's down from the open hatch. MIT.

import * as THREE from 'three';
import { GEAR, NOSE, TAIL, halfSpan } from './craft-shape.js';
import { HALL, Part } from './walk-yard-parts.js';

const f = (x) => { const t = Number(x).toFixed(4).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };
const N = 32;             // the outline's pieces, nose to tail
const LIFT = 0.03;        // m over the floor: over the plates' paint, under a shoe

const VERTEX = /* glsl */ `
  uniform vec3 uSun;
  varying vec2 vQ;            // m from the shape's middle: spinward, along the axis
  flat varying vec3 vSun;     // toward the Sun in the floor's axes there
  void main() {
    vQ = position.xz;
    vSun = transpose(mat3(modelMatrix)) * uSun;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const OUT = /* glsl */ `
    float edge = smoothstep(REACH, REACH * 0.86, max(abs(vQ.x) - HALF.x, abs(vQ.y) - HALF.y));
    float dark = mix(sky, max(sun * 0.94, sky * 0.6), uShare) * edge;
    if (dark < 0.004) discard;
    gl_FragColor = vec4(0.0, 0.0, 0.0, dark);
`;
const HEAD = /* glsl */ `
  uniform float uShare;       // how much of the light on open plates is the Sun's own just now, 0 to 1
  varying vec2 vQ;
  flat varying vec3 vSun;
`;

const CRAFT = /* glsl */ `
  ${HEAD}
  uniform float uHalf[${N + 1}];
  uniform vec2 uTurn;         // the way its nose points: cos and sin of its turn from spinward toward the axis
  const float REACH = 14.0;
  const vec2 HALF = vec2(18.0);
  // How far outside the craft's outline a place is (under it, less than nothing), m; q: ahead of its middle, and to its right
  float outline(vec2 q) {
    float u = (${f(NOSE)} - q.x) * ${f(N / (NOSE - TAIL))}, k = clamp(u, 0.0, ${f(N - 0.001)});
    int i = int(k);
    float a = uHalf[i], b = uHalf[i + 1], slope = (b - a) * ${f(N / (NOSE - TAIL))};
    return max((abs(q.y) - mix(a, b, k - float(i))) * inversesqrt(1.0 + slope * slope), max(-u, u - ${f(N)}) * ${f((NOSE - TAIL) / N)});
  }
  float block(vec2 q, vec2 at, vec2 half_) { vec2 d = abs(q - at) - half_; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
  void main() {
    vec2 q = vec2(vQ.x * uTurn.x + vQ.y * uTurn.y, vQ.y * uTurn.x - vQ.x * uTurn.y);
    float sky = 0.80 * smoothstep(2.8, -2.4, outline(q));
    ${GEAR.map((g) => `{ vec2 d = q - vec2(${f(g.x)}, ${f(g.z)}); sky = max(sky, 0.85 * exp(-dot(d, d) * 2.6)); }`).join('\n    ')}
    float sun = 0.0;
    if (vSun.y > 0.02) {
      vec2 go = vSun.xz / vSun.y, along_ = vec2(go.x * uTurn.x + go.y * uTurn.y, go.y * uTurn.x - go.x * uTurn.y);
      float run = length(along_), d = 1e3;
      // its body in slices one over another, each a step up the Sun's way
      for (int i = 0; i < 5; i++) { float h = 2.05 + 0.24 * float(i); d = min(d, outline(q + along_ * h) - 0.12 * run); }
      for (int i = 0; i < 5; i++) { float h = 3.2 + 0.42 * float(i), w = 1.9 - 0.25 * float(i); d = min(d, block(q + along_ * h, vec2(-1.5, 0.0), vec2(11.5 - 1.2 * float(i), w)) - 0.2 * run - 0.4); }
      for (int i = 0; i < 6; i++) {   // the fins (craft-shape.js, FIN), narrowing as they go up, and leaning out
        float k = float(i) / 5.0, h = 3.7 + 4.27 * k;
        vec2 p = q + along_ * h;
        p.y = abs(p.y);
        d = min(d, block(p, vec2(mix(-11.55, -14.1, k), 2.05 + 1.71 * k), vec2(mix(4.35, 1.2, k), 0.14)) - 0.3 * run);
      }
      ${GEAR.map((g) => `d = min(d, block(q + along_ * clamp(dot(vec2(${f(g.x)}, ${f(g.z)}) - q, along_) / max(dot(along_, along_), 1e-4), 0.0, 2.1), vec2(${f(g.x)}, ${f(g.z)}), vec2(0.22)));`).join('\n      ')}
      float soft = 0.03 + 0.012 * run;
      sun = smoothstep(soft, -soft, d) * smoothstep(0.02, 0.1, vSun.y);
    }
    ${OUT}
  }
`;

const HANGAR = /* glsl */ `
  ${HEAD}
  const float REACH = 46.0;
  const vec2 HALF = vec2(${f(HALL.long / 2)}, ${f(HALL.wide / 2)});
  const float TOP = ${f(HALL.tall + HALL.crown * 0.8)};
  void main() {
    vec2 o = abs(vQ) - HALF;
    if (max(o.x, o.y) < -0.45) discard;             // its own floor is there
    float d = length(max(o, 0.0)), mouth = step(HALF.x - 0.5, vQ.x) * smoothstep(${f(HALL.mouth / 2 + 0.6)}, ${f(HALL.mouth / 2 - 1.2)}, abs(vQ.y));
    float sky = 0.55 * exp(-d * 0.55) * (1.0 - 0.75 * mouth), sun = 0.0;
    if (vSun.y > 0.02) {
      vec2 g = vSun.xz / vSun.y, s = vec2(g.x < 0.0 ? -1.0 : 1.0, g.y < 0.0 ? -1.0 : 1.0), m = max(abs(g), vec2(1e-4)) * s;
      vec2 a = (-HALF * s - vQ) / m, b = (HALF * s - vQ) / m;   // the heights at which the Sun's way comes in over each side, and goes out
      float in_ = max(max(a.x, a.y), 0.0), out_ = min(b.x, b.y), run = length(g), soft = 0.05 + 0.010 * in_ * run;
      sun = smoothstep(-soft, soft, (min(out_, TOP) - in_) * max(run, 0.05)) * smoothstep(0.02, 0.1, vSun.y);
    }
    ${OUT}
  }
`;

// Light laid on the plates: what falls there times what a dark plate gives back.
const GLOW = /* glsl */ `
  uniform vec3 uHall;         // how bright the hall is, as the mouth shows it
  uniform vec3 uHatch;        // and the hatch
  varying vec2 vQ;
  void main() {
  #ifdef HATCH
    float d = length(vQ), e = 1.0 / (1.0 + d * d * 0.55);
    vec3 light = uHatch * e * e * smoothstep(5.0, 3.0, d);
  #else
    // of a floor's view upward from x metres before a wall h high, half of (1 - x / sqrt(x x + h h)) is that wall; the mouth is so
    // wide, and no wider
    float x = vQ.x - ${f(HALL.long / 2)}, a = ${f(HALL.mouth / 2)} - vQ.y, b = ${f(HALL.mouth / 2)} + vQ.y, h = ${f(HALL.high)};
    if (x < 0.4) discard;
    float up = 0.5 * (1.0 - x / sqrt(x * x + h * h)), wide = 0.5 * (a / sqrt(a * a + x * x) + b / sqrt(b * b + x * x));
    // and the lamps' own light, which gets out under the lintel along the floor
    float lamps = 0.16 * smoothstep(60.0, 4.0, x);
    vec3 light = uHall * max(wide, 0.0) * (up + lamps) * smoothstep(${f(46)}, ${f(30)}, x) * smoothstep(${f(HALL.wide / 2 + 46)}, ${f(HALL.wide / 2 + 20)}, abs(vQ.y));
  #endif
    gl_FragColor = vec4(light * vec3(0.062, 0.064, 0.068), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const sheet = (reach, half) => {
  const p = new Part('shade', 0, 0), S = half[0] + reach, C = half[1] + reach;
  p.face([-S, -C, LIFT], [0, 2 * C, 0], [2 * S, 0, 0], { stuff: 0, tint: [0, 0, 0] });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p.at, 3));
  g.setIndex(p.index);
  g.computeBoundingSphere();
  return g;
};
const material = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12 });

export class Shade {
  constructor() {
    const both = { uSun: { value: new THREE.Vector3(0, 1, 0) }, uShare: { value: 0 } };
    this.both = both;
    const half = Array.from({ length: N + 1 }, (_, i) => halfSpan(NOSE - ((NOSE - TAIL) * i) / N));
    this.craft = new THREE.Mesh(sheet(14, [18, 18]), material(CRAFT, { ...both, uHalf: { value: half }, uTurn: { value: new THREE.Vector2(1, 0) } }));
    this.hangar = new THREE.Mesh(sheet(46, [HALL.long / 2, HALL.wide / 2]), material(HANGAR, both));
    this.light = { uHall: { value: new THREE.Vector3(0.5, 0.55, 0.58) }, uHatch: { value: new THREE.Vector3(1.5, 0.98, 0.5) }, uSun: both.uSun };
    const glow = (reach, half, defines) => new THREE.Mesh(sheet(reach, half), new THREE.ShaderMaterial({ uniforms: this.light, defines, vertexShader: VERTEX, fragmentShader: GLOW, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -14 }));
    this.spill = glow(46, [HALL.long / 2, HALL.wide / 2], {});
    this.hatch = glow(5, [0, 0], { HATCH: 1 });
    this.all = [this.craft, this.hangar, this.spill, this.hatch];
    this.all.forEach((m, i) => { m.matrixAutoUpdate = false; m.renderOrder = i < 2 ? 1 : 2; m.name = `walk.${['shade.craft', 'shade.hangar', 'spill', 'hatch'][i]}`; });
  }
  dispose() { for (const m of this.all) { m.geometry.dispose(); m.material.dispose(); m.parent?.remove(m); } }
}