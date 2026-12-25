// The flight deck's lamps as they are looked at: the ones set flush in the plating (a pad's rim, the thread that runs up the
// deck to the pad that is yours, the way's edges, the taxi ways), the masts' heads, the posts'. How bright each is at a moment
// is one piece of GLSL (LAMP_LEVELS), used by the lamps' points here and by the plating's shader for the light round each
// (ring-deck-floor.js), so that a lamp and its light never disagree. One draw. MIT.

import * as THREE from 'three';
import { FLUSH, HALF_S, LIGHT, MASTS, PADS, THREAD_STEP, flush, inRing, lamps } from './ring-deck-plan.js';
import { RING_LIGHT } from './ring-light.js';

const f = (x) => { const t = Number(x).toFixed(5).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };
export const BEAT = 120;                     // s: every rhythm below goes a whole number of times into this
export const RUN = { every: 2.4, speed: 330, tail: 62 };   // the thread: s from one run to the next, m/s, m of glow behind its head

export function deckUniforms() {
  return {
    uPad: { value: new THREE.Vector3(0.3, 0.3, 0.3) },      // each pad's floods, 0 to 1
    uYours: { value: new THREE.Vector4(-1, 0, 0, 0) },      // the pad that is yours (-1 none), how much it is looked for (0 to 1), whether the craft is down on it, s since
    uDay: { value: 1 },                                     // whether the Sun can reach the deck now
    uBeat: { value: 0 },                                    // the flight's clock, s, over and over in BEAT
    uSway: { value: new THREE.Vector4(0, 0, 0, 0) },        // the masts' heads, swung by the blast: m along and across, at two of the four
  };
}

export const LAMP_LEVELS = /* glsl */ `
  #ifndef DAY_SAID
  #define DAY_SAID
  uniform float uDay;          // 0 while no Sun can reach the deck at all: then nothing is asked about it, and it is night there
  #endif
  // the deck's evening: the open Ring's own (ring-light.js, dusk), and night while the Earth is between it and the Sun
  float deckDusk(float sunUp) { return uDay > 0.5 ? dusk(sunUp) : 1.0; }
  uniform vec3 uPad;
  uniform vec4 uYours;
  uniform float uBeat;
  const vec3 LAMP_FLOOD = vec3(${LIGHT.pad.map(f).join(', ')});           // the pads' floods
  const vec3 LAMP_YOURS = vec3(0.32, 1.0, 0.5), LAMP_OTHER = vec3(0.42, 0.62, 1.0), LAMP_WHITE = vec3(1.0, 0.93, 0.8), LAMP_BLUE = vec3(0.07, 0.2, 1.0), LAMP_TAXI = vec3(0.1, 0.85, 0.34);
  float padS(float k) { return (k - ${f((PADS.length - 1) / 2)}) * ${f(PADS.length > 1 ? PADS[1] - PADS[0] : 0)}; }
  // The thread's light at s: a run of light from the deck's end up to the pad that is yours, over and over.
  float runAt(float s) {
    float to = padS(uYours.x) + 33.0, head = ${f(HALF_S)} - fract(uBeat / ${f(RUN.every)}) * ${f(RUN.every * RUN.speed)}, behind = s - head;
    if (s < to) return 0.0;
    float go = behind > 0.0 ? exp(-behind / ${f(RUN.tail)}) : smoothstep(-8.0, 0.0, behind);
    return go;
  }
  // A flush lamp's colour and strength: kind as FLUSH has them, k its pad, at its place in its kind.
  vec3 lampLevel(float kind, float k, float at) {
    float mine = 1.0 - step(0.5, abs(k - uYours.x)), beat = fract(uBeat * 0.75);
    if (kind < 0.5) {                                                    // a pad's rim: yours beats, and holds once you are down
      float pulse = mix(0.3 + 0.9 * exp(-3.2 * beat), 0.95, uYours.z);
      return mix(LAMP_OTHER * 0.16, LAMP_YOURS * pulse, mine * uYours.y);
    }
    if (kind < 1.5) {                                                    // its inner ring: the beat again, a third of one later: drawn inward
      float pulse = mix(0.25 + 0.95 * exp(-3.2 * fract(beat - 0.3)), 0.8, uYours.z);
      return mix(LAMP_OTHER * 0.1, LAMP_YOURS * pulse, mine * uYours.y);
    }
    if (kind < 2.5) return LAMP_WHITE * mix(0.1, 0.1 + 1.6 * runAt(at) * (1.0 - uYours.z), uYours.y);
    if (kind < 3.5) return LAMP_WHITE * mix(0.06, 0.25 + 1.4 * runAt(padS(k) + at), mine * uYours.y * (1.0 - uYours.z));
    if (kind < 4.5) return LAMP_BLUE * 0.62;
    if (kind < 5.5) return LAMP_BLUE * 0.4;
    return LAMP_TAXI * mix(0.07, 0.6 + 0.5 * exp(-3.0 * fract(uBeat * 0.5 - at / 96.0)), mine * uYours.z);   // the taxi way of the pad you stand on, running to the hangars
  }
`;

