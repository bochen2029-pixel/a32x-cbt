// The craft's one material. Every opaque part of it, moving or still, is one mesh in one call; what a surface is
// comes with its corners (craft-mesh.js): a zone, a colour, how rough, how metallic, which glow lights it. The
// patterns are drawn here, in the craft's own metres, from where a point was before anything moved: panels
// and their seams, the belly's tiles, the carbon of the leading edges, the petals, the lettering. A line is drawn
// as the share of a pixel it covers, so it is sharp close up and fades to its mean far off, and never shimmers.
//
// The light the flight throws on the craft (the plume's, the entry's, the lamps' spill) is worked out here too,
// from a few uniforms, rather than by adding lights to the scene: every light added to a three.js scene is paid for
// by every surface in it, and switching one on or off compiles every material again. MIT.

import * as THREE from 'three';
import { SHEET, SPREAD, marksSheet } from './craft-marks.js';

const v4 = (a) => `vec4(${a.map((x) => x.toFixed(5)).join(', ')})`;

const VERT_HEAD = /* glsl */ `
  attribute vec4 tone;
  attribute vec3 surf;
  attribute vec2 mark;
  varying vec3 vAt;
  varying vec3 vUp;
  varying vec2 vPaint;
  varying vec2 vMark;
  varying vec3 vTone;
  varying vec3 vSurf;
  flat varying int vZone;
`;

const FRAG_HEAD = /* glsl */ `
  varying vec3 vAt;        // where the point was drawn, the craft's frame, m
  varying vec3 vUp;        // and its normal there
  varying vec2 vPaint;     // its place in the paint, m
  varying vec2 vMark;      // on the top: the canopy's height over the body, and how far out on the wing, m; on a fin: inside its dark edge
  varying vec3 vTone;
  varying vec3 vSurf;
  flat varying int vZone;
  uniform sampler2D uMarks;
  uniform float uGlow[8];
  uniform vec3 uGlowTint[8];
  uniform vec3 uHot;                 // K: the nose's carbon, the leading edges', the belly's tiles
  uniform vec4 uLamp[4];             // light thrown on the craft: view space place, and the size of its source, m
  uniform vec3 uLampColour[4];
  uniform vec3 uFlow;                // the entry's glowing air: which way it comes from, view space
  uniform vec3 uFlowColour;
  uniform vec3 uFill;                // light from below and about where the sky's is none (a deck's lamps)
  uniform float uNight;              // 0 in the Sun, 1 out of it: the fins' floodlights
  uniform vec4 uScreen;              // the panel's: pitch, roll (rad), throttle, a clock (s)

  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.317, 289.173))) * 45758.547); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  // The share of a pixel, px wide, that a line of half width w covers, d from its middle.
  float line(float d, float w, float px) { return clamp((w - abs(d)) / px + 0.5, 0.0, 1.0) * min(1.0, 2.0 * w / px); }
  float inside(float d) { return clamp(d / max(fwidth(d), 1e-5) + 0.5, 0.0, 1.0); }
  // The distance to the nearest of a set of evenly spaced lines, and which of them is the one below.
  float near(float x, float step) { return (0.5 - abs(fract(x / step) - 0.5)) * step; }
  // Ink from the sheet: p from 0 to 1 over the cell, h the cell's height, m.
  float ink(vec2 p, vec4 cell, float h) {
    if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return 0.0;
    float d = (textureLod(uMarks, cell.xy + p * cell.zw, 0.0).r - 0.5) * ${(2 * SPREAD).toFixed(3)} * h;
    return clamp(d / max(length(fwidth(p * vec2(1.0, h))), 1e-4) + 0.5, 0.0, 1.0);
  }
  // A hot surface's light, by Planck's law in three wavelengths (Wien's end of it, exact enough under 4,000 K),
  // scaled so that red at 1,500 K is 1: as bright as a white wall in the Sun. fx-math.js has the same.
  vec3 hotLight(float T) {
    if (T < 700.0) return vec3(0.0);
    const vec3 L = vec3(0.61, 0.55, 0.465);
    return 5.698e5 * pow(L, vec3(-5.0)) * exp(-14388.0 / (L * T));
  }
`;

