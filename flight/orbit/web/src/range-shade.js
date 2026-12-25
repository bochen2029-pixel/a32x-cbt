// The Range's ground as light: the shader every piece of it is drawn with. It stands in the globe's own light and air (earth-air.js, earth-sky.js),
// at the globe's exposure, so that the mountains, the sky behind them and the craft before them are one photograph. MIT.

import { AIR_GLSL } from './earth-air.js';
import { PRINT_GLSL, SKY_VIEW_GLSL } from './earth-sky.js';
import { RE } from './frames.js';
import { RANGE } from './range-land.js';

const f = (v) => { const s = String(v); return /[.e]/.test(s) ? s : `${s}.0`; };

export const WINDOW = 1024;            // corners of the net to a side of the window that is kept round the eye

export const RANGE_VERTEX = /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp isampler2D;
  attribute vec4 node;         // a piece's south-west corner on the map, m; m between its corners; its level
  uniform isampler2D uTable;   // the coarse table, eighths of a metre
  uniform highp sampler2D uWindow;   // the net's corners about the eye: the ground, and the ground without what is finer than the table
  uniform vec2 uEyeAt;         // the eye on the map: whole net squares, m, and the rest
  uniform vec2 uEyeOff;
  uniform float uEyeH;
  uniform mat3 uAxes;          // the map's east, north and up as the page draws
  uniform float uNear;         // a piece is cut in four while it is nearer than so many times its size
  uniform vec2 uFade;          // m from the eye: what is finer than the table goes between these
  varying vec3 vRel;
  varying vec2 vMap;
  varying float vHigh;
  varying float vFar;
  varying float vDepth;

  vec2 ground(vec2 p, bool fine) {
    if (fine) return texelFetch(uWindow, ivec2(floor(p / ${f(RANGE.net)} + 0.5)) & ${WINDOW - 1}, 0).rg;
    ivec2 c = ivec2(floor(p / ${f(RANGE.cell)} + 0.5)) + ${RANGE.table / 2};
    float h = any(lessThan(c, ivec2(0))) || any(greaterThan(c, ivec2(${RANGE.table - 1}))) ? 0.0 : float(texelFetch(uTable, c, 0).r) * ${f(1 / RANGE.units)};
    return vec2(h);
  }
  void main() {
    float apart = node.z;
    bool fine = node.w < 2.5;
    vec2 p = node.xy + position.xy * apart, odd = mod(position.xy, 2.0) * apart;
    vec2 off = p - uEyeAt - uEyeOff;
    vec2 g = ground(p, fine);
    float far = length(vec3(off, g.x - uEyeH));
    // on the way out to where the next coarser piece takes over, the corners it does not have come down onto its edges
    float reach = uNear * apart * 64.0, m = smoothstep(0.85, 1.0, far / reach);
    if (m > 0.0) g = mix(g, 0.5 * (ground(p - odd, fine) + ground(p + odd, fine)), m);
    float h = mix(g.x, g.y, smoothstep(uFade.x, uFade.y, far));
    float z = h - position.z * apart * 2.5;   // the skirt, for whatever crack is left between two pieces
    // round the Earth: the drop of the level, from differences so small numbers stay small
    vec3 at = vec3(off + (p * z - (uEyeAt + uEyeOff) * uEyeH) / ${f(RE)}, z - uEyeH - dot(off, p + uEyeAt + uEyeOff) / ${f(2 * RE)});
    vRel = uAxes * at;
    vMap = p;
    vHigh = h;
    vFar = far;
    vec4 view = viewMatrix * vec4(vRel, 1.0);
    vDepth = -view.z;
    gl_Position = projectionMatrix * view;
  }
