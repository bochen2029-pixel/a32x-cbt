// The open Ring's walls, its yokes and its flight deck. The rim walls are a street elevation 31 km long on each side
// of the valley: at the foot three planted terraces on arcades, in the open air; over them an arcade of gardens, to a
// lit cornice AIR_TOP metres up that marks the top of the air; above it, where there is none, sealed galleries of glass
// between piers, a band of coloured tile to each reach of the land, and a ribbed parapet with the lamps along it. All
// of it is worked out in the shader from the metres along the wall and up it, filtered to a pixel, the piers' and the
// arches' shadows with it, so that they swing as the Sun goes round. MIT.

import * as THREE from 'three';
import { DECK_S0, DECK_S1, EDGE, LAND, RF, ROUND, SPOKE_S, STEPS, STEP_M, STEP_W } from './ring-land.js';
import { AIR_TOP, HALF, RING_LIGHT, RING_OUT, YOKE } from './ring-light.js';
import { DECK } from './ring-plan.js';
import { RING } from './core.js';

const f = (x) => { const t = Number(x).toFixed(6).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };
const TAU = 2 * Math.PI, TALL = RING.floor - RING.rim, BAY = ROUND / 1440;   // m: a wall's height; a bay of it, 21.8
const PART = { wall: 0, riser: 1, tread: 2, hangar: 3, end: 4, yoke: 5 };

