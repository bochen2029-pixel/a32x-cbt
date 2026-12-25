// boom-draw.js — the sound barrier, drawn: the shock fronts as thin sheets that bend what is seen through them, the vapour that
// flashes round the wings, the dust and the line of pressure that race over the ground, and the whole picture's shudder as a
// front goes over the eye. boom-math.js has the sums; boom-view.js says when. Nothing here is drawn, or costs anything, but
// in the seconds it is there. MIT.
//
// The sheets are drawn last, over the finished picture: a copy of it is taken, and each piece of a front shows that copy moved
// a little, the way the front's own density step turns the light that crosses it (Snell's law for a thin step: the step in the
// index times the tangent of the angle), MAGNIFIED times over, and shaded as a shadowgraph has it. So a front shows as such
// pictures show it: a line that stands on the craft where the eye looks along the sheet, and nothing at all where it is faced
// square. That is why a shock is seen best at the very moment it is about to go over the eye: then the eye is in its plane.

import * as THREE from 'three';
import { MAGNIFIED, NOSE, SECTIONS, SHOCKS, SHOULDER, TABLE, draw, frontGrid, mistTable, sections, strikes } from './boom-math.js';
import { RE, length, sub, three } from './frames.js';
import { CraftDepth, RAY, Volume, noiseBlock } from './fx-volume.js';

const NOISE = /* glsl */ `
  float hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }`;

// ---- the picture so far, as a texture ----------------------------------------------------------------

// A copy of what has been drawn: straight from the canvas where the tier draws on it (already as the screen has it), from the
// pipeline's own target where there is one (in light, before the glow and the tone curve).
export class FrameCopy {
  constructor() { this.canvas = null; this.target = null; this.quad = null; }

  take(renderer, pipeline) {
    const w = renderer.domElement.width, h = renderer.domElement.height;
    if (!pipeline.target) {
      if (!this.canvas || this.canvas.image.width !== w || this.canvas.image.height !== h) {
        this.canvas?.dispose();
        this.canvas = new THREE.FramebufferTexture(w, h);
        this.canvas.minFilter = this.canvas.magFilter = THREE.LinearFilter;
      }
      renderer.copyFramebufferToTexture(this.canvas);
      return this.canvas;
    }
    if (!this.target) this.target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
    if (this.target.width !== w || this.target.height !== h) this.target.setSize(w, h);
    if (!this.quad) {
      this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        uniforms: { t: { value: null } }, depthTest: false, depthWrite: false, toneMapped: false,
        vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: 'uniform sampler2D t; varying vec2 u; void main() { gl_FragColor = texture2D(t, u); }',
      }));
      this.quad.frustumCulled = false;
      this.scene = new THREE.Scene();
      this.scene.add(this.quad);
      this.eye = new THREE.Camera();
    }
    this.quad.material.uniforms.t.value = pipeline.target.texture;
    renderer.setRenderTarget(this.target);
    renderer.render(this.scene, this.eye);
    renderer.setRenderTarget(pipeline.target);
    return this.target.texture;
  }

  dispose() { this.canvas?.dispose(); this.target?.dispose(); this.canvas = this.target = null; }
}

// ---- the fronts --------------------------------------------------------------------------------------

const SHEET_VERT = /* glsl */ `
  attribute vec3 nor;
  attribute float dp;
  attribute float age;
  attribute float high;
  attribute float here;
  varying vec3 vN;
  varying vec3 vP;
  varying vec3 vW;
  varying float vDp;
  varying float vAge;
  varying float vHigh;
  varying float vHere;
  varying float vSide;
  uniform vec3 uGoing;       // the craft's way
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalMatrix * nor;
    vP = mv.xyz;
    vW = position;
    vDp = dp;
    vAge = age;
    vHigh = high;
    vHere = here;
    // how far round toward the eye, or away from it, this piece of the ring lies
    vec3 o = nor - uGoing * dot(nor, uGoing), e = position - uGoing * dot(position, uGoing);
    vSide = abs(dot(normalize(o + vec3(1e-6)), normalize(e + vec3(1e-6))));
    gl_Position = projectionMatrix * mv;
  }`;
