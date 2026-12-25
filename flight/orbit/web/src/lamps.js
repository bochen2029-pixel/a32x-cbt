// lamps.js — lamps as points of light: a hot middle with a glow about it, one draw however many there are. Near, a lamp has
// its own size; far off it is never less on the screen than a point that can be seen, as a real one is at night. A lamp may
// have its turn in a flash that runs along a row of them. MIT.

import * as THREE from 'three';

const VERTEX = /* glsl */ `
  attribute vec3 colour;
  attribute vec2 run;        // where the running flash meets it, 0 to 1 (under 0: it does not), and its size on the screen far off
  uniform float uTime;
  uniform float uRate;       // flashes a second
  uniform float uPixelRatio;
  uniform float uFocal;      // the drawing buffer's pixels to a radian at the middle of the view
  uniform float uShown;
  varying vec3 vColour;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float d = max(length(mv.xyz), 0.5);
    mv.xyz *= 1.0 - min(0.4, (0.25 + 0.003 * d) / d);         // a little toward the eye, out of the plating
    float f = fract(uTime * uRate - run.x), flash = run.x < 0.0 ? 0.0 : exp(-f * 16.0) + exp(-(1.0 - f) * 60.0);
    float dim = min(1.0, 2200.0 / d);                         // past where it is a point it only grows fainter
    vColour = colour * (0.9 + 5.0 * flash) * uShown * dim * dim;
    gl_PointSize = max(max(1.2, run.y * clamp(pow(900.0 / d, 0.45), 0.7, 4.5) * (1.0 + 0.9 * flash)) * uPixelRatio, min(0.42 * uFocal / d, 120.0));
    gl_Position = projectionMatrix * mv;
    if (uShown * dim * dim < 0.01) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
  }`;
const FRAGMENT = /* glsl */ `
  varying vec3 vColour;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r2 = dot(p, p);
    if (r2 > 1.0) discard;
    float edge = 1.0 - smoothstep(0.7, 1.0, r2), hot = exp(-r2 * 26.0);
    gl_FragColor = vec4((vColour * (exp(-r2 * 9.0) + 0.22 * exp(-r2 * 2.5)) + vec3(0.8) * dot(vColour, vec3(0.33)) * hot) * edge, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// list: { p: [x, y, z], colour: [r, g, b], run: 0 to 1 or -1, size: CSS pixels some way off }.
export function lampsGeometry(list) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((l) => l.p), 3));
  g.setAttribute('colour', new THREE.Float32BufferAttribute(list.flatMap((l) => l.colour), 3));
  g.setAttribute('run', new THREE.Float32BufferAttribute(list.flatMap((l) => [l.run, l.size]), 2));
  return g;
}

export class Lamps {
  constructor(list, rate = 2) {
    this.uniforms = { uTime: { value: 0 }, uRate: { value: rate }, uPixelRatio: { value: 1 }, uFocal: { value: 600 }, uShown: { value: 1 } };
    this.points = new THREE.Points(lampsGeometry(list), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: this.uniforms }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
  }

  set(list) { this.points.geometry.dispose(); this.points.geometry = lampsGeometry(list); }

  // t: s of the watcher's time, for the flash; ctx: main.js's, for the lens and the drawing buffer; shown: 0 to 1.
  update(ctx, t, shown = 1) {
    const U = this.uniforms;
    U.uTime.value = t; U.uShown.value = shown; U.uPixelRatio.value = ctx.renderer.getPixelRatio();
    U.uFocal.value = ctx.renderer.domElement.height / (2 * Math.tan((ctx.camera.fov * Math.PI) / 360));
  }
}
