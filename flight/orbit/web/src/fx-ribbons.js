// What the craft leaves in the sky behind it: its trail in cold air, the threads of water off its wing tips, the glow an
// entry leaves. Each is a strand, a line of points in the air with a width, a colour and a thickness at each, drawn as
// a band that always faces the eye. All the strands are one mesh, one draw call: a strand of mist hides what is behind
// it and one of light adds to it, which one blending does for both (colour already weighed by how much it hides). MIT.

import * as THREE from 'three';
import { noiseBlock } from './fx-volume.js';

const VERT = /* glsl */ `
  attribute vec4 aWay;      // the strand's direction there, and which side of it this corner is (-1, 1)
  attribute vec4 aTint;
  attribute vec4 aMake;     // half its width, m; how far along it, m; 1 light, 0 mist; how ragged
  varying vec4 vTint;
  varying vec4 vMake;
  varying float vAcross;
  void main() {
    vec3 at = position, side = cross(aWay.xyz, at);
    float n = length(side);
    side = n > 1e-4 * length(at) ? side / n : vec3(0.0, 1.0, 0.0);
    at += side * aWay.w * aMake.x;
    vTint = aTint;
    vMake = aMake;
    vAcross = aWay.w;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
  }`;
const FRAG = /* glsl */ `
  precision highp sampler3D;
  uniform sampler3D uNoise;
  uniform float uClock;
  varying vec4 vTint;
  varying vec4 vMake;
  varying float vAcross;
  void main() {
    vec2 n = texture(uNoise, vec3(vMake.y / (vMake.x * 10.0 + 14.0), vAcross * 0.17 + 0.3, vMake.y * 0.0007 + 0.4)).rg - 0.5;
    float r = abs(vAcross + vMake.w * n.x * 0.9) * (1.0 + vMake.w * n.y * 1.2);
    float a = vTint.a * max(0.0, exp(-r * r * 4.5) - 0.011) * (1.0 + vMake.w * n.x * 1.4) * (1.0 - smoothstep(0.8, 1.0, abs(vAcross)));
    gl_FragColor = vec4(vTint.rgb * a, a * (1.0 - vMake.z));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export class Ribbons {
  constructor(most = 1600) {
    this.most = most;
    const g = new THREE.BufferGeometry(), make = (n) => new THREE.BufferAttribute(new Float32Array(2 * most * n), n).setUsage(THREE.DynamicDrawUsage);
    this.at = make(3); this.way = make(4); this.tint = make(4); this.make = make(4);
    g.setAttribute('position', this.at);
    g.setAttribute('aWay', this.way);
    g.setAttribute('aTint', this.tint);
    g.setAttribute('aMake', this.make);
    this.index = new THREE.BufferAttribute(new Uint16Array(6 * most), 1).setUsage(THREE.DynamicDrawUsage);
    g.setIndex(this.index);
    this.uniforms = { uNoise: { value: noiseBlock() }, uClock: { value: 0 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
    this.begin();
  }

  begin() { this.n = 0; this.k = 0; }

  // One strand: points from its young end to its old, [{ p: from the eye, three.js axes, wide: half its width, tint:
  // [r, g, b], a, along }]; light: 1 adds, 0 hides; ragged: 0 a clean thread, 1 a cloud.
  strand(points, { light = 0, ragged = 1 } = {}) {
    const m = Math.min(points.length, this.most - this.n);
    if (m < 2) return;
    for (let i = 0; i < m; i++) {
      const q = points[i], a = points[Math.max(0, i - 1)].p, b = points[Math.min(m - 1, i + 1)].p, o = 2 * (this.n + i);
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1;
      for (let s = 0; s < 2; s++) {
        this.at.setXYZ(o + s, q.p[0], q.p[1], q.p[2]);
        this.way.setXYZW(o + s, d[0] / L, d[1] / L, d[2] / L, s ? 1 : -1);
        this.tint.setXYZW(o + s, q.tint[0], q.tint[1], q.tint[2], i === m - 1 ? 0 : q.a);
        this.make.setXYZW(o + s, q.wide, q.along, light, ragged);
      }
      if (i < m - 1) {
        const x = this.index.array, k = this.k;
        x[k] = o; x[k + 1] = o + 1; x[k + 2] = o + 2; x[k + 3] = o + 1; x[k + 4] = o + 3; x[k + 5] = o + 2;
        this.k += 6;
      }
    }
    this.n += m;
  }

  end(clock) {
    this.mesh.visible = this.k > 0;
    if (!this.mesh.visible) return;
    this.uniforms.uClock.value = clock % 1000;
    this.mesh.geometry.setDrawRange(0, this.k);
    for (const [a, n] of [[this.at, 3], [this.way, 4], [this.tint, 4], [this.make, 4]]) { a.clearUpdateRanges(); a.addUpdateRange(0, 2 * this.n * n); a.needsUpdate = true; }
    this.index.clearUpdateRanges();
    this.index.addUpdateRange(0, this.k);
    this.index.needsUpdate = true;
  }

  dispose() { this.mesh.parent?.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

// Where something has been and how strong it was there: points in a frame that keeps still, one every `every` seconds
// (or every `apart` metres, whichever comes first), kept `life` seconds. Time going back clears it, and so does a jump.
export class Track {
  constructor({ every = 0.25, apart = 60, life = 60, most = 240 } = {}) {
    Object.assign(this, { every, apart, life, most, points: [], along: 0 });
  }

  add(t, p, strength, extra = null) {
    const last = this.points[0];
    if (last && (t < last.t - 1e-6 || t - last.t > 5)) this.clear();
    const head = this.points[0], gone = head ? Math.hypot(p[0] - head.p[0], p[1] - head.p[1], p[2] - head.p[2]) : 0;
    if (!(strength > 0.004) && !(head && head.strength > 0)) return;
    if (head && t - head.t < this.every && gone < this.apart) return;
    this.along += gone;
    this.points.unshift({ t, p: [p[0], p[1], p[2]], strength: Math.max(0, strength), along: this.along, extra });
    while (this.points.length > this.most || (this.points.length && t - this.points[this.points.length - 1].t > this.life)) this.points.pop();
  }

  clear() { this.points = []; this.along = 0; }

  // The points to draw now, youngest first: the last ones laid, and ahead of them where it is at this moment, so that a
  // strand reaches the craft and not only the last place a point was laid.
  live(t, p, strength, extra = null) {
    const last = this.points[0];
    if (!last || t - last.t > this.every * 6 + 1) return this.points;
    return [{ t, p, strength: Math.max(0, strength), along: this.along + Math.hypot(p[0] - last.p[0], p[1] - last.p[1], p[2] - last.p[2]), extra: extra ?? last.extra }, ...this.points];
  }
}
