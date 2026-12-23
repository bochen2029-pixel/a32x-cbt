// autoland-path.js — the autoland's path as it stands in the sky: a gate every 200 m down the glide path, each a dot of
// deviation wide and high, two rails along their feet that show how the path curves with the wheel, a mark at the hover
// point with a line down from it, a ring round the pad, and lights on the deck that run toward it. All of it stands still in
// the Ring's turning frame (the group is hung on what turns), over whichever pad the approach is for. A gate lights as the
// craft goes through it, green within its dot and amber outside, and is gone behind. The geometry is autoland-math.js's;
// three draws in all. MIT.

import * as THREE from 'three';
import { DECIDE_OUT, FIX_OUT, GATE, gateCorners, gateList, overPad, padAngle, pathHeight, waysAt } from './autoland-math.js';
import { RING } from './core.js';
import { DECK } from './deck-hud.js';
import { add, scale } from './frames.js';

const LAID = 1;                             // the pad it is laid out over; turned about the axis for another
const D = RING.deck;
const KIND = { gate: 0, rail: 1, mark: 2 };
// What is guidance is magenta on this page, as in a cockpit: the path to follow, the director's cues.
const COLOURS = { gate: [1.0, 0.24, 0.76], decide: [1.0, 0.66, 0.24], fix: [0.45, 0.74, 1.0], rail: [1.0, 0.30, 0.80], mark: [1.0, 0.50, 0.88] };
const THROUGH = [0.26, 1.0, 0.45], WIDE = [1.0, 0.66, 0.28];

// ---- strokes: lines with a width in metres, never thinner on the screen than a pixel and a half -------------------
// Each is a ribbon turned to the eye, bright along its middle and soft at its sides, so that it reads as a tube of light
// on every tier, whether or not the tier has a glow pass.
const STROKE_VERTEX = /* glsl */ `
  attribute vec3 other;      // the stroke's far end from this one
  attribute vec4 lay;        // which side of it, which end (0, 1), its half-width m, metres of floor to the pad
  attribute vec2 what;       // KIND, and for a gate how it went: 0 ahead, 1 through, 2 outside
  attribute vec3 colour;
  uniform float uAt;         // the craft's own metres of floor to the pad
  uniform float uPixel;      // a pixel's size at a metre from the eye, m
  uniform float uShown;
  uniform float uClose;      // m from the eye within which a stroke goes: by a long lens, further
  varying vec3 vColour;
  varying float vAcross;
  varying float vBright;
  void main() {
    vec4 p = modelViewMatrix * vec4(position, 1.0), q = modelViewMatrix * vec4(other, 1.0);
    vec3 along = normalize(lay.y < 0.5 ? q.xyz - p.xyz : p.xyz - q.xyz);
    float far = length(p.xyz), least = 0.75 * uPixel * far, half_ = max(lay.z, least);
    vec3 out_ = cross(along, normalize(p.xyz));
    float turn = length(out_);
    out_ = turn > 1e-4 ? out_ / turn : vec3(0.0, 1.0, 0.0);
    p.xyz += out_ * lay.x * half_ * 3.4 + along * (lay.y < 0.5 ? -half_ : half_) * 0.9;
    float ahead = uAt - lay.w, kind = what.x;                       // metres before the craft; behind it, negative
    float near_ = exp(-max(ahead, 0.0) / 1100.0), behind = smoothstep(0.0, kind < 0.5 ? 40.0 : 80.0, -ahead);
    float b = 0.0;
    if (kind < 0.5) {                                                // a gate: the next the brightest, the far ones faint, and a flash as it is flown
      b = mix(0.30, 1.0, near_) * (1.0 - behind);
      b *= 1.0 + 1.5 * exp(-ahead * ahead / 900.0) * step(0.5, what.y);
    } else if (kind < 1.5) {                                         // the rails, fainter, and gone sooner
      b = mix(0.10, 0.42, exp(-max(ahead, 0.0) / 700.0)) * (1.0 - behind);
    } else {                                                         // the hover point's mark: once it is near enough to see, and out of the way of the craft on it
      b = 0.85 * smoothstep(2600.0, 1500.0, uAt) * smoothstep(8.0, 60.0, uAt);
    }
    vBright = b * uShown * min(1.0, 0.45 + 0.55 * lay.z / least) * smoothstep(0.4 * uClose, uClose, far);
    vColour = what.y > 1.5 ? vec3(${WIDE.join(', ')}) : what.y > 0.5 ? vec3(${THROUGH.map((v) => v.toFixed(2)).join(', ')}) : colour;
    vAcross = lay.x * 3.4;
    gl_Position = projectionMatrix * p;
    if (vBright < 0.004) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
  }`;
