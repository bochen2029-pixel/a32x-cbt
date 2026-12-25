// What the effects drawn as volumes share. Each is a box or a cylinder round some glowing or misty air, and every pixel
// of it looks along its own ray through that air, adding up what it passes. Three things make that sit right in the
// picture: where the craft stands in the way (its depth, drawn on its own just before, a draw call paid only
// while an effect asks for it), where the floor does (a plane), and whether the eye is inside the volume. The
// noise in them is a small block of it made once, from a seed, that tiles in all three directions. MIT.

import * as THREE from 'three';
import { oneBone } from './craft-skin.js';
import { seeded } from './fx-math.js';

const SIDE = 32;
let block = null;

// A tiling block of smooth noise, SIDE texels a side: two octaves of a lattice of seeded numbers in its two channels,
// the coarse one and one four times finer.
export function noiseBlock() {
  if (block) return block;
  const out = new Uint8Array(SIDE ** 3 * 2);
  const octave = (cells, seed) => {
    const at = (x, y, z) => seeded((((z % cells) * cells + (y % cells)) * cells) + (x % cells), seed), k = cells / SIDE, s = (t) => t * t * (3 - 2 * t);
    return (x, y, z) => {
      const X = x * k, Y = y * k, Z = z * k, i = Math.floor(X), j = Math.floor(Y), l = Math.floor(Z), a = s(X - i), b = s(Y - j), c = s(Z - l);
      const row = (jj, ll) => at(i, jj, ll) * (1 - a) + at(i + 1, jj, ll) * a, plane = (ll) => row(j, ll) * (1 - b) + row(j + 1, ll) * b;
      return plane(l) * (1 - c) + plane(l + 1) * c;
    };
  };
  const coarse = octave(8, 1), fine = octave(16, 2);
  for (let z = 0, o = 0; z < SIDE; z++) for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++, o += 2) {
    out[o] = Math.round(255 * (0.7 * coarse(x, y, z) + 0.3 * fine(x, y, z)));
    out[o + 1] = Math.round(255 * fine(x, y, z));
  }
  block = new THREE.Data3DTexture(out, SIDE, SIDE, SIDE);
  block.format = THREE.RGFormat;
  block.type = THREE.UnsignedByteType;
  block.minFilter = block.magFilter = THREE.LinearFilter;
  block.wrapS = block.wrapT = block.wrapR = THREE.RepeatWrapping;
  block.unpackAlignment = 2;
  block.needsUpdate = true;
  return block;
}

// The craft's depth, alone, at the picture's own size (at half of it the volumes' edges step along the wings), for the
// volumes to stop at.
export class CraftDepth {
  constructor() {
    this.uniforms = { uCraftDepth: { value: null }, uCraftRange: { value: new THREE.Vector2(1, 400) }, uCraftOn: { value: 0 }, uPicture: { value: new THREE.Vector2(1, 1) }, uClear: { value: 0 } };   // uClear: from the seat, how far off the canopy is, m: what glows or hides begins outside it
    this.material = new THREE.MeshBasicMaterial({ colorWrite: false });
    this.material.onBeforeCompile = (shader) => { shader.vertexShader = oneBone(shader.vertexShader); };
    this.material.customProgramCacheKey = () => 'craft-depth';
    this.camera = new THREE.PerspectiveCamera();
    this.target = null;
  }

