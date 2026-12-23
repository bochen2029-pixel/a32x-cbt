// The clouds, as GLSL that earth.js's shader takes in: two layers over the globe, low cloud and high, laid where the
// weather's map says (earth-weather.js) and given their billows and fibres from the noise blocks. Each is met where
// the eye's ray crosses its height, so the high slides over the low as the eye moves, and the tops of tall storms
// stand up. They are lit by the Sun through the air above them and by the sky: a billow is bright on the side toward
// the Sun and grey on the side away, thin edges glow when the Sun is behind them, and both layers throw their
// shadows on whatever lies under. MIT.

import { VOLUME } from './earth-cumulus.js';
import { FAIR, LAYERS } from './earth-weather.js';

export const CLOUD_GLSL = /* glsl */ `
  uniform sampler2D uWeather;   // low cloud's share and kind, high cloud's share, storms
  uniform float uWeatherTexel;  // m a texel at the equator
  uniform vec3 uSiteUp;         // the start, Earth-fixed
  uniform sampler2D uVolume;    // the low cloud near a low eye, drawn with its depth (earth-cumulus.js)
  uniform float uVolumeOn;      // how much of it stands for the flat cloud here: 1 low down, 0 from 25 km up
  const float LOW_AT = ${LAYERS.low.toFixed(1)};
  const float HIGH_AT = ${LAYERS.high.toFixed(1)};

  vec2 mapUV(vec3 e) { return vec2(atan(e.y, e.x) / (2.0 * PI) + 0.5, 0.5 - asin(clamp(e.z, -1.0, 1.0)) / PI); }
  vec4 weatherAt(vec3 e, float foot) { return textureLod(uWeather, mapUV(e), log2(max(foot / uWeatherTexel, 1.0))); }

  float grainLod(float foot, float size) { return log2(max(foot * uGrainN / size, 1.0)); }

  // How far low cloud stands over the bare share of the sky at q: under nought there is none, and the more over it
  // the thicker. Puffs a few kilometres across that gather in clumps with clear lanes between, or a sheet in cells
  // tens of kilometres wide, by the map's kind.
  float lowAt(vec3 q, vec4 w, float foot) {
    if (w.r < 0.01) return -1.0;
    // none within some kilometres of the airfield, whose own drawing stands before the clouds
    float open = smoothstep(${FAIR.clear.toFixed(1)}, ${(FAIR.clear * 1.7).toFixed(1)}, distance(q, uSiteUp * RE));
    vec4 a = textureLod(uGrain, q / 131000.0 + 0.13, grainLod(foot, 131000.0));
    vec4 b = textureLod(uGrain, TURN * q / 16500.0 + 0.09 * a.rgb, grainLod(foot, 16500.0));
    float share = w.r * mix(0.3 + 1.4 * a.g, 1.0, max(w.g, smoothstep(0.55, 0.95, w.r)));
    float puffs = 0.26 * a.r + 0.22 * a.b + 0.52 * b.b, sheet = puffs;
    if (w.g > 0.05) {
      vec4 c = textureLod(uGrain, q / 356000.0 + 0.41 + 0.06 * (a.rgb - 0.5), grainLod(foot, 356000.0));
      sheet = 0.42 * c.b + 0.26 * a.b + 0.2 * b.b + 0.12 * a.r;
    }
    float n = clamp((mix(puffs, sheet, w.g) - 0.5) * 1.8 + 0.5, 0.0, 1.0);
    return n - 1.0 + share - 0.6 * (1.0 - open);
  }
  // And high cloud: fibres drawn out along the winds, and over storms a white shield with a broken edge.
  float highAt(vec3 q, vec4 w, float foot) {
    if (w.b < 0.02) return -1.0;
    vec4 a = textureLod(uGrain, q * vec3(1.0, 1.0, 1.7) / 640000.0 + 0.6, grainLod(foot, 400000.0));
    vec4 b = textureLod(uGrain, (q + 15000.0 * (a.rgb - 0.5)) * vec3(1.0, 1.0, 4.6) / 163000.0, grainLod(foot, 36000.0));
    float n = clamp((0.6 * a.r + 0.4 * b.g - 0.5) * 1.5 + 0.5, 0.0, 1.0), wisps = 0.5 * (n - 1.0 + w.b);
    if (w.a < 0.02) return wisps;
    vec4 c = textureLod(uGrain, TURN * q / 74000.0 + 0.05 * a.rgb, grainLod(foot, 74000.0));
    return max(wisps, clamp((0.35 * a.b + 0.65 * c.b - 0.5) * 1.5 + 0.5, 0.0, 1.0) - 1.0 + min(1.0, w.a * 1.15));
  }
  float lowCover(float h) { return h <= 0.0 ? 0.0 : 1.0 - exp(-h * (4.0 + 26.0 * h)); }
  float highCover(float h, float storm) { return h <= 0.0 ? 0.0 : 1.0 - exp(-h * mix(1.9 + 1.5 * h, 9.0 + 14.0 * h, smoothstep(0.05, 0.4, storm))); }

  // The distance along the ray to the shell at height h, or -1: from o (b = o.d, the eye alt over the sphere).
  float shellAt(float b, float h) {
    float c = (uAlt - h) * (2.0 * RE + uAlt + h), disc = b * b - c;
    if (disc < 0.0) return -1.0;
    float s = sqrt(disc);
    return c > 0.0 ? (b < 0.0 ? c / (-b + s) : -1.0) : -b + s;
  }

  // A cloud's light: h how far it stands up here, sunward how far a step toward the Sun; mus the Sun's height there;
  // nu the ray's angle from the Sun. For sunlight of 1.
  vec3 cloudLight(float h, float sunward, float mus, float nu, vec3 sun, vec3 sky) {
    float thin = exp(-6.0 * h), low = 1.0 - smoothstep(0.1, 0.6, mus);
    float side = clamp(0.74 + mix(1.35, 2.6, low) * (h - sunward), 0.16, 1.12) * mix(1.0, 0.72, thin);
    // the sides of a billow face a low Sun that the ground under it only grazes
    float falls = max(0.0, 0.76 * mus + 0.24 * smoothstep(-0.02, 0.2, mus)) + 0.05 * smoothstep(-0.05, 0.05, mus);
    float through = thin * 0.5 * airPhaseM(nu) * smoothstep(-0.05, 0.03, mus);   // the silver lining
    return sun * (0.95 / PI * side * falls + through) + sky * (0.88 / PI) * mix(0.62, 1.0, clamp(side, 0.0, 1.0));
  }

  // Both layers over what is behind them. o, d: the ray in three.js's axes; tEnd: how far it goes before the ground, or
  // -1 for the sky; light, through: the air's whole light along it and what it lets by. c is what is behind, seen
  // through all the air; what comes back is the same with the clouds over it; hidden: how much they hide.
  vec3 cloudsOver(vec3 c, vec3 o, vec3 d, float b, float tEnd, float nu, vec3 light, vec3 through, out float hidden) {
    hidden = 0.0;
    float below = uAlt < LOW_AT ? 1.0 : 0.0;
    vec3 sunE = uToEcef * uSun;
    for (int k = 0; k < 2; k++) {
      // the farther layer first: from above the low one, from below the high
      bool isLow = (k == 0) == (uAlt > HIGH_AT || (uAlt > LOW_AT && b < 0.0));
      if (isLow && uVolumeOn > 0.0) {
        // four looks about the pixel: they average the walk's dither away, and leave a heap's own edge soft
        vec2 px = 0.85 / vec2(textureSize(uVolume, 0));
        vec4 v = 0.25 * uVolumeOn * (textureLod(uVolume, screenUV + px, 0.0) + textureLod(uVolume, screenUV - px, 0.0)
          + textureLod(uVolume, screenUV + vec2(px.x, -px.y), 0.0) + textureLod(uVolume, screenUV + vec2(-px.x, px.y), 0.0));
        c = c * (1.0 - v.a) + v.rgb;
        hidden = hidden + (1.0 - hidden) * v.a;
      }
      float h = isLow ? LOW_AT : HIGH_AT, t = shellAt(b, h);
      if (t <= 0.0 || (tEnd > 0.0 && t > tEnd)) continue;
      vec3 p = o + d * t, n = normalize(p), e = uToEcef * n;
      float cosv = abs(dot(n, d)), foot = t * uPixelAngle / sqrt(max(cosv, 0.02));
      vec4 w = weatherAt(e, foot);
      WHEN(isLow ? w.r >= 0.01 : w.b >= 0.02) {
      vec3 q = e * RE, toward = sunE - e * dot(sunE, e);
      float reach = max(isLow ? 1500.0 : 9000.0, foot * 1.5), mus = dot(n, uSun);
      vec3 q2 = q + normalize(toward + 1e-5) * reach;
      float thick = isLow ? lowAt(q, w, foot) : highAt(q, w, foot);
      WHEN(thick > 0.0) {
      #if CLOUD_SHADOWS
        float sunward = isLow ? lowAt(q2, w, foot) : highAt(q2, w, foot);
      #else
        float sunward = 0.75 * thick;
      #endif
      vec3 sun = airSun(h, mus);
      // the high cloud's shadow on the low
      #if CLOUD_SHADOWS
        if (isLow) {
          vec4 ws = weatherAt(normalize(e + sunE * ((HIGH_AT - LOW_AT) / RE) / max(mus, 0.12)), foot);
          sun *= 1.0 - 0.7 * smoothstep(0.25, 0.95, max(ws.b * 0.7, ws.a));
        }
      #endif
      vec3 lit = uSunE * cloudLight(thick, sunward, mus, nu, sun, airSky(mus));
      float alpha = isLow ? lowCover(thick) : highCover(thick, w.a);
      // the air before the cloud: its share of the whole ray's light, by what each lets through
      float up = dot(-d, n);
      vec3 Tc = uAlt > h ? (uAlt > AIR_TOP ? airT(h, up) : clamp(airT(h, up) / max(airT(uAlt, -b / (RE + uAlt)), vec3(1e-3)), 0.0, 1.0)) : clamp(airT(uAlt, b / (RE + uAlt)) / max(airT(h, -up), vec3(1e-3)), 0.0, 1.0);
      vec3 before = light * clamp((1.0 - Tc) / max(1.0 - through, vec3(1e-3)), 0.0, 1.0);
      float fade = smoothstep(0.004, 0.03, cosv);   // edge on, a layer has no depth here: let it go
      alpha *= fade * (isLow ? 1.0 - uVolumeOn * (1.0 - smoothstep(${VOLUME.near.toFixed(1)}, ${VOLUME.far.toFixed(1)}, t)) : 1.0);
      c = c * (1.0 - alpha) + (lit * Tc + before) * alpha;
      hidden = hidden + (1.0 - hidden) * alpha;
      } }
    }
    return c;
  }

  // How much of the Sun the clouds let down to the ground at e: the low cloud's own shapes, the high one's by its map.
  float cloudShade(vec3 e, vec3 sunE, float mus, float foot) {
    float k = 1.0 / max(mus, 0.1);
    vec3 el = normalize(e + sunE * (LOW_AT / RE) * k);
    vec4 wl = weatherAt(el, foot), wh = weatherAt(normalize(e + sunE * (HIGH_AT / RE) * k), foot);
    return (1.0 - 0.82 * lowCover(lowAt(el * RE, wl, foot * 1.4))) * (1.0 - 0.6 * smoothstep(0.25, 0.95, max(wh.b * 0.7, wh.a)));
  }
`;
