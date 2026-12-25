// The open Ring from outside: the hull under its floor, the outer faces of its rim walls and the walls' tops, in one mesh.
// It is dressed so that the wheel can be read from anywhere: round each edge runs the colour of the reach of land inside
// (ring-walls.js's tiles); every tenth degree is numbered, 50 m tall; belts of solar cells go the whole way round, since
// every part of the hull passes under the Sun once a turn; between them pale plate, and a gallery of windows along the keel.
// The faces are the walls' giant order again in dark bronze, and its arches are windows right through: whoever comes in from
// afar, square to the wheel, sees the valley shine through 360 of them, green and blue where it is day in there and gold where
// it is night. Pale stone here would outshine it, for the Sun is on it. No texture: every line is worked out in the shader as
// the share of a pixel it fills, so that it greys with distance and does not crawl. MIT.

import * as THREE from 'three';
import { DECK_S0, DECK_S1, RF, ROUND } from './ring-land.js';
import { EDGE, HALF, RING_LIGHT } from './ring-light.js';
import { RING } from './core.js';
import { PLAN, SEEN } from './ring-ground.js';
import { reads } from './ring-plan.js';
import { ARCADE, DRAWN, REACH_TILE } from './ring-walls.js';

const f = (x) => { const t = Number(x).toFixed(6).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };

