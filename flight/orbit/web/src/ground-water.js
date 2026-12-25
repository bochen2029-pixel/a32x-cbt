// The water near the walker: canals, lakes and the river, clear to their beds at the edge and dark beyond, moved by the
// breeze, and mirroring what a person on the bank sees in them: the far side of the wheel ten kilometres up, the walls,
// the Earth going by, worked out ray by ray, and the bank's own trees, houses and lamps from a picture of them drawn
// turned over about the water. The Ring's water is not flat but a part of a cylinder; each near thing is turned over
// about the water straight below it, which keeps its foot at its own reflection's foot all along a canal. MIT.

import * as THREE from 'three';
import { FIELD, floorFrame } from './ground-land.js';
import { NEAR_LIGHT, RING_LIGHT } from './ground-light.js';
import { FAR_AWAY } from './ground-mesh.js';
import { EDGE, RF, ROUND, WATER_M, wrapS } from './ground-plan.js';

const f = (x) => { const t = Number(x).toFixed(8).replace(/0+$/, ''); return t.endsWith('.') ? `${t}0` : t; };

const VERTEX = /* glsl */ `
  attribute vec2 aGrid;
  varying vec2 vPlan;
  varying vec3 vPos;
  varying float vReach;
  ${RING_LIGHT}
  ${FIELD}
  void main() {
    float t = aGrid.x / RF, h = ${f(WATER_M)}, r = RF - h, k = sin(0.5 * t);
    vec3 p = vec3(r * sin(t), h + 2.0 * r * k * k, aGrid.y);
    vPlan = aGrid;
    vPos = (modelMatrix * vec4(p, 1.0)).xyz;
    vReach = sunReach(vPos + upAt(vPos) * 0.5, EDGE);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  ${NEAR_LIGHT}
  ${FIELD}
  ${FAR_AWAY}
  uniform vec2 uGridAt;
  uniform float uReach;
  uniform vec4 uWind;
  uniform sampler2D uBank;     // the bank turned over: its picture, and where there is none (a: 0)
  uniform vec2 uView;          // the picture's size, px
  varying vec2 vPlan;
  varying vec3 vPos;
  varying float vReach;

  // The water's slope at a place: ripples of the breeze, at three sizes, running with it and crossing one another
  vec2 ripple(vec2 q, float t, float foot) {
    vec2 s = vec2(0.0), dir = normalize(uWind.xy + vec2(1e-3, 0.0)), across = vec2(-dir.y, dir.x);
    vec3 e = vec3(0.12, 0.0, 0.0);
    float puff = 0.45 + 0.9 * smoothstep(0.35, 0.75, vnoise(q * 0.045 - dir * t * 0.16));   // cat's-paws
    for (int i = 0; i < (TIER < 2 ? 2 : 4); i++) {
      float k = i == 0 ? 0.42 : i == 1 ? 1.1 : i == 2 ? 2.7 : 6.1, a = i == 0 ? 0.03 : i == 1 ? 0.034 : i == 2 ? 0.032 : 0.026;
      float fade = 1.0 - smoothstep(0.25, 0.7, foot * k);
      if (fade <= 0.0) break;
      vec2 u = vec2(dot(q, dir), dot(q, across) * 0.6) * k + vec2(-t * (0.5 + 0.35 * float(i)), float(i) * 7.3 + t * 0.11 * float(i));
      float w = 0.12 , n0 = vnoise(u), nx = vnoise(u + vec2(w, 0.0)), ny = vnoise(u + vec2(0.0, w));
      vec2 g = vec2(nx - n0, ny - n0) / w * a * fade * puff;
      s += g.x * dir + g.y * across * 0.6;
    }
    return s;
  }

  void main() {
    float d = distance(vPos, uEye);
    if (d > uReach) discard;
    vec2 m = vPlan;
    vec4 F = fieldAt(m);
    float wet = F.y, quay = F.z;
    if (wet < (quay > 0.5 ? -0.6 : -2.5) || quay > 1.02) discard;
    vec2 q = uGridAt + m;
    float foot = max(length(dFdx(m)), length(dFdy(m)));
    vec3 up = upAt(vPos), spin = vec3(-up.z, 0.0, up.x), v = normalize(uEye - vPos);
    vec2 s = ripple(q, uWind.w, foot);
    // a slow swell's worth of unevenness, so that a long reflection wavers
    vec3 n = normalize(up - spin * s.x - vec3(0.0, s.y, 0.0));
    float cs = max(dot(v, n), 0.0), fres = 0.035 + 0.965 * pow(max(1.0 - cs, 0.0), 4.2), sunUp = dot(up, uSun);
    float sun = vReach > 0.001 ? vReach * nearSun(vPos, up) : 0.0;

    // through the surface: how far to the bed along the way one looks, and what comes back up
    float deep = max(0.05, quay > 0.5 ? 2.2 : 0.25 + max(wet, 0.0) * 0.12) + (quay > 0.5 ? 0.0 : (1.0 - smoothstep(-1.4, 0.0, wet)) * -0.24);
    vec3 dir = refract(-v, n, 0.75);
    float path = max(deep, 0.0) / max(-dot(dir, up), 0.25);
    vec2 at = q + vec2(dot(dir, spin), dir.y) * path;
    vec3 bed = mix(vec3(0.16, 0.135, 0.09), vec3(0.09, 0.115, 0.05), smoothstep(0.35, 0.7, vnoise(at * 0.8))) * (0.6 + 0.8 * vnoise(at * 5.0));
    float wave = 0.0;                                         // the Sun's net on the bed
    if (TIER > 1 && path < 3.0 && sun > 0.0) { vec2 u = at * 2.2; wave = pow(max(1.0 - abs(vnoise(u + uWind.w * 0.5) - vnoise(u * 1.3 - uWind.w * 0.4 + 9.0)) * 2.2, 0.0), 6.0); }
    vec3 fill = nearFill(vPos, up, 1.0), down = uSunLight * max(sunUp, 0.0) * sun;
    vec3 let_ = exp(-vec3(0.75, 0.3, 0.38) * path);
    vec3 body = vec3(0.022, 0.1, 0.078) * (down + fill) * (vec3(1.0) - let_) + bed * let_ * let_ * (down * (0.7 + 1.1 * wave) + fill);

    // off the surface: the bank's own picture where there is one, bent by the ripples, and else the world beyond
    vec3 r = reflect(-v, n);
    r = normalize(r + up * max(0.0, 0.015 - dot(r, up)));
    vec3 seen = farAway(vPos, r);
    vec2 px = gl_FragCoord.xy / uView, bend = vec2(dot(s, vec2(dot(spin, normalize(cross(v, up))), dot(vec3(0.0, 1.0, 0.0), normalize(cross(v, up))))), length(s));
    float far = clamp(18.0 / d, 0.0, 1.0);
    vec4 bank = texture2D(uBank, px + vec2(bend.x * 0.55, -abs(dot(s, vec2(dot(spin, v), v.y))) * 0.9) * (0.25 + 0.75 * far));
    seen = mix(seen, bank.rgb, bank.a);
    vec3 colour = mix(body, seen, fres);
    vec3 h = normalize(v + uSun);
    float nh = max(dot(n, h), 0.0), wide = 1.0 + foot * 3.0;
    colour += uSunLight * sun * fres * (420.0 / wide * pow(nh, 2600.0 / wide) + 1.6 * pow(nh, 180.0));

    float edge = quay > 0.5 ? 1.0 : smoothstep(-2.4, -0.6, wet);     // where the bed comes up through it
    vec4 air = nearAir(vPos, vReach);
    gl_FragColor = vec4(colour * air.a + air.rgb, edge);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class NearWater {
  constructor(uniforms, q, defines) {
    this.size = q.mirror;
    this.target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    this.uniforms = { uBank: { value: this.target.texture }, uView: { value: new THREE.Vector2(1, 1) } };
    const step = 8, n = Math.ceil((q.reach + 16) / step) * 2, pos = [], idx = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) pos.push((i - n / 2) * step, (j - n / 2) * step);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('aGrid', new THREE.Float32BufferAttribute(pos, 2));
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((n + 1) * (n + 1) * 3), 3));
    g.setIndex(idx);
    this.material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, defines, uniforms: { ...uniforms, ...this.uniforms }, transparent: true, depthWrite: true });
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.name = 'near.water';
  }

  stand(s, c) { floorFrame(this.mesh, wrapS(s), c); }

  // The bank's picture, turned over, from the same eye: things: the group to draw; mirror: the uniform that turns them.
  draw(renderer, scene, camera, mirror) {
    const px = renderer.getDrawingBufferSize(this.px || (this.px = new THREE.Vector2())), now = renderer.getRenderTarget();
    const W = now ? now.width : px.x, H = now ? now.height : px.y, w = Math.max(4, Math.round(W * this.size)), h = Math.max(4, Math.round(H * this.size));
    if (this.target.width !== w || this.target.height !== h) this.target.setSize(w, h);
    this.uniforms.uView.value.set(W, H);
    const was = { auto: renderer.autoClear, tone: renderer.toneMapping, colour: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), near: camera.near, far: camera.far };
    renderer.autoClear = true;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setClearColor(0x000000, 0);
    mirror.value = 1;
    camera.near = 0.3;
    camera.far = 420;
    camera.updateProjectionMatrix();
    renderer.setRenderTarget(this.target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(now);
    mirror.value = 0;
    camera.near = was.near;
    camera.far = was.far;
    camera.updateProjectionMatrix();
    renderer.setClearColor(was.colour, was.alpha);
    renderer.toneMapping = was.tone;
    renderer.autoClear = was.auto;
  }

  dispose() { this.mesh.geometry.dispose(); this.material.dispose(); this.target.dispose(); }
}
export { EDGE, ROUND };