const STROKE_FRAGMENT = /* glsl */ `
  varying vec3 vColour;
  varying float vAcross;
  varying float vBright;
  uniform float uGain;
  void main() {
    float x = abs(vAcross), core = 1.0 - smoothstep(0.55, 1.15, x), halo = exp(-1.1 * x) * (1.0 - smoothstep(2.4, 3.4, x));
    vec3 c = mix(vColour, vec3(1.0), 0.16 * core);
    gl_FragColor = vec4(c * (core + 0.30 * halo) * vBright * uGain, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

function strokes(list) {
  const n = list.length, f = (k) => new Float32Array(n * 4 * k);
  const pos = f(3), other = f(3), lay = f(4), what = f(2), colour = f(3), idx = new Uint32Array(n * 6);
  list.forEach((t, i) => {
    for (let j = 0; j < 4; j++) {
      const k = i * 4 + j, end = j >> 1;
      pos.set(end ? t.b : t.a, k * 3);
      other.set(end ? t.a : t.b, k * 3);
      lay.set([j & 1 ? 1 : -1, end, t.w, t.s], k * 4);
      what.set([t.kind, 0], k * 2);
      colour.set(t.colour, k * 3);
    }
    idx.set([0, 1, 2, 2, 1, 3].map((q) => i * 4 + q), i * 6);
  });
  const g = new THREE.BufferGeometry();
  for (const [name, array, size] of [['position', pos, 3], ['other', other, 3], ['lay', lay, 4], ['what', what, 2], ['colour', colour, 3]]) g.setAttribute(name, new THREE.BufferAttribute(array, size));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

// The path's strokes over pad LAID: which of them are each gate's, for lighting it.
function pathStrokes(gates) {
  const list = [], of = [];
  const line = (a, b, w, s, kind, colour) => list.push({ a, b, w, s, kind, colour });
  for (const g of gates) {
    const c = gateCorners(LAID, g), colour = COLOURS[g.kind], from = list.length;
    for (let k = 0; k < 4; k++) line(c[k], c[(k + 1) % 4], g.kind === 'gate' ? 0.11 : 0.16, g.s, KIND.gate, colour);
    if (g.kind !== 'gate') {   // the fix and the decision point: a second frame round the first
      const d = gateCorners(LAID, g, GATE.w + 2.4, GATE.h + 2.4);
      for (let k = 0; k < 4; k++) line(d[k], d[(k + 1) % 4], 0.05, g.s, KIND.gate, colour);
    }
    of.push([from, list.length]);
  }
  // the rails, at the gates' feet, from the fix to 60 m short of the hover point: short pieces, so that they bend with the floor
  const STEP = 40;
  for (let s = FIX_OUT; s > 60 + STEP; s -= STEP) {
    for (const c of [-GATE.w / 2, GATE.w / 2]) {
      const p = (q) => overPad(LAID, q, pathHeight(q) - GATE.h / 2, c);
      line(p(s), p(s - STEP), 0.07, s - STEP / 2, KIND.rail, COLOURS.rail);
    }
  }
  // the hover point: a diamond over the pad, a circle at its height, and dashes down to the deck
  const mid = overPad(LAID, 0, DECK.hover), w = waysAt(mid), at = (e, n, u) => add(add(add(mid, scale(w.axis, e)), scale(w.spin, n)), scale(w.up, u));
  const tips = [[2.2, 0], [0, 2.2], [-2.2, 0], [0, -2.2]];
  tips.forEach(([e, n], k) => {
    const [e1, n1] = tips[(k + 1) % 4];
    line(at(e, n, 0), at(e1, n1, 0), 0.06, 0, KIND.mark, COLOURS.mark);
    line(at(e, n, 0), at(0, 0, 3), 0.06, 0, KIND.mark, COLOURS.mark);
    line(at(e, n, 0), at(0, 0, -3), 0.06, 0, KIND.mark, COLOURS.mark);
  });
  for (let k = 0; k < 24; k++) {
    const p = (j) => at(5 * Math.cos((j / 24) * 2 * Math.PI), 5 * Math.sin((j / 24) * 2 * Math.PI), 0);
    line(p(k), p(k + 1), 0.05, 0, KIND.mark, COLOURS.mark);
  }
  for (let u = -4; u > -DECK.hover + 1; u -= 2) line(at(0, 0, u), at(0, 0, u - 1), 0.05, 0, KIND.mark, COLOURS.mark);
  return { list, of };
}

// ---- the lights on the deck ----------------------------------------------------------------------------------------
// From the decision point to the pad: a short bar of three every 30 m down the middle, longer bars 150 and 300 m out, and a
// green one at the pad's edge; and a flash that runs down the middle to the pad twice a second, as an airport's do. None on
// another pad.
const LAMP = 30, RUN = 2;
export function lampList(pad) {
  const list = [], a = padAngle(pad);
  const clear = (s) => { for (let k = 0; k < D.pads; k++) if (k !== pad && Math.abs(a + s / RING.floor - padAngle(k)) * RING.floor < D.padRadius + 8) return false; return true; };
  const put = (s, c, colour, run, size) => list.push({ p: overPad(pad, s, 0.55, c), colour, run, size });
  const last = Math.floor(DECIDE_OUT / LAMP) * LAMP, first = D.padRadius + 20;
  for (let s = last; s >= first; s -= LAMP) {
    if (!clear(s)) continue;
    const run = (last - s) / (last - first);
    put(s, 0, [1, 0.96, 0.88], run, 2.6);
    for (const c of [-1.6, 1.6]) put(s, c, [1, 0.96, 0.88], -1, 1.7);
  }
  for (const [s, half, n] of [[150, 14, 5], [300, 20, 6]]) if (clear(s)) for (let k = 1; k <= n; k++) for (const j of [-1, 1]) put(s, (j * half * k) / n, [1, 0.93, 0.80], -1, 1.8);
  for (let k = -6; k <= 6; k++) put(D.padRadius + 5, k * 2.2, [0.35, 1, 0.55], -1, 2.0);
  return list;
}
const LAMP_VERTEX = /* glsl */ `
  attribute vec3 colour;
  attribute vec2 run;        // where the running flash meets it, 0 to 1 (under 0: it does not), and its size
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uShown;
  varying vec3 vColour;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float d = max(length(mv.xyz), 0.5);
    mv.xyz *= 1.0 - min(0.4, (0.25 + 0.003 * d) / d);         // a little toward the eye, out of the plating
    float f = fract(uTime * ${RUN.toFixed(1)} - run.x), flash = run.x < 0.0 ? 0.0 : exp(-f * 16.0) + exp(-(1.0 - f) * 60.0);
    vColour = colour * (0.9 + 5.0 * flash) * uShown;
    gl_PointSize = max(1.2, run.y * clamp(pow(900.0 / d, 0.45), 0.7, 4.5) * (1.0 + 0.9 * flash)) * uPixelRatio;
    gl_Position = projectionMatrix * mv;
    if (uShown < 0.01) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
  }`;
const LAMP_FRAGMENT = /* glsl */ `
  varying vec3 vColour;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r2 = dot(p, p);
    if (r2 > 1.0) discard;
    gl_FragColor = vec4(vColour * (exp(-r2 * 9.0) + 0.22 * exp(-r2 * 2.5)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

function lampsGeometry(list) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((l) => l.p), 3));
  g.setAttribute('colour', new THREE.Float32BufferAttribute(list.flatMap((l) => l.colour), 3));
  g.setAttribute('run', new THREE.Float32BufferAttribute(list.flatMap((l) => [l.run, l.size]), 2));
  return g;
}

