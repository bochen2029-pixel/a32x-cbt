// The flight deck's plating: steel in strakes and plates, coated, worn by what has gone over it, washed and wet in the open
// Ring; the three pads set in it, ring on ring of ceramic plate about the gratings that take the jets; everything painted on it;
// the lamps sunk in it. It is one mesh and one shader. Every mark and joint is a distance worked out from the metres along the
// deck and across it and filtered to a pixel, so it is as sharp under one's feet as it is from the far end, and nothing lies over
// the plating to fight with it for the depth. Its light: the Sun, let in over the walls (ring-light.js); the deck's own lamps, from
// the maps worked out once (ring-deck-light.js); the floods of each pad, the craft standing in them; the drive's fire; and what the wet of it
// mirrors. MIT.

import * as THREE from 'three';
import { BARS, DECK_ANGLE, FENCE, HALF_C, HALF_S, MAST, MOUTHS, PADS, PAD_R, RF, RIM_N, RIM_R, RING_N, RING_R, ROAD, CROSS, THREAD_STEP, EDGE_STEP, WAY, BAY, barHalf, inRing, mouthShines, mouthTop } from './ring-deck-plan.js';
import { MOST, PAD_MAP } from './ring-deck-light.js';
import { LAMP_LEVELS } from './ring-deck-lamps.js';
import { MIRROR } from './ring-deck-mirror.js';
import { RING_LIGHT } from './ring-light.js';
import { DECK_AIR, DECK_SUN } from './ring-deck-sun.js';

const f = (x) => { const t = Number(x).toFixed(5).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };
const STEP = PADS.length > 1 ? PADS[1] - PADS[0] : 1000, MID = (PADS.length - 1) / 2;

const VERTEX = /* glsl */ `
  ${RING_LIGHT}
  attribute vec2 aAt;          // m along the deck from its middle, and across it
  varying vec3 vPos;
  varying vec2 vAt;
  varying vec4 vAir;           // at low: the air before it, and what falls on it from all round, both slow to change over the deck
  varying vec3 vFill;
  void main() {
    vPos = position;
    vAt = aAt;
  #if TIER == 0
    vFill = fillLight(position, upAt(position));
    vAir = OPEN == 1 ? airLight(position, 0.5) : vec4(0.0, 0.0, 0.0, 1.0);
  #endif
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// The light of the deck's lamps at a place, for whatever stands on it as well as for the plating: ring-deck-built.js uses it too.
export const DECK_LIGHT = /* glsl */ `
  uniform sampler2D uLit;      // all the lamps that burn the same all night; a: how open to the sky
  uniform sampler2D uMast;     // one mast's pool over a pad
  uniform vec4 uSway;
  uniform vec3 uCraft;         // the craft: its middle, its nose, its right wing
  uniform vec3 uNose;
  uniform vec3 uWing;
  vec4 litAt(vec2 sc) { vec4 t = texture2D(uLit, vec2(sc.x * ${f(0.5 / HALF_S)} + 0.5, sc.y * ${f(0.5 / HALF_C)} + 0.5)); return vec4(t.rgb * t.rgb * ${f(MOST)}, t.a); }
  float mastAt(vec2 q) { float t = textureLod(uMast, q * ${f(0.5 / PAD_MAP)} + 0.5, 0.0).r; return t * t * ${f(MOST)}; }
  float nearestPad(float s) { return clamp(floor(s / ${f(STEP)} + ${f(MID + 0.5)}), 0.0, ${f(PADS.length - 1)}); }
  float padLevel(float k) { return k < 0.5 ? uPad.x : k < 1.5 ? uPad.y : uPad.z; }
  // How much of a light at o reaches p past the craft: the way from p to it, crossed with the plane of the craft's wings, in the craft's own plan.
  float pastCraft(vec3 p, vec3 o, float size) {
    vec3 d = o - p, roof = cross(uWing, uNose), m = uCraft - p;
    float l = length(d), k = dot(d, roof);
    if (abs(k) < 1e-3 * l) return 1.0;
    float t = dot(m, roof) / k;
    if (t <= 0.0 || t >= 1.0) return 1.0;
    vec3 q = p + t * d - uCraft;
    if (dot(q, q) > 700.0) return 1.0;
    float x = dot(q, uNose), y = abs(dot(q, uWing)), soft = 0.12 + size * t / (1.0 - t);
    // its plan: a slim body, a delta behind it, two bells
    float body = min(1.25 - y + 0.55 * smoothstep(-6.0, 2.0, x) * 0.5, min(x + 17.4, 0.32 * (17.0 - x) + 0.2)), wing = min(min(0.62 * (3.6 - x) + 1.2 - y, x + 13.6 + 0.18 * y), 9.0 - y);
    return 1.0 - 0.94 * smoothstep(-soft, soft, max(body, wing));
  }
  // The way from p, on the plating or a little over it, to what stands ds along the deck from it, dc across and h over the floor. The floor rises as
  // it goes: by ds squared over twice its radius. (No sine or cosine of a place at 5 km: a card owes those to 1 part in 2,048 only.)
  vec3 wayTo(vec3 p, vec3 up, float ds, float dc, float h) { return vec3(-up.z, 0.0, up.x) * ds * (1.0 - h / RF) + vec3(0.0, dc, 0.0) + up * (h - (RF - length(p.xz)) + ds * ds / (2.0 * RF)); }
  // The four floods of the nearest pad on level plating at p, q metres from the pad's middle: each its own pool, its own shadow of the craft, its own sway.
  float floods(vec3 p, vec2 q, float k) {
    float level = padLevel(k), v = 0.0;
    if (abs(q.x) > ${f(PAD_MAP)} || abs(q.y) > ${f(PAD_MAP)}) return 0.0;
  #if TIER == 0
    return level * mastAt(q);                          // at low the map holds the four together (bakeMast)
  #else
    for (int i = 0; i < 4; i++) {
      vec2 g = vec2(i < 2 ? 1.0 : -1.0, i == 0 || i == 2 ? 1.0 : -1.0);
      vec2 w = i == 0 || i == 3 ? uSway.xy : uSway.zw;
      float m = mastAt((q + w) * g);
      if (m > 0.004) {
        m *= pastCraft(p, p + wayTo(p, upAt(p), g.x * ${f(MAST.headAlong)} - w.x - q.x, g.y * ${f(MAST.headAcross)} - w.y - q.y, ${f(MAST.tall - 0.7)}), 0.035);
      }
      v += m;
    }
    return level * v;
  #endif
  }
