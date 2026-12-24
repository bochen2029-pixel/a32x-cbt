// What shines by night, drawn: the world's town lights and the lights round the start (laid out in earth-lights.js), the
// downtowns' towers with their windows, the aurora's curtains round both magnetic poles and the lightning in the
// night's storms. Points and curtains, not part of the globe's own shader, so they cost what they are and stay sharp
// at every tier. All of it goes by the Sun's height where each thing stands and by the flight's clock. MIT.

import * as THREE from 'three';
import { AIR_GLSL } from './earth-air.js';
import { DOWNTOWNS, homeLights, towers, worldLights } from './earth-lights.js';
import { PRINT_GLSL, SKY_VIEW_GLSL } from './earth-sky.js';
import { RE } from './frames.js';
import { placesOf } from './land.js';

const COMMON = /* glsl */ `
  const float RE = ${RE.toFixed(1)};
  uniform vec3 uEarthC;
  uniform mat3 uToEcef;
  uniform vec3 uSun;
  uniform float uAlt;
  uniform float uPixel;        // device pixels a CSS pixel
  uniform float uFocal;        // pixels a radian, in the middle of the picture
  uniform float uTime;         // the flight's clock, s
  vec3 lampTint(float t) { return t > 1.5 ? vec3(1.0, 0.10, 0.04) : t < 0.5 ? mix(vec3(1.0, 0.52, 0.18), vec3(1.0, 0.86, 0.62), t * 2.0) : mix(vec3(1.0, 0.86, 0.62), vec3(0.82, 0.92, 1.0), t * 2.0 - 1.0); }
`;
const DOT_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec3 vColour;
  void main() {
    vec2 c = gl_PointCoord * 2.0 - 1.0;
    float a = exp(-3.2 * dot(c, c));
    gl_FragColor = vec4(vColour * a, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
const WORLD_VERTEX = /* glsl */ `
  ${COMMON}
  ${AIR_GLSL}
  uniform sampler2D uWeather;
  attribute vec2 light;
  varying vec3 vColour;
  void main() {
    vec3 n = position * uToEcef, p = uEarthC + n * (RE + 700.0);   // Earth-fixed to the picture's axes: the matrix turned round
    float dist = length(p), mus = dot(n, uSun), up = -dot(p, n) / dist;
    float on = smoothstep(-0.035, -0.11, mus);
    gl_Position = vec4(3.0, 3.0, 3.0, 1.0);
    gl_PointSize = 1.0;
    vColour = vec3(0.0);
    if (on <= 0.0 || up <= 0.0) return;
    vec4 w = textureLod(uWeather, vec2(atan(position.y, position.x) / 6.2831853 + 0.5, 0.5 - asin(clamp(position.z, -1.0, 1.0)) / 3.14159265), 0.0);
    float clear = (1.0 - 0.93 * smoothstep(0.3, 0.85, w.r)) * (1.0 - 0.7 * smoothstep(0.2, 0.9, w.b));
    float near = clamp(pow(620000.0 / dist, 0.8), 0.3, 2.0);
    vColour = lampTint(light.y) * light.x * on * clear * near * 1.55 * sqrt(airT(0.0, max(up, 0.02)));   // the air's dimming at its root, as an eye takes brightness
    gl_PointSize = uPixel * mix(1.7, 3.4, smoothstep(0.1, 1.1, light.x)) * clamp(near, 0.8, 1.3);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;
const HOME_VERTEX = /* glsl */ `
  ${COMMON}
  uniform float uDark;         // how dark it is at the start, 0 day to 1 night
  attribute vec4 light;
  attribute vec2 way;
  varying vec3 vColour;
  void main() {
    vec3 at = position;        // m east, north, up
    if (light.z != 0.0) at.xy += way * sign(light.z) * mod(uTime * abs(light.z), light.w);
    vec4 p = modelMatrix * vec4(at.x, at.z - dot(at.xy, at.xy) / (2.0 * RE), -at.y, 1.0);
    float d = length(p.xyz);
    float b = light.x * uDark * exp(-d / 42000.0);
    vColour = lampTint(light.y) * b * clamp(1700.0 / d, 0.035, 1.35) * 2.6;
    gl_PointSize = uPixel * clamp(uFocal / uPixel * 1.6 / d, light.x > 0.45 ? 1.9 : 1.5, 7.0);
    gl_Position = b < 0.004 ? vec4(3.0, 3.0, 3.0, 1.0) : projectionMatrix * viewMatrix * p;
  }
`;

// The towers: boxes in the near air, their light and their haze the globe's own.
const TOWER_VERTEX = /* glsl */ `
  attribute vec4 tower;        // half its width and depth, its height, a seed
  attribute vec4 stand;        // m east and north, the turn's cosine and sine
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vPlace;         // along the face, up it, m; the seed
  const float RE = ${RE.toFixed(1)};
  void main() {
    vec3 box = position * vec3(1.0, 1.0, -1.0), out_ = normal * vec3(1.0, 1.0, -1.0);   // north is the picture's -z: turned about here and again below, for once would show the boxes' insides
    vec3 s = vec3(box.x * tower.x, (box.y + 0.5) * tower.z, box.z * tower.y) * vec3(2.0, 1.0, 2.0);
    vec2 q = vec2(s.x * stand.z - s.z * stand.w, s.x * stand.w + s.z * stand.z);
    vec3 at = vec3(stand.x + q.x, s.y - dot(stand.xy, stand.xy) / (2.0 * RE), -(stand.y + q.y));
    vNormal = vec3(out_.x * stand.z - out_.z * stand.w, out_.y, -(out_.x * stand.w + out_.z * stand.z));
    vec4 w = modelMatrix * vec4(at, 1.0);
    vWorld = w.xyz;
    vPlace = vec3(abs(out_.x) > 0.5 ? s.z : s.x, s.y, tower.w);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const TOWER_FRAGMENT = /* glsl */ `
  precision highp float;
  ${COMMON}
  ${AIR_GLSL}
  ${SKY_VIEW_GLSL}
  ${PRINT_GLSL}
  uniform float uSunE;
  uniform float uDark;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vPlace;
  float chance(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    float dist = length(vWorld), mus = dot(uUp, uSun);
    vec3 d = vWorld / dist, n = normalize(vNormal);
    vec3 sun = airSun(0.0, mus), sky = airSky(mus);
    // glass and stone in bands, by the building; the sky in the glass
    float glassy = step(0.45, vPlace.z), lod = dist * 1.3 / uFocal;
    vec2 cell = vec2(vPlace.x / 3.4, vPlace.y / 3.7), pane = abs(fract(cell) - 0.5);
    float window = (1.0 - smoothstep(0.30, 0.42, pane.x)) * (1.0 - smoothstep(0.26, 0.38, pane.y));
    window = mix(window, 0.42, smoothstep(0.6, 2.4, lod)) * step(abs(n.y), 0.5);
    vec3 stone = mix(vec3(0.30, 0.27, 0.23), vec3(0.42, 0.40, 0.37), fract(vPlace.z * 7.3)), glass = vec3(0.035, 0.05, 0.06);
    vec3 lit = mix(stone, glass, max(window, glassy * 0.75)) * (sun * max(dot(n, uSun), 0.0) + sky * (0.55 + 0.45 * n.y)) / 3.14159265;
    vec3 back = lit + max(window, glassy * 0.75) * sky / 3.14159265 * 0.5 + max(window, glassy) * sun * 0.5 * pow(max(dot(reflect(d, n), uSun), 0.0), 60.0);
    // the air before it, as the globe's ground has it
    vec3 T = exp(-dist * (AIR_R * exp(-0.5 * uAlt / 8000.0) + AIR_MX * exp(-0.5 * uAlt / 1200.0))), through;
    vec3 veil = skyLight(normalize(d - uUp * (dot(d, uUp) - 0.004)), false, dot(d, uSun), through) * (1.0 - T) / max(1.0 - through, vec3(0.02));
    vec3 c = print(uSunE * (back * T + veil));
    // the evening's windows, by floors and by rooms; averaged where they are too small to see
    float room = chance(floor(cell) + vPlace.z * 91.0), floor_ = chance(vec2(floor(cell.y), vPlace.z * 57.0));
    float on = step(0.52 - 0.3 * floor_, room);
    on = mix(on * window * 1.4, 0.22, smoothstep(0.8, 3.0, lod)) * step(abs(n.y), 0.5);
    c += uDark * on * mix(vec3(1.0, 0.72, 0.42), vec3(0.85, 0.92, 1.0), step(0.6, fract(vPlace.z * 13.0))) * 0.62 * exp(-dist / 42000.0);
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// The aurora: curtains hung on the oval round each magnetic pole, their lower hems at 100 km, green from oxygen at
// 110, a red haze over it from oxygen higher up, a rim of nitrogen's pink under the brightest. Folded by a few waves
// that drift, rayed finely along their length, brightest about the pole's midnight.
const AURORA_VERTEX = /* glsl */ `
  ${COMMON}
  uniform vec4 uPole[2];       // the magnetic poles, Earth-fixed; the sign of each
  attribute vec3 hang;         // the angle round, how far up (0, 1), which curtain and which pole (curtain + 10 * pole)
  varying vec3 vHang;
  varying float vOn;
  varying float vKm;
  void main() {
    float pole = floor(hang.z / 10.0 + 0.01), k = hang.z - 10.0 * pole, a = hang.x;
    vec3 m = pole < 0.5 ? uPole[0].xyz : uPole[1].xyz, u = normalize(cross(vec3(0.0, 0.0, 1.0), m)), w = cross(m, u);
    vec3 sunE = uToEcef * uSun;
    float noon = atan(dot(sunE, w), dot(sunE, u)), night = -cos(a - noon);   // 1 at the pole's midnight
    float t = uTime * 0.012;
    float fold = 0.8 * sin(3.0 * a + k * 2.1 + 0.3 * t) + 0.55 * sin(7.0 * a - 0.7 * t + k) + 0.3 * sin(17.0 * a + 1.3 * t + 2.0 * k) + 0.17 * sin(43.0 * a - 2.0 * t) + 0.09 * sin(101.0 * a + 3.1 * t + k) + 0.05 * sin(233.0 * a - 5.0 * t);
    float off = radians(19.5 + 3.4 * night + 1.5 * k + fold);
    vec3 e = cos(off) * m + sin(off) * (cos(a) * u + sin(a) * w);
    float km = 97.0 + 230.0 * hang.y;
    vec3 n = e * uToEcef, p = uEarthC + n * (RE + km * 1000.0);
    vOn = smoothstep(-0.02, -0.22, dot(n, uSun)) * (0.25 + 0.75 * smoothstep(-0.3, 0.9, night));
    vHang = vec3(a, hang.y, k + 10.0 * pole);
    vKm = km;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;
const AURORA_FRAGMENT = /* glsl */ `
  precision highp float;
  precision highp sampler3D;
  uniform highp sampler3D uGrain;
  uniform float uTime;
  varying vec3 vHang;
  varying float vOn;
  varying float vKm;
  void main() {
    gl_FragColor = vec4(0.0);
    if (vOn < 0.004) return;
    float a = vHang.x / 6.2831853, t = uTime * 0.004;
    float patch_ = textureLod(uGrain, vec3(a * 3.0, 0.13 * vHang.z, t * 0.4), 0.0).r, rays = textureLod(uGrain, vec3(a * 43.0, 0.31 * vHang.z + 0.02 * vHang.y, t * 3.0), 0.0).r, fine = textureLod(uGrain, vec3(a * 190.0, 0.7, t * 5.0), 0.0).g;
    float lit = smoothstep(0.3, 0.95, patch_) * (0.3 + 0.9 * rays * rays + 0.35 * fine);
    float reach = 26.0 + 40.0 * rays;
    float green = vKm < 110.0 ? smoothstep(97.0, 110.0, vKm) : exp(-(vKm - 110.0) / reach);
    float red = 0.2 * smoothstep(130.0, 220.0, vKm) * (1.0 - smoothstep(240.0, 325.0, vKm)), pink = 0.35 * smoothstep(97.0, 101.0, vKm) * (1.0 - smoothstep(102.0, 109.0, vKm)) * smoothstep(0.6, 1.1, lit);
    vec3 c = lit * vOn * (green * vec3(0.12, 0.95, 0.36) + red * vec3(0.95, 0.12, 0.2) + pink * vec3(0.9, 0.3, 0.6)) * 0.34;
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Lightning: each storm its own run of flashes, two or three strokes each, that light the cloud round them.
const FLASH_VERTEX = /* glsl */ `
  ${COMMON}
  attribute vec2 storm;        // how strong it is, a seed
  varying vec3 vColour;
  float h(float x) { return fract(sin(x * 127.1 + storm.y * 311.7) * 43758.5453); }
  void main() {
    vec3 n = position * uToEcef;
    float slot = uTime * (0.35 + 0.5 * storm.x) + storm.y * 17.0, i = floor(slot), f = (slot - i) * 2.2;
    // where in the storm this one strikes: some way about its middle
    vec3 side = normalize(cross(n, vec3(0.13, 0.7, 0.7)));
    vec3 p = uEarthC + n * (RE + 9000.0) + 90000.0 * ((h(i + 0.3) - 0.5) * side + (h(i + 0.6) - 0.5) * cross(n, side));
    float dist = length(p), on = step(h(i), 0.35 + 0.5 * storm.x);
    float lit = exp(-14.0 * f) + 0.7 * step(0.16, f) * exp(-18.0 * (f - 0.16)) + 0.5 * step(0.31, f) * exp(-11.0 * (f - 0.31));
    lit *= on * smoothstep(-0.05, -0.16, dot(n, uSun)) * step(0.0, -dot(p, n));
    vColour = vec3(0.62, 0.74, 1.0) * lit * (0.5 + 0.9 * h(i + 0.9));
    gl_PointSize = clamp(uFocal * (30000.0 + 26000.0 * h(i + 0.1)) / dist, 2.0, 220.0);
    gl_Position = lit < 0.01 ? vec4(3.0, 3.0, 3.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;
const FLASH_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec3 vColour;
  void main() {
    vec2 c = gl_PointCoord * 2.0 - 1.0;
    float r = dot(c, c), a = (0.55 * exp(-5.0 * r) + 1.6 * exp(-60.0 * r)) * smoothstep(1.0, 0.5, r);
    gl_FragColor = vec4(vColour * a, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const D = Math.PI / 180;
const POLES = [[80.8, -72.8], [-80.8, 107.2]];   // the ends of the magnetic dipole's axis, 2025: from IGRF-14's first three terms
const dir = (lat, lon) => new THREE.Vector3(Math.cos(lat * D) * Math.cos(lon * D), Math.cos(lat * D) * Math.sin(lon * D), Math.sin(lat * D));

// The storms of the weather's map: the strongest cell of each 7.5 degree square that storms at all.
export function stormCells({ w, h, data }, most = 110) {
  const out = [], step = Math.round(w / 48);
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
    let best = 0, at = 0;
    for (let v = y; v < Math.min(h, y + step); v++) for (let u = x; u < x + step && u < w; u++) { const s = data[(v * w + u) * 4 + 3]; if (s > best) { best = s; at = v * w + u; } }
    if (best > 120) out.push({ lat: 90 - (180 * (Math.floor(at / w) + 0.5)) / h, lon: (360 * ((at % w) + 0.5)) / w - 180, strength: best / 255 });
  }
  return out.sort((a, b) => b.strength - a.strength).slice(0, most);
}

export class Night {
  // uniforms: the globe's own, whose tables, maps and Sun these share; start: [lat, lon]
  constructor(uniforms, start) {
    this.start = start;
    this.own = { uPixel: { value: 1 }, uFocal: { value: 700 }, uTime: { value: 0 }, uDark: { value: 0 }, uPole: { value: POLES.map(([la, lo]) => { const v = dir(la, lo); return new THREE.Vector4(v.x, v.y, v.z, Math.sign(la)); }) } };
    this.uniforms = { ...uniforms, ...this.own, uSun: uniforms.uDay };   // these go by the Sun itself, not by what lights the ground
    this.far = new THREE.Group();
    this.near = new THREE.Group();
    this.far.renderOrder = 10;   // a group's order counts before its children's: with the globe's own, and so after it
    this.far.name = 'orbit.night.far';
    this.near.name = 'orbit.night.near';
    this.share = null;
    const add = (vertexShader, fragmentShader, extra = {}) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: this.uniforms, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, ...extra });
    this.materials = {
      world: add(WORLD_VERTEX, DOT_FRAGMENT), home: add(HOME_VERTEX, DOT_FRAGMENT),
      aurora: add(AURORA_VERTEX, AURORA_FRAGMENT, { side: THREE.DoubleSide }), flash: add(FLASH_VERTEX, FLASH_FRAGMENT),
      tower: new THREE.ShaderMaterial({ vertexShader: TOWER_VERTEX, fragmentShader: TOWER_FRAGMENT, uniforms: this.uniforms }),
    };
  }

  put(group, name, object, order) {
    const was = group.children.find((c) => c.name === name);
    if (was) { group.remove(was); was.geometry.dispose(); }
    Object.assign(object, { name, frustumCulled: false, renderOrder: order });
    group.add(object);
  }

  // q: the tier's earth settings: how many lights, how many curtains
  setQuality(q) {
    if (this.share === q.lights) return;
    this.share = q.lights;
    const attr = (a, n) => new THREE.BufferAttribute(a, n);
    const w = worldLights(placesOf(), q.lights), h = homeLights(this.start[0], Math.min(1, q.lights * 1.4));
    let g = new THREE.BufferGeometry();
    g.setAttribute('position', attr(w.dir, 3));
    g.setAttribute('light', attr(w.light, 2));
    this.put(this.far, 'world', new THREE.Points(g, this.materials.world), 14);
    g = new THREE.BufferGeometry();
    g.setAttribute('position', attr(h.at, 3));
    g.setAttribute('light', attr(h.light, 4));
    g.setAttribute('way', attr(h.way, 2));
    this.put(this.near, 'home', new THREE.Points(g, this.materials.home), 3);
    this.count = w.count + h.count;
    // the curtains: two rows of points a curtain, round the whole oval
    const round = q.lights < 0.5 ? 720 : 1440, hang = [], index = [];
    for (const pole of [0, 1]) for (let k = 0; k < 3; k++) for (let i = 0; i <= round; i++) {
      const a = (2 * Math.PI * i) / round, at = hang.length / 3;
      hang.push(a, 0, k + 10 * pole, a, 1, k + 10 * pole);
      if (i < round) index.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
    }
    g = new THREE.BufferGeometry();
    g.setAttribute('hang', attr(Float32Array.from(hang), 3));
    g.setAttribute('position', attr(new Float32Array(hang.length), 3));
    g.setIndex(index);
    this.put(this.far, 'aurora', new THREE.Mesh(g, this.materials.aurora), 13);
    if (!this.near.children.some((c) => c.name === 'towers')) this.build();
  }

  build() {
    const all = DOWNTOWNS.flatMap((d) => towers({ ...d, lat0: this.start[0], lon0: this.start[1] }));
    const box = new THREE.BoxGeometry(1, 1, 1), g = new THREE.InstancedBufferGeometry();
    g.index = box.index;
    g.setAttribute('position', box.attributes.position);
    g.setAttribute('normal', box.attributes.normal);
    g.instanceCount = all.length;
    g.setAttribute('tower', new THREE.InstancedBufferAttribute(Float32Array.from(all.flatMap((t) => [t.w / 2, t.d / 2, t.h, t.seed])), 4));
    g.setAttribute('stand', new THREE.InstancedBufferAttribute(Float32Array.from(all.flatMap((t) => [t.x, t.y, Math.cos(t.turn), Math.sin(t.turn)])), 4));
    this.put(this.near, 'towers', new THREE.Mesh(g, this.materials.tower), 0);
  }

  // The day's storms, from the weather's map.
  setWeather(map) {
    const cells = stormCells(map), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(cells.flatMap((c) => dir(c.lat, c.lon).toArray()), 3));
    g.setAttribute('storm', new THREE.Float32BufferAttribute(cells.flatMap((c, i) => [c.strength, (i * 0.61803) % 1]), 2));
    this.put(this.far, 'flash', new THREE.Points(g, this.materials.flash), 12);
  }

  // Each frame: the camera, the picture's height and its pixels a CSS pixel, the flight's clock, where the start is from
  // the eye (three.js axes), how high the eye is, the Sun's height at the start.
  update(camera, height, ratio, time, start, alt, sunAtStart) {
    const o = this.own;
    o.uPixel.value = ratio;
    o.uFocal.value = height / 2 / Math.tan((camera.fov * Math.PI) / 360);
    o.uTime.value = time;
    const dark = Math.min(1, Math.max(0, (0.045 - sunAtStart) / 0.11));
    o.uDark.value = dark;
    this.near.position.set(start[0], start[1], start[2]);
    const near = Math.hypot(...start) < 2.6e5 && alt < 1.6e5;
    this.near.visible = near;
    for (const c of this.near.children) if (c.name === 'home') c.visible = dark > 0.01 && (alt > 40 || this.share >= 0.5);   // from the ground they stand behind the trees: a phone need not send them
    // nothing is sent to be drawn that cannot show: the lamps and the storms with no night in sight, the curtains with neither
    // pole's oval over the horizon
    const dip = Math.acos(Math.min(1, RE / (RE + Math.max(0, alt)))), e = this.uniforms, up = e.uEarthC.value.clone().normalize().negate();
    const night = Math.asin(Math.min(1, Math.max(-1, up.dot(e.uDay.value)))) < dip + 0.03;
    const here = up.applyMatrix3(e.uToEcef.value), off = Math.min(...POLES.map(([la, lo]) => here.angleTo(dir(la, lo))));
    for (const c of this.far.children) c.visible = c.name === 'aurora' ? alt > 2000 && off < dip + 0.75 : night;
  }
}
