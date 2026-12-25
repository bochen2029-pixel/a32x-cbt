// Grass at the feet: blades that stand where the plan has turf, meadow or crops, in the colours of the land seen from the
// air, as long as what grows there is, off the ways and out from under houses, giving to the breeze; and the flowers in
// it. They are not kept anywhere: each frame the GPU works out, from the number of a tuft alone, where the nearest place
// is that has that tuft, so a field of them goes with the walker and every blade stays where it was. MIT.

import * as THREE from 'three';
import { FIELD, MAPS } from './ground-land.js';
import { RING_LIGHT, VERTEX_LIGHT } from './ground-light.js';
import { BREEZE } from './ground-mesh.js';
import { EDGE, LAND, RF, ROUND, wrapS } from './ground-plan.js';
import { rng } from './paint.js';

const f = (x) => { const t = Number(x).toFixed(8).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };

const VERTEX = /* glsl */ `
  attribute vec4 aBlade;       // where in its tuft, m; which way it faces; how tall against the rest
  uniform vec2 uGridAt;
  uniform vec2 uEyeM;          // the eye, m from the grid's origin
  uniform vec4 uTuft;          // m from tuft to tuft; how many a side; how wide a blade is, m; m at which they are gone
  uniform vec2 uAnchor;        // the grid's origin in the tufts' own round, m
  uniform sampler2D uColour;
  uniform sampler2D uDetail;
  uniform float uInner;        // m within which a finer grass than this one stands
  varying vec3 vColour;
  varying vec3 vPos;
  varying vec3 vHead;          // a flower's: where on its head, and whether it is one
  varying vec4 vLit;           // how far up the blade; the Sun's reach, over the walls and past what stands near; how open the place
  varying vec3 vFill;          // the light that is not the Sun's
  ${VERTEX_LIGHT}
  ${FIELD}
  ${MAPS}
  ${BREEZE}
  void main() {
    int N = int(uTuft.y + 0.5), id = gl_InstanceID;
    vec2 cell = vec2(float(id % N), float(id / N));
    float side = uTuft.x * uTuft.y;
    vec2 r = hash22(cell + 3.7), r2 = hash22(cell + 91.3);
    vec2 rel = mod((cell + r) * uTuft.x - (uAnchor + uEyeM) + 0.5 * side, side) - 0.5 * side, m = uEyeM + rel;
    gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
    float d = length(rel);
    if (d > uTuft.w || d < uInner * (0.85 + 0.3 * r2.x)) return;
    vec4 F = fieldAt(m);
    if (F.w < 0.015 || F.y > -0.35 || F.z > 1.02 || abs(uGridAt.y + m.y) > ${f(LAND - 0.2)}) return;
    vec4 O = overAt(m), W = wayAt(m);
    float edge = W.z > 0.5 ? W.w - abs(W.y) : -9.0;
    if (edge > -0.05 - 0.25 * r2.y || r2.x > O.g * 1.15 || r2.y * 0.9 > O.b + 0.12) return;
    vec2 uv = vec2((uGridAt.x + m.x) * ${f(1 / ROUND)}, (uGridAt.y + m.y) * ${f(1 / (2 * EDGE))} + 0.5);
    vec4 C = textureLod(uColour, uv, 0.0);
    if (C.g < C.r * 0.8 && F.w < 0.2) return;                      // a town's paved ground
    vec2 wide = uGridAt + m;
    float lush = vnoise(wide * 0.32), tall = F.w * (0.45 + 0.95 * lush) * (0.6 + 0.65 * r2.x) * (1.0 - smoothstep(uTuft.w * 0.72, uTuft.w, d));
    tall *= mix(1.0, 1.5, smoothstep(-0.9, -0.15, edge) * step(W.z, 4.5));   // longer where the mower misses, by a path

    float c = cos(aBlade.z + r.x * 6.283), s = sin(aBlade.z + r.x * 6.283), t = position.y, high = tall * aBlade.w;
    float bloom = step(1.5, position.z), patch_ = smoothstep(0.42, 0.78, vnoise(wide * 0.09 + 40.0)), has = step(0.97 - 0.3 * patch_ * patch_, r2.x) * step(0.1, F.w) * step(F.w, 0.5);   // flowers come in drifts
    if (bloom > 0.5 && has < 0.5) return;
    vec2 at = m + aBlade.xy * (1.0 + 1.5 * F.w);
    float bow = (0.25 + 0.5 * r.y) * high * t * t, w = uTuft.z * (1.0 - t * t * 0.9) * (0.7 + 0.6 * r2.y) * (1.0 + 0.045 * d);
    vec3 q = vec3(at.x + c * bow - s * position.x * w, 0.0, at.y + s * bow + c * position.x * w);
    float h = high * t * (1.0 - 0.25 * t * r.y);
    if (bloom > 0.5) { float k = (0.015 + 0.013 * r.y) * (1.0 + 0.05 * d); q = vec3(at.x + c * bow + position.x * k, 0.0, at.y + s * bow + (position.z - 3.0) * k); h = high * 1.06 + position.x * k * 0.3; }
    vHead = vec3(position.x, position.z - 3.0, step(0.5, bloom));
    float a = q.x / RF, R = RF - (F.x + h), hs = sin(0.5 * a);
    vec3 p = vec3(R * sin(a), F.x + h + 2.0 * R * hs * hs, q.z);
    vec4 world = modelMatrix * vec4(p, 1.0);
    vec3 push = breeze(world.xyz, high * t * t * 9.0, r.x);
    push *= min(1.0, high * 0.8 / max(length(push), 1e-4));
    vPos = world.xyz + push;
    vec3 up = upAt(vPos);
    float vis = sunReach(vPos, EDGE);
    vLit = vec4(t, vis, vis, O.r);
    if (vis > 0.001) vLit.z *= sunOnce(vPos + uSun * 0.05);
    vFill = ((fillLight(vPos, up) + uOverhead) * mix(0.55, 1.0, t)) * O.r + uBounce * 0.12 + uGlow * dusk(vis, dot(up, uSun)) * 0.05;
    vec3 leaf = C.rgb * mix(vec3(0.86, 1.05, 0.8), vec3(1.0), smoothstep(0.35, 0.7, lush)) * (0.75 + 0.6 * r.y) * mix(vec3(1.0), vec3(1.3, 1.16, 0.72), smoothstep(0.6, 0.95, r2.y) * 0.7);
    vColour = leaf * mix(0.42, 1.25, t);
    if (bloom > 0.5) { float k = fract(0.35 * r.x + 1.7 * vnoise(wide * 0.05 + 11.0)); vColour = k < 0.42 ? vec3(0.72, 0.7, 0.64) : k < 0.62 ? vec3(0.7, 0.5, 0.05) : k < 0.8 ? vec3(0.62, 0.07, 0.04) : vec3(0.28, 0.2, 0.55); }
    gl_Position = projectionMatrix * (modelViewMatrix * vec4(p, 1.0) + viewMatrix * vec4(push, 0.0));
  }
`;

