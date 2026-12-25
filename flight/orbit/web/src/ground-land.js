// The ground near the walker: the lie of the land from the plan, sampled every two metres into a texture; the ways drawn
// by the GPU into a map that holds, for each place, how far along and across which way it is, so that a paving's joints
// and a path's edge are worked out from exact numbers and stay sharp at the feet; what stands over the ground, houses
// and crowns, drawn into another that darkens it and thins the grass; and the mesh and the shader that put turf, soil,
// setts, flags and gravel (ground-paint.js) there in the colours of the land seen from the air. MIT.

import * as THREE from 'three';
import { MAT } from './ground-kit.js';
import { MATERIAL } from './ground-paint.js';
import { NEAR_LIGHT, VERTEX_LIGHT } from './ground-light.js';
import { EDGE, LAND, RF, ROUND, WAY, WATER_M, along, runsNear, wrapS } from './ground-plan.js';

const half = THREE.DataUtils.toHalfFloat;
const f = (x) => { const t = Number(x).toFixed(8).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };

// The frame of the floor at (s, c): x spinward, y up, z along the axis, as ground-kit.js's shapes are built
export function floorFrame(obj, s, c, h = 0) {
  const t = s / RF, sn = Math.sin(t), cs = Math.cos(t), r = RF - h;
  obj.matrixAutoUpdate = false;
  obj.matrix.set(cs, -sn, 0, r * sn, 0, 0, 1, c, -sn, -cs, 0, r * cs, 0, 0, 0, 1);
  obj.matrixWorldNeedsUpdate = true;
  return obj;
}
// A place near (s0, c0) in that frame: x, y, z from its s, c and height over the floor
export function onFloor(s, c, h, s0, c0, out = [0, 0, 0]) {
  const t = along(s, s0) / RF, r = RF - h, k = Math.sin(t / 2);
  out[0] = r * Math.sin(t); out[1] = h + 2 * r * k * k; out[2] = c - c0;
  return out;
}

// ---- the lie of the land ------------------------------------------------------------------------

const STEP = 2, NS = 256, NC = 472;               // m between samples; how many round the band, and across all of it
const C0 = -(NC / 2) * STEP;

export class Field {
  constructor(place) {
    this.place = place;
    this.s0 = null;                               // the s of its first column
    this.data = new Uint16Array(NS * NC * 4);
    this.values = new Float32Array(NS * NC * 4);
    this.texture = new THREE.DataTexture(this.data, NS, NC, THREE.RGBAFormat, THREE.HalfFloatType);
    this.texture.minFilter = this.texture.magFilter = THREE.LinearFilter;
    this.texture.wrapS = this.texture.wrapT = THREE.ClampToEdgeWrapping;
    this.line = new Float32Array(NC * 4);
    this.uniforms = { uField: { value: this.texture }, uFieldAt: { value: new THREE.Vector2() } };   // the field's own s and c at the grid's origin
  }

  // Sampled about s, if s has come within `edge` m of what is held; what is still of use is moved, not asked for again.
  // Returns whether it changed.
  reach(s, edge = 210) {
    const mid = this.s0 === null ? 1e9 : along(s, this.s0 + (NS * STEP) / 2);
    if (Math.abs(mid) < (NS * STEP) / 2 - edge) return false;
    const want = Math.round((s - (NS * STEP) / 2) / STEP) * STEP, shift = this.s0 === null ? NS : Math.round(along(want, this.s0) / STEP), V = this.values;
    const keep = Math.abs(shift) < NS;
    if (keep) for (let j = 0; j < NC; j++) { const row = j * NS * 4; if (shift > 0) V.copyWithin(row, row + shift * 4, row + NS * 4); else V.copyWithin(row - shift * 4, row, row + (NS + shift) * 4); }
    for (let i = 0; i < NS; i++) {
      if (keep && (shift > 0 ? i < NS - shift : i >= -shift)) continue;
      this.place.column(want + i * STEP, C0, STEP, NC, this.line);
      for (let j = 0; j < NC; j++) { const k = (j * NS + i) * 4, l = j * 4; V[k] = this.line[l]; V[k + 1] = this.line[l + 1]; V[k + 2] = this.line[l + 2]; V[k + 3] = this.line[l + 3]; }
    }
    for (let k = 0; k < V.length; k++) this.data[k] = half(V[k]);
    this.s0 = want;
    this.texture.needsUpdate = true;
    return true;
  }

