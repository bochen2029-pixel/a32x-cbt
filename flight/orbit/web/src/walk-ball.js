// walk-ball.js — the ball thrown in the open, and what it shows. Its way is drawn as it flies, in the ring's turning frame,
// where Coriolis bends it; and beside it, faint and broken, the way the same throw would have gone on the Earth, in the
// same air and the same breeze (walk-math.js, earthPath). Where each comes down is ringed, and the gap between them is
// said. MIT.

import * as THREE from 'three';
import { BALL } from './walk-core.js';
import { RF, earthPath, outward, overFloor, spinward, throwWords, wrapPi } from './walk-math.js';

const MOST = 420;          // points in a path
const STAY_S = 14, GO_S = 3;   // s: how long a path stays once the ball is down, and takes to go

// A line of a few pixels' width whatever its distance, through points told one after another; dashes where asked. Each
// point is given twice, to either side, with the next one's place, and the vertex shader spreads them in the picture.
class Ribbon {
  constructor({ colour, width, dash = 0, opacity = 1 }) {
    this.at = new Float32Array(MOST * 2 * 3);
    this.next = new Float32Array(MOST * 2 * 3);
    this.side = new Float32Array(MOST * 2 * 2);   // which side, and how far along the line, m
    for (let i = 0; i < MOST; i++) { this.side[i * 4] = -1; this.side[i * 4 + 2] = 1; }
    const index = [];
    for (let i = 0; i + 1 < MOST; i++) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.at, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aNext', new THREE.BufferAttribute(this.next, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSide', new THREE.BufferAttribute(this.side, 2).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(index);
    g.setDrawRange(0, 0);
    this.material = new THREE.ShaderMaterial({
      uniforms: { uColour: { value: new THREE.Color(...colour) }, uWidth: { value: width }, uDash: { value: dash }, uOpacity: { value: opacity }, uSize: { value: new THREE.Vector2(1, 1) } },
      vertexShader: /* glsl */ `
        attribute vec3 aNext;
        attribute vec2 aSide;
        uniform float uWidth;
        uniform vec2 uSize;
        varying float vAlong;
        varying float vEdge;
        void main() {
          vec4 a = projectionMatrix * modelViewMatrix * vec4(position, 1.0), b = projectionMatrix * modelViewMatrix * vec4(aNext, 1.0);
          vec2 d = (b.xy / max(abs(b.w), 1e-4) - a.xy / max(abs(a.w), 1e-4)) * uSize;
          float l = length(d);
          vec2 n = l > 1e-5 ? vec2(-d.y, d.x) / l : vec2(0.0, 1.0);
          a.xy += n * aSide.x * uWidth / uSize * a.w;
          vAlong = aSide.y;
          vEdge = aSide.x;
          gl_Position = a;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColour;
        uniform float uDash, uOpacity;
        varying float vAlong;
        varying float vEdge;
        void main() {
          if (uDash > 0.0 && fract(vAlong / uDash) > 0.55) discard;
          float soft = 1.0 - smoothstep(0.55, 1.0, abs(vEdge));
          gl_FragColor = vec4(uColour, uOpacity * soft);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    this.base = opacity;
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.onBeforeRender = (renderer) => renderer.getDrawingBufferSize(this.material.uniforms.uSize.value);
    this.n = 0;
    this.run = 0;
  }

  clear() { this.n = 0; this.run = 0; this.mesh.geometry.setDrawRange(0, 0); }

  // The next point, x y z from the mesh's own place.
  add(x, y, z) {
    if (this.n >= MOST) return;
    const i = this.n++, a = this.at, m = this.next;
    if (i > 0) {
      const q = (i - 1) * 6;
      this.run += Math.hypot(x - a[q], y - a[q + 1], z - a[q + 2]);
      m.set([x, y, z, x, y, z], q);
    }
    a.set([x, y, z, x, y, z], i * 6);
    // the last point looks on the way it came
    const p = Math.max(0, i - 1) * 6;
    m.set([2 * x - a[p], 2 * y - a[p + 1], 2 * z - a[p + 2], 2 * x - a[p], 2 * y - a[p + 1], 2 * z - a[p + 2]], i * 6);
    this.side[i * 4 + 1] = this.side[i * 4 + 3] = this.run;
    for (const k of ['position', 'aNext', 'aSide']) this.mesh.geometry.attributes[k].needsUpdate = true;
    this.mesh.geometry.setDrawRange(0, Math.max(0, (i) * 6));
  }

  fade(k) { this.material.uniforms.uOpacity.value = this.base * k; }
}

const ring = (colour) => {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.19, 28), new THREE.MeshBasicMaterial({ color: new THREE.Color(...colour), side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
  m.visible = false;
  m.renderOrder = 4;
  return m;
};

export class BallPlay {
  constructor() {
    this.scene = new THREE.Scene();              // the ring's frame, as the walk's near world is
    this.here = new THREE.Group();               // from where the ball was let go
    this.flown = new Ribbon({ colour: [1.6, 0.62, 0.12], width: 2.2 });
    this.earth = new Ribbon({ colour: [0.35, 0.78, 1.5], width: 2.0, dash: 0.6, opacity: 0.9 });
    this.marks = [ring([1.6, 0.62, 0.12]), ring([0.35, 0.78, 1.5])];
    this.here.add(this.flown.mesh, this.earth.mesh, ...this.marks);
    // the ball itself, where the near world does not draw it
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), new THREE.MeshBasicMaterial({ color: 0xff7a1a }));
    this.scene.add(this.here, this.ball);
    this.clear();
  }

  clear() {
    this.on = false;
    this.flown.clear();
    this.earth.clear();
    for (const m of this.marks) m.visible = false;
    this.here.visible = false;
    this.ball.visible = false;
  }

  // The ball has just been let go: o the walk's readouts after it. air(h): the density there; wind: the breeze.
  launch(o, { speed, air, wind }) {
    this.clear();
    const p = [o.ballX, o.ballY, o.ballZ], r = Math.hypot(p[0], p[2]);
    this.th0 = Math.atan2(p[0], p[2]);
    this.c0 = p[1];
    this.origin = overFloor(this.th0, 0, p[1], 0);
    this.here.position.set(...this.origin);
    this.falls = o.ballFalls;
    this.on = true;
    this.speed = speed;
    this.down = -1;
    this.said = false;
    this.here.visible = true;
    this.from = { h: RF - r, t: o.t, air, wind };
    this.push(p);
    this.last = p;
    this.asked = true;   // the Earth's way is worked out from the first step's motion, which the readouts give as places
  }

  push(p) { this.flown.add(p[0] - this.origin[0], p[1] - this.origin[1], p[2] - this.origin[2]); }

  // After each run of steps: the ball followed, and once it is down, what the throw showed. say(text) says it.
  watch(o, say) {
    if (!this.on) return;
    const p = [o.ballX, o.ballY, o.ballZ], state = Math.round(o.ball);
    this.ball.visible = state !== BALL.none;
    this.ball.position.set(...p);
    const dt = o.t - this.from.t;
    if (this.asked && dt > 0) {
      this.asked = false;
      // the hand's velocity against the floor, from where the first step took the ball, the pulls of that step taken off
      const th = Math.atan2(p[0], p[2]), r = Math.hypot(p[0], p[2]), h0 = this.from.h, g = 9.8125;
      const vs = (wrapPi(th - this.th0) * RF) / dt, vc = (p[1] - this.c0) / dt, vh = (RF - r - h0) / dt + (g * dt) / 2;
      const way = earthPath({ h: h0, vs, vc, vh, air: this.from.air, wind: this.from.wind });
      const every = Math.max(1, Math.ceil(way.length / (MOST - 2)));
      way.forEach(([d, c, h], i) => {
        if (i % every && i !== way.length - 1) return;
        const q = overFloor(this.th0, d, this.c0 + c, h);
        this.earth.add(q[0] - this.origin[0], q[1] - this.origin[1], q[2] - this.origin[2]);
      });
      this.end = way[way.length - 1];
      this.ringAt(1, this.end[0], this.end[1], 0.02);
    }
    if (o.ballFalls === this.falls) {
      if (Math.hypot(p[0] - this.last[0], p[1] - this.last[1], p[2] - this.last[2]) > 0.02) { this.push(p); this.last = p; }
      return;
    }
    if (this.down < 0) {
      this.down = o.t;
      const h = RF - Math.hypot(p[0], p[2]);
      const q = overFloor(this.th0, o.ballDs, this.c0 + o.ballDc, Math.max(0.11, h));
      this.push(q);
      this.ringAt(0, o.ballDs, o.ballDc, Math.max(0.02, h - 0.1));
      if (this.speed > 0 && this.end && Math.abs(h - 0.11) < 0.3) say(throwWords(o.ballDs, o.ballDc, o.ballT, this.end));   // on level ground: elsewhere the two do not compare
    }
    const k = 1 - Math.min(1, Math.max(0, (o.t - this.down - STAY_S) / GO_S));
    this.flown.fade(k);
    this.earth.fade(k);
    for (const m of this.marks) m.material.opacity = 0.9 * k;
    if (k <= 0) { this.here.visible = false; }
  }

  // Before each picture: the rings as large as they need to be to be seen from the eye (ring frame).
  seen(eye) {
    for (const m of this.marks) if (m.visible) { const p = m.position, o = this.origin, far = Math.hypot(p.x + o[0] - eye[0], p.y + o[1] - eye[1], p.z + o[2] - eye[2]); m.scale.setScalar(Math.max(1, far / 9)); }
  }

  // A ring on the floor d metres spinward and c along from under where the ball was let go, h over the floor.
  ringAt(i, d, c, h) {
    const m = this.marks[i], q = overFloor(this.th0, d, this.c0 + c, h), th = this.th0 + d / RF, up = outward(th).map((x) => -x), sp = spinward(th);
    m.position.set(q[0] - this.origin[0], q[1] - this.origin[1], q[2] - this.origin[2]);
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...sp), new THREE.Vector3(0, 1, 0).negate(), new THREE.Vector3(...up)));
    m.visible = true;
  }
}