`;

// The hangars' mouths as the wet deck mirrors them: how each bay shines, and how far up it is open.
const MOUTH_GLSL = (side) => { const list = MOUTHS.filter((m) => m.side === side); return `float mouth${side > 0 ? 'A' : 'B'}(float i, out float top) { top = 0.0; ${list.map((m, i) => `if (i < ${i + 0.5}) { top = ${f(mouthTop(m))}; return ${f(mouthShines(m))}; }`).join(' ')} return 0.0; }`; };

// The plating itself: its colour, how rough, how wet, how it leans, at sc with a pixel px by py m. Of the deck's place alone, so that at low it
// can be painted once into a texture (bakePlates).
const SURFACE = /* glsl */ `
    // ---- the plates: strakes 4 m wide along the deck, 12 m to a plate, each strake's joints set off from its neighbour's
    float strake = floor(c / 4.0), shift = 12.0 * hash12(vec2(strake, 3.0)), col = floor((s + shift) / 12.0);
    vec2 id = vec2(col, strake), in_ = vec2(cell(s + shift, 12.0), cell(c, 4.0));
    tone = hash12(id + 17.0);
    float tone2 = hash12(id * 1.7 + 5.0), tone3 = hash12(id + 91.0);
    float worn = 0.6 * vnoise(vec2(s * 0.011, c * 0.045)) + 0.4 * vnoise(vec2(s * 0.06, c * 0.19) + 7.0);
  #if TIER > 0
    float blot = vnoise(sc * 0.31 + 3.0);
  #else
    float blot = mid > 0.0 ? mix(0.5, vnoise(sc * 0.31 + 3.0), mid) : 0.5;
  #endif
    float lot = hash12(vec2(floor(s / 48.0), floor((c + 20.0) / 40.0)) + 61.0);                                  // each stretch between the great joints was laid and coated at one time
    albedo = vec3(0.112, 0.118, 0.126) * (0.62 + 0.72 * worn) * (0.88 + 0.24 * lot) * (1.0 + 0.1 * (tone - 0.5) * (0.25 + 0.75 * mid));
  #if TIER > 0
    albedo *= mix(vec3(1.0), vec3(1.07, 0.99, 0.9), smoothstep(0.55, 0.9, vnoise(sc * 0.047 + 50.0)));          // a little rust in it
  #endif
    rough = 0.62 + 0.12 * (tone2 - 0.5) - 0.1 * worn;
    tilt = (vec2(tone, tone2) - 0.5) * 0.007;                                                              // no plate lies quite level
    // a plate laid new here and there, and one worn to the steel
    float fresh = step(0.985, tone3), bare = step(tone3, 0.012);
    albedo = mix(albedo, albedo * 0.7, fresh * 0.8);
    albedo = mix(albedo, vec3(0.24, 0.245, 0.25) * (0.8 + 0.4 * blot), bare * 0.55);
    rough = mix(rough, 0.42, bare);
    metal = bare * 0.4;
    // welds between plates, ground flat; and every 48 m by 40 a joint that lets the deck stretch: a dark seal between two steel lips
    float weld = max(lineAt(s + shift, 12.0, 0.045, px), lineAt(c, 4.0, 0.045, py));
    float scar = max(lineAt(s + shift, 12.0, 0.11, px), lineAt(c, 4.0, 0.11, py));
    albedo *= 1.0 + 0.16 * scar * (0.6 + 0.8 * blot);
    albedo *= 1.0 - 0.42 * weld;
    float js = abs(cell(s, 48.0)), jc = abs(cell(c + 20.0, 40.0)), joint = max(mix(edge(js - 0.09, px), 0.004, smoothstep(12.0, 48.0, px)), mix(edge(jc - 0.09, py), 0.005, smoothstep(12.0, 40.0, py)));
    float lip = max(edge(abs(js - 0.2) - 0.1, px), edge(abs(jc - 0.2) - 0.1, py)) * (1.0 - smoothstep(3.0, 14.0, p1));
    albedo = mix(albedo, vec3(0.2, 0.2, 0.2), lip * 0.7);
    rough = mix(rough, 0.36, lip * 0.7);
    albedo = mix(albedo, vec3(0.012), joint);

    // where wheels have gone and jets have been: long rubs along the way and to the hangars; soot
    float rub = abs(c) < 34.0 ? smoothstep(0.55, 0.8, vnoise(vec2(s * 0.016, c * 0.85 + 11.0))) * (1.0 - smoothstep(14.0, 34.0, abs(c))) : 0.0;
    albedo *= 1.0 - 0.34 * rub;
    rough -= 0.08 * rub;

    // ---- soot, thrown out from the pads
    float rays = r < 90.0 ? vnoise(vec2(ang * 9.0, r * 0.05)) * vnoise(vec2(ang * 31.0, r * 0.11)) * 2.0 : 0.0;
    float soot = 0.55 * exp(-(r - 25.0) * (r - 25.0) / 289.0) * rays + 0.18 * exp(-r * r / 1800.0);                 // thrown out over the rim in rays
    vec2 jet = vec2(abs(q.x) - 17.6, q.y);
    if (r < 60.0) soot = max(soot, 1.05 * exp(-dot(jet, jet) / 70.0) * (0.6 + 0.6 * vnoise(q * 0.8)));

    // ---- wet: where it has been hosed about the pads and along the way, gathered in the hollows of the plates
    if (uWet > 0.0) {
    #if TIER > 0
      float field = 0.52 * vnoise(sc * 0.021 + 31.0) + 0.3 * vnoise(sc * 0.083 + 5.0) + 0.18 * vnoise(sc * 0.37);
    #else
      float field = 0.6 * vnoise(sc * 0.021 + 31.0) + 0.22 * blot + 0.18 * worn;
    #endif
      field += 0.13 * exp(-(r - 42.0) * (r - 42.0) / 576.0) + 0.035 * (1.0 - smoothstep(24.0, 60.0, abs(c))) - 0.1 + 0.02 * dot(in_ / vec2(6.0, 2.0), sign(tilt)) + 0.04 * scar;
      float washed = max(1.0 - smoothstep(44.0, 105.0, r), 0.75 * (1.0 - smoothstep(18.0, 40.0, a)));             // hosed down about the pads and along the way in, where the jets have been: a film over all of it, but for the pads' middles, which they dry
      wetness = max(smoothstep(0.42, 0.7, field), washed * (0.4 + 0.45 * blot)) * uWet * smoothstep(6.0, 13.0, r);
      pool = smoothstep(0.575, 0.69, field + 0.05 * washed) * uWet * smoothstep(${f(RIM_R + 1.4)}, ${f(RIM_R + 5)}, r);
    }

    if (r < ${f(RIM_R + 2.0)}) {
      // the pad: three rings of ceramic plate, pale and scorched, about a hub of steel; a steel rim with the lamps in it; a drain round that
      float ring = r < 5.6 ? 0.0 : r < 11.6 ? 1.0 : r < 18.2 ? 2.0 : 3.0, n = ring < 0.5 ? 6.0 : ring < 1.5 ? 12.0 : ring < 2.5 ? 18.0 : 24.0;
      float turn = (ang / 6.2831853 + 0.5) * n + 0.5 * mod(ring, 2.0), who = hash12(vec2(floor(turn) + 40.0 * k, ring + 3.0)), who2 = hash12(vec2(floor(turn) + 77.0, ring + 9.0 * k));
      float gap = min(min(abs(r - 5.6), abs(r - 11.6)), abs(r - 18.2)), cut = min(gap, abs(fract(turn) - 0.5 + (fract(turn) < 0.5 ? 0.5 : -0.5)) * 6.2831853 * r / n);
      vec3 plate = mix(vec3(0.24, 0.23, 0.212), vec3(0.165, 0.163, 0.158), who) * (0.86 + 0.28 * blot);
      plate *= 1.0 - 0.55 * edge(cut - 0.035, p1) - 0.12 * edge(cut - 0.2, p1);
      // each plate is held down by four bolts, and close to is crazed with fine cracks
      if (near1 > 0.0) {
        vec2 u = vec2((fract(turn) - 0.5) * 6.2831853 * r / n, cell(r + 0.4, 1.2));
        plate *= 1.0 - 0.18 * near1 * smoothstep(0.72, 0.9, vnoise(q * 2.3) * 0.6 + vnoise(q * 7.1) * 0.4 + 0.1);
        plate *= 1.0 + 0.25 * fine * (vnoise(q * 34.0) - 0.5);
        relief += near1 * edge(cut - 0.035, p1) * -0.02;
      }
      float on = edge(r - ${f(PAD_R - 0.02)}, p1);
      albedo = mix(albedo, plate, on);
      rough = mix(rough, 0.5 + 0.16 * who2, on);
      metal *= 1.0 - on;
      tilt = mix(tilt, (vec2(who, who2) - 0.5) * 0.004, on);
      // the hub: a steel disc, brushed round
      float hub = edge(r - 2.1, p1);
      albedo = mix(albedo, vec3(0.3, 0.3, 0.295) * (0.8 + 0.3 * vnoise(vec2(r * 9.0, ang * 2.0))), hub);
      metal = mix(metal, 0.8, hub);
      rough = mix(rough, 0.36, hub);
      // the rim and the drain outside it
      float rim = edge(abs(r - ${f(RIM_R)}) - 0.62, p1), drain = edge(abs(r - ${f(RIM_R + 1.05)}) - 0.2, p1);
      albedo = mix(albedo, vec3(0.24, 0.245, 0.25) * (0.75 + 0.35 * blot), rim);
      metal = mix(metal, 0.7, rim);
      rough = mix(rough, 0.4, rim);
      albedo = mix(albedo, vec3(0.05), drain * mix(0.75, 1.0 - 0.7 * step(0.6, fract(ang * 160.0)), near1));
    }
    albedo *= 1.0 - 0.7 * clamp(soot, 0.0, 1.0);
    rough = mix(rough, 0.8, 0.5 * clamp(soot, 0.0, 1.0));

    // ---- paint: laid on in one coat, chipped at the joints, thin where wheels have crossed it, dulled by soot
    float white = 0.0, yellow = 0.0, black = 0.0;
    white = edge(abs(a - ${f(WAY)}) - 0.3, py) * step(abs(s), 738.0);                                            // the way's edges
    white = max(white, edge(max(abs(cell(s + 7.5, 30.0)) - 6.0, a - 0.45), p1) * step(108.0, max(r, 108.0 * step(q.x, 0.0) * step(33.0, r))) * step(-726.0, s) * step(s, 680.0));   // its middle, dashed
    if (s > 680.0 && a < 30.0) {                                                                                 // the threshold: bars along the way over the deck's end, and a line across after them: the first of the deck a craft comes over
      white = max(white, edge(abs(s - 711.0) - 16.0, px) * edge(a - 27.6, py) * mix(edge(abs(cell(c, 5.0)) - 1.25, py), 0.5, smoothstep(1.2, 4.0, py)));
      white = max(white, edge(max(abs(s - 687.0) - 0.9, a - 29.0), p1));
    }
    // before each pad, on the side a landing comes from: its number, 34 m long to be read from low down, and chevrons that point to it
    if (q.x > 34.0 && q.x < 128.0 && a < 22.0) {
      vec2 u = vec2(-q.y / 8.4, -(q.x - 109.0) / 15.0);
      float d = numeral(u, k);
      vec2 g = vec2(length(vec2(dFdx(u.x), dFdy(u.x))), length(vec2(dFdx(u.y), dFdy(u.y))));
      white = max(white, edge(d - 0.135, max(g.x, g.y)));
      float x = q.x - 36.0 - a * 0.9;                                                                             // three chevrons
      yellow = max(yellow, edge(max(abs(cell(x, 14.0)) - 1.5, max(a - 13.0, max(-x, x - 42.0))), p1));
    }
    // the taxi ways: from each pad to the hangars on both sides; the road and its crossings; the ways across
    yellow = max(yellow, edge(abs(q.x) - 0.17, px) * step(33.0, a) * step(a, 446.0));
    yellow = max(yellow, edge(abs(abs(q.x) - 11.5) - 0.12, px) * step(${f(WAY + 4)}, a) * step(a, 446.0) * step(fract(a / 6.0), 0.5) * 0.9);
    float road = a - ${f(ROAD.c)}, onRoad = edge(abs(road) - ${f(ROAD.half)}, py);
    white = max(white, edge(abs(abs(road) - ${f(ROAD.half - 0.25)}) - 0.12, py) * (1.0 - step(abs(q.x), 13.0)));
    white = max(white, edge(max(abs(road) - 0.1, abs(cell(s, 12.0)) - 2.0), p1) * (1.0 - step(abs(q.x), 14.0)));
    white = max(white, onRoad * edge(abs(abs(q.x) - 9.0) - 1.7, px) * step(fract(c / 1.2), 0.5));                    // stripes where the taxi way crosses it
    ${CROSS.map((x) => `white = max(white, edge(abs(abs(s - ${f(x)}) - 4.0) - 0.12, px) * step(${f(ROAD.c + ROAD.half)}, a) * step(a, 440.0));`).join('\n    ')}
    albedo *= 1.0 - 0.16 * onRoad;
    // before the hangars: the line no one crosses while a craft moves, and each bay's number of bars
    float apron = a - 440.0;
    yellow = max(yellow, edge(abs(apron) - 0.35, py));
    black = max(black, 0.0);
    white = max(white, edge(max(abs(cell(s, ${f(BAY)})) - 0.2, abs(apron - 27.0) - 18.0), p1));
    // stripes of warning along the deck's ends
    float end = abs(s) - 744.0;
    if (abs(end) < 4.0) { float w = edge(abs(end) - 2.6, px), t = step(0.5, fract((c + s) / 6.0)); yellow = max(yellow, w * t); black = max(black, w * (1.0 - t)); }
    // the pad's own marks
    if (r < 26.0) {
      white = max(white, edge(abs(r - 23.6) - 0.42, p1));
      yellow = max(yellow, edge(abs(r - 5.0) - 0.28, p1) * step(0.12, abs(fract(ang / 1.5708) - 0.5)));                // where the crew means to put its middle: 5 m, the good landing's
      white = max(white, edge(max(abs(q.y) - 0.32, abs(abs(q.x) - 9.2) - 2.6), p1));
      white = max(white, edge(max(abs(q.x) - 0.32, abs(a - 8.0) - 1.9), p1));
      vec2 u = vec2(-q.y * side, -q.x * 1.0) ;                                                                    // the number again to each side, upright to a craft that comes along the deck
      u = vec2(-(q.y - side * 15.6), -q.x) / 3.1;
      white = max(white, edge(numeral(u, k) - 0.15, p1 / 3.1));
      float slot = boxAt(vec2(abs(q.x) - 17.6, q.y), vec2(4.7, 4.3) - 0.8) - 0.8;                                  // a line about each grating
      yellow = max(yellow, edge(abs(slot - 0.75) - 0.12, p1));
    }
    if (white + yellow + black > 0.0) {
      float chip = smoothstep(0.62, 0.8, 0.55 * vnoise(sc * 1.7 + 2.0) + 0.3 * vnoise(sc * 6.3) + 0.2 * worn + 0.12 * scar), coat = 1.0 - (0.75 * chip + 0.35 * rub) * (0.5 + 0.5 * near1);
      white *= coat; yellow *= coat; black *= coat;
    }
    vec3 dirt = vec3(1.0 - 0.5 * clamp(soot, 0.0, 1.0)) * (0.82 + 0.25 * blot);
    albedo = mix(albedo, vec3(0.02, 0.021, 0.023), black);
    albedo = mix(albedo, vec3(0.6, 0.6, 0.57) * dirt, white);
    albedo = mix(albedo, vec3(0.62, 0.37, 0.035) * dirt, yellow);
    paint = max(white, max(yellow, black));
    rough = mix(rough, 0.5, paint);
    metal *= 1.0 - paint;

    // ---- the gratings, where the jets strike: bars across a shaft that takes the blast away under the deck
    float grate = r < 27.0 ? boxAt(vec2(abs(q.x) - 17.6, q.y), vec2(4.7, 4.3) - 0.8) - 0.8 : 9.0;
    if (grate < 0.6) {
      float in2 = edge(grate, p1), frame_ = edge(abs(grate) - 0.22, p1), bar = lineAt(q.x, 0.5, 0.11, px), rib = lineAt(q.y, 1.45, 0.07, py);
      float solid = max(bar, rib);
      float deep = clamp(1.0 - 3.2 * dot(v, up), 0.0, 1.0);                                                        // looked along, the bars hide the shaft
      vec3 steel = vec3(0.115, 0.11, 0.106) * (0.7 + 0.5 * blot);
      albedo = mix(albedo, mix(vec3(0.012), steel, mix(solid, 1.0, 0.75 * deep)), in2);
      albedo = mix(albedo, vec3(0.17, 0.167, 0.163), frame_);
      metal = mix(metal, 0.2, max(in2, frame_));
      rough = mix(rough, 0.62, max(in2, frame_));
      wetness *= 1.0 - in2; pool *= 1.0 - in2;
      // it glows for a while after a craft has stood over it, bright in the middle, the shaft brighter than its bars
      float hot = (q.x > 0.0 ? uHot.x : uHot.y) * (abs(k - uYours.x) < 0.5 ? 1.0 : 0.0), t = hot * (1.15 - 0.055 * dot(vec2(abs(q.x) - 17.6, q.y), vec2(abs(q.x) - 17.6, q.y))) * (0.82 + 0.3 * vnoise(q * 1.3));
      t = clamp(t * mix(1.0, 0.72, solid), 0.0, 1.0);
      emit += in2 * (vec3(1.0, 0.16, 0.02) * 2.4 * t * t + vec3(1.0, 0.55, 0.14) * 3.0 * t * t * t * t * t);
    }

    // ---- close to: the lashing points, the grit of the coating, scratches
    if (near1 > 0.0) {
      vec2 t = vec2(cell(s, 4.0), cell(c + 2.0, 4.0));
      if (r > ${f(RIM_R + 2.0)}) {
        float d = length(t), cup = edge(d - 0.13, p1), lip2 = edge(abs(d - 0.155) - 0.028, p1), pin = edge(abs(dot(t, vec2(0.7071, 0.7071))) - 0.024, p1) * cup;
        albedo = mix(albedo, vec3(0.02), cup * near1);
        albedo = mix(albedo, vec3(0.3, 0.3, 0.29), max(lip2, pin) * near1);
        metal = mix(metal, 0.7, max(lip2, pin) * near1);
        rough = mix(rough, 0.35, max(lip2, pin) * near1);
      }
      float grit = vnoise(sc * 23.0), grit2 = fine > 0.0 ? vnoise(sc * 95.0) : 0.5;
      float rubbed = 1.0 - 0.8 * max(paint * 0.5, max(pool, 0.8 * wetness));
      albedo *= 1.0 + near1 * rubbed * (0.34 * (grit - 0.5) + 0.5 * fine * (grit2 - 0.5));
    #if TIER > 0
      vec2 e = vec2(0.02, 0.0);
      lean += near1 * rubbed * 0.2 * (1.0 - smoothstep(0.004, 0.035, p1)) * vec2(vnoise((sc + e.xy) * 23.0) - grit, vnoise((sc + e.yx) * 23.0) - grit);
      float scratch = smoothstep(0.9, 0.97, vnoise(vec2(s * 0.7 + c * 0.3, c * 19.0 - s * 1.1)));
      albedo *= 1.0 + 0.35 * scratch * near1 * (1.0 - pool);
    #endif
    }

    // ---- wet: darker, smoother; in the pools level and still
    albedo *= 1.0 - (0.42 + 0.26 * step(r, 26.0)) * wetness * (1.0 - 0.5 * paint) * (1.0 - 0.8 * smoothstep(0.06, 0.6, p1));              // from the air a wet deck is a sheen, not a stain
    rough = mix(rough, mix(0.22, 0.13, tone), smoothstep(0.05, 0.6, wetness));
    rough = mix(rough, mix(0.05, 0.16, smoothstep(0.15, 1.2, p1)), pool);
    metal *= 1.0 - 0.7 * wetness;
