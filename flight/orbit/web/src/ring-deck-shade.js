// The Sun's shadows of what stands on the flight deck: the deck's things drawn once more from the Sun's side, as depths only,
// over the piece of the deck the eye is on, and read back by the plating and by the things themselves (ring-deck-sun.js,
// deckShade). It is drawn only while the Sun is over the walls. All of it is in the Ring's own frame, where the deck stands still and the
// Sun goes round. The craft's own shadow is worked out, not drawn (ring-deck-floor.js, pastCraft). MIT.

import * as THREE from 'three';

const DEPTH_VERTEX = /* glsl */ `
  attribute vec4 aKind;
  uniform vec4 uSway;
  void main() {
    vec3 p = position;
    if (aKind.w != 0.0) {
      vec2 w = abs(aKind.w) * (aKind.w > 0.0 ? uSway.xy : uSway.zw);
      float r = length(p.xz);
      p += vec3(p.z, 0.0, -p.x) / r * w.x + vec3(0.0, w.y, 0.0);
    }
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const DEPTH_FRAGMENT = 'void main() { gl_FragColor = vec4(1.0); }';

export class Shade {
  constructor(size, uniforms) {
    this.size = size;
    this.uniforms = uniforms;
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 3000);
    this.target = new THREE.WebGLRenderTarget(size, size, { depthBuffer: true, stencilBuffer: false });
    this.target.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
    this.target.depthTexture.minFilter = this.target.depthTexture.magFilter = THREE.NearestFilter;
    this.material = new THREE.ShaderMaterial({ vertexShader: DEPTH_VERTEX, fragmentShader: DEPTH_FRAGMENT, uniforms: { uSway: uniforms.uSway }, side: THREE.DoubleSide });
    uniforms.uShade = { value: this.target.depthTexture };
    uniforms.uToShade = { value: new THREE.Matrix4() };
    uniforms.uShadeAt = { value: new THREE.Vector2(1 / size, 0.0002) };
    this.owned = [this.material];
    this.drawn = false;
    this.at = new THREE.Vector3();
  }

  // A mesh that casts: its own geometry again, with the depth's material (or one of its own, for what moves in its vertex shader)
  add(mesh, material = this.material) {
    const m = mesh.isInstancedMesh ? null : new THREE.Mesh(mesh.geometry, material);
    if (!m) return;
    m.frustumCulled = false;
    if (material !== this.material) this.owned.push(material);
    this.scene.add(m);
    return m;
  }

  // eye, ahead: the Ring's frame; sun: the unit way to it. up: the deck's there. reach: how high the Sun is over the deck. Draws the map.
  draw(renderer, eye, ahead, sun, up) {
    const height = Math.max(0, eye.h), half = height < 20 ? 60 + 5 * height : Math.min(820, 130 + height * 1.5);   // on foot there, fine enough to have people's in it
    const lead = ahead.clone().addScaledVector(up, -ahead.dot(up));
    if (lead.lengthSq() > 1e-6) lead.normalize();
    this.at.copy(eye.foot).addScaledVector(lead, half * 0.62);
    const cam = this.camera;
    cam.left = cam.bottom = -half; cam.right = cam.top = half;
    cam.near = 10; cam.far = 1900;
    cam.up.set(0, 1, 0);
    // looked at square to the Sun, stepped by whole samples so that an edge does not crawl when the eye moves
    const z = sun.clone(), x = new THREE.Vector3().crossVectors(cam.up, z).normalize(), y = new THREE.Vector3().crossVectors(z, x), step = (2 * half) / this.size;
    const a = this.at.dot(x), b = this.at.dot(y);
    this.at.addScaledVector(x, Math.round(a / step) * step - a).addScaledVector(y, Math.round(b / step) * step - b);
    cam.position.copy(this.at).addScaledVector(z, 950);
    cam.lookAt(this.at);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    this.uniforms.uToShade.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.uniforms.uShadeAt.value.set(1 / this.size, 0.00005 + (step * 1.6) / 1890);
    const was = renderer.getRenderTarget(), auto = renderer.autoClear;
    renderer.setRenderTarget(this.target);
    renderer.autoClear = true;
    renderer.clear(true, true, false);
    renderer.render(this.scene, cam);
    renderer.autoClear = auto;
    renderer.setRenderTarget(was);
    this.drawn = true;
  }

  // Nothing in the way of the Sun: for when it is behind the walls, or there is nothing to see it by.
  clear() { this.uniforms.uToShade.value.set(0, 0, 0, 5, 0, 0, 0, 5, 0, 0, 0, 5, 0, 0, 0, 1); this.drawn = false; }

  dispose() { this.target.depthTexture.dispose(); this.target.dispose(); for (const m of this.owned) m.dispose(); }
}
