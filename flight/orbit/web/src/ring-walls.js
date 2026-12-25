// The open Ring's walls and its yokes. The rim walls are a street front 31 km long on each side of the valley: at the
// foot three planted terraces on arcades, in the open air; over them an arcade of gardens, to a lit cornice AIR_TOP metres
// up that marks the top of the air; on that cornice, where there is none, the town's sealed blocks (ring-wall-plan.js), each
// a solid of its own standing out from the wall, and behind and above them the wall itself, ribbed plate up to a parapet
// with the lamps along it. The shapes are few; what is on them is worked out in the shader from the metres along and up,
// every pattern filtered to a pixel, and the shadow a block throws on its neighbour with it, so that they swing as the
// Sun goes round. MIT.

import * as THREE from 'three';
import { DECK_S0, DECK_S1, EDGE, LAND, RF, ROUND, SPOKE_S, STEPS, STEP_M, STEP_W } from './ring-land.js';
import { AIR_TOP, AT_CORNERS, HALF, RING_LIGHT, RING_OUT, YOKE } from './ring-light.js';
import { PLAN, SEEN } from './ring-ground.js';
import { RING } from './core.js';
import { BAY, STOREY, STYLE, WALL_FOOT, wallCells } from './ring-wall-plan.js';

const f = (x) => { const t = Number(x).toFixed(6).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };
const TAU = 2 * Math.PI, TALL = RING.floor - RING.rim;   // m: a wall's height
const PART = { wall: 0, riser: 1, tread: 2, block: 4, yoke: 5, top: 6 };   // 3 was the flight deck's sides, which are the deck's own now (ring-deck-walls.js)

const VERTEX = /* glsl */ `
  #if TIER == 0
  ${AT_CORNERS}
  ${RING_LIGHT}
  #endif
  attribute vec3 aAt;          // metres along it, metres up it, which part it is
  attribute vec4 aCell;        // of a block or a stretch of the wall between two: how far along from its middle, half its width, its top, its style and own number
  attribute vec4 aBeside;      // how much further out than this the one before it stands and how high, and the one after it
  attribute vec3 aStone;       // what it is built of
  varying vec3 vPos;
  varying vec3 vN;
  varying vec3 vAt;
  varying float vU;
  flat varying vec3 vCell;
  flat varying vec4 vBeside;
  flat varying vec3 vStone;
  void main() {
    vPos = position;
    vN = normal;
    vAt = aAt;
    vU = aCell.x;
    vCell = aCell.yzw;
    vBeside = aBeside;
    vStone = aStone;
    // From the far side of the wheel a depth buffer that starts half a metre from the eye cannot tell a block from the wall 5 m
    // behind it: what stands out is drawn that much nearer along its own line of sight, by the square of its distance.
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float d = length(mv.xyz);
    if (aAt.z > 0.5) mv.xyz *= 1.0 - min(5.0e-7 * d, 0.01);
    gl_Position = projectionMatrix * mv;
  #if TIER == 0
    vHaze = airLight(position, wallReach(position, EDGE));
    vFill = fillLight(position, normal);
  #endif
  }
`;

// Shared by the walls and the deck: a pattern's lines and boxes, filtered to a pixel.
export const DRAWN = /* glsl */ `
  float edge(float d, float px) { return 1.0 - smoothstep(-0.75 * px, 0.75 * px, d); }        // 1 inside, d metres to an edge
  float cell(float x, float w) { return (fract(x / w) - 0.5) * w; }                            // metres from the middle of its bay
  float lineAt(float x, float period, float w, float px) {                                     // a line's share of a pixel, faded to its mean
    float d = abs(cell(x + 0.5 * period, period));
    return mix(edge(d - w, px), 2.0 * w / period, smoothstep(period * 0.3, period, px));
  }
  // The share of a pixel px wide at x that lies between lo and hi of a period P (0 to 1): worked out exactly, so nothing crawls.
  float share(float x, float P, float lo, float hi, float px) {
    vec2 e = vec2(x - 0.5 * px, x + 0.5 * px) / P, k = floor(e), g = clamp(e - k, lo, hi) - lo;
    return clamp(((k.y - k.x) * (hi - lo) + g.y - g.x) * P / px, 0.0, 1.0);
  }
  // A figure 0 to 9 as a stencil, 3 by 5: 1 on it. q: 0 to 1 across it and up it.
  float figure(vec2 q, float n) {
    if (q.x < 0.0 || q.x >= 1.0 || q.y < 0.0 || q.y >= 1.0) return 0.0;
    int k = int(n + 0.5), row = 4 - int(q.y * 5.0), col = int(q.x * 3.0);
    int m = k == 0 ? 31599 : k == 1 ? 11415 : k == 2 ? 29671 : k == 3 ? 29647 : k == 4 ? 23497 : k == 5 ? 31183 : k == 6 ? 31215 : k == 7 ? 29257 : k == 8 ? 31727 : 31695;
    return float((m >> (14 - 3 * row - col)) & 1);
  }
`;

// Each reach's own colour, for the bands of tile along the walls, inside and out. After RING_LIGHT.
export const REACH_TILE = /* glsl */ `
  vec3 reachTile(float s) {   // each reach's own colour, for the band of tile over the arcade: one runs into the next at the spokes
    float x = s / ${f(SPOKE_S)}, k = floor(x), t = smoothstep(0.96, 1.0, fract(x));
    vec3 c[6];
    c[0] = vec3(0.42, 0.13, 0.06); c[1] = vec3(0.05, 0.17, 0.32); c[2] = vec3(0.45, 0.28, 0.05);
    c[3] = vec3(0.07, 0.27, 0.23); c[4] = vec3(0.05, 0.15, 0.07); c[5] = vec3(0.26, 0.09, 0.28);
    vec3 a = c[0], b = c[1];
    for (int i = 0; i < 6; i++) { if (abs(mod(k, 6.0) - float(i)) < 0.5) a = c[i]; if (abs(mod(k + 1.0, 6.0) - float(i)) < 0.5) b = c[i]; }
    return mix(a, b, t);
  }
`;

