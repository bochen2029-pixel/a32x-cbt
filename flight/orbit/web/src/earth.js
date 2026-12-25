// The Earth and its sky, drawn as one full-screen pass: each pixel's ray is intersected with the sphere
// exactly (no mesh, so it is as round at 3 m as at 3,000 km) and coloured from maps the page paints itself: the
// coastlines (land.js), the land's tones, growth, snow and slopes (earth-map.js, earth-ground.js), the day's
// weather (earth-weather.js, earth-cloud.js) and the towns' lights. And the stars behind it. MIT.
//
// The Sun lights the ground, the clouds and the air with the irradiance three.js's own Sun has for the
// craft and the Ring, so a white cloud and the craft's white paint are as bright as each other, as they
// are in photographs from orbit. The air is worked out ahead into tables (earth-air.js) and once a frame into one
// of the sky seen from the eye (earth-sky.js), scattered light and all: a pixel only looks it up. The natural light
// has an exposure of its own, set from what is in view, and a print's contrast (print(), below); what shines by
// itself, the towns and the airglow, is added after. The coastlines, the towns, the heights, the land's cover and
// greenness are real data; the finer country, the weather and every tone are this project's (docs/provenance.md, 1h).
// What it costs is the tier's, by defines (quality.js, earth).
//
// At a fraction of the picture's size (setResolution: the low tier's, and the frame rate's controller's at
// medium and high), the light is worked out for a quarter of the pixels and brought to full size by a
// composite, all but a band round the limb and a square round the Sun, which are drawn as geometry and
// worked out in full (bandAngles says where).

import * as THREE from 'three';
import { AIR_GLSL, airTables, exposure } from './earth-air.js';
import { below, insideCloud } from './earth-below.js';
import { CLOUD_GLSL } from './earth-cloud.js';
import { COUNTRY_GLSL, Country, REACH } from './earth-country.js';
import { CUMULUS_GLSL, CUMULUS_MAIN, CumulusPass, VOLUME } from './earth-cumulus.js';
import { GROUND_GLSL } from './earth-ground.js';
import { paintLand, paintShape, temperature } from './earth-map.js';
import { Night } from './earth-night.js';
import { Standing } from './earth-standing.js';
import { noiseBlocks } from './earth-noise.js';
import { PRINT_GLSL, SKY_VIEW_GLSL, SkyView, airUniforms } from './earth-sky.js';
import { paintWeather } from './earth-weather.js';
import { RE } from './frames.js';
import { maskBytes, paintLights } from './land.js';
import { sunSeen } from './sky-model.js';

// Where the Earth is worked out at a fraction of the picture's size (resolution under 1), the band round the
// limb that is worked out in full instead (bandAngles): where the ground's distance changes by more than
// `ground` of itself (its logarithm, 15 %) across a sample of the small picture, where the height of the
// sky's rays' lowest points changes by more than `sky` metres across one, while it is under the air's top,
// and `margin` samples either side of the limb whatever; and round the Sun, `sun` radians from its centre.
export const EARTH_UPSAMPLE = { ground: 0.15, sky: 2000, margin: 2, sun: 0.0065 };
const RA_HEIGHT = 100000;   // m: the air's top, as the shader has it (RA)

const VERTEX = /* glsl */ `
  varying vec2 vNdc;
  void main() {
    vNdc = position.xy;
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }
`;

// The band round the limb and the square round the Sun, as geometry, so that only their pixels are worked
// out in full: a strip of directions between two cones round the direction of the Earth's centre, and four
// directions round the Sun's. Each vertex's position: x the angle round (or the square's corner, -1 or 1),
// y which cone (or the corner's other coordinate), z 0 for the strip, 1 for the square.
const VERTEX_BAND = /* glsl */ `
  uniform vec3 uCentreDir;   // toward the Earth's centre, unit
  uniform vec3 uAxisU;       // and two directions square to it and to each other
  uniform vec3 uAxisV;
  uniform vec2 uStrip;       // the strip's inner and outer angles from uCentreDir, rad
  uniform vec3 uSunSeen;
  uniform vec3 uSunU;
  uniform vec3 uSunV;
  uniform float uSunSquare;  // the square's half-side, rad
  void main() {
    vec3 dir;
    if (position.z < 0.5) {
      float th = mix(uStrip.x, uStrip.y, position.y);
      dir = cos(th) * uCentreDir + sin(th) * (cos(position.x) * uAxisU + sin(position.x) * uAxisV);
    } else {
      dir = normalize(uSunSeen + uSunSquare * (position.x * uSunU + position.y * uSunV));
    }
    gl_Position = projectionMatrix * viewMatrix * vec4(dir * 1.0e7, 1.0);
  }
`;

