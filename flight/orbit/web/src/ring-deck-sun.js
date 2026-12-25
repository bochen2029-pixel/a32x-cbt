// How the Sun gets in to the flight deck, and what the eye sees it through, in each of the two worlds. In the open Ring it is as
// for the rest of the band (ring-light.js, sunReach): over a rim wall's top, past the yokes and the spokes, and there is air on the
// floor. In the roofed one the deck is a room open at the top: the light comes over a rim wall and over the bulkhead at either end, whose top is the
// roof's edge, and there is no air at all. Then the shadows of what stands on the deck, from the map drawn from the Sun's side
// (ring-deck-shade.js). In GLSL; deckOver says the first of it in plain numbers. MIT.

import { RING } from './core.js';
import { DECK_ANGLE, HALF_S } from './ring-deck-plan.js';
import { HALF, sunOver } from './ring-sun.js';

const f = (x) => { const t = Number(x).toFixed(6).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };
const BETA = HALF_S / RING.floor, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const SUN_HALF = 0.00465;   // rad: half the Sun's width
// each bulkhead's face: a plane through the axis, its normal toward the deck
const FACES = [-1, 1].map((side) => { const a = DECK_ANGLE + side * BETA; return { side, n: [-side * Math.cos(a), side * Math.sin(a)] }; });   // x and z

export const DECK_SUN = /* glsl */ `
  #ifndef OPEN
  #define OPEN 1
  #endif
  // How much of the Sun a bulkhead lets by: the ray's crossing of its face, over its top or under it.
  float overBulkhead(vec3 p, vec2 n) {
    float d = dot(p.xz, n), e = dot(uSun.xz, n);
    if (e > -1e-4) return 1.0;                       // going away from it
    float t = d / -e;
    if (t < 0.0) return 1.0;
    vec3 q = p + t * uSun;
    if (dot(q.xz, p.xz) < 0.0 || abs(q.y) > HALF) return 1.0;
    float soft = 0.6 + ${f(SUN_HALF)} * t;
    return smoothstep(-soft, soft, ${f(RING.roof)} - length(q.xz));
  }
  #ifndef DAY_SAID
  #define DAY_SAID
  uniform float uDay;          // 0 while no Sun can reach the deck at all: then nothing is asked about it, and it is night there
  #endif
  float deckReach(vec3 p) {
    if (uDay < 0.5) return 0.0;
  #if OPEN == 1
    return sunReach(p, HALF);
  #else
    float v = wallReach(p, HALF);
    if (v > 0.0) v *= overBulkhead(p, vec2(${FACES[0].n.map(f).join(', ')})) * overBulkhead(p, vec2(${FACES[1].n.map(f).join(', ')}));
    return v;
  #endif
  }
  #ifdef SHADE
  uniform sampler2D uShade;    // how far things are from the Sun's side, over the piece of the deck the eye is on
  uniform mat4 uToShade;
  uniform vec2 uShadeAt;       // one of its samples, as a share of it; and how much nearer counts, of its depth
  float deckShade(vec3 p) {
    vec4 q = uToShade * vec4(p, 1.0);
    vec3 u = q.xyz * 0.5 + 0.5;
    if (u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0 || u.z > 1.0) return 1.0;
    float v = 0.0;
    for (int i = 0; i < 9; i++) {
      vec2 o = vec2(float(i % 3) - 1.0, float(i / 3) - 1.0) * uShadeAt.x * 0.9;
      v += step(u.z - uShadeAt.y, textureLod(uShade, u.xy + o, 0.0).r);
    }
    vec2 e = smoothstep(vec2(0.5), vec2(0.44), abs(u.xy - 0.5));
    return mix(1.0, v / 9.0, e.x * e.y);
  }
  #else
  float deckShade(vec3 p) { return 1.0; }
  #endif
`;

// The end of every shader of the deck: through the air where there is any, and out.
export const DECK_AIR = /* glsl */ `
  #if OPEN == 1
    vec4 air = airLight(vPos, vis);
    colour = colour * air.a + air.rgb;
  #endif
    gl_FragColor = vec4(colour, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
`;

// The same for a point p, the Ring's frame, d the unit way to the Sun: how much of it reaches there, 0 to 1. The craft on
// the deck asks it, and the tests.
export function deckOver(p, d, open) {
  if (open) return sunOver(p, d, HALF);
  const side = d[1] < 0 ? -1 : 1, ay = Math.max(Math.abs(d[1]), 1e-3), t = (HALF - side * p[1]) / ay, soft = 1 + SUN_HALF * t;
  let v = smoothstep(-soft, soft, RING.rim - Math.hypot(p[0] + t * d[0], p[2] + t * d[2]));
  for (const { n } of FACES) {
    const e = d[0] * n[0] + d[2] * n[1], t2 = (p[0] * n[0] + p[2] * n[1]) / -e;
    if (e > -1e-4 || t2 < 0) continue;
    const q = [p[0] + t2 * d[0], p[1] + t2 * d[1], p[2] + t2 * d[2]];
    if (q[0] * p[0] + q[2] * p[2] < 0 || Math.abs(q[1]) > HALF) continue;
    const s2 = 0.6 + SUN_HALF * t2;
    v *= smoothstep(-s2, s2, RING.roof - Math.hypot(q[0], q[2]));
  }
  return v;
}