// The giant order, inside and out (ring-hull.js draws its outer face): an arch to each degree of the wheel, its opening ARCH_W
// to each side of its middle, its head's centre ARCH_H over the floor; which arches are gardens; and what is in them. After
// RING_LIGHT.
export const ARCADE = /* glsl */ `
  const float DEGREE = ${f(ROUND / 360)};
  const float ARCH_W = 35.5;
  const float ARCH_H = 284.0;
  float arch(vec2 q, float w, float spring) { return q.y < spring ? abs(q.x) - w : length(vec2(q.x, q.y - spring)) - w; }
  // whether the arch at x metres round, in the wall on that side (1 or -1), is glazed over a garden: more of them over the Woods and the Gardens
  bool gardenArch(float x, float side) {
    float who = hash12(vec2(mod(floor(x / DEGREE), 360.0) + 0.5, 11.0 - side * 7.0)), reach_ = floor(mod(x / ${f(SPOKE_S)}, 6.0));
    return who < (reach_ > 3.5 ? 0.42 : reach_ < 0.5 ? 0.16 : 0.24);
  }
  // A garden behind glass, floors tall metres apart from foot up: trees standing on each, and the lamps under the floor over
  // them. rgb its colour, a how brightly its leaves are lit by night. Far off, its mean.
  vec4 garden(float x, float h, float tall, float seed, float px) {
    float k = floor(h / tall), y = h - k * tall, far_ = smoothstep(1.5, 6.0, px);
    float crown = tall * (0.3 + 0.52 * vnoise(vec2(x * 1.9 / tall + seed * 71.0, k * 3.7)));
    float in_ = 1.0 - smoothstep(-0.04 * tall, 0.03 * tall, y - crown);
    float leaf = mix(vnoise(vec2(x * 0.62 + seed * 40.0, h * 0.62)) * 0.65 + 0.35 * vnoise(vec2(x * 1.7, h * 1.7 + seed * 9.0)), 0.5, far_);
    float light = smoothstep(0.0, 1.0, y / max(crown, 1.0));
    vec3 tree = mix(vec3(0.016, 0.042, 0.012), vec3(0.1, 0.19, 0.035), leaf * (0.35 + 0.75 * light));
    vec3 air = vec3(0.035, 0.05, 0.05);
    return vec4(mix(air, tree, in_), in_ * leaf * (0.12 + 1.15 * light * light) + 0.03);
  }
  vec3 lampTint(float k) { return mix(vec3(1.3, 0.68, 0.27), vec3(1.12, 0.96, 0.74), k); }      // a room's lamps, from a fire's to an office's
  // What the lamps under its floors make of a garden's leaves by night: some are left dark, some lit for the people and some for the plants.
  vec3 growing(vec4 trees, float seed) {
    float k = fract(seed * 17.0);
    vec3 lamp = k < 0.4 ? vec3(0.05, 0.055, 0.05) : k < 0.75 ? vec3(1.25, 1.0, 0.6) : vec3(0.85, 1.05, 0.9);
    return lamp * trees.rgb * trees.a * 4.5;
  }
  // A wall of glass from the floor to the arch: its leads, thin ones 3.55 m by 4 (fine: the share of the glass they take) and stout
  // ones every fifth, and the galleries that cross it each every metres, two floors of rooms with a rail before them. x the bars
  // and the floors, y the galleries.
  vec2 leads(vec2 b, float fine, float every, float px, float py) {
    float thin = max(share(b.x + ARCH_W, 3.55, 0.0, fine, px), share(b.y, 4.0, 0.0, fine, py)), stout = share(b.x + ARCH_W, 17.75, 0.0, 0.045, px);
    return vec2(max(thin, stout), share(b.y - 66.0, every, 0.0, 7.2 / every, py));
  }
  // The rooms along a gallery, seed the bay's number: a at a window, rgb the light in it by night. A gallery is as busy as it is.
  vec4 rooms(vec2 b, float seed, float px, float py) {
    float win = share(b.x + ARCH_W, 3.55, 0.2, 0.8, px) * share(b.y - 66.0, 3.6, 0.22, 0.78, py), near = 1.0 - smoothstep(0.9, 3.2, max(px, py));
    float who = hash12(vec2(floor((b.y - 66.0) / 36.0) + 3.0, seed)), busy = 0.08 + 0.62 * who * who;
    float room = hash12(vec2(floor((b.x + ARCH_W) / 3.55), floor((b.y - 66.0) / 3.6)) + seed), on = mix(busy, step(1.0 - busy, room) * (0.45 + 1.3 * fract(room * 37.0)), near);
    return vec4(lampTint(mix(fract(who * 7.0), fract(room * 13.0), 0.55 * near)) * on, win);
  }
`;

