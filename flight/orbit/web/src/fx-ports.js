// The small thrusters firing: from each port that is open a fan of gas a few metres long, gone as soon as it shuts: in a
// vacuum the gas goes straight on for ever and thins by the square of the way it has come. A quad for each port, turned
// to face the eye, all in one draw call; and none while no port is open. MIT.

import * as THREE from 'three';
import { thrusters } from './craft-shape.js';

const LONG = 8.5, FAST = 95;   // m drawn, and m/s the front of a puff goes at (chosen, slow enough to be seen)

export class Ports {
  constructor() {
    const list = thrusters(), n = list.length, g = new THREE.InstancedBufferGeometry();
    this.list = list;
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aPlace', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((t) => t.p)), 3));
    g.setAttribute('aWay', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((t) => t.d)), 3));
    this.fire = new THREE.InstancedBufferAttribute(new Float32Array(3 * n), 3).setUsage(THREE.DynamicDrawUsage);   // strength, the puff's front and its tail, m
    g.setAttribute('aFire', this.fire);
    this.uniforms = { uTint: { value: new THREE.Vector3(1, 1, 1) } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aPlace, aWay, aFire;
        varying vec2 vAt;
        varying vec3 vFire;
        void main() {
          vec4 mv = modelViewMatrix * vec4(aPlace, 1.0);
          vec3 way = normalize((modelViewMatrix * vec4(aWay, 0.0)).xyz), side = cross(way, normalize(mv.xyz));
          float n = length(side);
          side = n > 1e-3 ? side / n : vec3(1.0, 0.0, 0.0);
          vAt = vec2(position.x * ${LONG.toFixed(1)}, position.y * (0.35 + position.x * ${LONG.toFixed(1)} * 0.62));
          vFire = aFire;
          mv.xyz += way * vAt.x + side * vAt.y;
          gl_Position = aFire.x > 0.0 ? projectionMatrix * mv : vec4(0.0, 0.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uTint;
        varying vec2 vAt;
        varying vec3 vFire;
        void main() {
          float r = length(vAt + vec2(0.12, 0.0)), c = (vAt.x + 0.12) / r;
          float fan = max(0.0, pow(max(0.0, c), 9.0) - 0.24) / (0.10 + 1.7 * r * r);   // as a free jet thins, off its axis and away
          float lit = (1.0 - smoothstep(vFire.y - 0.9, vFire.y + 0.6, r)) * smoothstep(vFire.z - 0.4, vFire.z + 0.5, r + 0.4) * (1.0 - smoothstep(4.0, ${LONG.toFixed(1)}, r));
          gl_FragColor = vec4(uTint * vFire.x * min(fan, 1.1) * 0.6 * lit, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
    this.opened = new Float64Array(n).fill(-1e9);
    this.shut = new Float64Array(n).fill(-1e9);
    this.was = new Uint8Array(n);
  }

  // open: which ports are, this frame (booleans); t: the flight's time.
  update(open, strength, t, tint) {
    let any = false;
    for (let i = 0; i < this.list.length; i++) {
      if (open[i] && !this.was[i]) this.opened[i] = t;
      if (!open[i] && this.was[i]) this.shut[i] = t;
      this.was[i] = open[i] ? 1 : 0;
      const front = open[i] ? (t - this.opened[i]) * FAST + 0.6 : (t - this.opened[i]) * FAST, tail = open[i] ? -1 : (t - this.shut[i]) * FAST;
      const on = tail < LONG && t >= this.opened[i];
      this.fire.setXYZ(i, on ? strength : 0, front, tail);
      any ||= on;
    }
    this.mesh.visible = any;
    if (!any) return;
    this.fire.needsUpdate = true;
    this.uniforms.uTint.value.set(...tint);
  }

  dispose() { this.mesh.parent?.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
