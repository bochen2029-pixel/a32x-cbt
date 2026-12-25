// The open Ring's ground: the band's floor from the deck's one end round to its other, in patches, each drawn fine
// near the eye and coarse far off, raised to the plan's heights in the vertex shader and coloured in the fragment
// shader from the three maps (ring-land-paint.js). Water, ways, crops, paving, the woods' crowns and the shadows of
// everything that stands are all the one shader's, so the whole land is three draws however far one looks. MIT.

import * as THREE from 'three';
import { CODE } from './ring-land-paint.js';
import { DECK_S0, DECK_S1, EDGE, LAND, RF, ROUND, WATER_M } from './ring-land.js';
import { RING_LIGHT, RING_OUT } from './ring-light.js';
import { MIST } from './ring-mist.js';

const f = (x) => { const t = Number(x).toFixed(8).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };
const decode = (code, v) => `(${v} * ${f(code.span)} + ${f(code.from)})`;

export const PLAN = /* glsl */ `
  uniform sampler2D uDistance;
  const float WATER = ${f(WATER_M)};
  vec2 planUv(vec2 sc) { return vec2(sc.x * ${f(1 / ROUND)}, sc.y * ${f(1 / (2 * EDGE))} + 0.5); }
`;

// What another surface laid on the land needs to stand in the land's own shadows and lamplight: the maps, and the walk
// toward the Sun over the heights in them. After RING_LIGHT.
export const LAND_REACH = /* glsl */ `
  ${PLAN}
  uniform sampler2D uColour;
  // How much of the Sun what stands on the land lets by: a walk toward the Sun over the map of heights, as far as the
  // tallest thing there could throw a shadow. el: the Sun's climb over the floor for a metre along it; way: which way.
  float landReach(vec2 sc, float h, float el, vec2 way, float lod) {
  #if TIER == 0
    const int N = 1;
  #elif TIER == 1
    const int N = 5;
  #else
    const int N = 9;
  #endif
    float far = min(22.0 / max(el, 0.05), 150.0), dim = 0.0;
    for (int i = 0; i < N; i++) {
      float x = (float(i) + 0.75) / float(N), d = far * x * (0.35 + 0.65 * x);
      float top = textureLod(uDistance, planUv(sc + way * d), lod).b * ${f(CODE.top.span)};
      dim = max(dim, smoothstep(0.2, 1.6 + 0.05 * d, top - (h + d * el)));
    }
    return 1.0 - 0.9 * dim;
  }
`;