const FRAGMENT = /* glsl */ `
  ${AT_CORNERS}
  ${RING_LIGHT}
  ${DRAWN}
  ${REACH_TILE}
  ${ARCADE}
  ${PLAN}
  uniform sampler2D uColour;
  ${SEEN}
  varying vec3 vPos;
  varying vec3 vN;
  varying vec3 vAt;
  varying float vU;
  flat varying vec3 vCell;
  flat varying vec4 vBeside;
  flat varying vec3 vStone;
  const float BAY = ${f(BAY)};
  const float FOOT = ${f(WALL_FOOT)};
  const float LEAF = 0.62;     // how much of the arcades is grown over (chosen)
  const vec3 CLIMBER = vec3(0.058, 0.098, 0.027);


  void main() {
    float x = vAt.x, h = vAt.y, part = vAt.z;
    if (uNearM.w > 0.0 && part < 2.5 && (part > 0.5 || h < FOOT) && distance(vPos, uNear) < uNearM.w) discard;   // the terraces and the arcade by someone on foot: ground-walls.js has them
    vec3 n = normalize(vN), up = upAt(vPos), spin = vec3(-up.z, 0.0, up.x), v = normalize(uEye - vPos);
    vec3 way = abs(n.y) > 0.5 ? spin : vec3(0.0, 1.0, 0.0);                                       // along the face
    float px = max(length(vec2(dFdx(x), dFdy(x))), 1e-3), py = max(length(vec2(dFdx(h), dFdy(h))), 1e-3), p1 = max(px, py);
    float sunUp = dot(up, uSun), sn = dot(n, uSun);
    float vis = sunReach(vPos + n * 0.5, EDGE), night = dusk(sunUp);
    // where the light that would fall on something set a metre back comes through the face's own plane, along and up
    vec2 slide = sn > 0.02 ? vec2(dot(uSun, way), sunUp) / sn : vec2(0.0);

    vec3 stone = vec3(0.56, 0.52, 0.45);
    float wear = 1.0;
  #if TIER > 0
    wear = 0.92 + 0.1 * vnoise(vec2(x * 0.021, h * 0.05)) + 0.08 * vnoise(vec2(x * 0.17, h * 0.012));
  #endif
    vec3 albedo = stone * wear, emit = vec3(0.0), nn = n;
    float shade = 1.0, glass = 0.0, leaf = 0.0;

    if (part > 3.5 && part < 4.5) {
      // A sealed block's front, or a side of it: x metres from its middle, w half its width.
      float w = vCell.x, top = vCell.y, style = floor(vCell.z), own = fract(vCell.z), u = vU + w;
      px = max(length(vec2(dFdx(vU), dFdy(vU))), 1e-3);
      p1 = max(px, py);
      // A storey 4 m high; the module of its openings, and the part of each, along and up, that is glass.
      float M = 3.4, H = ${f(STOREY)}, lo = 0.24, hi = 0.76, y0 = 0.22, y1 = 0.8;                 // flats: a window to a room
      if (style > 0.5 && style < 1.5) { M = 7.0; lo = 0.03; hi = 0.97; y0 = 0.38; y1 = 0.9; }     // bands of glass over white sills
      else if (style > 1.5 && style < 2.5) { M = 1.75; lo = 0.17; hi = 0.83; y0 = 0.05; y1 = 0.94; }   // glass behind fins
      else if (style > 2.5 && style < 3.5) { M = 5.2; lo = 0.1; hi = 0.9; y0 = 0.12; y1 = 0.86; } // loggias, a room's width and deep
      else if (style > 3.5 && style < 4.5) { M = 5.5; H = 8.0; lo = 0.04; hi = 0.96; y0 = 0.03; y1 = 0.97; }   // winter gardens: trees behind the panes
      else if (style > 5.5) { M = 2.6; H = 6.0; lo = 0.1; hi = 0.9; y0 = 0.06; y1 = 0.94; }        // the lifts' towers and the deck's gates
      float count = max(floor(2.0 * w / M), 1.0), m = 2.0 * w / count, f0 = h - FOOT - 14.0;
      float walk = floor(9.0 + 6.0 * fract(own * 5.3));                                            // every so many storeys a taller one, plain: a street in the air
      float gang = style > 3.5 ? 0.0 : share(f0, walk * H, 1.0 - 1.0 / walk, 1.0, py);
      float g = share(u, m, lo, hi, px) * share(f0, H, y0, y1, py) * (1.0 - 0.85 * gang);
      // its frame: corners, a cornice, a pier up the middle of the wide ones, a line of shadow under each storey's slab
      float pier = style > 0.5 && style < 1.5 ? 0.0 : share(u + 0.5 * m, m * floor(3.0 + 4.0 * fract(own * 3.7)), 0.0, 0.075, px);
      float frame = max(max(edge(w - abs(vU) - 1.4, px), edge(top - 3.2 - h, py)), pier);
      if (style > 5.5) frame = max(edge(w - abs(vU) - 2.6, px), edge(top - 5.0 - h, py));
      g *= (1.0 - frame) * step(FOOT + 14.0, h);
      vec3 wall = vStone * wear;
      if (style < 0.5) wall *= 1.0 - 0.16 * share(f0, H * 3.0, 0.0, 0.05, py);
      if (style > 0.5 && style < 1.5) wall = mix(wall, vec3(0.7, 0.69, 0.66), 0.55);
      if (style > 2.5 && style < 3.5) wall *= 1.0 - 0.35 * share(u, m, lo, hi, px) * share(f0, H, y0 - 0.1, y0, py);
      wall = mix(wall, vStone * 1.08, frame);
      wall *= 1.0 - 0.25 * edge(abs(h - top + 3.4) - 0.35, py);                                    // under the cornice
      // By night: in the flats a room here and a room there, two windows to a room; in the workshops floor by floor, or half
      // a floor; the same from far off as their mean.
      vec2 id = vec2(floor(u / m), floor(f0 / H));
      vec2 rm = vec2(style < 0.5 ? floor(id.x * 0.5) : style > 2.5 ? id.x : floor(id.x / max(floor(count * 0.5), 1.0)), id.y);
      float near = 1.0 - smoothstep(0.5, 1.2, max(px / m, py / H)), mid = 1.0 - smoothstep(0.5, 1.3, max(px / (4.0 * m), py / (3.0 * H)));
      float busy = 0.12 + 0.36 * fract(own * 7.31), room = hash12(rm + own * 91.0), some = hash12(floor(id / vec2(4.0, 3.0)) + own * 57.0 + 3.0);
      float part_ = busy * mix(1.0, 0.35 + 1.3 * some, mid);
      float lit = mix(part_, mix(0.035, 0.4 + 1.5 * sq(fract(room * 57.0)), step(1.0 - part_, room)) * (0.75 + 0.5 * hash12(id + 0.5)), near);
      vec3 tint = lampTint(mix(0.35 + 0.3 * fract(own * 17.0), fract(room * 13.0), near));
      vec3 pane = vec3(0.045, 0.054, 0.062);
      float on = night;
      if (sn < 0.0) on = max(on, 0.13);                                                            // the wall that never has the Sun: some lamps all day
      if (style > 3.5 && style < 4.5) {                                                            // a winter garden: leaves close behind the glass
        vec4 trees = garden(vU, f0, 16.0, own, p1);
        pane = trees.rgb;
        lit = trees.a * 0.95 + 1.5 * share(f0, 16.0, 0.93, 0.985, py);
        tint = vec3(0.6, 0.95, 0.27);
      }
      if (style > 6.5) { lit = 0.55 + 0.35 * fract(room * 57.0); tint = vec3(1.05, 1.0, 0.86); }
      emit += tint * g * lit * on * 1.55;
      emit += lampTint(0.4) * (1.0 - g) * busy * night * 0.05 * step(style, 4.5);                  // what the windows give the stone round them
      albedo = mix(wall, pane, g);
      glass = g;
      // the plinth: the reach's own tile, in a ribbon that runs on along the whole wall; under it the cornice and its light
      if (h < FOOT + 14.0) {
        float wave = 57.0 + 2.6 * sin(x * ${f(TAU / (BAY * 6))}) + 1.1 * sin(x * ${f(TAU / (BAY * 2.5))} + 1.0);
        vec3 tile = reachTile(x) * (0.8 + 0.4 * mix(0.5, hash12(floor(vec2(x / 0.9, h / 0.9))), 1.0 - smoothstep(0.3, 1.2, p1)));
        albedo = mix(mix(tile * 1.35, tile * 0.7, edge(h - wave, py)), vStone * 1.05, edge(min(h - 52.4, 62.6 - h), py));
        glass = 0.2 * edge(52.4 - h, py) * edge(h - 62.6, py);
        float sill = edge(h - 52.0, py);
        emit = vec3(1.0, 0.86, 0.66) * night * edge(abs(h - 51.0) - 0.4, py) * 4.0 + uGlow * 0.12 * night * (1.0 - sill);
        albedo = mix(albedo, vec3(0.62, 0.595, 0.54), sill);
        if (h < FOOT - 1.0) {   // a gate's foot, down to the deck: dressed stone in courses, a tall door between lamps, lit from the ground
          float q = abs(vU), door = edge(max(q - 5.0, h - 17.0), p1), leaf_ = share(vU + 5.0, 2.5, 0.0, 0.05, px);
          albedo = vStone * wear * (0.86 + 0.12 * hash12(floor(vec2((vU + 1.7 * mod(floor(h / 2.4), 2.0)) / 3.4, h / 2.4)) + 9.0)) * (1.0 - 0.3 * max(share(h, 2.4, 0.0, 0.05, py), share(vU + 1.7 * mod(floor(h / 2.4), 2.0), 3.4, 0.0, 0.03, px)));
          albedo = mix(albedo, vec3(0.1, 0.13, 0.15) * (1.0 - 0.4 * leaf_), door);
          emit = lampTint(0.45) * night * (0.34 * exp(-h / 13.0) * (1.0 - 0.6 * door) + 3.0 * edge(max(abs(q - 6.6) - 0.3, abs(h - 11.0) - 1.6), p1));
        }
      }
      // the lifts up to the yoke: two shafts of glass, lit, and their cars; the gates' long lights
      if (style > 5.5 && style < 6.5 && h > FOOT && abs(n.y) > 0.5) {
        float d = abs(abs(vU) - 15.0) - 6.0, in_ = edge(d, px), bars_ = max(share(h, 6.0, 0.0, 0.07, py), edge(abs(d + 0.4) - 0.4, px));
        float ride = 60.0 + 225.0 * (0.5 + 0.5 * sin(uTime * 0.05 + own * 40.0 + step(0.0, vU) * 2.6)), car = edge(abs(h - ride) - 3.2, py) * in_;
        albedo = mix(albedo, mix(vec3(0.05, 0.06, 0.07), vec3(0.45, 0.45, 0.44), bars_), in_);
        emit = mix(emit, vec3(1.0, 0.84, 0.62) * mix(0.08, 0.7, night) * (1.0 - bars_), in_) + vec3(1.0, 0.84, 0.62) * car * 4.0;
        glass = mix(glass, 1.0 - bars_, in_);
      }
      if (style > 6.5) emit += vec3(0.72, 0.84, 1.0) * edge(abs(abs(vU) - w + 4.6) - 0.55, px) * step(FOOT + 14.0, h) * mix(0.5, 5.0, night) * min(1.0, 1.1 / px);
      if (vCell.y > 250.0 && style < 5.5) emit += vec3(0.62, 0.78, 1.0) * edge(abs(h - top + 0.8) - 0.4, py) * night * 1.6 * min(1.0, 0.8 / py);   // the tall ones' brows

      // The shadow of the block beside it, where that stands further out: the way to the Sun from here, out through the
      // plane of the neighbour's side, is either within its depth and under its top or it is not. And the dark of the corner.
      float beforeW = max(w + vU, 0.0), afterW = max(w - vU, 0.0);   // held: a sample out past the edge would make exp() of it infinite
      if (abs(n.y) > 0.5) {
        if (sn > 0.02) {
          bool first = slide.x < 0.0;
          float ex = first ? vBeside.x : vBeside.z, tall = first ? vBeside.y : vBeside.w, off = first ? beforeW : afterW, s = max(abs(slide.x), 1e-3);
          if (ex > 0.0) shade *= 1.0 - edge(off - ex * s, px + 0.2) * edge(h + slide.y * off / s - tall, py + 0.2);
        }
        float dark = 0.42 * exp(-beforeW / max(0.8 * vBeside.x, 0.1)) * step(0.1, vBeside.x) * edge(h - vBeside.y, 4.0) + 0.42 * exp(-afterW / max(0.8 * vBeside.z, 0.1)) * step(0.1, vBeside.z) * edge(h - vBeside.w, 4.0);
        albedo *= 1.0 - dark;
      }
    } else if (part < 0.5) {
      if (h < ${f(AIR_TOP - 3)}) {
        // the arcade of gardens: one arch to a bay, deep, with green down its back and over its brow
        vec2 q = vec2(cell(x, BAY), h - 25.0);
        float a = arch(q, 7.4, 11.5), in_ = edge(a, p1);
        vec2 l = q + slide * 5.0;
        float reach = edge(arch(l, 7.4, 11.5), p1 + 0.6);
        float grown = smoothstep(0.35, 0.75, vnoise(vec2(x * 0.21, h * 0.16)) + LEAF - 0.5 + 0.25 * smoothstep(0.0, 12.0, q.y));
        albedo = mix(albedo, mix(stone * 0.5, vec3(0.05, 0.095, 0.028), 0.75), in_);
        leaf = max(in_ * 0.8, (1.0 - in_) * grown * (1.0 - smoothstep(0.5, 9.0, a)) * step(4.0, q.y));
        shade = mix(1.0, reach, in_);
        emit += uGlow * night * in_ * 0.7 * exp(-abs(q.y - 3.0) * 0.16);
      } else if (h < ${f(AIR_TOP + 2)}) {
        // the cornice at the top of the air, and the light along under it
        albedo = vec3(0.62, 0.595, 0.54);
        nn = normalize(n + up * 0.5);
        emit += vec3(1.0, 0.86, 0.66) * night * edge(abs(h - ${f(AIR_TOP - 2.4)}) - 0.45, py) * 5.0;
      } else {
        // The wall itself, behind the blocks: a giant order, 360 arches round the wheel, a degree to each, on piers that carry
        // their number. Each is a window right through the wall, 5 m deep to its glass, crossed by galleries of rooms: out of it
        // is the dark, and the Earth when it goes by; or it is glazed over a garden of trees. What is in the bay is found by the
        // way the eye looks into it, and the Sun by the way it comes.
        const float SILL = 66.0, SET = 5.0;
        float w = vCell.x;
        px = max(length(vec2(dFdx(vU), dFdy(vU))), 1e-3);
        p1 = max(px, py);
        if (h < 336.0) {
          float deg = floor(x / DEGREE), wide = n.y > 0.0 ? -1.0 : 1.0;                                // which wall: 1 the one at +y
          bool green = gardenArch(x, wide);
          vec2 q = vec2(cell(x, DEGREE), h);
          float a = max(arch(q, ARCH_W, ARCH_H), SILL - h), in_ = edge(a, p1), many = smoothstep(9.0, 30.0, p1);
          in_ = mix(in_, 0.76 * smoothstep(SILL - p1, SILL + p1, h) * (1.0 - smoothstep(ARCH_H - p1, ARCH_H + 40.0 + p1, h)), many);   // from far off, their mean
          float pier = DEGREE * 0.5 - abs(q.x);                                                       // m from the pier's middle
          albedo = vec3(0.64, 0.55, 0.425) * wear * (1.0 - 0.1 * share(h, 7.1, 0.0, 0.05, py));
          albedo *= 1.0 + 0.1 * edge(pier - 2.6, px) - 0.22 * edge(abs(pier - 2.9) - 0.3, px) * step(SILL, h);          // a flat shaft up it, its edges cut in
          albedo = mix(albedo, vec3(0.72, 0.65, 0.53), edge(abs(a - 1.6) - 1.6, p1) * step(ARCH_H - 4.0, h));           // the arch's own ring
          albedo *= 1.0 - 0.3 * edge(abs(h - ARCH_H + 6.0) - 0.4, py) * (1.0 - in_) - 0.3 * edge(abs(h - ARCH_H) - 0.4, py) * (1.0 - in_);
          float disc = length(vec2(pier, h - 316.0)) - 5.4;                                           // between each two arches a round window
          albedo = mix(albedo, vec3(0.05, 0.06, 0.07), edge(disc, p1));
          albedo *= 1.0 - 0.35 * edge(abs(disc - 0.9) - 0.4, p1);
          float tenth = step(mod(floor(x / DEGREE + 0.5) + 0.5, 10.0), 1.0);
          emit += mix(uGlow * 0.9, vec3(0.55, 0.75, 1.0) * 2.4, tenth) * edge(disc, p1) * night;
          if (h > 70.0 && h < 82.0) {                                                                 // the degree, on its pier
            float no = mod(floor(x / DEGREE + 0.5), 360.0), xx = mod(x + DEGREE * 0.5, DEGREE) - DEGREE * 0.5;
            vec2 r = vec2(-wide * xx / 3.6 + 1.72, (h - 71.0) / 6.6);
            float marks = figure(r, floor(no / 100.0)) + figure(r - vec2(1.22, 0.0), floor(mod(no, 100.0) / 10.0)) + figure(r - vec2(2.44, 0.0), mod(no, 10.0));
            albedo = mix(albedo, vec3(0.1, 0.1, 0.105), marks * (1.0 - smoothstep(0.6, 2.4, p1)));
          }
          emit += lampTint(0.35) * (1.0 - in_) * step(SILL, h) * night * 0.42 * exp(-(h - SILL) / 70.0) * (0.3 + 0.7 * edge(pier - 4.0, 3.0));   // lit from their feet
          if (wide > 0.0 && in_ < 1.0) {                                                              // and climbers go up its piers, some to the arches' heads
            float to = 80.0 + 230.0 * sq(hash12(vec2(floor(x / DEGREE + 0.5), 5.0))), up_ = (h - 60.0) / to;
            float n0 = vnoise(vec2(x * 0.09, h * 0.045)), n1 = mix(0.6 * vnoise(vec2(x * 0.42, h * 0.3)) + 0.4 * vnoise(vec2(x * 1.7, h * 1.1)), 0.5, smoothstep(2.0, 7.0, p1));
            float on = smoothstep(0.0, 0.05, 0.62 * n0 + 0.38 * n1 + 0.06 - 0.75 * up_ * up_) * step(64.0, h) * (1.0 - in_);
            vec3 leafy = CLIMBER * (0.5 + 1.15 * mix(vnoise(vec2(x, h) * 0.95), 0.5, smoothstep(1.0, 4.0, p1))) * (0.75 + 0.5 * n1);
            albedo = mix(albedo, leafy, on);
          }
          if (in_ > 0.0) {
            vec3 e = vec3(dot(-v, way), dot(-v, up), max(dot(-v, -n), 0.03));
            vec2 b = q + e.xy / e.z * SET;                                                            // where the look meets the glass
            float ab = max(arch(b, ARCH_W, ARCH_H), SILL - b.y), back = max(edge(ab, p1), many), clear_;
            vec3 bay, glow_;
            if (green) {                                                                              // a garden: trees on five floors, behind one great window
              vec4 trees = garden(q.x + e.x / e.z * 3.0, h - SILL + e.y / e.z * 3.0, 43.6, hash12(vec2(deg, wide)), p1);
              float r_ = length(vec2(q.x, max(h - ARCH_H, 0.0)));
              float bar = max(share(q.x + ARCH_W, 2.0 * ARCH_W / 8.0, 0.0, 0.055, px) * (1.0 - step(ARCH_H, h)), share(h - SILL, 10.9, 0.0, 0.045, py) * (1.0 - step(ARCH_H, h)));
              if (h > ARCH_H) bar = max(share(atan(q.x, h - ARCH_H) + 0.13, 0.3927, 0.0, 0.07, p1 / max(r_, 1.0)), edge(abs(r_ - 17.0) - 0.4, p1));
              float sash = max(bar, max(edge(abs(abs(q.x) - 11.8) - 0.9, px), edge(abs(a + 0.9) - 0.9, p1)));
              bay = mix(trees.rgb, vec3(0.5, 0.48, 0.42), sash);
              glow_ = growing(trees, hash12(vec2(deg, wide))) * (1.0 - sash) * night;
              back = 1.0;
              clear_ = 1.0 - sash;
            } else {
              vec2 bars_ = leads(b, 0.05, 36.0, px, py);
              vec4 inn = rooms(b, deg * 7.0 + wide, px, py);
              float solid_ = max(bars_.x, bars_.y);
              bay = mix(vec3(0.02, 0.024, 0.03), mix(vec3(0.15, 0.135, 0.11), mix(vec3(0.44, 0.39, 0.31), vec3(0.03, 0.036, 0.042), inn.a), bars_.y), solid_);
              glow_ = inn.rgb * inn.a * bars_.y * night * 1.5 + lampTint(0.4) * bars_.y * (1.0 - inn.a) * night * 0.07;
              glow_ += spaceSeen(-v, 0.01) * (1.0 - solid_) * 0.85;                                   // out through it
              clear_ = 1.0 - solid_;
            }
            if (wide > 0.0) {                                                                         // on the wall that faces the Sun, plants hang from every gallery's rail
              float below = 36.0 - mod(b.y - 66.0 - 3.6, 36.0), drop = 15.0 * vnoise(vec2(b.x * 0.21 + deg * 9.0, floor((b.y - 69.6) / 36.0) * 5.3)) * (0.2 + 0.7 * vnoise(vec2(b.x * 0.9, deg)) + 0.35 * vnoise(vec2(b.x * 3.1, deg)));
              float hang = mix(edge(below - drop, py + 0.6), 0.16, smoothstep(5.0, 16.0, py)) * step(66.0, b.y) * (green ? 0.0 : 1.0);
              vec3 leafy = CLIMBER * (0.55 + 1.1 * mix(vnoise(b * 0.9), 0.5, smoothstep(1.0, 4.0, p1)));
              bay = mix(bay, leafy, hang);
              glow_ *= 1.0 - 0.8 * hang;
              clear_ *= 1.0 - hang;
            }
            // the bay's side, where the look ends on that: how deep it is there, and which way it faces
            float t = clamp(a / min(a - ab, -1e-3), 0.0, 1.0);
            vec2 m = mix(q, b, t), nr = m.y > ARCH_H ? -normalize(vec2(m.x, m.y - ARCH_H) + 1e-4) : vec2(-sign(m.x), 0.0);
            vec3 side3 = way * nr.x + up * nr.y;
            float sideLit = edge(max(arch(m + slide * t * SET * 1.02, ARCH_W, ARCH_H), 0.0) - 0.05, p1 + 0.3);
            vec3 side_ = vec3(0.6, 0.52, 0.405) * (0.75 + 0.25 * (1.0 - t));
            float backLit = green ? 1.0 : edge(arch(b + slide * SET, ARCH_W, ARCH_H), p1 + 0.4);
            shade = mix(1.0, mix(1.0, backLit, back), in_);
            albedo = mix(albedo, mix(side_, bay, back), in_);
            nn = normalize(mix(nn, side3, in_ * (1.0 - back) * sideLit));
            if (back < 0.5 && in_ > 0.5) shade = sideLit;
            emit = mix(emit, glow_ * back, in_);
            glass = max(glass, clear_ * in_);
          }
          if (h < 64.0) {
            float wave = 57.0 + 2.6 * sin(x * ${f(TAU / (BAY * 6))}) + 1.1 * sin(x * ${f(TAU / (BAY * 2.5))} + 1.0);
            vec3 tile = reachTile(x) * (0.8 + 0.4 * mix(0.5, hash12(floor(vec2(x / 0.9, h / 0.9))), 1.0 - smoothstep(0.3, 1.2, p1)));
            albedo = mix(mix(tile * 1.35, tile * 0.7, edge(h - wave, py)), albedo, edge(min(h - 52.4, 62.6 - h), py));
          }
        } else {
          // the parapet: a skirt of copper with standing seams, a coping, the lamps
          float r = cell(x, BAY / 4.0) / (BAY / 4.0), fade = 1.0 - smoothstep(0.8, 3.0, px);
          nn = normalize(n + way * 0.75 * sin(r * 6.2831853) * fade);
          float old = vnoise(vec2(x * 0.06, h * 0.02)) * 0.6 + 0.4 * vnoise(vec2(x * 0.31, h * 0.05));                        // copper long gone green, streaked down from the coping
          albedo = mix(vec3(0.13, 0.27, 0.225), vec3(0.3, 0.42, 0.345), old) * (0.94 + 0.1 * wear) * (1.0 - 0.3 * edge(abs(h - 338.0) - 1.2, py));
          albedo = mix(albedo, vec3(0.19, 0.115, 0.06), 0.5 * smoothstep(0.7, 0.9, old) * smoothstep(340.0, 362.0, h) * (1.0 - smoothstep(1.0, 4.0, p1)));
          albedo = mix(albedo, vec3(0.68, 0.6, 0.475), edge(366.0 - h, py));
          emit += vec3(0.8, 0.9, 1.0) * edge(${f(TALL - 1.4)} - h, py) * min(1.0, 2.8 / py) * 1.1;
        }
        if (sn > 0.02) {
          bool first = slide.x < 0.0;
          float ex = first ? vBeside.x : vBeside.z, tall = first ? vBeside.y : vBeside.w, off = first ? w + vU : w - vU, s = max(abs(slide.x), 1e-3);
          if (ex > 0.0) shade *= 1.0 - edge(off - ex * s, px + 0.2) * edge(h + slide.y * off / s - tall, py + 0.2);
        }
        float dark = 0.45 * exp(-max(w + vU, 0.0) / max(0.7 * vBeside.x, 0.1)) * step(0.1, vBeside.x) * edge(h - vBeside.y, 4.0) + 0.45 * exp(-max(w - vU, 0.0) / max(0.7 * vBeside.z, 0.1)) * step(0.1, vBeside.z) * edge(h - vBeside.w, 4.0);
        albedo *= 1.0 - dark;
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
      emit += uGlow * night * in_ * 1.1 * exp(-max(q.y - 1.0, 0.0) * 0.3);
    } else if (part < 2.5) {
      // a terrace: a parapet and a path along its edge, and beds behind
      float d = h;                                                                                // m in from its edge
      float g = vnoise(vec2(x * 0.7, d * 0.9)), g2 = vnoise(vec2(x * 2.7, d * 2.9));
      vec3 bed = mix(vec3(0.045, 0.095, 0.026), vec3(0.11, 0.16, 0.045), g) * (0.75 + 0.5 * g2);
      float fl = hash12(floor(vec2(x / 7.0, d / 3.0)));
      bed = mix(bed, mix(vec3(0.4, 0.08, 0.12), vec3(0.45, 0.36, 0.06), step(0.5, fract(fl * 7.0))), step(0.72, fl) * smoothstep(0.55, 0.75, g2) * 0.7);
      albedo = mix(bed, vec3(0.42, 0.37, 0.29), edge(d - 3.2, py));
      albedo = mix(albedo, stone * 1.1, edge(d - 0.7, py));
    } else if (part > 5.5) {
      // a block's roof, or the underside where it stands out over the cornice: plate, hatches, a lamp at the edge under it
      albedo = vec3(0.3, 0.3, 0.295) * (0.85 + 0.3 * hash12(floor(vec2(x, h) / 7.0) + 3.0));
      if (dot(n, up) < 0.0) { albedo = vStone * 0.8; emit += uGlow * night * 0.35; }
    } else {
      // a yoke: a bridge of glass between two plated booms, wall to wall, its floors lit, and rows of lamps under it
      // that light what it crosses. x is across the band, h over its underside (or, under and on top, from its middle).
      float nu = dot(n, up), side = step(abs(nu), 0.5), under = step(nu, -0.9), bev = (1.0 - side) * step(abs(nu), 0.9);
      albedo = vec3(0.6, 0.595, 0.57) * (0.9 + 0.12 * vnoise(vec2(x * 0.05, h * 0.2))) * (1.0 - 0.22 * max(lineAt(x, 23.5, 0.16, px), lineAt(h, 8.0, 0.12, py)));
      float deep = side * edge(abs(h - 20.0) - 9.5, py), brace = abs(cell(x, 23.5));
      float diag = abs(abs(cell(x, 47.0)) - (h - 10.5) * 1.18) * 0.65;                             // the web of the girder, before the glass
      float web = max(edge(diag - 0.7, p1), max(edge(brace - 0.6, px), edge(abs(h - 20.0) - 0.35, py)));
      float win = deep * (1.0 - web), who = hash12(vec2(floor(x / 4.7), floor((h - 10.5) / 4.75)));
      albedo = mix(albedo, mix(vec3(0.035, 0.045, 0.05), vec3(0.5, 0.5, 0.48), web), deep);
      emit += mix(uGlow, vec3(1.0, 0.86, 0.66), 0.6) * win * mix(0.06, 1.2, night) * mix(0.7, 0.35 + 0.75 * who, 1.0 - smoothstep(1.5, 4.7, px)) * (1.0 - 0.6 * lineAt(x, 4.7, 0.3, px));
      glass = win;
      float lamp = share(x, 11.75, 0.406, 0.594, px) * share(abs(h) - 17.0 + 5.0, 10.0, 0.39, 0.61, py) * step(abs(abs(h) - 17.0), 5.0);
      emit += under * vec3(1.0, 0.9, 0.74) * lamp * mix(0.3, 7.0, night);
      emit += bev * vec3(1.0, 0.86, 0.66) * edge(abs(fract(h / 8.0) - 0.5) * 8.0 - 0.3, py) * mix(0.0, 1.2, night) * step(nu, 0.0);
    }

    if (leaf > 0.0) {
      float g = vnoise(vec2(x * 1.9, h * 1.7)), k = smoothstep(0.15, 0.75, leaf + (g - 0.5) * 0.7 * (1.0 - smoothstep(0.5, 2.0, p1)));
      albedo = mix(albedo, mix(vec3(0.035, 0.075, 0.02), vec3(0.1, 0.15, 0.04), g), k);
      nn = normalize(nn + (way * (vnoise(vec2(x * 1.3 + 5.0, h * 1.3)) - 0.5) + up * (g - 0.35)) * k * 0.9);
    }
    float lit_ = vis * shade;
    vec3 colour = albedo * (uSunLight * max(dot(nn, uSun), 0.0) * lit_ + FILL(vPos, nn) * (0.6 + 0.4 * shade)) + emit;
    if (part < 0.5 || (part > 1.5 && part < 2.5)) colour += albedo * uGlow * night * 0.12 * exp(-max(h - (part < 0.5 ? 24.0 : 0.0), 0.0) * 0.06);
  #if TIER > 0
    if (glass > 0.0) {   // what the glass mirrors: the Sun in one pane after another, the Earth, the lit land below
      vec2 tilt = (hash22(floor(vec2(x / 3.8, h / 4.0)) + 0.5) - 0.5) * 0.012;
      vec3 r = reflect(-v, normalize(n + way * tilt.x + up * tilt.y));
      float fres = 0.05 + 0.75 * graze(max(dot(v, n), 0.0));
      vec3 seen = uEarthLight * vec3(0.55, 0.75, 1.0) * 1.2 * smoothstep(0.32, 0.45, dot(r, uEarth));
      seen += vec3(0.1, 0.13, 0.07) * (1.0 - smoothstep(-0.4, 0.1, dot(r, up))) * (uSunLight * max(sunUp, 0.0) * 0.6 + uLamp);
      colour += glass * fres * seen + glass * uSunLight * lit_ * (18.0 * pow(max(dot(r, uSun), 0.0), 2600.0) + 0.5 * pow(max(dot(r, uSun), 0.0), 90.0));
    }
  #endif
    ${RING_OUT}
  }
`;

