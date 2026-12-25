// airfield-view.js — the field round the start as somebody standing on it sees it, over flight/web's drawing of KDFW: the
// overrun the craft waits on, with its chevrons; grass that stands up near a low eye; concrete that is damp in the morning
// and holds the sky; and the ground mist of a cold clear dawn, which goes as the Sun climbs. All of it takes the globe's own
// light, air and exposure (earth-air.js, earth-sky.js), so it is in the same photograph; where each blade stands and each
// patch is damp comes of whole numbers and of where it is, so it is the same every time. airfield-plan.js has the
// layout, quality.js how much of it a tier draws. MIT.

import * as THREE from 'three';
import { morning, smooth } from './airfield-math.js';
import { boards, chevrons, pavement, within } from './airfield-plan.js';
import { AIR_GLSL, airTables } from './earth-air.js';
import { PRINT_GLSL, SKY_VIEW_GLSL } from './earth-sky.js';
import { RE } from './frames.js';

const PAVED = 14;                                  // how many paved pieces the grass near the eye is told of
const HIGH = { grass: 26, mist: 60 };              // m: the eye's height by which each has gone
export const RINGS = { from: 30, to: 2600, high: 7 };   // m: the mist is hung on rings round the eye, from here to there, so high

const HASHES = /* glsl */ `
  uint mixed(uvec2 v) { v = v * uvec2(1597334677u, 3812015801u); uint n = (v.x ^ v.y) * 1597334677u; n ^= n >> 15; n *= 2246822519u; return n ^ (n >> 13); }
  float rnd(vec2 c, float k) { return float(mixed(uvec2(ivec2(floor(c))) + uvec2(uint(k) * 7919u, uint(k) * 104729u))) * (1.0 / 4294967296.0); }
  float noise(vec2 p, float k) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(rnd(i, k), rnd(i + vec2(1.0, 0.0), k), f.x), mix(rnd(i + vec2(0.0, 1.0), k), rnd(i + vec2(1.0, 1.0), k), f.x), f.y);
  }
`;
const COMMON = /* glsl */ `
  precision highp float;
  const float RE = ${RE.toFixed(1)};
  const float PI = 3.14159265;
  uniform vec3 uEarthC;
  uniform vec3 uSun;
  uniform float uAlt;
  uniform float uSunE;
  uniform float uPixelAngle;
  ${AIR_GLSL}
  ${SKY_VIEW_GLSL}
  ${PRINT_GLSL}
  ${HASHES}
  // the air before a near thing, as the globe's own shader has it, and the print
  vec3 seenIn(vec3 back, vec3 world) {
    float dist = length(world);
    vec3 d = world / dist, through;
    vec3 T = exp(-dist * (AIR_R * exp(-0.5 * uAlt / 8000.0) + AIR_MX * exp(-0.5 * uAlt / 1200.0)));
    vec3 veil = skyLight(normalize(d - uUp * (dot(d, uUp) - 0.004)), false, dot(d, uSun), through) * (1.0 - T) / max(1.0 - through, vec3(0.02));
    return print(uSunE * (back * T + veil));
  }
`;

