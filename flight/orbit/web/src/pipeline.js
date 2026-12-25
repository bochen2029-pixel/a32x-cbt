// How a frame reaches the screen. At low the scenes are drawn straight to the canvas, each material
// tone-mapping itself. Above low they are drawn into a half-float target with multisampling, so the
// Sun, the lights and the plume keep their true brightness; what is brighter than white is blurred
// into a glow (three.js's UnrealBloomPass), and the whole is tone-mapped once on its way to the canvas.
// The idea of an HDR picture with AgX's roll-off and the plume blooming above it is from the owner's
// booster-lander-simulator (docs/provenance.md, 1h, Graphics); the code is this file's. MIT.

import * as THREE from 'three';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

// What blooms: light above the threshold, and no more of it than CLAMP, so the Sun's disc (thousands
// of times white) glows without washing out the frame. It is held to that by its strongest colour, the
// others with it: cut one by one, a low Sun's red and green came out alike, and it glowed green over the
// grass. NaN and infinity, which a blur would spread into squares, are dropped.
const BRIGHT = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform float luminosityThreshold;
  uniform float smoothWidth;
  varying vec2 vUv;
  const float CLAMP = 12.0;
  void main() {
    vec3 c = texture2D(tDiffuse, vUv).rgb;
    float sum = c.r + c.g + c.b;
    if (isnan(sum) || isinf(sum)) c = vec3(0.0);
    c = max(c, vec3(0.0));
    c *= min(1.0, CLAMP / max(max(c.r, max(c.g, c.b)), 1e-6));
    float v = dot(c, vec3(0.2126, 0.7152, 0.0722));
    gl_FragColor = vec4(c * smoothstep(luminosityThreshold, luminosityThreshold + smoothWidth, v), 1.0);
  }
`;

export const BLOOM = { threshold: 4.0, knee: 4.0, radius: 0.0, spread: [1.0, 0.75, 0.42, 0.16, 0.05] };   // spread: the shares of its five sizes, close to far: a tight glow, not a halo

// AgX, as three.js has it, with a look: a little more contrast and colour than its base, which is made
// to keep a hue through any overexposure and leaves a lit Earth and a blue sky grey. Applied in AgX's
// own encoding, between its curve and its outset, where Blender's "Punchy" look is applied.
export const LOOK = { power: 1.18, saturation: 1.22 };
let looked = false;
export function agxLook(chunks = THREE.ShaderChunk) {
  if (looked) return;
  const at = 'color = agxDefaultContrastApprox( color );';
  if (!chunks.tonemapping_pars_fragment.includes(at)) throw new Error('three.js\'s AgX has changed: the look has nowhere to go');
  chunks.tonemapping_pars_fragment = chunks.tonemapping_pars_fragment.replace(at, `${at}
    color = pow( max( color, vec3( 0.0 ) ), vec3( ${LOOK.power.toFixed(3)} ) );
    float agxLuma = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
    color = agxLuma + ${LOOK.saturation.toFixed(3)} * ( color - agxLuma );`);
  looked = true;
}

// Bent light: what lies behind hot air, or behind a shock, is seen a little out of its place. Whatever bends light draws
// into `bend`, a scene of its own, seen by the frame's own camera (at the origin, as everything is), into a small
// buffer that starts at nought: each fragment writes how far to look aside, x right and y up, in shares of the
// picture's height, and they add up (additive blending; red and green). The whole picture is then read through the
// buffer, once, as it goes to the screen. With nothing visible in the scene there is no pass and no cost; at low,
// where there is no picture to read back, nothing bends.
const BENT = /* glsl */ `
  vec2 aside = uBent > 0.5 ? texture2D( tBend, vUv ).xy * vec2( uAspect, 1.0 ) : vec2( 0.0 );
  vec3 lit = texture2D( tDiffuse, clamp( vUv + aside, 0.001, 0.999 ) ).rgb;
  gl_FragColor = vec4( lit, uMark > 0.5 ? clamp( dot( lit, vec3( 0.2126, 0.7152, 0.0722 ) ) * toneMappingExposure * 0.25, 0.0, 1.0 ) : 1.0 );   // for the pass after: how far past white it was`;
const BEND_DIVIDE = 3;

