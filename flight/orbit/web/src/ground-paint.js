// The walk's materials, painted by the GPU when the walk starts: stone cut and laid, render, setts, flags, gravel, turf,
// soil, boards, roof tiles, slate, bark, painted metal, leaves, rubble, brick, moss. Each is a small program drawn once
// into a layer of two texture arrays, colour with height, and slope with roughness and hollows; mipmaps then keep them
// quiet at two hundred metres, as no pattern worked out in the picture's own shader would be. Every layer tiles. No
// image and no canvas: the patterns are this project's. MIT.

import * as THREE from 'three';
import { MATS } from './ground-kit.js';

export const PAINTED = 16;                       // the first of MATS that have a layer
// m of surface in one repeat of each layer
export const TILE_M = { ashlar: 3, plaster: 4, setts: 2, flags: 3, gravel: 1.5, grass: 3, soil: 3, planks: 2, tiles: 2.4, slate: 2.4, bark: 1.5, metal: 2, leafy: 1.5, rubble: 3, brick: 1.5, moss: 2 };
// how deep each one's relief is, m from its lowest to its highest
const RELIEF = { ashlar: 0.014, plaster: 0.008, setts: 0.03, flags: 0.012, gravel: 0.03, grass: 0.07, soil: 0.035, planks: 0.01, tiles: 0.055, slate: 0.02, bark: 0.05, metal: 0.002, leafy: 0.09, rubble: 0.06, brick: 0.012, moss: 0.03 };

const NOISE = /* glsl */ `
  precision highp float;
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  vec2 hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
  // all of these repeat every n cells, n a whole number
  float pn(vec2 p, vec2 n) {
    vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
    vec2 a = mod(i, n), b = mod(i + 1.0, n);
    return mix(mix(hash(a), hash(vec2(b.x, a.y)), u.x), mix(hash(vec2(a.x, b.y)), hash(b), u.x), u.y);
  }
  float fb(vec2 uv, float n, float seed) {   // five octaves, 0 to 1
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { s += a * pn(uv * n + seed * 17.0, vec2(n)); n *= 2.0; a *= 0.5; }
    return s / 0.96875;
  }
  // the nearest of a point to each cell: x the distance to it, y to the next, z its own number, w its other
  vec4 vor(vec2 uv, vec2 n, float jitter) {
    vec2 p = uv * n, i = floor(p), f = fract(p);
    float a = 9.0, b = 9.0;
    vec2 id = vec2(0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y)), c = mod(i + g, n), o = 0.5 + jitter * (hash2(c + 0.37) - 0.5);
      float d = length(g + o - f);
      if (d < a) { b = a; a = d; id = c; } else if (d < b) b = d;
    }
    return vec4(a, b, hash(id + 5.1), hash(id + 9.7));
  }
  vec3 tone(vec3 c, float k) { return c * k; }
`;

