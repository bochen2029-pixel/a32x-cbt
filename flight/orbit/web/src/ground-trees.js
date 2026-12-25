// The trees near the walker, each where the plan has it: grown (ground-tree-shape.js) in two finenesses, drawn as many
// times as stand near, lit leaf by leaf with the Sun coming through, moving in the breeze, and throwing their shadows.
// Past these, ring-trees.js's pictures of the same trees take over. MIT.

import * as THREE from 'three';
import { MAT } from './ground-kit.js';
import { NEAR_LIGHT, VERTEX_LIGHT } from './ground-light.js';
import { BREEZE, PLACE, manyGeometry, meshGeometry, putMany, share, stand } from './ground-mesh.js';
import { MATERIAL } from './ground-paint.js';
import { EDGE } from './ground-plan.js';
import { GREENS, LEAVES, SHEETS, WOOD, growClump, growTree, paintLeaves } from './ground-tree-shape.js';
import { LAMPLIGHT, onFloor } from './ground-land.js';
import { SPECIES } from './ring-land-paint.js';
import { KINDS } from './ring-tree-paint.js';

const f = (x) => { const t = Number(x).toFixed(6).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };
const vec = (v) => `vec3(${v.map(f).join(', ')})`;

const VERTEX = /* glsl */ `
  attribute vec4 aLook;        // the kind of leaf, or a limb; how open it is to the sky; its own number; how it sways
  attribute vec4 aTint;
  flat varying int vKind;
  varying vec3 vPos;
  varying vec3 vN;
  varying vec2 vUv;
  varying vec4 vLook;          // how open, its own number, the tree's own, the Sun's reach over the walls
  varying vec3 vWood;
  ${VERTEX_LIGHT}
  ${PLACE}
  ${BREEZE}
  #if TIER < 2
  varying vec4 vFill;          // at the medium tier, by the corner: the light that is not the Sun's, and how much of the Sun's comes
  varying vec4 vAir;
  ${LAMPLIGHT}
  #endif
  void main() {
    vec3 p = position, n = normal;
    place(p, n);
    vec4 w = modelMatrix * vec4(p, 1.0);
    float own = aLook.z / 255.0, tall = aSize.y;
    vec3 push = breeze(w.xyz, aLook.w / 255.0 * (0.5 + 0.09 * tall), own + aSize.w);
    vKind = int(aLook.x + 0.5);
    vPos = w.xyz + push;
    vN = mat3(modelMatrix) * n;
    vUv = vKind == ${WOOD} ? uv * vec2(tall, tall) : uv;
    vWood = aTint.rgb * aTint.rgb;
    float vis = sunReach(vPos, EDGE);
    vLook = vec4(aLook.y / 255.0, own, aSize.w, vis);
  #if TIER < 2
    vFill = vec4(nearFill(vPos, vN, 1.0), vis > 0.001 ? vis * sunOnce(vPos + uSun * 0.12) : 0.0);
    float night = dusk(vis, dot(upAt(vPos), uSun));
    if (night > 0.02) vFill.rgb += uGlow * night * 1.5 * (lampAt(vPos, vec3(0.0)) + 0.02);
    vAir = nearAir(vPos, vis);
  #endif
    if (uMirror > 0.5) gl_Position = projectionMatrix * viewMatrix * vec4(mirrored(vPos), 1.0);
    else gl_Position = projectionMatrix * (modelViewMatrix * vec4(p, 1.0) + viewMatrix * vec4(push, 0.0));
  }
`;