const SHARED = /* glsl */ `
  precision highp float;
  uniform mat4 uInvProj;
  uniform mat4 uCamWorld;
  uniform vec3 uCamFwd;
  uniform vec3 uEarthC;      // the Earth's centre from the eye, m, three.js axes
  uniform float uAlt;        // the eye's height above the sphere, from doubles
  uniform vec3 uSun;
  uniform mat3 uToEcef;
  uniform sampler2D uLand;
  uniform sampler2D uCities;
  uniform float uTexel;      // m per texel of the mask at the equator
  uniform float uCityTexel;  // and of the night lights
  uniform float uPixelAngle;
  uniform float uNear;
  uniform float uFar;
  uniform vec3 uDay;         // toward the Sun, whatever lights the ground: uSun is the Moon once the Sun is well gone
  uniform vec3 uSunSeen;     // and where the Sun is seen, lifted by the air
  uniform float uVeil;       // the share of the air's veil kept looking straight down from above it
  uniform float uSunE;       // the Sun's irradiance, as three.js's Sun lights the craft
  uniform float uCityGain;
  uniform int uDebug;
  varying vec2 vNdc;

  const float RE = ${RE.toFixed(1)};
  const float PI = 3.14159265;
  ${AIR_GLSL}
  ${SKY_VIEW_GLSL}

  vec2 screenUV;             // the pixel's place in the picture, 0 to 1
  ${GROUND_GLSL}
  ${CLOUD_GLSL}
  ${COUNTRY_GLSL}

  // The ray through a point of the picture (NDC), from the eye.
  vec3 rayDir(vec2 ndc) {
    vec4 v = uInvProj * vec4(ndc, 1.0, 1.0);
    return normalize(mat3(uCamWorld) * (v.xyz / v.w));
  }

  ${PRINT_GLSL}

  // The airglow: oxygen's green in a thin shell 95 km up and a faint red haze round 250, seen edge-on at the limb; seen
  // where the Sun is well under the horizon. Edge-on is some 750 km of it: an eye in the shell or under it, looking up and
  // out, looks through its 11 km at a slant, and sees a fiftieth of that overhead, not a green sky.
  vec3 airglow(vec3 o, vec3 d, float b) {
    vec3 pt = o + d * max(-b, 0.0);
    float r = length(pt), hc = (r - RE) * 0.001, dark = smoothstep(0.05, -0.28, dot(pt / r, uDay)), down = smoothstep(0.02, -0.02, b / length(o));
    float shell = exp(-(hc - 95.0) * (hc - 95.0) / 26.0) + 0.16 * smoothstep(60.0, 95.0, hc) * smoothstep(135.0, 98.0, hc) + 0.05 * smoothstep(0.0, 60.0, hc) * smoothstep(100.0, 95.0, hc);
    float slant = sqrt(max(0.0, 1.0 - (dot(o, o) - b * b) / ((RE + 95000.0) * (RE + 95000.0))));
    shell = shell * down + smoothstep(108.0, 90.0, uAlt * 0.001) * min(0.5, 0.0146 / max(slant, 0.02));
    float haze = exp(-(hc - 245.0) * (hc - 245.0) / 5200.0) * (uAlt > 245000.0 ? down : 1.0);
    return dark * step(uAlt, 1.2e6) * (vec3(0.10, 0.34, 0.13) * 0.115 * shell + vec3(0.30, 0.07, 0.05) * 0.020 * haze);
  }
  // What the night sky sheds: airglow and starlight, blue-grey, so that cloud and coast show faintly under it; and
  // near the start the towns' light in the haze, warm, thickest at the horizon.
  vec3 nightLight(float mus) { return vec3(0.0021, 0.0029, 0.0042) * smoothstep(0.02, -0.2, mus); }
  vec3 cityGlow(vec3 d, bool ground) {
    float low = exp(-uAlt / 2600.0) * smoothstep(90000.0, 30000.0, length(uEyeSite)) * smoothstep(0.0, -0.12, uDay.y);
    float rise = -dot(d, uEarthC) / (RE + uAlt);
    return ground ? vec3(0.0) : vec3(0.030, 0.021, 0.014) * low * exp(-max(rise, 0.0) * 6.5) + vec3(0.0030, 0.0036, 0.0052) * low;
  }

  #if EARTH_PASS != 2 && EARTH_PASS != 4
  // All the light along a ray: its colour (before the camera's gain) and alpha, the sky's transmittance,
  // which the blending keeps of what is behind (0 on the ground); tHit: how far the ground is, or -1.
  // SMOOTH_ONLY leaves out the sky's two sharp things, the Sun's disc and the airglow's line, for the pass
  // at a fraction of the picture's size, whose composite works them out at full size.
  vec4 shade(vec3 d, out float tHit) {
    vec3 o = -uEarthC;
    float b = dot(o, d);
    float cE = uAlt * (2.0 * RE + uAlt);   // |o|^2 - RE^2, from doubles
    float discE = b * b - cE;
    float tEarth = -1.0;
    if (cE > 0.0 && b < 0.0 && discE > 0.0) tEarth = cE / (-b + sqrt(discE));
    float nu = dot(d, uSun), hidden = 0.0;
    vec3 T, light = uSunE * skyLight(d, tEarth > 0.0, nu, T);   // the air's light along the ray, and what comes through it
    // looking down through the air from above it, less of its veil than there is, as a photographer's filter takes it,
    // so that the land keeps its colours; all of it toward the horizon and from low down
    if (tEarth > 0.0) light *= mix(1.0, uVeil, smoothstep(600.0, 16000.0, uAlt) * smoothstep(0.06, 0.4, dot(d, uEarthC) / (RE + uAlt)));
    vec3 natural = vec3(0.0), lamps = vec3(0.0);
    // the clouds first: what they add, and how much of what is behind they hide
    WHEN(tEarth > 0.0 || uAlt < AIR_TOP * 0.5 || b * b > dot(o, o) - (RE + 20000.0) * (RE + 20000.0)) {
      natural = cloudsOver(vec3(0.0), o, d, b, tEarth, nu, light, T, hidden);
    }
    WHEN(tEarth > 0.0) {
      vec3 P = o + d * tEarth;
      vec3 n = normalize(P);
      vec3 e = uToEcef * n, q = e * RE, sunE = uToEcef * uSun;
      vec2 uv = mapUV(e);
      vec3 east = normalize(vec3(-e.y, e.x, 1e-6)), north = cross(e, east);
      float mus = dot(n, uSun), cv = max(dot(-d, n), 0.02);
      float foot = tEarth * uPixelAngle / sqrt(max(cv, 0.05));   // a pixel's reach on the ground: the mean of along and across
      // land or sea, the coast's edge broken up under the map's texel
      float mask = textureLod(uLand, uv, log2(max(foot / uTexel, 1.0))).r;
      float land = mask;
      if (mask > 0.02 && mask < 0.98) land = smoothstep(0.36, 0.64, mask + 0.3 * (textureLod(uGrain, q / 26000.0, grainLod(foot, 26000.0)).r - 0.5));
      vec3 sun = airSun(0.0, mus), sky = airSky(mus);
      #if CLOUD_SHADOWS
        WHEN(mus > -0.02 && hidden < 0.985) sun *= cloudShade(e, sunE, mus, foot);
      #endif
      vec3 back = vec3(0.0), albedo = vec3(0.0), shoal = vec3(0.0);
      // round the start the country's own maps stand for the globe's, eased in over a hundred kilometres
      float ours = 0.0;
      vec2 site = uEyeSite + vec2(d.x, -d.z) * tEarth;   // m east and north of the start, from the eye's doubles
      vec4 home = vec4(0.0);
      WHEN(uCountryOn.x > 0.5 && hidden < 0.985 && dot(e, uSiteUp) > 0.99) {
        ours = 1.0 - smoothstep(${REACH.full.toFixed(1)}, ${REACH.none.toFixed(1)}, length(site) + 90000.0 * (textureLod(uGrain, q / 260000.0, 0.0).g - 0.5));
        WHEN(ours > 0.0) {
          home = countryAt(site, foot);
          // under the finest map's texel, the grass, the furrows and the leaves
          WHEN(foot < 9.0) {
            #if BANDS > 3
              vec4 g1 = textureLod(uGrain, TILT * (site / 187.0) + 0.3, grainLod(foot, 187.0));
              float g2 = textureLod(uGrain, TILT * (site / 23.0) + 0.7, grainLod(foot, 23.0)).b - 0.5, g3 = textureLod(uGrain, TILT * (site / 2.9) + 0.1, grainLod(foot, 2.9)).r - 0.5;
              home.rgb *= 1.0 + (1.0 - smoothstep(3.0, 9.0, foot)) * (0.24 * (g1.r - 0.5) + 0.26 * g2 + 0.3 * g3);
            #else
              vec4 g = textureLod(uGrain, TILT * (site / 13.0) + 0.3, grainLod(foot, 13.0));   // one look for three
              home.rgb *= 1.0 + (1.0 - smoothstep(3.0, 9.0, foot)) * 0.34 * (g.r + g.b - 1.0);
            #endif
          }
          land *= 1.0 - home.a * ours;
          shoal = home.rgb;
        }
      }
      WHEN(land > 0.0 && hidden < 0.985) {
        Ground G;
        G.albedo = vec3(0.0);
        G.normal = e;
        G.rough = 0.0;
        G.n = 0.0;
        WHEN(ours < 0.995) G = landAt(e, q, uv, foot, east, north);
        albedo = mix(G.albedo, home.rgb, ours);
        // the ground's own slope takes the Sun; where the level ground is past sunset the high slopes still catch it
        float ndl = max(dot(normalize(mix(G.normal, e, ours)), sunE), 0.0) * smoothstep(-0.06, 0.02, mus);
        // by dusk the ground is lifted a little against the sky, as a landscape photographer's graduated glass does it
        back = land * albedo * (sun * ndl + sky) / PI * (1.0 + 1.6 * smoothstep(0.12, -0.03, mus) * smoothstep(30000.0, 3000.0, uAlt));
        lamps += land * albedo * nightLight(dot(n, uDay)) * 2.2;
      }
      WHEN(land < 1.0 && hidden < 0.985) {
        // the sea: its own colour, the sky in it, more of it toward the horizon, and the Sun's glint off its waves' slopes
        vec4 shape = textureLod(uShape, uv, log2(max(foot / uMapTexel.y, 1.0)));
        vec3 water = mix(seaColour(q, shape.a, foot), shoal, ours);
        float fres = 0.02 + 0.98 * pow(1.0 - cv, 5.0), s2 = mix(seaSlopes(q, foot), 0.0045, ours);   // a lake lies stiller
        vec3 h = normalize(uSun - d);
        float ch = max(dot(n, h), 1e-3), t2 = (1.0 - ch * ch) / (ch * ch);
        float fsun = 0.02 + 0.98 * pow(1.0 - max(dot(h, uSun), 0.0), 5.0);
        float glint = fsun * exp(-t2 / s2) / (4.0 * PI * s2 * cv * ch * ch * ch * ch);
        #if GLITTER
          // close enough to see the waves, the glint breaks into the facets that catch the Sun
          WHEN(foot < 60.0) {
            float facet = textureLod(uGrain, q / 90.0, grainLod(foot, 90.0)).r;
            glint *= mix(1.0, 5.0 * smoothstep(0.72, 0.95, facet), 1.0 - smoothstep(4.0, 60.0, foot));
          }
        #endif
        vec3 sea = water * (sun * max(mus, 0.0) + sky) / PI + sky / PI * fres * mix(1.0, 2.0, pow(1.0 - cv, 3.0)) + sun * glint;
        // the polar seas' ice: floes thickening poleward from the season's edge
        float icy = max(smoothstep(uIceEdge.x, uIceEdge.x + 0.035, e.z), smoothstep(uIceEdge.y, uIceEdge.y + 0.035, -e.z));
        WHEN(icy > 0.0) {
          float floe = smoothstep(1.0 - icy - 0.08, 1.0 - icy + 0.08, textureLod(uGrain, q / 210000.0, grainLod(foot, 210000.0)).b * 0.7 + 0.3 * textureLod(uGrain, q / 31000.0, grainLod(foot, 31000.0)).b);
          sea = mix(sea, vec3(0.62, 0.68, 0.74) * (sun * max(mus, 0.0) + sky) / PI, floe);
        }
        back += (1.0 - land) * sea;
        albedo = mix(water, albedo, land);
      }
      natural += (uSunE * back * T + light) * (1.0 - hidden);
      lamps = lamps * (1.0 - hidden) + nightLight(dot(n, uDay)) * hidden * 0.9;
      // the towns' lights, out of the Sun; a speckle of streets where a pixel is smaller than a town
      float night = smoothstep(0.06, -0.1, dot(n, uDay));
      WHEN(night > 0.0) {
        float town = textureLod(uCities, uv, log2(max(foot / uCityTexel, 1.0))).r;
        WHEN(town > 0.0) {
          vec4 g = textureLod(uGrain, q / 14000.0, grainLod(foot, 14000.0));
          vec3 tint = mix(vec3(1.0, 0.62, 0.3), vec3(1.0, 0.86, 0.66), g.g);
          lamps += uCityGain * tint * town * town * (0.3 + 1.4 * smoothstep(0.35, 0.8, g.r)) * night * (1.0 - 0.9 * hidden) * T;
        }
      }
      if (uDebug == 1) natural = albedo * 3.0;
      if (uDebug == 2) natural = light;
      if (uDebug == 3) natural = vec3(mask, land, hidden);
      if (uDebug == 4) natural = uSunE * back;
    }
    tHit = tEarth;
    if (tEarth > 0.0) return vec4(print(natural) + lamps, 0.0);
    float behind = 0.0;
    #if !SMOOTH_ONLY
      // the Sun's disc, darker toward its limb: each ray bent by the air as sky-model.js's bending() has it, so a low Sun is
      // flattened, and from orbit squashed flat against the air as it goes
      float mu0 = dot(d, uUp), bu = ${Math.sqrt(RE / 16000).toFixed(4)} * abs(mu0), here = exp(-uAlt / 8000.0) * 2.0 * sqrt(max(0.0, 1.0 - mu0 * mu0)) / (1.7724539 * (bu + sqrt(bu * bu + 1.2732395)));
      float bent = ${(2.9e-4 * Math.sqrt((Math.PI * RE) / 16000)).toFixed(7)} * (mu0 >= 0.0 ? here : 2.0 * exp(-max(0.0, (RE + uAlt) * sqrt(1.0 - mu0 * mu0) - RE) / 8000.0) - here);
      vec3 past = normalize(d - bent * normalize(uUp - d * mu0));
      float r = 2.0 * asin(clamp(0.5 * length(past - uDay), 0.0, 1.0)) / 0.00465;
      behind = (1.0 - smoothstep(0.9, 1.05, r)) * (0.6 + 0.4 * sqrt(max(0.0, 1.0 - min(r, 1.0) * min(r, 1.0)))) * 1800.0;
    #endif
    natural += (light + T * 3.2 * behind) * (1.0 - hidden);
    vec3 colour = print(natural) + cityGlow(d, false) * (1.0 - 0.4 * hidden) + nightLight(uDay.y * 2.0) * hidden;
    #if !SMOOTH_ONLY
      colour += airglow(o, d, b);
    #endif
    return vec4(colour, dot(T, vec3(0.333)) * (1.0 - hidden));
  }

  #endif

  // The distance to the ground along d, or -1.
  float hitOf(vec3 d) {
    vec3 o = -uEarthC;
    float b = dot(o, d);
    float cE = uAlt * (2.0 * RE + uAlt);
    float discE = b * b - cE;
    return cE > 0.0 && b < 0.0 && discE > 0.0 ? cE / (-b + sqrt(discE)) : -1.0;
  }

  #if EARTH_PASS == 2 || EARTH_PASS == 3
    // The pixels worked out in full where the Earth is worked out at a fraction of the picture's size: the
    // band round the limb, between two cones round the direction of the Earth's centre, and round the Sun.
    // The composite (2) draws every pixel but these and the band (3) only these, each deciding by this same
    // test of the pixel's own ray, from its place in the picture.
    uniform vec3 uCentreDir;
    uniform vec2 uBandCos;     // the band's inner and outer angles' cosines
    uniform float uSunCos;
    uniform vec4 uViewport;    // the picture's, in its own pixels: x, y, width, height
    bool inBand(vec3 d) {
      float c = dot(d, uCentreDir);
      return (c <= uBandCos.x && c >= uBandCos.y) || dot(d, uSunSeen) >= uSunCos;
    }
    vec3 pixelRay() { return rayDir((gl_FragCoord.xy - uViewport.xy) / uViewport.zw * 2.0 - 1.0); }
  #endif

  #if EARTH_PASS == 2
    // The composite: the picture at its full size from the pass at a fraction of it (uLow). Which side of
    // the limb each pixel is on and how far its ground is are worked out here for each pixel, so the limb,
    // the horizon and the depth are as sharp as ever; away from the band round the limb the samples round a
    // pixel all lie on its side, and are taken bilinearly, as in joint bilateral upsampling (Kopf and
    // others, 2007) with that side as its guide. The airglow's thin line is added at full size.
    uniform sampler2D uLow;
  #endif

`;

