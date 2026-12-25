// Fair-weather cumulus with a body to it, for an eye low enough to see that clouds stand up: between their flat bases
// and their tallest tops the ray is walked, a step at a time, through heaps that stand where the globe's flat low
// cloud lies (earth-cloud.js's lowAt), each the taller the thicker it is there, its sides broken into billows by the
// noise blocks. So the field seen from orbit is the field flown through, and one goes into the other between 45 and 60 km
// off, ever farther as the eye climbs over them, until past 50 km up there is only the flat. Drawn at a fraction of the picture's size
// into a texture of its own, smoothed there, and laid by the globe's shader over what it has drawn: cloud is soft, and a
// quarter of the pixels buys four times the steps. MIT.
//
// Lit as the flat cloud is, by the Sun through the air and by the sky; a heap's far side from the Sun is dark by what
// stands between, its base grey, its thin edges bright against the light. Within, the near things take a fog of the
// cloud's own thickness (cloudAt, below, the same shapes worked out on the processor for one point).

import * as THREE from 'three';
import { FAIR } from './earth-weather.js';
import { RE } from './frames.js';

// m: how far off the heaps give way to the flat cloud, for an eye among them; how much farther for each metre it stands
// above `over`, whence a ray is through the layer in the fewer steps the higher the eye; and from how high it sees none.
export const VOLUME = { near: 45000, far: 60000, more: 8, over: 4000, low: 38000, high: 52000 };
export const REACH_GLSL = /* glsl */ `
  // How much of the low cloud t off is a heap, and the rest of it flat.
  float standing(float t) {
    float more = ${VOLUME.more.toFixed(1)} * max(0.0, uAlt - ${VOLUME.over.toFixed(1)});
    return 1.0 - smoothstep(${VOLUME.near.toFixed(1)} + 0.75 * more, ${VOLUME.far.toFixed(1)} + more, t);
  }
`;

export const CUMULUS_GLSL = /* glsl */ `
  const float CU_BASE = ${FAIR.base.toFixed(1)};
  const float CU_TOP = ${FAIR.top.toFixed(1)};
  // How dense the cloud is at a height z over q's ground: h how far the flat cloud stands up there (lowAt).
  float heap(vec3 q, float z, float h, float foot) {
    float t = (z - CU_BASE) / (CU_TOP - CU_BASE);
    if (h <= 0.0 || t < 0.0 || t > 1.0) return 0.0;
    float body = min(h * 1.75, 1.0) - 0.92 * t * t - 0.05;      // a dome: tall in the middle, nothing at the edge
    vec3 x = q + normalize(q) * (z * 1.35);                    // the height counted along the block too, or the billows would be curtains
    body += 0.4 * (textureLod(uGrain, x / 3900.0, grainLod(foot, 3900.0)).b - 0.62) * (0.35 + 0.65 * t);
    if (foot < 40.0) body += 0.19 * (textureLod(uGrain, TURN * x / 640.0, grainLod(foot, 640.0)).b - 0.6);
    #if CUMULUS_FINE
      if (foot < 9.0) body += 0.10 * (textureLod(uGrain, TURN * x / 117.0 + 0.3, grainLod(foot, 117.0)).b - 0.6);   // the curls on the billows
    #endif
    return smoothstep(0.0, 0.16, body) * smoothstep(0.0, 0.05, t);
  }
`;