// Faces, four corners each, with where they are on the wall and what they belong to.
const NONE = [0, 1, 0, 0], ALONE = [0, 0, 0, 0], PALE = [0.56, 0.52, 0.45];
class Faces {
  constructor() { this.pos = []; this.nor = []; this.at = []; this.cell = []; this.beside = []; this.stone = []; this.idx = []; }
  // at: per corner [along, up, part]; cells: per corner aCell, or one for all
  quad(pts, n, ats, cells = NONE, beside = ALONE, stone = PALE) {
    const o = this.pos.length / 3, d = (a, b) => [0, 1, 2].map((i) => b[i] - a[i]), [a, b] = [d(pts[0], pts[1]), d(pts[0], pts[2])];
    const out = (a[1] * b[2] - a[2] * b[1]) * n[0] + (a[2] * b[0] - a[0] * b[2]) * n[1] + (a[0] * b[1] - a[1] * b[0]) * n[2] >= 0;   // wound to face the way it faces
    pts.forEach((p, i) => {
      this.pos.push(...p);
      this.nor.push(...n);
      this.at.push(...ats[i]);
      this.cell.push(...(Array.isArray(cells[0]) ? cells[i] : cells));
      this.beside.push(...beside);
      this.stone.push(...stone);
    });
    if (out) this.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    else this.idx.push(o, o + 2, o + 1, o, o + 3, o + 2);
  }
  geometry() {
    const g = new THREE.BufferGeometry(), set = (name, list, k) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, k));
    set('position', this.pos, 3); set('normal', this.nor, 3); set('aAt', this.at, 3); set('aCell', this.cell, 4); set('aBeside', this.beside, 4); set('aStone', this.stone, 3);
    g.setIndex(this.idx);
    return g;
  }
}