const VERTEX = /* glsl */ `
  attribute vec3 aAt;          // metres round the floor; metres across the hull, or in from it up a face; which: 0 the hull, 1 a face, 2 a wall's top
  varying vec3 vPos;
  varying vec3 vN;
  varying vec2 vAt;
  flat varying float vPart;
  void main() {
    vPos = position;
    vN = normal;
    vAt = aAt.xy;
    vPart = aAt.z;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  ${RING_LIGHT}
  ${DRAWN}
  ${REACH_TILE}
  ${ARCADE}
  ${PLAN}
  uniform sampler2D uColour;
  ${SEEN}
  varying vec3 vPos;
  varying vec3 vN;
  varying vec2 vAt;
  flat varying float vPart;
  // The number of the ten degrees next to x, its figures w wide and tall high from y = 0, just spinward of that degree's rib: 1 on
  // them. flip: 1 where they are read spinward, -1 where the other way (the reader is outside, the figures' tops where y grows).
  float numeral(float x, float y, float w, float tall, float flip, float p1) {
    float ten = floor(x / (10.0 * DEGREE) + 0.5), no = mod(ten * 10.0, 360.0), u = (x - ten * 10.0 * DEGREE - 14.0 - 1.7 * w) * flip / w + 1.7;
    vec2 q = vec2(u, y / tall);
    float on = figure(q, floor(no / 100.0)) + figure(q - vec2(1.2, 0.0), floor(mod(no, 100.0) / 10.0)) + figure(q - vec2(2.4, 0.0), 0.0);
    return on * (1.0 - smoothstep(0.12 * w, 0.42 * w, p1));
  }
  void main() {
    float x = vAt.x, y = vAt.y;
    vec3 n = normalize(vN), v = normalize(uEye - vPos), spin = normalize(vec3(vPos.z, 0.0, -vPos.x));
    float px = max(length(vec2(dFdx(x), dFdy(x))), 1e-3), py = max(length(vec2(dFdx(y), dFdy(y))), 1e-3), p1 = max(px, py);
    vec3 plate = vec3(0.62, 0.61, 0.585), albedo, emit = vec3(0.0);
    float cells = 0.0, glass = 0.0, gloss = 0.0, lit = max(dot(n, uSun), 0.0), night = 1.0 - smoothstep(0.0, 0.12, lit);
    // the plates: 21.8 m by 10, a shade each while they can be told apart; their joints; near to, the tiles they are laid with
    vec2 id = floor(vec2(x / ${f(ROUND / 1440)}, y / 10.0));
    float tone = hash12(id + 7.0), near = 1.0 - smoothstep(3.0, 14.0, p1);
    albedo = plate * (1.0 + 0.13 * near * (tone - 0.5)) * (0.95 + 0.1 * vnoise(vec2(x * 0.004, y * 0.013)));
    albedo *= 1.0 - 0.34 * max(share(x, ${f(ROUND / 1440)}, 0.0, 0.016, px), share(y, 10.0, 0.0, 0.03, py));
    albedo *= 1.0 - 0.16 * max(share(x, ${f(ROUND / 1440 / 8)}, 0.0, 0.05, px), share(y, 2.5, 0.0, 0.05, py)) * (1.0 - smoothstep(0.3, 1.5, p1));
    vec3 tile = reachTile(x);

    if (vPart < 0.5) {
      float ay = abs(y);
      // two belts of cells to each side, black glass in frames of bright metal
      float belt = max(edge(abs(ay - 292.0) - 42.0, py), edge(abs(ay - 176.0) - 26.0, py)) * (1.0 - share(x + 3.0, DEGREE * 2.0, 0.0, 0.069, px));
      float frame_ = max(share(x, ${f(ROUND / 360 / 8)}, 0.0, 0.035, px), share(ay - 150.0, 13.0, 0.0, 0.04, py));
      albedo = mix(albedo, mix(vec3(0.012, 0.02, 0.055), vec3(0.42, 0.43, 0.45), frame_), belt);
      cells = belt * (1.0 - frame_);
      // the keel: a gallery of windows along each side of the crawlers' track
      float gallery = edge(abs(ay - 62.0) - 9.0, py), win = share(x, 4.36, 0.14, 0.86, px) * share(ay - 53.0, 4.5, 0.2, 0.84, py);
      float on = mix(0.42, step(hash12(floor(vec2(x / 13.1, (y + 500.0) / 4.5))), 0.42), 1.0 - smoothstep(2.0, 7.0, p1));
      albedo = mix(albedo, mix(vec3(0.27, 0.27, 0.27), vec3(0.03, 0.037, 0.045), win), gallery);
      emit += vec3(1.15, 0.83, 0.5) * gallery * win * on * mix(0.08, 1.5, night);
      glass = gallery * win;
      float track = edge(ay - 34.0, py);
      albedo = mix(albedo, vec3(0.3, 0.305, 0.31) * (1.0 - 0.25 * share(x, 10.9, 0.0, 0.06, px)), track);
      albedo = mix(albedo, vec3(0.62, 0.45, 0.09), max(edge(abs(ay - 34.0) - 1.1, py), 0.0));
      albedo = mix(albedo, vec3(0.13, 0.135, 0.14), edge(abs(ay - 14.0) - 1.6, py));
      // every thirty degrees a dock for the ships that serve it: a dark door in a ringed collar, lit
      vec2 q = vec2(x - 30.0 * DEGREE * floor(x / (30.0 * DEGREE) + 0.5), ay);
      float r = length(q);
      albedo = mix(albedo, vec3(0.5, 0.505, 0.51), edge(r - 46.0, p1));
      albedo = mix(albedo, vec3(0.62, 0.45, 0.09), edge(abs(r - 43.0) - 1.2, p1));
      albedo = mix(albedo, vec3(0.045, 0.05, 0.055), edge(r - 30.0, p1) * (1.0 - 0.6 * edge(abs(q.x) - 0.8, px)));
      emit += vec3(0.7, 0.85, 1.0) * edge(abs(r - 33.0) - 0.9, p1) * mix(0.4, 3.0, night) * min(1.0, 1.6 / p1);
      // the edges: the reach's colour between two white lines, the degrees in it; the lip
      float ribbon = edge(abs(ay - 452.0) - 34.0, py);
      albedo = mix(albedo, tile * 1.25 * (0.9 + 0.2 * tone * near), ribbon * 0.92);
      albedo = mix(albedo, vec3(0.7), edge(abs(abs(ay - 452.0) - 35.5) - 1.5, py));
      float no = numeral(x, y > 0.0 ? 477.0 - y : y + 477.0, 19.0, 50.0, y > 0.0 ? ${f(reads([0, 0, 1], [0, -1, 0]))} : ${f(reads([0, 0, 1], [0, 1, 0]))}, p1);
      albedo = mix(albedo, vec3(0.74, 0.73, 0.7), no);
    } else if (vPart < 1.5) {
      // A rim wall's outer face, y m in from the hull. The floor's works, with the degrees on them; the giant order again, its
      // piers and its arches, and through the arches' glass the valley: its land in the Sun or its lamps, the wall across; a
      // broad cornice in the reach's colour; the rim.
      float side = n.y > 0.0 ? 1.0 : -1.0, h = y - ${f(RING.hull - RING.floor)}, dist = distance(uEye, vPos), wear = 0.92 + 0.12 * vnoise(vec2(x * 0.02, h * 0.012));
      vec3 up = upAt(vPos);
      vec2 q = vec2(cell(x, DEGREE), h);
      const float FOOT = 1.0, OUT_W = 40.5, OUT_H = 311.0;                                         // each opening widens toward the outside
      float a = max(arch(q, OUT_W, OUT_H), FOOT - h), in_ = edge(a, p1), many = smoothstep(9.0, 30.0, p1);
      in_ = mix(in_, 0.9 * smoothstep(FOOT - p1, FOOT + p1, h) * (1.0 - smoothstep(OUT_H - p1, OUT_H + 40.0 + p1, h)), many);
      float pier = DEGREE * 0.5 - abs(q.x), disc = length(vec2(pier, h - 349.0)) - 5.4;
      albedo = vec3(0.085, 0.082, 0.08) * wear * (1.0 - 0.2 * share(h, 7.1, 0.0, 0.05, py)) * (1.0 + 0.3 * edge(pier - 2.6, px) - 0.4 * edge(abs(pier - 2.9) - 0.3, px));
      albedo = mix(albedo, vec3(0.4, 0.33, 0.21), edge(abs(a - 1.6) - 1.6, p1) * step(FOOT, h));                     // the arch's own ring, brighter metal
      albedo = mix(albedo, vec3(0.03, 0.036, 0.042), edge(disc, p1));
      // Its lamps go by the hour inside, not by the Sun on this face; and each arch is lit as it is, the brighter the more town
      // there is behind it: far off, where an arch is a pixel or two, that is a string of lights and not a glow.
      float hour = dusk(dot(up, uSun)), who = hash12(vec2(floor(x / DEGREE), 60.0 + side));
      vec4 sky_ = textureLod(uSkyline, vec2(x / ${f(ROUND)}, 0.5), 3.0);
      float lantern = 0.15 + 6.0 * who * who * who * (0.3 + 1.4 * (side > 0.0 ? sky_.a : sky_.g));
      emit += uGlow * 6.0 * edge(disc, p1) * hour;
      float works = edge(y - 42.0, py);
      albedo = mix(albedo, vec3(0.2, 0.2, 0.2) * (0.8 + 0.3 * share(y, 7.0, 0.2, 1.0, py)) * (1.0 - 0.25 * share(x, 10.9, 0.0, 0.1, px)), works);
      albedo = mix(albedo, vec3(0.74, 0.73, 0.7), numeral(x, y - 5.0, 12.0, 31.0, side * ${f(reads([0, 1, 0], [0, 0, -1]))}, p1));
      // chosen: an eye out here in the dark makes the most of the light through the glass, and more the smaller the wheel is
      float bright = mix(1.3, 2.2, smoothstep(5000.0, 22000.0, dist));
      if (in_ > 0.0) {
        vec3 e = vec3(dot(-v, spin), dot(-v, up), max(dot(-v, -n), 0.03));
        vec2 b = q + e.xy / e.z * 5.0;
        float back = max(edge(max(arch(b, OUT_W, OUT_H), FOOT - b.y), p1), many);
        vec2 bars_ = leads(b, 0.03, 72.0, px, py);
        vec4 inn = rooms(b, floor(x / DEGREE) * 7.0 + side + 50.0, px, py);
        vec3 lamps = (inn.rgb * inn.a * bars_.y * 3.0 + lampTint(0.0) * 0.06) * bright * lantern * hour;
        float solid_ = max(bars_.x, bars_.y * 0.9);
        vec3 hit, through = valleySeen(vPos - v * ((HALF - EDGE) / max(abs(v.y), 0.03)), -v, dist, min(px, py) / dist, hit);
        vec4 air = airLight(hit, 1.0);
        through = through * air.a + air.rgb;
        through = max(mix(vec3(dot(through, vec3(0.2126, 0.7152, 0.0722))), through, 1.3), 0.0) * bright;
        if (gardenArch(x, side)) {   // between the look and the valley, a garden's trees
          vec4 trees = garden(b.x, b.y - 66.0, 43.6, hash12(vec2(floor(x / DEGREE), side)), p1);
          vec3 leafy = trees.rgb * (uSunLight * 0.5 * smoothstep(0.0, 0.3, dot(up, uSun)) + 0.1) + growing(trees, hash12(vec2(floor(x / DEGREE), side))) * dusk(dot(up, uSun));
          through = mix(through, leafy, 0.6 * step(66.0, b.y));
          solid_ = bars_.x;
        }
        vec3 frame_ = mix(vec3(0.085, 0.082, 0.08), vec3(0.12, 0.115, 0.105), bars_.y);
        albedo = mix(albedo, mix(vec3(0.15, 0.135, 0.11), frame_ * solid_ + vec3(0.006), back), in_);
        emit = mix(emit, back * (through * (1.0 - solid_) * 0.95 + lamps), in_);
        glass = in_ * back * (1.0 - solid_);
      }
      albedo = mix(albedo, tile * 1.25, edge(abs(y - 404.0) - 8.0, py));
      albedo = mix(albedo, vec3(0.72), edge(abs(abs(y - 404.0) - 9.2) - 1.2, py));
      emit += vec3(0.8, 0.9, 1.0) * edge(abs(y - 417.0) - 0.8, py) * mix(0.3, 2.4, night) * min(1.0, 1.4 / py);
    } else {
      albedo = vec3(0.4, 0.4, 0.39) * (1.0 - 0.3 * share(x, 10.9, 0.0, 0.05, px));                 // the walls' tops: a deck to walk on, a rail of lamps along the middle
      emit += vec3(0.8, 0.9, 1.0) * edge(abs(abs(y) - 485.0) - 0.4, py) * mix(0.2, 1.6, night) * min(1.0, 0.8 / py);
    }

    // its light: the Sun as the hub and the spokes have it, not as the eye inside does; the Earth's; what little the stars give
    vec3 sun = uSunLight * 0.62, earth = uEarthLight * (0.12 + 0.88 * smoothstep(-0.35, 0.9, dot(n, uEarth))) * 1.15;
    vec3 colour = albedo * (sun * lit + earth + 0.004) + emit, r = reflect(-v, n);
    float fres = graze(max(dot(v, n), 0.0)), shine_ = max(cells, glass);
    colour += shine_ * (0.05 + 0.7 * fres) * (uEarthLight * vec3(0.5, 0.75, 1.1) * 2.2 * smoothstep(0.3, 0.44, dot(r, uEarth)));
    colour += sun * (lit > 0.0 ? 1.0 : 0.0) * (shine_ * (3.5 * pow(max(dot(r, uSun), 0.0), 260.0) + 0.25 * pow(max(dot(r, uSun), 0.0), 24.0)) + (1.0 - shine_) * 0.05 * pow(max(dot(r, uSun), 0.0), 9.0));
    gl_FragColor = vec4(colour, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// maps: the land's (ring-open.js), seen through the arches; around: segments round the Ring (quality.js, ring.around)
export function hullMesh(light, maps, around, tier) {
  const pos = [], nor = [], at = [], idx = [], n = around;
  const P = (a, r, y) => [r * Math.sin(a), y, r * Math.cos(a)];
  const quad = (pts, ns, ats) => {
    const o = pos.length / 3, d = (p, q) => [0, 1, 2].map((i) => q[i] - p[i]), a = d(pts[0], pts[1]), b = d(pts[0], pts[2]), m = ns[0];
    const out = (a[1] * b[2] - a[2] * b[1]) * m[0] + (a[2] * b[0] - a[0] * b[2]) * m[1] + (a[0] * b[1] - a[1] * b[0]) * m[2] >= 0;
    pts.forEach((p, i) => { pos.push(...p); nor.push(...ns[i]); at.push(...ats[i]); });
    idx.push(...(out ? [o, o + 1, o + 2, o, o + 2, o + 3] : [o, o + 2, o + 1, o, o + 3, o + 2]));
  };
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * 2 * Math.PI, a1 = ((i + 1) / n) * 2 * Math.PI, s0 = a0 * RF, s1 = a1 * RF, n0 = [Math.sin(a0), 0, Math.cos(a0)], n1 = [Math.sin(a1), 0, Math.cos(a1)];
    for (const [y0, y1] of [[-HALF, 0], [0, HALF]]) quad([P(a0, RING.hull, y0), P(a1, RING.hull, y0), P(a1, RING.hull, y1), P(a0, RING.hull, y1)], [n0, n1, n1, n0], [[s0, y0, 0], [s1, y0, 0], [s1, y1, 0], [s0, y1, 0]]);
    for (const side of [-1, 1]) {
      const m = [0, side, 0], deep = RING.hull - RING.rim;
      quad([P(a0, RING.hull, side * HALF), P(a1, RING.hull, side * HALF), P(a1, RING.rim, side * HALF), P(a0, RING.rim, side * HALF)], [m, m, m, m], [[s0, 0, 1], [s1, 0, 1], [s1, deep, 1], [s0, deep, 1]]);
    }
  }
  for (const side of [-1, 1]) {   // the walls' tops, where they are 30 m thick: all round but at the deck
    const from = DECK_S1 + 24, len = ROUND - (DECK_S1 - DECK_S0) - 32, k = Math.round((n * len) / ROUND);
    for (let i = 0; i < k; i++) {
      const s0 = from + (len * i) / k, s1 = from + (len * (i + 1)) / k, a0 = s0 / RF, a1 = s1 / RF, up = (a) => [-Math.sin(a), 0, -Math.cos(a)];
      quad([P(a0, RING.rim, side * EDGE), P(a1, RING.rim, side * EDGE), P(a1, RING.rim, side * HALF), P(a0, RING.rim, side * HALF)], [up(a0), up(a1), up(a1), up(a0)], [[s0, side * EDGE, 2], [s1, side * EDGE, 2], [s1, side * HALF, 2], [s0, side * HALF, 2]]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { TIER: tier }, uniforms: { ...light, uColour: { value: maps.colour }, uDistance: { value: maps.distance } } }));
  mesh.frustumCulled = false;
  mesh.name = 'open.hull';
  return mesh;
}
