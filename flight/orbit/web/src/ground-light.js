// The walk's light: what a person on the Ring's floor sees by. The Sun's and the Earth's true ways in the turning
// frame come from the core's readouts; how the Sun gets into the band over a wall's top, past the yokes and the spokes,
// is ring-light.js's, the same as for the land seen from the air. What is added here is what an eye needs close to: the
// shadows that near things throw (maps of the Sun's own view, one within another), the paving's light on the underside
// of things, the lit land overhead, the lamps' pools, a hundred metres of air, and how the eye settles to it. MIT.

import * as THREE from 'three';
import { RING } from './core.js';
import { RING_LIGHT } from './ring-light.js';
import { EDGE, frameShade, sunOver } from './ring-sun.js';

const f = (x) => { const t = Number(x).toFixed(6).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---- in plain numbers ---------------------------------------------------------------------------

// Where in the picture the sky can be seen, in the open world, as walk-math.js's skyWindow has it for the roofed one:
// a coarse grid of rays from the eye (the Ring's frame) and the box of those that get out over a rim wall's top.
export function openSkyWindow(eye, axes, fovDeg, aspect, nx = 16, ny = 10) {
  const ty = Math.tan((fovDeg * Math.PI) / 360), tx = ty * aspect;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
    const u = (i / nx) * 2 - 1, v = (j / ny) * 2 - 1, d = [0, 1, 2].map((k) => axes.fwd[k] + axes.right[k] * u * tx + axes.up[k] * v * ty), n = Math.hypot(...d);
    if (!skySeen(eye, d.map((x) => x / n))) continue;
    x0 = Math.min(x0, i - 1); x1 = Math.max(x1, i + 1); y0 = Math.min(y0, j - 1); y1 = Math.max(y1, j + 1);
  }
  if (x1 < x0) return null;
  return { x0: Math.max(0, x0 / nx), x1: Math.min(1, x1 / nx), y0: Math.max(0, y0 / ny), y1: Math.min(1, y1 / ny) };
}
export const skySeen = (p, d) => Math.abs(d[1]) > 1e-4 && sunOver(p, d) > 0;

// How bright what lies round the eye is, the Sun's light off a white wall square to it being 1: the Sun where it
// reaches, and the fill that is always there. The exposure follows it, but not all the way: a shaded street should look
// shaded, and a lamplit one like evening (chosen: a third of the way, in stops). page: the page's own exposure.
export const EYE = { follow: 0.36, key: 0.62, fill: 0.06, most: 2.3, least: 0.9, wake: 1.6, sleep: 3.2 };
// more: the other light there is, the Earth's and the far side's
export function brightness(vis, sunUp, lit, more = 0) { return lit * vis * clamp(sunUp, 0, 1) * 0.9 + EYE.fill + more; }
export function exposureFor(bright, page = 1.4) { return page * clamp(Math.pow(EYE.key / bright, EYE.follow), EYE.least, EYE.most); }
// The eye settling from one exposure toward another in dt seconds: quicker into the light than out of it.
export function settle(now, want, dt) {
  if (now === null || !(dt >= 0)) return want;
  const s = want < now ? EYE.wake : EYE.sleep;
  return now * Math.pow(want / now, 1 - Math.exp(-dt / s));
}

// The Sun's own view of a square of side 2 r about `at` (the Ring's frame): the axes of the map across and up, chosen
// from the band's own so that they turn as little as may be with the Sun, and at moved to a whole texel, so that a
// shadow's edge does not crawl as the walker goes.
export function sunView(at, sun, up, r, texels) {
  const z = sun, x0 = [up[1] * z[2] - up[2] * z[1], up[2] * z[0] - up[0] * z[2], up[0] * z[1] - up[1] * z[0]];
  const l = Math.hypot(...x0) || 1, x = l > 1e-3 ? x0.map((v) => v / l) : [0, 1, 0], y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  const step = (2 * r) / texels, on = (v) => Math.round((at[0] * v[0] + at[1] * v[1] + at[2] * v[2]) / step) * step, a = on(x), b = on(y), c = at[0] * z[0] + at[1] * z[1] + at[2] * z[2];
  return { x, y, z, at: [0, 1, 2].map((i) => x[i] * a + y[i] * b + z[i] * c) };
}