// ---- grass -----------------------------------------------------------------------------------------------------
// A square of tufts that goes along ahead of the eye, each at the nearest place that is its own: a tuft stays where it is while
// the square passes over it. Sinks into the painted ground at the square's edge and as the eye climbs.
const GRASS_VERTEX = /* glsl */ `
  precision highp float;
  const float RE = ${RE.toFixed(1)};
  ${HASHES}
  ${PRINT_GLSL}
  attribute vec4 blade;        // where in its tuft, m; which way it leans; how tall against the rest
  uniform vec3 uSun;
  uniform vec3 uUp;
  uniform float uPixelAngle;
  uniform vec3 uBeam;          // the Sun's light here and the sky's, times pi under: the same for every blade of it
  uniform vec3 uShed;
  uniform vec2 uEyeAt;         // the eye, m east and north of the start
  uniform vec2 uAhead;         // the way it looks, level
  uniform vec4 uTuft;          // m from tuft to tuft, how many a side, a blade's half width, how much of it stands
  uniform vec4 uPaved[${PAVED}];      // the paved pieces about: the middle, half across, half along
  uniform vec2 uPavedWay[${PAVED}];
  uniform int uPieces;
  uniform float uTime;
  varying vec3 vColour;
  void main() {
    int N = int(uTuft.y + 0.5), id = gl_InstanceID;
    vec2 cell = vec2(float(id % N), float(id / N));
    float side = uTuft.x * uTuft.y, off = 0.0;
    vec2 r = vec2(rnd(cell, 1.0), rnd(cell, 2.0)), mid = uEyeAt + uAhead * side * 0.40;
    vec2 at = mid + mod((cell + r) * uTuft.x - mid + 0.5 * side, side) - 0.5 * side;
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vColour = vec3(0.0);
    for (int i = 0; i < uPieces; i++) {
      vec2 v = at - uPaved[i].xy, w = uPavedWay[i];
      off = max(off, min(uPaved[i].z - abs(v.x * w.y - v.y * w.x), uPaved[i].w - abs(dot(v, w))) + 0.35);
    }
    if (off > 0.0) return;     // on the concrete, or a hand's breadth from it
    vec2 q = abs(at - mid) / (0.5 * side);
    float edge = 1.0 - smoothstep(0.78, 1.0, max(q.x, q.y)), far = distance(at, uEyeAt);
    float lush = noise(at / 3.1, 3.0), patch_ = noise(at / 17.0, 4.0), stalk = step(0.93, r.y) * step(blade.w, 0.75);
    float tall = (0.06 + 0.12 * lush + 0.05 * patch_) * mix(0.75, 1.3, r.x) * (1.0 + 1.7 * stalk) * blade.w * edge * uTuft.w;
    if (tall < 0.004) return;
    float t = position.y, a = blade.z + 6.283 * r.x, lean = tall * (0.35 + 0.5 * r.y) * t * t;
    float sway = tall * 0.16 * t * sin(uTime * 1.7 + at.x * 0.35 + at.y * 0.21 + 4.0 * r.x);
    float wide = max(uTuft.z * (1.0 - 0.75 * t), 0.36 * far * uPixelAngle);   // never so thin that it only flickers
    vec2 p = at + blade.xy + vec2(cos(a), sin(a)) * (lean + sway) + vec2(-sin(a), cos(a)) * position.x * wide;
    vec4 world = modelMatrix * vec4(p.x, tall * t - dot(p, p) / (2.0 * RE) + 0.02, -p.y, 1.0);
    // lit as leaves are: by the sky, and by the Sun through them, the tips first when it stands low; so near the eye that the air
    // before it is nothing
    float mus = dot(uUp, uSun), ahead = max(dot(normalize(world.xyz), uSun), 0.0);
    float catches = mix(smoothstep(0.35, 1.0, t), 1.0, smoothstep(0.05, 0.5, mus));
    vec3 leaf = mix(mix(vec3(0.118, 0.128, 0.050), vec3(0.172, 0.158, 0.075), patch_), vec3(0.300, 0.250, 0.140), 0.65 * stalk + 0.3 * r.x * lush);
    vec3 back = leaf * (uBeam * catches * (0.10 + 0.55 * max(mus, 0.0) + 1.9 * ahead * ahead * ahead * ahead) + uShed * mix(0.12, 0.95, t));
    // toward the square's edge it takes the tone of the painted field it ends in (earth-country.js, lawn)
    back = mix(back, mix(vec3(0.180, 0.166, 0.088), vec3(0.158, 0.156, 0.074), patch_) * (uBeam * max(mus, 0.0) + uShed), smoothstep(0.35, 0.95, max(q.x, q.y)) * 0.85);
    vColour = print(back * mix(1.0, 1.7, smoothstep(0.12, -0.03, mus)));
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
const GRASS_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec3 vColour;
  void main() {
    gl_FragColor = vec4(vColour, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
function tuft(blades) {
  const pos = [], own = [], r = (k) => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  for (let b = 0; b < blades; b++) {
    const a = 6.283 * r(b * 5 + 1), d = 0.11 * Math.sqrt(r(b * 5 + 2)), o = [d * Math.cos(a), d * Math.sin(a), 6.283 * r(b * 5 + 3), 0.55 + 0.75 * r(b * 5 + 4)];
    pos.push(-1, 0, 0, 1, 0, 0, 0, 1, 0);
    own.push(...o, ...o, ...o);
  }
  return new THREE.InstancedBufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('blade', new THREE.Float32BufferAttribute(own, 4));
}

// ---- the concrete ----------------------------------------------------------------------------------------------
// Laid over what is drawn there: what the damp in it gives back of the sky at a glance, and of the Sun, and how much darker it
// is for it. Under the craft it gives back the craft, which is a dark shape on a bright floor.
const DAMP_VERTEX = /* glsl */ `
  varying vec3 vWorld;
  varying vec2 vAt;
  void main() { vAt = vec2(position.x, -position.z); vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
`;
const DAMP_FRAGMENT = /* glsl */ `
  ${COMMON}
  uniform float uDamp;
  uniform vec3 uCraft;         // the craft's middle, as vWorld is, and the way it points
  uniform vec3 uCraftWay;
  varying vec3 vWorld;
  varying vec2 vAt;
  // how much of a ray from p along r the craft's body stops, taken as a long egg, and its fins as a flat one
  float egg(vec3 p, vec3 r, vec3 c, vec3 way, vec3 half_) {
    vec3 side = cross(way, uUp), q = p - c;
    vec3 a = vec3(dot(q, way), dot(q, uUp), dot(q, side)) / half_, b = vec3(dot(r, way), dot(r, uUp), dot(r, side)) / half_;
    float t = max(-dot(a, b) / dot(b, b), 0.0);
    return 1.0 - smoothstep(0.86, 1.12, length(a + t * b));
  }
  void main() {
    float dist = length(vWorld), cv = max(-dot(vWorld, uUp) / dist, 1e-3), mus = dot(uUp, uSun);
    vec3 d = vWorld / dist;
    // it stands in the hollows of the slabs and dries on their crowns; and where the wheels have polished it
    float pool = 0.50 * noise(vAt / 12.7, 11.0) + 0.30 * noise(vAt / 3.9, 12.0) + 0.20 * noise(vAt / 0.8, 13.0);
    vec2 slab = abs(fract(vAt / 7.5) - 0.5) * 7.5;           // the joints drain, and dry last
    float joint = smoothstep(0.16 + 0.004 * dist, 0.02, 3.75 - max(slab.x, slab.y)) * (1.0 - smoothstep(60.0, 220.0, dist));
    float wet = clamp(uDamp * (0.16 + 0.80 * smoothstep(0.40, 0.68, pool) + 0.25 * joint), 0.0, 1.0);
    vec2 lean = (vec2(noise(vAt / 0.9, 14.0), noise(vAt / 0.9, 15.0)) - 0.5) * mix(0.020, 0.006, wet) / (1.0 + dist / 90.0);
    vec3 n = normalize(uUp + vec3(lean.x, 0.0, -lean.y)), r = reflect(d, n);
    r = normalize(r + uUp * max(0.0, 0.004 - dot(r, uUp)));
    vec3 T, sky = skyLight(r, false, min(dot(r, uSun), 0.985), T);
    float glance = 0.02 + 0.98 * pow(1.0 - cv, 5.0), hidden = egg(vWorld, r, uCraft, uCraftWay, vec3(16.5, 1.35, 4.2));
    vec3 h = normalize(uSun - d);
    float ch = max(dot(uUp, h), 1e-3), t2 = (1.0 - ch * ch) / (ch * ch), s2 = mix(0.014, 0.0040, wet);
    float glint = (0.02 + 0.98 * pow(1.0 - max(dot(h, uSun), 0.0), 5.0)) * exp(-t2 / s2) / (4.0 * PI * s2 * cv * ch * ch * ch * ch);
    glint /= 1.0 + 0.30 * glint;   // its slopes are not all one: the brightest of it spreads
    vec3 back = (sky * glance * (1.0 - 0.94 * hidden) + airSun(2.0, mus) * glint * (1.0 - hidden)) * wet * 0.82;
    back = mix(vec3(dot(back, vec3(0.2126, 0.7152, 0.0722))), back, 0.74);   // off concrete, not off glass: some of its own grey is in it
    vec3 fades = exp(-dist * (AIR_R + AIR_MX));
    gl_FragColor = vec4(print(uSunE * back * fades), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.a = 1.0 - wet * (0.30 + 0.5 * glance);
  }
`;

// ---- the mist --------------------------------------------------------------------------------------------------
// Rings round the eye, far to near, each the mist between it and the next: what stands before one is before that much mist. It
// lies in patches that keep their places, a few metres deep, and shines as fine drops do, most of all toward the Sun. The light
// in it changes slowly round a ring and is worked out at its corners; where it lies, at every pixel. None is hung nearer than a ring as
// high as it is seen: that would hide nothing and cover the picture.
const MIST_VERTEX = /* glsl */ `
  ${COMMON}
  attribute float ring;        // 0 the farthest to 1 the nearest
  uniform vec2 uEyeAt;
  uniform float uRatio;        // one ring's distance to the next's
  varying vec3 vIn;            // m east and north of the start, and up
  varying vec2 vDeep;          // m of mist this ring stands for; and how far a look falls in crossing them
  varying vec3 vShine;
  void main() {
    float far = ${RINGS.from.toFixed(1)} * pow(${(RINGS.to / RINGS.from).toFixed(4)}, 1.0 - ring), high = ${RINGS.high.toFixed(1)};
    vec2 at = uEyeAt + far * vec2(cos(position.x), sin(position.x));
    float up = position.y * high;
    vIn = vec3(at, up);
    vec4 w = modelMatrix * vec4(at.x, up - dot(at, at) / (2.0 * RE), -at.y, 1.0);
    vec3 d = normalize(w.xyz);
    vDeep = vec2(far * (uRatio - 1.0), -w.y / far);
    vec3 sun = airSun(3.0, dot(uUp, uSun)), sky = airSky(dot(uUp, uSun));
    vShine = seenIn(sun * (0.55 * airPhaseM(min(dot(d, uSun), 0.97)) + 0.045) + sky * 0.21, w.xyz);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const MIST_FRAGMENT = /* glsl */ `
  precision highp float;
  ${HASHES}
  uniform float uMist;
  uniform float uTime;
  varying vec3 vIn;
  varying vec2 vDeep;
  varying vec3 vShine;
  void main() {
    vec2 at = vIn.xy + vec2(0.45, -0.2) * uTime;
    #if FINE > 0
      float lie = 0.62 * noise(at / 180.0, 21.0) + 0.38 * noise(at / 41.0, 22.0);
    #else
      float lie = 0.12 + 0.76 * noise(at / 120.0, 21.0);
    #endif
    float deep = 0.8 + 3.4 * smoothstep(0.32, 0.75, lie), dens = uMist * 0.0042 * smoothstep(0.24, 0.66, lie) * exp(-vIn.z / deep) * (1.0 - smoothstep(0.6, 1.0, vIn.z / ${RINGS.high.toFixed(1)}));
    // a look down meets the ground before the next ring is reached: only so much of the mist between, or each ring would
    // leave its edge on the grass
    float a = 1.0 - exp(-dens * vDeep.x * clamp(vIn.z / max(max(vDeep.y, 0.0) * vDeep.x, 1e-3), 0.0, 1.0));
    if (a < 0.002) discard;
    gl_FragColor = vec4(vShine, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb *= gl_FragColor.a;
  }
`;

// The boards' figures: seven strokes on a black face, lit from inside.
function board(digit) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#0b0b0b'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#8d8d86'; g.lineWidth = 5; g.strokeRect(4, 4, 120, 120);
  g.fillStyle = '#fff6df'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${digit > 9 ? 78 : 96}px "Arial Narrow", Arial, sans-serif`;
  g.fillText(String(digit), 64, 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export const airfield = {
  name: 'airfield',

  init(ctx) {
    this.group = new THREE.Group();
    this.group.name = 'orbit.airfield';
    ctx.airport.group.add(this.group);        // with the field it stands on, wherever main.js puts that
    ctx.airfield = this;
    this.paved = pavement(ctx.START.lat, ctx.START.lon);
    this.shared = { ...ctx.earth.uniforms, uEyeAt: { value: new THREE.Vector2() }, uTime: { value: 0 } };
    this.overrun(ctx);
    this.flush(ctx);
    this.lay();
    this.set(ctx);
  },

  // The overruns, of the runway's own slabs a shade darker, as tar is, and the chevrons on them.
  overrun(ctx) {
    const meshes = ctx.airport.group.children.filter((m) => m.isMesh), slab = meshes.find((m) => m.material.map && m.material.polygonOffset && m.material.polygonOffsetFactor === -3);
    const flat = (pieces, y) => { const v = []; for (const p of pieces) { const c = (s, t) => [p.e + s * p.a * p.way[1] + t * p.l * p.way[0], p.n - s * p.a * p.way[0] + t * p.l * p.way[1]]; for (const [s, t] of [[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]]) { const [e, n] = c(s, t); v.push(e, y, -n); } } return v; };
    const made = (v, material, order = 0) => {
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3)), uv = [], nor = [];
      for (let i = 0; i < v.length; i += 3) { uv.push(v[i] / 60, v[i + 2] / 60); nor.push(0, 1, 0); }
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      const m = Object.assign(new THREE.Mesh(g, material), { frustumCulled: false, renderOrder: order, receiveShadow: true });
      this.group.add(m);
      return m;
    };
    const lambert = (props, rank) => new THREE.MeshLambertMaterial({ ...props, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -rank, polygonOffsetUnits: -2 * rank });
    made(flat(this.paved.filter((p) => p.kind === 'overrun'), 0.1), lambert({ map: slab ? slab.material.map : null, color: new THREE.Color(0.60, 0.60, 0.62) }, 3));
    made(chevrons(ctx.START.lat, ctx.START.lon).flatMap(([e, n]) => [e, 0.15, -n]), lambert({ color: 0xc79418 }, 6));
    this.damp = made(flat(this.paved, 0.16), new THREE.ShaderMaterial({
      vertexShader: DAMP_VERTEX, fragmentShader: DAMP_FRAGMENT, uniforms: { ...this.shared, uDamp: { value: 0 }, uCraft: { value: new THREE.Vector3() }, uCraftWay: { value: new THREE.Vector3(1, 0, 0) } },
      side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -16,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    }), 0.5);
    // the boards: a face each, and a dark back to it
    for (const b of boards(ctx.START.lat, ctx.START.lon)) {
      const face = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.4), new THREE.MeshBasicMaterial({ map: board(b.digit), color: 0x9a9a9a })), back = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.5, 0.12), new THREE.MeshLambertMaterial({ color: 0x3c3c38 }));
      const g = new THREE.Group();
      face.position.set(0, 1.05, 0.08);
      back.position.set(0, 1.05, 0);
      g.add(face, back);
      g.position.set(b.e, 0, -b.n);
      g.rotation.y = Math.atan2(b.face[0], -b.face[1]);
      this.group.add(g);
    }
  },

  // The approach's lights that stand over the overrun are let into it, and their poles go: the ones out on the grass keep theirs.
  flush(ctx) {
    const on = this.paved.filter((p) => p.kind === 'overrun'), over = (x, z) => on.some((p) => within(p, x, -z, 1));
    for (const o of ctx.airport.group.children) {
      const at = o.geometry && o.geometry.attributes.position;
      if (!at) continue;
      if (o.isPoints) { for (let i = 0; i < at.count; i++) if (at.getY(i) > 0.16 && at.getY(i) < 2 && over(at.getX(i), at.getZ(i))) at.setY(i, 0.16); at.needsUpdate = true; }
      else if (o.isMesh && !o.geometry.index && o.material.color.getHex() === 0x45453f) for (let i = 0; i < at.count; i += 3) if (over(at.getX(i), at.getZ(i)) && at.getY(i) < 3) { for (let k = 0; k < 3; k++) at.setXYZ(i + k, 0, 0, 0); at.needsUpdate = true; }
    }
  },

  lay() {
    const paved = Array.from({ length: PAVED }, () => new THREE.Vector4(1e6, 1e6, 0, 0)), way = Array.from({ length: PAVED }, () => new THREE.Vector2(0, 1));
    this.near = { uPaved: { value: paved }, uPavedWay: { value: way }, uPieces: { value: 0 }, uAhead: { value: new THREE.Vector2(0, 1) }, uBeam: { value: new THREE.Vector3() }, uShed: { value: new THREE.Vector3() } };
    this.grassMaterial = new THREE.ShaderMaterial({ vertexShader: GRASS_VERTEX, fragmentShader: GRASS_FRAGMENT, uniforms: { ...this.shared, ...this.near, uTuft: { value: new THREE.Vector4(0.3, 100, 0.006, 1) } }, side: THREE.DoubleSide });
    this.mistMaterial = new THREE.ShaderMaterial({
      vertexShader: MIST_VERTEX, fragmentShader: MIST_FRAGMENT, uniforms: { ...this.shared, uMist: { value: 0 }, uRatio: { value: 1.2 } }, side: THREE.DoubleSide, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
  },

  // What the tier draws of it (quality.js, field).
  set(ctx) {
    const q = this.tier = ctx.quality.field;
    for (const m of [this.grass, this.mist]) if (m) { this.group.remove(m); m.geometry.dispose(); }
    this.grass = this.mist = null;
    if (q.grass > 0) {
      const g = tuft(q.blades);
      g.instanceCount = q.grass * q.grass;
      this.grassMaterial.uniforms.uTuft.value.set(q.step, q.grass, 0.0055, 1);
      this.grass = Object.assign(new THREE.Mesh(g, this.grassMaterial), { frustumCulled: false, name: 'orbit.grass' });
      this.group.add(this.grass);
    }
    if (q.mist > 0) {
      const g = new THREE.InstancedBufferGeometry(), at = [], n = q.damp > 0 ? 144 : 72, ring = [];
      for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI; at.push(a, 0, 0, b, 0, 0, b, 1, 0, a, 0, 0, b, 1, 0, a, 1, 0); }
      for (let i = 0; i < q.mist; i++) ring.push(i / (q.mist - 1));
      g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('ring', new THREE.InstancedBufferAttribute(Float32Array.from(ring), 1));
      g.instanceCount = q.mist;
      this.mistMaterial.defines = { FINE: q.damp };
      this.mistMaterial.needsUpdate = true;
      this.mistMaterial.uniforms.uRatio.value = (RINGS.to / RINGS.from) ** (1 / (q.mist - 1));
      this.mist = Object.assign(new THREE.Mesh(g, this.mistMaterial), { frustumCulled: false, renderOrder: 2, name: 'orbit.mist' });
      this.group.add(this.mist);
    }
  },

  update(ctx) {
    if (this.tier !== ctx.quality.field) this.set(ctx);
    const cam = ctx.cam, near = Math.hypot(cam[0], cam[1]) < 9000 && ctx.airport.group.visible, high = Math.max(0, ctx.alt);
    this.group.visible = near && high < 3000;
    if (!this.group.visible) return;
    const s = ctx.s, u = this.shared, air = morning(s.sunU, s.sunE), f = ctx.camera.getWorldDirection(this.v || (this.v = new THREE.Vector3())), flat = Math.hypot(f.x, f.z) || 1;
    u.uEyeAt.value.set(cam[0], cam[1]);
    u.uTime.value = s.t;
    this.damp.visible = this.tier.damp > 0 && high < 800;
    if (this.damp.visible) {
      const d = this.damp.material.uniforms, P = ctx.rel(ctx.P), way = ctx.axes.fwd;
      d.uDamp.value = air.damp * (1 - smooth(300, 800, high));
      d.uCraft.value.set(P[0], P[1] + 0.35, P[2]);
      d.uCraftWay.value.set(way[0], way[2], -way[1]).normalize();
    }
    if (this.mist) { this.mist.visible = air.mist > 0.01 && high < HIGH.mist; this.mistMaterial.uniforms.uMist.value = air.mist * (1 - smooth(HIGH.mist * 0.5, HIGH.mist, high)); }
    if (!this.grass) return;
    const stands = 1 - smooth(HIGH.grass * 0.55, HIGH.grass, high), t = this.grassMaterial.uniforms.uTuft.value;
    this.grass.visible = stands > 0.01;
    if (!this.grass.visible) return;
    t.w = stands;
    this.near.uAhead.value.set(f.x / flat, -f.z / flat);
    // the paved pieces that reach into the square of grass
    const reach = t.x * t.y, mid = [cam[0] + (f.x / flat) * reach * 0.4, cam[1] - (f.z / flat) * reach * 0.4];
    let k = 0;
    for (const p of this.paved) if (k < PAVED && within(p, mid[0], mid[1], reach * 0.75)) { this.near.uPaved.value[k].set(p.e, p.n, p.a, p.l); this.near.uPavedWay.value[k++].set(p.way[0], p.way[1]); }
    this.near.uPieces.value = k;
    // the light on it, worked out here once and not at every blade
    const A = airTables(), mus = u.uUp.value.dot(u.uSun.value), E = u.uSunE.value / Math.PI;
    this.near.uBeam.value.set(...A.sun(2, mus, [0, 0, 0])).multiplyScalar(E);
    this.near.uShed.value.set(...A.skyLight(mus)).multiplyScalar(E);
  },
};
