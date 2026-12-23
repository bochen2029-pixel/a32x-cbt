// The open Ring's own lights, as points: a line of lamps along each rim wall's top, which light the land for most of
// a turn, and the lamps along the ways, warm, that go out in the sunlight and come on behind the walls' shadow, so
// that a wave of lights runs round the wheel after the Sun. One draw. MIT.

import * as THREE from 'three';
import { DECK_S0, DECK_S1, RF, ROUND, WATER_M, heightAt, waterAt } from './ring-land.js';
import { lamps } from './ring-land-paint.js';
import { EDGE, LAMP_R, RING_LIGHT } from './ring-light.js';
import { rng } from './paint.js';

const VERTEX = /* glsl */ `
  ${RING_LIGHT}
  attribute vec4 aLamp;        // its colour and how big it is, px at 2 km
  attribute float aAlways;     // 1: lit whatever the Sun does
  uniform float uPixelRatio;
  varying vec3 vColour;
  void main() {
    vec3 p = position, up = upAt(p);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float d = max(length(mv.xyz), 0.5), vis = wallReach(p, EDGE);
    float on = mix(dusk(vis, dot(up, uSun)), 1.0, aAlways);
    mv.xyz *= 1.0 - min(0.5, (0.3 + 0.003 * d) / d);
    // a lamp keeps its light as it goes away: smaller to a pixel, then dimmer
    float size = aLamp.w * clamp(pow(900.0 / d, 0.55), 0.55, 3.2);
    vColour = aLamp.rgb * on * clamp(pow(3500.0 / d, 0.7), 0.18, 1.0);
    gl_PointSize = max(1.0, size) * uPixelRatio;
    gl_Position = projectionMatrix * mv;
    if (on < 0.05) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
  }
`;
const FRAGMENT = /* glsl */ `
  varying vec3 vColour;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r2 = dot(p, p);
    if (r2 > 1.0) discard;
    gl_FragColor = vec4(vColour * exp(-r2 * 4.0), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// every: one in how many of the ways' lamps is drawn; along: lamps round each wall's top
export function lampPoints(light, pixelRatio, { every = 1, along = 720 }) {
  const pos = [], lamp = [], always = [];
  const P = (s, c, r) => { const a = s / RF; pos.push(r * Math.sin(a), c, r * Math.cos(a)); };
  for (let i = 0; i < along; i++) for (const side of [-1, 1]) {
    P(((i + 0.5 * (side > 0)) / along) * ROUND, side * (EDGE - 0.8), LAMP_R - 3);
    lamp.push(1.5, 1.75, 2.1, 1.9);
    always.push(1);
  }
  lamps().forEach((l, i) => {
    if (i % every || (l.s > DECK_S0 && l.s < DECK_S1)) return;
    P(l.s, l.c, RF - Math.max(0, heightAt(l.s, l.c)) - l.h);
    const k = l.kind === 'quay' || l.kind === 'bridge' ? 1.25 : l.kind === 'street' ? 1 : 0.8;
    lamp.push(3.4 * k, 2.05 * k, 0.95 * k, l.kind === 'lane' || l.kind === 'walk' ? 1.25 : 1.5);
    always.push(0);
  });
  // two rows of buoys on the Long Water, either side of the way in, and lanterns afloat on the towns' basins
  const W = RF - WATER_M;
  for (let d = 60; d < 1080; d += 60) for (const side of [-1, 1]) { P(DECK_S1 + d, side * 46, W - 1.1); lamp.push(1.9, 2.5, 2.7, 1.9); always.push(0); }
  const r = rng(606);
  for (const [s, c, R, n] of [[1735, 0, 108, 46], [17050, 0, 122, 60], [28600, 0, 150, 40]]) for (let i = 0; i < n; i++) {
    const a = r() * 2 * Math.PI, q = R * (0.5 + 0.5 * Math.sqrt(r())), x = s + q * Math.cos(a), y = c + q * Math.sin(a);
    if (waterAt(x, y) < 5) continue;
    P(x, y, W - 0.3);
    lamp.push(3.6, 1.75, 0.6, 1.35);
    always.push(0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aLamp', new THREE.Float32BufferAttribute(lamp, 4));
  g.setAttribute('aAlways', new THREE.Float32BufferAttribute(always, 1));
  const m = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...light, uPixelRatio: pixelRatio }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  p.renderOrder = 2;
  p.name = 'open.lamps';
  return p;
}