export function walkLights(scene) {   // three.js's own lights, for the Ring's structure overhead, which ring.js draws with its materials
  const sun = new THREE.DirectionalLight(0xffffff, 3.2), sky = new THREE.HemisphereLight(0x9fb4d8, 0x5a5a50, 0.25);
  scene.add(sun, sun.target, sky);
  return { sun, sky };
}

// ---- the shadows --------------------------------------------------------------------------------

export const MOST_SHADES = 4;

// The maps of what the Sun sees, one within another about the walker. Whatever throws a shadow puts a twin of itself,
// with a material that writes depth alone, into `casters`.
export class Shades {
  constructor() {
    this.casters = new THREE.Scene();
    this.casters.matrixWorldAutoUpdate = true;
    this.maps = [];
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.camera.matrixAutoUpdate = false;
    this.uniforms = { uShades: { value: 0 }, uShadeK: { value: Array.from({ length: MOST_SHADES }, () => new THREE.Vector4(1, 1, 0, 0)) } };
    this.empty = depthMap(1);
    for (let i = 0; i < MOST_SHADES; i++) {
      this.uniforms[`uShade${i}`] = { value: this.empty.depthTexture };
      this.uniforms[`uShadeM${i}`] = { value: new THREE.Matrix4() };
    }
    this.frame = 0;
  }

  // sizes: [half a side in m, texels] for each map, the smallest first
  set(sizes) {
    for (const m of this.maps) m.target.dispose();
    this.maps = sizes.map(([r, texels]) => ({ r, texels, target: depthMap(texels), age: Infinity }));
    for (let i = 0; i < MOST_SHADES; i++) this.uniforms[`uShade${i}`].value = (this.maps[i] ? this.maps[i].target : this.empty).depthTexture;
    this.uniforms.uShades.value = 0;
  }

  // The maps drawn again: the nearest each frame, the others in turn, since the Sun goes round two and a half degrees a
  // second; with `every` over 1, only one of them in a frame, and the nearest once in so many. at: what they are about;
  // up: there; sun: toward it; `on` false: no Sun here, and no maps.
  draw(renderer, at, up, sun, on, all = false, every = 1) {
    this.uniforms.uShades.value = on ? this.maps.length : 0;
    if (!on || !this.maps.length) return 0;
    const n = this.maps.length, k = this.frame++, other = n > 1 ? 1 + (Math.floor(k / every) % (n - 1)) : 0;
    const due = all ? this.maps.map((m, i) => i) : every === 1 ? [0, other] : k % every === 0 ? [0] : k % every === 1 ? [other] : [];
    const was = { target: renderer.getRenderTarget(), auto: renderer.autoClear };
    renderer.autoClear = true;
    let drawn = 0;
    this.maps.forEach((m, i) => {
      if (!due.includes(i) && m.age < 8 * every) { m.age++; return; }
      m.age = 0;
      drawn++;
      const v = sunView(at, sun, up, m.r, m.texels), deep = m.r + 90, C = this.camera;
      Object.assign(C, { left: -m.r, right: m.r, top: m.r, bottom: -m.r, near: 0, far: 2 * deep });
      C.updateProjectionMatrix();
      C.matrix.set(v.x[0], v.y[0], v.z[0], v.at[0] + v.z[0] * deep, v.x[1], v.y[1], v.z[1], v.at[1] + v.z[1] * deep, v.x[2], v.y[2], v.z[2], v.at[2] + v.z[2] * deep, 0, 0, 0, 1);
      C.matrixWorld.copy(C.matrix);
      C.matrixWorldInverse.copy(C.matrixWorld).invert();
      this.which = i;
      renderer.setRenderTarget(m.target);
      renderer.render(this.casters, C);
      const M = this.uniforms[`uShadeM${i}`].value;
      M.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(C.projectionMatrix).multiply(C.matrixWorldInverse);
      this.uniforms.uShadeK.value[i].set((2 * m.r) / m.texels, 1 / m.texels, m.r, 2 * deep);
    });
    renderer.setRenderTarget(was.target);
    renderer.autoClear = was.auto;
    return drawn;
  }