const VERTEX = /* glsl */ `
  attribute vec3 aAt;          // metres along it, metres up it, which part it is
  varying vec3 vPos;
  varying vec3 vN;
  varying vec3 vAt;
  void main() {
    vPos = position;
    vN = normal;
    vAt = aAt;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  ${RING_LIGHT}
  varying vec3 vPos;
  varying vec3 vN;
  varying vec3 vAt;
  const float BAY = ${f(BAY)};
  const float LEAF = 0.62;     // how much of the arcades is grown over (chosen)

  float edge(float d, float px) { return 1.0 - smoothstep(-0.75 * px, 0.75 * px, d); }        // 1 inside, d metres to an edge
  float cell(float x, float w) { return (fract(x / w) - 0.5) * w; }                            // metres from the middle of its bay
  float arch(vec2 q, float w, float spring) { return q.y < spring ? abs(q.x) - w : length(vec2(q.x, q.y - spring)) - w; }
  float lineAt(float x, float period, float w, float px) {                                     // a line's share of a pixel, faded to its mean
    float d = abs(cell(x + 0.5 * period, period));
    return mix(edge(d - w, px), 2.0 * w / period, smoothstep(period * 0.3, period, px));
  }
  vec3 reachTile(float s) {   // each reach's own colour, for the band of tile over the arcade: one runs into the next at the spokes
    float x = s / ${f(SPOKE_S)}, k = floor(x), t = smoothstep(0.96, 1.0, fract(x));
    vec3 c[6];
    c[0] = vec3(0.42, 0.13, 0.06); c[1] = vec3(0.05, 0.17, 0.32); c[2] = vec3(0.45, 0.28, 0.05);
    c[3] = vec3(0.07, 0.27, 0.23); c[4] = vec3(0.05, 0.15, 0.07); c[5] = vec3(0.26, 0.09, 0.28);
    vec3 a = c[0], b = c[1];
    for (int i = 0; i < 6; i++) { if (abs(mod(k, 6.0) - float(i)) < 0.5) a = c[i]; if (abs(mod(k + 1.0, 6.0) - float(i)) < 0.5) b = c[i]; }
    return mix(a, b, t);
  }

  void main() {
    float x = vAt.x, h = vAt.y, part = vAt.z;
    vec3 n = normalize(vN), up = upAt(vPos), spin = vec3(-up.z, 0.0, up.x), v = normalize(uEye - vPos);
    vec3 way = part > 3.5 && part < 4.5 ? vec3(0.0, 1.0, 0.0) : part > 4.5 ? vec3(0.0, 1.0, 0.0) : spin;   // along the face
    float px = max(fwidth(x), 1e-3), py = max(fwidth(h), 1e-3), p1 = max(px, py);
    float sunUp = dot(up, uSun), sn = dot(n, uSun);
    float vis = sunReach(vPos + n * 0.5, part > 2.5 && part < 3.5 ? HALF : EDGE), night = dusk(vis, sunUp);
    // where the light that would fall on something set a metre back comes through the wall's own plane, along and up
    vec2 slide = sn > 0.02 ? vec2(dot(uSun, way), sunUp) / sn : vec2(0.0);

    vec3 stone = vec3(0.5, 0.47, 0.415);
  #if TIER > 0
    stone *= 0.9 + 0.12 * vnoise(vec2(x * 0.021, h * 0.05)) + 0.1 * vnoise(vec2(x * 0.17, h * 0.012));
  #endif
    vec3 albedo = stone, emit = vec3(0.0), nn = n;
    float shade = 1.0, glass = 0.0, leaf = 0.0, pane = 0.0;

    if (part < 0.5 || (part > 2.5 && part < 3.5 && h > ${f(AIR_TOP)})) {
      float bx = cell(x, BAY), id = floor(x / BAY), grand = step(mod(id + 0.5, 4.0), 1.0);
      if (h < ${f(AIR_TOP - 3)}) {
        // the arcade of gardens: one arch to a bay, deep, with green down its back and over its brow
        vec2 q = vec2(bx, h - 25.0);
        float a = arch(q, 7.4, 11.5), in_ = edge(a, p1);
        vec2 l = q + slide * 5.0;
        float reach = edge(arch(l, 7.4, 11.5), p1 + 0.6);
        float grown = smoothstep(0.35, 0.75, vnoise(vec2(x * 0.21, h * 0.16)) + LEAF - 0.5 + 0.25 * smoothstep(0.0, 12.0, q.y));
        albedo = mix(albedo, mix(stone * 0.5, vec3(0.05, 0.095, 0.028), 0.75), in_);
        leaf = max(in_ * 0.8, (1.0 - in_) * grown * (1.0 - smoothstep(0.5, 9.0, a)) * step(4.0, q.y));
        shade = mix(1.0, reach, in_);
        emit += uGlow * night * in_ * 0.5 * exp(-abs(q.y - 3.0) * 0.16);
      } else if (h < ${f(AIR_TOP)}) {
        // the cornice at the top of the air, and the light along under it
        albedo = vec3(0.62, 0.595, 0.54);
        nn = normalize(n + up * 0.5);
        emit += vec3(1.0, 0.86, 0.66) * night * edge(abs(h - ${f(AIR_TOP - 2.4)}) - 0.45, py) * 5.0;
      } else if (h < 66.0) {
        // the tile: a ribbon that rises and falls along the wall, two glazes of the reach's colour
        float wave = 58.0 + 3.6 * sin(x * ${f(TAU / (BAY * 6))}) + 1.4 * sin(x * ${f(TAU / (BAY * 2.5))} + 1.0);
        vec3 tile = reachTile(x) * (0.8 + 0.4 * mix(0.5, hash12(floor(vec2(x / 0.9, h / 0.9))), 1.0 - smoothstep(0.3, 1.2, p1)));
        albedo = mix(tile * 1.35, tile * 0.7, edge(h - wave, py));
        albedo = mix(albedo, stone, edge(min(h - 51.2, 65.0 - h), py) * 1.0);
        glass = 0.25 * edge(-min(h - 51.2, 65.0 - h), py);
      } else if (h < 290.0) {
        // three galleries of glass, each twelve storeys between piers, with a plain course over each
        float g = floor((h - 66.0) / 74.0), y = h - 66.0 - g * 74.0;
        float w = mix(7.6, 6.2, grand);
        vec2 q = vec2(bx, y);
        float d = max(abs(q.x) - w, max(1.5 - q.y, q.y - 60.0)), in_ = edge(d, p1);
        vec2 l = q + slide * 3.5;
        float reach = edge(max(abs(l.x) - w, max(1.5 - l.y, l.y - 60.0)), p1 + 0.5);
        float mull = lineAt(q.x, 2.0 * w / 4.0, 0.22, px), floor_ = lineAt(q.y - 1.5, 4.875, 0.5, py), bar = max(mull, floor_);
        // Each gallery bay is one tall hall of twelve floors. By night whole stretches of the wall are lit, floor upon
        // floor, each floor its own level, brighter at its ceiling, what stands in it dark against the light; between
        // them are halls with one floor in six lit. Every sixth bay of the top gallery is a winter garden.
        float fine = 1.0 - smoothstep(1.2, 4.0, p1), garden = step(1.5, g) * step(mod(id + 3.0, 6.0), 0.5);
        float storey = floor((q.y - 1.5) / 4.875), fy = fract((q.y - 1.5) / 4.875), pan = floor((q.x + w) / (0.5 * w));
        float hall = hash12(vec2(id, g * 7.0) + 5.0), level = hash12(vec2(id * 3.0 + g, storey + g * 13.0) + 2.0);
        float busy = busyHall(id, g, hall);
        float lit_ = mix(step(0.86, level), step(0.14, level), step(0.5, busy)) * (0.35 + 0.95 * fract(level * 23.0));
        lit_ *= 0.5 + 0.8 * fy * fy + 0.25 * step(0.86, fy);
  #if TIER > 0
        lit_ *= 1.0 - 0.6 * (1.0 - smoothstep(0.18, 0.42, fy)) * step(0.42, vnoise(vec2(x * 0.9, storey * 7.0 + g * 50.0)));
        lit_ *= 0.82 + 0.36 * hash12(vec2(id * 4.0 + pan, storey + g * 20.0));
  #endif
        float on = mix(mix(0.07, 0.48, busy), lit_, fine);
        vec3 tint = mix(vec3(1.25, 0.64, 0.24), vec3(1.2, 0.84, 0.47), mix(0.5, fract(level * 71.0), fine));
        tint = mix(tint, vec3(0.42, 0.68, 0.27), garden * 0.8);
        on = mix(on, max(on, 0.4), garden);
        pane = in_ * (1.0 - mull) * (1.0 - floor_);
        emit += tint * pane * on * night;
        emit += vec3(1.2, 0.74, 0.36) * (1.0 - in_) * exp(-max(d, 0.0) * 0.7) * mix(0.02, 0.1, busy) * night;      // and spills on the stone about it
        albedo = mix(albedo * mix(1.0, 1.08, grand), mix(vec3(0.03, 0.036, 0.042), mix(vec3(0.24, 0.235, 0.225), vec3(0.06, 0.1, 0.035), step(g, 0.5) * floor_ * 0.7), bar), in_);
        albedo = mix(albedo, vec3(0.045, 0.08, 0.028), pane * garden * 0.6);
        shade = mix(1.0, reach, in_);
        glass = pane;
        albedo *= 1.0 - 0.18 * lineAt(h, 14.8, 0.12, py) * (1.0 - in_);
      } else {
        // the parapet: ribs, a rail, the lamps
        float r = cell(x, BAY / 4.0) / (BAY / 4.0), fade = 1.0 - smoothstep(0.8, 3.0, px);
        nn = normalize(n + way * 0.75 * sin(r * 6.2831853) * fade);
        albedo = vec3(0.47, 0.46, 0.44) * (0.92 + 0.12 * grand) * (1.0 - 0.25 * lineAt(h - 290.0, 20.5, 0.25, py));
        albedo = mix(albedo, vec3(0.6, 0.59, 0.56), edge(366.0 - h, py));
        emit += vec3(0.8, 0.9, 1.0) * edge(${f(TALL - 1.4)} - h, py) * 1.1;
      }
      // up every fourth pier a line of light, for the eye to measure the wheel's bend by
      emit += vec3(0.62, 0.78, 1.0) * grand * edge(abs(abs(bx) - ${f(BAY / 2)}) - 0.3, px) * smoothstep(66.0, 72.0, h) * (1.0 - smoothstep(352.0, 362.0, h)) * night * mix(1.6, 0.0, smoothstep(2.0, 9.0, px));
      // the lifts, down the wall from the yoke at each spoke: a shaft of glass, lit, and its cars
      float sx = abs(x - ${f(SPOKE_S)} * floor(x / ${f(SPOKE_S)} + 0.5));
      if (sx < 26.0 && h < 342.0) {
        float d = abs(sx - 15.0) - 5.0, in_ = edge(d, px), frame_ = max(lineAt(h, 6.0, 0.3, py), edge(abs(d + 0.4) - 0.4, px));
        float ride = 24.0 + 300.0 * (0.5 + 0.5 * sin(uTime * 0.05 + floor(x / ${f(SPOKE_S)} + 0.5) * 2.1)), car = edge(abs(h - ride) - 3.0, py);
        albedo = mix(albedo, mix(vec3(0.05, 0.06, 0.07), vec3(0.4, 0.4, 0.39), frame_), in_);
        emit = mix(emit, vec3(1.0, 0.84, 0.62) * (mix(0.12, 0.9, night) * (1.0 - frame_) * 0.5 + car * 4.0), in_);
        glass = mix(glass, 1.0 - frame_, in_);
        shade = mix(shade, 1.0, in_);
      }
    } else if (part < 1.5) {
      // a terrace's face: small arches, leaves falling over the edge from the terrace above
      float w = BAY / 3.0;
      vec2 q = vec2(cell(x, w), h);
      float a = arch(q - vec2(0.0, -1.0), 2.35, 4.2), in_ = edge(a, p1);
      vec2 l = q + slide * 2.2;
      float reach = edge(arch(l - vec2(0.0, -1.0), 2.35, 4.2), p1 + 0.4);
      float hang = smoothstep(0.42, 0.6, vnoise(vec2(x * 0.33, 1.0 + h * 0.1)) + 0.5 * vnoise(vec2(x * 1.4, h * 0.8)) - 0.25 + 0.07 * (h - 4.0));
      albedo = mix(stone * 1.02, stone * 0.32, in_);
      shade = mix(1.0, 0.25 + 0.75 * reach, in_);
      leaf = hang * LEAF * 1.3 * (1.0 - 0.6 * in_);
      albedo *= 1.0 - 0.2 * lineAt(h, 0.9, 0.05, py) * (1.0 - in_);
      emit += uGlow * night * in_ * 0.75 * exp(-max(q.y - 1.0, 0.0) * 0.3);
    } else if (part < 2.5) {
      // a terrace: a parapet and a path along its edge, and beds behind
      float d = h;                                                                                // m in from its edge
      float g = vnoise(vec2(x * 0.7, d * 0.9)), g2 = vnoise(vec2(x * 2.7, d * 2.9));
      vec3 bed = mix(vec3(0.045, 0.095, 0.026), vec3(0.11, 0.16, 0.045), g) * (0.75 + 0.5 * g2);
      float fl = hash12(floor(vec2(x / 7.0, d / 3.0)));
      bed = mix(bed, mix(vec3(0.4, 0.08, 0.12), vec3(0.45, 0.36, 0.06), step(0.5, fract(fl * 7.0))), step(0.72, fl) * smoothstep(0.55, 0.75, g2) * 0.7);
      albedo = mix(bed, vec3(0.42, 0.37, 0.29), edge(d - 3.2, py));
      albedo = mix(albedo, stone * 1.1, edge(d - 0.7, py));
    } else if (part < 3.5) {
      // the deck's side: hangar doors 72 m wide and 30 tall, some of them open on a lit hall, windows between and over
      float w = ${f(DECK.arc / 14)}, id = floor(x / w);
      vec2 q = vec2(cell(x, w), h);
      float d = max(abs(q.x) - 36.0, q.y - 30.0), in_ = edge(d, p1), who = hash12(vec2(id, n.y * 3.0));
      float ajar = who < 0.42 ? 27.0 : 0.0, gap = edge(max(abs(q.x) - ajar, q.y - 27.0), p1) * step(0.5, ajar);
      albedo = vec3(0.34, 0.34, 0.33) * (0.92 + 0.12 * vnoise(vec2(x * 0.06, h * 0.2)));
      albedo *= 1.0 - 0.2 * max(lineAt(x, 13.4, 0.15, px), lineAt(h, 8.0, 0.15, py)) * (1.0 - in_);
      vec3 door = vec3(0.25, 0.265, 0.28) * (1.0 - 0.3 * max(lineAt(q.x, 9.0, 0.2, px), lineAt(h, 3.0, 0.08, py)));
      door = mix(door, vec3(0.5, 0.36, 0.05), edge(q.y - 1.6, py) * step(0.5, fract((q.x + q.y) / 3.2)) * (1.0 - smoothstep(0.8, 2.5, p1)));
      albedo = mix(albedo, door, in_);
      if (gap > 0.0) {   // through an open door: the hall behind it, 54 m deep, by the way the eye looks into it
        vec3 e = vec3(dot(-v, spin), dot(-v, up), max(dot(-v, -n), 0.02)), a0 = vec3(q.x, q.y, 0.0);
        vec3 t3 = vec3(((e.x > 0.0 ? 35.0 : -35.0) - a0.x) / (abs(e.x) > 1e-4 ? e.x : 1e-4), ((e.y > 0.0 ? 27.5 : 0.0) - a0.y) / (abs(e.y) > 1e-4 ? e.y : 1e-4), 54.0 / e.z);
        float t = min(t3.x, min(t3.y, t3.z));
        vec3 w3 = a0 + e * t;                                          // where the look ends, in the hall
        vec3 room;
        float bay3 = smoothstep(0.0, 0.8, abs(fract(w3.z / 9.0) - 0.5) - 0.42);
        if (t == t3.y && e.y > 0.0) room = vec3(0.12, 0.125, 0.13) + vec3(2.6, 2.7, 2.8) * (1.0 - smoothstep(0.0, 0.1, abs(fract(w3.z / 9.0) - 0.5) - 0.05)) * step(abs(abs(w3.x) - 14.0), 9.0);
        else if (t == t3.y) room = vec3(0.2, 0.205, 0.21) * (0.8 + 0.2 * step(0.5, fract(w3.x / 12.0)));
        else if (t == t3.z) room = mix(vec3(0.28, 0.29, 0.3), vec3(0.75, 0.82, 0.9), step(abs(w3.x), 20.0) * step(abs(w3.y - 18.0), 2.2) * step(0.12, fract(w3.x / 4.0))) * (1.0 - 0.5 * step(abs(w3.x - 8.0), 9.0) * step(w3.y, 11.0));
        else room = mix(vec3(0.3, 0.31, 0.32), vec3(0.52, 0.36, 0.06), step(abs(w3.y - 3.0), 0.5)) * (1.0 - 0.35 * bay3);
        albedo = mix(albedo, vec3(0.0), gap);
        emit += gap * room * (1.0 - 0.55 * smoothstep(0.0, 54.0, w3.z)) * mix(0.5, 0.95, night);
      }
      emit += vec3(1.0, 0.8, 0.5) * edge(abs(d - 0.9) - 0.35, p1) * mix(0.3, 2.6, night);          // the frame's light
      float win = edge(max(abs(q.y - 40.0) - 2.0, abs(q.x) - 44.0), p1) * (1.0 - lineAt(x, 3.4, 0.35, px));
      albedo = mix(albedo, vec3(0.035, 0.045, 0.05), win);
      emit += vec3(1.0, 0.85, 0.62) * win * mix(0.05, 0.9, night) * step(0.25, hash12(vec2(floor(x / 3.4), 3.0)));
      glass = win;
    } else if (part < 4.5) {
      // where the walls thicken at the deck's ends: a plain tall face, with a line of light up it
      albedo = stone * 1.05 * (1.0 - 0.2 * lineAt(h, 12.0, 0.15, py));
      emit += vec3(0.8, 0.9, 1.0) * edge(abs(x - 15.0) - 0.6, px) * step(26.0, h) * night * 2.5;
    } else {
      // a yoke: a bridge of glass between two plated booms, wall to wall, its floors lit, and rows of lamps under it
      // that light what it crosses. x is across the band, h over its underside (or, under and on top, from its middle).
      float nu = dot(n, up), side = step(abs(nu), 0.5), under = step(nu, -0.9), bev = (1.0 - side) * step(abs(nu), 0.9);
      albedo = vec3(0.56, 0.555, 0.53) * (0.9 + 0.12 * vnoise(vec2(x * 0.05, h * 0.2))) * (1.0 - 0.22 * max(lineAt(x, 23.5, 0.16, px), lineAt(h, 8.0, 0.12, py)));
      float deep = side * edge(abs(h - 20.0) - 9.5, py), brace = min(abs(cell(x + h * 0.0, 23.5)), 40.0);
      float diag = abs(abs(cell(x, 47.0)) - (h - 10.5) * 1.18) * 0.65;                             // the web of the girder, before the glass
      float web = max(edge(diag - 0.7, p1), max(edge(brace - 0.6, px), edge(abs(h - 20.0) - 0.35, py)));
      float win = deep * (1.0 - web), who = hash12(vec2(floor(x / 4.7), floor((h - 10.5) / 4.75)));
      albedo = mix(albedo, mix(vec3(0.035, 0.045, 0.05), vec3(0.5, 0.5, 0.48), web), deep);
      emit += mix(uGlow, vec3(1.0, 0.86, 0.66), 0.6) * win * mix(0.06, 1.0, night) * mix(0.7, 0.35 + 0.75 * who, 1.0 - smoothstep(1.5, 4.7, px)) * (1.0 - 0.6 * lineAt(x, 4.7, 0.3, px));
      glass = win;
      emit += under * vec3(1.0, 0.9, 0.74) * edge(length(vec2(cell(x, 11.75), abs(h) - 17.0)) - 1.1, max(px, py)) * mix(0.3, 7.0, night);
      emit += bev * vec3(1.0, 0.86, 0.66) * edge(abs(fract(h / 8.0) - 0.5) * 8.0 - 0.3, py) * mix(0.0, 1.2, night) * step(nu, 0.0);
    }

    if (leaf > 0.0) {
      float g = vnoise(vec2(x * 1.9, h * 1.7)), k = smoothstep(0.15, 0.75, leaf + (g - 0.5) * 0.7 * (1.0 - smoothstep(0.5, 2.0, p1)));
      albedo = mix(albedo, mix(vec3(0.035, 0.075, 0.02), vec3(0.1, 0.15, 0.04), g), k);
      nn = normalize(nn + (vec3(0.0, 0.0, 0.0) + way * (vnoise(vec2(x * 1.3 + 5.0, h * 1.3)) - 0.5) + up * (g - 0.35)) * k * 0.9);
    }
    float lit = vis * shade;
    vec3 colour = albedo * (uSunLight * max(dot(nn, uSun), 0.0) * lit + fillLight(vPos, nn) * (0.55 + 0.45 * shade) * mix(0.62, 1.0, max(1.0 - night, step(0.5, part) * step(part, 2.5)))) + emit;
    if (part < 0.5 || part > 1.5) colour += albedo * uGlow * night * 0.12 * exp(-max(h - (part < 0.5 ? 24.0 : 0.0), 0.0) * 0.06);
  #if TIER > 0
    if (glass > 0.0) {   // what the glass mirrors: the Sun in one pane after another, the Earth, the lit land below
      vec2 tilt = (hash22(floor(vec2(x / 3.8, h / 4.875)) + 0.5) - 0.5) * 0.012;
      vec3 r = reflect(-v, normalize(n + way * tilt.x + up * tilt.y));
      float fres = 0.05 + 0.75 * graze(max(dot(v, n), 0.0));
      vec3 seen = uEarthLight * vec3(0.55, 0.75, 1.0) * 1.2 * smoothstep(0.32, 0.45, dot(r, uEarth));
      seen += vec3(0.1, 0.13, 0.07) * (1.0 - smoothstep(-0.4, 0.1, dot(r, up))) * (uSunLight * max(sunUp, 0.0) * 0.6 + uLamp);
      colour += glass * fres * seen + glass * uSunLight * lit * (18.0 * pow(max(dot(r, uSun), 0.0), 2600.0) + 0.5 * pow(max(dot(r, uSun), 0.0), 90.0));
    }
  #endif
    ${RING_OUT}
  }
`;

