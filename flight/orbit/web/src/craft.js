// The spaceplane on the screen. craft-shape.js says what shape it is and how it moves, craft-parts.js builds it,
// craft-skin.js paints it; here it becomes three.js: one skinned mesh for everything opaque, its bones filled in
// by hand from a pose, so that forty moving parts are one draw call; the glass; the lights' points; and the shade
// it casts on whatever floor is under it. How finely it is made is the tier's (quality.js). Built in its own frame:
// x forward, y up, z to the right wing; the gear's wheels touch where the core's contact points are. MIT.

import * as THREE from 'three';
import { buildCraft } from './craft-parts.js';
import { craftMaterial, glassMaterial } from './craft-skin.js';
import { BONES, MOUTH, REST, halfSpan, navLights, pose, trailing } from './craft-shape.js';
import { lightPoints, lightsMaterial } from './glow.js';

export { section } from './craft-shape.js';

const attribute = (list, n, Type = Float32Array) => new THREE.BufferAttribute(new Type(list), n);

function geometryOf(shape) {
  const g = new THREE.BufferGeometry(), n = shape.corners;
  g.setAttribute('position', attribute(shape.pos, 3));
  g.setAttribute('normal', attribute(shape.nor, 3));
  g.setAttribute('uv', attribute(shape.uv, 2));
  g.setAttribute('tone', attribute(shape.tone, 4));
  g.setAttribute('surf', attribute(shape.surf, 3));
  g.setAttribute('mark', attribute(shape.mark, 2));
  const index = new Uint8Array(4 * n), weight = new Uint8Array(4 * n);
  for (let i = 0; i < n; i++) { index[4 * i] = shape.bone[i]; weight[4 * i] = 255; }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4, true));
  g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(shape.idx) : new Uint16Array(shape.idx), 1));
  return g;
}

// A skeleton whose matrices are written straight in: the poses come whole from craft-shape.js, in the craft's own
// frame, so there is no tree of bones to walk.
function skeletonOf(count) {
  const skeleton = new THREE.Skeleton(Array.from({ length: count }, () => new THREE.Bone()), Array.from({ length: count }, () => new THREE.Matrix4()));
  skeleton.update = () => {};
  return skeleton;
}