const MAIN = /* glsl */ `
  void main() {
    #if EARTH_PASS >= 2
      vec3 d = pixelRay();
      bool band = inBand(d);
    #else
      vec3 d = rayDir(vNdc);
    #endif
    #if EARTH_PASS == 2
      if (band) discard;
      float tHit = hitOf(d);
      vec4 c = textureLod(uLow, (gl_FragCoord.xy - uViewport.xy) / uViewport.zw, 0.0);   // bilinear; no mipmaps, and after a discard no derivatives to choose one by
      if (tHit > 0.0) c.a = 0.0;
      else c.rgb += airglow(-uEarthC, d, dot(-uEarthC, d));
      if (uDebug == 5) c = vec4(0.0, 0.0, 0.0, 0.0);   // what the band draws shows magenta; the rest black
    #else
      #if EARTH_PASS == 3
        if (!band) discard;
      #endif
      #if EARTH_PASS == 3
        screenUV = (gl_FragCoord.xy - uViewport.xy) / uViewport.zw;
      #else
        screenUV = vNdc * 0.5 + 0.5;
      #endif
      float tHit;
      vec4 c = shade(d, tHit);
      #if EARTH_PASS == 3
        if (uDebug == 5) c = vec4(1.0, 0.0, 1.0, 0.0);
      #endif
    #endif
    #if EARTH_PASS == 1
      gl_FragColor = c;   // the pass at a fraction of the size: linear, its depth the composite's
    #else
      if (tHit > 0.0) {
        float zv = max(tHit * dot(d, uCamFwd), uNear);
        gl_FragDepth = clamp(((uFar + uNear) / (uFar - uNear) - 2.0 * uFar * uNear / ((uFar - uNear) * zv)) * 0.5 + 0.5, 0.0, 1.0);
      } else {
        gl_FragDepth = 1.0;
      }
      gl_FragColor = c;
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    #endif
  }
`;