// Each: sets col (linear), h (0 to 1), r (roughness) from uv in the tile.
const LAYERS = {
  ashlar: `
    float rows = 8.0, y = uv.y * rows, row = floor(y), n = 5.0;
    float x = uv.x * n + hash(vec2(row, 3.0)) * 0.9 + 0.5 * mod(row, 2.0), k = floor(x);
    float l = k + 0.32 * (hash(vec2(mod(k, n), row)) - 0.5), rr = k + 1.0 + 0.32 * (hash(vec2(mod(k + 1.0, n), row)) - 0.5);
    if (x < l) { rr = l; k -= 1.0; l = k + 0.32 * (hash(vec2(mod(k, n), row)) - 0.5); }
    if (x > rr) { l = rr; k += 1.0; rr = k + 1.0 + 0.32 * (hash(vec2(mod(k + 1.0, n), row)) - 0.5); }
    vec2 id = vec2(mod(k, n), row);
    float wob = 0.006 * (fb(uv, 24.0, 2.0) - 0.5), d = min(min(x - l, rr - x) * 3.0 / n, min(fract(y), 1.0 - fract(y)) * 3.0 / rows) + wob;
    float face = smoothstep(0.003, 0.013, d), who = hash(id + 11.0);
    float grain = fb(uv, 48.0, 1.0), pit = smoothstep(0.62, 0.8, fb(uv, 40.0, 4.0)), bed = fb(vec2(uv.x * 1.0, uv.y * 3.0), 12.0, who);
    h = face * (0.72 + 0.12 * who + 0.12 * grain - 0.35 * pit * step(0.45, who));
    col = mix(vec3(0.55, 0.49, 0.395), vec3(0.62, 0.575, 0.5), who) * (0.86 + 0.3 * hash(id + 2.0));
    col = mix(col, vec3(0.52, 0.42, 0.29), 0.35 * smoothstep(0.55, 0.8, bed));
    col *= 0.86 + 0.28 * grain;
    col *= 1.0 - 0.3 * pit * step(0.45, who);
    col = mix(vec3(0.40, 0.36, 0.30) * (0.8 + 0.4 * grain), col, face);
    col *= 0.85 + 0.3 * fb(uv, 3.0, 7.0);
    r = 0.88;`,
  plaster: `
    float a = fb(uv, 5.0, 1.0), b = fb(uv, 22.0, 2.0), c = fb(uv + 0.03 * vec2(a, b), 9.0, 3.0), g = fb(uv, 90.0, 5.0);
    float crack = (1.0 - smoothstep(0.0, 0.012, abs(fb(uv, 5.0, 9.0) - 0.5))) * smoothstep(0.62, 0.74, fb(uv, 4.0, 12.0));
    h = 0.35 * a + 0.3 * c + 0.2 * b + 0.12 * g - 0.12 * crack;
    col = vec3(0.92, 0.9, 0.87) * (0.86 + 0.16 * a + 0.1 * c) * (0.96 + 0.08 * g);
    col = mix(col, col * vec3(0.93, 0.9, 0.84), smoothstep(0.5, 0.75, c));
    col *= 1.0 - 0.18 * crack;
    r = 0.93;`,
  setts: `
    // small stones laid in shallow arcs, close, and near enough of one colour that a street of them seen along is a street and not a flicker
    float n = 20.0, m = 18.0, bow = 0.55 * (1.0 - pow(abs(fract(uv.x * 2.0) * 2.0 - 1.0), 2.0));
    float y = uv.y * m + bow, row = floor(y), x = uv.x * n + 0.5 * mod(row, 2.0) + 0.2 * (hash(vec2(mod(row, m), 1.0)) - 0.5), k = floor(x);
    vec2 id = vec2(mod(k, n), mod(row, m)), f = vec2(fract(x), fract(y)) - 0.5;
    f += 0.1 * (hash2(id + 4.0) - 0.5);
    vec2 s = vec2(0.455, 0.45) - 0.05 * hash2(id + 7.0);
    vec2 q = abs(f) - s + 0.13;
    float e = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.13 + 0.05 * (fb(uv, 60.0, 3.0) - 0.5);   // inside negative, cells
    float face = (1.0 - smoothstep(-0.06, 0.03, e)), dome = (1.0 - smoothstep(-0.3, 0.02, e)), who = hash(id), g = fb(uv, 64.0, 1.0);
    h = face * (0.5 + 0.3 * dome + 0.12 * who + 0.08 * g) + (1.0 - face) * 0.25 * g;
    vec3 stone = mix(vec3(0.31, 0.293, 0.268), vec3(0.41, 0.37, 0.312), smoothstep(0.35, 1.0, who));
    stone = mix(stone, vec3(0.262, 0.256, 0.258), step(0.9, hash(id + 3.0)));
    col = stone * (0.9 + 0.2 * hash(id + 9.0)) * (0.85 + 0.3 * g);
    vec3 joint = mix(vec3(0.195, 0.172, 0.138), vec3(0.118, 0.13, 0.068), 0.75 * smoothstep(0.55, 0.72, fb(uv, 6.0, 8.0)));
    col = mix(joint * (0.6 + 0.8 * g), col, face);
    r = mix(0.95, 0.68, face);`,
  flags: `
    // slabs in courses of three widths, no two alike in length
    float y = uv.y * 3.0, row, y0, y1;
    if (y < 0.62) { row = 0.0; y0 = 0.0; y1 = 0.62; } else if (y < 1.08) { row = 1.0; y0 = 0.62; y1 = 1.08; } else if (y < 1.80) { row = 2.0; y0 = 1.08; y1 = 1.80; }
    else if (y < 2.36) { row = 3.0; y0 = 1.80; y1 = 2.36; } else { row = 4.0; y0 = 2.36; y1 = 3.0; }
    float n = 4.0, x = uv.x * n + hash(vec2(row, 8.0)) * 3.0, k = floor(x);
    float l = k + 0.5 * (hash(vec2(mod(k, n), row + 20.0)) - 0.5), rr = k + 1.0 + 0.5 * (hash(vec2(mod(k + 1.0, n), row + 20.0)) - 0.5);
    if (x < l) { rr = l; k -= 1.0; l = k + 0.5 * (hash(vec2(mod(k, n), row + 20.0)) - 0.5); }
    if (x > rr) { l = rr; k += 1.0; rr = k + 1.0 + 0.5 * (hash(vec2(mod(k + 1.0, n), row + 20.0)) - 0.5); }
    vec2 id = vec2(mod(k, n), row);
    float d = min(min(x - l, rr - x) * 3.0 / n, min(y - y0, y1 - y)) + 0.012 * (fb(uv, 30.0, 6.0) - 0.5);
    float face = smoothstep(0.004, 0.02, d), who = hash(id + 1.0), g = fb(uv, 54.0, 1.0), cloud = fb(uv, 7.0, who * 9.0);
    h = face * (0.7 + 0.14 * who + 0.1 * g + 0.08 * cloud);
    col = mix(vec3(0.47, 0.43, 0.36), vec3(0.56, 0.53, 0.47), who) * (0.85 + 0.3 * hash(id + 6.0));
    col = mix(col, vec3(0.40, 0.385, 0.36), 0.7 * step(0.82, hash(id + 13.0)));
    col *= (0.84 + 0.32 * g) * (0.88 + 0.24 * cloud);
    col = mix(col, vec3(0.62, 0.61, 0.52), 0.5 * smoothstep(0.66, 0.74, fb(uv, 14.0, 21.0)));      // lichen
    vec3 joint = mix(vec3(0.17, 0.15, 0.12), vec3(0.1, 0.115, 0.055), 0.85 * smoothstep(0.52, 0.7, fb(uv, 5.0, 8.0)));
    col = mix(joint * (0.6 + 0.8 * g), col, face);
    r = mix(0.95, 0.74, face);`,
  gravel: `
    vec4 a = vor(uv, vec2(44.0), 0.95), b = vor(uv + 0.37, vec2(80.0), 0.95);
    float sa = (1.0 - smoothstep(0.2, 0.6, a.x)) * step(0.62, a.z), sb = (1.0 - smoothstep(0.15, 0.62, b.x));
    float g = fb(uv, 50.0, 2.0), cloud = fb(uv, 6.0, 5.0);
    h = max(sa * (0.55 + 0.4 * a.w), sb * 0.5 * (0.5 + 0.5 * b.w)) * 0.9 + 0.1 * g;
    vec3 ca = mix(vec3(0.40, 0.345, 0.265), vec3(0.50, 0.46, 0.39), a.w), cb = mix(vec3(0.36, 0.305, 0.225), vec3(0.45, 0.395, 0.31), b.z);
    col = mix(vec3(0.33, 0.275, 0.20), cb, 0.75 * sb);
    col = mix(col, ca, 0.8 * smoothstep(0.1, 0.5, sa));
    col *= (0.84 + 0.2 * h + 0.1 * g) * (0.88 + 0.24 * cloud);
    r = 0.95;`,
  grass: `
    // turf from above: blades lying every way, thick and thin
    float clump = fb(uv, 6.0, 1.0), dry = fb(uv, 9.0, 4.0);
    h = 0.12 * clump;
    col = vec3(0.045, 0.06, 0.02);
    for (int k = 0; k < 5; k++) {
      float fk = float(k), n = 26.0 + 7.0 * fk;
      vec2 p = uv * n, i = floor(p), f = fract(p);
      for (int yy = -1; yy <= 1; yy++) for (int xx = -1; xx <= 1; xx++) {
        vec2 g = vec2(float(xx), float(yy)), c = mod(i + g, vec2(n));
        vec2 o = hash2(c + fk * 31.0), d = f - g - o;
        float t = 6.2832 * hash(c + fk * 7.0 + 0.5), len = 0.55 + 0.45 * hash(c + 3.3 + fk);
        vec2 e = vec2(cos(t), sin(t));
        float along = dot(d, e), across = abs(dot(d, vec2(-e.y, e.x)) + 0.35 * along * along), w = 0.1 * (1.0 - clamp(along / len, 0.0, 1.0));
        float on = step(0.0, along) * step(along, len) * (1.0 - smoothstep(w * 0.4, max(w, 1e-4), across));
        float top = (0.25 + 0.15 * fk + 0.4 * along / len) * (0.55 + 0.6 * clump);
        if (on > 0.3 && top > h) {
          h = top;
          float who = hash(c + 17.0 + fk);
          vec3 green = mix(vec3(0.075, 0.115, 0.028), vec3(0.15, 0.20, 0.06), who);
          green = mix(green, vec3(0.27, 0.25, 0.11), smoothstep(0.52, 0.85, dry + 0.3 * (who - 0.5)) * 0.8);
          col = green * (0.45 + 0.75 * along / len);
        }
      }
    }
    r = 0.9;`,
  soil: `
    float a = fb(uv, 8.0, 1.0), b = fb(uv, 40.0, 2.0);
    vec4 c = vor(uv, vec2(30.0), 0.9), l = vor(uv + 0.21, vec2(17.0), 0.9);
    float crumb = (1.0 - smoothstep(0.15, 0.55, c.x)) * step(0.4, c.z);
    h = 0.35 * a + 0.3 * b + 0.3 * crumb * c.w;
    col = mix(vec3(0.10, 0.066, 0.04), vec3(0.19, 0.135, 0.085), a) * (0.7 + 0.5 * b);
    // fallen leaves
    float t = 6.2832 * l.z;
    vec2 q = fract((uv + 0.21) * 17.0) - 0.5;
    float leaf = step(l.z, 0.5) * (1.0 - smoothstep(0.3, 0.4, l.x + 0.12 * sin(4.0 * atan(q.y, q.x) + t)));
    col = mix(col, mix(vec3(0.26, 0.15, 0.055), vec3(0.16, 0.12, 0.05), l.w) * (0.8 + 0.4 * b), leaf * 0.85);
    h = mix(h, 0.7 + 0.1 * l.w, leaf);
    r = 0.95;`,
  planks: `
    float n = 14.0, x = uv.x * n, k = floor(x), f = fract(x), off = hash(vec2(k, 2.0));
    float y = uv.y * 1.0 + off, j = floor(y * 1.0), end = min(fract(y), 1.0 - fract(y)) * 2.0;
    float who = hash(vec2(k, 7.0)), g = fb(vec2(uv.x * 1.0, uv.y * 0.125 + who), 64.0, who * 3.0), ring = fb(vec2(uv.x + 0.02 * sin(uv.y * 12.566 + who * 9.0), uv.y * 0.25), 36.0, 5.0);
    float edge = smoothstep(0.02, 0.09, min(f, 1.0 - f)) * smoothstep(0.0, 0.006, end);
    h = edge * (0.72 + 0.12 * who + 0.16 * g);
    col = mix(vec3(0.27, 0.185, 0.115), vec3(0.40, 0.31, 0.22), who) * (0.7 + 0.45 * g + 0.2 * ring);
    col = mix(col, vec3(0.36, 0.345, 0.32) * (0.75 + 0.4 * g), 0.35 + 0.3 * hash(vec2(k, 5.0)));    // silvered by the Sun
    col *= mix(0.25, 1.0, edge);
    r = 0.82;`,
  tiles: `
    // barrel tiles, course over course
    float n = 12.0, m = 7.0, y = uv.y * m, row = floor(y), f = fract(y), x = uv.x * n, k = floor(x), c = fract(x) - 0.5;
    vec2 id = vec2(k, mod(row, m));
    float who = hash(id + 3.0), slip = 0.05 * (hash(id + 8.0) - 0.5);
    f = clamp(f + slip, 0.0, 1.0);
    float over = sqrt(max(0.0, 1.0 - pow(abs(c) / 0.36, 2.0))), pan = 1.0 - over;
    float barrel = step(abs(c), 0.36) * (0.45 + 0.4 * over), low = 0.16 * pow(abs(c) * 2.0, 2.0);
    h = max(barrel, low) + 0.15 * (1.0 - f);
    float lip = smoothstep(0.0, 0.05, f), g = fb(uv, 40.0, 2.0), age = fb(uv, 5.0, 6.0);
    col = mix(vec3(0.43, 0.165, 0.082), vec3(0.56, 0.29, 0.16), who);
    col = mix(col, vec3(0.30, 0.125, 0.08), step(0.8, hash(id + 1.0)));
    col = mix(col, vec3(0.50, 0.40, 0.28), 0.6 * step(0.88, hash(id + 5.0)));
    col *= (0.75 + 0.45 * g);
    col = mix(col, vec3(0.25, 0.23, 0.15) * (0.7 + 0.6 * g), 0.55 * smoothstep(0.55, 0.75, age) * smoothstep(0.4, 0.7, g + 0.2));
    col *= mix(0.4, 1.0, lip) * mix(0.35, 1.0, smoothstep(0.0, 0.35, h));
    r = 0.85;`,
  slate: `
    float m = 10.0, n = 9.0, y = uv.y * m, row = floor(y), f = fract(y), x = uv.x * n + 0.5 * mod(row, 2.0), k = floor(x), c = fract(x);
    vec2 id = vec2(mod(k, n), row);
    float who = hash(id + 3.0), g = fb(vec2(uv.x, uv.y * 0.5), 30.0, 2.0), e = min(c, 1.0 - c);
    float edge = smoothstep(0.012, 0.04, e) * smoothstep(0.0, 0.06, f + 0.03 * (g - 0.5));
    h = edge * (0.35 + 0.45 * (1.0 - f) + 0.12 * who + 0.1 * g);
    col = mix(vec3(0.115, 0.13, 0.15), vec3(0.19, 0.205, 0.215), who) * (0.75 + 0.5 * g);
    col = mix(col, vec3(0.20, 0.165, 0.15), 0.6 * step(0.85, hash(id + 6.0)));
    col = mix(col, vec3(0.22, 0.24, 0.15), 0.5 * smoothstep(0.62, 0.78, fb(uv, 8.0, 9.0)));
    col *= mix(0.3, 1.0, edge);
    r = 0.62;`,
  bark: `
    float w = 0.09 * (fb(uv, 5.0, 3.0) - 0.5), a = fb(vec2(uv.x + w, uv.y * 0.25), 16.0, 1.0), ridge = 1.0 - abs(2.0 * fb(vec2(uv.x + w * 1.6, uv.y * 0.25 + 0.5), 12.0, 2.0) - 1.0);
    float g = fb(uv, 48.0, 5.0);
    h = 0.55 * pow(ridge, 3.0) + 0.3 * a + 0.12 * g;
    col = mix(vec3(0.075, 0.055, 0.04), vec3(0.25, 0.205, 0.155), smoothstep(0.15, 0.85, h)) * (0.8 + 0.4 * g);
    col = mix(col, vec3(0.13, 0.16, 0.07), 0.45 * smoothstep(0.55, 0.75, fb(uv, 6.0, 8.0)));
    r = 0.95;`,
  metal: `
    float a = fb(uv, 30.0, 1.0), b = fb(uv, 5.0, 2.0);
    h = 0.5 + 0.2 * a;
    col = vec3(0.9) * (0.9 + 0.12 * a) * (0.92 + 0.12 * b);
    r = 0.42 + 0.2 * a;`,
  leafy: `
    // leaves lying over leaves
    h = 0.0;
    col = vec3(0.012, 0.022, 0.006);
    r = 0.9;
    for (int k = 0; k < 4; k++) {
      float fk = float(k), n = 9.0 + 2.0 * fk;
      vec2 p = uv * n, i = floor(p), f = fract(p);
      for (int yy = -1; yy <= 1; yy++) for (int xx = -1; xx <= 1; xx++) {
        vec2 g = vec2(float(xx), float(yy)), c = mod(i + g, vec2(n)), o = hash2(c + fk * 13.0), d = f - g - o;
        float t = 1.5708 + 1.6 * (hash(c + fk * 5.0) - 0.5), cs = cos(t), sn = sin(t);
        d = vec2(d.x * cs + d.y * sn, d.y * cs - d.x * sn) / (0.55 + 0.25 * hash(c + 2.0));
        float u = clamp(d.x + 0.5, 0.0, 1.0), wide = 0.42 * pow(max(sin(3.1416 * pow(max(u, 0.0), 0.7)), 0.0), 0.8) * (1.0 + 0.1 * sin(u * 30.0));
        float in_ = step(abs(d.x), 0.5) * step(abs(d.y), wide);
        float top = 0.18 + 0.2 * fk + 0.18 * hash(c + 8.0) + 0.1 * (1.0 - abs(d.y) / max(wide, 0.01));
        if (in_ > 0.5 && top > h) {
          h = top;
          float who = hash(c + 21.0 + fk), rib = smoothstep(0.0, 0.05, abs(d.y)) * smoothstep(0.0, 0.06, abs(fract(u * 7.0 + abs(d.y) * 3.0) - 0.5) + 0.02);
          col = mix(vec3(0.05, 0.095, 0.022), vec3(0.115, 0.175, 0.045), who) * (0.42 + 0.22 * fk) * mix(1.35, 1.0, rib);
          r = 0.62;
        }
      }
    }`,
  rubble: `
    vec4 a = vor(uv, vec2(9.0, 13.0), 0.85);
    float gap = a.y - a.x, g = fb(uv, 44.0, 1.0), face = smoothstep(0.04, 0.16, gap + 0.05 * (g - 0.5));
    h = face * (0.55 + 0.3 * smoothstep(0.0, 0.5, gap) + 0.15 * g) + (1.0 - face) * 0.18 * g;
    col = mix(vec3(0.42, 0.375, 0.30), vec3(0.58, 0.53, 0.45), a.z) * (0.72 + 0.4 * a.w) * (0.78 + 0.44 * g);
    col = mix(vec3(0.33, 0.29, 0.225) * (0.7 + 0.6 * g), col, face);
    r = 0.93;`,
  brick: `
    float m = 20.0, n = 7.0, y = uv.y * m, row = floor(y), x = uv.x * n + 0.5 * mod(row, 2.0), k = floor(x);
    vec2 id = vec2(mod(k, n), row);
    float d = min(min(fract(x), 1.0 - fract(x)) * 1.5 / n, min(fract(y), 1.0 - fract(y)) * 1.5 / m) + 0.003 * (fb(uv, 60.0, 3.0) - 0.5);
    float face = smoothstep(0.004, 0.009, d), who = hash(id), g = fb(uv, 60.0, 1.0);
    h = face * (0.75 + 0.15 * who + 0.1 * g);
    col = mix(vec3(0.36, 0.17, 0.11), vec3(0.50, 0.29, 0.18), who) * (0.75 + 0.5 * hash(id + 4.0)) * (0.8 + 0.4 * g);
    col = mix(vec3(0.46, 0.42, 0.35) * (0.8 + 0.3 * g), col, face);
    r = 0.92;`,
  moss: `
    float a = fb(uv, 7.0, 1.0), b = fb(uv, 34.0, 2.0);
    vec4 c = vor(uv, vec2(26.0), 0.9);
    h = 0.35 * a + 0.35 * (1.0 - c.x) + 0.25 * b;
    col = mix(vec3(0.045, 0.075, 0.016), vec3(0.14, 0.18, 0.04), h) * (0.7 + 0.5 * b);
    r = 0.97;`,
};