const SHEET_FRAG = /* glsl */ `
  uniform sampler2D uFrame;
  uniform vec2 uSize;
  uniform float uFocal;      // pixels per radian at the middle of the picture
  uniform float uIndex;      // the index's step per pascal, times how much stronger than life it is drawn
  uniform float uFade;
  uniform float uWhite;      // what white is in the picture: 1 on the canvas, more in light
  uniform float uHard;       // how plainly the light and shade are drawn
  uniform float uOpen;       // 1 where the far and the near side of a front are left out
  uniform vec3 uDrift;
  uniform vec3 uSun;         // toward the Sun, in the eye's axes
  varying vec3 vN;
  varying vec3 vP;
  varying vec3 vW;
  varying float vDp;
  varying float vAge;
  varying float vHigh;
  varying float vHere;
  varying float vSide;
  ${NOISE}
  void main() {
    if (vHigh < 0.0 || vHere <= 0.004) discard;
    vec3 n = normalize(vN), v = normalize(-vP);
    // the air it runs through is never quite even: the sheet is a little rough, so its edge shimmers
    float far = length(vP), rough = noise3((vW + uDrift) * 0.11) - 0.5 + 0.5 * (noise3((vW + uDrift) * 0.37) - 0.5);
    float c = dot(n, v), unit = uSize.y / 450.0;
    // how far on the screen from where the eye looks along the sheet, in pixels of a picture 450 high
    float off = abs(c + 0.008 * rough) / max(fwidth(c) * unit, 1e-6), edge = abs(c);
    vec2 way = n.xy * sign(c);
    way /= max(length(way), 1e-4);
    float slant = min(sqrt(max(0.0, 1.0 - c * c)) / max(edge, 0.02), 30.0), most = 0.007 * uSize.y;
    float px = most * (1.0 - exp(-uIndex * vDp * slant * uFocal / most)) * exp(-off / 9.0);   // as far as the light is bent, as drawn
    // Edge on, and only there, the light that crosses it is turned enough to leave a dark line where the shock is and a bright one
    // just within, which is what a shadowgraph shows; about them the sheet is a breath on the picture, and square on it is nothing.
    float dark = exp(-off * off / 1.6), light = exp(-(off - 2.5) * (off - 2.5) / 1.7), breath = 0.11 * (1.0 - smoothstep(0.0, 0.42, edge)) * (1.0 - 0.5 * dark);
    float hard = uHard * sqrt(clamp(vDp / 1300.0, 0.0, 1.0)) * (1.0 + 0.7 * rough) * exp(-vAge * 0.10);
    float shade = hard * (0.50 * light + breath - 0.62 * dark), seen = uFade * vHere * smoothstep(0.0, 3.0, vHigh) * smoothstep(1.0, 6.0, far) * (1.0 - uOpen * smoothstep(0.45, 0.85, vSide));
    float shown = seen * clamp(5.0 * abs(shade) + 0.5 * smoothstep(0.6, 2.0, px), 0.0, 1.0);
    if (shown < 0.004) discard;
    vec3 col = texture2D(uFrame, clamp((gl_FragCoord.xy + way * px) / uSize, vec2(0.001), vec2(0.999))).rgb;
    // toward the Sun the bright line takes its light
    float glint = pow(max(0.0, dot(-v, uSun)), 20.0);
    col = col * max(0.12, 1.0 + shade) + uWhite * hard * light * (0.03 + 0.35 * glint);
    gl_FragColor = vec4(col, shown);
  }`;

export class Fronts {
  constructor({ rings = 44, around = 49 } = {}) {
    Object.assign(this, { rings, around });
    const n = rings * around;
    this.scene = new THREE.Scene();
    this.uniforms = {
      uFrame: { value: null }, uSize: { value: new THREE.Vector2(1, 1) }, uFocal: { value: 1000 }, uIndex: { value: 0 }, uFade: { value: 1 }, uWhite: { value: 1 }, uHard: { value: 1 }, uOpen: { value: 1 }, uGoing: { value: new THREE.Vector3(1, 0, 0) },
      uDrift: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(0, 0, -1) },
    };
    const index = [];
    for (let k = 0; k < rings - 1; k++) for (let j = 0; j < around - 1; j++) { const a = k * around + j, b = a + 1, c = a + around, d = c + 1; index.push(a, c, b, b, c, d); }
    this.sheets = Object.keys(SHOCKS).map((which, i) => {
      const g = new THREE.BufferGeometry(), data = { pos: new Float32Array(3 * n), nor: new Float32Array(3 * n), dp: new Float32Array(n), age: new Float32Array(n), high: new Float32Array(n), here: new Float32Array(n) };
      const attr = (name, array, size) => { const a = new THREE.BufferAttribute(array, size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); };
      attr('position', data.pos, 3); attr('nor', data.nor, 3); attr('dp', data.dp, 1); attr('age', data.age, 1); attr('high', data.high, 1); attr('here', data.here, 1);
      g.setIndex(index);
      const m = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: SHEET_VERT, fragmentShader: SHEET_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
      const mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      mesh.renderOrder = i;
      this.scene.add(mesh);
      return { which, data, g, mesh };
    });
  }

  // Set the fronts of now, seen from cam (site frame). Returns whether there is anything to draw.
  set(flown, t, near, up, cam) {
    let any = false;
    for (const s of this.sheets) {
      const got = frontGrid(flown, t, s.which, near, up, cam, this.rings, this.around, s.data);
      s.mesh.visible = got > 0;
      if (!got) continue;
      any = true;
      const { pos, nor, high } = s.data;
      for (let i = 0; i < high.length; i++) {   // site axes to three.js's, and each point's height over the ground
        const e = pos[3 * i], n = pos[3 * i + 1], u = pos[3 * i + 2], x = e + cam[0], y = n + cam[1];
        high[i] = u + cam[2] + (x * x + y * y) / (2 * RE);
        pos[3 * i + 1] = u; pos[3 * i + 2] = -n;
        const nn = nor[3 * i + 1];
        nor[3 * i + 1] = nor[3 * i + 2]; nor[3 * i + 2] = -nn;
      }
      for (const a of Object.values(s.g.attributes)) a.needsUpdate = true;
    }
    return any;
  }

  draw(renderer, camera, frame, { index, fade, white, hard = 1, open = true, going, drift, sun }) {
    const u = this.uniforms, w = renderer.domElement.width, h = renderer.domElement.height;
    u.uFrame.value = frame;
    u.uSize.value.set(w, h);
    u.uFocal.value = (0.5 * h) / Math.tan((camera.fov * Math.PI) / 360);
    u.uIndex.value = index * MAGNIFIED;
    u.uFade.value = fade;
    u.uWhite.value = white;
    u.uHard.value = hard;
    // A shock just made is a flat disc, and its line runs up from the craft, round, and back past the eye: a hoop. From beside the
    // craft only what stands up and down from it is drawn, and fades where it would turn (chosen: a hoop is not what a shock is).
    u.uOpen.value = open ? 1 : 0;
    u.uGoing.value.set(...going);
    u.uDrift.value.set(...drift);
    u.uSun.value.set(...sun).applyQuaternion(camera.quaternion.clone().invert());
    renderer.render(this.scene, camera);
  }
}