// The colour, the roughness, the metal and the relief at a point, by its zone.
const PAINT = /* glsl */ `
  vec3 paint = vTone;
  float rough = vSurf.x, metal = vSurf.y, relief = 0.0, seen = 0.0;
  float dark = 0.0, accent = 0.0;
  vec2 q = vPaint;
  vec2 px = max(fwidth(q), vec2(1e-4));
  float side = vAt.z < 0.0 ? -1.0 : 1.0;
  if (vZone == 1 || vZone == 4) {
    // The painted areas, each edge where a distance passes nought. On the top: the nose's carbon cap, the glare panel
    // from the windscreen to it, the canopy's visor (all of its screen, and its flanks up to the roof line), the wings a
    // greyer white than the body, and a slash across each outer wing in the accent, along its leading edge.
    // On a fin: its edge, and the accent over its tip and in a line below.
    if (vZone == 1) {
      float az = abs(vAt.z), cap = vAt.x - 14.75 + 0.35 * az;
      float ahead = vAt.x - 13.5;   // the glare panel: waisted, and flared to meet the cap
      float glare = min(0.40 + ahead * ahead * (ahead > 0.0 ? 0.42 : 0.12) - az, vAt.x - 12.25);
      float visor = min(min(vMark.x + 0.01, max((vAt.x - 11.17) * 0.8, 1.475 - vAt.y)), (vAt.x - 8.95) * 0.8);
      dark = max(inside(cap), max(inside(glare), inside(visor)));
      float edge = (min(max(1.95 + 0.229 * (9.5 - vAt.x), 4.7 + 0.4526 * (-2.5 - vAt.x)), 9.0) - az) * 0.91;
      float slash = max(min(edge - 0.72, 1.12 - edge), min(edge - 1.27, 1.37 - edge));
      accent = inside(min(min(slash, -3.3 - vAt.x - 0.45 * edge), vMark.y - 0.7));
      paint = mix(paint, paint * vec3(0.80, 0.815, 0.835), inside(vMark.y - 0.42));
    } else {
      float top = (q.y - 3.62) - 0.42 * (vAt.x + 14.0);
      accent = max(inside(top), inside(min(top + 0.36, -top - 0.22)));
      dark = inside(vMark.x);
    }
    // white: panels in rows along the body, each a shade of its own, their seams, and the wear on them
    #if DETAIL > 0
      float tall = vZone == 4 ? 0.98 : 1.12;
      float row = floor(q.y / tall);
      float shift = hash(vec2(row, 7.0 + side)) * 2.1;
      float wide = 1.55 + 0.75 * hash(vec2(row, 3.0));
      float col = floor((q.x + shift) / wide);
      float own = hash(vec2(col, row) + side * 13.0);
      paint *= 0.955 + 0.07 * own;
      rough += (own - 0.5) * 0.10;
      float s1 = line(near(q.y, tall), 0.007, px.y), s2 = line(near(q.x + shift, wide), 0.007, px.x);
      seen = max(s1, s2);
      if (vZone == 1 && abs(vAt.z) < 2.6 && vAt.x < 4.75 && vAt.x > -7.0) {   // the bay's doors: a hinge line, five frames
        float bay = max(line(q.y - 1.72, 0.013, px.y), line(near(vAt.x - 4.7, 2.325), 0.013, px.x) * step(q.y, 1.72));
        seen = max(seen, bay * 1.2);
      }
      #if DETAIL > 1
        // access panels in one cell in five, and fasteners along the seams, close up
        vec2 in1 = vec2(fract((q.x + shift) / wide) * wide, fract(q.y / tall) * tall);
        if (own > 0.8) {
          vec2 d = abs(in1 - vec2(wide, tall) * 0.5) - vec2(wide * 0.26, tall * 0.28);
          seen = max(seen, line(max(d.x, d.y), 0.005, max(px.x, px.y)) * 0.8);
        }
        float rivet = length(vec2(near(q.x + shift, 0.09), near(q.y, tall) - 0.035));
        seen = max(seen, clamp((0.008 - rivet) / max(px.x, px.y) + 0.5, 0.0, 1.0) * smoothstep(0.03, 0.01, max(px.x, px.y)) * 0.5);
      #endif
      float streak = noise(vec2(q.x * 0.5, q.y * 5.0 + own)) * noise(vec2(q.x * 0.11, q.y * 1.3));
      paint *= 1.0 - 0.13 * streak;
      rough += 0.10 * streak;
    #endif
    // soot toward the tail and up the fins' roots, laid on by the drive
    float soot = smoothstep(-11.5, -15.8, vAt.x) * (0.35 + 0.65 * noise(vAt.xz * vec2(0.9, 2.6))) * (vZone == 4 ? smoothstep(3.4, 0.4, q.y) : 1.0);
    paint = mix(paint, vec3(0.16, 0.145, 0.13), 0.55 * soot);
    paint = mix(paint, vec3(0.86, 0.17, 0.02), accent);
    // the lettering: the name on each flank, the number and the emblem on the wings and the fins
    float letters = 0.0;
    if (vZone == 1) {
      float along = (vAt.x + 4.55) / 8.9;
      letters = ink(vec2(side > 0.0 ? along : 1.0 - along, (2.92 - q.y) / 1.1), ${v4(SHEET.name)}, 1.1) * step(abs(vAt.z), 2.6);
      if (vAt.x < -7.2 && abs(vAt.z) > 3.0) {
        vec2 p = side > 0.0 ? vec2((abs(vAt.z) - 4.15) / 2.7, (vAt.x + 11.55) / 1.8) : vec2((-vAt.z - 4.75) / 1.9, (vAt.x + 11.55) / 1.9);
        letters = max(letters, side > 0.0 ? ink(p, ${v4(SHEET.number)}, 1.8) : ink(vec2(1.0 - p.x, p.y), ${v4(SHEET.emblem)}, 1.9));
      }
    } else {
      bool outer = vUp.z * side > 0.0;
      vec2 p = vec2((vAt.x + 14.35) / 1.7, (q.y - 1.85) / 1.7);
      if (outer) letters = ink(vec2(side > 0.0 ? p.x : 1.0 - p.x, p.y), ${v4(SHEET.emblem)}, 1.7);
    }
    letters *= 1.0 - accent;
    paint = mix(paint, vec3(0.03, 0.032, 0.036), letters);
    vec3 night = vAt.x > 14.2 || vZone == 4 ? vec3(0.05, 0.05, 0.054) : vec3(0.022, 0.023, 0.026);
    paint = mix(paint, night, dark);
    rough = mix(rough, vAt.x > 9.0 && vAt.x < 12.9 && vAt.y > 0.9 ? 0.22 : 0.6, dark);
    paint *= 1.0 - 0.62 * min(1.0, seen) * (1.0 - 0.7 * dark);
    relief = -0.004 * seen;
  } else if (vZone == 2) {
    // the belly's tiles, laid like bricks, each its own shade, a few newer, the gaps between
    #if DETAIL > 0
      float t = 0.30, r = floor(q.y / t), xo = q.x + mod(r, 2.0) * 0.5 * t;
      vec2 id = vec2(floor(xo / t), r);
      float h = hash(id + side * 5.0), g = hash(id * 1.7 + 3.1);
      float shade = 0.62 + 0.75 * h;
      if (g > 0.975) shade = 3.0; else if (g < 0.05) shade = 0.32;
      float far = smoothstep(0.10, 0.45, max(px.x, px.y));
      paint *= mix(shade, 1.02, far);
      seen = max(line(near(q.y, t), 0.006, px.y), line(near(xo, t), 0.006, px.x));
      rough = clamp(rough + (h - 0.5) * 0.22 * (1.0 - far), 0.0, 1.0);
      // pale streaks where the air has scoured them, back from the nose and the edges
      float scour = noise(vec2(q.x * 0.22, q.y * 1.9)) * noise(vec2(q.x * 0.9 + 4.0, q.y * 6.0));
      paint += vec3(0.055, 0.052, 0.048) * scour;
    #endif
    paint *= 1.0 - 0.75 * seen;
    relief = -0.007 * seen;
  } else if (vZone == 3) {
    // the leading edges' carbon, in lengths along them
    #if DETAIL > 0
      float len = 0.72, own = hash(vec2(floor(q.x / len), 2.0));
      paint *= 0.82 + 0.4 * own;
      seen = line(near(q.x, len), 0.008, px.x);
      rough += (own - 0.5) * 0.12 + 0.08 * noise(q * vec2(9.0, 14.0));
    #endif
    paint *= 1.0 - 0.7 * seen;
    relief = -0.006 * seen;
  } else if (vZone == 5) {
    // hot metal: petals and their seams, scored along the flow
    #if DETAIL > 0
      float score = noise(vec2(q.y * 210.0, q.x * 1.3));
      paint *= 0.78 + 0.42 * score;
      rough += 0.16 * (score - 0.5);
      seen = line(near(q.y, 0.0625) * 6.3, 0.010, max(px.y * 6.3, 1e-3));
    #endif
    paint *= 1.0 - 0.6 * seen;
  } else if (vZone == 6) {
    #if DETAIL > 0
      float z = abs(abs(vAt.z) - (abs(vAt.x) < 6.0 ? 3.5 : 0.0));
      float tread = line(near(z - 0.06, 0.075), 0.007, max(fwidth(z), 1e-4));
      paint *= 1.0 - 0.5 * tread;
    #endif
  } else if (vZone == 7) {
    // a well: frames across it, pipes along it, darker the deeper
    paint *= 0.62 + 0.38 * step(0.13, near(vAt.x, 0.52)) - 0.25 * line(near(vAt.z + 0.1, 0.34) - 0.03, 0.02, max(fwidth(vAt.z), 1e-4));
    paint *= mix(1.0, 0.35, smoothstep(-1.0, 0.1, vAt.y) * step(vAt.y, 0.3));
  }
  diffuseColor.rgb = paint;
`;