const FRAGMENT = SHARED + MAIN;

const DEFAULT = { mask: 4096, cities: 4096, map: 2048, weather: 1024, grain: 64, country: 1024, skyWidth: 64, skyRows: 128, viewSteps: 24, bands: 5, cloudShadows: 1, glitter: true, cumulusSteps: 40, cumulusShare: 0.5, lights: 0.7, homes: 1900 };
export const SUNLIGHT = 3.2;   // the irradiance three.js's own Sun has, for the craft and the Ring
const DAY = 316;   // 12 November, the day the flight has unless another is asked for
const RA = RE + RA_HEIGHT;

// The band round the limb that the Earth at a fraction of the picture's size works out in full: its inner
// and outer angles from the direction of the Earth's centre, rad, for an eye dist metres from the centre
// and samples of the small picture texel radians apart. Rays at angle a from that direction meet the
// ground, at t(a) = dist cos a - sqrt(RE^2 - dist^2 sin^2 a), inside the limb's angle asin(RE/dist), and pass
// their lowest point, at dist sin a - RE, outside it. The band takes in, inside, where the ground's distance
// changes by more than EARTH_UPSAMPLE.ground of itself across a sample, and outside, where the lowest height
// changes by more than EARTH_UPSAMPLE.sky across one while under the air's top, and margin samples either
// side of the limb whatever. Both changes grow toward the limb, so each edge is a single crossing.
export function bandAngles(dist, texel, { ground = EARTH_UPSAMPLE.ground, sky = EARTH_UPSAMPLE.sky, margin = EARTH_UPSAMPLE.margin } = {}) {
  const limb = Math.asin(Math.min(1, RE / dist));
  // outside: the lowest height changes by dist cos a for each radian; under the top while a < asin(RA/dist)
  const top = dist > RA ? Math.asin(RA / dist) : Math.PI / 2;
  const steep = sky < dist * texel ? Math.acos(sky / (dist * texel)) : 0;
  const outer = Math.max(limb + margin * texel, Math.min(top, steep, Math.PI / 2));
  // inside: |d ln t / da| * texel over `ground`, found by halving between the nadir and the limb
  const over = (a) => {
    const sn = Math.sin(a), cs = Math.cos(a), q = Math.sqrt(Math.max(1e-9, RE * RE - dist * dist * sn * sn));
    const t = Math.max(1e-6, dist * cs - q), dt = -dist * sn + (dist * dist * sn * cs) / q;
    return Math.abs(dt / t) * texel > ground;
  };
  let inner = Math.max(0, limb - margin * texel);
  if (over(inner)) {
    let lo = 0, hi = inner;
    if (over(lo)) hi = lo;
    else for (let k = 0; k < 40; k++) { const mid = (lo + hi) / 2; if (over(mid)) hi = mid; else lo = mid; }
    inner = hi;
  }
  return { inner, outer, limb };
}