// ---- a front over the eye ------------------------------------------------------------------------------

// For a third of a second after a front has gone over the eye the whole picture shudders: a ripple runs out from where it
// came from, and the picture is dragged by it. hits: { age (s), x, y (where it came from, the picture's own -1 to 1), k (how hard, 0 to 1) }.
export class Ripple {
  constructor() {
    this.uniforms = { uFrame: { value: null }, uSize: { value: new THREE.Vector2(1, 1) }, uHits: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, -1, 0)) }, uWhite: { value: 1 } };
    this.scene = new THREE.Scene();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.uniforms, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform sampler2D uFrame;
        uniform vec2 uSize;
        uniform vec4 uHits[4];
        uniform float uWhite;
        varying vec2 u;
        void main() {
          vec2 p = (u * 2.0 - 1.0) * vec2(uSize.x / uSize.y, 1.0), off = vec2(0.0);
          float lift = 0.0;
          for (int i = 0; i < 4; i++) {
            vec4 h = uHits[i];
            if (h.z < 0.0) continue;
            vec2 d = p - h.xy;
            float r = length(d), front = 0.25 + h.z * 9.0, x = (r - front) * 5.0;
            float wave = exp(-x * x) * -x * 2.33 + 0.5 * exp(-(x + 2.6) * (x + 2.6)) * -(x + 2.6) * 2.33;   // the N of it, softened
            off += (d / max(r, 1e-3)) * wave * h.w * 0.045 * exp(-h.z * 5.0);
            lift += h.w * exp(-x * x * 0.5) * exp(-h.z * 7.0) * 0.10;
          }
          vec3 c = texture2D(uFrame, clamp(u + off / vec2(uSize.x / uSize.y, 1.0) * 0.5, vec2(0.001), vec2(0.999))).rgb;
          gl_FragColor = vec4(c * (1.0 + lift), 1.0);
        }`,
    }));
    m.frustumCulled = false;
    this.scene.add(m);
    this.eye = new THREE.Camera();
  }

  draw(renderer, frame, hits) {
    const u = this.uniforms;
    u.uFrame.value = frame;
    u.uSize.value.set(renderer.domElement.width, renderer.domElement.height);
    u.uHits.value.forEach((v, i) => { const h = hits[i]; if (h) v.set(h.x, h.y, h.age, h.k); else v.set(0, 0, -1, 0); });
    renderer.render(this.scene, this.eye);
  }
}

// ---- the vapour --------------------------------------------------------------------------------------

// The cloud in the cold air over the wings, looked through pixel by pixel in the craft's own frame (x forward, y up, z right).
// It begins as nothing at the shoulder, thickens as its drops grow, spreads out as the cold pocket does, and ends flat at
// the shock, which warms the air again and is gone through in a hair's breadth: the ray's way is cut there, not faded. What a
// drop of each size takes out and sends the eye's way is boom-math.js's table. The craft stands in it as it is drawn, by its own
// depth (fx-volume.js), so the fins and the bells are in the clear behind it.
const MID = 0.35;    // m: the cloud's own axis, above the craft's
export class Vapour {
  constructor(steps = 14) {
    this.depth = new CraftDepth();
    this.table = mistTable({ liquid: 0 }, 1e-5, 0.04);
    this.drops = new THREE.DataTexture(new Uint16Array(this.table.length), TABLE.across, TABLE.up, THREE.RGBAFormat, THREE.HalfFloatType);
    this.drops.minFilter = this.drops.magFilter = THREE.LinearFilter;
    this.made = null;
    this.uniforms = {
      ...this.depth.uniforms, uNoise: { value: noiseBlock() }, uClock: { value: 0 }, uDrops: { value: this.drops },
      uOn: { value: 0 }, uWide: { value: 12 }, uSweep: { value: 0.1 }, uShock: { value: -9 }, uRun: { value: 0 },
      uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunLight: { value: new THREE.Color(1, 1, 1) }, uSky: { value: new THREE.Color(0.3, 0.4, 0.55) },
      uShape: { value: sections().map((v) => new THREE.Vector3(...v)) },
    };
    const n1 = (x) => x.toFixed(2);
    this.volume = new Volume(new THREE.BoxGeometry(26, 28, 28).translate(-6, MID, 0), {
      uniforms: this.uniforms, defines: { STEPS: steps }, blending: THREE.CustomBlending, premultipliedAlpha: true, order: 6,
      fragmentShader: /* glsl */ `
        ${RAY}
        uniform sampler2D uDrops;
        uniform float uOn, uWide, uSweep, uShock, uRun;
        uniform vec3 uSun, uSunLight, uSky;
        uniform vec3 uShape[${SECTIONS}];
        vec3 craft(float x) { float s = clamp(${n1(NOSE)} - x, 0.0, ${(SECTIONS - 1.001).toFixed(3)}); int i = int(s); return mix(uShape[i], uShape[i + 1], s - float(i)); }
        float shockAt(float r) { return uShock - uSweep * r; }
        float ahead(vec3 q) { return q.x - shockAt(length(vec2(q.y - ${n1(MID)}, q.z))); }   // of the shock, m
        // where the ray goes through the shock, between a place ahead of it and one behind
        float through(vec3 o, vec3 d, float front, float back) {
          for (int i = 0; i < 11; i++) { float m = 0.5 * (front + back); if (ahead(o + d * m) > 0.0) front = m; else back = m; }
          return front;
        }
        // the cloud at q: how much of its full thickness (x), how far from the shoulder to the shock (y), and how far out its flank is (z)
        vec3 cloud(vec3 q) {
          vec3 h = craft(q.x);
          vec2 a = vec2(q.y - ${n1(MID)}, q.z), b = vec2(q.y - h.x, q.z);
          float r = length(a), skin = r / max(length(b / max(h.yz, vec2(0.05))), 1e-3), u = (${n1(SHOULDER)} - q.x) / (${n1(SHOULDER)} - shockAt(r));
          if (u <= 0.0 || u > 1.0) return vec3(0.0, 0.0, uWide);
          float flank = skin + 0.35 + (uWide - skin) * pow(max(u, 0.0), 0.68), out_ = (r - skin) / max(flank - skin, 0.3);
          // the air it runs through is drawn out along the way and is never evenly damp
          vec2 n = textureLod(uNoise, vec3((q.x + uRun) * 0.010, a * 0.043), 0.0).rg;
          float in_ = 1.0 - smoothstep(mix(0.30, 0.80, u), 1.02, out_ + 0.34 * (n.x - 0.5) + 0.12 * (n.y - 0.5));
          // colder over the back, where the wing lifts, than under the belly; and a little less by the skin
          float lift = mix(0.50, 1.0, smoothstep(-0.7, 0.5, a.x / max(r, 0.1)));
          return vec3(in_ * lift * (0.62 + 0.38 * smoothstep(0.0, 0.5, out_)) * (0.72 + 0.56 * n.x), u, flank);
        }
        void main() {
          vec3 o = vEye, d = normalize(vHere - o);
          vec2 o2 = vec2(o.y - ${n1(MID)}, o.z), d2 = d.yz;
          float R = uWide + 0.6, A = max(dot(d2, d2), 1e-6), B = dot(o2, d2), D = B * B - A * (dot(o2, o2) - R * R);
          if (D <= 0.0) discard;
          float w = sqrt(D), t0 = max(0.0, (-B - w) / A), t1 = (-B + w) / A, tf = (${n1(SHOULDER)} - o.x) / (abs(d.x) < 1e-5 ? 1e-5 : d.x);
          if (d.x > 0.0) t1 = min(t1, tf); else t0 = max(t0, tf);
          if (t1 <= t0) discard;
          // cut at the shock: from behind it is met face on, from ahead it is what the ray runs out through
          float a0 = ahead(o + d * t0), a1 = ahead(o + d * t1);
          if (a0 <= 0.0 && a1 <= 0.0) discard;
          if (a0 <= 0.0) t0 = through(o, d, t1, t0); else if (a1 <= 0.0) t1 = through(o, d, t0, t1);
          t1 = min(t1, toCraft());
          if (t1 <= t0) discard;
          float dt = (t1 - t0) / float(STEPS), t = t0 + dt * speck(), clear = 1.0, tau = 0.0;
          float row = (sqrt(acos(clamp(dot(d, uSun), -1.0, 1.0)) / 3.14159265) * ${(TABLE.up - 1).toFixed(1)} + 0.5) / ${TABLE.up.toFixed(1)}, s2 = max(dot(uSun.yz, uSun.yz), 0.05);
          vec3 sum = vec3(0.0);
          for (int i = 0; i < STEPS; i++, t += dt) {
            vec3 q = o + d * t, c = cloud(q);
            if (c.x < 0.004) continue;
            vec4 m = textureLod(uDrops, vec2((c.y * ${(TABLE.across - 1).toFixed(1)} + 0.5) / ${TABLE.across.toFixed(1)}, row), 0.0);
            float k = m.a * c.x * uOn, take = 1.0 - exp(-k * dt);
            // how much cloud is between it and the Sun: along the chord of a round as wide as the cloud there
            vec2 a = vec2(q.y - ${n1(MID)}, q.z);
            float b = dot(a, uSun.yz), deep = 0.7 * m.a * uOn * (sqrt(max(0.0, b * b + s2 * (c.z * c.z - dot(a, a)))) - b) / s2;
            // light that has met one drop keeps the drops' colours; what has gone from one to another is white
            vec3 lit = mix(vec3(0.86), m.rgb, exp(-0.55 * (deep + tau))) / (1.0 + 0.34 * min(deep, 9.0));
            sum += clear * take * (uSunLight * lit + uSky);
            clear *= 1.0 - take;
            tau += k * dt;
            if (clear < 0.01) break;
          }
          float alpha = 1.0 - clear;
          if (alpha < 0.002) discard;
          gl_FragColor = vec4(sum / alpha, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * alpha, alpha);
        }`,
    });
    for (const m of [this.volume.outside, this.volume.inside]) Object.assign(m, { blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    this.mesh = this.volume.mesh;
  }

  // Hide it: nothing is drawn, and the craft's depth is not either.
  none() { this.mesh.visible = false; }

  // at: the craft from the eye; fwd, up, right its axes; all three.js's. mist: { liquid, D (the vapour's diffusion), seconds }: the drops; on: how
  // much of the cloud there is; run: how far the air has gone by, m; sun toward it; light and sky, what falls on it.
  set(ctx, { at, fwd, up, right, mist, on, shape, run, sun, light, sky }) {
    this.mesh.visible = on > 0.01 && mist.liquid > 0;
    if (!this.mesh.visible) return;
    const x = new THREE.Vector3(...fwd), y = new THREE.Vector3(...up), z = new THREE.Vector3(...right), u = this.uniforms;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.matrix.makeBasis(x, y, z).setPosition(...at);
    this.mesh.matrixWorldNeedsUpdate = true;
    const body = (v) => new THREE.Vector3(v.dot(x), v.dot(y), v.dot(z)), eye = body(ctx.camera.position.clone().sub(new THREE.Vector3(...at)));
    const m = this.made, off = (a, b) => Math.abs(a - b) > 0.02 * b;
    if (!m || off(mist.liquid, m.liquid) || off(mist.seconds, m.seconds) || off(mist.D, m.D)) {
      this.made = { ...mist };
      mistTable(mist, mist.D, mist.seconds, this.table);
      const to = this.drops.image.data;
      for (let i = 0; i < to.length; i++) to[i] = THREE.DataUtils.toHalfFloat(this.table[i]);
      this.drops.needsUpdate = true;
    }
    u.uSun.value.copy(body(new THREE.Vector3(...sun)));
    u.uOn.value = on;
    u.uWide.value = shape.wide;
    u.uSweep.value = shape.sweep;
    u.uShock.value = shape.shock;
    u.uRun.value = run % 4000;
    u.uSunLight.value.setRGB(...light);
    u.uSky.value.setRGB(...sky);
    this.volume.within(eye.x > -19.5 && eye.x < 7.5 && Math.abs(eye.y - MID) < 14.5 && Math.abs(eye.z) < 14.5);
    // the exhaust is behind the cloud: seen from behind it is in front of it, and drawn after
    this.mesh.renderOrder = eye.x < shape.shock - shape.sweep * 6 ? 2.5 : 6;
    this.depth.draw(ctx.renderer, ctx.craft, ctx.camera, ctx.renderer.domElement.width, ctx.renderer.domElement.height);
  }

  dispose() { this.volume.dispose(); this.depth.dispose(); this.drops.dispose(); }
}

// ---- the ground ---------------------------------------------------------------------------------------

// What the shocks do where they strike the ground: a jump of a kilopascal or two and a gust of a few metres a second, a twentieth
// of a second long, shake a skin of dust loose behind the line, a man's height at most and gone in seconds; and the line itself,
// bright and then dark, the shadow the bent light throws. Each patch lies where one of the craft's rays came down, from when it
// did; they are drawn from the seed as the craft flies on, so the same flight raises the same dust.
const PUFFS = 1400, LIFE = 5.5;
export class Ground {
  constructor() {
    const quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
    g.index = quad.index;
    g.setAttribute('position', quad.getAttribute('position'));
    this.where = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 3), 3);   // from this.home, three.js's axes
    this.when = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4);    // from this.t0: struck, s; how hard, 0..1; two draws
    this.where.setUsage(THREE.DynamicDrawUsage);
    this.when.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('where', this.where);
    g.setAttribute('when', this.when);
    g.instanceCount = PUFFS;
    this.uniforms = { uNow: { value: 0 }, uHome: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uColour: { value: new THREE.Color(0.5, 0.42, 0.3) }, uLight: { value: 1 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec3 where;
        attribute vec4 when;
        uniform float uNow;
        uniform vec3 uHome, uUp;
        varying vec2 vQ;
        varying float vA, vSeed;
        void main() {
          float age = uNow - when.x, k = when.y;
          vQ = position.xy * 2.0;
          vSeed = when.z;
          if (age < 0.0 || age > ${LIFE.toFixed(1)} || k <= 0.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); vA = 0.0; return; }
          // a skin of dust shaken loose, far wider than it is high: seen as such a flat thing is, on edge from the ground and
          // spread out from above
          float wide = (18.0 + 26.0 * when.w) * (0.55 + 0.6 * (1.0 - exp(-age))), tall = (0.8 + 2.2 * k * when.w) * (1.0 - exp(-age * 5.0)) + 0.35 * age;
          vec3 at = uHome + where + uUp * (tall * 0.42), to = normalize(at), side = normalize(cross(to, uUp) + vec3(1e-5, 0.0, 0.0)), over = cross(side, to);
          float down = dot(to, uUp), high = sqrt(tall * tall * (1.0 - down * down) + 0.36 * wide * wide * down * down);
          vec4 mv = viewMatrix * vec4(at + side * position.x * wide + over * position.y * high, 1.0);
          vA = k * smoothstep(0.0, 0.05, age) * exp(-age * 0.55);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColour;
        uniform float uLight;
        varying vec2 vQ;
        varying float vA, vSeed;
        ${NOISE}
        void main() {
          float r = length(vQ), n = noise3(vec3(vQ.x * 3.4, vQ.y * 1.6, vSeed * 40.0)) * 0.6 + noise3(vec3(vQ.x * 8.0, vQ.y * 3.0, vSeed * 71.0)) * 0.4;
          float a = 0.55 * vA * (1.0 - smoothstep(0.1, 1.0, r + 0.6 * (n - 0.5))) * (0.25 + 1.0 * n);
          if (a < 0.004) discard;
          gl_FragColor = vec4(uColour * uLight * (0.75 + 0.35 * vQ.y), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.a = min(a, 0.5);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
    this.clear();
  }

  clear() { this.home = null; this.t0 = 0; this.made = 0; this.next = 0; this.lastStrike = -1e9; this.upTo = null; this.when.array.fill(0); this.when.needsUpdate = true; }

  // Puffs for the way flown from t0 to t1, h over the ground, where the shock strikes harder than it takes to lift dust.
  raise(flown, t0, t1, near, up, heightOver, seed) {
    if (t1 < this.lastT) this.clear();
    this.lastT = t1;
    const rate = 260, n0 = Math.ceil(t0 * rate), n1 = Math.floor(t1 * rate);
    if (n1 - n0 > 4 * rate) return;
    for (let i = n0; i <= n1; i++) {
      const s = flown.at(i / rate);
      if (!s || s.mach <= 1.001) continue;
      const h = heightOver(s.P);
      if (h > 2500) continue;
      const around = (draw(seed, i, 1) * 2 - 1) * 1.45, k = strikes(s, h, around, up);
      if (!k) continue;
      const pa = 2 * near.at(k.way * Math.sqrt(1 - 1 / (s.mach * s.mach))).dp, hard = Math.min(1, Math.max(0, (pa - 250) / 2600));
      if (hard <= 0 || k.way > 4000) continue;
      if (!this.home) { this.home = [k.p[0], k.p[1], 0]; this.t0 = s.t; }
      const d = [k.p[0] - this.home[0] + (draw(seed, i, 2) - 0.5) * 6, k.p[1] - this.home[1] + (draw(seed, i, 3) - 0.5) * 6];
      const ground = -(k.p[0] * k.p[0] + k.p[1] * k.p[1]) / (2 * RE);
      const j = this.next;
      this.next = (this.next + 1) % PUFFS;
      this.where.array.set([d[0], ground, -d[1]], 3 * j);
      this.when.array.set([k.t - this.t0, 0.25 + 0.75 * hard, draw(seed, i, 4), draw(seed, i, 5)], 4 * j);
      this.lastStrike = Math.max(this.lastStrike, k.t);
      this.where.needsUpdate = this.when.needsUpdate = true;
    }
  }

  set({ t, cam, up, colour, light }) {
    this.mesh.visible = this.home !== null && t < this.lastStrike + LIFE;
    if (!this.mesh.visible) return;
    const u = this.uniforms;
    u.uNow.value = t - this.t0;
    u.uHome.value.set(...three(sub(this.home, cam)));
    u.uUp.value.set(...three(up));
    u.uColour.value.setRGB(...colour);
    u.uLight.value = light;
  }
}

// The line itself, where the fronts meet the ground now: a ribbon laid along it.
export const LINE_N = 81;
export class GroundLine {
  constructor() {
    const g = new THREE.BufferGeometry(), n = LINE_N * 4;
    this.pos = new Float32Array(n * 3);
    this.a = new Float32Array(n * 2);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('a', new THREE.BufferAttribute(this.a, 2).setUsage(THREE.DynamicDrawUsage));
    const idx = [];
    for (let i = 0; i < LINE_N - 1; i++) for (let k = 0; k < 3; k++) { const p = i * 4 + k, q = p + 4; idx.push(p, q, p + 1, p + 1, q, q + 1); }
    g.setIndex(idx);
    this.uniforms = { uLight: { value: 1 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
      vertexShader: 'attribute vec2 a; varying vec2 v; void main() { v = a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform float uLight;
        varying vec2 v;
        void main() {   // across it: bright ahead, dark behind, as a shadowgraph's shock is
          float a = (v.x - 0.35) * 5.5, b = (v.x + 0.15) * 4.0, up = exp(-a * a), down = exp(-b * b);
          vec3 c = vec3(1.0) * uLight * up;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.a = v.y * max(0.55 * up, 0.42 * down);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
  }

  // points: along the line, { p (site), f (which way it runs, unit, level), k (how hard, 0..1) }, or null for a gap; wide: m
  set(points, cam, wide, light) {
    this.mesh.visible = points.some(Boolean);
    if (!this.mesh.visible) return;
    let last = points.find(Boolean);
    for (let i = 0; i < LINE_N; i++) {
      const q = points[i] || null;
      if (q) last = q;   // a gap folds up on the point before it, unseen
      for (let k = 0; k < 4; k++) {
        const x = [-1, -0.33, 0.33, 1][k], j = 4 * i + k;
        this.pos.set(three(sub([last.p[0] + last.f[0] * x * wide, last.p[1] + last.f[1] * x * wide, 0.15 - (last.p[0] ** 2 + last.p[1] ** 2) / (2 * RE)], cam)), 3 * j);
        this.a.set([x, q ? q.k : 0], 2 * j);
      }
    }
    this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.a.needsUpdate = true;
    this.uniforms.uLight.value = light;
  }
}

// Under the feet of whoever stands on the ground, as the shock comes over the field to them, by the core's own hour, from the side
// it comes from: the grit jumps off the ground and falls back, and a thin skin of dust stands up behind it. Everything here
// is a function of the time since the shock was at their feet (before it, that much is still to come).
const GRIT = 1500, SKIN = 190;
export class Struck {
  constructor() {
    this.group = new THREE.Group();
    this.uniforms = {
      uAge: { value: -9 }, uWay: { value: new THREE.Vector3(1, 0, 0) }, uSpeed: { value: 400 }, uAt: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uHard: { value: 0 },
      uColour: { value: new THREE.Color(0.5, 0.42, 0.3) }, uLight: { value: 1 }, uPixels: { value: 600 },
    };
    const place = (i, from, to, seed) => { const a = 2 * Math.PI * draw(1947, i, seed), d = from + (to - from) * draw(1947, i, seed + 1) ** 1.6; return [d * Math.cos(a), 0, d * Math.sin(a)]; };
    const grit = new THREE.BufferGeometry();
    grit.setAttribute('position', new THREE.BufferAttribute(new Float32Array(Array.from({ length: GRIT }, (_, i) => place(i, 6, 75, 30)).flat()), 3));
    grit.setAttribute('go', new THREE.BufferAttribute(new Float32Array(Array.from({ length: GRIT }, (_, i) => [draw(1947, i, 33) - 0.5, 0.25 + draw(1947, i, 34) ** 2, draw(1947, i, 35) - 0.5, draw(1947, i, 36)]).flat()), 4));
    this.grit = new THREE.Points(grit, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec4 go;
        uniform float uAge, uSpeed, uHard, uPixels;
        uniform vec3 uWay, uAt, uUp;
        varying float vShade;
        void main() {
          float t = uAge - dot(position, uWay) / uSpeed, up = 2.6 * uHard * go.y, h = up * t - 4.9 * t * t;
          vShade = 0.30 + 0.85 * go.x + 0.45 * go.w;
          if (t <= 0.0 || h < 0.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
          vec4 mv = viewMatrix * vec4(uAt + position + uUp * (h + 0.01) + (uWay * 0.5 + go.xyz * vec3(1.0, 0.0, 1.0)) * uHard * t, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp((0.016 + 0.045 * go.w * go.w) * uPixels / max(0.5, -mv.z), 1.2, 7.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColour;
        uniform float uLight;
        varying float vShade;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          if (dot(p, p) > 1.0) discard;
          gl_FragColor = vec4(uColour * uLight * vShade, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    const quad = new THREE.PlaneGeometry(1, 1), skin = new THREE.InstancedBufferGeometry();
    skin.index = quad.index;
    skin.setAttribute('position', quad.getAttribute('position'));
    skin.setAttribute('where', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: SKIN }, (_, i) => place(i, 9, 320, 40)).flat()), 3));
    skin.setAttribute('is', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: SKIN }, (_, i) => [draw(1947, i, 43), draw(1947, i, 44)]).flat()), 2));
    skin.instanceCount = SKIN;
    this.skin = new THREE.Mesh(skin, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec3 where;
        attribute vec2 is;
        uniform float uAge, uSpeed, uHard;
        uniform vec3 uWay, uAt, uUp;
        varying vec2 vQ;
        varying float vA, vSeed;
        void main() {
          float t = uAge - dot(where, uWay) / uSpeed, d = length(where);
          vQ = position.xy * 2.0;
          vSeed = is.x;
          if (t <= 0.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); vA = 0.0; return; }
          float wide = (4.0 + 0.14 * d) * (1.0 + is.y) * (1.0 + 0.5 * (1.0 - exp(-t))), tall = uHard * (0.45 + 1.5 * is.y * is.y) * (1.0 - exp(-t * 6.0)) + 0.30 * t;
          vec3 at = uAt + where + uWay * (0.9 * uHard * (1.0 - exp(-t * 2.0))) + uUp * tall * 0.45, side = normalize(cross(at, uUp) + vec3(1e-5, 0.0, 0.0));
          vA = uHard * smoothstep(0.0, 0.06, t) * exp(-t * 0.6) * smoothstep(4.0, 9.0, d);
          gl_Position = projectionMatrix * viewMatrix * vec4(at + side * position.x * wide + uUp * position.y * tall, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColour;
        uniform float uLight;
        varying vec2 vQ;
        varying float vA, vSeed;
        ${NOISE}
        void main() {
          float n = noise3(vec3(vQ.x * 3.0, vQ.y * 1.4, vSeed * 40.0)) * 0.6 + noise3(vec3(vQ.x * 9.0, vQ.y * 3.0, vSeed * 71.0)) * 0.4;
          float a = 0.80 * vA * (1.0 - smoothstep(0.15, 1.0, length(vQ) + 0.7 * (n - 0.5))) * (0.2 + 1.1 * n);
          if (a < 0.004) discard;
          gl_FragColor = vec4(uColour * uLight * (0.8 + 0.3 * vQ.y), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.a = a;
        }`,
    }));
    for (const m of [this.grit, this.skin]) { m.frustumCulled = false; m.renderOrder = 4; this.group.add(m); }
    this.group.visible = false;
  }

  // h: { age (s since the shock was here), az, el (where it came from, degrees), dp (Pa), a (sound's speed), at (the feet, from the
  // eye), up, colour, light, pixels (to a radian) }, or null for none.
  set(h) {
    this.group.visible = Boolean(h);
    if (!h) return;
    const u = this.uniforms, az = (h.az * Math.PI) / 180, el = (h.el * Math.PI) / 180;
    u.uAge.value = h.age;
    u.uWay.value.set(-Math.sin(az), 0, Math.cos(az));            // three.js's axes: east, up, south
    u.uSpeed.value = h.a / Math.max(Math.cos(el), 0.02);         // along the ground a front from above runs faster than sound
    u.uAt.value.set(...h.at);
    u.uUp.value.set(...h.up);
    u.uHard.value = Math.min(1.3, Math.sqrt(h.dp / 1500));
    u.uColour.value.setRGB(...h.colour);
    u.uLight.value = h.light;
    u.uPixels.value = h.pixels;
  }
}
