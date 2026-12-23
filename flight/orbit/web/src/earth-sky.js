// The sky's table: once a frame, the air's light for every direction from the eye, worked out into a small
// texture, which every pixel of the globe's picture then reads. The Earth is a sphere, so along a ray the air
// from the eye to the ground, or out to space, depends on the ray's direction alone: its height against the
// horizon and its angle round from the Sun. Hillaire's sky-view table (2020), here for eyes above the air as
// well as in it, and holding the ground's haze as well as the sky.
//
// Three textures from one draw: the light Rayleigh's scattering sends, the haze's, and the light scattered more
// than once, the first two without their phase functions, which each pixel applies for itself, so the Sun's glow
// is sharp however coarse the table; and what share of the light behind comes through. The rows crowd the horizon,
// where the light changes fastest, the upper half for rays that miss the ground and the lower for those that meet
// it, so nothing bleeds across the limb. MIT.

import * as THREE from 'three';
import { AIR_GLSL, E_SIZE, M_SIZE, T_SIZE, airTables, halfBytes } from './earth-air.js';
import { RE } from './frames.js';

let textures = null;
// The fixed tables as textures, made once and shared by every shader that reads them.
export function airUniforms() {
  if (!textures) {
    const A = airTables();
    const tex = (table, w, h, name) => {
      const t = new THREE.DataTexture(halfBytes(table), w, h, THREE.RGBAFormat, THREE.HalfFloatType);
      Object.assign(t, { name, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, generateMipmaps: false });
      t.needsUpdate = true;
      return t;
    };
    textures = {
      uAirT: { value: tex(A.transmittance, ...T_SIZE, 'orbit.air.transmittance') },
      uAirM: { value: tex(A.multiple, ...M_SIZE, 'orbit.air.multiple') },
      uAirE: { value: tex(A.ground, E_SIZE, 1, 'orbit.air.ground') },
    };
  }
  return textures;
}

// Where a direction lies in the table. mu: the ray's cosine from the vertical; the horizon's and the top's from
// the eye's height; the angle round from the Sun, 0 to pi. Shared by the pass that fills it and those that read.
const VIEW_GLSL = /* glsl */ `
  uniform vec4 uSkyView;     // the horizon's cosine from the eye, the air's top edge's, the table's width and height
  float skyRow(float mu, bool ground) {   // 0 to 1, the table's row's middle
    float half_ = uSkyView.w * 0.5;
    float t = ground ? (uSkyView.x - mu) / (uSkyView.x + 1.0) : (mu - uSkyView.x) / (uSkyView.y - uSkyView.x);
    float k = sqrt(clamp(t, 0.0, 1.0)) * (half_ - 1.0) + 0.5;
    return (ground ? half_ - k : half_ + k) / uSkyView.w;
  }
`;

// Read by the globe's shaders: the air's light along d (for sunlight of 1) and what comes through it. ground:
// whether the ray meets the ground.
export const SKY_VIEW_GLSL = /* glsl */ `
  ${VIEW_GLSL}
  uniform sampler2D uSkyR;
  uniform sampler2D uSkyS;
  uniform sampler2D uSkyT;
  uniform vec3 uUp;          // the vertical at the eye
  uniform vec3 uSunFlat;     // the Sun's direction laid on the level there, unit
  vec3 skyLight(vec3 d, bool ground, float nu, out vec3 through) {
    float mu = dot(d, uUp);
    if (!ground && mu >= uSkyView.y && uSkyView.y < 0.999) { through = vec3(1.0); return vec3(0.0); }   // over the air's top
    vec3 flat_ = d - mu * uUp;
    float c = clamp(dot(flat_, uSunFlat) / max(length(flat_), 1e-6), -1.0, 1.0);
    vec2 uv = vec2((acos(c) / 3.14159265 * (uSkyView.z - 1.0) + 0.5) / uSkyView.z, skyRow(mu, ground));
    vec4 a = textureLod(uSkyR, uv, 0.0), b = textureLod(uSkyS, uv, 0.0), t = textureLod(uSkyT, uv, 0.0);
    through = t.rgb;
    return a.rgb * airPhaseR(nu) + vec3(a.a, t.a, b.a) * airPhaseM(nu) + b.rgb;
  }
`;