  // One of its four numbers at (s, c), as the shader reads it: 0 the ground, 1 the water, 2 a quay, 3 the wood
  at(s, c, which) {
    const x = Math.min(NS - 1.001, Math.max(0, along(s, this.s0) / STEP)), y = Math.min(NC - 1.001, Math.max(0, (c - C0) / STEP)), i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, V = this.values, o = (j * NS + i) * 4 + which;
    return (V[o] * (1 - u) + V[o + 4] * u) * (1 - v) + (V[o + NS * 4] * (1 - u) + V[o + NS * 4 + 4] * u) * v;
  }
}
export const FIELD = /* glsl */ `
  uniform sampler2D uField;
  uniform vec2 uFieldAt;       // the plan's s and c at the grid's origin, from the field's first sample, m
  vec4 fieldAt(vec2 m) { return textureLod(uField, ((m + uFieldAt) / ${f(STEP)} + 0.5) / vec2(${f(NS)}, ${f(NC)}), 0.0); }
`;

// ---- the maps drawn from above ------------------------------------------------------------------

const FLAT_VERTEX = /* glsl */ `
  attribute vec4 aWay;
  uniform vec3 uFrame;         // the middle, and one over half the side
  varying vec4 vWay;
  void main() { vWay = aWay; gl_Position = vec4((position.xy - uFrame.xy) * uFrame.z, 0.5 - position.z * 0.05, 1.0); }
`;
const WAY_FRAGMENT = 'varying vec4 vWay; void main() { gl_FragColor = vWay; }';
const MARGIN = 1.0;            // m past a way's edge that its own coordinates go on for

