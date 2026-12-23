// Fair-weather cumulus with a body to it, for an eye low enough to see that clouds stand up: between their flat bases
// and their tallest tops the ray is walked, a step at a time, through heaps that stand where the globe's flat low
// cloud lies (earth-cloud.js's lowAt), each the taller the thicker it is there, its sides broken into billows by the
// noise blocks. So the field seen from orbit is the field flown through, and one goes into the other between 45 and 60 km
// off, or as the eye climbs past 25 km. Drawn at a fraction of the picture's size into a texture of its own, which
// the globe's shader lays over what it has drawn: cloud is soft, and a quarter of the pixels buys four times the
// steps. MIT.
//
// Lit as the flat cloud is, by the Sun through the air and by the sky; a heap's far side from the Sun is dark by what
// stands between, its base grey, its thin edges bright against the light. Within, the near things take a fog of the
// cloud's own thickness (cloudAt, below, the same shapes worked out on the processor for one point).

import * as THREE from 'three';
import { FAIR } from './earth-weather.js';
import { RE } from './frames.js';

export const VOLUME = { near: 45000, far: 60000, low: 19000, high: 25000 };   // m: how far off the heaps give way to the flat cloud, and how high the eye

export const CUMULUS_GLSL = /* glsl */ `
  const float CU_BASE = ${FAIR.base.toFixed(1)};
  const float CU_TOP = ${FAIR.top.toFixed(1)};
  // How dense the cloud is at a height z over q's ground: h how far the flat cloud stands up there (lowAt).
  float heap(vec3 q, float z, float h, float foot) {
    float t = (z - CU_BASE) / (CU_TOP - CU_BASE);
    if (h <= 0.0 || t < 0.0 || t > 1.0) return 0.0;
    float body = min(h * 2.3, 1.0) - 0.92 * t * t - 0.05;      // a dome: tall in the middle, nothing at the edge
    vec3 x = q + normalize(q) * (z * 1.35);                    // the height counted along the block too, or the billows would be curtains
    body += 0.34 * (textureLod(uGrain, x / 3900.0, grainLod(foot, 3900.0)).b - 0.62) * (0.35 + 0.65 * t);
    if (foot < 40.0) body += 0.13 * (textureLod(uGrain, TURN * x / 640.0, grainLod(foot, 640.0)).b - 0.6);
    return smoothstep(0.0, 0.16, body) * smoothstep(0.0, 0.05, t);
  }
`;

// The pass's own main(): what the clouds along a pixel's ray shine with, print-ready light before the exposure, and
// how much they hide. It shares every function and uniform of the globe's shader, which is put before it.
export const CUMULUS_MAIN = /* glsl */ `
  // The ray's two crossings of the shell at height h, from below or above; x > y where it misses.
  vec2 crossings(float b, float h) {
    float c = (uAlt - h) * (2.0 * RE + uAlt + h), disc = b * b - c;
    if (disc < 0.0) return vec2(1.0, -1.0);
    float s = sqrt(disc);
    // the root that would be lost to rounding is got from the other
    float far = b < 0.0 ? -b + s : (c < 0.0 ? -c / (b + s) : -1.0);
    float near = b < 0.0 ? c / (-b + s) : -b - s;
    return vec2(near, far);
  }
  void main() {
    vec3 d = rayDir(vNdc), o = -uEarthC;
    float b = dot(o, d), ground = hitOf(d), t0, t1;
    vec2 top = crossings(b, CU_TOP), base = crossings(b, CU_BASE);
    gl_FragColor = vec4(0.0);
    if (uAlt > CU_TOP) { if (top.x > top.y || top.y < 0.0 || b >= 0.0) return; t0 = top.x; t1 = base.x < base.y ? base.x : top.y; }
    else if (uAlt > CU_BASE) { t0 = 0.0; t1 = base.x < base.y && b < 0.0 ? base.x : top.y; }
    else { if (ground > 0.0) return; t0 = base.y; t1 = top.y; }
    t1 = min(t1, ${VOLUME.far.toFixed(1)});
    if (t0 >= t1) return;
    vec3 sunE = uToEcef * uSun, T, light = uSunE * skyLight(d, ground > 0.0, dot(d, uSun), T);
    float nu = dot(d, uSun), through = 1.0;
    // a fixed dither, so that the steps show as grain and not as rings
    float dither = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
    float t = t0 + dither * (50.0 + 0.012 * t0), depth = 0.0, seen = 0.0, stride = 0.0;
    vec3 glow = vec3(0.0);
    vec4 w = vec4(0.0);
    for (int i = 0; i < CUMULUS_STEPS; i++) {
      if (t > t1 || through < 0.02) break;
      float fine = 55.0 + 0.0155 * t, foot = t * uPixelAngle;
      vec3 p = o + d * t;
      float r = length(p), z = r - RE;
      vec3 e = uToEcef * (p / r), q = e * RE;
      if (i % 6 == 0) w = weatherAt(e, foot);
      float h = lowAt(q, w, max(foot, 60.0));
      if (h < -0.09) { t += fine * 3.2; stride = 3.2; continue; }
      if (h < 0.0) { t += fine * 1.4; stride = 1.4; continue; }
      float dens = heap(q, z, h, foot) * smoothstep(${VOLUME.far.toFixed(1)}, ${VOLUME.near.toFixed(1)}, t);
      // a long step has landed inside a heap: back to where it began, near enough, so that its side is met and not its middle
      if (dens > 0.05 && stride > 1.0) { t -= fine * (stride - 0.6) * 0.75; stride = 0.0; continue; }
      if (dens > 0.004) {
        // the Sun's way in: how much cloud stands a little and a good way toward it
        float mus = dot(p / r, uSun);
        vec3 a = q + sunE * 190.0, c = q + sunE * 620.0;
        float inA = heap(a, z + mus * 190.0, lowAt(a, w, 160.0), 160.0), inC = heap(c, z + mus * 620.0, lowAt(c, w, 300.0), 300.0);
        float lit = exp(-1.15 * dens - 1.5 * inA - 2.0 * inC), up = clamp((z - CU_BASE) / (CU_TOP - CU_BASE), 0.0, 1.0);
        vec3 sun = airSun(z, mus), sky = airSky(mus);
        // light handed on from drop to drop fills the shade, the more the higher in the heap
        vec3 c0 = sun * (0.30 * lit + 0.055 * smoothstep(0.0, 0.7, up) * max(mus, 0.0) + 0.35 * airPhaseM(nu) * lit * (1.0 - dens)) + sky * (0.30 / PI + 0.62 / PI * up) + sun * max(mus, 0.0) * 0.022;
        float hide = 1.0 - exp(-dens * fine * 0.0125);
        glow += through * hide * uSunE * c0;
        depth += through * hide * t;
        seen += through * hide;
        through *= 1.0 - hide;
      }
      t += fine;
    }
    if (seen <= 0.0) return;
    // the air before them, by how much of the ray's whole air lies nearer than they do
    float tc = depth / seen, up = dot(-d, normalize(o + d * tc)), zc = max(0.0, length(o + d * tc) - RE);
    vec3 Tc = uAlt > zc + 1.0 ? clamp(airT(zc, up) / max(airT(uAlt, -b / (RE + uAlt)), vec3(1e-3)), 0.0, 1.0) : clamp(airT(uAlt, b / (RE + uAlt)) / max(airT(zc, -up), vec3(1e-3)), 0.0, 1.0);
    if (uAlt > AIR_TOP) Tc = airT(zc, up);
    vec3 before = light * clamp((1.0 - Tc) / max(1.0 - T, vec3(1e-3)), 0.0, 1.0);
    gl_FragColor = vec4(glow * Tc + before * seen, seen);
  }
`;