// The pass's own main(): what the clouds along a pixel's ray shine with, print-ready light before the exposure, and
// how much they hide. It shares every function and uniform of the globe's shader, which is put before it.
export const CUMULUS_MAIN = /* glsl */ `
  const float STEP = CUMULUS_STEP;   // the walk's stride against the middle tier's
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
    t1 = min(t1, ${VOLUME.far.toFixed(1)} + ${VOLUME.more.toFixed(1)} * max(0.0, uAlt - ${VOLUME.over.toFixed(1)}));
    if (t0 >= t1) return;
    vec3 sunE = uToEcef * uSun, T, light = uSunE * skyLight(d, ground > 0.0, dot(d, uSun), T);
    float nu = dot(d, uSun), through = 1.0;
    // the start of the walk staggered over each block of 4 by 4 pixels, sixteen ways once each: the average over any such
    // block, which the next pass takes (SMOOTH), has sixteen times the steps and nothing of the pattern
    ivec2 at = ivec2(gl_FragCoord.xy) & 3;
    int odd = at.x ^ at.y;
    float dither = (float(((odd & 1) << 3) | ((at.y & 1) << 2) | (odd & 2) | (at.y >> 1)) + 0.5) / 16.0;
    // no step so long that it could pass over the whole layer, looking steeply down through it
    float longest = max(70.0 * STEP, (t1 - t0) * STEP / 11.0);
    float t = t0 + dither * min(longest, STEP * (55.0 + 0.0155 * t0)), depth = 0.0, seen = 0.0, last = t0;   // last: where the ray was last in the clear
    bool open_ = true;
    vec3 glow = vec3(0.0);
    vec4 w = vec4(0.0);
    for (int i = 0; i < CUMULUS_STEPS; i++) {
      if (t > t1 || through < 0.02) break;
      float fine = min(longest, STEP * (55.0 + 0.0155 * t)), foot = t * uPixelAngle;
      vec3 p = o + d * t;
      float r = length(p), z = r - RE;
      vec3 e = uToEcef * (p / r), q = e * RE;
      if (i % 6 == 0) w = weatherAt(e, foot);
      float h = lowAt(q, w, max(foot, 60.0));
      if (h < 0.0) { last = t; open_ = true; t += min(longest, fine * (h < -0.09 ? 3.2 : 1.4)); continue; }
      float dens = heap(q, z, h, foot) * standing(t);
      if (dens <= 0.004) { last = t; open_ = true; t += fine; continue; }
      // come into a heap out of the clear: its face is found between the two places by halving, so that a heap has one
      // clean side whatever the steps, and not a step's worth of teeth
      if (open_) {
        open_ = false;
        float a = last, c = t;
        for (int k = 0; k < 3; k++) {
          float m = 0.5 * (a + c);
          vec3 pm = o + d * m;
          float rm = length(pm);
          vec3 qm = uToEcef * (pm / rm) * RE;
          if (heap(qm, rm - RE, lowAt(qm, w, max(foot, 60.0)), foot) > 0.02) c = m; else a = m;
        }
        t = c;
        continue;
      }
      if (dens > 0.004) {
        // the Sun's way in: how much cloud stands a little and a good way toward it
        float mus = dot(p / r, uSun);
        #if CUMULUS_FINE
          // walked toward the Sun in five lengthening steps, so that every billow shades the next
          float way = 0.0;
          for (int k = 0; k < 5; k++) {
            float far = k == 0 ? 40.0 : k == 1 ? 120.0 : k == 2 ? 280.0 : k == 3 ? 600.0 : 1200.0, wide = k == 0 ? 80.0 : k == 1 ? 110.0 : k == 2 ? 220.0 : k == 3 ? 450.0 : 800.0;
            vec3 s = q + sunE * far;
            way += wide * heap(s, z + mus * far, lowAt(s, w, max(foot, far * 0.3)), max(foot, far * 0.12));
          }
          float lit = 0.82 * exp(-0.0052 * way - 0.35 * dens) + 0.18 * exp(-0.0011 * way);
        #else
          vec3 a = q + sunE * 190.0, c = q + sunE * 620.0;
          float inA = heap(a, z + mus * 190.0, lowAt(a, w, 160.0), 160.0), inC = heap(c, z + mus * 620.0, lowAt(c, w, 300.0), 300.0);
          float lit = exp(-1.15 * dens - 1.5 * inA - 2.0 * inC);
        #endif
        float up = clamp((z - CU_BASE) / (CU_TOP - CU_BASE), 0.0, 1.0);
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

// The average over the 4 by 4 texels at and beside each one, by four looks each at a corner where four texels meet. Any
// pattern that repeats every four texels goes out exactly, which four looks at the picture's own pixels, falling between
// corners, do not do: they left a weave. It comes out half a texel along; cloudsOver, which reads it, looks there.
const SMOOTH = /* glsl */ `
  precision highp float;
  uniform sampler2D uRaw;
  void main() {
    vec2 px = 1.0 / vec2(textureSize(uRaw, 0)), at = gl_FragCoord.xy * px;
    gl_FragColor = 0.25 * (textureLod(uRaw, at + px * vec2(-0.5, -0.5), 0.0) + textureLod(uRaw, at + px * vec2(1.5, -0.5), 0.0)
      + textureLod(uRaw, at + px * vec2(-0.5, 1.5), 0.0) + textureLod(uRaw, at + px * vec2(1.5, 1.5), 0.0));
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
    this.smooth = new THREE.ShaderMaterial({
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: SMOOTH, uniforms: { uRaw: { value: null } },
      depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false,
    });
    this.raw = null;       // as walked, each texel from its own start
    this.target = null;    // smoothed, which the globe reads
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
      vertexShader, fragmentShader, uniforms: this.uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false, defines: { ...defines, CUMULUS_STEPS: steps, CUMULUS_STEP: (steps >= 120 ? 0.42 : steps >= 60 ? 0.8 : 1).toFixed(2), CUMULUS_FINE: steps >= 120 ? 1 : 0 },
    }) : null;
    if (!this.material) {
      this.raw?.dispose();
      this.target?.dispose();
      this.raw = this.target = null;
    }
  }

  // How much of the heaps an eye at this height sees: all of them low down, none from 52 km up.
  static weight(alt) { return Math.min(1, Math.max(0, (VOLUME.high - alt) / (VOLUME.high - VOLUME.low))); }

  // Drawn for the view about to be drawn into `target` (null: the canvas) from an eye at alt.
  draw(renderer, camera, target, alt, pixelAngle, tmp) {
    const on = this.material ? CumulusPass.weight(alt) : 0;
    this.reads.uVolumeOn.value = on;
    if (!(on > 0)) return;
    const size = target ? tmp.size.set(target.width, target.height) : renderer.getDrawingBufferSize(tmp.size);
    const w = Math.max(1, Math.ceil(size.x * this.share)), h = Math.max(1, Math.ceil(size.y * this.share));
    if (!this.target) {
      const made = (name) => {
        const t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
        t.texture.name = name;
        return t;
      };
      this.raw = made('orbit.cumulus.raw');
      this.target = made('orbit.cumulus');
    } else if (this.target.width !== w || this.target.height !== h) {
      this.raw.setSize(w, h);
      this.target.setSize(w, h);
    }
    this.pixel.value = pixelAngle / this.share;
    this.reads.uVolume.value = null;   // never read while it is drawn into
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    this.mesh.material = this.material;
    renderer.setRenderTarget(this.raw);
    renderer.render(this.scene, camera);
    this.mesh.material = this.smooth;
    this.smooth.uniforms.uRaw.value = this.raw.texture;
    renderer.setRenderTarget(this.target);
    renderer.render(this.scene, camera);
    this.smooth.uniforms.uRaw.value = null;
    renderer.setRenderTarget(target);
    renderer.autoClear = auto;
    this.reads.uVolume.value = this.target.texture;
  }

  bytes() { return this.target ? 2 * this.target.width * this.target.height * 8 : 0; }
}