const FRAGMENT = /* glsl */ `
  ${RING_LIGHT}
  varying vec3 vColour;
  varying vec3 vPos;
  varying vec3 vHead;
  varying vec4 vLit;
  varying vec3 vFill;
  void main() {
    vec3 tint = vColour;
    if (vHead.z > 0.5) {       // petals about an eye
      float r = length(vHead.xy), a = atan(vHead.y, vHead.x);
      if (r > 0.72 + 0.28 * cos(a * 6.0)) discard;
      tint = r < 0.26 ? vec3(0.6, 0.42, 0.06) : vColour * (0.75 + 0.35 * r);
    }
    vec3 up = upAt(vPos), v = normalize(uEye - vPos);
    float ahead = pow(max(dot(-v, uSun), 0.0), 4.0), l = max(dot(up, uSun), 0.0);
    vec3 light = uSunLight * vLit.z * (l * 0.85 + 0.18 + 0.9 * ahead * vLit.x) + vFill;
    vec3 colour = tint * light;
    vec3 d = vPos - uEye;
    vec3 e = exp(-AIR_B * length(d));
    colour = colour * e + (1.0 - e) * (uSunLight * vLit.y * 0.35 + uLamp * 1.1);
    gl_FragColor = vec4(colour, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// A tuft: n blades of `joints` pieces, and the head of a flower (z: 2 and 4 its two sides; 0 and 1 a blade's)
function tuft(n, joints, spread, seed) {
  const r = rng(seed), pos = [], blade = [], idx = [];
  for (let b = 0; b < n; b++) {
    const a = r() * 6.283, d = spread * Math.sqrt(r()), at = [d * Math.cos(a), d * Math.sin(a), r() * 6.283, 0.55 + 0.6 * r()], base = pos.length / 3;
    for (let j = 0; j <= joints; j++) { const t = j / joints; if (j === joints) { pos.push(0, 1, 0); blade.push(...at); } else { pos.push(-1, t, 0, 1, t, 0); blade.push(...at, ...at); } }
    for (let j = 0; j < joints; j++) { const o = base + j * 2; if (j === joints - 1) idx.push(o, o + 1, o + 2); else idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    if (b === 0) {
      const o = pos.length / 3;
      for (const [x, z] of [[-1, 2], [1, 2], [1, 4], [-1, 4]]) { pos.push(x, 1, z); blade.push(...at); }
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aBlade', new THREE.Float32BufferAttribute(blade, 4));
  g.setIndex(idx);
  return g;
}

export class NearGrass {
  // q.grass: [{ step: m from tuft to tuft, side: how many a side, blades, joints, wide: m, spread: m }], the finest first
  constructor(parent, uniforms, q, defines) {
    this.eye = { value: new THREE.Vector2() };
    this.beds = q.grass.map((b, i) => {
      const geometry = tuft(b.blades, b.joints, b.spread, 40 + i), side = b.step * b.side, far = side / 2 - b.step;
      geometry.instanceCount = b.side * b.side;
      const before = q.grass[i - 1], anchor = { value: new THREE.Vector2() };
      const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, defines, side: THREE.DoubleSide,
        uniforms: { ...uniforms, uEyeM: this.eye, uTuft: { value: new THREE.Vector4(b.step, b.side, b.wide / 2, far) }, uAnchor: anchor, uInner: { value: before ? (before.step * before.side) / 2 * 0.8 : 0 } } });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      mesh.name = 'near.grass';
      parent.add(mesh);
      return { mesh, anchor, side };
    });
    this.parent = parent;
  }

  // G: the ground's grid (its origin s, c and its mesh's matrix); (s, c): the eye
  stand(G, matrix, s, c) {
    this.eye.value.set(((s - G.s + ROUND * 1.5) % ROUND) - ROUND / 2, c - G.c);
    for (const b of this.beds) {
      b.mesh.matrix.copy(matrix);
      b.mesh.matrixWorldNeedsUpdate = true;
      b.anchor.value.set(wrapS(G.s) % b.side, ((G.c % b.side) + b.side) % b.side);
    }
  }
  dispose() { for (const b of this.beds) { this.parent.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh.material.dispose(); } }
}
export { RF };
