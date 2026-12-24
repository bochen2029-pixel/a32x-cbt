// The people, the birds and the boats that move, drawn near the walker: a few shapes, each drawn as many times as there are
// of them about (ground-folk.js), their limbs moved by the GPU from where each is in their stride. MIT.

import * as THREE from 'three';
import { POSE, person } from './folk-shape.js';
import { birds, ferries, sitters, standers, walkers } from './ground-folk.js';
import { NEAR_LIGHT, RING_LIGHT } from './ground-light.js';
import { LAMPLIGHT, onFloor } from './ground-land.js';
import { PLACE, manyGeometry, meshGeometry, putMany, share, stand } from './ground-mesh.js';
import { EDGE, along } from './ground-plan.js';
import { SHAPES } from './ground-street.js';

const f = (x) => { const t = Number(x).toFixed(6).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };

// aSize: a person's scale, where they are in their stride (rad), their pace (0 stands, under 0 sits), their own number. The pose itself
// is folk-shape.js's.
const NEAR_MOST = 14;   // of each kind, drawn whole
const VERTEX = /* glsl */ `
  attribute vec4 aLook;
  attribute vec4 aTint;
  varying vec3 vPos;
  varying vec3 vN;
  varying vec4 vWear;          // which of their colours this is; their own number; the Sun's reach over the walls; how open
  varying vec2 vUv;
  ${RING_LIGHT}
  ${PLACE}
  attribute float aBone;
  ${POSE}
  uniform float uWhen;         // the flight's clock, s
  void main() {
    vec3 p = position, n = normal;
    float held = fract(aSize.w * 17.3);   // of those who stand, some have something in a hand, up before them
    pose(p, n, aBone, aSize.y, aSize.z, aSize.z == 0.0 && held < 0.38 ? 0.52 + held : 0.0, uWhen, floor(4.0 * fract(aSize.w * 71.0)));
    float c = cos(aPut.w), s = sin(aPut.w), t = asin(clamp(aPut.x / 5000.0, -1.0, 1.0)), ct = cos(t), st = sin(t);
    p *= aSize.x;
    p = vec3(p.x * c - p.z * s, p.y, p.z * c + p.x * s);
    n = vec3(n.x * c - n.z * s, n.y, n.z * c + n.x * s);
    p = vec3(p.x * ct - p.y * st, p.x * st + p.y * ct, p.z) + aPut.xyz;
    n = vec3(n.x * ct - n.y * st, n.x * st + n.y * ct, n.z);
    vPos = (modelMatrix * vec4(p, 1.0)).xyz;
    vN = mat3(modelMatrix) * n;
    vUv = uv;
    vWear = vec4(floor(aTint.a * 10.2 + 0.5), aSize.w, sunReach(vPos, EDGE), aLook.y / 255.0);
    gl_Position = uMirror > 0.5 ? projectionMatrix * viewMatrix * vec4(mirrored(vPos), 1.0) : projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const FRAGMENT = /* glsl */ `
  ${NEAR_LIGHT}
  ${LAMPLIGHT}
  varying vec3 vPos;
  varying vec3 vN;
  varying vec4 vWear;
  varying vec2 vUv;
  // the colours people wear here, washed and faded: linen, madder, woad, weld, walnut, moss, white, sea, heather; each its own shade
  vec3 dye(float k) {
    float own = fract(k * 7.7);
    k = fract(k) * 11.0;
    vec3 c = k < 2.0 ? vec3(0.44, 0.4, 0.33) : k < 3.0 ? vec3(0.3, 0.085, 0.06) : k < 4.5 ? vec3(0.06, 0.095, 0.16) : k < 5.3 ? vec3(0.33, 0.235, 0.085) : k < 6.6 ? vec3(0.125, 0.085, 0.06)
      : k < 7.7 ? vec3(0.1, 0.125, 0.07) : k < 9.0 ? vec3(0.53, 0.5, 0.45) : k < 10.0 ? vec3(0.085, 0.155, 0.165) : vec3(0.225, 0.14, 0.17);
    return mix(c, vec3(dot(c, vec3(0.3333))), 0.3 * own) * (0.75 + 0.5 * fract(own * 5.3));
  }
  float folds(vec2 q) { return vnoise(vec2(q.x * 15.0 + vWear.y * 40.0, q.y * 5.0)) * 0.62 + vnoise(vec2(q.x * 36.0, q.y * 13.0 + vWear.y * 20.0)) * 0.38; }
  // A surface whose height is h m over the one it is drawn on, by how that changes from pixel to pixel
  vec3 bumped(vec3 n, float h) {
    vec3 px = dFdx(vPos), py = dFdy(vPos), a = cross(py, n), b = cross(n, px);
    float d = dot(px, a);
    return normalize(abs(d) * n - sign(d) * (dFdx(h) * a + dFdy(h) * b));
  }
  // A face, q m across from the nose and up from the ground: what is on skin, close to and from across a street
  float spot(vec2 q, vec2 size) { q /= size; return exp(-dot(q, q)); }
  float inEdge(float d, float px) { return 1.0 - smoothstep(-px, px, d); }        // 1 inside an edge, d m past it, softened by a pixel
  float line(float d, float half_, float px) { return 1.0 - smoothstep(0.35 * half_, half_ + px, abs(d)); }
  vec3 face(vec3 skin, vec2 q, float own) {
    float px = max(length(fwidth(q)), 1e-4), x = abs(q.x);
    vec3 c = skin;
    c *= 1.0 - 0.42 * spot(vec2(x - 0.0315, q.y - 1.614), vec2(0.0165, 0.0125));                                  // the sockets
    c = mix(c, c * vec3(1.1, 0.74, 0.7), 0.4 * spot(vec2(x - 0.043, q.y - 1.572), vec2(0.018)));                       // the cheeks
    vec2 e = vec2(x - 0.0315, q.y - 1.6105);
    float lid = 0.0058 * (1.0 - e.x * e.x / 0.000215);
    vec3 eye = mix(vec3(0.5, 0.47, 0.44), mix(vec3(0.045, 0.024, 0.014), vec3(0.07, 0.12, 0.16), step(0.82, fract(own * 91.0))), inEdge(length(e) - 0.0056, px));
    c = mix(c, eye * (e.y > 0.0025 ? 0.6 : 1.0), inEdge(abs(e.y) - lid, px));
    c = mix(c, vec3(0.022, 0.014, 0.01), 0.85 * line(e.y - lid, 0.0013, px) * inEdge(abs(e.x) - 0.0155, 0.001));             // the lashes
    float brow = q.y - 1.6325 - 0.0045 * sin((x - 0.012) * 70.0);
    c = mix(c, mix(vec3(0.02, 0.013, 0.01), c, 0.25), 0.9 * line(brow, 0.003, px) * smoothstep(0.0125, 0.0175, x) * inEdge(x - 0.0495, 0.0035));
    float m = q.y - 1.5445 + 0.6 * q.x * q.x / 0.023, wide = 1.0 - q.x * q.x / 0.00053;
    c = mix(c, c * vec3(1.0, 0.56, 0.54), 0.72 * inEdge(abs(m + 0.0006) - 0.0066 * max(wide, 0.0), px));                         // the lips, and the line between them
    c = mix(c, vec3(0.05, 0.02, 0.016), 0.7 * line(m - 0.0006, 0.001, px) * smoothstep(0.0, 0.25, wide) / (1.0 + px * 500.0));
    c *= 1.0 - 0.6 * inEdge(length(vec2(x - 0.0062, (q.y - 1.5595) * 1.5)) - 0.0022, 0.001 + px);                               // the nostrils
    return c;
  }
  void main() {
    vec3 n = normalize(gl_FrontFacing ? vN : -vN), v = normalize(uEye - vPos), up = upAt(vPos), albedo;
    float w = vWear.x, own = vWear.y, vis = vWear.z, soft = 0.0, gloss = 0.0, px = length(fwidth(vUv));
    vec3 skin = mix(vec3(0.5, 0.31, 0.215), vec3(0.085, 0.046, 0.03), pow(fract(own * 5.7), 1.3));
    if (w < 1.5) { albedo = skin; soft = 0.22; }
    else if (w < 2.5) albedo = dye(own * 13.0);
    else if (w < 3.5) albedo = dye(own * 29.0 + 0.4) * 0.62;
    else if (w < 4.5) {
      float strand = vnoise(vec2(vUv.x * 520.0, vUv.y * 22.0 + own * 9.0));
      albedo = mix(vec3(0.02, 0.014, 0.01), vec3(0.3, 0.19, 0.09), pow(fract(own * 11.3), 2.5)) * (0.6 + 0.8 * mix(0.5, strand, 1.0 - smoothstep(0.002, 0.006, px)));
      gloss = 0.018;
    } else if (w < 5.5) { albedo = mix(vec3(0.05, 0.035, 0.025), vec3(0.42, 0.4, 0.37), step(0.7, fract(own * 23.0))); gloss = 0.03; }
    else if (w < 6.5) { albedo = face(skin, vUv, own); soft = 0.22; gloss = 0.012; }
    else albedo = mix(vec3(0.16, 0.1, 0.05), vec3(0.09, 0.12, 0.13), step(0.5, fract(own * 37.0)));
    float cloth = (w > 1.5 && w < 3.5) || w > 6.5 ? 1.0 - smoothstep(0.008, 0.03, px) : 0.0;
    if (cloth > 0.0) {   // cloth hangs in folds, lit and shaded, and darker down in them
      float fold = folds(vUv);
      n = bumped(n, 0.012 * cloth * fold);
      albedo *= mix(1.0, 0.7 + 0.6 * fold, cloth);
    } else if (w < 1.5) albedo = mix(albedo, albedo * vec3(1.12, 0.82, 0.78), 0.5 * vnoise(vUv * 30.0));
    float facing = dot(n, uSun), sn = max((facing + soft) / (1.0 + soft), 0.0), sun = vis > 0.001 && sn > 0.0 ? vis * nearSun(vPos, facing > 0.0 ? n : -n) : 0.0;
    vec3 turn = soft > 0.0 ? mix(vec3(1.0, 0.5, 0.36), vec3(1.0), smoothstep(-0.05, 0.4, facing)) : vec3(1.0);   // light goes a little way round in skin, and comes back red
    vec3 light = uSunLight * sn * sun * turn + nearFill(vPos, n, vWear.w) + uGlow * dusk(vis, dot(up, uSun)) * 1.25 * (lampAt(vPos, n) + 0.03);
    vec3 shine = uSunLight * sun * gloss * pow(max(dot(n, normalize(v + uSun)), 0.0), 34.0) * 6.0;
    vec4 air = nearAir(vPos, vis);
    gl_FragColor = vec4((albedo * light + shine) * air.a + air.rgb, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// The dark where feet meet the ground, whatever the light: a soft patch under each person
const FEET = /* glsl */ `
  attribute vec4 aPut;
  attribute vec4 aSize;
  varying vec2 vQ;
  void main() {
    float c = cos(aPut.w), s = sin(aPut.w), t = asin(clamp(aPut.x / 5000.0, -1.0, 1.0));
    vec2 q = position.xz * vec2(0.42 + 0.16 * clamp(aSize.z, 0.0, 1.6), 0.3) * aSize.x * step(-0.5, aSize.z);
    vQ = position.xz;
    q = vec2(q.x * c - q.y * s, q.y * c + q.x * s);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vec3(q.x, q.x * t + 0.02, q.y) + aPut.xyz, 1.0);
  }
`;
const FEET_FRAGMENT = 'varying vec2 vQ; void main() { float d = max(1.0 - dot(vQ, vQ), 0.0); gl_FragColor = vec4(0.0, 0.0, 0.0, 0.5 * d * d); }';

// A bird: two triangles a wing and a body, its wings beaten by its own clock (aSize.y)
const BIRD = /* glsl */ `
  varying vec3 vPos;
  varying float vVis;
  ${RING_LIGHT}
  ${PLACE}
  void main() {
    vec3 p = position;
    float beat = sin(aSize.y), a = abs(p.z);
    p.y += a * a * 1.2 * beat + a * 0.25;
    p.x -= a * 0.25 * (0.6 + 0.4 * beat);

    float c = cos(aPut.w), s = sin(aPut.w), lean = aSize.z;
    p = vec3(p.x, p.y + p.z * lean, p.z) * aSize.x;
    p = vec3(p.x * c - p.z * s, p.y, p.z * c + p.x * s) + aPut.xyz;
    vPos = (modelMatrix * vec4(p, 1.0)).xyz;
    vVis = sunReach(vPos, EDGE);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const BIRD_FRAGMENT = /* glsl */ `
  ${RING_LIGHT}
  varying vec3 vPos;
  varying float vVis;
  void main() {
    vec3 up = upAt(vPos);
    gl_FragColor = vec4(vec3(0.55, 0.54, 0.5) * (uSunLight * vVis * (0.35 + 0.65 * max(dot(up, uSun), 0.0)) + fillLight(vPos, up) * 1.5), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const shapeOf = (kind, fine) => { const { kit, bones } = person(kind, fine), one = meshGeometry(kit); one.setAttribute('aBone', new THREE.Float32BufferAttribute(bones, 1)); return one; };

export class NearLife {
  constructor(parent, casters, uniforms, mats, q, defines) {
    Object.assign(this, { parent, casters, q, seats: [], when: { value: 0 } });
    this.material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, defines: { ...defines, MANY: 1 }, uniforms: { ...uniforms, uWhen: this.when }, side: THREE.DoubleSide });
    this.cast = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }', defines: { MANY: 1 }, uniforms: { ...uniforms, uMirror: { value: 0 }, uWhen: this.when }, side: THREE.DoubleSide, colorWrite: false });
    this.figures = [1, q.folkFine].flatMap((fine, far) => [0, 1, 2].map((kind) => {   // whole for those near by, and of fewer pieces for the rest
      const m = stand(parent, casters, manyGeometry(shapeOf(kind, fine), far ? q.folk : NEAR_MOST), this.material, this.cast);
      m.name = 'near.folk';
      return m;
    }));
    const flat_ = new THREE.BufferGeometry();
    flat_.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1], 3));
    flat_.setIndex([0, 1, 2, 0, 2, 3]);
    this.feetMaterial = new THREE.ShaderMaterial({ vertexShader: FEET, fragmentShader: FEET_FRAGMENT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
    this.feet = stand(parent, null, manyGeometry(flat_, 3 * (q.folk + NEAR_MOST) + 1), this.feetMaterial);
    this.feet.name = 'near.feet';
    // the walker's own shadow, and nothing else of them: a figure among the casters alone
    this.self = new THREE.Mesh(this.selfGeometry(), this.cast);
    casters.add(this.self);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0.16, 0, 0, -0.14, 0, 0.03, -0.14, 0, -0.03, 0.05, 0, 0.02, 0, 0, 0.45, -0.09, 0, 0.02, 0.05, 0, -0.02, -0.09, 0, -0.02, 0, 0, -0.45], 3));
    g.setIndex([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    this.birdMaterial = new THREE.ShaderMaterial({ vertexShader: BIRD, fragmentShader: BIRD_FRAGMENT, defines: { ...defines, MANY: 1 }, uniforms: { ...uniforms }, side: THREE.DoubleSide });
    this.birds = stand(parent, null, manyGeometry(g, 160), this.birdMaterial);
    this.birds.name = 'near.birds';
    this.boats = stand(parent, casters, manyGeometry(SHAPES.barge(), 8), mats.many, mats.castMany);
    this.boats.name = 'near.ferries';
    for (const m of [...this.figures, this.self, this.feet, this.birds, this.boats]) { m.frustumCulled = false; m.matrixAutoUpdate = false; if (m.userData.twin) m.userData.twin.frustumCulled = false; }
  }
  selfGeometry() { return manyGeometry(shapeOf(0, 1), 1); }

  // Those who sit are asked after only when the things about are
  settle(things) { this.seats = things && things.furniture ? sitters(things.furniture) : []; }

  // Everyone where they are at t; frame: the one about (s, c); me: { s, c, h, turn, speed, step }: the walker
  move(place, frame, s, c, t, me) {
    const p = [0, 0, 0], lists = [[], [], []], put = (w) => { const y = Math.max(0, place.groundAt(w.s, w.c)); onFloor(w.s, w.c, y, s, c, p); lists[w.kind].push([p[0], p[1], p[2], w.turn, w.scale, w.phase % 6.28319, w.pace, w.own]); };
    for (const w of walkers(place, s, c, this.q.folkFar, t, this.q.folk)) if (!bridgeAt(place, w)) put(w);
    for (const w of standers(place, s, c, this.q.folkFar, this.q.folk)) put(w);
    for (const w of this.seats) if (Math.abs(along(w.s, s)) < this.q.folkFar && Math.abs(w.c - c) < this.q.folkFar) put(w);
    onFloor(me.s, me.c, me.h, s, c, p);
    for (const list of lists) { for (const q of list) q.d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) - 2; list.sort((a, b) => a.d - b.d); }
    this.when.value = t % 3600;
    this.figures.forEach((m, i) => {   // the three kinds near by, and the three beyond
      const all = lists[i % 3], split = Math.min(NEAR_MOST, all.filter((q) => q.d + 2 < this.q.folkNear).length), some = i < 3 ? all.slice(0, split) : all.slice(split);
      m.visible = putMany(m.geometry, some) > 0;
      m.userData.d = some.map((q) => q.d);
      this.frame(m, frame);
    });
    putMany(this.self.geometry, [[p[0], p[1], p[2], me.turn, 1.06, me.step, me.speed, 0.3]]);
    this.frame(this.self, frame);
    putMany(this.feet.geometry, [[p[0], p[1], p[2], me.turn, 1.06, 0, me.speed, 0], ...lists.flat()]);
    this.frame(this.feet, frame);
    const flock = birds(s, c, this.q.folkFar * 1.6, t).map((b) => { onFloor(b.s, b.c, b.h, s, c, p); return [p[0], p[1], p[2], b.turn, 1, b.phase, b.bank, 0]; });
    this.birds.visible = putMany(this.birds.geometry, flock) > 0;
    this.frame(this.birds, frame);
    const plying = ferries(place, s, this.q.folkFar * 1.4, t).map((b) => { onFloor(b.s, b.c, b.h + 0.015 * Math.sin(t * 1.1 + b.own * 9), s, c, p); return [p[0], p[1], p[2], b.turn, 1, 1, 1, b.own]; });
    this.boats.visible = putMany(this.boats.geometry, plying) > 0;
    this.frame(this.boats, frame);
  }
  share(to) { for (const m of this.figures) share(m, to); }   // of the people, those within `to` m, or all of them (0)
  frame(m, frame) { m.matrix.copy(frame); m.matrixWorldNeedsUpdate = true; const twin = m.userData.twin; if (twin) { twin.matrix.copy(frame); twin.matrixWorldNeedsUpdate = true; twin.visible = m.visible; } }

  dispose() {
    for (const m of [...this.figures, this.feet, this.birds, this.boats]) { this.parent.remove(m); if (m.userData.twin) this.casters.remove(m.userData.twin); m.geometry.dispose(); }
    this.casters.remove(this.self);
    this.self.geometry.dispose();
    for (const m of [this.material, this.cast, this.feetMaterial, this.birdMaterial]) m.dispose();
  }
}
// Over the water there is only a bridge to be on: whoever is out over it, and not on one, is left out
function bridgeAt(place, w) { return place.wetAt(w.s, w.c) > -0.3 && !(w.on = false); }
export { f };
