// The grounds laid out by rule: pitches, running tracks, courts, a hedge maze, a round garden in beds, an open-air theatre,
// and the turn clock. The land's maps hold a sample every 4 m, too coarse for a white line; so each of these is a sheet
// of its own a hand over the grass, its lines worked out in the shader from metres and filtered to a pixel. One draw.
//
// The turn clock is a sundial for a place whose day is 142 s. A sundial's style lies along its world's axis, so that its
// shadow keeps time on every date; the Ring's axis lies level across the band, so its style is a level bar, and the
// shadow walks along the band over lines five seconds apart: CLOCK_M tan(spin t) from the middle, t from the Ring's noon. MIT.

import * as THREE from 'three';
import { RING } from './core.js';
import { LAND_REACH } from './ring-ground.js';
import { CLOCK_M, GAMES, RF, heightAt } from './ring-land.js';
import { RING_LIGHT, RING_OUT } from './ring-light.js';

const f = (x) => { const t = Number(x).toFixed(6).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };
const TYPE = { pitch: 0, track: 1, courts: 2, dial: 3, maze: 4, rose: 5, bowl: 6 };

const VERTEX = /* glsl */ `
  attribute vec4 aAt;          // metres along it and across it, what it is, its turn from along the band
  attribute vec2 aPlan;        // s, c
  varying vec3 vPos;
  varying vec4 vAt;
  varying vec2 vPlan;
  void main() {
    vPos = position;
    vAt = aAt;
    vPlan = aPlan;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    mv.xyz *= 0.996;             // a little toward the eye, over the land it lies on
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAGMENT = /* glsl */ `
  ${RING_LIGHT}
  ${LAND_REACH}
  varying vec3 vPos;
  varying vec4 vAt;
  varying vec2 vPlan;
  float edge(float d, float px) { return 1.0 - smoothstep(-0.75 * px, 0.75 * px, d); }
  float line(float d, float w, float px) { return edge(abs(d) - w, px) * min(1.0, 2.0 * w / px + 0.15); }   // a line's middle d away, w half its width
  float box(vec2 p, vec2 b) { vec2 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
  vec3 bed(float n) {
    float k = mod(n, 7.0);
    return k < 0.5 ? vec3(0.42, 0.04, 0.05) : k < 1.5 ? vec3(0.52, 0.4, 0.04) : k < 2.5 ? vec3(0.56, 0.52, 0.48) : k < 3.5 ? vec3(0.24, 0.06, 0.3) : k < 4.5 ? vec3(0.5, 0.19, 0.27) : k < 5.5 ? vec3(0.1, 0.14, 0.4) : vec3(0.5, 0.18, 0.04);
  }
  // a football pitch, 105 m by 68, its lines from its middle; also inside each track
  float pitchLines(vec2 q, float px) {
    vec2 a = abs(q);
    float l = line(box(q, vec2(52.5, 34.0)), 0.1, px);
    l = max(l, edge(a.x - 0.1, px) * step(a.y, 34.0) * min(1.0, 0.2 / px + 0.15));
    l = max(l, line(length(q) - 9.15, 0.1, px));
    l = max(l, line(box(vec2(a.x - 52.5, q.y), vec2(16.5, 20.15)), 0.1, px) * step(a.x, 52.6));
    return max(l, line(box(vec2(a.x - 52.5, q.y), vec2(5.5, 9.15)), 0.1, px) * step(a.x, 52.6));
  }
  // the maze's hedges: rings 5 m apart, each with a way through, and a wall across each ring beside it
  float hedge(vec2 q, float px) {
    float r = length(q), k = floor(r / 5.0), a = atan(q.y, q.x) / 6.2831853 + 0.5;
    float ring = edge(abs(r - 5.0 * floor(r / 5.0 + 0.5)) - 0.8, px), way = hash12(vec2(floor(r / 5.0 + 0.5), 4.0));
    float gap = step(abs(fract(a - way + 0.5) - 0.5) * 6.2831853 * r, 2.2);
    float bar = step(abs(fract(a - hash12(vec2(k, 9.0)) + 0.5) - 0.5) * 6.2831853 * r, 0.8);
    return max(ring * (1.0 - gap), bar) * step(5.5, r) * step(r, 45.8);
  }
  void main() {
    vec2 q = vAt.xy;
    float type = floor(vAt.z + 0.5), r = length(q), px = max(max(fwidth(q.x), fwidth(q.y)) * 0.7, 0.01), tall = 0.0;
    vec3 up = upAt(vPos), spin = vec3(-up.z, 0.0, up.x), grass = vec3(0.085, 0.185, 0.042), n = up;
    float sunUp = dot(up, uSun), ct = cos(vAt.w), st = sin(vAt.w);
    vec2 toSun = vec2(dot(uSun, spin), uSun.y) / max(sunUp, 0.05);               // the way toward the Sun along the ground, for a metre of height
    vec2 sun2 = vec2(toSun.x * ct + toSun.y * st, -toSun.x * st + toSun.y * ct);  // in its own axes
    float own = 1.0, clip_ = 1.0;                                                 // what it shades of itself
    vec3 albedo = grass;
    float grain = vnoise(vPlan * 1.7) * 0.5 + 0.5 * vnoise(vPlan * 0.4);
    if (type < 0.5) {
      albedo = grass * (step(0.5, fract(q.x / 10.5)) > 0.5 ? 1.16 : 0.9);
      albedo = mix(albedo, vec3(0.72), pitchLines(q, px));
      clip_ = edge(box(q, vec2(56.0, 37.5)), 0.5);
    } else if (type < 1.5) {
      float d = length(vec2(max(abs(q.x) - 42.2, 0.0), q.y)), lane = (d - 36.5) / 1.22, on = edge(max(36.5 - d, d - 46.3), px);
      albedo = grass * (step(0.5, fract(q.x / 10.5)) > 0.5 ? 1.12 : 0.92);
      albedo = mix(albedo, vec3(0.72), pitchLines(q * vec2(1.06, 1.12), px) * step(d, 36.0));
      vec3 run = vec3(0.4, 0.125, 0.075) * (0.92 + 0.16 * grain);
      albedo = mix(albedo, run, max(on, edge(max(d - 36.5, 48.0 - abs(q.x)), px)));
      albedo = mix(albedo, vec3(0.7), on * edge(abs(fract(lane + 0.5) - 0.5) * 1.22 - 0.03, px) * min(1.0, 0.08 / px + 0.1));
      albedo = mix(albedo, vec3(0.75), on * line(q.x - 42.2, 0.12, px) * step(0.0, q.y));
      clip_ = edge(d - 47.6, 0.5);
    } else if (type < 2.5) {
      vec2 c = vec2(mod(q.x + 38.0, 19.0) - 9.5, mod(q.y + 38.0, 38.0) - 19.0), a = abs(c);
      float in_ = edge(max(a.x - 5.485, a.y - 11.885), px), l = line(max(a.x - 5.485, a.y - 11.885), 0.06, px);
      l = max(l, line(a.x - 4.115, 0.05, px) * step(a.y, 11.885));
      l = max(l, line(a.y - 6.4, 0.05, px) * step(a.x, 4.115));
      l = max(l, line(c.x, 0.05, px) * step(a.y, 6.4));
      albedo = mix(vec3(0.055, 0.17, 0.12), vec3(0.05, 0.15, 0.26), in_) * (0.94 + 0.1 * grain);
      albedo = mix(albedo, vec3(0.75), l);
      albedo = mix(albedo, vec3(0.03), line(c.y, 0.08, px) * step(a.x, 6.4) * 0.8);                 // the net
      clip_ = edge(box(q, vec2(38.0, 38.0)), 0.3);
    } else if (type < 3.5) {
      // the turn clock: pale stone, a line to every five seconds, every other one broad, the Ring's noon in the reach's red
      float t = atan(q.x / ${f(CLOCK_M)}) / ${f(RING.spin)}, five = 5.0 * floor(t / 5.0 + 0.5), at = ${f(CLOCK_M)} * tan(five * ${f(RING.spin)});
      float ten = step(abs(mod(five + 5.0, 10.0) - 5.0), 0.5), w = mix(0.16, 0.42, ten);
      vec2 slab = vec2(floor(q.x / 2.4), floor(q.y / 1.6));
      albedo = vec3(0.47, 0.44, 0.385) * (0.88 + 0.2 * hash12(slab + 5.0)) * (1.0 - 0.22 * max(line(fract(q.x / 2.4) - 0.0, 0.012, px / 2.4), line(fract(q.y / 1.6), 0.018, px / 1.6)));
      float in_ = step(abs(q.y), mix(15.0, 19.0, ten)) * step(abs(five), 25.5);
      albedo = mix(albedo, abs(five) < 0.5 ? vec3(0.42, 0.07, 0.04) : vec3(0.1, 0.1, 0.105), line(q.x - at, abs(five) < 0.5 ? 0.6 : w, px) * in_);
      albedo = mix(albedo, vec3(0.16, 0.155, 0.15), line(box(q, vec2(52.0, 21.5)), 0.25, px));
      // the bar's shadow, the hand: where the Sun's line from here passes the bar
      float off = q.x + ${f(CLOCK_M)} * sun2.x, along = q.y + ${f(CLOCK_M)} * sun2.y, soft = 0.0047 * ${f(CLOCK_M)} * length(vec3(sun2, 1.0));
      own = sunUp > 0.05 ? 1.0 - 0.93 * (1.0 - smoothstep(max(0.7 - soft - px * 0.5, 0.0), 0.7 + soft + px * 0.5, abs(off))) * step(abs(along), 20.0) : 1.0;
      clip_ = edge(box(q, vec2(54.0, 24.0)), 0.3);
    } else if (type < 4.5) {
      float h = hedge(q, px), s = hedge(q + sun2 * 1.6, px + 0.3);
      albedo = mix(vec3(0.42, 0.365, 0.28) * (0.9 + 0.2 * grain), vec3(0.045, 0.095, 0.026) * (0.7 + 0.6 * vnoise(q * 2.3)), h);
      albedo = mix(albedo, vec3(0.5, 0.47, 0.4), edge(r - 2.0, px));
      own = mix(1.0 - 0.85 * s, 1.0, h);
      clip_ = edge(r - 46.5, 0.4);
    } else if (type < 5.5) {
      float k = floor(r / 10.5), a = atan(q.y, q.x) / 6.2831853 + 0.5, parts = 6.0 + 6.0 * k, u = a * parts + 0.5 * mod(k, 2.0), arc = abs(fract(u) - 0.5) * 6.2831853 * r / parts;
      float ring = min(fract(r / 10.5), 1.0 - fract(r / 10.5)) * 10.5, side = 3.14159 * r / parts - arc, in_ = edge(max(1.3 - ring, 1.1 - side), px) * step(18.5, r);
      vec3 flowers = bed(floor(u) * 3.0 + k * 2.0) * (0.55 + 0.9 * vnoise(q * 1.9)) ;
      flowers = mix(flowers, vec3(0.06, 0.12, 0.03), smoothstep(0.5, 0.75, vnoise(q * 3.1 + 7.0)) * 0.7);
      albedo = mix(vec3(0.43, 0.375, 0.29) * (0.9 + 0.2 * grain), flowers, in_);
      albedo = mix(albedo, vec3(0.045, 0.095, 0.026), edge(abs(max(1.3 - ring, 1.1 - side)) - 0.32, px) * step(18.5, r));   // a low box hedge round each bed
      clip_ = edge(r - 64.0, 0.4);
    } else {
      // the bowl: rows of stone seats in an arc about a stage, steps between them
      float a = atan(q.y, -q.x), row = fract(r / 2.6), seat = edge(max(12.0 - r, r - 44.0), px) * step(abs(a), 1.75), stair = edge(abs(fract(a / 0.4375 + 0.5) - 0.5) * 0.4375 * r - 0.8, px);
      albedo = mix(grass, mix(vec3(0.08, 0.16, 0.04), vec3(0.5, 0.465, 0.4), max(step(0.62, row), stair)), seat);
      albedo = mix(albedo, vec3(0.36, 0.25, 0.15) * (0.85 + 0.3 * hash12(vec2(floor(q.y / 0.3), 1.0))), edge(max(r - 10.5, -q.x - 5.0), px));
      n = normalize(up + (spin * ct + vec3(0.0, st, 0.0)) * 0.3 * seat);
      clip_ = edge(max(r - 45.5, q.x - 13.0), 0.4);
    }
    if (clip_ < 0.5) discard;
    float vis = sunReach(vPos, EDGE), night = dusk(vis, sunUp);
    if (vis > 0.0 && sunUp > 0.0) {
      vec2 w = vec2(dot(uSun, spin), uSun.y);
      float l = max(length(w), 1e-3);
      vis *= landReach(vPlan, 0.4, sunUp / l, w / l, 0.0) * own;
    }
    float lampY = texture2D(uColour, planUv(vPlan)).a;
    vec3 colour = shine(albedo * (0.93 + 0.14 * grain), vPos, n, vis, uGlow * lampY * night);
    ${RING_OUT}
  }
`;

// light: openLight()'s uniforms; maps: the land's textures (for its shadows); tier: 0 low to 2
export function gamesMesh(light, maps, tier) {
  const pos = [], at = [], plan = [], idx = [];
  for (const g of GAMES) {
    if (!(g.type in TYPE)) continue;
    const a = g.a + 1, b = g.b + 1, nx = Math.max(2, Math.ceil(a / 14)), ny = Math.max(1, Math.ceil(b / 24)), o = pos.length / 3, c0 = Math.cos(g.turn), s0 = Math.sin(g.turn);
    const lie = Math.max(0, heightAt(g.s, g.c)) + 0.12;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const x = (2 * i / nx - 1) * a, y = (2 * j / ny - 1) * b, s = g.s + x * c0 - y * s0, c = g.c + x * s0 + y * c0, t = s / RF, r = RF - lie;
      pos.push(r * Math.sin(t), c, r * Math.cos(t));
      at.push(x, y, TYPE[g.type], g.turn);
      plan.push(s, c);
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const p = o + j * (nx + 1) + i, q = p + 1, u = p + nx + 1, v = u + 1; idx.push(p, u, q, q, u, v); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 4));
  g.setAttribute('aPlan', new THREE.Float32BufferAttribute(plan, 2));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { TIER: tier }, side: THREE.DoubleSide,
    uniforms: { ...light, uColour: { value: maps.colour }, uDistance: { value: maps.distance } },
  }));
  m.frustumCulled = false;
  m.name = 'open.games';
  return m;
}