// What is seen of the band from across it or through it, blurred by as much as one look takes in: for the water's mirror, and
// for the windows in the rim walls. After RING_LIGHT and PLAN, with uColour the land's colour.
export const SEEN = /* glsl */ `
  // the Earth, 136 degrees wide, or the dark, a way d out of the wheel
  vec3 spaceSeen(vec3 d, float rough) {
    float c = dot(d, uEarth);
    return uEarthLight * vec3(0.55, 0.75, 1.0) * 1.3 * smoothstep(0.34 - rough, 0.42 + rough, c);
  }
  // A rim wall at (s, h), side which: by day its arches and its blocks in the Sun or out of it, by night their windows;
  // spread the metres of it one look takes in, over which its lights are spread as well.
  vec3 wallSeen(float s, float h, float side, vec3 at, float spread) {
    vec4 k = textureLod(uSkyline, vec2(s / ${f(ROUND)}, 0.5), clamp(log2(spread / 15.0), 0.0, 4.0));
    vec2 sky = side > 0.0 ? k.ba : k.rg;
    float x = abs(fract(s / ${f(ROUND / 360)}) - 0.5) * ${f(ROUND / 360)}, e = 2.0 + spread, up_ = smoothstep(66.0 - e, 66.0 + e, h) * (1.0 - smoothstep(300.0 - e, 322.0 + e, h));
    float arch_ = up_ * mix(1.0 - smoothstep(35.5 - min(e, 35.0), 35.5 + e, x), 0.8, smoothstep(12.0, 40.0, spread));
    float block = 1.0 - smoothstep(sky.x * 400.0 - e, sky.x * 400.0 + e, h), grown = step(0.0, side) * (1.0 - smoothstep(110.0, 300.0, h));
    vec3 stone = mix(mix(vec3(0.6, 0.52, 0.4), vec3(0.07, 0.12, 0.035), 0.75 * grown), vec3(0.12, 0.125, 0.12), arch_);   // on the wall at +y, its piers grown over
    stone = mix(stone, vec3(0.44, 0.42, 0.37), block * step(52.0, h));
    stone = mix(vec3(0.07, 0.12, 0.04), stone, smoothstep(22.0 - 0.5 * e, 34.0 + 0.5 * e, h));                    // the terraces
    stone = mix(stone, vec3(0.21, 0.34, 0.28), smoothstep(336.0 - e, 336.0 + e, h));                               // the parapet's copper
    vec3 seen = stone * (uSunLight * max(-side * uSun.y, 0.0) * wallReach(at, EDGE, 8.0) + fillLight(at, vec3(0.0, -side, 0.0)));
    return seen + (uGlow * 2.1 * wallGlow(s, h, side, clamp(log2(spread / 15.0), 0.0, 4.0)) + vec3(0.5, 0.36, 0.21) * 16.0 / (16.0 + spread) * (1.0 - smoothstep(2.0, 18.0 + spread, abs(h - 44.0)))) * dusk(dot(upAt(at), uSun));
  }
  // The land at g, by the maps: in the Sun or out of it, and by night under its lamps.
  vec3 landSeen(vec3 g, float spread) {
    vec3 up = upAt(g);
    vec4 c = textureLod(uColour, planUv(vec2(atan(g.x, g.z) * RF, clamp(g.y, -EDGE, EDGE))), clamp(log2(spread / 3.8), 0.0, 7.0));
    float sunUp = dot(up, uSun);
    return c.rgb * (uSunLight * max(sunUp, 0.0) * wallReach(g, EDGE, 10.0) + uSunLight * 0.07 * smoothstep(-0.06, 0.34, sunUp) + uLamp * 1.1) + uGlow * c.a * (0.25 + c.rgb) * dusk(sunUp);
  }
  // What a look finds in the valley that comes in at p, on the inner face of one rim wall, along d: its floor, the wall across,
  // or over that the dark; hit: where. far: m the look has come before that; cone: how much it widens for each metre.
  vec3 valleySeen(vec3 p, vec3 d, float far, float cone, out vec3 hit) {
    float side = d.y < 0.0 ? -1.0 : 1.0, tw = (EDGE - side * p.y) / max(abs(d.y), 1e-3);
    float A = max(dot(d.xz, d.xz), 1e-6), B = dot(p.xz, d.xz), C = dot(p.xz, p.xz) - RF * RF, tf = (-B + sqrt(max(B * B - A * C, 0.0))) / A;
    hit = p + min(tf, tw) * d;
    if (tf < tw) return landSeen(hit, max((far + tf) * cone, 1.0));
    vec3 q = hit;
    float h = RF - length(q.xz), s = max((far + tw) * cone, 1.0);
    return mix(wallSeen(atan(q.x, q.z) * RF, clamp(h, 0.0, 380.0), side, q, s), spaceSeen(d, 0.02), smoothstep(380.0 - s, 380.0 + s, h));
  }
`;

// The craft's own shadow on the land and the deck. After RING_LIGHT.
export const CRAFT_REACH = /* glsl */ `
  uniform vec3 uCraft;         // where the craft is, and its nose and right wing, in the Ring's frame
  uniform vec3 uNose;
  uniform vec3 uWing;
  // The craft's shadow: the Sun's ray from p, how near it passes, in the craft's own plan, a delta 34 m by 18.
  float craftReach(vec3 p) {
    vec3 d = uCraft - p;
    float t = dot(d, uSun);
    if (t < 0.0 || t > 6000.0) return 1.0;
    vec3 m = p + t * uSun - uCraft;
    if (dot(m, m) > 900.0) return 1.0;
    vec3 roof = cross(uWing, uNose);
    float k = dot(uSun, roof);
    m -= uSun * (dot(m, roof) / (abs(k) > 0.15 ? k : 0.15 * sign(k + 1e-6)));    // onto the plane of the wings
    float x = dot(m, uNose), y = abs(dot(m, uWing)), soft = 0.25 + 0.0047 * t;
    float half_ = mix(9.0, 1.2, clamp((x + 14.0) / 30.0, 0.0, 1.0));              // the wing's half-width there
    float in_ = min(min(half_ - y, x + 17.0), 17.0 - x);
    return 1.0 - 0.92 * smoothstep(-soft, soft, in_);
  }
`;