const P = (s, y, h) => { const a = s / RF, r = RF - h; return [r * Math.sin(a), y, r * Math.cos(a)]; };
const upOf = (s) => [-Math.sin(s / RF), 0, -Math.cos(s / RF)], spinOf = (s) => [Math.cos(s / RF), 0, -Math.sin(s / RF)];

// The town on one wall: each block's front, its sides where they show, its roof and its underside, its crown; and the wall
// behind, a face to each cell, each told how far its neighbours stand out from it, for their shadows.
function town(G, side, tier) {
  const cells = wallCells()[side], n = cells.length, inward = [0, -side, 0];
  const own = (c) => c.style + Math.min(0.998, c.own);
  const rel = (c, d, o) => { const e = o.depth - (o.plane - c.plane) - d; return e > 0.5 ? [e, o.top] : [0, 0]; };   // a neighbour's lead over a face d out from c's wall, and its top
  const slab = (c, s0, s1, d, h0, h1, before, after, crown) => {
    const m = (s0 + s1) / 2, w = (s1 - s0) / 2, y = side * (c.plane - d), key = own(c);
    const cell = (u) => [u, w, h1, key];
    G.quad([P(s0, y, h0), P(s1, y, h0), P(s1, y, h1), P(s0, y, h1)], inward, [[s0, h0, PART.block], [s1, h0, PART.block], [s1, h1, PART.block], [s0, h1, PART.block]],
      [cell(-w), cell(w), cell(w), cell(-w)], crown ? ALONE : [...rel(c, d, before), ...rel(c, d, after)], c.stone);
    // its sides, from the wall out to its front, where a neighbour does not hide them
    for (const [s, g, o] of [[s0, -1, before], [s1, 1, after]]) {
      const lead = o.depth - (o.plane - c.plane), back = side * (crown ? c.plane : Math.max(c.plane, o.plane)), D = Math.abs(back - y) / 2;
      if (!crown && lead >= d - 0.01 && o.top >= h1) continue;
      const nn = spinOf(s).map((x) => x * g), ce = (u) => [u, D, h1, key];
      G.quad([P(s, back, h0), P(s, y, h0), P(s, y, h1), P(s, back, h1)], nn, [[s, h0, PART.block], [s + 2 * D, h0, PART.block], [s + 2 * D, h1, PART.block], [s, h1, PART.block]], [ce(-D), ce(D), ce(D), ce(-D)], ALONE, c.stone);
    }
    const lid = (h, nn) => G.quad([P(s0, side * c.plane, h), P(s1, side * c.plane, h), P(s1, y, h), P(s0, y, h)], nn, [[s0, 0, PART.top], [s1, 0, PART.top], [s1, d, PART.top], [s0, d, PART.top]], NONE, ALONE, c.stone);
    lid(h1, upOf(m));
    if (!crown) lid(h0, upOf(m).map((x) => -x));
  };
  for (let i = 0; i < n; i++) {
    const c = cells[i], before = cells[(i + n - 1) % n], after = cells[(i + 1) % n];
    if (c.depth <= 0) continue;
    const foot = c.style === STYLE.gate ? 0 : WALL_FOOT;
    slab(c, c.s0, c.s1, c.depth, foot, c.top, before, after, false);
    if (c.crown && tier > 0) slab(c, c.s0 + c.crown.inset, c.s1 - c.crown.inset, c.crown.depth, c.top, c.crown.top, before, after, true);
  }
  for (let i = 0; i < n; i++) {   // the wall behind them, from the cornice or from the block's roof
    const c = cells[i], before = cells[(i + n - 1) % n], after = cells[(i + 1) % n], w = (c.s1 - c.s0) / 2, y = side * c.plane;
    const h0 = c.depth > 0 ? c.top : WALL_FOOT, cell = (u) => [u, w, c.depth, own(c)];
    G.quad([P(c.s0, y, h0), P(c.s1, y, h0), P(c.s1, y, TALL), P(c.s0, y, TALL)], inward, [[c.s0, h0, PART.wall], [c.s1, h0, PART.wall], [c.s1, TALL, PART.wall], [c.s0, TALL, PART.wall]],
      [cell(-w), cell(w), cell(w), cell(-w)], [...rel(c, 0, before), ...rel(c, 0, after)], c.stone);
  }
}

