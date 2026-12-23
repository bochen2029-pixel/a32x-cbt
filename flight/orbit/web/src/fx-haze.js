// The air shaking behind the drive: hot gas mixing into cold bends the light that comes through it. A strip down each
// jet, turned to face the eye, drawn into the pipeline's own scene for what bends light (pipeline.js, bend): it writes
// not a colour but how far aside to look. As much as there is air to be hot: nothing in a vacuum. MIT.

import * as THREE from 'three';
import { noiseBlock } from './fx-volume.js';

export class Haze {
  constructor() {
    const g = new THREE.InstancedBufferGeometry(), rows = 12, pos = [], idx = [];
    for (let i = 0; i <= rows; i++) pos.push(i / rows, -1, 0, i / rows, 1, 0);
    for (let i = 0; i < rows; i++) { const a = 2 * i; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    this.place = new THREE.InstancedBufferAttribute(new Float32Array(6), 3).setUsage(THREE.DynamicDrawUsage);
    this.way = new THREE.InstancedBufferAttribute(new Float32Array(6), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aPlace', this.place);
    g.setAttribute('aWay', this.way);
    this.uniforms = { uNoise: { value: noiseBlock() }, uClock: { value: 0 }, uBend: { value: 0 }, uLong: { value: 40 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: /* glsl */ `
        attribute vec3 aPlace, aWay;
        uniform float uLong;
        varying vec3 vAt;
        varying float vFar;
        void main() {
          float x = position.x * uLong, wide = 1.3 + 0.10 * x;
          vec4 mv = modelViewMatrix * vec4(aPlace + aWay * x, 1.0);
          vec3 way = normalize((modelViewMatrix * vec4(aWay, 0.0)).xyz), side = cross(way, normalize(mv.xyz));
          side /= max(length(side), 1e-3);
          mv.xyz += side * position.y * wide;
          vAt = vec3(x, position.y, aPlace.z);
          vFar = max(-mv.z, 1.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        precision highp sampler3D;
        uniform sampler3D uNoise;
        uniform float uClock, uBend, uLong;
        varying vec3 vAt;
        varying float vFar;
        void main() {
          vec3 p = vec3(vAt.x * 0.06 - uClock * 1.1, vAt.y * 0.22, vAt.z * 0.3 + uClock * 0.21);
          vec2 n = texture(uNoise, p).rg - 0.5, m = texture(uNoise, p.zxy * 1.9 + 0.4).rg - 0.5;
          float in_ = (1.0 - vAt.y * vAt.y) * smoothstep(0.0, 2.0, vAt.x) * (1.0 - vAt.x / uLong);
          gl_FragColor = vec4((n + m) * uBend * in_ * in_ * min(1.0, 60.0 / vFar), 0.0, 1.0);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  // jets: the two ducts'; dense: the air's density over sea level's.
  update(jets, throttle, dense, clock, craft) {
    const amount = Math.min(1, dense) * Math.pow(throttle, 0.5);
    this.mesh.visible = amount > 0.03 && jets.length > 1;
    if (!this.mesh.visible) return;
    this.mesh.position.copy(craft.position);
    this.mesh.quaternion.copy(craft.quaternion);
    for (let i = 0; i < 2; i++) { this.place.setXYZ(i, ...jets[i].p); this.way.setXYZ(i, ...jets[i].d); }
    this.place.needsUpdate = this.way.needsUpdate = true;
    this.mesh.geometry.instanceCount = 2;
    this.uniforms.uClock.value = clock % 1000;
    this.uniforms.uBend.value = 0.0065 * amount;
    this.uniforms.uLong.value = 12 + 26 * throttle;
  }

  dispose() { this.mesh.parent?.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