const VERTEX = /* glsl */ `
  #if TIER == 0
  ${RING_LIGHT}
  varying vec4 vHaze;          // at low, what changes slowly over the ground is worked out at the patch's corners: the air before it,
  varying vec3 vFill;          // and all the light on it but the Sun's
  #endif
  attribute vec4 aAt;          // the patch: its s and c, and the sine and cosine of its angle round the Ring
  uniform vec2 uPatch;         // its length and width
  varying vec2 vPlan;
  varying vec3 vPos;
  ${PLAN}
  void main() {
    vec2 sc = aAt.xy + position.xy * uPatch;
    vec4 D = textureLod(uDistance, planUv(sc), 0.0);
    float wet = ${decode(CODE.water, 'D.r')}, g = ${decode(CODE.ground, 'D.a')};
    float h = mix(g, WATER, smoothstep(-1.0, 1.0, wet)) - 7.0 * position.z;   // position.z: 1 along the skirt that hides the cracks between a fine patch and a coarse one
    // The angle past the patch's own, a sixteenth of a radian at most, by its series: a graphics card owes sin() and
    // cos() to 1 part in 2,048 only, which 5 km from the axis is over two metres, and the lawns would float.
    float da = position.x * uPatch.x / ${f(RF)}, d2 = da * da, sn = da * (1.0 - d2 / 6.0 * (1.0 - d2 / 20.0)), cs = 1.0 - d2 * 0.5 * (1.0 - d2 / 12.0 * (1.0 - d2 / 30.0)), r = ${f(RF)} - h;
    vPlan = sc;
    vPos = vec3(r * (aAt.z * cs + aAt.w * sn), sc.y, r * (aAt.w * cs - aAt.z * sn));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vPos, 1.0);
  #if TIER == 0
    vHaze = airLight(vPos, wallReach(vPos, EDGE));
    vFill = fillLight(vPos, upAt(vPos));
  #endif
  }
`;