// What shines: the glows a surface carries, the heat of the entry on the carbon and the tiles, the panel's pictures.
const SHINE = /* glsl */ `
  {
    int which = int(vSurf.z + 0.001);
    float share = fract(vSurf.z + 0.001);
    if (which > 0) {
      vec3 g = uGlowTint[which] * uGlow[which] * share * share;
      if (vZone == 8) g = screenLight(vPaint, vTone.r) * uGlow[which];
      totalEmissiveRadiance += g;
    }
    if (uHot.x > 700.0 && vZone <= 3) {
      bool carbon = vZone == 3 || (vZone == 1 && vAt.x > 14.6);
      if (carbon) totalEmissiveRadiance += hotLight(mix(uHot.y, uHot.x, smoothstep(9.0, 15.0, vAt.x)) * (0.90 + 0.10 * smoothstep(0.2, -0.9, vUp.y)) * (1.0 - 0.02 * seen));
      else if (vZone == 2) totalEmissiveRadiance += hotLight(uHot.z * (0.90 + 0.13 * smoothstep(-13.0, 14.0, vAt.x) + 0.035 * hash(floor(vPaint / 0.30)) + 0.05 * seen)) * smoothstep(0.1, -0.6, vUp.y);
    }
  }
`;

const SCREENS = /* glsl */ `
  // The panel's three pictures: the engine and the air, the horizon, the way to the Ring. p from 0 to 1.
  vec3 screenLight(vec2 p, float kind) {
    vec2 w = max(fwidth(p), vec2(0.004));
    float edge = step(0.03, p.x) * step(p.x, 0.97) * step(0.04, p.y) * step(p.y, 0.96);
    vec3 c = vec3(0.012, 0.03, 0.04);
    if (kind > 1.5 && kind < 2.5) {
      vec2 d = (p - 0.5) * vec2(1.15, 1.0);
      float cr = cos(uScreen.y), sr = sin(uScreen.y);
      d = vec2(d.x * cr + d.y * sr, -d.x * sr + d.y * cr);
      float h = d.y + uScreen.x * 0.55;
      c = mix(vec3(0.16, 0.075, 0.02), vec3(0.03, 0.16, 0.42), clamp(h / (w.y * 1.5) + 0.5, 0.0, 1.0));
      c += vec3(0.9) * line(h, 0.006, w.y);
      c += vec3(0.7) * line(near(h, 0.09), 0.003, w.y) * step(abs(d.x), 0.10);
      c += vec3(1.2, 0.85, 0.1) * line(p.y - 0.5, 0.010, w.y) * step(0.07, abs(p.x - 0.5)) * step(abs(p.x - 0.5), 0.24);
    } else if (kind < 1.5) {
      for (int i = 0; i < 4; i++) {
        float x = 0.16 + 0.225 * float(i), level = i == 0 ? uScreen.z : 0.35 + 0.3 * hash(vec2(float(i), floor(uScreen.w * 0.5)));
        float bar = step(abs(p.x - x), 0.055) * step(0.12, p.y);
        c += bar * mix(vec3(0.02, 0.09, 0.09), i == 0 ? vec3(1.1, 0.55, 0.08) : vec3(0.1, 0.85, 0.7), step(p.y, 0.12 + 0.74 * level));
      }
    } else {
      vec2 d = (p - 0.5) * vec2(1.15, 1.0);
      float r = length(d);
      c += vec3(0.1, 0.75, 0.9) * (line(r - 0.36, 0.006, w.y) + 0.5 * line(r - 0.2, 0.004, w.y));
      c += vec3(0.05, 0.3, 0.36) * (line(d.x, 0.003, w.x) + line(d.y, 0.003, w.y)) * step(r, 0.36);
      float sweep = fract(atan(d.y, d.x) / 6.2832 - uScreen.w * 0.12);
      c += vec3(0.05, 0.5, 0.45) * pow(sweep, 7.0) * step(r, 0.36);
    }
    return c * edge;
  }
`;

