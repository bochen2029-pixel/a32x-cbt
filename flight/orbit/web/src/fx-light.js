// The light the craft throws on the floor under it: the exhaust's, the landing lights', the strobes' and beacons'. A
// flat sheet laid on the runway or the deck, that adds what each lamp gives the floor at each point of it: by the
// square of the distance, by the slant, and for a landing light by how far off its beam's middle the point is. One draw
// call, and none when nothing near the floor is lit; no light is added to the scene (craft-skin.js says why). MIT.

import * as THREE from 'three';

export const POOL_LAMPS = 5;

export class Pool {
  constructor() {
    this.uniforms = {
      uLamp: { value: Array.from({ length: POOL_LAMPS }, () => new THREE.Vector4(0, 1, 0, 1)) },
      uColour: { value: Array.from({ length: POOL_LAMPS }, () => new THREE.Vector3()) },
      uBeam: { value: Array.from({ length: POOL_LAMPS }, () => new THREE.Vector4(0, 0, 0, -2)) },   // the way it points, and the cosine of its edge; -2: every way
      uAlbedo: { value: new THREE.Vector3(0.2, 0.2, 0.2) }, uCount: { value: 0 }, uSheet: { value: new THREE.Vector4() },
    };
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        uniform vec4 uSheet;      // the sheet, no bigger than what is lit: x and z from, x and z to
        varying vec3 vAt;
        varying vec2 vEdge;
        void main() {
          vEdge = position.xz * 2.0;
          vAt = vec3(mix(uSheet.x, uSheet.z, position.x + 0.5), 0.0, mix(uSheet.y, uSheet.w, position.z + 0.5));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(vAt, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec4 uLamp[${POOL_LAMPS}];
        uniform vec3 uColour[${POOL_LAMPS}];
        uniform vec4 uBeam[${POOL_LAMPS}];
        uniform vec3 uAlbedo;
        uniform int uCount;
        varying vec3 vAt;
        varying vec2 vEdge;
        void main() {
          vec3 e = vec3(0.0);
          for (int i = 0; i < uCount; i++) {
            vec3 to = uLamp[i].xyz - vAt;
            float d2 = dot(to, to), d = sqrt(d2), in_ = 1.0;
            if (uBeam[i].w > -1.5) { float c = max(0.0, (dot(-to / d, uBeam[i].xyz) - uBeam[i].w) / (1.0 - uBeam[i].w)); in_ = c * c * c; }   // a hot middle, and no edge to it
            e += uColour[i] * in_ * max(to.y, 0.0) / d / (d2 + uLamp[i].w * uLamp[i].w);
          }
          gl_FragColor = vec4(e * uAlbedo * 0.3183 * (1.0 - smoothstep(0.8, 1.0, max(abs(vEdge.x), abs(vEdge.y)))), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -20,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
  }

  // foot: the point of the floor under the craft, and quaternion its axes (x the nose's way along it, y up), three.js
  // axes from the eye; lamps: [{ p, size, colour, beam: [x, y, z, cosine] | null }] in those axes, m over the floor; day:
  // the light the floor has already, as the lamps' colours count it: what a lamp adds under a hundredth of that is let go.
  update(foot, quaternion, lamps, albedo, day = 0) {
    const on = lamps.filter((l) => l.colour[0] + l.colour[1] + l.colour[2] > 0.02 && l.p[1] < 90).slice(0, POOL_LAMPS);
    this.mesh.visible = on.length > 0;
    if (!on.length) return;
    this.mesh.position.copy(foot);
    this.mesh.quaternion.copy(quaternion);
    const u = this.uniforms;
    u.uCount.value = on.length;
    u.uAlbedo.value.set(...albedo);
    const least = 0.004 + 0.011 * day, sheet = [1e9, 1e9, -1e9, -1e9];
    for (const l of on) {
      const reach = Math.sqrt(Math.max(...l.colour) / least), r = Math.min(90, l.beam ? 0 : Math.cbrt(reach * reach * Math.max(1, l.p[1])));   // the slant takes a height over the distance
      const to = l.beam ? [l.p[0] + l.beam[0] * Math.min(170, reach * 0.35), l.p[2] + l.beam[2] * Math.min(170, reach * 0.35)] : [l.p[0], l.p[2]], w = l.beam ? 26 : r;
      sheet[0] = Math.min(sheet[0], l.p[0] - r, to[0] - w); sheet[1] = Math.min(sheet[1], l.p[2] - w, to[1] - w);
      sheet[2] = Math.max(sheet[2], l.p[0] + r, to[0] + w); sheet[3] = Math.max(sheet[3], l.p[2] + w, to[1] + w);
    }
    u.uSheet.value.set(...sheet);
    on.forEach((l, i) => {
      u.uLamp.value[i].set(l.p[0], l.p[1], l.p[2], l.size);
      u.uColour.value[i].set(...l.colour);
      u.uBeam.value[i].set(...(l.beam || [0, 0, 0, -2]));
    });
  }

  dispose() { this.mesh.parent?.remove(this.mesh); this.mesh.geometry.dispose(); this.material.dispose(); }
}
