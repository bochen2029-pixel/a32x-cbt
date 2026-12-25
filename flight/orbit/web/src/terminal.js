// terminal.js — the maintenance terminal in the back corner of the hangar by the deck: an old screen on the bench, left
// running a particle wind tunnel that runs backwards (terminal-gas.js says what it is, and that it is a lattice gas's
// caricature of a wind tunnel and not one), and a strip of tape under it with a line somebody wrote. Lean in (E), and Space
// scatters and runs it and R turns it round; however long it has run, run back it gathers itself into the letters it began as.
// It goes on running while nobody looks. Everything here is made by code. MIT.
//
// It stands in the ring's frame, in a scene of its own that walk-view.js draws with the near world. Its light is its own:
// the glass gives light and the case is lit by it, and by what of the hangar's reaches it (room, 0 to 1).

import * as THREE from 'three';
import { NOSE, TAIL, halfSpan } from './craft-shape.js';
import { mergeStatic } from './merge.js';
import { rng } from './paint.js';
import { Gas, TUNNEL, begin, planform } from './terminal-gas.js';
import { dots, glyph, handwriting } from './terminal-type.js';
import { SCREEN, screenPose } from './walk-math.js';

export const TAPE = 'Let it run a while. Then try R.';
const TOP = 12, FOOT = 12;                                   // dots over and under the tunnel, for a line of words each
export const FACE = { w: TUNNEL.w, h: TUNNEL.h + TOP + FOOT };   // the screen's dots
const STEPS = [1, 2, 4, 8, 16, 32];                          // steps a frame at sixty frames a second, as it gets going
const GATHER = 260;                                          // steps from home, coming back, at which it slows to be seen

// ---- the screen: what the gas shows, as light in a phosphor that is slow to go out ----------------

export class Screen {
  constructor() {
    this.gas = begin(new Gas(TUNNEL.w, TUNNEL.h, planform(halfSpan, { nose: NOSE, tail: TAIL })), glyph);
    this.particles = this.gas.count();
    this.way = 0;                       // 1 running on, -1 back, 0 standing
    this.ran = 0;                       // s it has run this way
    this.due = 0;
    this.far = 0;                       // the most steps it has been from home
    this.clock = 0;
    this.light = new Float32Array(FACE.w * FACE.h);
    this.bytes = new Uint8Array(FACE.w * FACE.h * 4).fill(255);
    // the body's edge, drawn: a cell of it with the open beside it
    const g = this.gas, solid = (x, y) => x >= 0 && y >= 0 && x < g.w && y < g.h && g.solid(x, y);
    this.edge = [];
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (solid(x, y) && !(solid(x - 1, y) && solid(x + 1, y) && solid(x, y - 1) && solid(x, y + 1))) this.edge.push((y + TOP) * FACE.w + x);
    this.paint(1);
  }

  key(k) {
    if (k === ' ') { this.turn(1); return true; }
    if (k === 'r') { this.turn(this.way > 0 || (this.way === 0 && this.gas.steps > 0) ? -1 : 1); return true; }
    return false;
  }
  turn(way) { if (way < 0 && this.gas.steps === 0) return; if (way !== this.way) { this.way = way; this.ran = 0; } }

  // Steps a sixtieth of a second just now: it gathers speed, and coming home slows to be seen.
  pace() {
    const k = STEPS[Math.min(STEPS.length - 1, Math.floor(this.ran / 2.2))];
    return this.way < 0 && this.gas.steps < GATHER ? Math.min(k, 1 + Math.floor(this.gas.steps / 90)) : k;
  }

  update(dt) {
    this.clock += dt;
    if (this.way !== 0) {
      this.ran += dt;
      this.due += Math.min(dt, 0.1) * 60 * this.pace();
      let n = Math.floor(this.due);
      this.due -= n;
      if (this.way < 0 && n >= this.gas.steps) { n = this.gas.steps; }
      this.gas.run(this.way * n);
      this.far = Math.max(this.far, this.gas.steps);
      if (this.way < 0 && this.gas.steps === 0) { this.way = 0; this.home = true; this.due = 0; }
      if (this.way > 0) this.home = false;
    }
    this.paint(dt);
  }

