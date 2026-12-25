// The open Ring's land for a walk at the low tier: the same patches and maps the land from the air is drawn from
// (ring-ground.js), with a shader a phone can fill a screen with. From a craft the ground is a part of the picture; for
// someone on foot it is half of it, so what changes slowly over it, the Sun over the walls, the other light, the air, is
// worked out at the patches' corners and not at every pixel. It takes the place of the other while the walk draws a
// frame, and no longer. MIT.

import * as THREE from 'three';
import { RING_LIGHT } from './ground-light.js';
import { CODE } from './ring-land-paint.js';
import { EDGE, RF, ROUND, WATER_M } from './ground-plan.js';

const f = (x) => { const t = Number(x).toFixed(8).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };
const decode = (code, v) => `(${v} * ${f(code.span)} + ${f(code.from)})`;

const VERTEX = /* glsl */ `
  attribute vec4 aAt;          // the patch: its s and c, and the sine and cosine of its angle round the Ring
  uniform vec2 uPatch;
  uniform sampler2D uDistance;
  varying vec2 vPlan;
  varying vec3 vPos;
  varying vec3 vSun;           // the Sun's light here on level ground
  varying vec3 vFill;          // and the other light
  varying vec4 vAir;
  varying float vNight;
  ${RING_LIGHT}
  void main() {
    vec2 sc = aAt.xy + position.xy * uPatch;
    vec4 D = textureLod(uDistance, vec2(sc.x * ${f(1 / ROUND)}, sc.y * ${f(1 / (2 * EDGE))} + 0.5), 0.0);
    float wet = ${decode(CODE.water, 'D.r')}, g = ${decode(CODE.ground, 'D.a')};
    float h = mix(g, ${f(WATER_M)}, smoothstep(-1.0, 1.0, wet)) - 7.0 * position.z;
    float da = position.x * uPatch.x / ${f(RF)}, sn = sin(da), cs = cos(da), r = ${f(RF)} - h;
    vPlan = sc;
    vPos = vec3(r * (aAt.z * cs + aAt.w * sn), sc.y, r * (aAt.w * cs - aAt.z * sn));
    vec3 up = upAt(vPos);
    float vis = sunReach(vPos, EDGE), l = max(dot(up, uSun), 0.0);
    vSun = uSunLight * l * vis;
    vFill = fillLight(vPos, up);
    vAir = airLight(vPos, vis);
    vNight = dusk(vis, dot(up, uSun));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vPos, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D uDistance;
  uniform sampler2D uColour;
  uniform vec3 uEye;
  uniform vec3 uSunLight;
  uniform vec3 uGlow;
  uniform vec3 uLamp;
  varying vec2 vPlan;
  varying vec3 vPos;
  varying vec3 vSun;
  varying vec3 vFill;
  varying vec4 vAir;
  varying float vNight;
  float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vnoise(vec2 p) { vec2 i = floor(p), u = fract(p); u = u * u * (3.0 - 2.0 * u); return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y); }
  void main() {
    vec2 uv = vec2(vPlan.x * ${f(1 / ROUND)}, vPlan.y * ${f(1 / (2 * EDGE))} + 0.5);
    vec4 D = texture2D(uDistance, uv), C = texture2D(uColour, uv);
    vec3 d = vPos - uEye;
    float far = length(d), wet = ${decode(CODE.water, 'D.r')}, way = ${decode(CODE.path, 'D.g')}, near = clamp(1.0 - far * 0.012, 0.0, 1.0), edge = 0.06 + 0.004 * far;
    float g = vnoise(vPlan * 0.9) - 0.5, on = clamp(way / edge + 0.5, 0.0, 1.0) * clamp(2.0 - far * 0.003, 0.0, 1.0), water = clamp(wet / edge + 0.5, 0.0, 1.0);
    // a paving's joints, near the feet: slabs in courses
    vec2 q = vec2(vPlan.x, vPlan.y + 0.6 * floor(vPlan.x * 0.8333)), j = abs(fract(q * vec2(0.8333, 0.5556)) - 0.5);
    float joint = near * clamp(1.6 - 50.0 * min((0.5 - j.x) * 1.2, (0.5 - j.y) * 1.8), 0.0, 1.0);   // m to the nearest of them
    vec3 albedo = C.rgb * (1.0 + 0.55 * g * near), paved = mix(C.rgb, vec3(0.4, 0.365, 0.305), 0.6) * (0.92 + 0.3 * g) * (1.0 - 0.4 * joint);
    albedo = mix(albedo, paved, on);
    vec3 up = normalize(vec3(-vPos.x, 0.0, -vPos.z)), light = vSun + vFill + uGlow * C.a * vNight;
    vec3 colour = albedo * light;
    // water: its own colour, and the far side of the wheel in it, straight up from where one looks along it
    float cs = clamp(-dot(d, up) / max(far, 0.01), 0.0, 1.0), k = 1.0 - cs, fres = 0.04 + 0.96 * k * k * k * k;
    vec3 r = d / max(far, 0.01) + 2.0 * cs * up;
    float t = -2.0 * dot(vPos.xz, r.xz) / max(dot(r.xz, r.xz), 1e-3);
    vec3 h = vPos + t * r, seen = abs(h.y) < ${f(EDGE)} ? texture2D(uColour, vec2(atan(h.x, h.z) * ${f(RF / ROUND)}, h.y * ${f(1 / (2 * EDGE))} + 0.5), 3.0).rgb * (0.35 * uSunLight + uLamp) : vec3(0.14, 0.14, 0.13) * (0.25 * uSunLight + 2.0 * uLamp);
    float wave = 0.75 + 0.5 * vnoise(vPlan * vec2(0.5, 1.6) + g);
    colour = mix(colour, vec3(0.02, 0.085, 0.07) * light + seen * fres * wave, water);
    gl_FragColor = vec4(colour * vAir.a + vAir.rgb, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class LowLand {
  constructor(open) {
    this.open = open;
    const from = open.ground.material;
    this.material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { TIER: 0 }, uniforms: from.uniforms });
    this.theirs = from;
  }
  // For the frame's drawing, and back again after it
  take() { for (const m of this.open.ground.levels) m.material = this.material; }
  giveBack() { for (const m of this.open.ground.levels) m.material = this.theirs; }
  dispose() { this.giveBack(); this.material.dispose(); }
}