// The walls, terraces, the deck's sides, the yokes: one mesh. maps: the land's (ring-open.js); around: segments round the
// band (quality.js, ring.around).
export function wallMesh(light, maps, around, tier) {
  const G = new Faces(), land = ROUND - (DECK_S1 - DECK_S0);
  const round = Math.round(Math.max(210, around * 0.6) * (land / ROUND));   // no fewer: the chord of a longer piece leaves the floor by half a metre, and daylight shows under the terraces
  const strip = (from, to, n, f) => { for (let i = 0; i < n; i++) f(from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n); };
  for (const side of [-1, 1]) {
    const inward = [0, -side, 0];
    const upright = (a, b, y, h0, h1, part, base = 0) => G.quad([P(a, y, h0), P(b, y, h0), P(b, y, h1), P(a, y, h1)], inward, [[a, h0 - base, part], [b, h0 - base, part], [b, h1 - base, part], [a, h1 - base, part]]);
    town(G, side, tier);
    strip(DECK_S1, DECK_S1 + land, round, (a, b) => upright(a, b, side * EDGE, STEPS * STEP_M - 1, WALL_FOOT, PART.wall));
    strip(DECK_S1, DECK_S1 + land, round, (a, b) => {
      for (let k = 0; k < STEPS; k++) {
        const y0 = side * (LAND + k * STEP_W), y1 = side * (LAND + (k + 1) * STEP_W), h = STEP_M * (k + 1);
        upright(a, b, y0, k ? h - STEP_M - 0.6 : -2.5, h + 0.9, PART.riser, h - STEP_M);
        G.quad([P(a, y0, h), P(b, y0, h), P(b, y1, h), P(a, y1, h)], upOf((a + b) / 2), [[a, 0, PART.tread], [b, 0, PART.tread], [b, STEP_W, PART.tread], [a, STEP_W, PART.tread]]);
      }
    });
    for (const [s, g] of [[DECK_S0, 1], [DECK_S1, -1]]) {   // the ends of the terraces' steps, seen from the deck
      const n = spinOf(s).map((x) => x * g);
      for (let k = 0; k < STEPS; k++) {
        const y0 = side * (LAND + k * STEP_W), y1 = side * (LAND + (k + 1) * STEP_W), h = STEP_M * (k + 1) + 0.9;
        G.quad([P(s, y0, -2), P(s, y1, -2), P(s, y1, h), P(s, y0, h)], n, [[0, 0, PART.top], [STEP_W, 0, PART.top], [STEP_W, h, PART.top], [0, h, PART.top]]);
      }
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
  const m = new THREE.Mesh(G.geometry(), new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { TIER: tier }, uniforms: { ...light, uColour: { value: maps.colour }, uDistance: { value: maps.distance } } }));
  m.frustumCulled = false;
  m.name = 'open.walls';
  return m;
}