`;

export const RANGE_FRAGMENT = /* glsl */ `
  precision highp float;
  precision highp int;
  const float RE = ${f(RE)};
  const float PI = 3.14159265;
  uniform sampler2D uSlopes;   // the table's own slopes, by the root, with smaller copies for afar
  uniform sampler2D uFine;     // the net's, about the eye
  uniform vec3 uEarthC;
  uniform vec3 uSun;
  uniform float uAlt;
  uniform float uSunE;
  uniform mat3 uAxes;
  uniform vec2 uFade;
  uniform float uEyeH;
  uniform vec2 uCut;           // m ahead of the eye: drawn between these, for the rest is another picture's
  varying vec3 vRel;
  varying vec2 vMap;
  varying float vHigh;
  varying float vFar;
  varying float vDepth;
  ${AIR_GLSL}
  ${SKY_VIEW_GLSL}
  ${PRINT_GLSL}

  vec2 slopeOf(vec2 s) { vec2 q = s * 2.0 - 1.0; return q * abs(q) * 4.0; }
  // how thick air of a scale height is between two heights, against the ground's
  float between(float a, float b, float scale) { float d = (b - a) / scale; return exp(-a / scale) * (abs(d) < 0.01 ? 1.0 - 0.5 * d : (1.0 - exp(-d)) / d); }

  void main() {
    if (vDepth < uCut.x || vDepth > uCut.y) discard;
    float r = length(vMap), edge = smoothstep(${f(RANGE.out)}, ${f(RANGE.out - 1500)}, r);
    if (edge <= 0.0) discard;
    vec3 d = vRel / max(vFar, 1e-3);
    // what the Earth's own curve hides
    if (vFar > 30000.0) { float t = clamp(dot(vRel, uEarthC) / dot(vRel, vRel), 0.0, 1.0); if (length(vRel * t - uEarthC) < RE - 3.0) discard; }
    vec2 slope = slopeOf(texture2D(uSlopes, (vMap / ${f(RANGE.cell)} + ${f(RANGE.table / 2 + 0.5)}) / ${f(RANGE.table)}).rg);
    float close = 1.0 - smoothstep(uFade.x, uFade.y, vFar);
    if (close > 0.0) slope = mix(slope, slopeOf(texture2D(uFine, (vMap / ${f(RANGE.net)}) / ${f(WINDOW)}).rg), close);
    vec3 n = normalize(vec3(-slope, 1.0)), N = uAxes * n, up = uAxes * vec3(vMap / RE, 1.0);
    up = normalize(up);

    // plain ground yet: grass, wood, rock and snow by height and slope
    float steep = 1.0 - n.z;
    vec3 grass = vec3(0.115, 0.125, 0.048), wood = vec3(0.030, 0.042, 0.020), rock = vec3(0.190, 0.172, 0.150), scree = vec3(0.230, 0.215, 0.195), snow = vec3(0.80, 0.84, 0.90);
    vec3 tone = mix(grass, wood, smoothstep(0.02, 0.06, steep) * (1.0 - smoothstep(1500.0, 1800.0, vHigh)));
    tone = mix(tone, scree, smoothstep(1600.0, 2000.0, vHigh));
    tone = mix(tone, rock, smoothstep(0.24, 0.38, steep));
    tone = mix(tone, snow, smoothstep(2000.0, 2500.0, vHigh - 1400.0 * steep) * (1.0 - smoothstep(0.42, 0.62, steep)));

    float mus = dot(up, uSun);
    vec3 sun = airSun(vHigh, mus), sky = airSky(mus);
    float lit = max(dot(N, uSun), 0.0);
    vec3 back = tone * (sun * lit + sky * (0.55 + 0.45 * n.z) + (0.5 - 0.5 * n.z) * 0.12 * (sun * max(mus, 0.0) + sky)) / PI;

    // the air before it, and the light that has gone astray into it
    vec3 through, T = exp(-vFar * (AIR_R * between(uEyeH, vHigh, 8000.0) + AIR_MX * between(uEyeH, vHigh, 1200.0)));
    vec3 veil = skyLight(normalize(d - uUp * (dot(d, uUp) - 0.004)), false, dot(d, uSun), through) * (1.0 - T) / max(1.0 - through, vec3(0.02));
    gl_FragColor = vec4(print(uSunE * (back * T + veil)), edge);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