// ---- the pad's ring --------------------------------------------------------------------------------------------------
// Laid on the deck round the pad: a bright line at its edge, the touchdown's own circle, and a wave going out from it.
const PAD_VERTEX = /* glsl */ `
  varying vec2 vAt;
  uniform float uHalf;
  void main() { vAt = (uv * 2.0 - 1.0) * uHalf; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const PAD_FRAGMENT = /* glsl */ `
  varying vec2 vAt;
  uniform float uTime;
  uniform float uShown;
  uniform float uNear;       // 1 when the craft is over it: the wave stops, the touchdown's circle comes up
  float line(float r, float at, float w) { float f = max(fwidth(r), 1e-3); return 1.0 - smoothstep(max(w, 0.5 * f), max(w, 0.5 * f) + f + 0.10, abs(r - at)); }
  void main() {
    float r = length(vAt), w = fract(uTime * 0.55), wave = line(r, mix(${(D.padRadius + 2).toFixed(1)}, ${(D.padRadius + 15).toFixed(1)}, w), 0.22) * (1.0 - w) * (1.0 - uNear);
    float a = atan(vAt.y, vAt.x), dash = step(0.5, fract(a * 24.0 / 6.2831853));
    vec3 c = vec3(${COLOURS.gate.map((v) => v.toFixed(2)).join(', ')}) * (0.85 * line(r, ${(D.padRadius + 2).toFixed(1)}, 0.14) + 0.7 * wave)
      + vec3(0.42, 1.0, 0.58) * line(r, ${DECK.tolOff.toFixed(1)}, 0.16) * (0.25 + 0.9 * uNear) * mix(1.0, dash, 0.7);
    gl_FragColor = vec4(c * uShown, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
const PAD_HALF = D.padRadius + 17;

export class SkyPath {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'autoland path';
    this.group.visible = false;
    this.gates = gateList();
    const { list, of } = pathStrokes(this.gates);
    this.of = of;
    const light = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    this.uniforms = { uAt: { value: 1e6 }, uPixel: { value: 0.001 }, uShown: { value: 0 }, uTime: { value: 0 }, uClose: { value: 20 }, uGain: { value: 1.3 }, uPixelRatio: { value: 1 }, uNear: { value: 0 }, uHalf: { value: PAD_HALF } };
    const U = this.uniforms, pick = (...names) => Object.fromEntries(names.map((n) => [n, U[n]]));
    this.lines = new THREE.Mesh(strokes(list), new THREE.ShaderMaterial({ ...light, side: THREE.DoubleSide, vertexShader: STROKE_VERTEX, fragmentShader: STROKE_FRAGMENT, uniforms: pick('uAt', 'uPixel', 'uShown', 'uClose', 'uGain') }));
    this.lamps = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ ...light, vertexShader: LAMP_VERTEX, fragmentShader: LAMP_FRAGMENT, uniforms: pick('uTime', 'uPixelRatio', 'uShown') }));
    const w = waysAt(overPad(LAID, 0, 0)), plane = new THREE.PlaneGeometry(2 * PAD_HALF, 2 * PAD_HALF);
    plane.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(...scale(w.axis, -1)), new THREE.Vector3(...w.spin), new THREE.Vector3(...w.up)).setPosition(...overPad(LAID, 0, 0.55)));
    this.pad = new THREE.Mesh(plane, new THREE.ShaderMaterial({ ...light, side: THREE.DoubleSide, vertexShader: PAD_VERTEX, fragmentShader: PAD_FRAGMENT, uniforms: pick('uTime', 'uShown', 'uNear', 'uHalf') }));
    for (const m of [this.lines, this.lamps, this.pad]) { m.frustumCulled = false; m.renderOrder = 3; }
    this.turned = new THREE.Group();   // the path and the pad's ring turn to the pad asked for; the lamps are laid for each
    this.turned.add(this.lines, this.pad);
    this.group.add(this.turned, this.lamps);
    this.over = null;
  }

  // Over which pad.
  aim(pad) {
    if (pad === this.over) return;
    this.over = pad;
    this.turned.rotation.y = padAngle(pad) - padAngle(LAID);
    this.lamps.geometry.dispose();
    this.lamps.geometry = lampsGeometry(lampList(pad));
    this.fresh();
  }

  // Every gate ahead again.
  fresh() { this.gates.forEach((_, i) => this.light(i, 0)); }

  // A gate flown: 1 through it, 2 outside it, 0 ahead.
  light(i, how) {
    const a = this.lines.geometry.attributes.what, [from, to] = this.of[i];
    for (let k = from * 4; k < to * 4; k++) a.setY(k, how);
    a.needsUpdate = true;
  }

  // at: the craft's metres of floor to the pad; shown: 0 to 1; t: seconds, for the lights; pixel: a pixel's size at a metre;
  // ratio: the drawing buffer's pixels per CSS pixel; near: 1 when the craft is over the pad; close: m from the eye within which
  // the strokes go; gain: how bright the tier draws it.
  update({ at, shown, t, pixel, ratio, near = 0, close = 20, gain = 1.3 }) {
    this.group.visible = shown > 0.01;
    if (!this.group.visible) return;
    const U = this.uniforms;
    U.uAt.value = at; U.uShown.value = shown; U.uTime.value = t; U.uPixel.value = pixel; U.uPixelRatio.value = ratio; U.uNear.value = near; U.uClose.value = close; U.uGain.value = gain;
  }
}
