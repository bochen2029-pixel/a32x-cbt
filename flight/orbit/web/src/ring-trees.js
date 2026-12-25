// The trees near the eye: every one the plan has planted (ring-land-paint.js) within reach, drawn as a picture that
// faces the eye, taken from the sheet at the eye's own height over it (ring-tree-paint.js) and lit leaf by leaf by
// the Ring's Sun and lamps. Two triangles a tree and one draw for them all: the nearest are all drawn, further off
// ever fewer, and past `far` the woods are the ground shader's crowns alone. Under each that stands by itself, its shadow:
// a soft-edged crown and a trunk laid on the ground the way the Sun throws them, in one more draw. MIT.

import * as THREE from 'three';
import { RF, ROUND } from './ring-land.js';
import { RING_LIGHT, RING_OUT } from './ring-light.js';
import { COLUMNS, REACH, paintTrees } from './ring-tree-paint.js';
import { CELL, CELLS, STRIDE, planted, plant, treesIn } from './ring-wood.js';

const ROWS = 8;
const f = (x) => { const t = Number(x).toFixed(6).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };

const VERTEX = /* glsl */ `
  ${RING_LIGHT}
  attribute vec3 aFoot;        // its foot, the Ring's frame
  attribute vec3 aTree;        // its height, its kind, a number 0..1 of its own
  uniform float uFar;          // m: how far off trees are drawn
  varying vec2 vUv;
  varying vec3 vPos;
  varying vec3 vRight;
  varying vec3 vTop;
  varying vec3 vFill;
  varying vec4 vAir;
  varying vec3 vShade;         // the Sun's reach, the lamps' on this tree, its own tone
  void main() {
    vec3 up = upAt(aFoot);
    float d = distance(uEye, aFoot), tall = aTree.x * (1.0 - smoothstep(0.86, 1.0, d / (uFar * (0.55 + 0.45 * aTree.z))));
    vec3 mid = aFoot + up * tall * 0.5, v = normalize(uEye - mid);
    float el = asin(clamp(dot(v, up), 0.0, 1.0)) / 1.5707963;   // how high over it the eye is: 0 level, 1 straight above
    float col = clamp(floor(el * ${f(COLUMNS - 1)} + 0.5 + (aTree.z - 0.5) * 0.5), 0.0, ${f(COLUMNS - 1)});
    vec3 right = cross(up, v);
    float l = length(right);
    right = l > 0.02 ? right / l : normalize(cross(up, vec3(0.0, 1.0, 0.0)));
    vec3 top = cross(v, right);
    // turned about the line of sight when seen from above, so that no two crowns lie alike
    float turn = (aTree.z * 6.283) * smoothstep(0.75, 1.0, el), ct = cos(turn), st = sin(turn), flip = fract(aTree.z * 17.0) < 0.5 ? -1.0 : 1.0;
    vec3 x = right * ct + top * st, y = top * ct - right * st;
    vec3 p = mid + (x * position.x * flip + y * position.y) * tall * ${f(REACH)} + v * tall * 0.2;
    vUv = vec2((col + position.x * 0.5 + 0.5) / ${f(COLUMNS)}, (aTree.y + position.y * 0.5 + 0.5) / ${f(ROWS)});
    vRight = x * flip;
    vTop = y;
    vPos = p;
    float vis = sunReach(mid, EDGE), sunUp = dot(up, uSun);
    vShade = vec3(vis, dusk(sunUp), 0.8 + 0.4 * fract(aTree.z * 7.3));
    vFill = fillLight(mid, up);
    vAir = airLight(mid, vis);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    if (uNearM.z > 0.0 && distance(aFoot, uNear) < uNearM.z) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D uTrees;
  uniform sampler2D uLeaves;
  uniform vec3 uEye;
  uniform vec3 uSun;
  uniform vec3 uSunLight;
  uniform vec3 uGlow;
  varying vec2 vUv;
  varying vec3 vPos;
  varying vec3 vRight;
  varying vec3 vTop;
  varying vec3 vFill;
  varying vec4 vAir;
  varying vec3 vShade;
  void main() {
    vec4 leaf = texture2D(uTrees, vUv);
    // the cover, sharpened to a pixel's edge whatever the distance, for the multisampled edge to be made from
    float a = clamp((leaf.a - 0.42) / max(fwidth(leaf.a), 1e-3) + 0.5, 0.0, 1.0);
    if (a < 0.5) discard;
    vec4 t = texture2D(uLeaves, vUv);
    vec3 m = t.xyz * 2.0 - 1.0, v = normalize(uEye - vPos), n = normalize(vRight * m.x + vTop * m.y + v * m.z);
    float open_ = t.a, l = dot(n, uSun);
    // leaves let some light through: the side away from the Sun is not black, and glows when the Sun is behind it
    float lit = max(l, 0.0) * 0.85 + 0.22 * smoothstep(-0.7, 0.4, l) + 0.3 * pow(max(dot(-v, uSun), 0.0), 6.0);
    vec3 up = normalize(vec3(-vPos.x, 0.0, -vPos.z));
    vec3 light = uSunLight * lit * vShade.x * (0.35 + 0.65 * open_) + vFill * (0.3 + 0.7 * open_) * (0.65 + 0.35 * dot(n, up)) + uGlow * vShade.y * 0.035 * (1.2 - open_);
    vec3 colour = leaf.rgb * vShade.z * light;
    gl_FragColor = vec4(colour * vAir.a + vAir.rgb, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// The shadow of a tree standing by itself: its crown, an egg, and its trunk, along the ground away from the Sun; and at its
// foot, by any light, a little dark.
const SHADE_VERTEX = /* glsl */ `
  ${RING_LIGHT}
  attribute vec4 aLone;        // the foot, the Ring's frame; the height, less than nought for a narrow tree
  uniform float uFar;
  varying vec2 vAt;            // m along its shadow from the foot, and across it
  flat varying vec4 vEgg;      // how far along the crown's shadow lies, half its length, half its width; the tree's height
  varying vec2 vKeep;          // what is left of the light under the shadow, and under the foot's own dark
  void main() {
    vec3 foot = aLone.xyz, up = upAt(foot);
    float tall = abs(aLone.w), sunUp = dot(up, uSun), vis = sunUp > 0.03 ? sunReach(foot + up * tall * 0.6, EDGE) : 0.0, d = distance(uEye, foot);
    vec3 away = up * sunUp - uSun;
    float l = max(length(away), 1e-3), long_ = min(l / max(sunUp, 0.05), 3.2);
    away /= l;
    vec3 across = cross(up, away);
    float R = tall * (aLone.w < 0.0 ? 0.17 : 0.4), H = tall * (aLone.w < 0.0 ? 0.42 : 0.33);     // the crown, half as wide and half as tall
    vEgg = vec4(tall * (aLone.w < 0.0 ? 0.55 : 0.62) * long_, sqrt(R * R + H * H * long_ * long_), R, tall);
    vAt = mix(vec2(-0.5 * R, -1.15 * R), vec2(vEgg.x + 1.12 * vEgg.y, 1.15 * R), position.xy);
    vec3 p = foot + away * vAt.x + across * vAt.y;
    p.xz *= (length(foot.xz) - 0.16) / length(p.xz);
    vec3 fill = fillLight(foot, up);
    float f_ = dot(fill, vec3(0.3333)), s_ = dot(uSunLight, vec3(0.3333)) * max(sunUp, 0.0) * vis;
    float seen = (1.0 - smoothstep(0.7, 1.0, d / uFar)) * airLight(foot, vis).a;
    vKeep = vec2(1.0 - 0.9 * s_ / max(s_ + f_, 1e-4) * seen, 1.0 - 0.34 * seen);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const SHADE_FRAGMENT = /* glsl */ `
  varying vec2 vAt;
  flat varying vec4 vEgg;
  varying vec2 vKeep;
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p) { vec2 i = floor(p), u = fract(p); u = u * u * (3.0 - 2.0 * u); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y); }
  void main() {
    float e = length((vAt - vec2(vEgg.x, 0.0)) / vEgg.yz), foot = length(vec2(dFdx(vAt.y), dFdy(vAt.y)));
    e += 0.34 * (noise(vAt * 3.2 / vEgg.z + vEgg.w * 31.0) - 0.5);                              // leaves at its edge
    float in_ = 1.0 - smoothstep(0.8, 1.0, e);
    in_ *= 0.86 + 0.14 * smoothstep(0.2, 0.5, noise(vAt * 1.7 + vEgg.w * 7.0));                 // and light let through
    float trunk = (1.0 - smoothstep(0.02 * vEgg.w, 0.035 * vEgg.w + foot, abs(vAt.y))) * step(0.0, vAt.x) * step(vAt.x, vEgg.x);
    float keep = mix(1.0, vKeep.x, max(in_, 0.9 * trunk)) * mix(1.0, vKeep.y, exp(-dot(vAt, vAt) / (0.1 * vEgg.z * vEgg.z)));
  #if TIER == 0
    keep = pow(max(keep, 0.0), 0.45);
  #endif
    gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0 - keep);
  }
`;

function sheet(bytes, w, h, srgb, anisotropy) {
  const t = new THREE.DataTexture(bytes, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

export function treeSheets(size) {
  const P = paintTrees(size);
  return [sheet(P.colour, P.w, P.h, true, 1), sheet(P.facing, P.w, P.h, false, 1)];
}

const FRESH = 14;   // stretches of 64 m planted in one frame at the most: a millisecond or so each

export class Trees {
  // land: ring-open.js's: { trees: the two sheets }; q: the tier's (OPEN_TIERS): trees (how many at once), treeFar,
  // treeShare (of a cell's trees, how many), treeShades (how many shadows)
  constructor(light, land, q, tier) {
    this.q = q;
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { TIER: Math.min(tier, 1) }, side: THREE.DoubleSide,
      uniforms: { ...light, uFar: { value: q.treeFar }, uTrees: { value: land.trees[0] }, uLeaves: { value: land.trees[1] } },
    });
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.foot = new THREE.InstancedBufferAttribute(new Float32Array(q.trees * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.tree = new THREE.InstancedBufferAttribute(new Float32Array(q.trees * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aFoot', this.foot);
    g.setAttribute('aTree', this.tree);
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.name = 'open.trees';
    const flat_ = new THREE.InstancedBufferGeometry();
    flat_.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3));
    flat_.setIndex([0, 1, 2, 0, 2, 3]);
    this.alone = new THREE.InstancedBufferAttribute(new Float32Array(q.treeShades * 4), 4).setUsage(THREE.DynamicDrawUsage);
    flat_.setAttribute('aLone', this.alone);
    flat_.instanceCount = 0;
    this.shades = new THREE.ShaderMaterial({
      vertexShader: SHADE_VERTEX, fragmentShader: SHADE_FRAGMENT, defines: { TIER: Math.min(tier, 1) }, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
      uniforms: { ...light, uFar: { value: q.treeFar } },
    });
    this.shade = new THREE.Mesh(flat_, this.shades);
    this.shade.frustumCulled = false;
    this.shade.name = 'open.shade.trees';
    this.last = null;
  }

  // the whole Ring's trees (ring-wood.js), for who wants them at once
  get planted() { return plant(); }

  // eye: the Ring's frame, m; ahead: the way it looks (unit, the Ring's frame) and its half-angle's cosine, or null:
  // the cells of trees within reach and in sight, each thinned by its distance, the nearest first until the count is met.
  refresh(eye, ahead = null, cos = -1) {
    const l = this.last;
    if (l && Math.hypot(eye.x - l.x, eye.y - l.y, eye.z - l.z) < 6 && (!ahead || !l.ahead || ahead.dot(l.ahead) > 0.9993)) return;
    this.last = { x: eye.x, y: eye.y, z: eye.z, ahead: ahead ? ahead.clone() : null };
    const { q } = this, far = q.treeFar, r = Math.hypot(eye.x, eye.z);
    let n = 0, m = 0, fresh = 0;
    if (r > RF - far && Math.abs(eye.y) < 470 + far) {
      const s = ((Math.atan2(eye.x, eye.z) * RF) % ROUND + ROUND) % ROUND, i0 = Math.floor(s / CELL), reach = Math.ceil(far / CELL) + 1;
      for (let k = 0; k <= 2 * reach && n < q.trees; k++) {
        const i = ((i0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2)) % CELLS + CELLS) % CELLS, a = ((i + 0.5) * CELL) / RF;
        const mx = RF * Math.sin(a) - eye.x, mz = RF * Math.cos(a) - eye.z, near = Math.max(0, Math.hypot(mx, mz) - CELL / 2);
        if (near > far) continue;
        // the share of the cell to draw: all of it near, thinner as it goes away
        if (!planted(i) && ++fresh > FRESH) { this.last = null; continue; }   // the rest of them at the next frame
        const { data: D, count, alone } = treesIn(i), to = Math.ceil(count * q.treeShare * Math.min(1, Math.pow(Math.max(0, 1 - near / far), 1.3) * 1.9));
        for (let t = 0; t < to && n < q.trees; t++) {
          const o = t * STRIDE, c = D[o + 1], x0 = D[o] / RF, R = RF - D[o + 2] + 0.25;
          const x = R * Math.sin(x0), z = R * Math.cos(x0), dx = x - eye.x, dy = c - eye.y, dz = z - eye.z, d = Math.hypot(dx, dy, dz);
          if (d > far * (0.55 + 0.45 * D[o + 5])) continue;
          if (ahead && d > 60 && dx * ahead.x + dy * ahead.y + dz * ahead.z < d * cos - 20) continue;
          this.foot.array[n * 3] = x; this.foot.array[n * 3 + 1] = c; this.foot.array[n * 3 + 2] = z;
          this.tree.array[n * 3] = D[o + 3]; this.tree.array[n * 3 + 1] = D[o + 4]; this.tree.array[n * 3 + 2] = D[o + 5];
          n++;
          const g = alone[t];
          if (g && m < q.treeShades) { this.alone.array[m * 4] = x; this.alone.array[m * 4 + 1] = c; this.alone.array[m * 4 + 2] = z; this.alone.array[m++ * 4 + 3] = g * D[o + 3]; }
        }
      }
    }
    this.mesh.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    this.shade.geometry.instanceCount = m;
    this.shade.visible = m > 0;
    this.foot.needsUpdate = this.tree.needsUpdate = this.alone.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.shade.geometry.dispose();
    this.material.dispose();
    this.shades.dispose();
  }
}
