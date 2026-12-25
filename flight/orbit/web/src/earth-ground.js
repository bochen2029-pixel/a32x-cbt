// The globe's ground and sea, as GLSL that earth.js's shader takes in: the coarse maps (earth-map.js) given their
// grain from the noise blocks (earth-noise.js), band upon band as the eye comes nearer, so that there is always
// detail at the size of a pixel and none finer to shimmer. A cell of the map half wooded is woods and clearings, a
// cell half snowed snow on its ridges, and mountains catch the Sun on one side. The sea's colour goes by how
// shallow it is, and the Sun's glint on it by its waves' slopes (Cox and Munk, 1954), rougher in some patches than in
// others as wind and currents make it, which is what gives the glint its swirls from orbit. MIT.

export const GROUND_GLSL = /* glsl */ `
  uniform sampler2D uGround;   // the bare ground's tone; how much snow or ice lies
  uniform sampler2D uGrowth;   // what grows on it; how much of the ground it hides
  uniform sampler2D uShape;    // the country's slope east and north, its height, and tilled land or shallow sea
  uniform highp sampler3D uGrain;
  uniform highp sampler3D uBump;
  uniform float uGrainN;       // the blocks' side, texels
  // Done once where the condition holds. A loop and not an if: software GL, and some GPUs, work out both sides of an
  // if at every pixel, and a loop that no pixel of a group enters costs nothing
  #define WHEN(c) for (int once = 0; once < 1 && (c); once++)
  uniform vec2 uMapTexel;      // m a texel at the equator: the land's maps, the shape's
  uniform vec2 uIceEdge;       // the sine of the latitude where the sea's ice begins, north and south

  // each band's place in the block is turned and shifted from the last, so the blocks' own grid never shows
  const mat3 TURN = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6);

  struct Ground {
    vec3 albedo;
    vec3 normal;   // Earth-fixed
    float rough;   // how broken the country is, 0 to 1
    float n;       // the grain's sum, about nought: for whatever else wants it
  };

  float decodeSlope(float v) { float s = v * 2.0 - 1.0; return sign(s) * s * s * ${(0.06).toFixed(3)}; }

  // The land at Earth-fixed direction e (q metres from the centre): foot is a pixel's reach on it, m.
  Ground landAt(vec3 e, vec3 q, vec2 uv, float foot, vec3 east, vec3 north) {
    float lod = log2(max(foot / uMapTexel.x, 1.0)), lodS = log2(max(foot / uMapTexel.y, 1.0));
    // the maps are looked up a little aside, by the coarsest grain, so their cells' straight edges break up
    vec3 x = q / 171000.0;
    vec4 g = textureLod(uGrain, x, log2(max(foot * uGrainN / 171000.0, 1.0)));
    vec2 aside = (g.rg - 0.5) * vec2(0.55, 0.55) * uMapTexel.x / (6.2831853 * RE);
    vec4 bare = textureLod(uGround, uv + aside, lod), grows = textureLod(uGrowth, uv + aside, lod), shape = textureLod(uShape, uv, lodS);
    float steepE = decodeSlope(shape.r), steepN = decodeSlope(shape.g), height = shape.b * shape.b * 8000.0;
    float rough = clamp(length(vec2(steepE, steepN)) * 34.0 + height * 0.00005 - 0.015, 0.02, 1.0);

    // the grain, band upon band, each a seventh of the size of the last, to the first a pixel averages away
    float n = 0.62 * (g.r - 0.5), tone = 0.5 * (g.g - 0.5), ridge = 0.0, size = 171000.0, amp = 0.62, all = 0.0;
    vec3 fall = vec3(0.0);
    for (int i = 0; i < BANDS; i++) {
      float l = log2(max(foot * uGrainN / size, 1.0));
      if (l > 4.0) break;
      vec4 b = textureLod(uBump, x, l);
      fall += amp * (b.rgb - 0.5);
      ridge += amp * (b.a - 0.5);
      all += amp;
      if (i > 0) {
        g = textureLod(uGrain, x, l);
        n += amp * 0.8 * (g.r - 0.5);
        tone += amp * 0.6 * (g.g - 0.5);
      }
      size /= 7.3;
      amp *= 0.68;
      x = TURN * x * 7.3 + 0.31;
    }

    Ground G;
    G.n = n;
    G.rough = rough;
    // what grows, where it grows: the share the map gives, by the grain; on the steep, less, and along the valleys more
    float share = grows.a - 0.3 * rough * ridge * step(0.02, grows.a), t = mix(1.12, -0.12, share) - 0.5;
    float hides = smoothstep(t - 0.13, t + 0.13, n);
    vec3 soil = bare.rgb * (1.0 + 0.9 * tone + 0.35 * n) * mix(vec3(1.0), vec3(0.82, 0.8, 0.8), clamp(rough * 1.2 + ridge, 0.0, 1.0));
    vec3 leaf = grows.rgb * (1.0 + 0.7 * tone - 0.35 * n);
    G.albedo = mix(soil, leaf, hides);
    // snow lies on the heights first, and slides off the steepest sides
    float ts = mix(1.12, -0.12, bare.a) - 0.5;
    float snow = smoothstep(ts - 0.17, ts + 0.17, mix(n * 0.8, ridge * 1.1 + n * 0.3, rough));
    G.albedo = mix(G.albedo, vec3(0.62, 0.67, 0.73) * (1.0 + 0.2 * tone), snow);
    // the slopes: the map's own, steepened as a relief globe's are, and the ridges it is too coarse to hold
    vec3 across = fall - e * dot(fall, e);
    G.normal = normalize(e - RELIEF_BROAD * (steepE * east + steepN * north) - RELIEF_FINE * rough * across);
    G.albedo *= 1.0 + 0.55 * rough * ridge;
    return G;
  }

  // The sea's own colour, from below: clear and deep it sends back little but blue; over shoals the sand shows.
  vec3 seaColour(vec3 q, float shallow, float foot) {
    float g = textureLod(uGrain, q / 1900000.0 + 0.2, 0.0).r;
    vec3 deep = mix(vec3(0.0016, 0.0068, 0.0235), vec3(0.0030, 0.0125, 0.0225), smoothstep(0.55, 0.95, g));
    vec3 c = mix(deep, vec3(0.006, 0.038, 0.048), smoothstep(0.22, 0.62, shallow));
    return mix(c, vec3(0.045, 0.17, 0.165), smoothstep(0.66, 0.95, shallow) * smoothstep(0.35, 0.7, g * 0.4 + 0.6 * smoothstep(0.42, 0.1, abs(q.z) / RE)));
  }

  // The variance of the waves' slopes: a breeze's, less in slicks and more under stronger wind.
  float seaSlopes(vec3 q, float foot) {
    float a = textureLod(uGrain, q / 620000.0 + vec3(0.1, 0.4, 0.7), log2(max(foot * uGrainN / 620000.0, 1.0))).g;
    vec4 b = textureLod(uGrain, TURN * q / 83000.0 + a * 0.45, log2(max(foot * uGrainN / 83000.0, 1.0)));
    return 0.0055 + 0.017 * smoothstep(0.1, 0.9, 0.55 * a + 0.45 * b.r) + 0.004 * (b.g - 0.5);
  }
`;