// The natural light as a print shows it: the exposure, a little more colour than three wavelengths give, and a
// steeper scale about a middle grey, as film and every camera's own processing have, so that the air's veil from
// orbit lies back and white cloud stands out. Chosen by eye; what shines by itself (towns, airglow) is added after.
export const PRINT_GLSL = /* glsl */ `
  uniform float uGain;       // the exposure of the natural light
  uniform vec4 uLook;        // the print's: colour, the middle grey, the scale's steepness under it and over it
  vec3 print(vec3 c) {
    c *= uGain;
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = max(vec3(0.0), l + uLook.x * (c - l));
    float k = max(l, 1e-6) / uLook.y;
    return min(c * (k < 1.0 ? pow(k, uLook.z) : min(pow(k, uLook.w), 2.2)), vec3(400.0));
  }
`;

const VERTEX = /* glsl */ `
  void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const FRAGMENT = /* glsl */ `
  precision highp float;
  precision highp int;
  layout(location = 0) out vec4 outR;
  layout(location = 1) out vec4 outS;
  layout(location = 2) out vec4 outT;
  uniform float uH;          // the eye's height, m
  uniform float uMus;        // the Sun's cosine from the vertical at the eye
  const float RE = ${RE.toFixed(1)};
  ${AIR_GLSL}
  ${VIEW_GLSL}
  void main() {
    float half_ = uSkyView.w * 0.5, row = floor(gl_FragCoord.y);
    bool ground = row < half_;
    float k = (ground ? half_ - 1.0 - row : row - half_) / (half_ - 1.0), t2 = k * k;
    float mu = ground ? uSkyView.x - t2 * (uSkyView.x + 1.0) : uSkyView.x + t2 * (uSkyView.y - uSkyView.x);
    float az = floor(gl_FragCoord.x) / (uSkyView.z - 1.0) * 3.14159265;
    float s = sqrt(max(0.0, 1.0 - mu * mu)), sunS = sqrt(max(0.0, 1.0 - uMus * uMus));
    float nu = clamp(mu * uMus + s * sunS * cos(az), -1.0, 1.0);

    // from above the air, where the ray comes into it
    float r0 = RE + uH, h = uH, from = 0.0, m = mu;
    if (uH > AIR_TOP) {
      float b = r0 * mu, disc = max(0.0, b * b - (uH - AIR_TOP) * (r0 + RE + AIR_TOP));
      from = max(0.0, -b - sqrt(disc));
      h = AIR_TOP;
      m = clamp((b + from) / (RE + AIR_TOP), -1.0, 1.0);
    }
    float r = RE + h, L = airTop(h, m);
    if (ground) {
      float c = h * (2.0 * RE + h), disc = max(0.0, r * r * m * m - c);
      L = c / max(1e-3, -r * m + sqrt(disc));
    }
    // the samples packed toward where the air is, as earth-air.js's raySpans places them
    float low = -r * m;
    bool dips = !ground && low > 0.0 && low < L, deep = ground && h > 1200.0;
    int nA = STEPS / 2;
    vec3 through = vec3(1.0), sumR = vec3(0.0), sumM = vec3(0.0), sumS = vec3(0.0);
    for (int i = 0; i < STEPS; i++) {
      bool first = i < nA;
      float n = float(dips ? (first ? nA : STEPS - nA) : STEPS), j = float(dips && !first ? i - nA : i);
      float s0 = j / n, s1 = (j + 1.0) / n;
      bool far = dips ? first : deep;
      float a0 = far ? 1.0 - (1.0 - s0) * (1.0 - s0) : s0 * s0, a1 = far ? 1.0 - (1.0 - s1) * (1.0 - s1) : s1 * s1;
      float A = dips && !first ? low : 0.0, len = dips ? (first ? low : L - low) : L;
      float t = A + len * 0.5 * (a0 + a1), ds = len * (a1 - a0);
      float rr = sqrt(r * r + t * t + 2.0 * r * t * m), hh = max(0.0, rr - RE);
      float mus = clamp((r0 * uMus + (from + t) * nu) / rr, -1.0, 1.0);
      vec3 sun = airSun(hh, mus), glow = airGlow(hh, mus);
      vec3 sR = AIR_R * exp(-hh / 8000.0), sM = AIR_M * exp(-hh / 1200.0);
      vec3 ext = sR + sM * (AIR_MX / AIR_M) + AIR_O * max(0.0, 1.0 - abs(hh - 25000.0) / 15000.0);
      vec3 x = ext * ds, gone = exp(-x);
      vec3 share = through * ds * mix((1.0 - gone) / max(x, vec3(1e-9)), 1.0 - 0.5 * x, vec3(lessThan(x, vec3(1e-3))));
      sumR += share * sR * sun;
      sumM += share * sM * sun;
      sumS += share * (sR + sM) * glow;
      through *= gone;
    }
    outR = vec4(sumR, sumM.r);
    outS = vec4(sumS, sumM.b);
    outT = vec4(through, sumM.g);
  }