// The band's strip and the Sun's square as geometry: positions are (angle round, which cone, 0) for the
// strip, (corner x, corner y, 1) for the square; VERTEX_BAND makes directions of them each frame.
function bandGeometry(n = 256) {
  const pos = [];
  for (let k = 0; k < n; k++) {
    const a0 = (k / n) * 2 * Math.PI, a1 = ((k + 1) / n) * 2 * Math.PI;
    pos.push(a0, 0, 0, a1, 0, 0, a1, 1, 0, a0, 0, 0, a1, 1, 0, a0, 1, 0);
  }
  pos.push(-1, -1, 1, 1, -1, 1, 1, 1, 1, -1, -1, 1, 1, 1, 1, -1, 1, 1);
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
}

export class Earth {
  // maskWidth: the land mask's width, texels (the tier's earth.mask, where quality is given);
  // siteUp: the start point, Earth-fixed; quality: a tier's settings (quality.js).
  constructor({ maskWidth = 4096, siteUp = [1, 0, 0], quality = null } = {}) {
    this.uniforms = {
      uInvProj: { value: new THREE.Matrix4() },
      uCamWorld: { value: new THREE.Matrix4() },
      uCamFwd: { value: new THREE.Vector3() },
      uEarthC: { value: new THREE.Vector3() },
      uAlt: { value: 0 },
      uSun: { value: new THREE.Vector3(0, 1, 0) },
      uDay: { value: new THREE.Vector3(0, 1, 0) },
      uSunSeen: { value: new THREE.Vector3(0, 1, 0) },
      uToEcef: { value: new THREE.Matrix3() },
      uLand: { value: null },
      uCities: { value: null },
      uTexel: { value: 1 },
      uCityTexel: { value: 1 },
      uPixelAngle: { value: 0.001 },
      uNear: { value: 1 },
      uFar: { value: 1e8 },
      uGain: { value: 1 },
      uLook: { value: new THREE.Vector4(1.22, 0.17, 0.2, 0.4) },
      uVeil: { value: 0.55 },
      uSunE: { value: SUNLIGHT },
      uCityGain: { value: 0.035 },   // the glow round the points (earth-night.js)
      uDebug: { value: 0 },
      uGround: { value: null },
      uGrowth: { value: null },
      uShape: { value: null },
      uGrain: { value: null },
      uBump: { value: null },
      uGrainN: { value: 64 },
      uMapTexel: { value: new THREE.Vector2(1, 1) },
      uIceEdge: { value: new THREE.Vector2(0.96, 0.87) },
      uWeather: { value: null },
      uWeatherTexel: { value: 1 },
    };
    this.day = DAY;
    this.country = null;
    this.start = [Math.asin(siteUp[2]) * 180 / Math.PI, Math.atan2(siteUp[1], siteUp[0]) * 180 / Math.PI];
    this.held = 0;   // bytes of the painted maps
    this.country = new Country(this.start[0], this.start[1]);
    this.cumulus = new CumulusPass();
    Object.assign(this.uniforms, this.cumulus.reads, this.country.reads, { uSiteUp: { value: new THREE.Vector3(...siteUp) } });
    this.sky = new SkyView();
    Object.assign(this.uniforms, airUniforms(), this.sky.reads);
    this.up = new THREE.Vector3(0, 1, 0);
    const triangle = () => new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const drawn = (pass, uniforms, vertexShader = VERTEX) => new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader: FRAGMENT,
      uniforms,
      transparent: true,
      depthWrite: true,
      depthTest: true,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.SrcAlphaFactor,
      // the alpha it writes is the sky's transmittance, for the colour's blending only: what is drawn keeps
      // the alpha it had, opaque, so the page behind the canvas never shows through the ground
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
      defines: { EARTH_PASS: pass },
    });
    // the Earth drawn in full, every pixel: what every tier drew before, and what it draws at its full size
    this.material = drawn(0, this.uniforms);
    // At a fraction of the size, three draws: the light worked out into a target of its own (linear, no
    // blending; drawn just before the composite), the composite that brings it to the picture's size
    // everywhere but the band round the limb and the square round the Sun, and those two in full. The
    // composite carries none of the full shading, which a GPU that runs both sides of a branch (software GL
    // does) would pay for at every pixel; the band is a strip of geometry, so only its pixels pay for it.
    this.band = {
      uCentreDir: { value: new THREE.Vector3(0, -1, 0) }, uAxisU: { value: new THREE.Vector3(1, 0, 0) }, uAxisV: { value: new THREE.Vector3(0, 0, 1) },
      uStrip: { value: new THREE.Vector2(1, 1.1) }, uBandCos: { value: new THREE.Vector2(0.5, 0.4) }, uSunCos: { value: 1 },
      uSunU: { value: new THREE.Vector3(1, 0, 0) }, uSunV: { value: new THREE.Vector3(0, 0, 1) }, uSunSquare: { value: 0.01 },
      uViewport: { value: new THREE.Vector4(0, 0, 1, 1) },
    };
    this.composite = drawn(2, { ...this.uniforms, ...this.band, uLow: { value: null } });
    this.bandMaterial = drawn(3, { ...this.uniforms, ...this.band }, VERTEX_BAND);
    this.bandMaterial.side = THREE.DoubleSide;   // the strip faces the eye either way round
    this.lowUniforms = { ...this.uniforms, uPixelAngle: { value: 0.001 } };
    this.low = new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: this.lowUniforms, depthTest: false, depthWrite: false,
      blending: THREE.NoBlending, toneMapped: false, defines: { EARTH_PASS: 1, SMOOTH_ONLY: 1 },
    });
    this.lowScene = new THREE.Scene();
    this.lowMesh = new THREE.Mesh(triangle(), this.low);
    this.lowMesh.frustumCulled = false;
    this.lowScene.add(this.lowMesh);
    this.lowTarget = null;
    this.resolution = 1;
    this.footScale = 1.35;   // the pass at a fraction of the size averages the grain over somewhat wider pixels than the picture's: nearest the full one, of 1 to 2
    this.viewportHeight = 1;
    // what the page adds to its far scene: the three meshes, of which the scene's hook shows the ones each
    // draw wants (in full for the reflected sky's cube, whatever the size)
    this.mesh = new THREE.Group();
    this.mesh.name = 'earth';
    this.full = new THREE.Mesh(triangle(), this.material);
    this.comp = new THREE.Mesh(triangle(), this.composite);
    this.strip = new THREE.Mesh(bandGeometry(), this.bandMaterial);
    for (const m of [this.full, this.comp, this.strip]) {
      m.frustumCulled = false;
      m.renderOrder = 10;
      this.mesh.add(m);
    }
    this.mesh.renderOrder = 10;
    // whatever camera draws it (the view's, or the six of the reflected sky's cube) sets its own rays
    this.full.onBeforeRender = (renderer, scene, camera) => {
      const t = renderer.getRenderTarget();
      this.setCamera(camera, t && t.isWebGLCubeRenderTarget ? t.height : this.viewportHeight);
    };
    this.comp.onBeforeRender = (renderer, scene, camera) => {
      this.setCamera(camera, this.viewportHeight);
      this.setBand(renderer);
      this.drawLow(renderer, camera, renderer.getRenderTarget());
    };
    this.strip.onBeforeRender = (renderer, scene, camera) => {
      this.setCamera(camera, this.viewportHeight);
      this.setBand(renderer);
    };
    this.mesh.addEventListener('added', () => this.hook(this.mesh.parent));
    // what shines by night: drawn after the globe, the far part with it, the near part in the page's near scene (sky.js)
    this.night = new Night(this.uniforms, this.start);
    this.mesh.add(this.night.far);
    this.standing = new Standing(this.uniforms, this.start);
    this.night.near.add(this.standing.group);   // with the lamps and the towers, among the near things
    this.gain = 1;      // the exposure of the view, uGain's value for all but the reflected sky
    this.moon = null;   // { dir, lit }: where the Moon is (three.js axes) and how much of it is lit; sky.js keeps it
    this.time = 0;      // the flight's clock, s, and the device's pixels a CSS pixel: sky.js keeps them
    this.ratio = 1;
    this.cumulus.take(this.uniforms);   // now that every table and map has its place in them
    this.setQuality(quality || { earth: { ...DEFAULT, mask: maskWidth } });
  }

  // Shows, for each draw of the scene the Earth is in, the meshes it wants: at a fraction of the size the
  // composite and the band, but the full one for a cube's face, which has no picture of its own at a
  // fraction, and for a view so narrow that the band would fill much of it (the Moon's telescope at the limb).
  hook(scene) {
    if (!scene || !scene.isScene || scene.userData.earthHooked) return;
    scene.userData.earthHooked = true;
    const before = scene.onBeforeRender;
    scene.onBeforeRender = (renderer, sc, camera, target) => {
      before.call(scene, renderer, sc, camera, target);
      this.sky.draw(renderer);
      this.country.draw(renderer, this.uniforms.uGrain, this.uniforms.uGrainN);
      const cube = Boolean(target && target.isWebGLCubeRenderTarget);
      this.night.far.visible = !cube;
      // The reflected sky lights metal and glass, and those are lit by the scene's own lamps at a day's exposure: opened
      // as far as an eye's at night, a glow along the limb would light the Ring's hull like a lamp.
      this.uniforms.uGain.value = cube ? Math.min(this.gain, 1.5) : this.gain;
      if (cube) this.uniforms.uVolumeOn.value = 0;   // the reflected sky takes the flat clouds
      else {
        this.setCamera(camera, this.viewportHeight);
        this.cumulus.draw(renderer, camera, target, this.uniforms.uAlt.value, this.uniforms.uPixelAngle.value, this.scratch());
      }
      const half = this.resolution < 1 && !(target && target.isWebGLCubeRenderTarget) && !this.bandFills(camera);
      this.full.visible = !half;
      this.comp.visible = this.strip.visible = half;
    };
  }

  // Whether the band would be wider than a third of the view's height: then it is cheaper drawn in full.
  bandFills(camera) {
    const fov = ((camera.fov || 60) * Math.PI) / 180;
    const { inner, outer } = bandAngles(this.uniforms.uEarthC.value.length(), fov / Math.max(1, this.viewportHeight) / this.resolution);
    return outer - inner > fov / 3;
  }

  // The share of the picture's size, each way, at which the light is worked out: 1, every pixel, as every
  // tier drew it before; under 1, that many and the composite (the tier's earth.resolution, and the frame
  // rate's controller, adapt.js, at medium and high when it has had to draw fewer pixels).
  setResolution(share) {
    const s = Math.min(1, Math.max(0.25, Number(share) || 1));
    this.resolution = s;
    this.full.visible = s >= 1;
    this.comp.visible = this.strip.visible = s < 1;
    if (s >= 1 && this.lowTarget) { this.lowTarget.dispose(); this.lowTarget = null; }
  }

  scratch() { return this.tmp || (this.tmp = { size: new THREE.Vector2(), cut: new THREE.Vector4(), view: new THREE.Vector4(), any: new THREE.Vector3(), sun: new THREE.Vector3() }); }

  get mode() { return this.resolution < 1 ? `composite ${this.resolution}` : 'full'; }

  // The band round the limb and the square round the Sun for the view about to be drawn (bandAngles).
  setBand(renderer) {
    const B = this.band, u = this.uniforms, A = EARTH_UPSAMPLE;
    const tmp = this.scratch();
    renderer.getCurrentViewport(tmp.view);
    B.uViewport.value.copy(tmp.view);
    const c = u.uEarthC.value;
    const texel = u.uPixelAngle.value / this.resolution;
    const { inner, outer } = bandAngles(c.length(), texel);
    const square = (dir, U, V) => {
      dir.normalize();
      tmp.any.set(Math.abs(dir.y) < 0.9 ? 0 : 1, Math.abs(dir.y) < 0.9 ? 1 : 0, 0);
      U.crossVectors(dir, tmp.any).normalize();
      V.crossVectors(dir, U);
    };
    B.uCentreDir.value.copy(c);
    square(B.uCentreDir.value, B.uAxisU.value, B.uAxisV.value);
    B.uBandCos.value.set(Math.cos(inner), Math.cos(outer));
    B.uStrip.value.set(Math.max(0, inner - texel), Math.min(Math.PI, outer + texel));   // the strip a texel wider each way
    square(tmp.sun.copy(u.uSunSeen.value), B.uSunU.value, B.uSunV.value);
    B.uSunCos.value = Math.cos(A.sun);
    B.uSunSquare.value = Math.tan(A.sun + texel);
  }

  // The light at a fraction of the size, for the view about to be drawn into `target` (null: the canvas),
  // only within the part of it being drawn where that is cut (the walk draws its sky in a window).
  drawLow(renderer, camera, target) {
    const tmp = this.tmp;
    const size = target ? tmp.size.set(target.width, target.height) : renderer.getDrawingBufferSize(tmp.size);
    const w = Math.max(1, Math.ceil(size.x * this.resolution)), h = Math.max(1, Math.ceil(size.y * this.resolution));
    if (!this.lowTarget) {
      this.lowTarget = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
      this.lowTarget.texture.name = 'orbit.earth.low';
    } else if (this.lowTarget.width !== w || this.lowTarget.height !== h) this.lowTarget.setSize(w, h);
    const lt = this.lowTarget;
    const cut = target ? target.scissorTest : renderer.getScissorTest();
    lt.scissorTest = cut;
    if (cut) {
      const r = target ? tmp.cut.copy(target.scissor) : renderer.getScissor(tmp.cut).multiplyScalar(renderer.getPixelRatio());
      const k = this.resolution, x0 = Math.max(0, Math.floor(r.x * k) - 2), y0 = Math.max(0, Math.floor(r.y * k) - 2);
      lt.scissor.set(x0, y0, Math.min(w, Math.ceil((r.x + r.z) * k) + 2) - x0, Math.min(h, Math.ceil((r.y + r.w) * k) + 2) - y0);
    }
    this.lowUniforms.uPixelAngle.value = this.uniforms.uPixelAngle.value * this.footScale;
    this.composite.uniforms.uLow.value = lt.texture;
    renderer.setRenderTarget(lt);
    renderer.render(this.lowScene, camera);
    renderer.setRenderTarget(target);
  }

  // The tier: the textures' sizes and the shader's costs. Textures are painted again only where their
  // size changes.
  setQuality(quality) {
    const q = { ...DEFAULT, ...(quality.earth || quality) };
    if (this.maskWidth !== q.mask) {
      this.uniforms.uLand.value?.dispose();
      const tex = new THREE.DataTexture(maskBytes(q.mask), q.mask, q.mask / 2, THREE.RedFormat, THREE.UnsignedByteType);
      Object.assign(tex, { wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true });
      tex.needsUpdate = true;
      this.uniforms.uLand.value = tex;
      this.uniforms.uTexel.value = (2 * Math.PI * RE) / q.mask;
      this.maskWidth = q.mask;
    }
    if (this.citiesWidth !== q.cities) {
      this.uniforms.uCities.value?.dispose();
      const tex = new THREE.DataTexture(paintLights(q.cities), q.cities, q.cities / 2, THREE.RedFormat, THREE.UnsignedByteType);
      Object.assign(tex, { wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true });
      tex.needsUpdate = true;
      this.uniforms.uCities.value = tex;
      this.uniforms.uCityTexel.value = (2 * Math.PI * RE) / q.cities;
      this.citiesWidth = q.cities;
    }
    this.paint(q);
    this.sky.setSize(q.skyWidth, q.skyRows, q.viewSteps);
    this.country.setSize(q.country);
    this.night.setQuality(q);
    this.standing.set(this.blocks, q.lights, q.homes);
    const costs = {
      BANDS: q.bands, CLOUD_SHADOWS: q.cloudShadows ? 1 : 0, GLITTER: q.glitter ? 1 : 0, RELIEF_BROAD: '8.0', RELIEF_FINE: '4.6',
    };
    for (const m of [this.material, this.composite, this.bandMaterial, this.low]) {
      const pass = m.defines.EARTH_PASS;
      m.defines = { ...costs, EARTH_PASS: pass, SMOOTH_ONLY: pass === 1 ? 1 : 0 };
      m.needsUpdate = true;
    }
    this.cumulus.setQuality(VERTEX, SHARED + CUMULUS_GLSL + CUMULUS_MAIN, { ...costs, EARTH_PASS: 4, SMOOTH_ONLY: 1 }, q.cumulusSteps, q.cumulusShare);
    this.quality = q;
    this.setResolution(q.resolution ?? 1);
  }

  // The maps the globe is painted from, each made again only where its size or the day has changed.
  paint(q) {
    const u = this.uniforms, made = this.made || (this.made = {});
    const flat = (data, w, h, srgb, wrapT = THREE.ClampToEdgeWrapping) => {
      const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
      Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace });
      t.needsUpdate = true;
      return t;
    };
    const put = (name, tex) => { u[name].value?.dispose(); u[name].value = tex; };
    const round = 2 * Math.PI * RE;
    if (made.grain !== q.grain) {
      const b = this.blocks = noiseBlocks(q.grain);
      for (const [name, data] of [['uGrain', b.grain], ['uBump', b.bump]]) {
        const t = new THREE.Data3DTexture(data, b.n, b.n, b.n);
        Object.assign(t, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapNearestFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, unpackAlignment: 1 });
        t.needsUpdate = true;
        put(name, t);
      }
      u.uGrainN.value = q.grain;
      made.grain = q.grain;
      made.weather = null;
    }
    if (!u.uShape.value) {
      const s = paintShape();
      put('uShape', flat(s.data, s.w, s.h, false));
      u.uMapTexel.value.y = round / s.w;
      made.shape = s.w;
    }
    if (made.map !== q.map || made.day !== this.day) {
      const m = paintLand(q.map, this.day);
      put('uGround', flat(m.ground, m.w, m.h, true));
      put('uGrowth', flat(m.growth, m.w, m.h, true));
      u.uMapTexel.value.x = round / m.w;
      made.map = q.map;
      // the sea freezes some weeks after the land does, where the month's mean is some way under freezing
      const edge = (side) => { let a = 50; while (a < 86 && temperature(side * a, 0, this.day - 25) > (side > 0 ? -13 : -8)) a += 0.5; return Math.sin((a * Math.PI) / 180); };
      u.uIceEdge.value.set(edge(1), edge(-1));
    }
    if (made.weather !== q.weather || made.day !== this.day) {
      const m = paintWeather({ w: q.weather, day: this.day, blocks: this.blocks, start: this.start });
      this.weather = m;
      this.night.setWeather(m);
      put('uWeather', flat(m.data, m.w, m.h, false));
      u.uWeatherTexel.value = round / m.w;
      made.weather = q.weather;
    }
    made.day = this.day;
    this.held = (2 * q.map * q.map / 2 + made.shape * made.shape / 2 + q.weather * q.weather / 2 + 2 * q.grain ** 3) * 4;
  }

  // The day of the year the flight is on: the seasons, the snow, the ice and the storms go by it.
  setDay(day) {
    if (day === this.day) return;
    this.day = day;
    this.paint(this.quality);
  }

  // What lies under a place, and how thick the cloud is at a point (earth-below.js), in the day's own weather.
  world() { return { weather: this.weather, blocks: this.blocks, start: this.uniforms.uSiteUp.value.toArray() }; }
  below(lat, lon) { return below(this.world(), lat, lon); }
  insideCloud(lat, lon, height) { return insideCloud(this.world(), lat, lon, height); }

  // The colour of the far air the way the eye looks, as the picture has it, for whatever is drawn before the globe and must
  // fade into it; cloud: how much of it is cloud's own white-grey instead (0 to 1).
  farAir(fwd, cloud = 0) {
    const A = airTables(), u = this.uniforms, alt = u.uAlt.value, up = this.up.toArray(), sun = u.uSun.value.toArray(), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const mus = Math.max(-1, Math.min(1, dot(up, sun))), f = fwd.map((x, i) => x - up[i] * dot(fwd, up)), n = Math.hypot(...f) || 1, h = Math.max(1, alt);
    const mh = -Math.sqrt(h * (2 * RE + h)) / (RE + h) + 0.012, level = f.map((x, i) => (x / n) * Math.sqrt(1 - mh * mh) + up[i] * mh);
    const far = A.ray(h, mh, mus, Math.min(0.97, dot(level, sun)), 10), S = A.sun(Math.min(h, 90000), mus, [0, 0, 0]), E = A.skyLight(mus);
    const c = far.map((x, i) => x * (1 - cloud) + cloud * (0.16 * S[i] * Math.max(0, mus) + 0.2 * E[i])), k = u.uLook.value;
    // print(), as earth-sky.js has it
    let v = c.map((x) => x * u.uSunE.value * u.uGain.value);
    const l = 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    v = v.map((x) => Math.max(0, l + k.x * (x - l)));
    const t = Math.max(l, 1e-6) / k.y, by = t < 1 ? t ** k.z : Math.min(t ** k.w, 2.2);
    return v.map((x) => x * by);
  }

  // The tables drawn afresh with the next picture (for measuring).
  dirty() { this.sky.stale = true; }

  // The camera's part of the uniforms: its rays, its depth range, how wide a pixel is.
  setCamera(camera, viewportHeight) {
    const u = this.uniforms;
    u.uInvProj.value.copy(camera.projectionMatrixInverse);
    u.uCamWorld.value.copy(camera.matrixWorld);
    camera.getWorldDirection(u.uCamFwd.value);
    u.uPixelAngle.value = (camera.fov * Math.PI) / 180 / viewportHeight;
    u.uNear.value = camera.near;
    u.uFar.value = camera.far;
  }

  // camera: placed at the origin and pointed; earthCentre: the Earth's centre from the eye, three.js
  // axes; alt: the eye's height, from doubles; sun: unit, three.js axes; toEcef: {x, y, z} columns.
  update(camera, viewportHeight, earthCentre, alt, sun, toEcef) {
    const u = this.uniforms;
    this.viewportHeight = viewportHeight;
    this.setCamera(camera, viewportHeight);
    u.uEarthC.value.set(earthCentre[0], earthCentre[1], earthCentre[2]);
    u.uAlt.value = alt;
    u.uSun.value.set(sun[0], sun[1], sun[2]);
    const m = toEcef;
    u.uToEcef.value.set(m.x[0], m.y[0], m.z[0], m.x[1], m.y[1], m.z[1], m.x[2], m.y[2], m.z[2]);
    u.uDay.value.copy(u.uSun.value);
    this.up.copy(u.uEarthC.value).normalize().negate();
    const up = this.up.toArray();
    u.uSunSeen.value.set(...sunSeen(alt, up, sun));
    // once the Sun is so far down that nothing in sight has any of its light, the Moon, if it is up, lights all in its
    // place: a full one at a twentieth of the Sun's, which is what an eye used to the dark makes of its millionth
    const down = -Math.asin(Math.min(1, Math.max(-1, this.up.dot(u.uDay.value)))) - Math.acos(Math.min(1, RE / (RE + Math.max(0, alt))));
    const gone = Math.min(1, Math.max(0, (down - 0.3) / 0.12));
    const moonlit = gone > 0 && this.moon ? gone * this.moon.lit ** 1.4 : 0;
    u.uSunE.value = moonlit > 0 ? SUNLIGHT * 0.05 * moonlit : SUNLIGHT;
    if (moonlit > 0) u.uSun.value.set(...this.moon.dir);
    this.sky.set(alt, this.up, u.uSun.value);
    this.night.update(camera, viewportHeight, this.ratio, this.time, [earthCentre[0], earthCentre[1] + RE, earthCentre[2]], alt, sun[1]);
    this.standing.update(-earthCentre[0], earthCentre[2], alt);
    this.country.look(-earthCentre[0], earthCentre[2], alt, [u.uSun.value.x, -u.uSun.value.z, u.uSun.value.y]);   // the start frame's east and north of the eye
    u.uGain.value = this.gain = moonlit > 0 ? 1 : exposure(airTables(), alt, up, sun, u.uCamFwd.value.toArray());
  }

  // Bytes the textures hold, for the page's report (with their mipmaps, a third more).
  bytes() {
    return Math.round(((this.maskWidth * this.maskWidth) / 2 + (this.citiesWidth * this.citiesWidth) / 2 + this.held) * (4 / 3) + this.sky.bytes() + this.country.bytes() + this.cumulus.bytes());
  }
}