const VERTEX = /* glsl */ `
  ${RING_LIGHT}
  ${LAMP_LEVELS}
  attribute vec4 aLamp;        // kind (below 7 flush, 7 a mast's head, 8 a post's, 9 a fixed one), its pad, its place, its size, m
  attribute vec3 aTint;        // a fixed one's colour
  uniform float uPixelRatio;
  uniform float uPixel;        // rad to a pixel
  uniform float uMirrored;     // 1 while this is drawn for the plating to mirror: then the lamps sunk in it are left out
  varying vec3 vColour;
  void main() {
    vec3 p = position, up = upAt(p);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float d = max(length(mv.xyz), 0.3), kind = aLamp.x, night = deckDusk(dot(up, uSun));
    vec3 light;
    float size = aLamp.w, low = clamp(dot(normalize(uEye - p), up), 0.0, 1.0);
    if (kind < 6.5) {
      light = lampLevel(kind, aLamp.y, aLamp.z) * 6.0;
      light *= 0.35 + 0.65 * smoothstep(0.0, 0.03, low);                                  // sunk in the plating: less of it from the very side
      light *= smoothstep(22.0, 75.0, d);                                                 // near by the plating draws the lens itself
    } else if (kind < 7.5) {
      vec3 level = uPad;
      float k = aLamp.y < 0.5 ? level.x : aLamp.y < 1.5 ? level.y : level.z;
      light = LAMP_FLOOD * (0.6 + 10.0 * k) * night;
    } else light = aTint * mix(1.0, night, step(8.5, kind) < 0.5 ? 1.0 : 0.0);
    mv.xyz *= kind < 6.5 ? 0.94 : 1.0 - min(0.5, (0.12 + 0.003 * d) / d);                  // a flush one well clear of the plating, that would cut it in half
    // as large as it is near by; from far a few pixels, giving less the further off
    float own = size / (d * uPixel), seen = max(own, uPixelRatio * clamp(1.5 * pow(700.0 / d, 0.3), 1.2, 3.0));
    vColour = light * clamp(pow(2200.0 / d, 0.75), 0.12, 1.0);
    gl_PointSize = min(seen * 2.0, 220.0);
    gl_Position = projectionMatrix * mv;
    if (max(light.r, max(light.g, light.b)) < 0.02 || (uMirrored > 0.5 && kind < 6.5)) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
  }
`;
const FRAGMENT = /* glsl */ `
  varying vec3 vColour;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r2 = dot(p, p);
    if (r2 > 1.0) discard;
    gl_FragColor = vec4(vColour * (exp(-r2 * 5.5) - 0.004), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// more: other fixed lamps, { at: [s, c, h], colour, size, always }
export function lampPoints(light, deck, pixel, more = []) {
  const pos = [], lamp = [], tint = [];
  const put = (s, c, h, kind, pad, at, size, colour = [0, 0, 0]) => { pos.push(...inRing(s, c, h)); lamp.push(kind, pad, at, size); tint.push(...colour); };
  for (const l of flush()) put(l.s, l.c, 0.06, l.kind, l.pad, l.at, l.kind === FLUSH.taxi || l.kind === FLUSH.far ? 0.3 : 0.42);
  for (const m of MASTS) put(m.head[0], m.head[1], m.head[2], 7, m.pad, 0, 2.6);
  for (const l of lamps()) if (l.post) put(l.s, l.c, l.h, 8, 0, 0, 0.7, l.colour.map((v) => v * (l.h > 10 ? 5 : 2.6)));
  for (const l of more) put(...l.at, l.always ? 9 : 8, 0, 0, l.size, l.colour);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aLamp', new THREE.Float32BufferAttribute(lamp, 4));
  g.setAttribute('aTint', new THREE.Float32BufferAttribute(tint, 3));
  const p = new THREE.Points(g, lampMaterial(light, deck, pixel));
  p.frustumCulled = false;
  p.renderOrder = 3;
  p.name = 'deck.lamps';
  return p;
}
const lampMaterial = (light, deck, pixel) => new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...light, ...deck, ...pixel }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });   // light added, and the picture's alpha left alone

// The lamps that go about: the trucks' head lamps and their turning ones, put where they are each frame.
export class MovingLamps {
  constructor(material, most = 120) {
    const g = new THREE.BufferGeometry(), at = (k) => new THREE.BufferAttribute(new Float32Array(most * k), k).setUsage(THREE.DynamicDrawUsage);
    this.at = { position: at(3), aLamp: at(4), aTint: at(3) };
    for (const [k, a] of Object.entries(this.at)) g.setAttribute(k, a);
    this.most = most;
    this.points = new THREE.Points(g, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
    this.points.name = 'deck.moving';
    this.n = 0;
  }
  begin() { this.n = 0; }
  // at (s, c, h), of this colour, size m; always: lit by day as by night
  put(s, c, h, colour, size, always = false) {
    if (this.n >= this.most) return;
    this.at.position.array.set(inRing(s, c, h), this.n * 3);
    this.at.aLamp.array.set([always ? 9 : 8, 0, 0, size], this.n * 4);
    this.at.aTint.array.set(colour, this.n * 3);
    this.n++;
  }
  end() { this.points.geometry.setDrawRange(0, this.n); this.points.visible = this.n > 0; for (const a of Object.values(this.at)) a.needsUpdate = true; }
  dispose() { this.points.geometry.dispose(); }
}
export { THREAD_STEP };