export class WayMap {
  // size: texels a side; side: m a side
  constructor(size, side) {
    this.side = side;
    this.target = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    this.scene = new THREE.Scene();
    this.camera = new THREE.Camera();
    this.frame = { value: new THREE.Vector3() };
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ vertexShader: FLAT_VERTEX, fragmentShader: WAY_FRAGMENT, uniforms: { uFrame: this.frame }, side: THREE.DoubleSide, blending: THREE.NoBlending }));
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
    this.at = new THREE.Vector3(0, 0, 1 / side);   // the map's corner from the grid's origin, one over its side
    this.middle = null;                            // what it was last drawn about
  }

  // Its corner from the grid's origin G
  from(G) { this.at.set(along(this.middle.s, G.s) - this.side / 2, this.middle.c - G.c - this.side / 2, 1 / this.side); }

  // Drawn about (s, c), if it is `far` m from what it was drawn about
  draw(renderer, place, s, c, far = 0) {
    if (this.middle && far && Math.abs(along(s, this.middle.s)) < far && Math.abs(c - this.middle.c) < far) return false;
    s = Math.round(s / 4) * 4;
    c = Math.round(c / 4) * 4;
    this.middle = { s, c };
    const pos = [], way = [], idx = [], m = this.side / 2;
    for (const p of place.waysNear(s, m + 20)) {
      const id = WAY[p.kind] || 1, h = p.half;
      for (const run of runsNear(p, s, m + 20)) {
        const base = pos.length / 3, n = run.length;
        for (let i = 0; i < n; i++) {
          const a = run[Math.max(0, i - 1)], b = run[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, [x, y, u] = run[i];
          // across it: the margin's edge, the way's, and the same on the other side; the way itself over any other's margin
          for (const [v, z] of [[-h - MARGIN, 0], [-h, 0], [-h, id], [h, id], [h, 0], [h + MARGIN, 0]]) { pos.push(x + nx * v, y + ny * v, z); way.push(u, v, id, h); }
        }
        for (let i = 0; i + 1 < n; i++) for (const k of [0, 2, 4]) { const o = base + i * 6 + k, q = o + 6; idx.push(o, o + 1, q, o + 1, q + 1, q); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aWay', new THREE.Float32BufferAttribute(way, 4));
    g.setIndex(idx);
    this.mesh.geometry.dispose();
    this.mesh.geometry = g;
    this.frame.value.set(0, c, 1 / m);
    flat(renderer, this.target, this.scene, this.camera);
    return true;
  }
  dispose() { this.target.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
// Two of them, a fine one at the feet within a wide one
export const waysUniforms = (wide, fine) => ({ uWays: { value: wide.target.texture }, uWaysAt: { value: wide.at }, uWaysNear: { value: fine.target.texture }, uWaysNearAt: { value: fine.at } });

// Draw a flat scene into a target from a clear start, and put the renderer back as it was
function flat(renderer, target, scene, camera, clear = 0x000000, alpha = 0) {
  const was = { target: renderer.getRenderTarget(), auto: renderer.autoClear, tone: renderer.toneMapping, colour: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha() };
  renderer.autoClear = true;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor(clear, alpha);
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  renderer.setRenderTarget(was.target);
  renderer.setClearColor(was.colour, was.alpha);
  renderer.toneMapping = was.tone;
  renderer.autoClear = was.auto;
}

const OVER_VERTEX = /* glsl */ `
  attribute vec4 aAt;          // its middle from the map's, m; its turn; 0 a house, 1 a crown, 2 a bed of planting
  attribute vec4 aSize;        // half its length and width, or a crown's radius twice; how far its shade goes past it; how deep that is
  uniform vec3 uFrame;
  varying vec2 vAt;
  varying vec4 vSize;
  varying float vKind;
  void main() {
    vec2 q = position.xy * (aSize.xy + aSize.z);
    float k = cos(aAt.z), n = sin(aAt.z);
    vAt = q;
    vSize = aSize;
    vKind = aAt.w;
    gl_Position = vec4((vec2(q.x * k - q.y * n, q.x * n + q.y * k) + aAt.xy - uFrame.xy) * uFrame.z, 0.0, 1.0);
  }
`;
// Multiplied together: r how much of the sky the ground sees, g the grass left, b one less the litter under a crown,
// a one less the lamps' light on level ground, half of it being what falls straight under one, and the windows' before a house
const OVER_FRAGMENT = /* glsl */ `
  varying vec2 vAt;
  varying vec4 vSize;
  varying float vKind;
  void main() {
    vec3 k = vec3(1.0);
    float lamp = 0.0;
    if (vKind > 2.5) {           // a lamp: its light by its height (vSize.w) and how far off one is, as from a point
      float h = vSize.w, d2 = dot(vAt, vAt), r = sqrt(d2) / (vSize.x + vSize.z);
      lamp = 0.5 * h * h * h / pow(h * h + d2, 1.5) * (1.0 - smoothstep(0.7, 1.0, r));
    } else if (vKind < 0.5) {
      vec2 q = abs(vAt) - vSize.xy;
      float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
      k.r = 1.0 - vSize.w * pow(max(1.0 - clamp(d / vSize.z, 0.0, 1.0), 0.0), 2.2);
      k.g = smoothstep(0.1, 0.5, d);
      lamp = 0.11 * exp(-max(d, 0.0) * 0.55) * step(-0.3, d);
    } else if (vKind < 1.5) {
      float d = length(vAt), r = clamp(d / (vSize.x + vSize.z), 0.0, 1.0);
      k.r = (1.0 - vSize.w * (1.0 - r * r) * (1.0 - r * r)) * (1.0 - 0.5 * exp(-d * 2.2));
      k.b = 1.0 - 0.7 * (1.0 - smoothstep(0.35, 1.0, r));
      k.g = mix(0.55 + 0.45 * r, 1.0, r);
    } else {
      vec2 q = abs(vAt) - vSize.xy;
      k.g = smoothstep(-0.1, 0.15, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0));
    }
    gl_FragColor = vec4(k, 1.0 - lamp);
  }
`;

export class OverMap {
  constructor(size, side) {
    this.side = side;
    this.target = new THREE.WebGLRenderTarget(size, size, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false });
    this.scene = new THREE.Scene();
    this.camera = new THREE.Camera();
    this.frame = { value: new THREE.Vector3() };
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: OVER_VERTEX, fragmentShader: OVER_FRAGMENT, uniforms: { uFrame: this.frame }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor }));
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
    this.uniforms = { uOver: { value: this.target.texture }, uOverAt: { value: new THREE.Vector3(0, 0, 1 / side) } };
  }

  // houses: { s, c, a, l, w }; trees: { s, c, r (a crown's radius) }; lamps: { s, c, h (m over the ground) }; beds: { s, c, a, l, w }
  draw(renderer, s, c, houses, trees, lamps = [], beds = []) {
    const n = houses.length + trees.length + lamps.length + beds.length, at = new Float32Array(n * 4), size = new Float32Array(n * 4);
    let k = 0;
    for (const h of houses) { at.set([along(h.s, s), h.c, h.a, 0], k * 4); size.set([h.l / 2, h.w / 2, 5, 0.62], k++ * 4); }
    for (const t of trees) { at.set([along(t.s, s), t.c, 0, 1], k * 4); size.set([t.r, t.r, 0.6, 0.5], k++ * 4); }
    for (const l of lamps) { at.set([along(l.s, s), l.c, 0, 3], k * 4); size.set([l.h * 3.4, l.h * 3.4, 0, l.h], k++ * 4); }
    for (const b of beds) { at.set([along(b.s, s), b.c, b.a, 2], k * 4); size.set([b.l / 2, b.w / 2, 0.3, 0], k++ * 4); }
    const g = this.mesh.geometry;
    g.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4));
    g.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 4));
    g.instanceCount = n;
    this.mesh.visible = n > 0;
    this.frame.value.set(0, c, 2 / this.side);
    flat(renderer, this.target, this.scene, this.camera, 0xffffff, 1);
  }
  dispose() { this.target.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

export const MAPS = /* glsl */ `
  uniform sampler2D uWays;
  uniform vec3 uWaysAt;
  uniform sampler2D uWaysNear;
  uniform vec3 uWaysNearAt;
  uniform sampler2D uOver;
  uniform vec3 uOverAt;
  vec4 overAt(vec2 m) { return textureLod(uOver, (m - uOverAt.xy) * uOverAt.z, 0.0); }
  // The way at m: x m along it, y m across from its middle, z which (0 none), w half its width. Which and how wide are the
  // nearest sample's, the rest is in between.
  vec4 wayIn(sampler2D map, vec2 uv) {
    vec4 w = textureLod(map, uv, 0.0), k = texelFetch(map, ivec2(uv * vec2(textureSize(map, 0))), 0);
    if (abs(w.x - k.x) > 1.0 || abs(w.y - k.y) > 1.0) w.xy = k.xy;    // where two ways meet there is nothing between them
    return vec4(w.xy, k.zw);
  }
  vec4 wayAt(vec2 m) {
    vec2 near = (m - uWaysNearAt.xy) * uWaysNearAt.z;
    if (all(greaterThan(near, vec2(0.005))) && all(lessThan(near, vec2(0.995)))) return wayIn(uWaysNear, near);
    return wayIn(uWays, (m - uWaysAt.xy) * uWaysAt.z);
  }
`;

// The lamps' light at a place over the ground, on a surface facing n: the map's, a little out from the surface, thinner up a
// wall. 1 is what falls straight under a lamp.
export const LAMPLIGHT = /* glsl */ `
  uniform sampler2D uOver;
  uniform vec3 uOverAt;
  uniform vec2 uGridAt;
  float lampAt(vec3 p, vec3 n) {
    vec2 m = vec2(atan(p.x, p.z) * RF - uGridAt.x, p.y - uGridAt.y);
    m.x -= ${f(ROUND)} * floor(m.x * ${f(1 / ROUND)} + 0.5);
    vec3 up = upAt(p);
    m += vec2(dot(n, vec3(-up.z, 0.0, up.x)), n.y) * 0.9;
    float h = RF - length(p.xz), in_ = abs(p.y) - ${f(LAND)};
    if (in_ > 0.0) h -= 8.0 * (min(floor(in_ / 12.0), 2.0) + 1.0);         // on the terraces, over the level one is on
    h = max(h, 0.0);
    return 2.0 * (1.0 - textureLod(uOver, (m - uOverAt.xy) * uOverAt.z, 0.0).a) * (h < 4.5 ? 1.0 : exp((4.5 - h) * 0.45)) * (0.72 + 0.28 * abs(dot(n, up)));
  }
`;

// ---- the mesh and its light ---------------------------------------------------------------------

const VERTEX = /* glsl */ `
  attribute vec3 aGrid;        // m along the band and across it from the grid's origin; how it is joined to a coarser one
  uniform float uCoarse;       // the coarser one's step, m
  varying vec2 vPlan;
  varying vec3 vPos;
  varying vec3 vSlope;         // the ground's slope along the band and across it; the Sun's reach over the walls
  uniform mediump sampler2DArray uStuff;
  flat varying vec3 vMeanT;    // the turf's own colour over all of its layer, and the soil's
  flat varying vec3 vMeanS;
  ${VERTEX_LIGHT}
  #if TIER < 2
  varying vec3 vFill;          // at the medium tier, by the corner: the light that is not the Sun's, and the air
  varying vec4 vAir;
  #endif
  ${FIELD}
  float heightAt(vec2 m) {
    vec4 q = fieldAt(m);
    return q.y > 0.0 && q.z < 0.5 ? mix(q.x, max(-3.2, ${f(WATER_M)} - 0.25 - q.y * 0.12), smoothstep(0.0, 1.2, q.y)) : q.x;
  }
  void main() {
    vec2 m = aGrid.xy;
    float h;
    if (aGrid.z > 0.5) {       // on the fine grid's rim: on the coarse one's straight edges, so that there is no crack
      vec2 e = aGrid.z > 1.5 ? vec2(0.0, 1.0) : vec2(1.0, 0.0);
      float x = dot(m, e), a = floor(x / uCoarse) * uCoarse;
      h = mix(heightAt(m + e * (a - x)), heightAt(m + e * (a + uCoarse - x)), (x - a) / uCoarse);
    } else h = heightAt(m);
    float t = m.x / RF, r = RF - h, k = sin(0.5 * t);
    vec3 p = vec3(r * sin(t), h + 2.0 * r * k * k, m.y);
    vPlan = m;
    vPos = (modelMatrix * vec4(p, 1.0)).xyz;
    vSlope = vec3((heightAt(m + vec2(2.0, 0.0)) - heightAt(m - vec2(2.0, 0.0))) * 0.25, (heightAt(m + vec2(0.0, 2.0)) - heightAt(m - vec2(0.0, 2.0))) * 0.25, sunReach(vPos + upAt(vPos) * 0.5, EDGE));
    vMeanT = textureLod(uStuff, vec3(0.5, 0.5, ${f(MAT.grass)}), 12.0).rgb;
    vMeanS = textureLod(uStuff, vec3(0.5, 0.5, ${f(MAT.soil)}), 12.0).rgb;
    vMeanT *= vMeanT; vMeanS *= vMeanS;
  #if TIER < 2
    vFill = nearFill(vPos, normalize(upAt(vPos)), 1.0);
    vAir = nearAir(vPos, vSlope.z);
  #endif
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  ${NEAR_LIGHT}
  ${FIELD}
  ${MAPS}
  ${MATERIAL}
  uniform sampler2D uColour;   // the land from the air: its colour, and the lamps' light on it at night
  uniform sampler2D uDetail;
  uniform vec2 uGridAt;        // the grid's origin: its s and c
  uniform float uReach;        // m from the eye to where the land from the air takes over
  varying vec2 vPlan;
  varying vec3 vPos;
  varying vec3 vSlope;
  flat varying vec3 vMeanT;
  flat varying vec3 vMeanS;
  #if TIER < 2
  varying vec3 vFill;
  varying vec4 vAir;
  #endif

  vec2 farUv(vec2 m) { return vec2((uGridAt.x + m.x) * ${f(1 / ROUND)}, (uGridAt.y + m.y) * ${f(1 / (2 * EDGE))} + 0.5); }
  void main() {
    float d = distance(vPos, uEye);
    vec2 m = vPlan;
    if (d > uReach || abs(uGridAt.y + m.y) > ${f(LAND + 0.3)}) discard;     // past there it is the walls' terraces
    vec4 F = fieldAt(m);
    if ((F.y > 0.02 && F.z > 0.5) || F.z > 1.02) discard;    // a quay's edge: the water is a wall's height down; and the flight deck's
    vec2 px = dFdx(m), py = dFdy(m);
    float foot = max(length(px), length(py));
    vec3 up = upAt(vPos), spin = vec3(-up.z, 0.0, up.x), axis = vec3(0.0, 1.0, 0.0), v = normalize(uEye - vPos);
    vec4 C = texture2D(uColour, farUv(m)), E = texture2D(uDetail, farUv(m)), O = overAt(m), W = wayAt(m);
    vec2 world = mod(uGridAt, 60.0) + m, wide = uGridAt + m;   // for the painted layers, which repeat in 60 m, and for noise, which does not: the same wherever the grid stands
    float wood = E.a, green = smoothstep(-0.012, 0.03, C.g - C.r * 0.92), big = vnoise(wide * 0.13), mid = vnoise(wide * 0.7 + 3.0);

    // the open ground: turf in the land's own colour, soil under trees and where it is worn
    vec4 T = stuffAt(${MAT.grass}, world), S = stuffAt(${MAT.soil}, world);
    float litter = 1.0 - O.b, dry = 1.0 - smoothstep(0.03, 0.12, F.w), bare = clamp(litter * 1.15 + smoothstep(0.3, 0.8, wood) * 0.6 + (1.0 - green) * 0.7 * dry + (mid - 0.62) * mix(0.25, 0.7, dry), 0.0, 1.0);   // what is straw-coloured and stands tall is hay, not earth
    float strand = smoothstep(-2.2, -0.3, F.y);
    float toSoil = smoothstep(-0.15, 0.15, bare - 0.45 + 0.4 * (S.a - T.a));
    vec3 turf = T.rgb / vMeanT * C.rgb * mix(vec3(1.0), vec3(1.12, 1.02, 0.78), smoothstep(0.45, 0.8, big) * 0.5) * (0.82 + 0.36 * mid);
    vec3 soil = S.rgb / vMeanS * mix(vec3(0.15, 0.108, 0.066), C.rgb * 0.75 + vec3(0.02, 0.014, 0.006), 0.35);
    vec3 albedo = mix(turf, soil, max(toSoil, strand * 0.8));
  #if TIER < 2
    vec4 R = vec4(0.0, 0.0, 0.95, 0.55 + 0.45 * smoothstep(0.0, 0.45, mix(T.a, S.a, toSoil)));
  #else
    vec4 R = mix(reliefAt(${MAT.grass}, world), reliefAt(${MAT.soil}, world), toSoil);
  #endif
    vec2 slope = R.xy;
    float hollow = R.a, rough = 0.95;
    albedo *= 1.0 - 0.45 * strand;                              // wet at the water's edge

    // the ways over it
    float edge = W.w - abs(W.y), on = W.z > 0.5 ? smoothstep(-0.5 * foot, 0.5 * foot + 0.01, edge + (W.z < 3.5 ? 0.45 * (mid - 0.5) + 0.12 * (vnoise(wide * 5.0) - 0.5) : 0.0)) : 0.0;
    if (on > 0.0) {
      // which way it runs, from the change of its own coordinates across the picture
      float det = px.x * py.y - px.y * py.x, vx = dFdx(W.y), vy = dFdy(W.y);
      vec2 g = vec2(vx * py.y - vy * px.y, vy * px.x - vx * py.x) / (abs(det) > 1e-9 ? det : 1e-9);
      float gl = length(g);
      g = gl > 0.7 && gl < 1.4 ? g / gl : vec2(0.0, 1.0);        // across the way, in the plan's axes
      vec2 a = vec2(g.y, -g.x), q = vec2(W.x, W.y);
      int kind = ${MAT.gravel};
      float line = 0.0;
      if (W.z > 4.5) {                                          // a quay: flags, a band of setts along each side of it, and one across it every dozen metres
        float across_ = abs(fract(q.x / 12.0 + 0.5) - 0.5) * 12.0 - 0.45, along_ = abs(edge - 2.1) - 0.55, band = min(max(across_, -edge + 2.1), along_);
        kind = band < 0.0 ? ${MAT.setts} : ${MAT.flags};
        line = 1.0 - smoothstep(0.02, 0.05 + 0.5 * foot, abs(band));
        line *= 1.0 - smoothstep(0.05, 0.4, foot);
      }
      else if (W.z > 3.5) { kind = edge < 1.35 ? ${MAT.flags} : ${MAT.setts}; line = 1.0 - smoothstep(0.02, 0.05, abs(edge - 1.35)); }
            float trod = exp(-pow(W.y / max(W.w * 0.62, 0.5), 2.0));    // worn paler along the middle, where people go
      vec4 P = stuffAt(kind, q), N = reliefAt(kind, q);
      vec3 way = P.rgb * (0.86 + 0.2 * big + 0.12 * trod) * (0.9 + 0.2 * mid);
      if (W.z < 1.5) way *= vec3(0.74, 0.6, 0.46);                // a trail: trodden earth
      way *= 1.0 - 0.5 * line;
      // moss and grass in the joints toward the edges, and where it is always shaded
      float grown = (1.0 - smoothstep(0.05, 0.55, edge)) * 0.8 + (1.0 - smoothstep(0.45, 0.85, O.r)) * 0.35;
      way = mix(way, vec3(0.082, 0.1, 0.038) * (0.7 + 0.6 * T.a), clamp(grown * (1.0 - smoothstep(0.2, 0.55, P.a + 0.3 * (mid - 0.5))), 0.0, 0.8));
      albedo = mix(albedo, way, on);
      slope = mix(slope, a * N.x + g * N.y, on);
      hollow = mix(hollow, N.a, on);
      rough = mix(rough, N.b, on);
    } else if (green < 0.5 && F.z > 0.5) {                        // a town's own ground between its houses: flags, overgrown
      vec4 P = stuffAt(${MAT.flags}, world), N = reliefAt(${MAT.flags}, world);
      float k = smoothstep(0.35, 0.6, 1.0 - green + 0.5 * (mid - 0.5)) * (1.0 - 0.5 * toSoil);
      albedo = mix(albedo, P.rgb * (0.85 + 0.3 * big), k);
      slope = mix(slope, N.xy, k);
      hollow = mix(hollow, N.a, k);
    }

    float calm = 1.0 - smoothstep(60.0, 220.0, d);
    vec3 n = normalize(up - spin * (vSlope.x + slope.x * calm) - axis * (vSlope.y + slope.y * calm));
    float open_ = 0.3 + 0.7 * O.r, vis = vSlope.z, sun = vis > 0.001 ? vis * nearSun(vPos, normalize(up - spin * vSlope.x - axis * vSlope.y)) : 0.0;
    float night = dusk(vis, dot(up, uSun));
  #if TIER < 2
    vec3 fill = vFill * open_ * mix(1.0, hollow, calm);
  #else
    vec3 fill = nearFill(vPos, n, open_ * mix(1.0, hollow, calm));
  #endif
    vec3 light = uSunLight * max(dot(n, uSun), 0.0) * sun + fill + uGlow * night * mix(2.3 * (1.0 - O.a) + 0.15 * C.a, 1.15 * C.a, smoothstep(0.55 * uReach, 0.95 * uReach, d));
    vec3 colour = albedo * light;
  #if TIER < 2
    vec4 air = vAir;
  #else
    if (sun > 0.0) colour += uSunLight * sun * glint(n, v, max(rough, 0.35), 0.035) * 0.35;
    vec4 air = nearAir(vPos, vis);
  #endif
    gl_FragColor = vec4(colour * air.a + air.rgb, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Two grids, one within the other: cells of `fine` m out to `inner`, of `coarse` m out to `outer`.
function gridGeometry(fine, inner, coarse, outer) {
  const pos = [], idx = [];
  const n = Math.round((2 * inner) / fine);
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const x = -inner + i * fine, y = -inner + j * fine, ex = i === 0 || i === n, ey = j === 0 || j === n;
    pos.push(x, y, ex && !ey ? 2 : ey && !ex ? 1 : 0);
  }
  const quad = (a, b, c, d) => idx.push(a, c, b, b, c, d);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; quad(a, a + 1, a + n + 1, a + n + 2); }
  const base = pos.length / 3, m = Math.round((2 * outer) / coarse);
  for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) pos.push(-outer + i * coarse, -outer + j * coarse, 0);
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    const x = -outer + (i + 0.5) * coarse, y = -outer + (j + 0.5) * coarse;
    if (Math.abs(x) < inner && Math.abs(y) < inner) continue;
    const a = base + j * (m + 1) + i;
    quad(a, a + 1, a + m + 1, a + m + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('aGrid', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
  g.setIndex(idx);
  return g;
}

export class NearGround {
  // uniforms: every one the shader reads that is not this module's; q: the tier's (NEAR_TIERS); defines: SHADES, SOFT, TIER
  constructor(uniforms, q, defines) {
    this.uniforms = { uGridAt: uniforms.uGridAt, uCoarse: { value: q.gridCoarse }, uReach: { value: q.reach + 1.5 } };
    this.material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, defines, uniforms: { ...uniforms, ...this.uniforms } });
    this.step = q.gridCoarse;
    this.mesh = new THREE.Mesh(gridGeometry(q.gridFine, q.gridInner, q.gridCoarse, Math.ceil((q.reach + 2 * q.gridCoarse) / q.gridCoarse) * q.gridCoarse), this.material);
    this.mesh.frustumCulled = false;
    this.mesh.name = 'near.ground';
    this.mesh.renderOrder = 3;                       // after all that stands on it, which hides much of it
    this.at = { s: 0, c: 0 };
  }

  // The grid stood about (s, c), a whole coarse cell at a time. Returns its origin.
  stand(s, c) {
    const k = this.step;
    this.at.s = wrapS(Math.round(s / k) * k);
    this.at.c = Math.round(c / k) * k;
    this.uniforms.uGridAt.value.set(this.at.s, this.at.c);
    floorFrame(this.mesh, this.at.s, this.at.c);
    return this.at;
  }
  dispose() { this.mesh.geometry.dispose(); this.material.dispose(); }
}

export { C0, NS, STEP };
