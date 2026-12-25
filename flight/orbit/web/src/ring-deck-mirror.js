// What stands on the flight deck as its wet plating gives it back, at the high tiers: the craft on its pad, the fences, the masts
// and their lamps, the crew and their trucks drawn once more from where the eye's own image lies under the deck, into a picture of its own,
// and read by the plating's shader (ring-deck-floor.js) where each place on it looks. The walls with their windows are not drawn again:
// the shader works those out, and what is drawn here stands before them. One plane serves for the whole of the curved floor: it touches
// it under the craft, and since every place is looked up from where it truly is, a thing and its image meet at its foot everywhere. MIT.

import * as THREE from 'three';
import { DECK_ANGLE, RF, inRing, onDeck } from './ring-deck-plan.js';

export const MIRROR_LAYER = 11;      // the camera layer of what the plating mirrors: free otherwise on this page
const NEAR = 0.3, FAR = 700;         // m from the eye's image
export const MIRROR_TO = [70, 130];  // m over the deck the eye may be: whole up to the first, gone at the second

export class Mirror {
  // share: of the picture's size, each way
  constructor(share) {
    this.share = share;
    this.target = null;
    this.camera = new THREE.PerspectiveCamera();
    this.camera.matrixAutoUpdate = this.camera.matrixWorldAutoUpdate = false;
    this.camera.layers.set(MIRROR_LAYER);
    // for the plating's shader: the picture, how far off each thing in it is, where a place of the Ring's frame lies in it; and
    // the picture's near and far planes, how much of it to show, how many samples to a radian at its middle
    this.uniforms = { uMirror: { value: null }, uMirrorDepth: { value: null }, uToMirror: { value: new THREE.Matrix4() }, uMirrorAt: { value: new THREE.Vector4(NEAR, FAR, 0, 1) } };
    this.eye = new THREE.Vector3();
    this.skip = new Set();
  }

  // Everything in a group is mirrored, but for what is named (a craft's own shade on the floor, say).
  mark(group, skip = []) { group.traverse((o) => { if (!skip.includes(o)) o.layers.enable(MIRROR_LAYER); }); }

  size(renderer, target) {
    const own = target ? [target.width, target.height] : [renderer.domElement.width, renderer.domElement.height], w = Math.max(16, Math.round(own[0] * this.share)), h = Math.max(16, Math.round(own[1] * this.share));
    if (this.target && this.target.width === w && this.target.height === h) return;
    this.free();
    this.target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false });
    this.target.texture.name = 'deck.mirror';
    this.target.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.target.depthTexture.minFilter = this.target.depthTexture.magFilter = THREE.NearestFilter;
    this.uniforms.uMirror.value = this.target.texture;
    this.uniforms.uMirrorDepth.value = this.target.depthTexture;
  }

  // Drawn as the plating is about to be, inside the picture's own drawing: scene and camera are that one's. group: the deck's own; craft: where
  // the craft is, the Ring's frame, or null. during(eye): what the deck's shaders are told for this drawing, the eye's image in the Ring's frame; it
  // returns what puts them back.
  draw(renderer, scene, camera, group, craft, during) {
    const at = this.uniforms.uMirrorAt.value, E = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld), toRing = new THREE.Matrix4().copy(group.matrixWorld).invert();
    const eye = E.clone().applyMatrix4(toRing), [s, c, h] = onDeck(eye.toArray());
    at.z = 1 - THREE.MathUtils.smoothstep(h, ...MIRROR_TO);
    if (at.z <= 0 || h < 0.05 || Math.abs(s) > 1000 || Math.abs(c) > 520) { at.z = 0; return; }
    // the plane: it touches the floor under the craft where that is near, else under the eye
    let foot = [Math.max(-750, Math.min(750, s)), c];
    if (craft) { const q = onDeck(craft.toArray()); if (Math.hypot(q[0] - s, q[1] - c) < 260 && q[2] < 200) foot = [q[0], q[1]]; }
    const a = DECK_ANGLE + foot[0] / RF, A = new THREE.Vector3(...inRing(foot[0], foot[1], 0)).applyMatrix4(group.matrixWorld), n = new THREE.Vector3(-Math.sin(a), 0, -Math.cos(a)).transformDirection(group.matrixWorld);
    if (E.clone().sub(A).dot(n) < 0.05) { at.z = 0; return; }                                     // under the plane itself, far off on the curve
    // the eye's image: turned over in the plane; and turned over again left for right, so that it is a view like any other and not one inside out
    const d = A.dot(n), M = new THREE.Matrix4().set(
      1 - 2 * n.x * n.x, -2 * n.x * n.y, -2 * n.x * n.z, 2 * d * n.x,
      -2 * n.y * n.x, 1 - 2 * n.y * n.y, -2 * n.y * n.z, 2 * d * n.y,
      -2 * n.z * n.x, -2 * n.z * n.y, 1 - 2 * n.z * n.z, 2 * d * n.z,
      0, 0, 0, 1), cam = this.camera;
    cam.matrixWorld.multiplyMatrices(M, camera.matrixWorld).multiply(new THREE.Matrix4().makeScale(-1, 1, 1));
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    Object.assign(cam, { fov: camera.fov, aspect: camera.aspect, near: NEAR, far: FAR });
    cam.updateProjectionMatrix();
    const was = renderer.getRenderTarget();
    this.size(renderer, was);
    at.w = this.target.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    this.uniforms.uToMirror.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse).multiply(group.matrixWorld);
    for (const o of scene.children) if (o.isLight) o.layers.enable(MIRROR_LAYER);

    this.eye.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(toRing);
    const back = during(this.eye), colour = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), shadows = renderer.shadowMap.autoUpdate, own = scene.matrixWorldAutoUpdate;
    renderer.shadowMap.autoUpdate = false;                     // drawn for this frame already
    scene.matrixWorldAutoUpdate = false;                       // and everything is where it is
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, cam);
    renderer.setRenderTarget(was);
    renderer.setClearColor(colour, alpha);
    scene.matrixWorldAutoUpdate = own;
    renderer.shadowMap.autoUpdate = shadows;
    back();
  }

  free() { this.target?.depthTexture?.dispose(); this.target?.dispose(); this.target = null; }
  dispose() { this.free(); this.uniforms.uMirror.value = this.uniforms.uMirrorDepth.value = null; this.uniforms.uMirrorAt.value.z = 0; }
}