/** The pass: drawn into its own texture just before the globe, at `share` of the picture's size each way. */
export class CumulusPass {
  constructor() {
    this.reads = { uVolume: { value: null }, uVolumeOn: { value: 0 }, uVolumeView: { value: new THREE.Vector4(0, 0, 1, 1) } };
    this.pixel = { value: 0.001 };
    this.uniforms = null;
    this.material = null;
    this.scene = new THREE.Scene();
    const tri = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.mesh = new THREE.Mesh(tri);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
    this.target = null;
    this.share = 0.5;
    this.steps = 0;
  }

  // The globe's own uniforms, once they are all there: everything but how wide a pixel is, which is this pass's own.
  take(uniforms) { this.uniforms = { ...uniforms, uPixelAngle: this.pixel }; }

  setQuality(vertexShader, fragmentShader, defines, steps, share) {
    this.steps = steps;
    this.share = share;
    this.material?.dispose();
    this.material = steps > 0 ? new THREE.ShaderMaterial({
      vertexShader, fragmentShader, uniforms: this.uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false, defines: { ...defines, CUMULUS_STEPS: steps },
    }) : null;
    if (this.material) this.mesh.material = this.material;
    else { this.target?.dispose(); this.target = null; }
  }

  // How much of the heaps an eye at this height sees: all of them low down, none from 25 km up.
  static weight(alt) { return Math.min(1, Math.max(0, (VOLUME.high - alt) / (VOLUME.high - VOLUME.low))); }

  // Drawn for the view about to be drawn into `target` (null: the canvas) from an eye at alt.
  draw(renderer, camera, target, alt, pixelAngle, tmp) {
    const on = this.material ? CumulusPass.weight(alt) : 0;
    this.reads.uVolumeOn.value = on;
    if (!(on > 0)) return;
    const size = target ? tmp.size.set(target.width, target.height) : renderer.getDrawingBufferSize(tmp.size);
    const w = Math.max(1, Math.ceil(size.x * this.share)), h = Math.max(1, Math.ceil(size.y * this.share));
    if (!this.target) {
      this.target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
      this.target.texture.name = 'orbit.cumulus';
    } else if (this.target.width !== w || this.target.height !== h) this.target.setSize(w, h);
    this.pixel.value = pixelAngle / this.share;
    this.reads.uVolume.value = null;   // never read while it is drawn into
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.target);
    renderer.render(this.scene, camera);
    renderer.setRenderTarget(target);
    renderer.autoClear = auto;
    this.reads.uVolume.value = this.target.texture;
  }

  bytes() { return this.target ? this.target.width * this.target.height * 8 : 0; }
}