// Triangles with where they are on the wall: aAt = metres along, metres up, the part.
class Faces {
  constructor() { this.pos = []; this.nor = []; this.at = []; this.idx = []; }
  quad(pts, n, ats) {
    const o = this.pos.length / 3;
    for (const p of pts) { this.pos.push(...p); this.nor.push(...n); }
    for (const a of ats) this.at.push(...a);
    this.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('aAt', new THREE.Float32BufferAttribute(this.at, 3));
    g.setIndex(this.idx);
    return g;
  }
}

const P = (s, y, h) => { const a = s / RF, r = RF - h; return [r * Math.sin(a), y, r * Math.cos(a)]; };

// The walls, terraces, the deck's sides, the ends where the wall thickens, the yokes: one mesh. around: segments round
// the band (quality.js, ring.around).
export function wallMesh(light, around, tier) {
  const G = new Faces(), land = ROUND - (DECK_S1 - DECK_S0);
  const strip = (from, to, n, f) => { for (let i = 0; i < n; i++) f(from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n); };
  for (const side of [-1, 1]) {
    const inward = [0, -side, 0], up = (s) => [-Math.sin(s / RF), 0, -Math.cos(s / RF)];
    const upright = (a, b, y, h0, h1, part, base = 0) => G.quad([P(a, y, h0), P(b, y, h0), P(b, y, h1), P(a, y, h1)], inward, [[a, h0 - base, part], [b, h0 - base, part], [b, h1 - base, part], [a, h1 - base, part]]);
    strip(DECK_S1, DECK_S1 + land, Math.round(around * (land / ROUND)), (a, b) => upright(a, b, side * EDGE, STEPS * STEP_M - 1, TALL, PART.wall));
    strip(DECK_S1, DECK_S1 + land, Math.round(around * (tier ? 0.6 : 0.36) * (land / ROUND)), (a, b) => {
      for (let k = 0; k < STEPS; k++) {
        const y0 = side * (LAND + k * STEP_W), y1 = side * (LAND + (k + 1) * STEP_W), h = STEP_M * (k + 1);
        upright(a, b, y0, k ? h - STEP_M - 0.6 : -2.5, h + 0.9, PART.riser, h - STEP_M);
        G.quad([P(a, y0, h), P(b, y0, h), P(b, y1, h), P(a, y1, h)], up((a + b) / 2), [[a, 0, PART.tread], [b, 0, PART.tread], [b, STEP_W, PART.tread], [a, STEP_W, PART.tread]]);
      }
    });
    strip(DECK_S0, DECK_S1, Math.max(8, Math.round(around / 12)), (a, b) => upright(a, b, side * HALF, 0, TALL, PART.hangar));
    for (const [s, g] of [[DECK_S0, 1], [DECK_S1, -1]]) {   // the ends: the wall's 30 m, and the terraces' steps, seen from the deck
      const t = s / RF, n = [Math.cos(t) * g, 0, -Math.sin(t) * g], end = (y0, y1, h1) => G.quad([P(s, side * y0, -2), P(s, side * y1, -2), P(s, side * y1, h1), P(s, side * y0, h1)], n,
        [[y0 - EDGE, 0, PART.end], [y1 - EDGE, 0, PART.end], [y1 - EDGE, h1, PART.end], [y0 - EDGE, h1, PART.end]]);
      end(EDGE, HALF, TALL);
      for (let k = 0; k < STEPS; k++) end(LAND + k * STEP_W, LAND + (k + 1) * STEP_W, STEP_M * (k + 1) + 0.9);
    }
  }
  // the yokes: a long box with its edges cut back, wall to wall, in the core's own bounds (RING.yoke)
  const deep = YOKE.r1 - YOKE.r0, cut = 8, ring8 = [[-YOKE.half + cut, 0], [YOKE.half - cut, 0], [YOKE.half, cut], [YOKE.half, deep - cut], [YOKE.half - cut, deep], [-YOKE.half + cut, deep], [-YOKE.half, deep - cut], [-YOKE.half, cut]];
  for (let k = 0; k < RING.spokes; k++) {
    const a = (k / RING.spokes) * TAU, o = [Math.sin(a), 0, Math.cos(a)], e = [Math.cos(a), 0, -Math.sin(a)];
    const at = ([x, h], y) => { const r = YOKE.r1 - h; return [o[0] * r + e[0] * x, y, o[2] * r + e[2] * x]; };   // h: over the yoke's underside
    for (let i = 0; i < 8; i++) {
      const p = ring8[i], q = ring8[(i + 1) % 8], dx = q[0] - p[0], dh = q[1] - p[1], l = Math.hypot(dx, dh), nx = dh / l, nh = -dx / l;
      const n = [e[0] * nx - o[0] * nh, 0, e[2] * nx - o[2] * nh], flat = Math.abs(nh) > 0.9, u = flat ? [p[0], q[0]] : [p[1], q[1]];
      strip(-EDGE, EDGE, 4, (y0, y1) => G.quad([at(p, y0), at(q, y0), at(q, y1), at(p, y1)], n, [[y0, u[0], PART.yoke], [y0, u[1], PART.yoke], [y1, u[1], PART.yoke], [y1, u[0], PART.yoke]]));
    }
  }
  const m = new THREE.Mesh(G.geometry(), new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { TIER: tier }, side: THREE.DoubleSide, uniforms: { ...light } }));
  m.frustumCulled = false;
  m.name = 'open.walls';
  return m;
}