// Relief from a height that varies over the picture: the normal leaned by its slopes (three.js's own bump map does
// the same from a texture).
const RELIEF = /* glsl */ `
  #if DETAIL > 0
  {
    vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
    vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
    float det = dot(sx, r1);
    vec3 lean = sign(det) * (dFdx(relief) * r1 + dFdy(relief) * r2);
    normal = normalize(abs(det) * normal - lean);
  }
  #endif
`;

const LIGHT = /* glsl */ `
  {
    vec3 at = -vViewPosition, own = diffuseColor.rgb * RECIPROCAL_PI;
    for (int i = 0; i < 4; i++) {
      vec3 to = uLamp[i].xyz - at;
      float d2 = dot(to, to), w = uLamp[i].w;
      float facing = max(0.0, dot(normal, to) / sqrt(d2 + 1e-4) * 0.75 + 0.25);   // a broad source lights a little round the corner
      reflectedLight.directDiffuse += own * uLampColour[i] * facing / (d2 + w * w);
    }
    float windward = dot(normal, uFlow) * 0.62 + 0.38;
    reflectedLight.directDiffuse += own * uFlowColour * max(windward, 0.0) * max(windward, 0.0);
    reflectedLight.indirectDiffuse += own * uFill * (0.6 - 0.4 * vUp.y);
    if (vZone == 4) reflectedLight.directDiffuse += own * vec3(1.0, 0.95, 0.86) * uNight * 1.7 * smoothstep(5.2, 0.6, vPaint.y);
  }
`;