// For the plating's shader. mirrorAt: what of the things standing about is seen by way of p on the plating: rgb, and in a how much of what lies
// beyond it hides. ref: the way the plating sends the look; far: m from the eye to p; nv: the look's slope onto it. A rough surface sends a low look up
// and down far more than it does aside, so that a lamp stands in it as a streak: that is the row of samples; aside it is the picture's own smaller copies.
export const MIRROR = /* glsl */ `
  #ifdef MIRROR
  uniform sampler2D uMirror;
  uniform sampler2D uMirrorDepth;
  uniform mat4 uToMirror;
  uniform vec4 uMirrorAt;
  vec4 mirrorAt(vec3 p, vec3 up, vec3 ref, float far, float nv, float rough) {
    vec4 m = uToMirror * vec4(p, 1.0);
    vec2 uv = m.xy / max(m.w, 0.01);
    if (m.w <= 0.0 || uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0);
    float z = textureLod(uMirrorDepth, uv, 0.0).r, n = uMirrorAt.x, f = uMirrorAt.y;
    float t = clamp((n * f / (f - z * (f - n)) / m.w - 1.0) * far, 0.02, 40.0);                 // m from the plating to what it shows there
    float a = rough * rough, reach = 2.0 * a * t, per = uMirrorAt.w / (far + t);                 // m up and down for a unit of slope; samples to a metre there
    vec3 at = p + t * ref;
    float lift = dot(at - p, up);
    float lod = log2(max(max(reach * nv * per, reach * per * 5.0 / float(TAPS)), 1.0));
    float speck = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    vec4 sum = vec4(0.0);
    for (int i = 0; i < TAPS; i++) {
      float u = (float(i) + speck) * 2.0 / float(TAPS) - 1.0, g = u / sqrt(1.12 - u * u);
      vec4 k = uToMirror * vec4(at + up * max(g * reach, 0.02 - lift), 1.0);
      sum += textureLod(uMirror, k.xy / k.w, lod);
    }
    return min(sum / float(TAPS), vec4(40.0, 40.0, 40.0, 1.0)) * uMirrorAt.z;
  }
  #endif
`;