// Stars: fixed to the sky, so turned with the inertial frame. Brightness falls with magnitude; a few
// are tinted. A seeded sequence: the same sky every time.
export class Stars {
  constructor(count = 4500, radius = 9e7) {
    let s = 0x2545f491;
    const r = () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 >>> 0) / 4294967296);
    const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const z = 2 * r() - 1, a = 2 * Math.PI * r(), q = Math.sqrt(1 - z * z);
      pos.set([q * Math.cos(a) * radius, q * Math.sin(a) * radius, z * radius], i * 3);
      const mag = Math.pow(r(), 3.5);
      const tint = r();
      const c = 0.25 + 1.6 * mag;
      col.set(tint < 0.12 ? [c, c * 0.8, c * 0.6] : tint < 0.25 ? [c * 0.8, c * 0.88, c] : [c, c, c], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.material = new THREE.PointsMaterial({
      size: 1.6, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 1, depthWrite: false,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.points.matrixAutoUpdate = false;
    this.points.renderOrder = 0;
  }

  dispose() {
    this.points.geometry.dispose();
    this.material.dispose();
  }

  // inertialToThree: the 3x3 that takes an inertial direction to three.js's axes, as {x, y, z} columns
  update(cols, visibility) {
    const m = this.points.matrix;
    m.set(cols.x[0], cols.y[0], cols.z[0], 0, cols.x[1], cols.y[1], cols.z[1], 0, cols.x[2], cols.y[2], cols.z[2], 0, 0, 0, 0, 1);
    this.points.matrixWorldNeedsUpdate = true;
    this.material.opacity = visibility;
    this.points.visible = visibility > 0.01;
  }
}