  // The dots' light: what a cell holds lights it, and the phosphor lets it go over a few frames.
  paint(dt) {
    const { gas, light } = this, keep = Math.exp(-dt / 0.055), [e, n, w, s] = gas.planes, row = gas.row, W = FACE.w;
    for (let y = 0; y < gas.h; y++) {
      for (let q = 0; q < row; q++) {
        const i = y * row + q, a = e[i], b = n[i], c = w[i], d = s[i];
        let at = (y + TOP) * W + q * 32;
        for (let x = 0; x < 32; x++, at++) {
          const many = ((a >>> x) & 1) + ((b >>> x) & 1) + ((c >>> x) & 1) + ((d >>> x) & 1), now = many * 0.23;
          const was = light[at] * keep;
          light[at] = now > was ? now : was;
        }
      }
    }
    for (const k of this.edge) light[k] = 0.95;
    // the lines of words, over and under it
    for (let i = 0; i < TOP * W; i++) light[i] *= keep;
    for (let i = (FACE.h - FOOT) * W; i < FACE.h * W; i++) light[i] *= keep;
    const write = (text, x, y) => dots(text, x, y, (u, v) => { if (u >= 0 && u < W) light[v * W + u] = 0.85; });
    const doing = this.way > 0 ? 'FORWARD' : this.way < 0 ? 'BACK' : this.home ? 'HOME: EVERY ONE OF THEM' : gas.steps ? 'STANDING' : 'READY';
    write(`STEP ${String(gas.steps).padStart(7, '0')}`, 4, 2);
    write(`${this.particles} PARTICLES`, 96, 2);
    write(doing, W - 4 - doing.length * 6, 2);
    write('SPACE: SCATTER AND RUN', 4, FACE.h - 9);
    write('R: REVERSE', 168, FACE.h - 9);
    if (Math.floor(this.clock * 1.6) % 2 === 0) for (let v = 0; v < 7; v++) for (let u = 0; u < 5; u++) light[(FACE.h - 9 + v) * W + 240 + u] = 0.85;
    const bytes = this.bytes;
    for (let i = 0, k = 0; i < light.length; i++, k += 4) bytes[k] = light[i] >= 1 ? 255 : light[i] * 255;
  }
}

// ---- the thing on the bench -----------------------------------------------------------------------

