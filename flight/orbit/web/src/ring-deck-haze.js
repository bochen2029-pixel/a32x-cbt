// What the floodlights show of the air over the flight deck, where there is air: a shaft of light from each mast's head to its pool on
// the plating, as thick as the air is by the core's own table, brighter at its head. And the spray: where the jets strike a
// wet deck, a skirt of it runs out low over the plates, lit by the drive and the floods; and when the drive has stopped, steam off the hot
// gratings. All of it is drawn as sheets and puffs whose places come from the flight's clock and from seeds. MIT.

import * as THREE from 'three';
import { DECK_ANGLE, MAST, MASTS, PADS, RF, inRing } from './ring-deck-plan.js';
import { POOL } from './ring-deck-light.js';
import { LAMP_LEVELS } from './ring-deck-lamps.js';
import { RING_LIGHT } from './ring-light.js';

const f = (x) => { const t = Number(x).toFixed(5).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };
const TAU = 2 * Math.PI;

// ---- the shafts ------------------------------------------------------------------------------------------------------------
export function shafts(uniforms, tier) {
  const pos = [], at = [], pad = [], idx = [], n = tier > 1 ? 40 : 24, m = 5;
  for (const q of MASTS) {
    const l = Math.hypot(MAST.headAlong, MAST.headAcross), ux = (-q.i * MAST.headAlong) / l, uy = (-q.j * MAST.headAcross) / l, p = PADS[q.pad], o = pos.length / 3;
    for (let i = 0; i <= m; i++) for (let k = 0; k <= n; k++) {
      const a = (k / n) * TAU, u = i / m, e = POOL.past + POOL.long * 0.74 * Math.cos(a), w = POOL.wide * 0.74 * Math.sin(a), s = p + ux * e - uy * w, c = uy * e + ux * w;
      pos.push(...inRing(q.head[0] + (s - q.head[0]) * u, q.head[1] + (c - q.head[1]) * u, q.head[2] * (1 - u) + 0.05));
      at.push(u, q.pad);
      pad.push(...inRing(p, 0, 2));
    }
    for (let i = 0; i < m; i++) for (let k = 0; k < n; k++) { const a = o + i * (n + 1) + k, b = a + 1, c = a + n + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 2));
  g.setAttribute('aPad', new THREE.Float32BufferAttribute(pad, 3));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms, defines: { TIER: tier }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec2 aAt;
      varying vec3 vPos;
      varying vec2 vAt;
      varying vec3 vPad;           // its pad's middle
      attribute vec3 aPad;
      void main() { vPos = position; vAt = aAt; vPad = aPad; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      ${RING_LIGHT}
      ${LAMP_LEVELS}
      varying vec3 vPos;
      varying vec2 vAt;
      varying vec3 vPad;
      void main() {
        vec3 d = vPos - uEye, up = upAt(vPos);
        float l = length(d), level = vAt.y < 0.5 ? uPad.x : vAt.y < 1.5 ? uPad.y : uPad.z;
        vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
        float face = abs(dot(n, d / l)), h = RF - length(vPos.xz);
        float night = deckDusk(dot(up, uSun));
        float strong = pow(max(face, 0.0), 1.6) * airAt(h) * (0.16 / (0.1 + vAt.x) + 0.12) * (1.0 - smoothstep(0.72, 1.0, vAt.x)) * smoothstep(0.0, 0.03, vAt.x);
        strong *= 0.75 + 0.5 * vnoise(vPos.xy * 0.045 + uTime * 0.05) ;
        strong *= smoothstep(12.0, 80.0, l) * mix(0.25, 1.0, smoothstep(35.0, 95.0, distance(uEye, vPad)));   // not a veil before the eyes of whoever stands in it
        gl_FragColor = vec4(LAMP_FLOOD * strong * level * night * 0.06, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.name = 'deck.shafts';
  return mesh;
}

// ---- spray and steam: puffs that face the eye -----------------------------------------------------------------------------
// Each puff's life is worked out in the vertex shader from its own number and the clock, so nothing is kept from frame to frame: number i of the
// spray is thrown out again every `life` seconds, in a way of its own each time.
export function spray(uniforms, own, tier) {
  const N = tier > 1 ? 420 : tier ? 220 : 90, S = tier ? 90 : 36;
  const g = new THREE.InstancedBufferGeometry(), who = new Float32Array((N + S) * 2);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (let i = 0; i < N + S; i++) { who[i * 2] = i < N ? (i + 0.5) / N : (i - N + 0.5) / S; who[i * 2 + 1] = i < N ? 0 : 1; }
  g.setAttribute('aWho', new THREE.InstancedBufferAttribute(who, 2));
  g.instanceCount = N + S;
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, ...own }, defines: { TIER: tier }, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      ${RING_LIGHT}
      attribute vec2 aWho;         // its number, 0 to 1; 0 spray, 1 steam
      uniform vec4 uStrike;        // where the jets strike, the Ring's frame, m; how hard, 0 to 1
      uniform vec4 uSteam;         // where the hot grating is; how much steam
      varying vec2 vUv;
      varying float vThick;
      varying vec3 vPos;
      varying float vAge;
      float rnd(float a) { return fract(sin(a * 127.1 + 11.7) * 43758.5453); }
      void main() {
        float n = aWho.x * 977.0, life = aWho.y < 0.5 ? 1.7 + 1.5 * rnd(n) : 5.0 + 4.0 * rnd(n), clock = uTime / life + rnd(n + 3.0), turn = floor(clock), age = fract(clock);
        float seed = n + turn * 13.13, a = 6.2831853 * rnd(seed), size, s, c, h;
        vec3 foot;
        if (aWho.y < 0.5) {
          float speed = 15.0 + 17.0 * rnd(seed + 1.0), t = age * life, out_ = 2.5 + speed / 1.05 * (1.0 - exp(-1.05 * t)), curl = smoothstep(14.0, 30.0, out_);
          foot = uStrike.xyz; s = cos(a) * out_; c = sin(a) * out_;
          h = 0.5 + 0.6 * t + curl * (1.6 + 2.6 * rnd(seed + 2.0)) * t * 0.5;
          size = 0.8 + 2.7 * t + 1.6 * curl;
          vThick = uStrike.w * (1.0 - age) * smoothstep(0.0, 0.08, age) * (0.45 + 0.55 * rnd(seed + 4.0));
        } else {
          float t = age * life;
          foot = uSteam.xyz; s = (rnd(seed) - 0.5) * 8.4 + 0.5 * t; c = (rnd(seed + 5.0) - 0.5) * 7.6 + 0.25 * t * sin(seed);
          h = 0.2 + t * (0.75 + 0.5 * rnd(seed + 6.0));
          size = 0.5 + 0.62 * t;
          vThick = uSteam.w * (1.0 - age) * smoothstep(0.0, 0.15, age) * 0.6;
        }
        vec3 up = upAt(foot), at = foot + vec3(-up.z, 0.0, up.x) * s + vec3(0.0, c, 0.0) + up * (h + s * s * ${f(0.5 / RF)});
        vec4 mv = modelViewMatrix * vec4(at, 1.0);
        float spin = seed * 6.0 + age * 0.8, cs = cos(spin), sn = sin(spin);
        vUv = position.xy;
        vPos = at;
        vAge = seed;
        mv.xy += vec2(position.x * cs - position.y * sn, position.x * sn + position.y * cs) * size;
        gl_Position = projectionMatrix * mv;
        if (vThick < 0.004) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${RING_LIGHT}
      ${LAMP_LEVELS}
      uniform vec4 uFire[3];
      uniform vec3 uFireLight[3];
      varying vec2 vUv;
      varying float vThick;
      varying vec3 vPos;
      varying float vAge;
      void main() {
        float r2 = dot(vUv, vUv);
        if (r2 > 1.0) discard;
        float puff = (1.0 - r2) * (0.35 + 0.9 * vnoise(vUv * 2.1 + vAge) * vnoise(vUv * 4.7 + vAge * 3.0) * 2.0), a = clamp(vThick * puff * 0.62, 0.0, 0.8);
        vec3 up = upAt(vPos), light = fillLight(vPos, up) * 1.3;
        float sun = wallReach(vPos, HALF), night = deckDusk(dot(up, uSun)), s = (atan(vPos.x, vPos.z) - ${f(DECK_ANGLE)}) * RF, k = clamp(floor(s / 400.0 + 1.5), 0.0, 2.0);
        light += uSunLight * sun * 0.75;
        float level = k < 0.5 ? uPad.x : k < 1.5 ? uPad.y : uPad.z, off = length(vec2(s - padS(k), vPos.y));
        light += LAMP_FLOOD * level * night * 1.15 * (1.0 - smoothstep(40.0, 85.0, off));
        for (int i = 0; i < 3; i++) { vec3 d = uFire[i].xyz - vPos; light += uFireLight[i] / (dot(d, d) + 14.0) * 0.85; }
        gl_FragColor = vec4(light * vec3(0.62, 0.65, 0.68), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.renderOrder = 4;
  m.name = 'deck.spray';
  return m;
}