const FRAGMENT = /* glsl */ `
  ${RING_LIGHT}
  ${MIST}
  ${LAND_REACH}
  ${SEEN}
  uniform sampler2D uDetail;
  ${CRAFT_REACH}
  varying vec2 vPlan;
  varying vec3 vPos;
  #if TIER == 0
  varying vec4 vHaze;
  varying vec3 vFill;
  #endif

  // A line of half-width w every period along x, filtered to a pixel b wide.
  float bars(float x, float period, float w, float b) {
    float d = abs(x - period * floor(x / period + 0.5));
    b = max(b, 1e-3);
    float one = clamp((min(d + b * 0.5, w) - max(d - b * 0.5, -w)) / b, 0.0, 1.0);
    return mix(one, 2.0 * w / period, smoothstep(period * 0.25, period, b));
  }

  // The crowns of a wood from above: a dome to a tree, one in each cell of a wandering grid. xy the dome's slope, z
  // how deep between crowns, w the tree's own shade.
  vec4 crowns(vec2 q) {
    vec2 id = floor(q), u = fract(q);
    float best = 9.0;
    vec2 at = vec2(0.0), who = vec2(0.0);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j)), o = hash22(id + g) * 0.8 + 0.1, d = g + o - u;
      float l = dot(d, d) * (0.8 + 0.5 * hash12(id + g + 7.0));
      if (l < best) { best = l; at = d; who = id + g; }
    }
    float r = sqrt(best);
    return vec4(-at * 1.5, smoothstep(0.35, 0.8, r), hash12(who + 3.0));
  }

  // Water at p, d metres from its shore: its own colour lit through it, and what it mirrors: the walls, the other side
  // of the wheel ten kilometres up, the Earth going by, the Sun. The ripples that are wider than a pixel turn the mirror;
  // those that are not make it rough, and what it shows runs together by as much.
  vec3 waterLight(vec3 p, vec3 up, vec3 spin, float d, float quay, float vis, vec3 glow, float foot) {
    vec3 v = normalize(uEye - p);
    vec2 q = vPlan, w = vec2(0.0);
    float t = uTime, fine = 1.0 - smoothstep(0.35, 1.6, foot), slow = 1.0 - smoothstep(1.4, 5.0, foot);
    vec2 e = vec2(0.35, 0.0);
    vec2 q1 = q * 0.55 + vec2(t * 0.35, -t * 0.22), q2 = q * 0.19 + vec2(-t * 0.1, t * 0.13);
    // cat's-paws: where the air has touched it, and where it lies like glass
    float paws = vnoise(q * vec2(0.013, 0.021) + t * 0.01), calm = mix(0.35, 1.25, smoothstep(0.25, 0.75, paws));
  #if TIER == 0
    float a0 = 0.5, b0 = vnoise(q2);
  #else
    float a0 = vnoise(q1), b0 = vnoise(q2);
  #endif
  #if TIER > 0
    w += fine * 0.036 * vec2(vnoise(q1 + e.xy) - a0, vnoise(q1 + e.yx) - a0) / e.x;
  #endif
    w += slow * 0.028 * vec2(vnoise(q2 + e.xy) - b0, vnoise(q2 + e.yx) - b0) / e.x;
  #if TIER > 0
    float close = 1.0 - smoothstep(0.08, 0.9, foot);                                          // and small ones over them, close to
    if (close > 0.0) {
      vec2 q3 = q * 2.3 + vec2(t * 0.9, t * 0.7) + 3.0 * vec2(a0, b0), q4 = q * 5.9 - vec2(t * 1.4, t * 0.8);
      float c0 = vnoise(q3), d0 = vnoise(q4);
      w += close * (0.02 * vec2(vnoise(q3 + e.xy) - c0, vnoise(q3 + e.yx) - c0) + 0.011 * vec2(vnoise(q4 + e.xy) - d0, vnoise(q4 + e.yx) - d0)) / e.x;
    }
  #endif
    w *= calm;
    float rough = calm * (0.012 + 0.02 * (1.0 - fine) + 0.022 * (1.0 - slow));                  // rad: the slopes too small to draw
    vec3 n = normalize(up - spin * w.x - vec3(0.0, w.y, 0.0));
    float cs = max(dot(v, n), 0.0), fres = 0.02 + 0.98 * graze(cs + 0.6 * rough);
    float deep = d + 14.0 * quay + 22.0 * (vnoise(q * 0.0085) - 0.5) * smoothstep(4.0, 30.0, d);        // the bed is not level
  #if TIER > 0
    deep += 5.0 * (vnoise(q * 0.05) - 0.5);
  #endif
    vec3 body = mix(vec3(0.085, 0.19, 0.145), mix(vec3(0.014, 0.07, 0.08), vec3(0.0035, 0.022, 0.036), smoothstep(5.0, 30.0, deep)), smoothstep(0.3, 8.0, deep + 2.0));
  #if TIER == 0
    vec3 fill = vFill;
  #else
    vec3 fill = fillLight(p, up);
  #endif
    vec3 light = body * (uSunLight * max(dot(up, uSun), 0.0) * vis + fill + 0.4 * glow);
    vec3 r = reflect(-v, n);
    r = normalize(r + up * max(0.0, 0.02 - dot(r, up)));
    vec3 seen = spaceSeen(r, rough);
  #if TIER > 0
    if (fres > 0.03) {
      // where the look meets the wall's plane, and how high over the floor it is there: over the wall, on it, or past the far side of the band first
      float side = r.y < 0.0 ? -1.0 : 1.0, tw = min((EDGE * side - p.y) / (abs(r.y) > 1e-4 ? r.y : 1e-4 * side), 2.0 * RF);
      vec3 h = p + tw * r;
      float hr = RF - length(h.xz), s = clamp(tw * 2.0 * rough, 3.0, 200.0);
      float land_ = 1.0 - smoothstep(-s, s, hr), wall_ = (1.0 - land_) * (1.0 - smoothstep(380.0 - s, 380.0 + s, hr));
      if (land_ > 0.0) {
        float rr = max(dot(r.xz, r.xz), 1e-4), far = -2.0 * dot(p.xz, r.xz) / rr;
        seen = mix(seen, landSeen(p + far * r, max(far * rough * 2.0, 8.0)), land_);
      }
      if (wall_ > 0.0) seen = mix(seen, wallSeen(atan(h.x, h.z) * RF, clamp(hr, 0.0, 380.0), side, h, s), wall_);
    }
  #endif
    light = mix(light, seen, fres);
    float hot = max(dot(r, uSun), 0.0), wide = 1.0 + foot * 0.4;
    light += uSunLight * vis * (0.03 + fres) * (60.0 * pow(hot, 900.0 / wide) / wide + 1.4 * pow(hot, 60.0));
    return light;
  }

  void main() {
    if (uNearM.x > 0.0 && distance(vPos, uNear) < uNearM.x) discard;
    vec2 sc = vPlan;
    float r = length(vPos.xz);
    vec3 up = vec3(-vPos.x, 0.0, -vPos.z) / r, spin = vec3(vPos.z, 0.0, -vPos.x) / r;
    vec2 px = dFdx(sc), py = dFdy(sc);
    float foot = max(length(px), length(py)), across = min(length(px), length(py));   // m of ground in a pixel, the long way and the short
    vec2 uv = planUv(sc);
    vec4 D = texture2D(uDistance, uv), E = texture2D(uDetail, uv), C = texture2D(uColour, uv);
    float wet = ${decode(CODE.water, 'D.r')}, way = ${decode(CODE.path, 'D.g')}, h = ${decode(CODE.ground, 'D.a')};
    vec2 slope = vec2(${decode(CODE.slope, 'E.r')}, ${decode(CODE.slope, 'E.g')});
    float rows = E.b * 2.0 - 1.0, wood = E.a;

    float sunUp = dot(up, uSun), vis = sunReach(vPos, EDGE);
    vec3 glow = uGlow * C.a * 1.15 * dusk(sunUp);
    vec3 colour;

    float shore = max(across * 0.75, 0.15);
    float water = smoothstep(-shore, shore, wet), quay = wet > -6.0 ? smoothstep(0.55, 0.9, rows) : 0.0;
    if (vis > 0.0 && sunUp > 0.0) {
      vec2 way2 = vec2(dot(uSun, spin), uSun.y);
      float l = max(length(way2), 1e-3);
      float stands = max(${decode(CODE.top, 'D.b')}, max(h, WATER));                         // from the top of what is here: a crown is not in its own shade
      vis *= landReach(sc, stands, sunUp / l, way2 / l, clamp(log2(max(foot, 0.1) / 3.8), 0.0, 5.0)) * craftReach(vPos);
    }

    if (water > 0.0) colour = waterLight(vPos, up, spin, max(wet, 0.0), quay, vis, glow, foot);
    if (water < 1.0) {
      vec3 albedo = C.rgb;
      float near1 = 1.0 - smoothstep(0.25, 1.6, foot), near2 = 1.0 - smoothstep(1.2, 8.0, foot), near3 = 1.0 - smoothstep(4.0, 14.0, foot);
      float open_ = 1.0 - smoothstep(0.2, 0.5, wood);
      vec3 n = normalize(up - spin * slope.x - vec3(0.0, slope.y, 0.0));
      // grass and earth, a grain at three sizes
      float g0 = vnoise(sc * 0.31), g1 = near2 > 0.0 ? vnoise(sc * 1.1 + 9.0) : 0.5, g2 = 0.5;
  #if TIER > 0
      if (near1 > 0.0) g2 = vnoise(sc * 4.3 + 3.0);
  #endif
      albedo *= 1.0 + (0.34 * (g0 - 0.5) + 0.5 * near2 * (g1 - 0.5) + 0.7 * near1 * (g2 - 0.5)) * (0.4 + 0.6 * open_);
      // crops in their rows, vines and beds: along the band or across it
      if (abs(rows) > 0.15 && wet < -6.0) {
        float x = rows > 0.0 ? sc.y : sc.x, furrow = bars(x, 2.6, 0.55, foot), wheel = bars(x, 18.0, 0.7, foot);
        albedo *= 1.0 - 0.42 * abs(rows) * furrow - 0.3 * abs(rows) * wheel;
      }
  #if TIER > 0
      // the woods: from off, crowns, their sunny sides and the dark between them; close to, where the trees themselves are
      // drawn (ring-trees.js), the floor under them: last year's leaves, moss, and what light comes through
      if (wood > 0.55 && near3 > 0.0) {
        float from = smoothstep(0.22, 0.75, foot), amount = near3 * smoothstep(0.55, 0.8, wood);
        if (from > 0.0) {
          vec4 k = crowns(sc / 7.6);
          n = normalize(mix(n, up + spin * k.x + vec3(0.0, k.y, 0.0), 0.85 * amount * from));
          albedo *= mix(1.0, (0.62 + 0.75 * k.w) * (1.0 - 0.72 * k.z), amount * from);
        }
        vec3 litter = mix(vec3(0.075, 0.052, 0.03), vec3(0.045, 0.07, 0.022), smoothstep(0.35, 0.65, g0)) * (0.7 + 0.6 * g1);
        albedo = mix(albedo, litter, amount * (1.0 - from));
        glow *= 0.4;
      }
  #endif
      // the ways: gravel, setts, stone, with a clean edge
      float edge = max(across * 0.75, 0.12), on = smoothstep(-edge, edge, way) * (1.0 - smoothstep(6.0, 30.0, foot));
      if (on > 0.0) {
        float paved = smoothstep(-0.2, 0.7, rows);
        vec2 stone = vec2(sc.x, sc.y + 0.5 * floor(sc.x / 1.2));
        float joint = near1 * max(bars(sc.x, 1.2, 0.03, foot), bars(stone.y, 1.8, 0.03, foot));
        vec3 setts = vec3(0.35, 0.325, 0.285) * (0.86 + 0.28 * mix(0.5, hash12(floor(vec2(sc.x / 1.2, stone.y / 1.8))), near1)) * (1.0 - 0.4 * joint);
        vec3 gravel = vec3(0.42, 0.36, 0.27) * (0.85 + 0.3 * g1);
        vec3 stuff = mix(gravel, setts, paved) * (0.9 + 0.2 * g0);
        stuff *= 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.35, way)) * near1;                       // a kerb's line
        albedo = mix(albedo, stuff, on);
        n = normalize(mix(n, up, on));
      }
      // the water's edge: stone in a town, mud and reed in the country
      float strand = smoothstep(-3.4, -0.4, wet) * (1.0 - on);
      albedo = mix(albedo, mix(mix(vec3(0.2, 0.17, 0.11), vec3(0.11, 0.13, 0.05), g1), vec3(0.4, 0.37, 0.32), quay), strand * 0.85);
  #if TIER == 0
      vec3 land = albedo * (uSunLight * max(dot(n, uSun), 0.0) * vis + vFill + glow);
  #else
      vec3 land = shine(albedo, vPos, n, vis, glow);
  #endif
      colour = water > 0.0 ? mix(land, colour, water) : land;
    }
    if (wet > -22.0) {   // the mist that lies on it at dawn: the look's way down through it, at a few heights
      float hour = mistHour(up, spin);
      if (hour > 0.0) {
        vec3 v = normalize(uEye - vPos);
  #if TIER == 0
        const int M = 1;
  #elif TIER == 1
        const int M = 3;
  #else
        const int M = 5;
  #endif
        float rise = max(dot(v, up), 0.045), tau = 0.0;
        for (int i = 0; i < M; i++) { float h = 7.0 * (float(i) + 0.5) / float(M); tau += mistBank(sc + vec2(dot(v, spin), v.y) * min(h / rise, 160.0), h); }
        tau *= hour * 0.11 * 7.0 / float(M) / rise * smoothstep(-22.0, 5.0, wet);
        colour = mix(colour, mistLight(v, up, wallReach(vPos + up * 3.0, EDGE, 12.0)), 1.0 - exp(-min(tau, 3.0)));
      }
    }
  #if TIER == 0
    gl_FragColor = vec4(colour * vHaze.a + vHaze.rgb, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  #else
    ${RING_OUT}
  #endif
  }
`;