// The last pass: an edge against something brighter than the screen can show (sunlit white on a black sky, a flame) is a
// stair, multisampled or not: the samples are averaged before the picture is tone-mapped, and the bright one wins the
// pixel. So the finished picture is gone over once more, there and nowhere else: the way the edge runs is taken from the
// brightness round the pixel, and the pixel blended with what lies along that way, never across it (the idea is FXAA's,
// T. Lottes, 2009; the working is this project's). A thin line, a letter's stroke, a star has the same on both sides of it
// and is left as it is, to the bit. The first pass leaves in the alpha how far past white each pixel was.
const SMOOTH = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform vec2 uPixel;
  varying vec2 vUv;
  const vec3 LUM = vec3(0.299, 0.587, 0.114);
  vec2 look(vec2 at) { vec4 t = texture2D(tDiffuse, vUv + at * uPixel); return vec2(dot(t.rgb, LUM), t.a); }
  void main() {
    vec4 c = texture2D(tDiffuse, vUv);
    gl_FragColor = vec4(c.rgb, 1.0);
    vec2 nw = look(vec2(-1.0, 1.0)), ne = look(vec2(1.0, 1.0)), sw = look(vec2(-1.0, -1.0)), se = look(vec2(1.0, -1.0));
    if (max(c.a, max(max(nw.y, ne.y), max(sw.y, se.y))) < 0.40) return;
    float m = dot(c.rgb, LUM), lo = min(min(nw.x, ne.x), min(sw.x, se.x)), hi = max(max(nw.x, ne.x), max(sw.x, se.x));
    if (hi - lo < 0.25) return;
    float n = look(vec2(0.0, 1.0)).x, s = look(vec2(0.0, -1.0)).x, w = look(vec2(-1.0, 0.0)).x, e = look(vec2(1.0, 0.0)).x;
    vec2 slope = vec2((ne.x + 2.0 * e + se.x) - (nw.x + 2.0 * w + sw.x), (nw.x + 2.0 * n + ne.x) - (sw.x + 2.0 * s + se.x));
    float steep = length(slope);
    if (steep < 0.8) return;
    vec2 over = slope / steep;
    float up = look(over * 1.6).x, down = look(-over * 1.6).x;
    if (up - down < 0.2 || m > up + 0.06 || m < down - 0.06) return;   // brighter on one side and darker on the other, or it is a line
    vec2 along = vec2(-over.y, over.x);
    along /= max(abs(along.x), abs(along.y));
    vec3 mix_ = (texture2D(tDiffuse, vUv + along * 0.5 * uPixel).rgb + texture2D(tDiffuse, vUv - along * 0.5 * uPixel).rgb) * 0.33
      + (texture2D(tDiffuse, vUv + along * 1.6 * uPixel).rgb + texture2D(tDiffuse, vUv - along * 1.6 * uPixel).rgb) * 0.17;
    float l = dot(mix_, LUM);
    if (l > down - 0.03 && l < up + 0.03) gl_FragColor.rgb = mix_;
  }`;

export class Pipeline {
  constructor(renderer) {
    agxLook();
    this.renderer = renderer;
    renderer.info.autoReset = false;   // counted over the whole frame, every pass (render() resets it)
    this.target = null;
    this.bloom = null;
    this.output = new OutputPass();
    this.output.renderToScreen = true;
    // the picture is opaque whatever alpha the passes left in the target (an additive plume leaves 1, the
    // Earth's ground 0): a canvas that is composited by its alpha would let the page show through
    const read = 'gl_FragColor = texture2D( tDiffuse, vUv );';
    if (!this.output.material.fragmentShader.includes(read)) throw new Error('three.js\'s output pass has changed: its alpha cannot be made opaque');
    this.output.material.fragmentShader = this.output.material.fragmentShader.replace(read, BENT)
      .replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse;\nuniform sampler2D tBend;\nuniform float uBent;\nuniform float uAspect;\nuniform float uMark;');
    Object.assign(this.output.material.uniforms, { tBend: { value: null }, uBent: { value: 0 }, uAspect: { value: 1 }, uMark: { value: 0 } });
    this.finish = null;    // the finished picture, where the tier smooths its edges, on its way to the screen
    this.smooth = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uPixel: { value: new THREE.Vector2(1, 1) } }, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: SMOOTH,
    }));
    this.bend = new THREE.Scene();
    this.bendTarget = null;
    this.eye = null;   // the frame's camera, given afresh each frame by whoever placed what bends light (fx.js)
    this.width = 1;
    this.height = 1;
    this.divide = 1;
    this.note = '';
    const gl = renderer.getContext();
    this.canFloat = Boolean(gl.getExtension('EXT_color_buffer_half_float') || gl.getExtension('EXT_color_buffer_float'));
    this.maxSamples = gl.getParameter(gl.MAX_SAMPLES) || 0;
  }

  get hdr() { return this.target !== null; }

  // quality: a tier's settings (quality.js). Where a half-float target cannot be drawn into, the frame
  // goes straight to the canvas whatever the tier says, and note says so.
  setQuality(quality) {
    this.dispose();
    this.note = '';
    if (!quality.hdr) return;
    if (!this.canFloat) {
      this.note = 'no half-float target here: drawn without the glow';
      return;
    }
    this.target = new THREE.WebGLRenderTarget(this.width, this.height, {
      type: THREE.HalfFloatType,
      samples: Math.min(quality.msaa, this.maxSamples),
      depthBuffer: true,
      stencilBuffer: true,
      resolveDepthBuffer: false,
      resolveStencilBuffer: false,
    });
    this.target.texture.name = 'orbit.scene';
    if (quality.edges > 0) {
      this.finish = new THREE.WebGLRenderTarget(this.width, this.height, { depthBuffer: false });
      this.finish.texture.name = 'orbit.finish';
    }
    if (quality.bloom > 0) {
      this.divide = quality.bloomDivide;
      this.bloom = new UnrealBloomPass(new THREE.Vector2(this.width / this.divide, this.height / this.divide), quality.bloom, BLOOM.radius, BLOOM.threshold);
      this.bloom.materialHighPassFilter.fragmentShader = BRIGHT;
      this.bloom.materialHighPassFilter.needsUpdate = true;
      this.bloom.highPassUniforms.smoothWidth.value = BLOOM.knee;
      this.bloom.compositeMaterial.uniforms.bloomFactors.value = BLOOM.spread;
    }
  }

  // The drawing buffer's size, in its own pixels.
  setSize(width, height) {
    this.width = Math.max(1, Math.floor(width));
    this.height = Math.max(1, Math.floor(height));
    if (this.target) this.target.setSize(this.width, this.height);
    if (this.finish) this.finish.setSize(this.width, this.height);
    if (this.bloom) this.bloom.setSize(this.width / this.divide, this.height / this.divide);
    if (this.bendTarget) this.bendTarget.setSize(Math.max(1, Math.floor(this.width / BEND_DIVIDE)), Math.max(1, Math.floor(this.height / BEND_DIVIDE)));
  }

  // Whether anything asks for the light to be bent this frame, where it can be.
  bending() { return this.target !== null && this.bend.children.some((o) => o.visible); }

  // draw(): renders the scenes into whatever target is bound; it clears depth between its passes itself. The eye is used
  // up: a frame that is not the flight's (the walk's) sets none, and bends nothing with what the last flight frame left.
  render(draw) {
    const camera = this.eye;
    this.eye = null;
    const r = this.renderer;
    r.info.reset();
    r.setClearColor(0x000000, 1);
    if (!this.target) {
      r.setRenderTarget(null);
      r.clear();
      draw();
      return;
    }
    r.setRenderTarget(this.target);
    r.clear();
    draw();
    const u = this.output.material.uniforms, bent = camera !== null && this.bending();
    if (bent) {
      if (!this.bendTarget) {
        this.bendTarget = new THREE.WebGLRenderTarget(Math.max(1, Math.floor(this.width / BEND_DIVIDE)), Math.max(1, Math.floor(this.height / BEND_DIVIDE)), { type: THREE.HalfFloatType, depthBuffer: false });
        this.bendTarget.texture.name = 'orbit.bend';
      }
      r.setClearColor(0x000000, 0);
      r.setRenderTarget(this.bendTarget);
      r.clear();
      camera.near = 0.5;
      camera.far = 3.6e5;
      camera.updateProjectionMatrix();
      r.render(this.bend, camera);
      r.setRenderTarget(this.target);
      r.setClearColor(0x000000, 1);
    }
    u.uBent.value = bent ? 1 : 0;
    u.tBend.value = bent ? this.bendTarget.texture : null;
    u.uAspect.value = this.height / this.width;
    if (this.bloom) this.bloom.render(r, null, this.target, 0, false);
    u.uMark.value = this.finish ? 1 : 0;
    this.output.renderToScreen = this.finish === null;
    this.output.render(r, this.finish, this.target);
    r.setRenderTarget(null);
    if (this.finish) {
      const m = this.smooth.material.uniforms;
      m.tDiffuse.value = this.finish.texture;
      m.uPixel.value.set(1 / this.width, 1 / this.height);
      this.smooth.render(r);
    }
  }

  // Bytes of the targets this holds, for the page's report.
  bytes() {
    if (!this.target) return 0;
    const px = this.width * this.height;
    const samples = Math.max(1, this.target.samples);
    let b = px * 8 + (samples > 1 ? px * samples * (8 + 4) : px * 4);   // resolved colour; multisampled colour and depth-stencil
    if (this.finish) b += px * 4;
    if (this.bendTarget) b += this.bendTarget.width * this.bendTarget.height * 8;
    if (this.bloom) {
      let w = this.width / this.divide / 2, h = this.height / this.divide / 2;
      b += w * h * 8;
      for (let i = 0; i < 5; i++, w /= 2, h /= 2) b += 2 * w * h * 8;
    }
    return Math.round(b);
  }

  dispose() {
    if (this.target) this.target.dispose();
    if (this.finish) this.finish.dispose();
    if (this.bloom) this.bloom.dispose();
    if (this.bendTarget) this.bendTarget.dispose();
    this.target = null;
    this.finish = null;
    this.bloom = null;
    this.bendTarget = null;
    this.divide = 1;
  }
}
