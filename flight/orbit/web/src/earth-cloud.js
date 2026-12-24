// The clouds, as GLSL that earth.js's shader takes in: two layers over the globe, low cloud and high, laid where the
// weather's map says (earth-weather.js) and given their billows and fibres from the noise blocks. Each is met where
// the eye's ray crosses its height, so the high slides over the low as the eye moves, and the tops of tall storms
// stand up. They are lit by the Sun through the air above them and by the sky: a billow is bright on the side toward
// the Sun and grey on the side away, thin edges glow when the Sun is behind them, and both layers throw their
// shadows on whatever lies under. MIT.

import { REACH_GLSL } from './earth-cumulus.js';
import { FAIR, LAYERS, STREETS } from './earth-weather.js';

export const CLOUD_GLSL = /* glsl */ `
  uniform sampler2D uWeather;   // low cloud's share and kind, high cloud's share, storms
  uniform float uWeatherTexel;  // m a texel at the equator
  uniform vec3 uSiteUp;         // the start, Earth-fixed
  uniform sampler2D uVolume;    // the low cloud near a low eye, drawn with its depth (earth-cumulus.js)
  uniform float uVolumeOn;      // how much of it stands for the flat cloud here: 1 low down, 0 from 52 km up
  const float LOW_AT = ${LAYERS.low.toFixed(1)};
  const float HIGH_AT = ${LAYERS.high.toFixed(1)};

  ${REACH_GLSL}
  vec2 mapUV(vec3 e) { return vec2(atan(e.y, e.x) / (2.0 * PI) + 0.5, 0.5 - asin(clamp(e.z, -1.0, 1.0)) / PI); }
  vec4 weatherAt(vec3 e, float foot) { return textureLod(uWeather, mapUV(e), log2(max(foot / uWeatherTexel, 1.0))); }

  float grainLod(float foot, float size) { return log2(max(foot * uGrainN / size, 1.0)); }

  // How far low cloud stands over the bare share of the sky at q: under nought there is none, and the more over it
  // the thicker. By the map's kind: at nought puffs a kilometre or two across, gathered in streets drawn out along the
  // wind; at a half open cells, rings of cloud some forty kilometres wide round clear middles; at one closed cells, a
  // sheet in patches with thin lanes between. The one goes over into the next, as it does down the trade winds.
  float lowAt(vec3 q, vec4 w, float foot) {
    if (w.r < 0.01) return -1.0;
    // none within some kilometres of the airfield, whose own drawing stands before the clouds
    float open = smoothstep(${FAIR.clear.toFixed(1)}, ${(FAIR.clear * 1.7).toFixed(1)}, distance(q, uSiteUp * RE));
    const vec3 along = vec3(${STREETS.along.map((v) => v.toFixed(4)).join(', ')});
    vec4 a = textureLod(uGrain, (q - along * (${STREETS.drawn.toFixed(2)} * dot(q, along))) / 98000.0 + 0.13, grainLod(foot, 98000.0));
    vec4 b = textureLod(uGrain, TURN * q / 11500.0 + 0.09 * a.rgb, grainLod(foot, 11500.0));
    float share = w.r * mix(0.3 + 1.4 * a.g, 1.0, max(w.g, smoothstep(0.55, 0.95, w.r)));
    float n = 0.36 * a.r + 0.10 * a.b + 0.40 * b.b + 0.14 * b.r;
    if (w.g > 0.05) {
      float cells = textureLod(uGrain, q / 170000.0 + 0.41 + 0.08 * (a.rgb - 0.5), grainLod(foot, 170000.0)).b;
      float rings = 0.60 * (1.0 - cells) + 0.26 * b.b + 0.14 * b.r, sheet = 0.46 * cells + 0.16 * a.b + 0.24 * b.b + 0.14 * a.r;
      n = w.g < 0.5 ? mix(n, rings, 2.0 * w.g) : mix(rings, sheet, 2.0 * w.g - 1.0);
    }
    n = clamp((n - 0.5) * 1.8 + 0.5, 0.0, 1.0);
    return n - 1.0 + share - 0.6 * (1.0 - open);
  }
  // And high cloud: fibres drawn out along the winds, and over storms a white shield with a broken edge.
  float highAt(vec3 q, vec4 w, float foot) {
    if (w.b < 0.02) return -1.0;
    vec4 a = textureLod(uGrain, q * vec3(1.0, 1.0, 1.7) / 640000.0 + 0.6, grainLod(foot, 400000.0));
    vec4 b = textureLod(uGrain, (q + 15000.0 * (a.rgb - 0.5)) * vec3(1.0, 1.0, 4.6) / 163000.0, grainLod(foot, 36000.0));
    float n = (0.6 * a.r + 0.4 * b.g - 0.5) * 1.5 + 0.5, comb = 0.0, near = 1.0 - smoothstep(350.0, 1200.0, foot);
    #if CLOUD_SHADOWS
    if (near > 0.0) {   // from under it, and from beside it: the fibres themselves, combed out along the wind, without which it is a smooth white pebble (at low a soft one: one more look into the noise there cost a fifth of a frame)
      vec4 d = textureLod(uGrain, (q + 5200.0 * (b.rgb - 0.5)) * vec3(1.0, 1.0, 5.5) / 31000.0 + 0.31, grainLod(foot, 5600.0));
      comb = (0.45 * d.g + 0.35 * d.b + 0.2 * d.a - 0.5) * near;
    }
    #endif
    n = clamp(n + comb, 0.0, 1.0);
    float wisps = 0.5 * (n - 1.0 + w.b);
    if (wisps > 0.0) wisps *= mix(1.0, wisps / (wisps + 0.10), near);   // and no edge to them: they thin away
    if (w.a < 0.02) return wisps;
    vec4 c = textureLod(uGrain, TURN * q / 74000.0 + 0.05 * a.rgb, grainLod(foot, 74000.0));
    return max(wisps, clamp((0.35 * a.b + 0.65 * c.b - 0.5) * 1.5 + 0.5 + 0.8 * comb, 0.0, 1.0) - 1.0 + min(1.0, w.a * 1.15));
  }
  float lowCover(float h) { return h <= 0.0 ? 0.0 : 1.0 - exp(-h * (4.0 + 26.0 * h)); }
  // The noise is averaged over a far pixel before it is held against the share, and an average of puffs and gaps seldom
  // reaches it: half the cloud would go by four kilometres a pixel. So its edge is let out by as much as makes a pixel
  // hide, on the average, what the puffs in it do (measured on the point functions of earth-below.js, 60 m to 8 km).
  float lowOver(float h, float foot) { float b = 0.092 * (1.0 - exp(-foot / 1700.0)); return 0.5 * (h + sqrt(h * h + b * b)); }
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
    float side = clamp(0.62 + mix(2.6, 3.2, low) * (h - sunward), 0.14, 1.12) * mix(1.0, 0.7, thin);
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
        // smoothed over 4 by 4 texels already, which left it half a texel along (earth-cumulus.js, SMOOTH)
        vec4 v = uVolumeOn * textureLod(uVolume, screenUV - 0.5 / vec2(textureSize(uVolume, 0)), 0.0);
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
      float thick = isLow ? lowOver(lowAt(q, w, foot), foot) : highAt(q, w, foot);
      WHEN(thick > 0.004) {
      #if CLOUD_SHADOWS
        float sunward = isLow ? lowOver(lowAt(q2, w, foot), foot) : highAt(q2, w, foot);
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
      alpha *= fade * (isLow ? 1.0 - uVolumeOn * standing(t) : 1.0);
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
    return (1.0 - 0.82 * lowCover(lowOver(lowAt(el * RE, wl, foot * 1.4), foot * 1.4))) * (1.0 - 0.6 * smoothstep(0.25, 0.95, max(wh.b * 0.7, wh.a)));
  }
`;