const PAINT_VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const painter = (name) => /* glsl */ `
  ${NOISE}
  varying vec2 vUv;
  uniform float uTexel;       // a texel, in the tile
  void stuff(vec2 uv, out vec3 col, out float h, out float r) { ${LAYERS[name]} }
  void main() {
    vec3 col, c2;
    float h, r, hx, hy, h0x, h0y, r2;
    stuff(vUv, col, h, r);
  #if WHAT == 0
    gl_FragColor = vec4(sqrt(clamp(col, 0.0, 1.0)), clamp(h, 0.0, 1.0));
  #else
    vec2 e = vec2(uTexel, 0.0);
    stuff(vUv + e.xy, c2, hx, r2);
    stuff(vUv + e.yx, c2, hy, r2);
    stuff(vUv - e.xy, c2, h0x, r2);
    stuff(vUv - e.yx, c2, h0y, r2);
    float k = ${(RELIEF[name] / TILE_M[name]).toFixed(6)} / (2.0 * uTexel);
    vec2 slope = clamp(vec2(h0x - hx, h0y - hy) * k, -1.5, 1.5);
    float hollow = clamp(1.0 + 1.6 * (4.0 * h - hx - hy - h0x - h0y), 0.0, 1.0) * (0.55 + 0.45 * smoothstep(0.0, 0.45, h));
    gl_FragColor = vec4(slope / 3.0 + 0.5, clamp(r, 0.0, 1.0), hollow);
  #endif
  }
`;