// The craft seen from above as a map of distances to its outline, m, for the shade it casts: a texel is the
// distance inside (+) over SHADE, 0.5 at the edge.
const SHADE = 6, PLAN = { x0: -22, x1: 18, z: 12 };
function planTexture() {
  const w = 128, h = 80, out = new Uint8Array(w * h), edge = [];
  for (let x = 16; x >= -14.95; x -= 0.25) edge.push([x, halfSpan(x)]);
  edge.push([trailing(9), 9], [-15.35, 2.6], [MOUTH, 2.4], [MOUTH, 0]);
  const inside = (x, z) => (x > -14.95 ? z < halfSpan(x) : x > -15.4 ? z < 9 - (trailing(9) - x) * 14 : x > MOUTH && z < 2.4);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = PLAN.x0 + ((i + 0.5) / w) * (PLAN.x1 - PLAN.x0), z = Math.abs(((j + 0.5) / h) * 2 - 1) * PLAN.z;
    let d = 1e9;
    for (let k = 0; k < edge.length - 1; k++) {
      const [ax, az] = edge[k], [bx, bz] = edge[k + 1], dx = bx - ax, dz = bz - az;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
    out[j * w + i] = Math.round(255 * Math.min(1, Math.max(0, 0.5 + (inside(x, z) ? d : -d) / (2 * SHADE))));
  }
  const t = new THREE.DataTexture(out, w, h, THREE.RedFormat, THREE.UnsignedByteType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

// The shade on the floor: what the craft keeps the sky's light from, close under it, and the Sun's shadow, thrown
// to where the Sun puts it and softer the higher the craft is.
function shadeMaterial(plan) {
  return new THREE.ShaderMaterial({
    uniforms: { uSheet: { value: new THREE.Vector4(-25, -15, 21, 15) }, uPlan: { value: plan }, uSky: { value: 0 }, uSun: { value: 0 }, uThrow: { value: new THREE.Vector2() }, uSoft: { value: 0.3 }, uSquash: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform vec4 uSheet;   // the sheet, no bigger than the shade on it: x and z from, x and z to
      varying vec2 vAt;
      void main() { vAt = mix(uSheet.xy, uSheet.zw, position.xz + 0.5); gl_Position = projectionMatrix * modelViewMatrix * vec4(vAt.x, 0.0, vAt.y, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uPlan;
      uniform float uSky, uSun, uSoft, uSquash;
      uniform vec2 uThrow;
      varying vec2 vAt;
      float within(vec2 p) {
        p.y /= uSquash;
        vec2 t = vec2((p.x - ${PLAN.x0.toFixed(1)}) / ${(PLAN.x1 - PLAN.x0).toFixed(1)}, p.y / ${(2 * PLAN.z).toFixed(1)} + 0.5);
        vec2 off = max(max(-t, t - 1.0), 0.0) * vec2(${(PLAN.x1 - PLAN.x0).toFixed(1)}, ${(2 * PLAN.z).toFixed(1)});
        return (texture2D(uPlan, clamp(t, 0.004, 0.996)).r - 0.5) * ${(2 * SHADE).toFixed(1)} - length(off);
      }
      void main() {
        float sky = uSky * smoothstep(-3.4, 3.2, within(vAt));
        float sun = uSun * smoothstep(-uSoft, uSoft, within(vAt - uThrow));
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0 - (1.0 - sky) * (1.0 - sun));
        if (gl_FragColor.a < 0.003) discard;
      }`,
    // drawn over the field's painted layers, which pull themselves toward the eye by up to six (flight/web, airport.js)
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -16,
  });
}

const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);

export class Craft {
  constructor(quality = null) {
    this.group = new THREE.Group();
    this.shared = { uTime: { value: 0 }, uPixelRatio: { value: 1 }, uDaylight: { value: 1 } };   // fx.js turns the lamps up when it is dark
    this.envMap = null;
    this.state = { ...REST };
    this.plumes = [];   // the drive's plumes are fx.js's
    this.swivels = true;   // it has its own swivelling ducts, jets and probe: deck-view.js and dock-view.js need add none
    // light thrown on the craft from its own frame: place, size of the source, colour times power (W/sr-like, chosen
    // against the scene's Sun of 3.2); fx.js sets them each frame
    this.lamps = Array.from({ length: 6 }, () => ({ p: new THREE.Vector3(), size: 1, colour: new THREE.Vector3() }));
    this.flow = new THREE.Vector3(0, -1, 0);   // the way the entry's air comes from, the craft's frame
    this.setQuality(quality || { craft: { detail: 1 }, anisotropy: 8 });
  }

  setQuality(quality) {
    this.dispose();
    const q = quality.craft || quality;
    this.body = new THREE.Group();
    this.body.name = 'craft.body';
    this.group.add(this.body);
    const built = buildCraft(q.detail ?? 1);
    const skin = craftMaterial(q.detail ?? 1), glass = glassMaterial(skin.uniforms);
    this.uniforms = skin.uniforms;
    this.materials.push(skin.material, glass);
    this.textures.push(...skin.textures);

    const g = geometryOf(built.craft), mesh = new THREE.SkinnedMesh(g, skin.material);
    mesh.name = 'craft.skin';
    mesh.bindMode = THREE.DetachedBindMode;
    this.skeleton = skeletonOf(BONES.length);
    this.skeleton.computeBoneTexture();
    mesh.bind(this.skeleton, new THREE.Matrix4());
    mesh.frustumCulled = false;   // always in front of the camera, or drawn by nobody
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.onBeforeRender = (renderer, scene, camera) => this.carry(camera, mesh);
    this.mesh = mesh;

    const pg = geometryOf(built.glass);
    this.glass = new THREE.Mesh(pg, glass);
    this.glass.name = 'craft.glass';
    this.glass.renderOrder = 2;
    this.glass.frustumCulled = false;
    this.body.add(mesh, this.glass);
    this.owned.push(mesh, this.glass);

    // the shade under it; where the tier's shadow map is large enough for the ground too, the Sun's is the map's, and only the
    // sky's is drawn (main.js, setShadows)
    this.mapped = quality.shadowMap >= 2048;
    const plan = planTexture(), shade = shadeMaterial(plan);
    this.textures.push(plan);
    this.materials.push(shade);
    this.contact = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shade);
    this.contact.renderOrder = 1;
    this.contact.frustumCulled = false;
    this.contact.visible = false;
    this.group.add(this.contact);
    this.owned.push(this.contact);

    const lightM = lightsMaterial(this.shared);
    this.materials.push(lightM);
    this.navLights = lightPoints(navLights().map((l) => ({ ...l, size: 1.7, night: true })), lightM);
    this.group.add(this.navLights);
    this.owned.push(this.navLights);

    this.move(this.state);
    if (this.envMap) this.setEnvMap(this.envMap);
  }

  setEnvMap(texture, intensity = 1) {
    this.envMap = texture;
    for (const m of this.materials) {
      if (!m.isMeshStandardMaterial) continue;
      m.envMap = texture;
      m.envMapIntensity = intensity;
      m.needsUpdate = true;
    }
  }

  // Pose it: craft-shape.js's REST says what the keys are.
  move(state) {
    Object.assign(this.state, state);
    const out = this.skeleton.boneMatrices, all = pose(this.state);
    for (let k = 0; k < all.length; k++) {
      const m = all[k], o = 16 * k;   // rows to three.js's columns
      out[o] = m[0]; out[o + 1] = m[4]; out[o + 2] = m[8]; out[o + 3] = 0;
      out[o + 4] = m[1]; out[o + 5] = m[5]; out[o + 6] = m[9]; out[o + 7] = 0;
      out[o + 8] = m[2]; out[o + 9] = m[6]; out[o + 10] = m[10]; out[o + 11] = 0;
      out[o + 12] = m[3]; out[o + 13] = m[7]; out[o + 14] = m[11]; out[o + 15] = 1;
    }
    this.skeleton.boneTexture.needsUpdate = true;
  }

  // Carry what lights the craft from its own frame into the camera's, just before it is drawn: the camera may still
  // move after update (deck-view.js).
  carry(camera, mesh) {
    const u = this.uniforms, m = new THREE.Matrix4().multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld), v = new THREE.Vector3();
    this.lamps.forEach((l, i) => {
      v.copy(l.p).applyMatrix4(m);
      u.uLamp.value[i].set(v.x, v.y, v.z, l.size);
      u.uLampColour.value[i].copy(l.colour);
    });
    u.uFlow.value.copy(this.flow).transformDirection(m);
  }

  // The shade on a floor `height` m under the centre of mass, whose up and whose Sun are unit vectors in three.js
  // axes; sun: how much of the light there is the Sun's (0 in shadow).
  shade(up, height, sunDir, sun) {
    const c = this.contact, on = height < 60;
    c.visible = on;
    if (!on) return;
    const inv = this.group.quaternion.clone().invert(), g = V(up).normalize();
    const f = new THREE.Vector3(1, 0, 0).applyQuaternion(this.group.quaternion), level = Math.abs(f.dot(g));
    f.addScaledVector(g, -f.dot(g)).normalize();
    const side = new THREE.Vector3().crossVectors(f, g);
    const flat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f, g, side));
    c.quaternion.copy(inv).multiply(flat);
    c.position.copy(g.clone().multiplyScalar(-(height - 0.03)).applyQuaternion(inv));
    const u = c.material.uniforms, s = V(sunDir), high = s.dot(g);
    u.uSky.value = 0.62 * Math.pow(Math.max(0, 1 - (height - 2.9) / 24), 2) * (1 - 0.6 * level);
    u.uSun.value = this.mapped || high < 0.05 ? 0 : 0.72 * sun * Math.min(1, high * 5) * Math.max(0, 1 - height / 60);
    const k = -height / Math.max(high, 0.08);
    u.uThrow.value.set(s.dot(f) * k, s.dot(side) * k);
    u.uSoft.value = 0.12 + 0.02 * height;
    const t = u.uSun.value > 0 ? u.uThrow.value : { x: 0, y: 0 };
    u.uSheet.value.set(PLAN.x0 + Math.min(0, t.x) - 1.5, -13 + Math.min(0, t.y), PLAN.x1 + Math.max(0, t.x) + 1.5, 13 + Math.max(0, t.y));
    const across = new THREE.Vector3(0, 0, 1).applyQuaternion(this.group.quaternion);
    u.uSquash.value = Math.max(0.12, Math.sqrt(Math.max(0, 1 - across.dot(g) ** 2)));   // banked, a narrower shade
  }

  // rel: the centre of mass from the eye, three.js axes; fwd, up, right: the body's axes, three.js axes; s: the
  // core's readouts; t: seconds, for the blinking. ground: the local vertical and sun: the way to the Sun, three.js
  // axes (optional), for the shade on the Earth's own floor.
  update(rel, fwd, up, right, s, t, pixelRatio = null, ground = null, sun = null) {
    this.group.position.set(rel[0], rel[1], rel[2]);
    this.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(fwd), V(up), V(right)));
    if (ground) this.shade(ground, s.alt, sun || ground, sun ? 1 : 0);
    else this.contact.visible = false;
    this.shared.uTime.value = t;
    if (pixelRatio) this.shared.uPixelRatio.value = pixelRatio;
  }

  dispose() {
    for (const o of this.owned || []) { o.parent?.remove(o); o.geometry?.dispose(); }
    for (const m of this.materials || []) m.dispose();
    for (const t of this.textures || []) t.dispose();
    this.skeleton?.dispose();
    if (this.body) this.group.remove(this.body);
    this.owned = [];
    this.materials = [];
    this.textures = [];
  }
}