`;

export class SkyView {
  // width: angles round from the Sun; height: rows, half above the horizon and half below; steps: samples of the
  // air along each ray
  constructor() {
    this.uniforms = {
      ...airUniforms(), uH: { value: 0 }, uMus: { value: 1 }, uSkyView: { value: new THREE.Vector4(0, 1, 64, 96) },
    };
    this.material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: this.uniforms,
      depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false, defines: { STEPS: 24 },
    });
    this.scene = new THREE.Scene();
    const tri = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.mesh = new THREE.Mesh(tri, this.material);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
    this.camera = new THREE.Camera();
    this.target = null;
    this.stale = true;
    // what the readers take: the same objects whatever is made again behind them
    this.reads = {
      uSkyView: this.uniforms.uSkyView, uSkyR: { value: null }, uSkyS: { value: null }, uSkyT: { value: null },
      uUp: { value: new THREE.Vector3(0, 1, 0) }, uSunFlat: { value: new THREE.Vector3(1, 0, 0) },
    };
  }

  setSize(width, height, steps) {
    const v = this.uniforms.uSkyView.value;
    if (this.target && v.z === width && v.w === height && this.material.defines.STEPS === steps) return;
    this.target?.dispose();
    this.target = new THREE.WebGLRenderTarget(width, height, {
      count: 3, type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false,
    });
    this.target.textures.forEach((t, i) => { t.name = `orbit.sky.${'RST'[i]}`; });
    [this.reads.uSkyR.value, this.reads.uSkyS.value, this.reads.uSkyT.value] = this.target.textures;
    v.z = width;
    v.w = height;
    this.material.defines.STEPS = steps;
    this.material.needsUpdate = true;
    this.stale = true;
  }

  // The eye's height and the Sun's direction (three.js axes), and the vertical at the eye.
  set(alt, up, sun) {
    const h = Math.max(0.5, alt), r = RE + h, u = this.uniforms, v = u.uSkyView.value;
    const mus = Math.min(1, Math.max(-1, up.dot(sun)));
    u.uH.value = h;
    u.uMus.value = mus;
    v.x = -Math.sqrt(h * (2 * RE + h)) / r;
    v.y = h > 100000 ? -Math.sqrt((h - 100000) * (r + RE + 100000)) / r : 1;
    this.reads.uUp.value.copy(up);
    const flat = this.reads.uSunFlat.value.copy(sun).addScaledVector(up, -mus);
    if (flat.lengthSq() < 1e-10) flat.set(Math.abs(up.y) < 0.9 ? 0 : 1, Math.abs(up.y) < 0.9 ? 1 : 0, 0).addScaledVector(up, -up.y);   // the Sun overhead: any way round will do
    flat.normalize();
    this.stale = true;
  }

  // Filled again where the eye or the Sun has moved since; whatever was being drawn into is bound again.
  draw(renderer) {
    if (!this.stale || !this.target) return;
    this.stale = false;
    const was = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel(), auto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.target);
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(was, face, mip);
    renderer.autoClear = auto;
  }

  bytes() { return this.target ? this.target.width * this.target.height * 24 : 0; }
}