// A card's cover at a pixel, for the multisampled edge: the mipmaps thin it out as it goes away, and this puts it back
const COVER = /* glsl */ `
  float coverAt(float a, vec2 uv) {
    float lod = max(0.0, 0.5 * log2(max(dot(dFdx(uv), dFdx(uv)), dot(dFdy(uv), dFdy(uv))) * 65536.0));
    a *= 1.0 + 0.22 * lod;
    return clamp((a - 0.45) / max(fwidth(a), 1e-3) + 0.5, 0.0, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  ${NEAR_LIGHT}
  ${MATERIAL}
  ${LAMPLIGHT}
  ${COVER}
  uniform mediump sampler2DArray uLeaves;
  flat varying int vKind;
  varying vec3 vPos;
  varying vec3 vN;
  varying vec2 vUv;
  varying vec4 vLook;
  varying vec3 vWood;
  #if TIER < 2
  varying vec4 vFill;
  varying vec4 vAir;
  #endif
  const vec3 LEAF[${LEAVES.length}] = vec3[${LEAVES.length}](${LEAVES.map((k) => vec((KINDS[k] || GREENS[k]).leaf)).join(', ')});
  const float SHEET[${LEAVES.length}] = float[${LEAVES.length}](${LEAVES.map((k) => f(SHEETS.indexOf(GREENS[k] ? GREENS[k].sheet : k))).join(', ')});
  // the flowers' colours, by a clump's own number
  vec3 petals(float own) {
    float k = floor(own * 6.0);
    return k < 1.0 ? vec3(0.62, 0.09, 0.07) : k < 2.0 ? vec3(0.66, 0.42, 0.05) : k < 3.0 ? vec3(0.62, 0.6, 0.55) : k < 4.0 ? vec3(0.34, 0.14, 0.45) : k < 5.0 ? vec3(0.62, 0.2, 0.34) : vec3(0.18, 0.22, 0.55);
  }
  void main() {
    vec3 v = normalize(uEye - vPos), n = normalize(vN), up = upAt(vPos), colour;
    float vis = vLook.w, open_ = vLook.x, cover = 1.0;
    if (vKind == ${WOOD}) {
      vec4 T = stuffAt(${MAT.bark}, vUv);
      vec3 albedo = T.rgb * vWood * 2.6;
  #if TIER < 2
      colour = albedo * (uSunLight * max(dot(n, uSun), 0.0) * vFill.w + vFill.rgb * open_ * (0.4 + 0.6 * T.a));
  #else
      vec4 R = reliefAt(${MAT.bark}, vUv);
      vec3 side = normalize(cross(up, n));
      n = normalize(n + side * R.x + up * R.y * 0.6);
      float sn = max(dot(n, uSun), 0.0), sun = vis > 0.001 && sn > 0.0 ? vis * nearSun(vPos, normalize(vN)) : 0.0;
      colour = albedo * (uSunLight * sn * sun + nearFill(vPos, n, open_ * R.a) + uGlow * dusk(vis, dot(up, uSun)) * 0.9 * (lampAt(vPos, n) + 0.02));
  #endif
    } else {
      vec4 t = texture(uLeaves, vec3(vUv, SHEET[vKind]));
      cover = coverAt(t.a, vUv) * smoothstep(0.35, 1.1, distance(uEye, vPos));   // what brushes the eye is not a wall before it
      if (cover < 0.02) discard;
      vec3 leaf = LEAF[vKind] * (t.r * 1.9) * (0.78 + 0.44 * vLook.y) * (0.82 + 0.36 * fract(vLook.z * 7.3));
      if (vKind == ${LEAVES.indexOf('bloom')}) leaf = t.g > 0.6 ? vec3(0.05, 0.095, 0.028) * t.r * 2.2 : t.g > 0.3 ? vec3(0.55, 0.42, 0.08) : petals(fract(vLook.z + 0.17 * vLook.y)) * t.r * 1.5;
      if (vKind == ${LEAVES.indexOf('blossom')}) { leaf = vec3(0.74, 0.6, 0.62) * (t.r * 1.75) * (0.86 + 0.28 * vLook.y) + vec3(0.05, 0.0, 0.015) * t.g; open_ = mix(open_, 1.0, 0.45); }   // petals: paler than they seem from the air, and thin
      if (vKind == ${LEAVES.indexOf('reed')} && t.b > 0.9) leaf = vec3(0.16, 0.095, 0.05) * (0.6 + t.r);
      float warm = (t.g - 0.45) * 0.5 + (fract(vLook.z * 3.7) - 0.5) * 0.45;
      leaf *= vec3(1.0 + 0.55 * warm, 1.0 + 0.08 * warm, 1.0 - 0.4 * warm);
      // light comes through a leaf, yellower than it went in; a leaf's own face shines a little
      float l = dot(n, uSun), ahead = max(dot(-v, uSun), 0.0);
  #if TIER < 2
      float sun = vFill.w;
  #else
      float sun = vis > 0.001 ? vis * mix(vKind == ${LEAVES.indexOf('blossom')} ? 0.4 : 0.1, 1.0, nearSun(vPos + uSun * 0.12, uSun)) : 0.0;   // no leaf's shadow on another is black: light goes about in a crown
  #endif
      float face = max(l, 0.0) * 0.8 + 0.2 * smoothstep(-0.5, 0.5, l), back = (0.32 * (1.0 - smoothstep(-0.8, 0.35, l)) + 0.85 * pow(ahead, 5.0)) * (1.0 - 0.7 * t.b);
      vec3 through = leaf * vec3(1.35, 1.25, 0.55);
      colour = uSunLight * sun * (leaf * face * (0.45 + 0.55 * open_) * 1.15 + through * back);
  #if TIER < 2
      colour += leaf * vFill.rgb * (open_ * open_ * 0.75 + 0.25 * open_) * 1.1;
  #else
      colour += leaf * nearFill(vPos, n, open_ * open_ * 0.75 + 0.25 * open_) * 1.1;
      float night = dusk(vis, dot(up, uSun));
      if (night > 0.02) colour += leaf * uGlow * night * 1.6 * (lampAt(vPos, vec3(0.0)) + 0.02) * (1.15 - 0.6 * open_);   // lamps stand under the crowns, and light them from below
      vec3 flat_ = normalize(cross(dFdx(vPos), dFdy(vPos)));
      if (sun > 0.0) colour += uSunLight * sun * min(glint(dot(flat_, v) < 0.0 ? -flat_ : flat_, v, 0.5, 0.04), 0.35) * 0.22 * (1.0 - t.b) * t.r;
  #endif
    }
  #if TIER < 2
    vec4 air = vAir;
  #else
    vec4 air = nearAir(vPos, vis);
  #endif
    gl_FragColor = vec4(colour * air.a + air.rgb, cover);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const CAST_VERTEX = /* glsl */ `
  attribute vec4 aLook;
  varying vec2 vUv;
  flat varying int vKind;
  ${PLACE}
  ${BREEZE}
  void main() {
    vec3 p = position, n = normal;
    place(p, n);
    vec4 w = modelMatrix * vec4(p, 1.0);
    w.xyz += breeze(w.xyz, aLook.w / 255.0 * (0.5 + 0.09 * aSize.y), aLook.z / 255.0 + aSize.w);
    vUv = uv;
    vKind = int(aLook.x + 0.5);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const CAST_FRAGMENT = /* glsl */ `
  uniform mediump sampler2DArray uLeaves;
  varying vec2 vUv;
  flat varying int vKind;
  void main() {
    if (vKind != ${WOOD} && texture(uLeaves, vec3(vUv, float(vKind))).a < 0.4) discard;   // only trees are among the casters, whose sheets come first
    gl_FragColor = vec4(1.0);
  }
`;

export class NearTrees {
  // q: the tier's (NEAR_TIERS): treesNear, treesMid: how far off each fineness goes, m; treeKinds: how many of each kind are grown
  constructor(parent, casters, uniforms, q, defines) {
    this.q = q;
    const size = q.leafSize, data = paintLeaves(size), leaves = new THREE.DataArrayTexture(data, size, size, SHEETS.length);
    Object.assign(leaves, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
    this.leaves = leaves;
    const all = { ...uniforms, uLeaves: { value: leaves } };
    this.material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { ...defines, MANY: 1 }, uniforms: all, side: THREE.DoubleSide, alphaToCoverage: true });
    this.cast = new THREE.ShaderMaterial({ vertexShader: CAST_VERTEX, fragmentShader: CAST_FRAGMENT, defines: { MANY: 1 }, uniforms: { ...all, uMirror: { value: 0 } }, side: THREE.DoubleSide, colorWrite: false });
    this.kinds = [];
    SPECIES.forEach((name, kind) => {
      for (let v = 0; v < q.treeKinds; v++) {
        const seed = 900 + kind * 37 + v * 11, near = meshGeometry(growTree(name, seed, 0)), mid = meshGeometry(growTree(name, seed, 1));
        const T = { kind, v, near: stand(parent, null, manyGeometry(near, q.mostNear), this.material), mid: stand(parent, null, manyGeometry(mid, q.mostMid), this.material), cast: new THREE.Mesh(manyGeometry(mid, q.mostCast), this.cast), castNear: new THREE.Mesh(manyGeometry(near, q.mostNear), this.cast) };
        for (const m of [T.near, T.mid, T.cast, T.castNear]) { m.frustumCulled = false; m.matrixAutoUpdate = false; m.name = `near.${name}`; }
        casters.add(T.cast, T.castNear);
        this.kinds.push(T);
      }
    });
    this.list = [];
    // the small green of the town and the water's edge: one shape to a kind, put wherever it grows
    this.clumps = {};
    for (const name of [...Object.keys(GREENS), 'ivyUp']) {
      const m = stand(parent, null, manyGeometry(meshGeometry(growClump(name)), q.mostClumps), this.material);
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.visible = false;
      m.name = `near.${name}`;
      this.clumps[name] = m;
    }
  }

  // lists: { ivy: [[x, y, z, turn, sx, sy, sz, own], ...], ... } in the frame
  green(lists, frame) {
    for (const [name, m] of Object.entries(this.clumps)) { m.matrix.copy(frame); m.matrixWorldNeedsUpdate = true; m.visible = putMany(m.geometry, lists[name] || []) > 0; }
  }

  // The trees near (s0, c0), the frame's own origin; frame: its matrix
  gather(place, s0, c0, frame) {
    const m = this.q.treesMid + 12, out = [0, 0, 0];
    this.list = place.treesNear(s0, c0, m).map((t) => { onFloor(t.s, t.c, Math.max(0, t.g) - 0.06, s0, c0, out); return { x: out[0], y: out[1], z: out[2], h: t.h, kind: t.kind, own: t.own }; });
    for (const T of this.kinds) for (const k of ['near', 'mid', 'cast', 'castNear']) { T[k].matrix.copy(frame); T[k].matrixWorldNeedsUpdate = true; }
  }

  // Which are drawn, and how finely: eye and ahead in the frame, cos: the picture's half-angle's cosine
  sort(eye, ahead, cos, shadowFar) {
    const { q } = this, lists = this.kinds.map(() => ({ near: [], mid: [], cast: [], castNear: [] })), v = q.treeKinds;
    for (const t of this.list) t.d = Math.hypot(t.x - eye[0], t.y + t.h * 0.5 - eye[1], t.z - eye[2]);
    this.list.sort((a, b) => (a.d - a.h * 0.8) - (b.d - b.h * 0.8));   // the nearest first: the slice of the picture close to draws no more than those
    for (const t of this.list) {
      const dx = t.x - eye[0], dy = t.y + t.h * 0.5 - eye[1], dz = t.z - eye[2], d = t.d;
      if (d > q.treesMid) continue;
      const L = lists[t.kind * v + Math.floor(t.own * 977) % v], put = [t.x, t.y, t.z, t.own * 6.283, t.h, t.h, t.h, t.own];
      const seen = d < t.h * 1.2 || dx * ahead[0] + dy * ahead[1] + dz * ahead[2] > d * cos - t.h * 0.8;
      if (seen) { const on = d < q.treesNear ? L.near : L.mid; put.d = d - t.h * 0.8; on.push(put); }
      if (d < shadowFar + t.h * 3) (d < q.treesNear * 0.6 && q.twinFar ? L.castNear : L.cast).push(put);
    }
    this.kinds.forEach((T, i) => { for (const k of ['near', 'mid', 'cast', 'castNear']) T[k].visible = putMany(T[k].geometry, lists[i][k]) > 0; for (const k of ['near', 'mid']) T[k].userData.d = lists[i][k].map((p) => p.d); });
  }
  // Of the trees put down, those that reach within `to` m of the eye, or all of them (0)
  share(to) { for (const T of this.kinds) for (const k of ['near', 'mid']) share(T[k], to); }

  dispose() {
    for (const T of this.kinds) for (const k of ['near', 'mid', 'cast', 'castNear']) { T[k].parent?.remove(T[k]); T[k].geometry.dispose(); }
    for (const m of Object.values(this.clumps)) { m.parent?.remove(m); m.geometry.dispose(); }
    this.material.dispose();
    this.cast.dispose();
    this.leaves.dispose();
  }
}