const f = (x) => Number(x).toFixed(4);
const COMMON = /* glsl */ `
  uniform float uOn;        // the tube's light, 0 to 1
  uniform float uRoom;      // the hangar's
  uniform vec3 uGlow;       // the tube's colour
  uniform float uMean;      // how much of the tube is lit
`;
const VERTEX = /* glsl */ `
  varying vec3 vAt;
  varying vec3 vNormal;
  varying vec2 vUv;
  varying vec3 vEye;
  #ifdef USE_INSTANCING
  varying float vKey;
  #endif
  void main() {
    vec4 at = vec4(position, 1.0);
    vec3 n = normal;
    #ifdef USE_INSTANCING
      at = instanceMatrix * at;
      vKey = float(gl_InstanceID);
    #endif
    vAt = at.xyz;
    vNormal = n;
    vUv = uv;
    vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * at;
  }
`;
// In the terminal's own axes: x to the reader's right, y up, z out toward them, the glass's middle at the origin.
const CASE = /* glsl */ `
  ${COMMON}
  uniform vec3 uColour;
  uniform float uGrain;
  varying vec3 vAt;
  varying vec3 vNormal;
  varying vec2 vUv;
  varying vec3 vEye;
  #ifdef USE_INSTANCING
  varying float vKey;
  #endif
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  void main() {
    vec3 n = normalize(vNormal), albedo = uColour;
    albedo *= 0.94 + 0.12 * hash(floor(vAt * 900.0)) * uGrain;
    #ifdef USE_INSTANCING
      // the two keys that are used are the two that are worn
      float used = step(abs(vKey - KEY_R), 0.5) + step(abs(vKey - KEY_SPACE), 0.5);
      albedo = mix(albedo, vec3(0.62, 0.58, 0.47), used * 0.55);
      if (n.y > 0.5) albedo *= 0.8 + 0.2 * smoothstep(0.5, 0.42, max(abs(vUv.x - 0.5), abs(vUv.y - 0.5)));
    #endif
    // the room's light, from up and a little in front; the tube's, from the glass, falling off with the distance
    vec3 light = uRoom * vec3(0.95, 0.97, 1.0) * (0.30 + 0.70 * max(dot(n, normalize(vec3(0.25, 0.85, 0.45))), 0.0));
    vec3 to = vec3(clamp(vAt.x, ${f(-SCREEN.wide / 2)}, ${f(SCREEN.wide / 2)}), clamp(vAt.y, ${f(-SCREEN.tall / 2)}, ${f(SCREEN.tall / 2)}), 0.03) - vAt;
    float d = length(to);
    light += uGlow * uOn * (0.25 + uMean) * 0.05 * max(dot(n, to / max(d, 1e-3)), 0.0) / (0.02 + d * d);
    gl_FragColor = vec4(albedo * light, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
const GLASS = /* glsl */ `
  ${COMMON}
  uniform sampler2D uDots;
  varying vec3 vAt;
  varying vec3 vNormal;
  varying vec2 vUv;
  varying vec3 vEye;
  const vec2 DOTS = vec2(${f(FACE.w)}, ${f(FACE.h)});
  void main() {
    // the picture bows a little, as the tube does, and stops short of the glass's edge
    vec2 q = vUv * 2.0 - 1.0;
    vec2 r = q * (1.0 + 0.035 * dot(q.yx, q.yx)) * 1.035, uv = r * 0.5 + 0.5;
    float inside = smoothstep(1.0, 0.985, abs(r.x)) * smoothstep(1.0, 0.985, abs(r.y));
    vec2 p = vec2(uv.x, 1.0 - uv.y) * DOTS;
    // each dot a soft round one while they are big enough to be seen apart, their mean while they are not
    vec2 fw = fwidth(p);
    float near = 1.0 - smoothstep(0.35, 0.9, max(fw.x, fw.y));
    vec2 cell = fract(p) - 0.5;
    float v = texture2D(uDots, (floor(p) + 0.5) / DOTS).r, soft = texture2D(uDots, p / DOTS).r;
    float dot_ = exp(-dot(cell, cell) * 5.5) * 1.55;
    float light = mix(soft, v * dot_, near);
    light += 0.10 * soft;                                      // the light that spreads in the glass
    float edge = 1.0 - 0.42 * dot(q, q) * 0.5;
    vec3 colour = uGlow * uOn * (light * light * 0.9 + light * 0.75 + 0.012) * inside * edge * 1.9;
    // the glass over it: dark, and what of the room it gives back
    vec3 n = normalize(vNormal + vec3(q * 0.16, 0.0)), e = normalize(vEye - vAt);
    float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, e), 0.0), 5.0);
    vec3 back = reflect(-e, n);
    float lamp = smoothstep(0.93, 0.995, dot(back, normalize(vec3(0.35, 0.80, 0.49))));   // a hangar light in it
    colour += uRoom * (vec3(0.012, 0.014, 0.014) + fres * vec3(0.10, 0.11, 0.12) * (0.4 + 0.6 * max(back.y, 0.0)) + vec3(0.16, 0.17, 0.18) * lamp);
    gl_FragColor = vec4(colour, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
const PAPER = /* glsl */ `
  ${COMMON}
  uniform sampler2D uInk;
  varying vec3 vAt;
  varying vec3 vNormal;
  varying vec2 vUv;
  varying vec3 vEye;
  float hash(vec2 p) { p = fract(p * vec2(0.3183099, 0.3678794) + 0.1); p *= 19.0; return fract(p.x * p.y * (p.x + p.y)); }
  float noise(vec2 p) { vec2 i = floor(p), u = fract(p); u = u * u * (3.0 - 2.0 * u); return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
  void main() {
    // masking tape: crinkled across, a little see-through, its ends torn
    float torn = 0.010 * noise(vec2(vUv.y * 40.0, 3.0)) + 0.004 * noise(vec2(vUv.y * 160.0, 9.0));
    if (vUv.x < torn || vUv.x > 1.0 - torn * 1.3) discard;
    float crepe = noise(vec2(vUv.x * 620.0, vUv.y * 9.0)), stain = noise(vUv * vec2(26.0, 3.0));
    vec3 albedo = vec3(0.69, 0.60, 0.41) * (0.86 + 0.16 * crepe) * (0.90 + 0.14 * stain);
    float ink = texture2D(uInk, vUv).r;
    albedo = mix(albedo, vec3(0.045, 0.05, 0.075), ink * (0.86 + 0.14 * crepe));
    vec3 light = uRoom * vec3(0.95, 0.97, 1.0) * 0.62;
    light += uGlow * uOn * (0.25 + uMean) * 0.55 * smoothstep(-0.05, 0.02, vAt.z);
    gl_FragColor = vec4(albedo * light, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// The words on the tape, as a texture: a felt pen's strokes, wider where the hand slows.
function tapeInk(w = 768, h = 80) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d'), r = rng(41), { strokes, wide } = handwriting(TAPE, r);
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  const size = Math.min((w * 0.93) / wide, h * 0.56), x0 = w * 0.035, y0 = h * 0.17;
  g.strokeStyle = '#fff';
  g.lineCap = g.lineJoin = 'round';
  for (const s of strokes) {
    g.lineWidth = size * (0.088 + 0.02 * r());
    g.beginPath();
    g.moveTo(x0 + s[0][0] * size, y0 + s[0][1] * size);
    for (let i = 1; i < s.length; i++) {   // through the points, rounded at each
      const [x, y] = s[i], next = s[i + 1];
      if (next) g.quadraticCurveTo(x0 + x * size, y0 + y * size, x0 + ((x + next[0]) / 2) * size, y0 + ((y + next[1]) / 2) * size);
      else g.lineTo(x0 + x * size, y0 + y * size);
    }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  return t;
}

// The keyboard: its keys in rows, [row, first key's middle in keys, the keys' widths]. Which of them are R and the bar.
function keys() {
  const out = [], rows = [
    [0, Array(13).fill(1)], [1, [1.5, ...Array(12).fill(1)]], [2, [1.8, ...Array(11).fill(1), 1.2]], [3, [2.3, ...Array(10).fill(1), 1.7]], [4, [1.4, 1.4, 6.6, 1.4, 1.4]],
  ];
  const pitch = 0.0215;
  for (const [k, widths] of rows) {
    const all = widths.reduce((a, b) => a + b, 0);
    let x = -all / 2;
    for (const w of widths) { out.push({ x: (x + w / 2) * pitch, z: k * pitch, w: w * pitch - 0.0028, d: pitch - 0.0028 }); x += w; }
  }
  return { list: out, r: 13 + 4, space: 13 + 13 + 13 + 12 + 2 };   // R is the fifth key of the second row
}

// A box with its long edges cut, for a small part: w by h by d about (x, y, z).
function slab(w, h, d, x = 0, y = 0, z = 0, cut = 0.012) {
  const shape = new THREE.Shape(), a = w / 2 - cut, b = h / 2 - cut;
  shape.moveTo(-a, -h / 2); shape.lineTo(a, -h / 2); shape.lineTo(w / 2, -b); shape.lineTo(w / 2, b); shape.lineTo(a, h / 2); shape.lineTo(-a, h / 2); shape.lineTo(-w / 2, b); shape.lineTo(-w / 2, -b); shape.lineTo(-a, -h / 2);
  return new THREE.ExtrudeGeometry(shape, { depth: d - 2 * cut, bevelEnabled: true, bevelThickness: cut, bevelSize: 0, bevelSegments: 1 }).translate(x, y, z - d / 2 + cut);
}

// A moulding: rounded rectangles one behind another, each { z, w, h, y, r } (r its corners'), skinned from the first to
// the last; round its corners it is smooth, and from one to the next it has an edge. shut: the last is closed over.
function moulding(rings, shut = true, per = 6) {
  const round = ({ z, w, h, y = 0, r }) => {
    const out = [];
    for (const [cx, cy, from] of [[w / 2 - r, h / 2 - r, 0], [r - w / 2, h / 2 - r, 1], [r - w / 2, r - h / 2, 2], [w / 2 - r, r - h / 2, 3]]) {
      for (let k = 0; k <= per; k++) { const a = ((from + k / per) * Math.PI) / 2; out.push([cx + r * Math.cos(a), y + cy + r * Math.sin(a), z, Math.cos(a), Math.sin(a)]); }
    }
    return out;
  };
  const at = [], n = [], idx = [], all = rings.map(round), m = all[0].length;
  for (let j = 0; j + 1 < all.length; j++) {
    const a = all[j], b = all[j + 1], base = at.length / 3;
    for (let k = 0; k < m; k++) {
      // the slope between the two, along the way out at this corner
      const out = (b[k][0] - a[k][0]) * a[k][3] + (b[k][1] - a[k][1]) * a[k][4], deep = b[k][2] - a[k][2], l = Math.hypot(out, deep) || 1;
      const nx = (-deep / l) * a[k][3], ny = (-deep / l) * a[k][4], nz = out / l;
      for (const q of [a[k], b[k]]) { at.push(q[0], q[1], q[2]); n.push(nx, ny, nz); }
    }
    for (let k = 0; k < m; k++) { const p = base + 2 * k, q = base + 2 * ((k + 1) % m); idx.push(p, p + 1, q, q, p + 1, q + 1); }
  }
  if (shut) {
    const last = all[all.length - 1], base = at.length / 3;
    for (const q of last) { at.push(q[0], q[1], q[2]); n.push(0, 0, -1); }
    for (let k = 1; k + 1 < m; k++) idx.push(base, base + k + 1, base + k);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((at.length / 3) * 2), 2));
  g.setIndex(idx);
  return g;
}

export class Terminal {
  constructor() {
    this.pose = screenPose();
    this.screen = new Screen();
    this.scene = new THREE.Scene();
    this.group = new THREE.Group();
    this.scene.add(this.group);
    const p = this.pose, x = new THREE.Vector3().crossVectors(new THREE.Vector3(...p.top), new THREE.Vector3(...p.face));
    this.group.position.set(...p.at);
    this.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3(...p.top), new THREE.Vector3(...p.face)));
    this.dots = new THREE.DataTexture(this.screen.bytes, FACE.w, FACE.h, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.dots.minFilter = this.dots.magFilter = THREE.LinearFilter;
    this.dots.needsUpdate = true;
    const shared = { uOn: { value: 1 }, uRoom: { value: 0.35 }, uGlow: { value: new THREE.Vector3(1.0, 0.56, 0.13) }, uMean: { value: 0.1 } };   // amber
    this.shared = shared;
    const K = keys();
    const shaded = (colour, more = {}, grain = 1) => new THREE.ShaderMaterial({ uniforms: { ...shared, uColour: { value: new THREE.Vector3(...colour) }, uGrain: { value: grain } }, vertexShader: VERTEX, fragmentShader: CASE, ...more });
    const beige = shaded([0.55, 0.52, 0.43]), dark = shaded([0.05, 0.052, 0.05]), steel = shaded([0.2, 0.205, 0.21]);
    const add = (g, m) => { const mesh = new THREE.Mesh(g, m); this.group.add(mesh); return mesh; };
    const W = SCREEN.wide, H = SCREEN.tall;
    // the case, one moulding from the glass's edge out over the frame and back to where the tube's neck ends; vents, a foot
    const rim = 0.034, chin = 0.064, up = (rim - chin) / 2, w1 = W + 2 * rim, h1 = H + rim + chin, front = 0.044;
    add(moulding([
      { z: 0.0, w: W + 0.002, h: H + 0.002, r: 0.012 }, { z: front - 0.006, w: W + 0.014, h: H + 0.014, r: 0.015 }, { z: front, w: W + 0.024, h: H + 0.024, r: 0.018 },
      { z: front, w: w1 - 0.012, h: h1 - 0.012, y: up, r: 0.018 }, { z: front - 0.006, w: w1, h: h1, y: up, r: 0.022 }, { z: -0.04, w: w1, h: h1, y: up, r: 0.022 },
      { z: -0.042, w: w1 - 0.014, h: h1 - 0.014, y: up, r: 0.018 }, { z: -0.17, w: w1 - 0.03, h: h1 - 0.03, y: up, r: 0.02 },
      { z: -0.3, w: 0.27, h: 0.22, y: -0.02, r: 0.02 }, { z: -0.36, w: 0.25, h: 0.2, y: -0.02, r: 0.02 },
    ]), beige);
    for (let k = 0; k < 6; k++) add(new THREE.BoxGeometry(0.22, 0.003, 0.0065).translate(0, h1 / 2 + up - 0.0105 - k * 0.0011, -0.062 - k * 0.018), dark);
    add(new THREE.BoxGeometry(W + 0.004, H + 0.004, 0.01).translate(0, 0, -0.012), dark);   // behind the glass's edge
    add(slab(0.26, 0.085, 0.2, 0, -H / 2 - chin - 0.032, -0.11, 0.008), steel);
    // two knobs and a lamp in the chin, at its right end
    for (const q of [0.135, 0.165]) add(new THREE.CylinderGeometry(0.0095, 0.0105, 0.014, 18).rotateX(Math.PI / 2).translate(q, -H / 2 - 0.044, 0.05), dark);
    this.lamp = add(new THREE.CircleGeometry(0.0035, 14).translate(0.19, -H / 2 - 0.044, front + 0.0006), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 0.5, 0.12) }));
    // the glass, bowed out
    const glass = new THREE.PlaneGeometry(W, H, 24, 18), at = glass.attributes.position;
    for (let i = 0; i < at.count; i++) { const u = at.getX(i) / (W / 2), v = at.getY(i) / (H / 2); at.setZ(i, 0.014 * (1 - u * u) * (1 - v * v) + 0.003); }
    glass.computeVertexNormals();
    this.glass = add(glass, new THREE.ShaderMaterial({ uniforms: { ...shared, uDots: { value: this.dots } }, vertexShader: VERTEX, fragmentShader: GLASS }));
    // the tape, across the chin under the glass, stuck on by hand
    this.tape = add(new THREE.PlaneGeometry(0.2, 0.0208).rotateZ(0.014).translate(-0.082, -H / 2 - 0.034, front + 0.0006), new THREE.ShaderMaterial({ uniforms: { ...shared, uInk: { value: tapeInk() } }, vertexShader: VERTEX, fragmentShader: PAPER }));
    // the keyboard, flat on the bench in front, turned out of the case's tilt
    const board = new THREE.Group();
    board.position.set(0.0, -H / 2 - chin - 0.062, 0.115);
    board.rotation.x = -SCREEN.tip * -1 + 0.05;
    this.group.add(board);
    const tray = new THREE.Mesh(slab(0.33, 0.022, 0.135, 0, -0.012, 0.043, 0.006), beige);
    board.add(tray);
    const cap = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.0085, 1), shaded([0.33, 0.32, 0.28], { defines: { KEY_R: f(K.r), KEY_SPACE: f(K.space) } }, 0.5), K.list.length), m = new THREE.Matrix4();
    K.list.forEach((k, i) => cap.setMatrixAt(i, m.makeScale(k.w, 1, k.d).setPosition(k.x, 0.004, k.z)));
    cap.computeBoundingSphere();
    board.add(cap);
    mergeStatic(this.group.children.filter((m) => m.isMesh && m !== this.glass && m !== this.tape && m !== this.lamp));   // its case and what is on it: a draw a colour
    this.keysDown = { r: 0, ' ': 0 };
    this.cap = cap;
    this.K = K;
  }

  // Someone leans in.
  wake() {}

  // A key pressed while leant in; whether it was one of the screen's.
  key(k) {
    if (k in this.keysDown) this.keysDown[k] = 1;
    return this.screen.key(k);
  }

  // dt: s; near: how far leant in, 0 to 1; room: the hangar's light on it, 0 to 1. Out of sight it still runs, but is not painted.
  update(dt, near = 0, room = 0.35) {
    this.screen.update(dt);
    this.dots.needsUpdate = true;
    let sum = 0;
    const { light } = this.screen;
    for (let i = 0; i < light.length; i += 37) sum += light[i];
    this.shared.uMean.value = (sum * 37) / light.length;
    this.shared.uRoom.value = room;
    // the keys go down and come up
    const m = new THREE.Matrix4();
    for (const [k, i] of [['r', this.K.r], [' ', this.K.space]]) {
      const d = this.keysDown[k];
      if (!d) continue;
      this.keysDown[k] = Math.max(0, d - dt * 5);
      const q = this.K.list[i];
      this.cap.setMatrixAt(i, m.makeScale(q.w, 1, q.d).setPosition(q.x, 0.004 - 0.0045 * Math.sin(Math.PI * Math.min(1, d)), q.z));
      this.cap.instanceMatrix.needsUpdate = true;
    }
  }

  // The light it gives the bench about it: [r, g, b].
  shine() { const u = this.shared, k = u.uOn.value * (0.35 + 1.4 * u.uMean.value); return u.uGlow.value.toArray().map((x) => x * k); }

  // The status line, leant in.
  status(touch) {
    const s = this.screen;
    const line = `A SCREEN · STEP ${s.gas.steps.toLocaleString('en')}${s.home ? ' · HOME, TO THE LAST BIT' : ''}`;
    return { line, hint: touch ? 'SPACE: scatter and run · R: reverse' : 'Space: scatter and run · R: reverse · E: step back' };
  }

  dispose() {
    this.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    this.dots.dispose();
  }
}
