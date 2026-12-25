// The water let down the rim walls, from close to: each fall a few sheets of it one behind another, leaning as the turning
// frame bends what falls in it (ring-land.js, fallLean), torn as it goes; the foam where it lands, spreading over the
// pool; and the spray, which drifts up and off with the breeze. Every parcel of the water keeps its own look from the lip to
// the pool, so the streaks draw out as they quicken, by nothing but the time each has been falling. MIT.

import * as THREE from 'three';
import { NEAR_LIGHT, VERTEX_LIGHT } from './ground-light.js';
import { LAMPLIGHT, onFloor } from './ground-land.js';
import { EDGE, LAND, WATER_M } from './ground-plan.js';
import { FALL_M, POOL, fallLean } from './ring-land.js';
import { chance } from './ground-street.js';

const f = (x) => { const t = Number(x).toFixed(6).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };
const DROP = FALL_M + 0.3 - WATER_M;                 // m: from the spout's lip to the pool

const SHEET_VERTEX = /* glsl */ `
  attribute vec4 aFall;        // across it -1..1; down it 0..1; which sheet, 0 the nearest; its own number. Or, past 10: the foam, its two ways across the pool, and own
  varying vec3 vPos;
  varying vec4 vFall;
  varying float vVis;
  ${VERTEX_LIGHT}
  void main() {
    vFall = aFall;
    vec4 w = modelMatrix * vec4(position, 1.0);
    if (aFall.z < 5.0) {       // each sheet sways a little, more the longer it has fallen
      float t = sqrt(aFall.y) * ${f(Math.sqrt((2 * DROP) / 9.81))};
      w.y += (vnoise(vec2(aFall.x * 2.3 + aFall.w * 50.0 + aFall.z * 9.0, (t - uTime) * 1.7)) - 0.5) * 0.5 * aFall.y;
    }
    vPos = w.xyz;
    vVis = sunReach(vPos, EDGE);
    if (vVis > 0.001) vVis *= mix(0.25, 1.0, sunOnce(vPos + uSun * 0.4));
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const SHEET_FRAGMENT = /* glsl */ `
  ${NEAR_LIGHT}
  ${LAMPLIGHT}
  varying vec3 vPos;
  varying vec4 vFall;
  varying float vVis;
  void main() {
    vec3 up = upAt(vPos), v = normalize(uEye - vPos);
    float a, white;
    if (vFall.z < 5.0) {
      // the parcel's own time at the lip: what it looks like goes down with it
      float t = sqrt(max(vFall.y, 0.0)) * ${f(Math.sqrt((2 * DROP) / 9.81))}, born = t - uTime, x = vFall.x * 4.5 + vFall.w * 37.0 + vFall.z * 11.0;
      float rope = vnoise(vec2(x * 1.6, born * 0.9)), thread = vnoise(vec2(x * 5.5, born * 3.2)), drop_ = vnoise(vec2(x * 17.0, born * 21.0));
      float n = rope * 0.45 + thread * 0.35 + drop_ * 0.2, torn = mix(0.2, 0.56, pow(max(vFall.y, 0.0), 0.7));      // whole at the lip, in shreds at the foot
      a = smoothstep(torn, torn + 0.24, n + 0.1) * (1.0 - smoothstep(0.72, 1.0, abs(vFall.x) + 0.35 * (rope - 0.5)));
      a *= mix(0.62, 0.92, thread) * (vFall.z < 0.5 ? 0.95 : 0.75);
      white = mix(0.45, 1.0, smoothstep(0.0, 0.35, vFall.y)) * (0.75 + 0.4 * thread);
    } else {
      vec2 q = vFall.xy;
      float r = length(q), out_ = r * 5.0 - uTime * 0.8, cell_ = vnoise(vec2(atan(q.y, q.x) * 6.0 / 3.14159 * 2.0, out_)), fine = vnoise(q * 16.0 + vec2(vFall.w * 40.0, uTime * 0.6));
      a = (1.0 - smoothstep(0.25, 1.0, r)) * smoothstep(0.25 + 0.4 * r, 0.75 + 0.2 * r, cell_ * 0.55 + fine * 0.55 + 0.25 * (1.0 - r));
      white = 0.95;
    }
    if (a < 0.01) discard;
    float ahead = pow(max(dot(-v, uSun), 0.0), 3.0), night = dusk(vVis, dot(up, uSun));
    vec3 light = uSunLight * vVis * (0.55 + 0.35 * max(dot(up, uSun), 0.0) + 1.1 * ahead) + nearFill(vPos, up, 1.0) * 1.15 + uGlow * night * (0.25 + 1.2 * lampAt(vPos, vec3(0.0)));
    vec4 air = nearAir(vPos, vVis);
    gl_FragColor = vec4(mix(vec3(0.5, 0.68, 0.7), vec3(0.86, 0.9, 0.91), white) * light * air.a + air.rgb, min(a, 0.96));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// The spray: soft round patches that rise from the foam, spread and go
const MIST_VERTEX = /* glsl */ `
  attribute vec4 aMist;        // where it starts, in the frame; its own number
  uniform vec4 uWind;
  varying vec2 vQ;
  varying float vA;
  varying vec3 vPos;
  varying float vVis;
  ${VERTEX_LIGHT}
  void main() {
    float age = fract(uTime * (0.11 + 0.07 * fract(aMist.w * 7.0)) + aMist.w * 13.0);
    vec4 w = modelMatrix * vec4(aMist.xyz, 1.0);
    vec3 up = upAt(w.xyz), spin = vec3(-up.z, 0.0, up.x);
    w.xyz += up * (3.4 * age * (0.5 + fract(aMist.w * 3.0))) + (spin * uWind.x + vec3(0.0, uWind.y, 0.0)) * age * 1.6;
    vPos = w.xyz;
    vQ = position.xy;
    vA = sin(3.14159 * age) * 0.16;
    vVis = sunReach(vPos, EDGE);
    if (vVis > 0.001) vVis *= mix(0.4, 1.0, sunOnce(vPos));
    vec4 mv = viewMatrix * w;
    mv.xy += position.xy * (0.7 + 2.2 * age);
    gl_Position = projectionMatrix * mv;
  }
`;
const MIST_FRAGMENT = /* glsl */ `
  ${NEAR_LIGHT}
  varying vec2 vQ;
  varying float vA;
  varying vec3 vPos;
  varying float vVis;
  void main() {
    float r2 = dot(vQ, vQ), a = vA * (1.0 - r2) * (1.0 - r2) * step(r2, 1.0);
    if (a < 0.003) discard;
    vec3 v = normalize(uEye - vPos);
    float ahead = pow(max(dot(-v, uSun), 0.0), 4.0), night = dusk(vVis, dot(upAt(vPos), uSun));
    gl_FragColor = vec4(vec3(0.85, 0.9, 0.92) * (uSunLight * vVis * (0.6 + 1.6 * ahead) + nearFill(vPos, upAt(vPos), 1.0) * 1.2 + uGlow * night * 0.16), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class NearFalls {
  // q: the tier's: falls: how many sheets, and how many patches of spray to a fall
  constructor(parent, uniforms, q, defines) {
    this.q = q;
    this.parent = parent;
    const make = (vertexShader, fragmentShader) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, defines, uniforms: { ...uniforms }, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), make(SHEET_VERTEX, SHEET_FRAGMENT));
    this.mist = new THREE.Mesh(new THREE.BufferGeometry(), make(MIST_VERTEX, MIST_FRAGMENT));
    this.mesh.name = 'near.falls';
    this.mist.name = 'near.spray';
    for (const [m, order] of [[this.mesh, 2], [this.mist, 3]]) { m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.renderOrder = order; parent.add(m); }
    this.list = '';
  }

  // Those within reach of (s, c) made again where they are others than before, in the frame there
  gather(place, s, c, frame, reach) {
    const falls = reach ? place.fallsNear(s, reach + 8).filter((q) => q.side * c > 0) : [];
    this.mesh.visible = this.mist.visible = falls.length > 0;
    if (!falls.length) return;
    const [sheets, spray] = this.q.falls, pos = [], at = [], idx = [], start = [], p = [0, 0, 0], NU = 8, NV = 18;
    falls.forEach((q, n) => {
      const c0 = q.side * (LAND - 1.6), own = (n * 0.618 + q.s * 0.0137) % 1;
      for (let k = 0; k < sheets; k++) {
        const base = pos.length / 3;
        for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
          const v = (j / NV) ** 1.4, u = (i / NU) * 2 - 1, wide = (q.w / 2) * (1 + 0.14 * v) * (1 - 0.06 * k);
          onFloor(q.s - fallLean(v * DROP) + u * wide, c0 - q.side * (1.1 + 0.32 * (sheets - 1 - k)) * Math.sqrt(v), FALL_M + 0.3 - v * DROP, s, c, p);
          pos.push(...p);
          at.push(u, v, k, own);
        }
        for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const o = base + j * (NU + 1) + i; idx.push(o, o + 1, o + NU + 1, o + 1, o + NU + 2, o + NU + 1); }
      }
      // the foam, a little over the pool
      const m = q.s - fallLean(DROP), R = q.w * 0.62 + 1.6, Q = POOL.b - 0.35, y0 = q.side * POOL.c, base = pos.length / 3;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { onFloor(m + a * R, y0 + b * Q, WATER_M + 0.05, s, c, p); pos.push(...p); at.push(a, b, 10, own); }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      for (let i = 0; i < spray; i++) { onFloor(m + (chance(i, n, 21) - 0.5) * q.w * 1.25, c0 - q.side * (0.3 + 3.2 * chance(i, n, 22)), WATER_M + 0.1 + 0.5 * chance(i, n, 23), s, c, p); start.push(...p, chance(i, n, 24)); }
    });
    const g = new THREE.BufferGeometry(), h = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aFall', new THREE.Float32BufferAttribute(at, 4));
    g.setIndex(idx);
    h.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    h.setAttribute('aMist', new THREE.InstancedBufferAttribute(new Float32Array(start), 4));
    h.setIndex([0, 1, 2, 0, 2, 3]);
    h.instanceCount = start.length / 4;
    this.mesh.geometry.dispose();
    this.mist.geometry.dispose();
    this.mesh.geometry = g;
    this.mist.geometry = h;
    for (const m of [this.mesh, this.mist]) { m.matrix.copy(frame); m.matrixWorldNeedsUpdate = true; }
  }

  dispose() { for (const m of [this.mesh, this.mist]) { this.parent.remove(m); m.geometry.dispose(); m.material.dispose(); } }
}
export { DROP };
