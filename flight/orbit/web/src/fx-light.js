// The light the craft throws on the floor under it: the exhaust's, the landing lights', the strobes' and beacons'. A
// flat sheet laid on the runway or the deck, that adds what each lamp gives the floor at each point of it: by the
// square of the distance, by the slant, and for a landing light by how far off its beam's middle the point is. One draw
// call, and none when nothing near the floor is lit; no light is added to the scene (craft-skin.js says why). MIT.

import * as THREE from 'three';

export const POOL_LAMPS = 7;

export class Pool {
  constructor() {
    this.uniforms = {
      uLamp: { value: Array.from({ length: POOL_LAMPS }, () => new THREE.Vector4(0, 1, 0, 1)) },
      uColour: { value: Array.from({ length: POOL_LAMPS }, () => new THREE.Vector3()) },
      uBeam: { value: Array.from({ length: POOL_LAMPS }, () => new THREE.Vector4(0, 0, 0, -2)) },   // the way it points, and the cosine of its edge; -2: every way
      uAlbedo: { value: new THREE.Vector3(0.2, 0.2, 0.2) }, uCount: { value: 0 },
    };
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        varying vec3 vAt;
        void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec4 uLamp[${POOL_LAMPS}];
        uniform vec3 uColour[${POOL_LAMPS}];
        uniform vec4 uBeam[${POOL_LAMPS}];
        uniform vec3 uAlbedo;
        uniform int uCount;
        varying vec3 vAt;
        void main() {
          vec3 e = vec3(0.0);
          for (int i = 0; i < uCount; i++) {
            vec3 to = uLamp[i].xyz - vAt;
            float d2 = dot(to, to), d = sqrt(d2), in_ = 1.0;
            if (uBeam[i].w > -1.5) in_ = smoothstep(uBeam[i].w, mix(uBeam[i].w, 1.0, 0.75), dot(-to / d, uBeam[i].xyz));
            e += uColour[i] * in_ * max(to.y, 0.0) / d / (d2 + uLamp[i].w * uLamp[i].w);
          }
          vec2 r = abs(vAt.xz) / vec2(150.0, 70.0);
          gl_FragColor = vec4(e * uAlbedo * 0.3183 * smoothstep(1.0, 0.75, max(r.x, r.y)), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -20,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(300, 140).rotateX(-Math.PI / 2), this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
  }

  // foot: the point of the floor under the craft, and quaternion its axes (x the nose's way along it, y up), three.js
  // axes from the eye; lamps: [{ p, size, colour, beam: [x, y, z, cosine] | null }] in those axes, m over the floor.
  update(foot, quaternion, lamps, albedo) {
    const on = lamps.filter((l) => l.colour[0] + l.colour[1] + l.colour[2] > 0.02 && l.p[1] < 90).slice(0, POOL_LAMPS);
    this.mesh.visible = on.length > 0;
    if (!on.length) return;
    this.mesh.position.copy(foot);
    this.mesh.quaternion.copy(quaternion);
    const u = this.uniforms;
    u.uCount.value = on.length;
    u.uAlbedo.value.set(...albedo);
    on.forEach((l, i) => {
      u.uLamp.value[i].set(l.p[0], l.p[1], l.p[2], l.size);
      u.uColour.value[i].set(...l.colour);
      u.uBeam.value[i].set(...(l.beam || [0, 0, 0, -2]));
    });
  }

  dispose() { this.mesh.parent?.remove(this.mesh); this.mesh.geometry.dispose(); this.material.dispose(); }
}
