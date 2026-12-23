// boom-draw.js — the sound barrier, drawn: the shock fronts as thin sheets that bend what is seen through them, the vapour that
// flashes round the wings, the dust and the line of pressure that race over the ground, and the whole picture's shudder as a
// front goes over the eye. boom-math.js has the sums; boom-view.js says when. Nothing here is drawn, or costs anything, but
// in the seconds it is there. MIT.
//
// The sheets are drawn last, over the finished picture: a copy of it is taken, and each piece of a front shows that copy moved
// a little, the way the front's own density step turns the light that crosses it (Snell's law for a thin step: the step in the
// index times the tangent of the angle), MAGNIFIED times over. So the front shows as schlieren pictures show it, strongest
// where it is seen edge on, and nothing at all where it is faced square.

import * as THREE from 'three';
import { MAGNIFIED, NOSE, SECTIONS, WING_Y, draw, finPlates, frontGrid, sections, strikes, widest } from './boom-math.js';
import { RE, length, sub, three } from './frames.js';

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
  attribute float rim;
  varying vec3 vN;
  varying vec3 vP;
  varying vec3 vW;
  varying float vDp;
  varying float vAge;
  varying float vHigh;
  varying float vRim;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalMatrix * nor;
    vP = mv.xyz;
    vW = position;
    vDp = dp;
    vAge = age;
    vHigh = high;
    vRim = rim;
    gl_Position = projectionMatrix * mv;
  }`;
const SHEET_FRAG = /* glsl */ `
  uniform sampler2D uFrame;
  uniform vec2 uSize;
  uniform float uFocal;      // pixels per radian at the middle of the picture
  uniform float uIndex;      // the index's step per pascal, times how much stronger than life it is drawn
  uniform float uFade;
  uniform float uWhite;      // what white is in the picture: 1 on the canvas, more in light
  uniform vec3 uDrift;
  uniform vec3 uSun;         // toward the Sun, in the eye's axes
  varying vec3 vN;
  varying vec3 vP;
  varying vec3 vW;
  varying float vDp;
  varying float vAge;
  varying float vHigh;
  varying float vRim;
  ${NOISE}
  void main() {
    if (vHigh < 0.0) discard;
    vec3 n = normalize(vN), v = normalize(-vP);
    // the air it runs through is never quite even: the sheet is a little rough, so its edge shimmers
    float far = length(vP);
    float rough = noise3((vW + uDrift) * 0.11) - 0.5 + 0.5 * (noise3((vW + uDrift) * 0.37) - 0.5);
    n = normalize(n + 0.06 * rough * vec3(0.6, 1.0, 0.3));
    float c = dot(n, v), s = sqrt(max(0.0, 1.0 - c * c)), slant = min(s / max(abs(c), 0.02), 22.0);
    float bend = uIndex * vDp * slant * (1.0 + 0.6 * rough) * (0.55 + 0.6 * vRim);   // rad, as drawn
    vec2 way = n.xy * sign(c);
    way /= max(length(way), 1e-4);
    float px = bend * uFocal, most = 0.022 * uSize.y;
    px = most * (1.0 - exp(-px / most));
    float edge = smoothstep(1.2, 9.0, slant);
    float shown = uFade * smoothstep(0.0, 3.0, vHigh) * exp(-vAge * 0.16) * smoothstep(1.0, 5.0, far) * smoothstep(0.25, 3.0, px) * edge * edge * (0.16 + 0.5 * smoothstep(0.02, 0.6, vRim));
    if (shown < 0.004) discard;
    vec2 at = clamp((gl_FragCoord.xy + way * px) / uSize, vec2(0.001), vec2(0.999));
    vec3 col = texture2D(uFrame, at).rgb;
    // light is bent out of one side of the sheet and into the other: a dark line and a bright one, as schlieren has them
    float side = dot(way, normalize(vec2(0.35, 0.94)));
    col *= 1.0 + 0.30 * edge * side * smoothstep(0.5, 5.0, px);
    // and it catches the Sun where the eye looks through it toward it
    col += uWhite * 0.05 * edge * pow(max(0.0, dot(-v, uSun)), 24.0);
    gl_FragColor = vec4(col, shown);
  }`;

// The front folds where it is widest, and there its rays run together: that ring is where it is strongest, and all that a
// camera makes of a front seen from inside. It is drawn as a line of light and shade, as a schlieren picture has it: a ribbon
// that faces the eye, a few pixels wide however far off, the picture behind it drawn aside.
const RIM_VERT = /* glsl */ `
  attribute vec3 along;
  attribute float side;
  attribute float dp;
  attribute float high;
  uniform vec2 uSize;
  uniform float uFocal;
  varying float vSide;
  varying float vDp;
  varying float vHigh;
  varying float vFar;
  varying vec2 vOut;
  varying vec3 vEye;
  varying vec3 vW;
  void main() {
    vW = position;
    vec4 mv = modelViewMatrix * vec4(position, 1.0), mn = modelViewMatrix * vec4(position + along, 1.0);
    vec3 t = normalize(mn.xyz - mv.xyz), v = normalize(-mv.xyz), w = normalize(cross(t, v) + vec3(1e-5, 0.0, 0.0));
    float far = length(mv.xyz), half_ = max(0.75, 0.0042 * uSize.y * far / uFocal);     // m: a metre and a half across, or eight thousandths of the picture
    vOut = normalize(w.xy + vec2(1e-5));
    mv.xyz += w * side * half_;
    vSide = side;
    vDp = dp;
    vHigh = high;
    vFar = far;
    vEye = v;
    gl_Position = projectionMatrix * mv;
  }`;
const RIM_FRAG = /* glsl */ `
  uniform sampler2D uFrame;
  uniform vec2 uSize;
  uniform float uFocal, uIndex, uFade, uWhite;
  uniform vec3 uSun;
  varying float vSide;
  varying float vDp;
  varying float vHigh;
  varying float vFar;
  varying vec2 vOut;
  varying vec3 vEye;
  varying vec3 vW;
  uniform vec3 uDrift;
  ${NOISE}
  void main() {
    if (vHigh < 0.0) discard;
    // the air the front has come through is uneven: here the ring is sharp, there it has frayed
    float frayed = 0.25 + 1.1 * noise3((vW + uDrift) * 0.045) * (0.55 + 0.9 * noise3((vW + uDrift) * 0.19));
    float bell = exp(-vSide * vSide * 5.0), px = min(uIndex * vDp * 9.0 * uFocal, 0.014 * uSize.y);
    vec3 col = texture2D(uFrame, clamp((gl_FragCoord.xy + vOut * px * vSide * bell * 2.4) / uSize, vec2(0.001), vec2(0.999))).rgb;
    float light = exp(-pow((vSide - 0.16) * 5.0, 2.0)), shade = exp(-pow((vSide + 0.40) * 3.4, 2.0)), hard = clamp(vDp / 1400.0 + 0.10, 0.0, 1.0) * frayed;
    // it has no light of its own: what was behind it, gathered and thinned, and near the Sun's way a glint of it
    float glint = pow(max(0.0, dot(-vEye, uSun)), 10.0);
    col = col * (1.0 + 0.55 * light * hard - 0.42 * shade * hard) + uWhite * (0.022 + 0.30 * glint) * light * hard;
    float a = uFade * min(1.0, 1.5 * hard) * smoothstep(1.0, 0.5, abs(vSide)) * smoothstep(0.0, 4.0, vHigh) * smoothstep(1.5, 9.0, vFar);
    if (a < 0.004) discard;
    gl_FragColor = vec4(col, a);
  }`;
const RIM_N = 160;

export class Fronts {
  constructor({ rings = 44, around = 49 } = {}) {
    Object.assign(this, { rings, around });
    const n = rings * around;
    this.scene = new THREE.Scene();
    this.uniforms = {
      uFrame: { value: null }, uSize: { value: new THREE.Vector2(1, 1) }, uFocal: { value: 1000 }, uIndex: { value: 0 }, uFade: { value: 1 }, uWhite: { value: 1 },
      uDrift: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(0, 0, -1) },
    };
    const index = [];
    for (let k = 0; k < rings - 1; k++) for (let j = 0; j < around - 1; j++) { const a = k * around + j, b = a + 1, c = a + around, d = c + 1; index.push(a, c, b, b, c, d); }
    this.sheets = ['tail', 'bow'].map((which, i) => {
      const g = new THREE.BufferGeometry(), data = { pos: new Float32Array(3 * n), nor: new Float32Array(3 * n), dp: new Float32Array(n), age: new Float32Array(n), high: new Float32Array(n), rim: new Float32Array(n) };
      const attr = (name, array, size) => { const a = new THREE.BufferAttribute(array, size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); };
      attr('position', data.pos, 3); attr('nor', data.nor, 3); attr('dp', data.dp, 1); attr('age', data.age, 1); attr('high', data.high, 1); attr('rim', data.rim, 1);
      g.setIndex(index);
      const m = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: SHEET_VERT, fragmentShader: SHEET_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
      const mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      mesh.renderOrder = i;
      this.scene.add(mesh);
      return { which, data, g, mesh, rim: this.rimOf() };
    });
  }

  rimOf() {
    const n = 2 * (RIM_N + 1), g = new THREE.BufferGeometry(), data = { position: new Float32Array(3 * n), along: new Float32Array(3 * n), side: new Float32Array(n), dp: new Float32Array(n), high: new Float32Array(n) }, idx = [];
    for (let i = 0; i <= RIM_N; i++) { data.side[2 * i] = -1; data.side[2 * i + 1] = 1; if (i < RIM_N) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2); }
    for (const [k, a] of Object.entries(data)) g.setAttribute(k, new THREE.BufferAttribute(a, a.length / n).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(idx);
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: RIM_VERT, fragmentShader: RIM_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    this.scene.add(mesh);
    return { data, g, mesh };
  }

  // The widest ring of a front, asked for finely: { c, r, u, v, dp }, or null where the front has none (a steady cone runs on).
  setRim(rim, w, cam) {
    rim.mesh.visible = Boolean(w);
    if (!w) return;
    const { position, along, dp, high } = rim.data;
    for (let i = 0; i <= RIM_N; i++) {
      const a = (2 * Math.PI * i) / RIM_N, c = Math.cos(a), s = Math.sin(a), p = [0, 1, 2].map((k) => w.c[k] + (c * w.u[k] + s * w.v[k]) * w.r), t = [0, 1, 2].map((k) => -s * w.u[k] + c * w.v[k]);
      const h = p[2] + (p[0] * p[0] + p[1] * p[1]) / (2 * RE), q = three(sub(p, cam)), d = three(t);
      for (const j of [2 * i, 2 * i + 1]) { position.set(q, 3 * j); along.set(d, 3 * j); dp[j] = w.dp; high[j] = h; }
    }
    for (const a of Object.values(rim.g.attributes)) a.needsUpdate = true;
  }

  // Set the fronts of now, seen from cam (site frame). Returns whether there is anything to draw.
  set(flown, t, near, up, cam) {
    let any = false;
    for (const s of this.sheets) {
      const got = frontGrid(flown, t, s.which, near, up, cam, this.rings, this.around, s.data);
      this.setRim(s.rim, got ? widest(flown, t, s.which, near, up) : null, cam);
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

  draw(renderer, camera, frame, { index, fade, white, drift, sun }) {
    const u = this.uniforms, w = renderer.domElement.width, h = renderer.domElement.height;
    u.uFrame.value = frame;
    u.uSize.value.set(w, h);
    u.uFocal.value = (0.5 * h) / Math.tan((camera.fov * Math.PI) / 360);
    u.uIndex.value = index * MAGNIFIED;
    u.uFade.value = fade;
    u.uWhite.value = white;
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

// The cloud in the cold air over the wings: marched through, a body-shaped cone from the shoulders back to the shock, which
// ends it like a knife. In the craft's own axes (x forward, y up, z right). The craft hides what is behind it: its body is
// taken as an oval of its own width and depth at each metre, its wing and its fins as the flat plates they are, all of them
// read off the shape that is drawn.
export class Vapour {
  constructor(steps = 14) {
    const v3 = (v) => `vec3(${v.map((x) => x.toFixed(4)).join(',')})`, n1 = (x) => x.toFixed(3), fins = finPlates();
    this.uniforms = {
      uMist: { value: 0 }, uWide: { value: 15 }, uSweep: { value: 0.2 }, uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunLight: { value: new THREE.Color(1, 1, 1) },
      uSky: { value: new THREE.Color(0.3, 0.4, 0.55) }, uEye: { value: new THREE.Vector3() }, uShock: { value: -9 },
      uShape: { value: sections().map((v) => new THREE.Vector4(...v)) },
    };
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms, defines: { STEPS: steps }, transparent: true, depthWrite: false, depthTest: false, side: THREE.BackSide,
      premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform float uMist, uWide, uSweep, uTime, uShock;
        uniform vec3 uSun, uSunLight, uSky, uEye;
        uniform vec4 uShape[${SECTIONS}];
        varying vec3 vP;
        ${NOISE}
        vec4 craft(float x) { float s = clamp(${NOSE.toFixed(1)} - x, 0.0, ${(SECTIONS - 1.001).toFixed(3)}); int i = int(s); return mix(uShape[i], uShape[i + 1], s - float(i)); }   // sections(), above
        float body(vec3 q) { vec4 h = craft(q.x); return length(vec2((q.y - h.x) / max(h.y, 0.05), q.z / max(h.z, 0.05))); }
        // how thick the mist is at q: nothing ahead of the shoulders; over the wing it fills the cold air out to a round
        // cone's flank, thickest there and at the back; and the shock, which warms the air again, ends it like a knife
        float thick(vec3 q) {
          vec4 h = craft(q.x);
          vec2 a = vec2(q.y - h.x, q.z);
          float r = length(a), skin = r / max(length(a / max(h.yz, vec2(0.05))), 1e-3);
          float shock = uShock - uSweep * r, u = (6.5 - q.x) / (6.5 - shock);
          if (u <= 0.0 || u >= 1.0 || r < skin - 0.15) return 0.0;
          float flank = mix(skin + 0.5, uWide, pow(u, 0.62)), out_ = (r - skin) / max(flank - skin, 0.4);
          // drawn out along the flow, as the air is: long streaks, few lumps
          float curls = noise3(vec3(q.x * 0.16 + uTime * 30.0, a * 0.50)) * 0.62 + noise3(vec3(q.x * 0.42 + uTime * 60.0, a * 1.5)) * 0.38;
          float in_ = 1.0 - smoothstep(0.80, 1.0, out_ + 0.13 * (curls - 0.5));
          return in_ * smoothstep(0.0, 0.42, u) * (1.0 - smoothstep(0.975, 1.0, u)) * (0.30 + 0.70 * smoothstep(0.15, 0.9, out_) + 0.55 * smoothstep(0.7, 1.0, u)) * (0.72 + 0.56 * curls);
        }
        float plate(vec3 o, vec3 d, vec3 n, vec3 up, vec3 root) {   // where the ray meets a fin, or far off
          float k = dot(d, n);
          if (abs(k) < 1e-4) return 1e6;
          float t = dot(root - o, n) / k;
          vec3 q = o + d * t - root;
          float y = dot(q, up), f = y / ${n1(fins[0].height)};
          float le = mix(${fins[0].lead.map(n1).join(', ')}, f), te = mix(${fins[0].trail.map(n1).join(', ')}, f), x = o.x + d.x * t;
          return t > 0.0 && f > -0.2 && f < 1.0 && x < le && x > te ? t : 1e6;
        }
        void main() {
          vec3 o = uEye, d = normalize(vP - uEye);
          // through a drum as wide as the cone and as long: between its ends, and inside its wall
          float back_ = uShock - uSweep * uWide - 0.2, xa = (6.5 - o.x) / d.x, xb = (back_ - o.x) / d.x;
          float t0 = max(0.0, min(xa, xb)), t1 = max(xa, xb), R = uWide + 1.0;
          vec2 p2 = vec2(o.y - 0.4, o.z), d2 = d.yz;
          float A = max(dot(d2, d2), 1e-6), B = dot(p2, d2), C = dot(p2, p2) - R * R, D = B * B - A * C;
          if (D <= 0.0) discard;
          t0 = max(t0, (-B - sqrt(D)) / A);
          t1 = min(t1, (-B + sqrt(D)) / A);
          ${fins.map((f) => `t1 = min(t1, plate(o, d, ${v3(f.n)}, ${v3(f.up)}, ${v3(f.root)}));`).join('\n          ')}
          // the wing is a thin plate: what is under it is behind it from above, and what is over it from below
          float tw = (${WING_Y.toFixed(2)} - o.y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y);
          vec3 qw = o + d * tw;
          if (tw > 0.0 && abs(qw.z) < craft(qw.x).w) t1 = min(t1, tw);
          if (t1 <= t0) discard;
          float dt = (t1 - t0) / float(STEPS), jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          vec3 light = vec3(0.0);
          float clear = 1.0, g = dot(d, uSun);
          // drops this small throw light on, forward most: bright rimmed against the Sun
          float phase = 0.55 + 0.45 * g * g + 1.9 * pow(max(0.0, g), 10.0);
          bool met = false;
          for (int i = 0; i < STEPS && !met; i++) {
            float at = t0 + (float(i) + jitter) * dt, len = dt;
            vec3 q = o + d * at;
            if (body(q) < 0.94) {                                      // the craft is in the way from here on: up to its very skin, and no further
              float in0 = at - dt, in1 = at;
              for (int j = 0; j < 5; j++) { float m = 0.5 * (in0 + in1); if (body(o + d * m) < 0.94) in1 = m; else in0 = m; }
              len = max(0.0, in0 - (at - 0.5 * dt));
              q = o + d * (in0 - 0.5 * len);
              met = true;
            }
            float k = thick(q) * uMist;
            if (k < 1e-4) continue;
            float shade = exp(-0.55 * uMist * (thick(q + uSun * 1.6) * 1.6 + thick(q + uSun * 4.5) * 2.9));
            float part = 1.0 - exp(-k * len);
            light += clear * part * (uSunLight * phase * (0.18 + 0.82 * shade) + uSky);
            clear *= 1.0 - part;
          }
          float alpha = 1.0 - clear;
          if (alpha < 0.003) discard;
          gl_FragColor = vec4(light / max(alpha, 1e-3), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * alpha, alpha);
        }`,
    });
    const box = new THREE.BoxGeometry(35, 48, 60);
    box.translate(-8.5, 0, 0);
    this.mesh = new THREE.Mesh(box, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
    this.basis = new THREE.Matrix4();
  }

  // at: the craft from the eye; fwd, up, right its axes; all three.js's. sun toward it; light and sky, what falls on the mist.
  set({ at, fwd, up, right, mist, shape, time, sun, light, sky }) {
    this.mesh.visible = mist > 0.004 && shape.on > 0.01;
    if (!this.mesh.visible) return;
    const x = new THREE.Vector3(...fwd), y = new THREE.Vector3(...up), z = new THREE.Vector3(...right), u = this.uniforms;
    this.basis.makeBasis(x, y, z).setPosition(...at);
    this.mesh.matrixAutoUpdate = false;
    this.mesh.matrix.copy(this.basis);
    this.mesh.matrixWorldNeedsUpdate = true;
    const body = (v) => new THREE.Vector3(v.dot(x), v.dot(y), v.dot(z));
    u.uEye.value.copy(body(new THREE.Vector3(...at).negate()));
    u.uSun.value.copy(body(new THREE.Vector3(...sun)));
    u.uMist.value = mist;
    u.uWide.value = shape.wide;
    u.uSweep.value = shape.sweep;
    u.uShock.value = shape.shock ?? -10;
    u.uTime.value = time % 1000;
    u.uSunLight.value.setRGB(...light);
    u.uSky.value.setRGB(...sky);
  }
}

