// The trees near the eye: every one the plan has planted (ring-land-paint.js) within reach, drawn as a picture that
// faces the eye, taken from the sheet at the eye's own height over it (ring-tree-paint.js) and lit leaf by leaf by
// the Ring's Sun and lamps. Two triangles a tree and one draw for them all: the nearest are all drawn, further off
// ever fewer, and past `far` the woods are the ground shader's crowns alone. MIT.

import * as THREE from 'three';
import { CELL, STRIDE } from './ring-land-paint.js';
import { RF, ROUND } from './ring-land.js';
import { RING_LIGHT, RING_OUT } from './ring-light.js';
import { COLUMNS, REACH, paintTrees } from './ring-tree-paint.js';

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
    vShade = vec3(vis, dusk(vis, sunUp), 0.8 + 0.4 * fract(aTree.z * 7.3));
    vFill = fillLight(mid, up);
    vAir = airLight(mid, vis);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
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

export class Trees {
  // planted: ring-land-paint.js's plant(); q: the tier's (OPEN_TIERS): trees (how many at once), treeFar, treeSize
  constructor(light, planted, q, tier) {
    this.planted = planted;
    this.q = q;
    const P = paintTrees(q.treeSize);
    this.sheets = [sheet(P.colour, P.w, P.h, true, 1), sheet(P.facing, P.w, P.h, false, 1)];
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { TIER: Math.min(tier, 1) }, side: THREE.DoubleSide,
      uniforms: { ...light, uFar: { value: q.treeFar }, uTrees: { value: this.sheets[0] }, uLeaves: { value: this.sheets[1] } },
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
    this.last = null;
  }

  // eye: the Ring's frame, m; ahead: the way it looks (unit, the Ring's frame) and its half-angle's cosine, or null:
  // the cells of trees within reach and in sight, each thinned by its distance, the nearest first until the count is met.
  refresh(eye, ahead = null, cos = -1) {
    const l = this.last;
    if (l && Math.hypot(eye.x - l.x, eye.y - l.y, eye.z - l.z) < 6 && (!ahead || !l.ahead || ahead.dot(l.ahead) > 0.9993)) return;
    this.last = { x: eye.x, y: eye.y, z: eye.z, ahead: ahead ? ahead.clone() : null };
    const { planted: P, q } = this, far = q.treeFar, cells = P.from.length - 1, r = Math.hypot(eye.x, eye.z);
    let n = 0;
    if (r > RF - far && Math.abs(eye.y) < 470 + far) {
      const s = ((Math.atan2(eye.x, eye.z) * RF) % ROUND + ROUND) % ROUND, i0 = Math.floor(s / CELL), reach = Math.ceil(far / CELL) + 1;
      for (let k = 0; k <= 2 * reach && n < q.trees; k++) {
        const i = ((i0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2)) % cells + cells) % cells, a = ((i + 0.5) * CELL) / RF;
        const mx = RF * Math.sin(a) - eye.x, mz = RF * Math.cos(a) - eye.z, near = Math.max(0, Math.hypot(mx, mz) - CELL / 2);
        if (near > far) continue;
        // the share of the cell to draw: all of it near, thinner as it goes away
        const part = Math.min(1, Math.pow(Math.max(0, 1 - near / far), 1.3) * 1.9), from = P.from[i], to = from + Math.ceil((P.from[i + 1] - from) * part);
        for (let t = from; t < to && n < q.trees; t++) {
          const o = t * STRIDE, D = P.data, c = D[o + 1], x0 = D[o] / RF, R = RF - D[o + 2] + 0.25;
          const x = R * Math.sin(x0), z = R * Math.cos(x0), dx = x - eye.x, dy = c - eye.y, dz = z - eye.z, d = Math.hypot(dx, dy, dz);
          if (d > far * (0.55 + 0.45 * D[o + 5])) continue;
          if (ahead && d > 60 && dx * ahead.x + dy * ahead.y + dz * ahead.z < d * cos - 20) continue;
          this.foot.array[n * 3] = x; this.foot.array[n * 3 + 1] = c; this.foot.array[n * 3 + 2] = z;
          this.tree.array[n * 3] = D[o + 3]; this.tree.array[n * 3 + 1] = D[o + 4]; this.tree.array[n * 3 + 2] = D[o + 5];
          n++;
        }
      }
    }
    this.mesh.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    this.foot.needsUpdate = this.tree.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
    for (const t of this.sheets) t.dispose();
  }
}