  dispose() { for (const m of this.maps) m.target.dispose(); this.empty.dispose(); }
}

function depthMap(size) {
  const t = new THREE.WebGLRenderTarget(size, size, { depthBuffer: true, stencilBuffer: false, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RedFormat });
  t.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
  t.depthTexture.compareFunction = THREE.LessEqualCompare;
  t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.LinearFilter;
  return t;
}

// The uniforms this module's GLSL reads, beside ring-light.js's (openLight()).
export function nearLight(shades) {
  return {
    ...shades.uniforms,
    uBounce: { value: new THREE.Vector3() },       // what the ground here sends back up, the Sun being on it
    uOverhead: { value: new THREE.Vector3() },     // what the land ten kilometres overhead sends down, by day there and night here
    uWind: { value: new THREE.Vector4(1, 0, 0, 0) },   // the breeze here, spinward and along the axis, m/s; how gusty; a clock for it, s
  };
}

// As GLSL, in parts: all in the Ring's frame. SHADES is how many maps there are; SOFT how many samples soften a shadow's
// edge (1: the hardware's own four); TIER the graphics tier. The first part is for a vertex shader too.
const SHADE_MAPS = /* glsl */ `
  uniform int uShades;
  uniform vec4 uShadeK[${MOST_SHADES}];
  ${Array.from({ length: MOST_SHADES }, (_, i) => `uniform highp sampler2DShadow uShade${i}; uniform mat4 uShadeM${i};`).join('\n  ')}
  bool within(vec3 q, float m) { return all(greaterThan(q.xy, vec2(m))) && all(lessThan(q.xy, vec2(1.0 - m))) && q.z < 1.0; }
`;
const FILL = /* glsl */ `
  uniform vec3 uBounce;
  uniform vec3 uOverhead;
  // The light that is not the Sun's own on a surface near the walker, facing n, that sees \`ao\` of the sky: the band's
  // fill (ring-light.js), the lit ground's from below, the far land's from above.
  vec3 nearFill(vec3 p, vec3 n, float ao) {
    vec3 up = upAt(p);
    float nu = dot(n, up);
    return (fillLight(p, n) + uOverhead * (0.5 + 0.5 * nu) + uBounce * 0.2) * ao + uBounce * (0.42 - 0.42 * nu) * (0.35 + 0.65 * ao);
  }

  // The air between the eye and a near thing at p, where the layer is as thick as at the floor: rgb what it sends, a what
  // it lets by. The same air as airLight's, in one step.
  vec4 nearAir(vec3 p, float vis) {
    vec3 d = p - uEye;
    float L = length(d), ahead = dot(d / max(L, 0.01), uSun);
    float phase = 0.55 + 0.45 * ahead * ahead + 0.9 * pow(max(ahead, 0.0), 8.0);
    vec3 up = upAt(p), e = exp(-AIR_B * L * airAt(max(RF - length(p.xz), 0.0)));
    vec3 fill = uLamp * 1.1 + uEarthLight * 0.6 * smoothstep(-0.3, 0.35, dot(up, uEarth)) + uSunLight * 0.05 * smoothstep(-0.05, 0.3, dot(up, uSun));
    return vec4((1.0 - e) * (uSunLight * vis * phase * 0.62 + fill), dot(e, vec3(0.3333)));
  }
`;