// The layers painted, size texels square: { colour, relief, dispose }. colour: rgb the colour's root, a the height;
// relief: r g the slope along and up the surface (a third, plus a half), b roughness, a how open its hollows are.
export function paintMaterials(renderer, size, anisotropy = 8) {
  const make = () => {
    const t = new THREE.WebGLArrayRenderTarget(size, size, PAINTED, { depthBuffer: false, generateMipmaps: false, type: THREE.UnsignedByteType, format: THREE.RGBAFormat,
      minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy });
    t.texture.colorSpace = THREE.NoColorSpace;
    return t;
  };
  const targets = [make(), make()], scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  scene.add(quad);
  const was = { target: renderer.getRenderTarget(), auto: renderer.autoClear, tone: renderer.toneMapping };
  renderer.autoClear = false;
  renderer.toneMapping = THREE.NoToneMapping;
  for (let what = 0; what < 2; what++) for (let i = 0; i < PAINTED; i++) {
    const m = new THREE.ShaderMaterial({ vertexShader: PAINT_VERTEX, fragmentShader: painter(MATS[i]), defines: { WHAT: what }, uniforms: { uTexel: { value: 1 / size } }, depthTest: false, depthWrite: false });
    quad.material = m;
    targets[what].texture.generateMipmaps = i === PAINTED - 1;   // once, when the last is in
    renderer.setRenderTarget(targets[what], i);
    renderer.render(scene, camera);
    m.dispose();
  }
  renderer.setRenderTarget(was.target);
  renderer.autoClear = was.auto;
  renderer.toneMapping = was.tone;
  quad.geometry.dispose();
  return { colour: targets[0].texture, relief: targets[1].texture, dispose() { for (const t of targets) t.dispose(); } };
}

// As GLSL: a layer read at uv metres. The tile sizes as an array, for a surface whose layer is an attribute.
export const MATERIAL = /* glsl */ `
  uniform mediump sampler2DArray uStuff;
  uniform mediump sampler2DArray uRelief;
  const float TILE_M[${PAINTED}] = float[${PAINTED}](${MATS.slice(0, PAINTED).map((k) => (1 / TILE_M[k]).toFixed(6)).join(', ')});
  vec4 stuffAt(int layer, vec2 m) { vec4 t = texture(uStuff, vec3(m * TILE_M[layer], float(layer))); return vec4(t.rgb * t.rgb, t.a); }
  vec4 reliefAt(int layer, vec2 m) { vec4 t = texture(uRelief, vec3(m * TILE_M[layer], float(layer))); return vec4((t.rg - 0.5) * 3.0, t.ba); }
`;