  draw(renderer, craft, camera, width, height) {
    const w = Math.max(1, width), h = Math.max(1, height), u = this.uniforms;
    if (!this.target || this.target.width !== w || this.target.height !== h) {
      this.target?.dispose();
      this.target = new THREE.WebGLRenderTarget(w, h, { depthBuffer: true, stencilBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      this.target.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
      this.target.depthTexture.minFilter = this.target.depthTexture.magFilter = THREE.NearestFilter;
      u.uCraftDepth.value = this.target.depthTexture;
    }
    const far = craft.group.position.length() + 60, c = this.camera;
    Object.assign(c, { fov: camera.fov, aspect: camera.aspect, near: far < 80 ? 0.15 : Math.max(0.5, far - 120), far });
    c.position.copy(camera.position);
    c.quaternion.copy(camera.quaternion);
    c.updateProjectionMatrix();
    c.updateMatrixWorld(true);
    u.uCraftRange.value.set(c.near, c.far);
    u.uPicture.value.set(width, height);
    u.uCraftOn.value = 1;
    craft.group.updateMatrixWorld(true);
    const mesh = craft.mesh, was = mesh.material, before = mesh.onBeforeRender, target = renderer.getRenderTarget(), shadows = renderer.shadowMap.autoUpdate;
    mesh.material = this.material;
    mesh.onBeforeRender = () => {};
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(mesh, c);
    renderer.setRenderTarget(target);
    renderer.shadowMap.autoUpdate = shadows;
    mesh.material = was;
    mesh.onBeforeRender = before;
  }

  dispose() {
    this.target?.dispose();
    this.target = null;
    this.material.dispose();
  }
}

// What a volume's fragment shader starts with: the ray in the volume's own metres (from vEye through vHere), how far
// it may go, a number for each pixel to break the steps' banding with, and the noise.
export const RAY = /* glsl */ `
  precision highp sampler3D;
  uniform sampler2D uCraftDepth;
  uniform vec2 uCraftRange, uPicture;
  uniform float uCraftOn, uClear;
  uniform sampler3D uNoise;
  uniform float uClock;         // the flight's, s
  varying vec3 vHere;           // the volume's surface, its own frame, m
  varying vec3 vView;           // the same in the camera's
  flat varying vec3 vEye;       // the eye in the volume's frame
  float sq(float x) { return x * x; }
  // Each pixel starts its steps a different part of one along, in an order that spreads over every 8 by 8 of them (Bayer's),
  // so that what is left of the banding is a fine even screen and not grain.
  float speck() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    int v = 0;
    for (int i = 0; i < 3; i++) { int x = (p.x >> i) & 1, y = (p.y >> i) & 1; v = v * 4 + ((x ^ y) * 2 + y); }
    return fract((float(v) + 0.5) / 64.0 + floor(uClock * 50.0) * 0.6180340);   // and another part each step of the flight, so that in motion the eye blends them
  }
  // How far along the ray the craft is, m; far off where it is not. vView's length is the way to vHere.
  float toCraft() {
    if (uCraftOn < 0.5) return 1e9;
    float z = texture2D(uCraftDepth, gl_FragCoord.xy / uPicture).r;
    if (z >= 1.0) return 1e9;
    float n = uCraftRange.x, f = uCraftRange.y, depth = n * f / (f - z * (f - n));
    return depth * length(vView) / max(-vView.z, 1e-4);
  }
  // How far along the ray a floor is, given as its up and the height of it along that (dot(up, p) = f.w).
  float toFloor(vec3 o, vec3 d, vec4 f) {
    float s = dot(f.xyz, d);
    if (s > -1e-5) return 1e9;
    float t = (f.w - dot(f.xyz, o)) / s;
    return t > 0.0 ? t : 1e9;
  }
`;
export const VOLUME_VERT = /* glsl */ `
  varying vec3 vHere;
  varying vec3 vView;
  flat varying vec3 vEye;
  void main() {
    vHere = position;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vView = mv.xyz;
    vEye = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    gl_Position = projectionMatrix * mv;
  }`;

// A volume: the same shader twice, for the eye outside it (its near faces, hidden by what is nearer) and inside it
// (its far faces, over everything, the shader stopping where the craft or the floor is).
export class Volume {
  constructor(geometry, { vertexShader = VOLUME_VERT, fragmentShader, uniforms, defines = {}, blending = THREE.AdditiveBlending, premultipliedAlpha = false, order = 3 }) {
    const make = (side, depthTest) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, defines, side, depthTest, depthWrite: false, transparent: true, blending, premultipliedAlpha });
    this.outside = make(THREE.FrontSide, true);
    this.inside = make(THREE.BackSide, false);
    this.uniforms = uniforms;
    this.mesh = new THREE.Mesh(geometry, this.outside);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    this.mesh.visible = false;
  }

  within(eyeInside) { this.mesh.material = eyeInside ? this.inside : this.outside; }

  dispose() {
    this.mesh.parent?.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.outside.dispose();
    this.inside.dispose();
  }
}
