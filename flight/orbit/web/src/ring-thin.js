// Thin things seen from afar. A girder two metres thick is a fifteenth of a pixel wide at 25 km: drawn as it stands it is a
// line of dashes that crawls as the Ring turns. Here it is never drawn narrower than about a pixel, and what it is widened by
// it gives up in cover, so that a far truss thins out into the dark behind it instead of breaking up (drawn() in ring-plan.js is the rule). MIT.

import * as THREE from 'three';
import { LEAST_PX } from './ring-plan.js';

const VERTEX = /* glsl */ `
  {
    float half_ = 0.85 * length(aOff), far_ = length((modelViewMatrix * vec4(position, 1.0)).xyz);   // 0.85: a square bar seen from any side
    float wide_ = max(1.0, 0.5 * ${LEAST_PX.toFixed(2)} * uPx * far_ / max(half_, 0.001));
    transformed += aOff * (wide_ - 1.0);
    vCover = 1.0 / wide_;
  }`;

// The material, taught to do that. Its geometry carries aOff: from the member's own line to the vertex, metres.
export function thinned(material) {
  const px = { value: 0.001 };
  material.transparent = true;
  material.userData.px = px;
  material.onBeforeCompile = (s) => {
    s.uniforms.uPx = px;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aOff;\nuniform float uPx;\nvarying float vCover;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERTEX}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCover;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vCover;');
  };
  material.customProgramCacheKey = () => 'ring.thin';
  return material;
}

// A mesh of such members tells its material how wide a pixel is, a metre off, for whatever it is being drawn into.
const size = new THREE.Vector2();
export function watchPixels(mesh) {
  mesh.onBeforeRender = (renderer, scene, camera) => {
    const target = renderer.getRenderTarget(), height = target ? target.height : renderer.getDrawingBufferSize(size).y;
    mesh.material.userData.px.value = 2 / (camera.projectionMatrix.elements[5] * Math.max(height, 1));
    mesh.material.uniformsNeedUpdate = true;
  };
  return mesh;
}