// ---- the ground ---------------------------------------------------------------------------------------

// What the shocks throw up where they strike the ground: puffs, each where one of the craft's rays came down and from when it
// did, growing, rising and thinning out behind the line; and the line itself, bright and then dark, the shadow the bent light
// throws. Puffs are made from the seed as the craft flies on, so the same flight raises the same dust.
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
          float size = (1.6 + 9.0 * k) * (0.35 + 1.5 * (1.0 - exp(-age * 1.1))) * (0.6 + 0.8 * when.w);
          vec3 at = uHome + where + uUp * (size * 0.32 + 2.2 * k * (1.0 - exp(-age * 1.6)));
          vec4 mv = viewMatrix * vec4(at, 1.0);
          mv.xy += position.xy * size * vec2(1.35, 0.8);
          vA = k * smoothstep(0.0, 0.07, age) * exp(-age * 0.75);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColour;
        uniform float uLight;
        varying vec2 vQ;
        varying float vA, vSeed;
        ${NOISE}
        void main() {
          float r = length(vQ), n = noise3(vec3(vQ * 1.7, vSeed * 40.0)) * 0.6 + noise3(vec3(vQ * 4.1, vSeed * 71.0)) * 0.4;
          float a = vA * smoothstep(1.0, 0.25, r + 0.5 * (n - 0.5)) * (0.35 + 0.9 * n);
          if (a < 0.004) discard;
          gl_FragColor = vec4(uColour * uLight * (0.75 + 0.35 * vQ.y), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.a = min(a, 0.85);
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
          float up = exp(-pow((v.x - 0.35) * 5.5, 2.0)), down = exp(-pow((v.x + 0.15) * 4.0, 2.0));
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

export const farFrom = (a, b) => length(sub(a, b));