// ---- the flight deck ----------------------------------------------------------------------------

const DECK_FRAGMENT = /* glsl */ `
  ${RING_LIGHT}
  uniform vec3 uCraft;
  uniform vec3 uNose;
  uniform vec3 uWing;
  varying vec3 vPos;
  varying vec3 vN;
  varying vec3 vAt;
  float edge(float d, float px) { return 1.0 - smoothstep(-0.75 * px, 0.75 * px, d); }
  float cell(float x, float w) { return (fract(x / w) - 0.5) * w; }
  float lineAt(float x, float period, float w, float px) {
    float d = abs(cell(x + 0.5 * period, period));
    return mix(edge(d - w, px), 2.0 * w / period, smoothstep(period * 0.3, period, px));
  }
  float craftReach(vec3 p) {
    vec3 d = uCraft - p;
    float t = dot(d, uSun);
    if (t < 0.0 || t > 6000.0) return 1.0;
    vec3 m = p + t * uSun - uCraft;
    if (dot(m, m) > 900.0) return 1.0;
    vec3 roof = cross(uWing, uNose);
    float k = dot(uSun, roof);
    m -= uSun * (dot(m, roof) / (abs(k) > 0.15 ? k : 0.15 * sign(k + 1e-6)));
    float x = dot(m, uNose), y = abs(dot(m, uWing)), soft = 0.25 + 0.0047 * t;
    float half_ = mix(9.0, 1.2, clamp((x + 14.0) / 30.0, 0.0, 1.0));
    return 1.0 - 0.92 * smoothstep(-soft, soft, min(min(half_ - y, x + 17.0), 17.0 - x));
  }
  void main() {
    float s = vAt.x, c = vAt.y;                                      // from the deck's middle, along the band and across it
    float px = max(fwidth(s), 1e-3), py = max(fwidth(c), 1e-3), p1 = max(px, py);
    vec3 up = upAt(vPos), spin = vec3(-up.z, 0.0, up.x), v = normalize(uEye - vPos), n = up;
    float vis = sunReach(vPos, HALF), sunUp = dot(up, uSun);
    if (vis > 0.0) vis *= craftReach(vPos);
    float night = dusk(vis, sunUp);
    // dark plating, swept and worn: broad stains along the way the craft come, joints every 12 m by 6, and close to,
    // the plates' own shades and the lashing points at every fourth metre
    vec2 plate = vec2(floor(s / 12.0), floor((c + 3.0 * mod(floor(s / 12.0), 2.0)) / 6.0));
    float tone = hash12(plate + 3.0), fine = 1.0 - smoothstep(0.08, 0.5, p1), mid = 1.0 - smoothstep(0.6, 2.4, p1);
    float worn = vnoise(vec2(s * 0.009, c * 0.05)) * 0.6 + vnoise(vec2(s * 0.05, c * 0.21)) * 0.4;
    vec3 albedo = vec3(0.058, 0.061, 0.066) * (0.72 + 0.56 * worn) * (1.0 + 0.14 * mid * (tone - 0.5));
    float joint = max(lineAt(s, 12.0, 0.06, px), lineAt(c + 3.0 * mod(plate.x, 2.0), 6.0, 0.05, py));
    albedo *= 1.0 - 0.45 * joint;
    if (fine > 0.0) {
      vec2 t = vec2(cell(s, 4.0), cell(c, 4.0));
      albedo *= 1.0 - 0.5 * fine * edge(abs(length(t) - 0.16) - 0.05, p1);
      albedo *= 1.0 + 0.4 * fine * (vnoise(vec2(s, c) * 6.0) - 0.5);
    }
    // where the jets have been: scorched round the pads, swept away antispinward
    float burn = 0.0;
    for (int k = 0; k < ${DECK.pads}; k++) {
      vec2 q = vec2(s - (float(k) - ${f((DECK.pads - 1) / 2)}) * ${f(DECK.padSpacing)}, c);
      q.x *= q.x < 0.0 ? 0.55 : 1.0;
      burn = max(burn, exp(-dot(q, q) / 1500.0));
    }
    albedo *= 1.0 - 0.42 * burn * (0.6 + 0.8 * vnoise(vec2(s, c) * 0.13));
    // the ways to the hangars, in yellow, one from each pad to each side, and along before the doors
    float yellow = edge(abs(abs(c) - 392.0) - 0.28, py) * step(abs(s), 700.0);
    for (int k = 0; k < ${DECK.pads}; k++) {
      float x = s - (float(k) - ${f((DECK.pads - 1) / 2)}) * ${f(DECK.padSpacing)};
      yellow = max(yellow, edge(abs(x) - 0.28, px) * step(34.0, abs(c)) * step(abs(c), 392.0));
    }
    albedo = mix(albedo, vec3(0.5, 0.36, 0.05), yellow * 0.85);
    // the way in, a darker strip down the middle between two white lines
    albedo *= 1.0 - 0.22 * (1.0 - smoothstep(57.0, 63.0, abs(c)));
    albedo = mix(albedo, vec3(0.55), edge(abs(abs(c) - 60.0) - 0.35, py) * step(abs(s), 712.0) * 0.8);
    // before the hangars, a lighter apron with bays marked out
    float apron = smoothstep(405.0, 408.0, abs(c));
    albedo = mix(albedo, vec3(0.13, 0.13, 0.128) * (0.8 + 0.4 * worn) * (1.0 - 0.4 * joint), apron * 0.8);
    float bay = max(lineAt(s + ${f(DECK.arc / 28)}, ${f(DECK.arc / 14)}, 0.25, px) * apron, 0.0);
    albedo = mix(albedo, vec3(0.62), bay * 0.8);
    vec3 colour = albedo * (uSunLight * max(sunUp, 0.0) * vis + fillLight(vPos, n) + vec3(0.9, 0.95, 1.0) * night * 0.1 * smoothstep(330.0, 480.0, abs(c)));
    // the plating has a sheen: the walls' lights and the Sun lie along it when it is seen low, blurred by its wear
    vec3 r = reflect(-v, n);
    float cs = max(dot(v, n), 0.0), fres = 0.02 + 0.3 * graze(cs), rough = 0.6 + 0.8 * worn;
    float tw = (HALF * sign(r.y) - vPos.y) / (abs(r.y) > 1e-4 ? r.y : 1e-4);
    vec3 w = vPos + tw * r;
    float wh = RF - length(w.xz), show = smoothstep(-40.0, 120.0, wh) * (1.0 - smoothstep(${f(TALL - 320)}, ${f(TALL + 420)}, wh));
    if (tw > 0.0 && show > 0.0 && length(w.xz) > 1.0) {
      vec3 wall = vec3(0.3) * (uSunLight * max(-sign(r.y) * uSun.y, 0.0) * wallReach(w, HALF) + fillLight(w, vec3(0.0, -sign(r.y), 0.0)));
      wall += uGlow * 0.11 * dusk(wallReach(w, HALF), sunUp);
      colour += fres * rough * show * wall;
    }
    colour += uSunLight * vis * (0.02 + fres) * rough * 2.0 * pow(max(dot(r, uSun), 0.0), 40.0);
    ${RING_OUT}
  }
`;