// Every corner of the craft has one bone, whole: three.js's skinning, made for skins that stretch, reads four matrices a
// corner from the texture and mixes them. This reads the one.
export function oneBone(vertexShader) {
  let v = replace(vertexShader, '#include <skinbase_vertex>', 'mat4 bone = getBoneMatrix( skinIndex.x );');
  v = replace(v, '#include <skinning_vertex>', 'transformed = ( bone * vec4( transformed, 1.0 ) ).xyz;');
  return v.replace('#include <skinnormal_vertex>', 'objectNormal = mat3( bone ) * objectNormal;');
}

const replace = (source, at, by) => {
  if (!source.includes(at)) throw new Error(`three.js's standard material has changed: ${at} is not in it`);
  return source.replace(at, by);
};

// detail: 0 no patterns or relief, 1 both, 2 the smallest things too. Returns { material, uniforms, textures }.
export function craftMaterial(detail) {
  const sheet = marksSheet(detail > 0 ? 1024 : 512);
  const marks = new THREE.DataTexture(sheet.bytes, sheet.width, sheet.height, THREE.RedFormat, THREE.UnsignedByteType);
  marks.magFilter = marks.minFilter = THREE.LinearFilter;
  marks.unpackAlignment = 1;
  marks.needsUpdate = true;
  const uniforms = {
    uMarks: { value: marks }, uGlow: { value: new Float32Array(8) }, uGlowTint: { value: Array.from({ length: 8 }, () => new THREE.Vector3(1, 1, 1)) },
    uHot: { value: new THREE.Vector3(0, 0, 0) }, uLamp: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, -1e4, 1)) },
    uLampColour: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) }, uFlow: { value: new THREE.Vector3(0, -1, 0) }, uFlowColour: { value: new THREE.Vector3() },
    uFill: { value: new THREE.Vector3() }, uNight: { value: 0 }, uScreen: { value: new THREE.Vector4() },
  };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 1 });
  m.defines = { ...m.defines, DETAIL: detail };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    let v = replace(oneBone(shader.vertexShader), '#include <common>', `#include <common>\n${VERT_HEAD}`);
    v = replace(v, '#include <begin_vertex>', `#include <begin_vertex>
      vAt = position;
      vUp = normal;
      vPaint = uv;
      vMark = mark;
      vTone = tone.rgb;
      vSurf = surf;
      vZone = int(tone.a + 0.5);`);
    shader.vertexShader = v;
    let f = replace(shader.fragmentShader, '#include <common>', `#include <common>\n${FRAG_HEAD}\n${SCREENS}`);
    f = replace(f, '#include <map_fragment>', PAINT);
    f = replace(f, '#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rough, 0.05, 1.0);');
    f = replace(f, '#include <metalnessmap_fragment>', 'float metalnessFactor = metal;');
    f = replace(f, '#include <normal_fragment_maps>', RELIEF);
    f = replace(f, '#include <emissivemap_fragment>', SHINE);
    f = replace(f, '#include <lights_fragment_end>', `#include <lights_fragment_end>\n${LIGHT}`);
    shader.fragmentShader = f;
  };
  m.customProgramCacheKey = () => `craft-${detail}`;
  return { material: m, uniforms, textures: [marks] };
}

// The windows: dark, clear seen square on, a mirror at a glance; the reflection is laid over whatever is behind.
export function glassMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0x0a1014, roughness: 0.04, metalness: 0, transparent: true, depthWrite: false, premultipliedAlpha: true });
  m.onBeforeCompile = (shader) => {
    let f = replace(shader.fragmentShader, '#include <opaque_fragment>', `
      float glance = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);
      diffuseColor.a = mix(0.30, 0.92, glance);
      gl_FragColor = vec4(outgoingLight, diffuseColor.a);`);
    f = replace(f, '#include <premultiplied_alpha_fragment>', '');
    shader.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'craft-glass';
  return m;
}
