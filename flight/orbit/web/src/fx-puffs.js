// Smoke, dust and spray: soft puffs, a few hundred at most, each born once at a place and a time with a way to go, and
// from then on worked out by the graphics card alone from its age: it slows as the air takes it, swells, thins and is
// gone. They keep to a frame of their own (the Earth's, or the turning Ring's), so what the craft leaves behind stays
// where it was left. Which puff goes where is the caller's, from seeds; nothing here is random. MIT.

import * as THREE from 'three';
import { noiseBlock } from './fx-volume.js';

const VERT = /* glsl */ `
  attribute vec4 aBorn;    // where, m from the anchor, and when, s
  attribute vec4 aGo;      // m/s, and the share of its speed it loses in a second
  attribute vec4 aSwell;   // its size at birth and how it grows (m, m a root second), its life, s, its climb, m/s
  attribute vec4 aTint;    // colour, and how much it hides
  uniform float uNow;
  uniform vec3 uUp;        // the floor's up and the floor's height along it, the picture's axes from the eye
  uniform float uFloorAt;
  varying vec2 vQuad;
  varying vec4 vTint;
  varying vec3 vSeed;
  varying float vHeight;
  varying float vSize;
  void main() {
    float age = uNow - aBorn.w, f = age / aSwell.z;
    if (age < 0.0 || f >= 1.0 || aSwell.z <= 0.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
    vec3 way = aGo.xyz * (1.0 - exp(-aGo.w * age)) / max(aGo.w, 1e-3);
    float size = aSwell.x + aSwell.y * sqrt(age), turn = fract(aBorn.w * 7.31 + aBorn.x) * 6.2832 + age * (fract(aBorn.w * 3.7) - 0.5) * 0.8;
    vec3 at = (modelMatrix * vec4(aBorn.xyz + way, 1.0)).xyz + uUp * aSwell.w * age;
    vec2 c = vec2(position.x * cos(turn) - position.y * sin(turn), position.x * sin(turn) + position.y * cos(turn));
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec3 corner = at + (right * position.x + up * position.y) * size;
    vQuad = position.xy;
    vSeed = vec3(c * 0.22 + fract(aBorn.xy * 0.37), fract(aBorn.w * 1.13) + age * 0.05);
    vTint = vec4(aTint.rgb, aTint.a * smoothstep(0.0, 0.07, f) * pow(1.0 - f, 1.35));
    vHeight = dot(corner, uUp) - uFloorAt;
    vSize = size;
    gl_Position = projectionMatrix * viewMatrix * vec4(corner, 1.0);
  }`;
const FRAG = /* glsl */ `
  precision highp sampler3D;
  uniform sampler3D uNoise;
  uniform vec3 uSun;        // the way to it, the camera's axes
  uniform vec3 uSunLight, uSkyLight;
  varying vec2 vQuad;
  varying vec4 vTint;
  varying vec3 vSeed;
  varying float vHeight;
  varying float vSize;
  void main() {
    float r = length(vQuad);
    if (r > 1.0) discard;
    #ifdef PLAIN
      vec2 n = vec2(0.10 * sin(vQuad.x * 7.0 + vSeed.x * 40.0) * sin(vQuad.y * 6.0 + vSeed.y * 40.0), 0.0);
    #else
      vec2 n = texture(uNoise, vSeed).rg - 0.5;
    #endif
    float thick = (1.0 - smoothstep(0.12, 1.0, r + n.x * 0.85 + n.y * 0.35)) * smoothstep(0.0, 0.8 * vSize, vHeight + 0.12 * vSize);   // it lies on the floor, and is not cut by it
    float a = vTint.a * thick;
    if (a < 0.004) discard;
    vec3 round_ = vec3(vQuad, sqrt(1.0 - r * r) * 0.8 + n.x);   // lit as a ball is, softly, light coming through it
    float lit = 0.40 + 0.60 * clamp(dot(normalize(round_), uSun) * 0.6 + 0.4, 0.0, 1.0);
    gl_FragColor = vec4(vTint.rgb * (uSunLight * lit + uSkyLight), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export class Puffs {
  constructor(most = 256, plain = false) {
    this.most = most;
    this.next = 0;
    this.last = -1e9;      // when the youngest was born, and
    this.ends = -1e9;      // when the last of them will be gone
    this.anchor = [0, 0, 0];
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.data = ['aBorn', 'aGo', 'aSwell', 'aTint'].map((name) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(4 * most), 4).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    });
    this.uniforms = {
      uNow: { value: 0 }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uFloorAt: { value: -1e6 }, uNoise: { value: noiseBlock() },
      uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunLight: { value: new THREE.Vector3(1, 1, 1) }, uSkyLight: { value: new THREE.Vector3(0.3, 0.3, 0.3) },
    };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, defines: plain ? { PLAIN: 1 } : {}, transparent: true, depthWrite: false }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.visible = false;
  }

  // One puff: p, its place in the frame the pool keeps (metres; the anchor is taken off), v its speed there.
  add(t, p, v, { drag = 1, size = 1, grow = 1, life = 3, rise = 0, tint = [0.8, 0.8, 0.8], hide = 0.4 }) {
    const i = this.next, a = this.anchor, [born, go, swell, colour] = this.data;
    this.next = (i + 1) % this.most;
    born.setXYZW(i, p[0] - a[0], p[1] - a[1], p[2] - a[2], t - this.epoch(t));
    go.setXYZW(i, v[0], v[1], v[2], drag);
    swell.setXYZW(i, size, grow, life, rise);
    colour.setXYZW(i, tint[0], tint[1], tint[2], hide);
    for (const d of this.data) d.needsUpdate = true;
    this.last = t;
    this.ends = Math.max(this.ends, t + life);
  }

  // Times go to the card as seconds from a round one near by, so that a float holds them to a millisecond.
  epoch(t) {
    if (this.from === undefined || Math.abs(t - this.from) > 900) { this.from = t; this.clear(); }
    return this.from;
  }

  clear() {
    for (let i = 0; i < this.most; i++) this.data[2].setZ(i, 0);
    this.data[2].needsUpdate = true;
    this.ends = -1e9;
  }

  // Move the anchor (it is put near the craft, so that places near it are told apart by a float), carrying what lives.
  hold(anchor) {
    const d = [0, 1, 2].map((k) => anchor[k] - this.anchor[k]), born = this.data[0];
    for (let i = 0; i < this.most; i++) born.setXYZ(i, born.getX(i) - d[0], born.getY(i) - d[1], born.getZ(i) - d[2]);
    born.needsUpdate = true;
    this.anchor = [...anchor];
  }

  update(t, { up, floorAt, sun, sunLight, skyLight }) {
    if (t < this.last - 1) { this.clear(); this.last = t; }   // the flight started again
    this.mesh.visible = t < this.ends;
    if (!this.mesh.visible) return;
    const u = this.uniforms;
    u.uNow.value = t - this.epoch(t);
    u.uUp.value.set(...up);
    u.uFloorAt.value = floorAt;
    u.uSun.value.copy(sun);
    u.uSunLight.value.set(...sunLight);
    u.uSkyLight.value.set(...skyLight);
  }

  dispose() { this.mesh.parent?.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