export function deckMesh(light, craft, around, tier) {
  const G = new Faces(), n = Math.max(24, Math.round(around / 4));
  for (let i = 0; i < n; i++) {
    const a = DECK_S0 + ((DECK_S1 - DECK_S0) * i) / n, b = DECK_S0 + ((DECK_S1 - DECK_S0) * (i + 1)) / n, m = (DECK_S0 + DECK_S1) / 2, t = (a + b) / 2 / RF;
    G.quad([P(a, -HALF, 0), P(b, -HALF, 0), P(b, HALF, 0), P(a, HALF, 0)], [-Math.sin(t), 0, -Math.cos(t)], [[a - m, -HALF, 0], [b - m, -HALF, 0], [b - m, HALF, 0], [a - m, HALF, 0]]);
  }
  // its ends: the deck's edge, down to the water
  for (const [s, g] of [[DECK_S0, -1], [DECK_S1, 1]]) {
    const t = s / RF;
    G.quad([P(s, -HALF, 0), P(s, HALF, 0), P(s, HALF, -4), P(s, -HALF, -4)], [Math.cos(t) * g, 0, -Math.sin(t) * g], [[g * 750, -HALF, 0], [g * 750, HALF, 0], [g * 754, HALF, 0], [g * 754, -HALF, 0]]);
  }
  const mesh = new THREE.Mesh(G.geometry(), new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: DECK_FRAGMENT, defines: { TIER: tier }, side: THREE.DoubleSide, uniforms: { ...light, ...craft } }));
  mesh.frustumCulled = false;
  mesh.name = 'open.deck';
  return mesh;
}