`;

const HEAD = /* glsl */ `
  ${RING_LIGHT}
  ${DECK_SUN}
  ${LAMP_LEVELS}
  ${DECK_LIGHT}
  ${MOUTH_GLSL(1)}
  ${MOUTH_GLSL(-1)}
  #ifdef MIRROR
  #define FLOOD_GLINT 260.0    // m2: the heads themselves are in the mirror
  #else
  #define FLOOD_GLINT 620.0
  #endif
  uniform float uWet;          // 1 where the deck is washed: in the open Ring; a vacuum holds no water
  uniform float uFoot;         // 1 while the walk lays the Sun's shadow of the craft itself
  uniform vec4 uFire[3];       // the drive's fire, as lights: where, and how large
  uniform vec3 uFireLight[3];
  uniform sampler2D uPlates;   // at low: the plating as bakePlates paints it: its colour's root, how wet
  uniform vec2 uHot;           // how hot each of the pads' two gratings is, 0 to 1: spinward, antispinward
  varying vec3 vPos;
  varying vec2 vAt;
  varying vec4 vAir;
  varying vec3 vFill;

  float edge(float d, float px) { return 1.0 - smoothstep(-0.75 * px, 0.75 * px, d); }                         // 1 inside, d metres to an edge
  float cell(float x, float w) { return (fract(x / w) - 0.5) * w; }                                             // metres from the middle of its bay
  float lineAt(float x, float period, float w, float px) {                                                      // a line's share of a pixel, faded to its mean
    float d = abs(cell(x + 0.5 * period, period));
    return mix(edge(d - w, px), min(1.0, 2.0 * w / period), smoothstep(period * 0.3, period, px));
  }
  float seg(vec2 p, vec2 a, vec2 b) { vec2 e = b - a, d = p - a; return length(d - e * clamp(dot(d, e) / dot(e, e), 0.0, 1.0)); }
  float boxAt(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
  // A numeral, 1 to 3, of this deck's own cut: straight strokes and clipped corners, twice as tall as wide (y from -1 to 1), the distance to its middle line.
  float numeral(vec2 p, float k) {
    if (k < 0.5) return min(seg(p, vec2(0.06, -1.0), vec2(0.06, 1.0)), seg(p, vec2(0.06, 1.0), vec2(-0.32, 0.62)));
    if (k < 1.5) return min(min(seg(p, vec2(-0.46, 0.62), vec2(-0.2, 1.0)), seg(p, vec2(-0.2, 1.0), vec2(0.2, 1.0))), min(min(seg(p, vec2(0.2, 1.0), vec2(0.46, 0.66)), seg(p, vec2(0.46, 0.66), vec2(0.46, 0.3))), min(seg(p, vec2(0.46, 0.3), vec2(-0.46, -1.0)), seg(p, vec2(-0.46, -1.0), vec2(0.5, -1.0)))));
    return min(min(seg(p, vec2(-0.44, 1.0), vec2(0.44, 1.0)), seg(p, vec2(0.44, 1.0), vec2(0.0, 0.22))), min(min(seg(p, vec2(0.0, 0.22), vec2(0.2, 0.22)), seg(p, vec2(0.2, 0.22), vec2(0.46, -0.08))), min(min(seg(p, vec2(0.46, -0.08), vec2(0.46, -0.66)), seg(p, vec2(0.46, -0.66), vec2(0.2, -1.0))), min(seg(p, vec2(0.2, -1.0), vec2(-0.2, -1.0)), seg(p, vec2(-0.2, -1.0), vec2(-0.46, -0.7))))));
  }

  #if OPEN == 0
  // What the roofed Ring's side walls shine with at (s, h) by night, in three bands of windows, some stretches of them lit (ring-deck-walls.js)
  float bandGlow(float s, float h) {
    float y = (h - 66.0) / 74.0, g = floor(clamp(y, 0.0, 2.0)), u = y - g;
    return (0.06 + 0.4 * smoothstep(0.5, 0.64, vnoise(vec2(floor(s / 21.8166) * 0.19 + g * 17.0, g * 3.1)))) * smoothstep(-0.08, 0.1, u) * (1.0 - smoothstep(0.7, 0.92, u));
  }
  #endif
  // How the facets of a rough surface lean: most as a film of water over steel has them, close about its own lie (a bell of slopes), and a tenth with the long tail of
  // bare rough steel. All of it with that tail would lay a grey veil over the wet deck round every lamp in it.
  float facets(float nh, float a) {
    float a2 = a * a, n2 = max(nh * nh, 1e-4), d = n2 * (a2 - 1.0) + 1.0;
    return 0.9 * exp(max(-(1.0 - n2) / (n2 * a2), -60.0)) / (3.14159 * a2 * n2 * n2) + 0.1 * a2 / (3.14159 * d * d);
  }
  // What a rough surface gives back of a light of strength v (as a white wall square to it would show it), from the way l.
  vec3 glint(vec3 n, vec3 v, vec3 l, float a, vec3 f0) {
    float nl = dot(n, l), nv = max(dot(n, v), 0.02);
    if (nl <= 0.0) return vec3(0.0);
    vec3 h = normalize(l + v);
    float k = 0.5 * a, vis = 0.25 / ((nl * (1.0 - k) + k) * (nv * (1.0 - k) + k));
    return (f0 + (1.0 - f0) * graze(max(dot(l, h), 0.0))) * (3.14159 * nl * min(facets(max(dot(n, h), 0.0), a), 4.0e3) * vis);
  }

`;

const FRAGMENT = /* glsl */ `
  ${HEAD}
  ${MIRROR}
  void main() {
    vec2 sc = vAt;
    float s = sc.x, c = sc.y, px = max(fwidth(s), 1e-4), py = max(fwidth(c), 1e-4), p1 = max(px, py);
    vec3 up = upAt(vPos), spin = vec3(-up.z, 0.0, up.x), v = uEye - vPos;
    float far = length(v);
    v /= far;
    float vis = uDay > 0.5 ? deckReach(vPos) : 0.0, sunUp = dot(up, uSun), night = deckDusk(sunUp);
    if (vis > 0.0 && sunUp > 0.0) vis *= mix(pastCraft(vPos, vPos + uSun * 6000.0, 0.0047 * 6000.0), 1.0, uFoot) * deckShade(vPos);
    float fine = 1.0 - smoothstep(0.006, 0.05, p1), near1 = 1.0 - smoothstep(0.04, 0.3, p1), mid = 1.0 - smoothstep(0.4, 2.2, p1);

    // the nearest pad, and where this is from its middle
    float k = nearestPad(s), side = c < 0.0 ? -1.0 : 1.0, a = abs(c);
    vec2 q = vec2(s - padS(k), c);
    float r = length(q), ang = atan(q.y, q.x);
    vec3 albedo, emit = vec3(0.0);
    float rough, metal = 0.0, tone = 0.5, wetness = 0.0, pool = 0.0, relief = 0.0, paint = 0.0;
    vec2 tilt = vec2(0.0), lean = vec2(0.0);
  #if TIER == 0 && !defined(BAKE)
    if (p1 > 0.22) {                                                                                              // from the air, at low: the plating painted once (bakePlates)
      vec4 kept = texture2D(uPlates, vec2(s * ${f(0.5 / HALF_S)} + 0.5, c * ${f(0.5 / HALF_C)} + 0.5));
      albedo = kept.rgb * kept.rgb;
      wetness = kept.a;
      rough = mix(0.6, 0.28, wetness);
    } else {
  #endif
    ${SURFACE}
  #if TIER == 0 && !defined(BAKE)
    }
  #endif
  #if TIER > 0
    vec2 wave = (vec2(vnoise(sc * 0.4 + 4.0), vnoise(sc * 0.4 + 19.0)) - 0.5) * 0.011 * (0.4 + 0.6 * mid);
  #else
    vec2 wave = vec2(0.0);
  #endif
    lean = (lean + tilt + wave * (1.0 - 0.6 * wetness)) * (1.0 - pool);
  #if TIER > 0
    if (pool > 0.0) lean += pool * 0.0016 * (vec2(vnoise(sc * 0.7 + uTime * 0.5), vnoise(sc * 0.7 + 40.0 - uTime * 0.45)) - 0.5);
  #endif
    vec3 n = normalize(up + spin * lean.x + vec3(0.0, lean.y, 0.0));

    // ---- its light
    vec4 lit = litAt(sc);
    float open_ = lit.a, flood = floods(vPos, q, k);
    vec3 lamps = lit.rgb * night;
  #if TIER == 0
    vec3 amb = vFill * open_;
  #else
    vec3 amb = fillLight(vPos, n) * open_;
  #endif
    // the lamps sunk in it, each a lens in a steel cup and the light about it
    vec3 round_ = vec3(0.0);
    {
      float t, d;
      if (abs(r - ${f(RIM_R)}) < 5.0) {
        t = (ang / 6.2831853) * ${f(RIM_N)};
        float j = floor(t), aa = (j + 0.5) / ${f(RIM_N)} * 6.2831853;
        d = length(q - ${f(RIM_R)} * vec2(cos(aa), sin(aa)));
        vec3 L = lampLevel(0.0, k, 0.0);
        round_ += L * (0.5 / (0.12 + d * d) * exp(-d * 0.5));
        float lens = edge(d - 0.16, p1);
        emit += L * 9.0 * lens; albedo = mix(albedo, vec3(0.02), edge(d - 0.2, p1) * (1.0 - lens));
        // from further than a lamp's own width, their light runs together in a ring
        round_ += L * 0.55 * smoothstep(0.2, 1.2, p1) * exp(-abs(r - ${f(RIM_R)}) * 0.7);
      }
      if (abs(r - ${f(RING_R)}) < 3.0) {
        t = floor((ang / 6.2831853) * ${f(RING_N)} + 0.5) / ${f(RING_N)} * 6.2831853;
        d = length(q - ${f(RING_R)} * vec2(cos(t), sin(t)));
        vec3 L = lampLevel(1.0, k, 0.0);
        round_ += L * (0.4 / (0.12 + d * d) * exp(-d * 0.6));
        emit += L * 9.0 * edge(d - 0.11, p1);
      }
      if (a < 9.0 && r > 33.0) {
        t = (floor((s + ${f(HALF_S)}) / ${f(THREAD_STEP)} + 0.5)) * ${f(THREAD_STEP)} - ${f(HALF_S)};
        d = length(vec2(s - t, c));
        vec3 L = lampLevel(2.0, k, t);
        round_ += L * (0.7 / (0.14 + d * d) * exp(-d * 0.35));
        emit += L * 8.0 * edge(d - 0.13, p1);
      }
      if (abs(a - ${f(WAY)}) < 5.0) {
        t = (floor((s + ${f(HALF_S - 10)}) / ${f(EDGE_STEP)} + 0.5)) * ${f(EDGE_STEP)} - ${f(HALF_S - 10)};
        d = length(vec2(s - t, a - ${f(WAY)}));
        round_ += LAMP_BLUE * (0.75 / (0.14 + d * d) * exp(-d * 0.45));
        emit += LAMP_BLUE * 9.0 * edge(d - 0.13, p1);
      }
      ${BARS.map((d) => `if (abs(q.x - ${f(d)}) < 4.0 && a < 26.0) { float h = ${f(barHalf(d))}; d = min(length(vec2(q.x - ${f(d)}, a - h)), length(vec2(q.x - ${f(d)}, a - 0.75 * h))); vec3 L = lampLevel(3.0, k, ${f(d)}); round_ += L * (0.6 / (0.14 + d * d) * exp(-d * 0.45)); emit += L * 8.0 * edge(d - 0.13, p1); }`).join('\n      ')}
      if (abs(q.x) < 4.0 && a > 46.0 && a < 434.0 && abs(a - ${f(ROAD.c)}) > ${f(ROAD.half + 1)}) {
        t = floor((a - 48.0) / 12.0 + 0.5) * 12.0 + 48.0;
        d = length(vec2(q.x, a - t));
        vec3 L = lampLevel(6.0, k, t);
        round_ += L * (0.4 / (0.12 + d * d) * exp(-d * 0.6));
        emit += L * 8.0 * edge(d - 0.1, p1);
      }
    }
    round_ *= mix(0.12, 1.0, night) * 0.55;

    // the drive's fire over it: white under the jets, racing out over the plates
    vec3 fire = vec3(0.0);
    float a2 = max(rough * rough, 0.0025);
    vec3 f0 = mix(vec3(0.04), albedo * 1.8 + 0.12, metal), shineOut = vec3(0.0);
    for (int i = 0; i < 3; i++) {
      vec3 d = uFire[i].xyz - vPos;
      float l2 = dot(d, d);
      if (uFireLight[i].b > 0.0 && l2 < 160000.0) {
        vec3 l = d / sqrt(l2), e = uFireLight[i] / (l2 + uFire[i].w * uFire[i].w);
        float cut = 1.0 - smoothstep(60000.0, 160000.0, l2);
        fire += e * max(dot(n, l), 0.0) * cut;
      #if TIER > 0
        shineOut += e * cut * glint(n, v, l, clamp(a2 + 0.5 * uFire[i].w / sqrt(l2), 0.0, 1.0), f0);
      #endif
      }
    }

    vec3 colour = albedo * (1.0 - 0.6 * metal) * (uSunLight * max(dot(n, uSun), 0.0) * vis + amb + lamps + LAMP_FLOOD * flood * night + round_ + fire);

    // ---- what it mirrors: the Sun, the floods, the walls with their windows and their open hangars
    if (vis > 0.0) shineOut += uSunLight * vis * min(glint(n, v, uSun, max(a2 * 0.5, 0.006), f0) * 0.06, vec3(5.0));   // held down (chosen): as it is, it would be a white hole in the picture
  #if TIER > 0
    if (night > 0.02) {
      float kn = k;
      for (int i = 0; i < 4; i++) {                                                                                 // the nearest pad's four
        vec2 g = vec2(i < 2 ? 1.0 : -1.0, i == 0 || i == 2 ? 1.0 : -1.0);
        vec3 d = wayTo(vPos, up, g.x * ${f(MAST.headAlong)} - q.x, g.y * ${f(MAST.headAcross)} - q.y, ${f(MAST.tall - 0.7)});
        float l2 = dot(d, d);
        shineOut += LAMP_FLOOD * night * padLevel(kn) * (FLOOD_GLINT / l2) * (1.0 - smoothstep(20000.0, 60000.0, l2)) * glint(n, v, d / sqrt(l2), clamp(a2 + 0.6 / sqrt(l2), 0.0, 1.0), f0);
      }
      float ps = floor(s / 40.0 + 0.5) * 40.0;                                                                       // and the two nearest lamps of the road
      for (int i = 0; i < 2; i++) {
        vec3 d = wayTo(vPos, up, ps + (i == 0 ? 0.0 : (s > ps ? 40.0 : -40.0)) - s, side * 84.6 - c, 7.4);
        float l2 = dot(d, d);
        shineOut += vec3(1.0, 0.62, 0.3) * night * (46.0 / l2) * (1.0 - smoothstep(2500.0, 8000.0, l2)) * glint(n, v, d / sqrt(l2), clamp(a2 + 0.25 / sqrt(l2), 0.0, 1.0), f0);
      }
    }
  #endif
    vec3 ref = reflect(-v, n);
    float nv = max(dot(n, v), 0.0), fres = graze(nv);
    vec3 fr = (f0 + (max(vec3(1.0 - rough), f0) - f0) * fres) * (1.0 - 0.55 * smoothstep(0.25, 0.7, rough));
  #if TIER == 0
    float tw = 0.0, wh = 500.0;
    if (wetness > 0.04) {                                                                                           // where it is wet, the walls as one glow, the hangars' brighter
      float ry = abs(ref.y) > 1e-4 ? ref.y : 1e-4;
      tw = (HALF * sign(ry) - vPos.y) / ry;
      wh = tw * dot(ref, up);
      float x = abs(fract((s + tw * dot(ref, spin)) / ${f(BAY)} + 0.5) - 0.5) * ${f(BAY)}, blur = 0.6 + rough * rough * tw * 1.4;
      float hole = (1.0 - smoothstep(39.0 - blur, 39.0 + blur, x)) * (1.0 - smoothstep(24.0 - blur, 24.0 + blur, wh));
      shineOut += fr * (1.0 - smoothstep(330.0, 420.0, wh)) * night * (vec3(1.0, 0.66, 0.32) * 0.6 * hole + uGlow * 0.11 * smoothstep(55.0, 75.0, wh));
    }
  #else
    float ry = abs(ref.y) > 1e-4 ? ref.y : 1e-4, tw = (HALF * sign(ry) - vPos.y) / ry;
    vec3 w = vPos + tw * ref;
    float wr = length(w.xz), wh = RF - wr;
    if (tw > 0.0 && wh > -30.0 && wh < 460.0 && fr.g > 0.012) {
      float ws = (atan(w.x, w.z) - ${f(DECK_ANGLE)}) * RF, blur = 0.6 + rough * rough * tw * 1.4;
      float bay = floor(ws / ${f(BAY)} + ${f(MOUTHS.length / 4)}), top, m = ry > 0.0 ? mouthA(bay, top) : mouthB(bay, top);
      float x = abs(cell(ws + ${f(BAY / 2)}, ${f(BAY)}) );
      x = abs(fract(ws / ${f(BAY)} + 0.5) - 0.5) * ${f(BAY)};
      float hole = (1.0 - smoothstep(39.0 - blur, 39.0 + blur, x)) * (1.0 - smoothstep(top - blur, top + blur, wh)) * smoothstep(-blur, blur, wh) * step(abs(ws), 752.0);
      float there = smoothstep(-blur, blur * 0.5, wh) * (1.0 - smoothstep(380.0 - blur, 380.0 + blur, wh)), nightW = deckDusk(dot(upAt(w), uSun));
      vec3 wall = vec3(OPEN == 1 ? 0.36 : 0.24) * (uSunLight * max(-sign(ry) * uSun.y, 0.0) * wallReach(w, HALF) + fillLight(w, vec3(0.0, -sign(ry), 0.0)));
      float grid = (1.0 - smoothstep(1.2, 5.0, blur)) * (1.0 - smoothstep(0.12, 0.6, p1)), wx = ws + ${f(DECK_ANGLE * RF)};
    #if OPEN == 1
      // the town's blocks along the wall (ring-wall-plan.js), as high and as bright as they are there; near by, the rooms in them, lit or dark, about as many as are
      float lit_ = wallGlow(wx, wh, sign(ry), max(log2(blur / 15.0), 0.0)), soft = clamp(blur * 0.2, 0.03, 0.3);
      vec2 pane = vec2(wx / 3.4, (wh - 50.0) / 4.0), at_ = abs(fract(pane) - 0.5);
      wall += uGlow * 0.8 * nightW * lit_ * mix(1.0, 6.4 * step(0.5, hash12(floor(pane) + 7.0)) * (1.0 - smoothstep(0.27 - soft, 0.27 + soft, at_.x)) * (1.0 - smoothstep(0.29 - soft, 0.29 + soft, at_.y)), grid);
    #else
      float gy = wh - 66.0 - 74.0 * floor((wh - 66.0) / 74.0);
      float soft = clamp(blur * 0.35, 0.05, 0.6), fy = abs(fract((gy - 1.5) / 4.875) - 0.58), panes = (1.0 - smoothstep(7.2 - soft, 7.6 + soft, abs(cell(wx, 21.8166)))) * (1.0 - smoothstep(0.34 - 0.2 * soft, 0.46 + 0.1 * soft, fy)) * smoothstep(0.0, 1.5 + soft, gy) * (1.0 - smoothstep(59.0 - soft, 61.0 + soft, gy));
      wall += uGlow * 0.55 * bandGlow(wx, wh) * nightW * mix(1.0, panes * 1.75, grid);
    #endif
      wall = mix(wall, vec3(1.0, 0.66, 0.32) * m * 0.95, hole * mix(0.4, 1.0, nightW));
      shineOut += fr * there * wall * mix(1.0, open_, 0.6);
    }
  #endif
    vec3 seen = uEarthLight * vec3(0.55, 0.75, 1.0) * 1.3 * smoothstep(0.34, 0.42, dot(ref, uEarth));
    shineOut += fr * seen * smoothstep(380.0, 420.0, tw > 0.0 ? wh : 500.0);
  #ifdef MIRROR
    if (uMirrorAt.z > 0.0 && fr.g > 0.008) {                                                                        // and before them what stands about on the deck: the craft, the fences, the crew
      vec4 stood = mirrorAt(vPos, up, ref, far, nv, rough);
      shineOut = shineOut * (1.0 - stood.a) + fr * stood.rgb;
    }
  #endif
    colour += shineOut + emit;
  #if TIER == 0
    gl_FragColor = vec4(colour * vAir.a + vAir.rgb, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  #else
    ${DECK_AIR}
  #endif
  }
`;

// The plating painted once, for the low tier: its colour's root and how wet it is, over the whole deck, w by h.
export function bakePlates(renderer, uniforms, w = 2048, h = 1366) {
  const target = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 2 });
  const m = new THREE.ShaderMaterial({
    uniforms, defines: { TIER: 0, OPEN: uniforms.uWet.value ? 1 : 0, BAKE: 1 }, depthTest: false, depthWrite: false,
    vertexShader: `varying vec3 vPos; varying vec2 vAt; varying vec4 vAir; varying vec3 vFill; void main() { vPos = vec3(0.0); vAir = vec4(0.0); vFill = vec3(0.0); vAt = position.xy * vec2(${f(HALF_S)}, ${f(HALF_C)}); gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `${HEAD}
      void main() {
        vec2 sc = vAt;
        float s = sc.x, c = sc.y, px = ${f((2 * HALF_S) / w)}, py = ${f((2 * HALF_C) / h)}, p1 = max(px, py);
        float fine = 0.0, near1 = 0.0, mid = 1.0 - smoothstep(0.4, 2.2, p1);
        vec3 up = vec3(0.0, 1.0, 0.0), v = up;
        float k = nearestPad(s), side = c < 0.0 ? -1.0 : 1.0, a = abs(c);
        vec2 q = vec2(s - padS(k), c);
        float r = length(q), ang = atan(q.y, q.x);
        vec3 albedo, emit = vec3(0.0);
        float rough, metal = 0.0, tone = 0.5, wetness = 0.0, pool = 0.0, relief = 0.0, paint = 0.0;
        vec2 tilt = vec2(0.0), lean = vec2(0.0);
        ${SURFACE}
        gl_FragColor = vec4(sqrt(albedo), max(wetness, pool));
      }`,
  });
  const scene = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), was = renderer.getRenderTarget();
  quad.frustumCulled = false;
  scene.add(quad);
  renderer.setRenderTarget(target);
  renderer.render(scene, new THREE.Camera());
  renderer.setRenderTarget(was);
  quad.geometry.dispose();
  m.dispose();
  return target;
}

const N = 128;   // lengths of plating along the deck: each lies within 4 mm of the round floor
export function floorMesh(uniforms, tier, open) {
  const pos = [], at = [], idx = [];
  const M = tier ? 1 : 16;   // across: at low the light is worked out at the corners
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const s = -HALF_S + (2 * HALF_S * i) / N, c = -HALF_C + (2 * HALF_C * j) / M; pos.push(...inRing(s, c, 0)); at.push(s, c); }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  // its ends: the deck's edge, down past the water
  for (const s of [-HALF_S, HALF_S]) { const o = pos.length / 3; for (const [c, h] of [[-HALF_C, 0], [HALF_C, 0], [HALF_C, -5], [-HALF_C, -5]]) { pos.push(...inRing(s, c, h)); at.push(s, c); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 2));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { TIER: tier, OPEN: open ? 1 : 0 }, side: THREE.DoubleSide, uniforms }));
  m.frustumCulled = false;
  m.name = 'deck.floor';
  return m;
}
export { FENCE };