// A patch, nx by ny cells over the unit square, with a skirt round it (z: 1 at the skirt's foot) or without.
function patch(nx, ny, skirt = 1) {
  const pos = [], idx = [], w = nx + 1 + 2 * skirt, h = ny + 1 + 2 * skirt;
  for (let j = -skirt; j <= ny + skirt; j++) for (let i = -skirt; i <= nx + skirt; i++) {
    const out = i < 0 || i > nx || j < 0 || j > ny;
    pos.push(Math.min(1, Math.max(0, i / nx)), Math.min(1, Math.max(0, j / ny)), out ? 1 : 0);
  }
  for (let j = 0; j + 1 < h; j++) for (let i = 0; i + 1 < w; i++) {
    const a = j * w + i, b = a + 1, c = a + w, d = c + 1;
    idx.push(a, c, b, b, c, d);   // wound to face the axis
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

const LONG = 92, WIDE = 3;   // patches round the band, and across it
const SPAN = ROUND - (DECK_S1 - DECK_S0), PATCH = [SPAN / LONG, (2 * LAND) / WIDE];

export class Ground {
  // light: openLight()'s uniforms; maps: { colour, distance, detail } textures; q: the tier's (OPEN_TIERS)
  constructor(light, maps, q, tier) {
    this.group = new THREE.Group();
    this.q = q;
    this.craft = { uCraft: { value: new THREE.Vector3(0, 1e6, 0) }, uNose: { value: new THREE.Vector3(0, 1, 0) }, uWing: { value: new THREE.Vector3(1, 0, 0) } };
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { TIER: tier },
      uniforms: { ...light, ...this.craft, uColour: { value: maps.colour }, uDistance: { value: maps.distance }, uDetail: { value: maps.detail }, uPatch: { value: new THREE.Vector2(...PATCH) } },
    });
    this.levels = q.ground.map(([nx, ny], level) => {   // the last level needs no skirt: the one before it hides the crack between them
      const g = patch(nx, ny, level < 2 ? 1 : 0), at = new THREE.InstancedBufferAttribute(new Float32Array(LONG * WIDE * 4), 4);
      at.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('aAt', at);
      g.instanceCount = 0;
      const m = new THREE.Mesh(g, this.material);
      m.frustumCulled = false;
      m.name = 'open.ground';
      this.group.add(m);
      return m;
    });
    this.patches = [];
    for (let i = 0; i < LONG; i++) for (let j = 0; j < WIDE; j++) {
      const s = DECK_S1 + i * PATCH[0], c = -LAND + j * PATCH[1], a = s / RF, mid = (s + PATCH[0] / 2) / RF, y = c + PATCH[1] / 2;
      this.patches.push({ at: [s, c, Math.sin(a), Math.cos(a)], mid: [RF * Math.sin(mid), y, RF * Math.cos(mid)] });
    }
    this.last = null;
  }

  // eye: the Ring's frame, m. Each patch to the level its distance asks for.
  refresh(eye) {
    if (this.last && Math.hypot(eye.x - this.last.x, eye.y - this.last.y, eye.z - this.last.z) < 15) return;
    this.last = eye.clone();
    const n = this.levels.map(() => 0), [d0, d1] = this.q.groundFar;
    for (const p of this.patches) {
      const d = Math.hypot(p.mid[0] - eye.x, p.mid[1] - eye.y, p.mid[2] - eye.z), l = d < d0 ? 0 : d < d1 ? 1 : 2;
      this.levels[l].geometry.attributes.aAt.array.set(p.at, 4 * n[l]++);
    }
    this.levels.forEach((m, i) => { m.geometry.instanceCount = n[i]; m.visible = n[i] > 0; m.geometry.attributes.aAt.needsUpdate = true; });
  }

  dispose() {
    for (const m of this.levels) m.geometry.dispose();
    this.material.dispose();
  }
}
