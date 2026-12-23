// walk-shade.js — what the craft and the hangar keep off the deck's plates: the Sun, which goes round once in 142 s and
// takes their shadows with it, and the light of the sky under and beside them. Worked out from their shapes on the plates
// themselves (the craft's outline as craft-shape.js has it, at the heights its body stands; the hangar as a block), so that
// it is there at every graphics tier and has no edges to crawl. A sheet of dark laid a finger's breadth over the deck. MIT.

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
    for (const m of [this.craft, this.hangar]) { m.matrixAutoUpdate = false; m.renderOrder = 1; }
    this.craft.name = 'walk.shade.craft';
    this.hangar.name = 'walk.shade.hangar';
  }
  dispose() { for (const m of [this.craft, this.hangar]) { m.geometry.dispose(); m.material.dispose(); m.parent?.remove(m); } }
}