// For a vertex shader: the fill, the air, and whether near things let the Sun through to a point, asked once.
export const VERTEX_LIGHT = /* glsl */ `
  ${RING_LIGHT}
  ${SHADE_MAPS}
  ${FILL}
  float sunOnce(vec3 p) {
  #if SHADES > 0
    if (uShades == 0) return 1.0;
    vec3 q;
    ${Array.from({ length: MOST_SHADES }, (_, i) => `
  #if SHADES > ${i}
    q = (uShadeM${i} * vec4(p, 1.0)).xyz;
    if (within(q, 0.01)) return textureLod(uShade${i}, q - vec3(0.0, 0.0, 0.05 / uShadeK[${i}].w), 0.0);
  #endif`).join('')}
  #endif
    return 1.0;
  }
`;

export const NEAR_LIGHT = /* glsl */ `
  ${RING_LIGHT}
  #ifndef SOFT
  #define SOFT 5
  #endif
  ${SHADE_MAPS}
  ${FILL}
  float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  // One map's answer about the point at q in it: 1 in the Sun. wide: how far round to ask, in texels.
  float ask(highp sampler2DShadow map, vec3 q, float texel, float wide, float turn) {
  #if SOFT < 2
    return textureLod(map, q, 0.0);
  #else
    float sum = 0.0;
    for (int i = 0; i < SOFT; i++) {
      float r = sqrt((float(i) + 0.5) / float(SOFT)) * wide, a = float(i) * 2.39996 + turn;
      sum += textureLod(map, vec3(q.xy + texel * r * vec2(cos(a), sin(a)), q.z), 0.0);
    }
    return sum / float(SOFT);
  #endif
  }
  // How much of the Sun near things let through to p, on a surface facing n.
  float nearSun(vec3 p, vec3 n) {
  #if SHADES > 0
    if (uShades == 0) return 1.0;
    float sn = clamp(dot(n, uSun), 0.0, 1.0), lift = 0.35 + 1.6 * sqrt(1.0 - sn * sn), turn = 6.2832 * dither(gl_FragCoord.xy);
    vec3 q;
    ${Array.from({ length: MOST_SHADES }, (_, i) => `
  #if SHADES > ${i}
    q = (uShadeM${i} * vec4(p + n * lift * uShadeK[${i}].x, 1.0)).xyz;
    if (within(q, 0.01)) {
      vec2 e = min(q.xy, 1.0 - q.xy);
      float here = ask(uShade${i}, q - vec3(0.0, 0.0, 0.03 / uShadeK[${i}].w), uShadeK[${i}].y, max(1.3, 0.028 / uShadeK[${i}].x), turn);
      ${i === MOST_SHADES - 1 ? 'return mix(1.0, here, smoothstep(0.01, 0.06, min(e.x, e.y)));' : `return SHADES > ${i + 1} ? here : mix(1.0, here, smoothstep(0.01, 0.06, min(e.x, e.y)));`}
    }
  #endif`).join('')}
  #endif
    return 1.0;
  }

  // A shine off a surface of roughness r, the Sun's: the usual microfacets (Trowbridge and Reitz's; Smith's joint shadowing, Schlick's edges)
  float glint(vec3 n, vec3 v, float r, float f0) {
    vec3 h = normalize(v + uSun);
    float a = r * r, a2 = a * a, nl = max(dot(n, uSun), 0.0), nv = max(dot(n, v), 1e-3), nh = max(dot(n, h), 0.0), d = nh * nh * (a2 - 1.0) + 1.0;
    float g = 0.5 / max(nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2), 1e-4);
    return a2 / (3.14159 * d * d) * g * (f0 + (1.0 - f0) * pow(max(1.0 - max(dot(v, h), 0.0), 0.0), 5.0)) * nl * 3.14159;
  }
`;

export { EDGE, RING, RING_LIGHT, frameShade, smooth, sunOver };
