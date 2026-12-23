// scenes-art.js — the start points' pictures, each drawn by code on a small canvas when the menu first opens. What is
// solid in them is the page's own: the craft is craft-shape.js's skin, thinned, and the Ring orbit_core.h's sizes
// (core.js, RING), both put through a small camera and painted far to near, so that a card shows the thing it goes to.
// The skies, the light and the glow are painted. Nothing is fetched, and the only chance is seeded. MIT.

import { BELL, ENGINES, MOUTH, NOSE, TAIL, canopyProud, finAt, halfSpan, surfaces } from './craft-shape.js';
import { RING } from './core.js';

const D2R = Math.PI / 180;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const n = Math.hypot(...a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const css = (c, a = 1) => `rgba(${c.map((v) => Math.round(clamp(v, 0, 255))).join(',')},${a})`;

// A run of numbers from a seed (mulberry32), the same every time.
function chance(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---- the camera, and what is painted through it --------------------------------------------------------------------

// The picture's space is x right, y up, z toward the eye when the eye looks along -z; metres. at() gives a point's place on
// the canvas and how far it is, or null behind the eye.
class Shot {
  constructor(g, w, h, { eye, at, up = [0, 1, 0], fov = 34, shift = [0, 0], sun = [0.4, 0.8, 0.5], light = [255, 250, 240], dark = [58, 72, 96] }) {
    Object.assign(this, { g, w, h, eye, sun: unit(sun), light, dark, faces: [] });
    this.f = unit(sub(at, eye));
    this.r = unit(cross(this.f, up));
    this.u = cross(this.r, this.f);
    this.k = h / 2 / Math.tan((fov * D2R) / 2);
    this.o = [w * (0.5 + shift[0]), h * (0.5 + shift[1])];
  }

  at(p) {
    const d = sub(p, this.eye), z = dot(d, this.f);
    return z > 0.05 ? [this.o[0] + (this.k * dot(d, this.r)) / z, this.o[1] - (this.k * dot(d, this.u)) / z, z] : null;
  }

  // A flat face, its corners in order round it: kept to be painted far to near. n: its way out, for the light; glow: how
  // much of its colour is its own light.
  face(points, colour, { n = null, glow = 0, alpha = 1, bias = 0 } = {}) {
    const p = points.map((q) => this.at(q));
    if (p.some((q) => !q)) return;
    const out = n || unit(cross(sub(points[1], points[0]), sub(points[2], points[0])));
    const lit = Math.max(0, dot(out, this.sun)), sky = 0.5 + 0.5 * dot(out, this.u);
    const shade = colour.map((c, i) => c * (glow + (1 - glow) * Math.min(1.15, (this.light[i] / 255) * lit * 0.95 + (this.dark[i] / 255) * (0.35 + 0.65 * sky))));
    this.faces.push({ p, z: p.reduce((s, q) => s + q[2], 0) / p.length + bias, fill: css(shade, alpha) });
  }

  paint() {
    const { g } = this;
    this.faces.sort((a, b) => b.z - a.z);
    g.lineJoin = 'round';
    g.lineWidth = 0.7;   // over the hairline a canvas leaves between two faces
    for (const { p, fill } of this.faces) {
      g.beginPath();
      p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
      g.closePath();
      g.fillStyle = g.strokeStyle = fill;
      g.fill();
      g.stroke();
    }
    this.faces = [];
  }

  // A line along the ground or in space, painted at once; and a light.
  line(a, b, colour, width) {
    const p = this.at(a), q = this.at(b);
    if (!p || !q) return;
    const { g } = this;
    g.strokeStyle = colour; g.lineWidth = width;
    g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
  }

  lamp(at, colour, size) {
    const p = this.at(at);
    if (p) glow(this.g, p[0], p[1], size, colour);
  }
}

// ---- the craft -----------------------------------------------------------------------------------------------------

const ORANGE = [224, 102, 46];   // the livery's (craft-skin.js), on the fins' tips

// The craft's skin, thinned for a card: a ring of points at each station from the tail to the nose, over the top from
// the right edge to the left and back under it, closer together toward the nose and the edges, where the shape turns.
function skin(stations, across) {
  const positions = [], top = [];
  for (let i = 0; i <= stations; i++) {
    const x = TAIL + (NOSE - TAIL) * (1 - Math.pow(1 - i / stations, 1.35)), s = Math.max(halfSpan(x), 1e-4);
    for (let k = 0; k < 2 * across; k++) {
      const over = k < across, z = Math.sin(Math.PI * ((over ? k : k - across) / across - 0.5)) * (over ? -s : s), h = surfaces(x, z);
      positions.push(x, over ? h.top : h.bottom, z);
      top.push(over);
    }
  }
  return { positions, top, stations: stations + 1, ring: 2 * across };
}
const SKIN = skin(22, 11);

// How the craft stands: its nose, its top and its right wing in the picture's axes, from a heading (0 away from the eye,
// + to the right), a climb and a bank (+ right wing down), degrees.
export function pose(heading, climb, bank) {
  const h = heading * D2R, c = climb * D2R, b = bank * D2R;
  const fwd = [Math.sin(h) * Math.cos(c), Math.sin(c), -Math.cos(h) * Math.cos(c)];
  const level = [Math.cos(h), 0, Math.sin(h)], top = cross(level, fwd);
  return { fwd, up: add(mul(top, Math.cos(b)), mul(level, Math.sin(b))), right: sub(mul(level, Math.cos(b)), mul(top, Math.sin(b))) };
}

function craft(shot, at, { fwd, up, right }, { gear = false, belly = [44, 47, 54], white = [236, 238, 242], heat = 0 } = {}) {
  const put = (x, y, z) => add(at, add(add(mul(fwd, x), mul(up, y)), mul(right, z)));
  const P = SKIN.positions, seen = (n, c) => dot(n, sub(shot.eye, c)) > 0;
  const quad = (i) => [P[3 * i], P[3 * i + 1], P[3 * i + 2]];
  const [stations, ring] = [SKIN.stations, SKIN.ring];
  for (let i = 0; i < stations - 1; i++) {
    for (let j = 0; j < ring; j++) {
      const a = i * ring + j, b = i * ring + ((j + 1) % ring), pts = [a, a + ring, b + ring, b].map((k) => put(...quad(k)));
      const n = unit(cross(sub(pts[1], pts[0]), sub(pts[3], pts[0])));
      if (Math.hypot(...cross(sub(pts[2], pts[0]), sub(pts[3], pts[1]))) < 1e-6 || !seen(n, pts[0])) continue;
      const under = !SKIN.top[a];
      shot.face(pts, under ? mix(belly, [255, 138, 60], heat) : white, { n, glow: under ? heat * 0.9 : 0 });
    }
  }
  // the base, dark, with the bells standing out of it
  for (let j = 0; j < 10; j++) {
    const z0 = -9 + 1.8 * j, z1 = z0 + 1.8, h0 = surfaces(TAIL + 0.01, z0), h1 = surfaces(TAIL + 0.01, z1);
    const pts = [put(TAIL, h0.bottom, z0), put(TAIL, h1.bottom, z1), put(TAIL, h1.top, z1), put(TAIL, h0.top, z0)];
    if (seen(mul(fwd, -1), pts[0])) shot.face(pts, [40, 44, 52], { n: mul(fwd, -1), bias: 0.2 });
  }
  for (const e of ENGINES) {
    for (let k = 0; k < 12; k++) {
      const t0 = (k / 12) * 2 * Math.PI, t1 = ((k + 1) / 12) * 2 * Math.PI, r0 = BELL.throat + 0.25, r1 = BELL.exit;
      const rim = (t, r, x) => put(x, e.y + r * Math.cos(t), e.z + r * Math.sin(t));
      shot.face([rim(t0, r0, TAIL), rim(t1, r0, TAIL), rim(t1, r1, MOUTH), rim(t0, r1, MOUTH)], [96, 102, 112], { bias: -0.6 });
    }
  }
  for (const side of [-1, 1]) {   // the fins, their tips in the livery's orange
    const at = (c, h) => { const [x, y, z] = finAt(c, h); return put(x, y, side * z); };
    for (const [hs, colour] of [[[0, 0.14, 0.28, 0.42, 0.72], white], [[0.72, 1], ORANGE]]) {
      const pts = [...hs.map((h) => at(0, h)), ...hs.map((h) => at(1, h)).reverse()];
      const n = unit(cross(sub(pts[1], pts[0]), sub(pts[pts.length - 1], pts[0]))), out = seen(n, pts[0]) ? n : mul(n, -1);
      shot.face(pts, colour, { n: out, bias: -0.8 });
    }
  }
  for (let i = 0; i < 6; i++) {   // the canopy's glass: where it stands proud of the body
    for (let j = 0; j < 6; j++) {
      const x0 = 7.7 + 0.86 * i, x1 = x0 + 0.86, z0 = -1.11 + 0.37 * j, z1 = z0 + 0.37;
      if (canopyProud((x0 + x1) / 2, (z0 + z1) / 2) < 0.05) continue;
      const pts = [[x1, z0], [x1, z1], [x0, z1], [x0, z0]].map(([x, z]) => put(x, surfaces(x, z).top + 0.04, z));
      const n = unit(cross(sub(pts[1], pts[0]), sub(pts[3], pts[0]))), out = dot(n, up) > 0 ? n : mul(n, -1);
      if (seen(out, pts[0])) shot.face(pts, [20, 26, 38], { n: out, bias: -0.7 });
    }
  }
  if (gear) {
    for (const [x, z] of [[10, 0], [-3, -3.5], [-3, 3.5]]) {
      shot.face([put(x - 0.2, -1, z), put(x + 0.2, -1, z), put(x + 0.2, -2.6, z), put(x - 0.2, -2.6, z)], [150, 155, 162], { glow: 0.3 });
      shot.face([put(x - 0.6, -2.2, z), put(x + 0.6, -2.2, z), put(x + 0.6, -3, z), put(x - 0.6, -3, z)], [26, 28, 32], { glow: 0.3, bias: -0.1 });
    }
  }
  return put;
}

// The drive's plume from the bells, down the way `way` for len metres, widening: light, added.
function plume(shot, put, len, { way = [-1, 0], from = null, wide = 1, colour = [150, 200, 255], strength = 1 } = {}) {
  const { g } = shot;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const e of ENGINES) {
    const start = from ? from(e) : [MOUTH, e.y, e.z];
    const a = shot.at(put(...start)), b = shot.at(put(start[0] + way[0] * len, start[1] + way[1] * len, start[2]));
    if (!a || !b) continue;
    const r0 = (shot.k * 1.05) / a[2], r1 = ((shot.k * 2.4) / b[2]) * wide, dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1, nx = -dy / n, ny = dx / n;
    for (const [s, k] of [[1, 0.3], [0.62, 0.45], [0.3, 0.9]]) {
      const grad = g.createLinearGradient(a[0], a[1], b[0], b[1]), core = mix(colour, [255, 255, 255], 1 - s);
      grad.addColorStop(0, css(core, k * strength)); grad.addColorStop(0.35, css(colour, k * 0.45 * strength)); grad.addColorStop(1, css(colour, 0));
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(a[0] + nx * r0 * s, a[1] + ny * r0 * s); g.lineTo(b[0] + nx * r1 * s, b[1] + ny * r1 * s);
      g.lineTo(b[0] - nx * r1 * s, b[1] - ny * r1 * s); g.lineTo(a[0] - nx * r0 * s, a[1] - ny * r0 * s);
      g.closePath(); g.fill();
    }
    glow(g, a[0], a[1], r0 * 4, css(mix(colour, [255, 255, 255], 0.5), 0.75 * strength));
  }
  g.restore();
}

// ---- the sky and the Earth -----------------------------------------------------------------------------------------

function glow(g, x, y, r, colour) {
  const was = g.globalCompositeOperation;
  g.globalCompositeOperation = 'lighter';
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, colour); grad.addColorStop(0.25, colour.replace(/[\d.]+\)$/, (a) => `${parseFloat(a) * 0.35})`)); grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
  g.globalCompositeOperation = was;
}

function sky(g, w, h, stops, to = h) {
  const grad = g.createLinearGradient(0, 0, 0, to);
  stops.forEach(([at, c]) => grad.addColorStop(at, c));
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
}

function stars(g, w, h, seed, n = 70) {
  const r = chance(seed), k = h / 150;
  for (let i = 0; i < n; i++) {
    const m = r();
    g.fillStyle = `rgba(${225 + 30 * r()},${232 + 20 * r()},255,${0.25 + 0.75 * m * m})`;
    const s = k * (0.5 + 0.9 * m * m * m);
    g.fillRect(r() * w, r() * h, s, s);
  }
}

// The Earth from above: its limb a circle whose top is at (x, y), radius r; the air over it; the sea, some cloud. warm: how
// far the light at the edge has gone to dawn's.
function earth(g, w, h, x, y, r, { seed = 3, warm = 0, night = 0 } = {}) {
  const cy = y + r, air = h * 0.16;
  const halo = g.createRadialGradient(x, cy, r - air * 0.35, x, cy, r + air);
  halo.addColorStop(0, css(mix([196, 226, 255], [255, 214, 160], warm), 0.95 * (1 - night)));
  halo.addColorStop(0.27, css(mix([120, 184, 255], [255, 170, 110], warm), 0.85 * (1 - night)));
  halo.addColorStop(0.45, css(mix([48, 112, 226], [120, 96, 190], warm), 0.42 * (1 - night)));
  halo.addColorStop(1, 'rgba(10,30,90,0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, w, h);
  g.save();
  g.beginPath(); g.arc(x, cy, r, 0, Math.PI * 2); g.clip();
  const sea = g.createRadialGradient(x, cy, r - h * 0.95, x, cy, r);
  sea.addColorStop(0, css(mix([16, 44, 92], [14, 26, 58], night)));
  sea.addColorStop(0.7, css(mix(mix([44, 96, 158], [92, 92, 128], warm), [18, 30, 60], night)));
  sea.addColorStop(1, css(mix(mix([170, 206, 236], [246, 206, 170], warm), [40, 60, 100], night)));
  g.fillStyle = sea;
  g.fillRect(0, 0, w, h);
  const c = chance(seed);   // cloud: streaks along the limb, thin and crowded near it, wide below
  for (let i = 0; i < 90; i++) {
    const d = c() ** 1.7, ry = r - 2 - d * h * 0.9, th = -Math.PI / 2 + ((c() - 0.5) * 1.3 * w) / r, len = ((6 + 40 * c()) * (0.3 + 1.4 * d) * h) / 150;
    g.strokeStyle = css(mix([255, 255, 255], [255, 226, 204], warm), (0.05 + 0.16 * c()) * (1 - 0.8 * night));
    g.lineWidth = ((0.5 + 4.2 * d * c()) * h) / 150;
    g.beginPath(); g.arc(x, cy, ry, th, th + len / r); g.stroke();
  }
  g.restore();
}

function sunAt(g, x, y, h, strength = 1, colour = '255,244,224') {
  glow(g, x, y, h * 0.75, `rgba(${colour},${0.5 * strength})`);
  glow(g, x, y, h * 0.24, `rgba(${colour},${0.95 * strength})`);
  g.fillStyle = `rgba(255,255,255,${strength})`;
  g.beginPath(); g.arc(x, y, h * 0.026, 0, Math.PI * 2); g.fill();
}

// Fields to the horizon, y = 0 being the ground, hazed toward `far`: strips and squares in the ground's own plane.
function fields(shot, haze, tones, { size = 900, reach = 30, seed = 11, y = 0 } = {}) {
  const c = chance(seed), ex = shot.eye[0], ez = shot.eye[2];
  const x0 = Math.floor(ex / size), z0 = Math.floor(ez / size);
  for (let j = -reach; j <= 3; j++) {
    for (let i = -reach; i <= reach; i++) {
      const tone = tones[Math.floor(c() * tones.length)], x = (x0 + i) * size, z = (z0 + j) * size, d = Math.hypot(x - ex, z - ez);
      const fade = clamp(d / (reach * size), 0, 1) ** 0.6;
      const p = [[x, y, z], [x + size, y, z], [x + size, y, z + size], [x, y, z + size]].map((q) => shot.at(q));
      if (p.some((q) => !q)) continue;
      shot.g.fillStyle = shot.g.strokeStyle = css(mix(tone, haze, fade));
      shot.g.lineWidth = 0.7;
      shot.g.beginPath(); p.forEach((q, k) => (k ? shot.g.lineTo(q[0], q[1]) : shot.g.moveTo(q[0], q[1]))); shot.g.closePath(); shot.g.fill(); shot.g.stroke();
    }
  }
}

// The ground from the horizon down, before anything stands on it: the haze at the top, its own tone at the foot.
function ground(g, w, h, horizon, haze, tone) {
  const grad = g.createLinearGradient(0, horizon, 0, h);
  grad.addColorStop(0, css(haze)); grad.addColorStop(0.22, css(mix(haze, tone, 0.55))); grad.addColorStop(1, css(tone));
  g.fillStyle = grad;
  g.fillRect(0, horizon - 1, w, h - horizon + 1);
}

// The runway from (0, 0, 0) away from the eye: its tarmac, the stripes, the lights down its edges.
function runway(shot, { length = 4085, half = 23, near = 60, lights = 'rgba(255,226,170,0.9)' } = {}) {
  const { g } = shot, quad = (x0, x1, z0, z1, fill) => {
    const p = [[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]].map((q) => shot.at(q));
    if (p.some((q) => !q)) return;
    g.fillStyle = fill; g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); g.fill();
  };
  quad(-half - 8, half + 8, near, -length, 'rgba(58,60,62,0.9)');
  quad(-half, half, near, -length, 'rgb(38,40,46)');
  for (let z = near - 10; z > -length; z -= 50) quad(-0.7, 0.7, z, z - 30, 'rgba(240,240,235,0.85)');
  for (const x of [-18, -13, -8, 8, 13, 18]) quad(x - 1.6, x + 1.6, -6, -50, 'rgba(240,240,235,0.85)');
  for (let z = near; z > -length; z -= 60) for (const s of [-1, 1]) shot.lamp([s * (half + 3), 0.5, z], lights, clamp(900 / Math.max(10, shot.eye[2] - z), 1.2, 9) * (shot.h / 150));
}

// ---- the Ring ------------------------------------------------------------------------------------------------------

// The wheel from outside: its centre, its axis, and the way spoke 0 runs, all in the picture's axes; scale: metres of the
// picture for one of the Ring's.
function wheel(shot, centre, axis, spoke0, scale) {
  const a = unit(axis), x = unit(sub(spoke0, mul(a, dot(spoke0, a)))), y = cross(a, x), N = 96;
  const p = (th, r, along) => add(centre, mul(add(add(mul(x, r * Math.cos(th)), mul(y, r * Math.sin(th))), mul(a, along)), scale));
  const W = RING.width / 2, grey = [168, 172, 180], lampRed = [255, 90, 70];
  for (let i = 0; i < N; i++) {
    const t0 = (i / N) * 2 * Math.PI, t1 = ((i + 1) / N) * 2 * Math.PI, tm = (t0 + t1) / 2, out = add(mul(x, Math.cos(tm)), mul(y, Math.sin(tm)));
    const panel = i % 8 === 0 ? 0.78 : 1;
    for (const s of [-1, 1]) {
      const n = mul(a, s);
      if (dot(n, sub(shot.eye, p(tm, RING.floor, s * W))) > 0) shot.face([p(t0, RING.rim, s * W), p(t1, RING.rim, s * W), p(t1, RING.hull, s * W), p(t0, RING.hull, s * W)], mul(grey, panel), { n });
    }
    if (dot(out, sub(shot.eye, p(tm, RING.hull, 0))) > 0) shot.face([p(t0, RING.hull, -W), p(t1, RING.hull, -W), p(t1, RING.hull, W), p(t0, RING.hull, W)], mul(grey, 0.9 * panel), { n: out });
    else shot.face([p(t0, RING.roof, -W), p(t1, RING.roof, -W), p(t1, RING.roof, W), p(t0, RING.roof, W)], i % 2 ? [104, 134, 120] : [120, 148, 150], { n: mul(out, -1), glow: 0.25 });
  }
  for (let k = 0; k < RING.spokes; k++) {
    const t = (k / RING.spokes) * 2 * Math.PI, side = add(mul(x, -Math.sin(t)), mul(y, Math.cos(t))), half = mul(side, (RING.spoke / 2) * scale);
    const from = p(t, RING.hub, 0), to = p(t, RING.roof, 0);
    for (let j = 0; j < 8; j++) { const q0 = mix(from, to, j / 8), q1 = mix(from, to, (j + 1) / 8); shot.face([sub(q0, half), add(q0, half), add(q1, half), sub(q1, half)], [176, 180, 188], { glow: 0.2 }); }
  }
  for (let i = 0; i < 24; i++) {   // the hub, a drum
    const t0 = (i / 24) * 2 * Math.PI, t1 = ((i + 1) / 24) * 2 * Math.PI, tm = (t0 + t1) / 2, out = add(mul(x, Math.cos(tm)), mul(y, Math.sin(tm)));
    if (dot(out, sub(shot.eye, p(tm, RING.hub, 0))) > 0) shot.face([p(t0, RING.hub, -RING.port), p(t1, RING.hub, -RING.port), p(t1, RING.hub, RING.port), p(t0, RING.hub, RING.port)], [190, 194, 200], { n: out });
    for (const s of [-1, 1]) if (dot(mul(a, s), sub(shot.eye, p(0, 0, s * RING.port))) > 0) shot.face([p(0, 0, s * RING.port), p(t0, RING.hub, s * RING.port), p(t1, RING.hub, s * RING.port)], [206, 208, 212], { n: mul(a, s) });
  }
  shot.paint();
  for (let i = 0; i < 48; i++) shot.lamp(p((i / 48) * 2 * Math.PI, RING.hull, dot(a, sub(shot.eye, centre)) > 0 ? W : -W), css(lampRed, 0.75), 2.2 * (shot.h / 150));
}

// From inside: the floor of the band as it runs away from the eye and climbs, the walls at its sides. th is the angle round
// from under the eye; y the way across.
function inside(shot, { from = -0.02, to = 1.75, h0 = 0, tones, wall, haze, deck = null, seed = 21 }) {
  const c = chance(seed), R = RING.floor, W = RING.width / 2, N = 70, step = (to - from) / N;
  const p = (th, r, across) => [across, R - r * Math.cos(th) - h0, -r * Math.sin(th)];
  for (let i = N - 1; i >= 0; i--) {
    const t0 = from + i * step, t1 = t0 + step * 1.02, far = clamp(((t0 + t1) / 2) * 0.85, 0, 1) ** 0.75, onDeck = deck && t0 > deck[0] && t0 < deck[1];
    const cols = onDeck ? 2 : 10;
    for (let j = 0; j < cols; j++) {
      const y0 = -W + (j / cols) * 2 * W, y1 = -W + ((j + 1) / cols) * 2 * W, tone = onDeck ? [62, 66, 74] : j === cols / 2 ? [70, 122, 150] : tones[Math.floor(c() * tones.length)];
      shot.face([p(t0, R, y0), p(t0, R, y1), p(t1, R, y1), p(t1, R, y0)], mix(tone, haze, far), { glow: 0.95, bias: 1e5 * (i + 2) });
    }
    for (const s of [-1, 1]) shot.face([p(t0, R, s * W), p(t1, R, s * W), p(t1, RING.rim, s * W), p(t0, RING.rim, s * W)], mix(mul(wall, i % 3 ? 1 : 0.86), haze, far), { glow: 0.95, bias: 1e5 * (i + 2) });
  }
}

// ---- the pictures --------------------------------------------------------------------------------------------------

const FARM = [[92, 104, 66], [112, 116, 74], [82, 98, 62], [126, 118, 78], [100, 112, 72]];

export const ART = {
  // on 17C at first light, seen from behind
  runway(g, w, h) {
    const horizon = h * 0.46, haze = [232, 204, 160];
    sky(g, w, h, [[0, '#11305e'], [0.5, '#5784b8'], [0.85, '#e7c39a'], [1, css(haze)]], horizon);
    sunAt(g, w * 0.79, horizon * 0.9, h, 0.8, '255,214,160');
    const shot = new Shot(g, w, h, { eye: [9, 8, 46], at: [2, 6.5, -1000], fov: 34, shift: [0, -0.04], sun: [0.7, 0.35, -0.6], light: [255, 226, 190], dark: [96, 112, 142] });
    ground(g, w, h, horizon, haze, [118, 124, 84]);
    fields(shot, haze, FARM, { size: 300, reach: 22, seed: 5 });
    runway(shot, { near: 36 });
    craft(shot, [0, 3, 0], pose(0, 0, 0), { gear: true });
    shot.paint();
    for (const [x, c] of [[-9, 'rgba(255,70,50,0.95)'], [9, 'rgba(60,255,120,0.95)']]) shot.lamp([x, 3, 13.5], c, h * 0.05);
  },

  // knife-edge over the fields, a trail behind it bending round
  aerobatics(g, w, h) {
    const shot = new Shot(g, w, h, { eye: [0, 1500, 120], at: [0, 1476, 0], fov: 32, up: [0.42, 0.9, 0], sun: [-0.7, 0.5, 0.5], light: [255, 242, 218], dark: [92, 118, 156] });
    g.save();
    g.translate(w / 2, h / 2); g.rotate(-25 * D2R); g.translate(-w, -h);
    sky(g, 2 * w, 2 * h, [[0, '#0f3a78'], [0.6, '#4f8fce'], [0.93, '#bcd8ea'], [1, '#dfe9e6']], h * 1.02);
    g.restore();
    fields(shot, [198, 214, 214], FARM, { size: 1100, reach: 26, seed: 8 });
    // the trail: a loop, fading back
    const path = (t) => [-96 + 122 * Math.sin(t * 2.2), 1412 + 74 * (1 - Math.cos(t * 2.2)), -200 * (1 - t) - 26];
    for (let i = 0; i < 90; i++) { const t = i / 90, a = shot.at(path(t)); if (a) glow(g, a[0], a[1], h * (0.04 + 0.05 * (1 - t)), `rgba(236,246,255,${0.06 + 0.14 * t})`); }
    const put = craft(shot, [14, 1478, 10], pose(52, 30, 74));
    plume(shot, put, 24, { strength: 0.9 });
    shot.paint();
  },

  // straight up out of the blue
  edge(g, w, h) {
    sky(g, w, h, [[0, '#02040a'], [1, '#050a18']]);
    stars(g, w, h * 0.7, 17, 90);
    earth(g, w, h, w * 0.42, h * 0.7, h * 4.2, { seed: 4 });
    const shot = new Shot(g, w, h, { eye: [0, 0, 92], at: [0, -4, 0], fov: 32, sun: [0.75, 0.55, 0.45] });
    const put = craft(shot, [10, 4, 0], pose(26, 58, 0));
    plume(shot, put, 70, { wide: 3.6, colour: [120, 178, 255] });
    shot.paint();
  },

  // the wheel ahead
  orbit(g, w, h) {
    sky(g, w, h, [[0, '#010308'], [1, '#04070f']]);
    stars(g, w, h, 29, 110);
    earth(g, w, h, w * 0.5, h * 0.86, h * 5, { seed: 9 });
    const shot = new Shot(g, w, h, { eye: [0, 0, 0], at: [0, 0, -100], fov: 34, shift: [0.05, -0.05], sun: [-0.55, 0.45, 0.62] });
    wheel(shot, [0, 1.5, -300], [0.42, 0.1, 1], [0.35, 1, 0], 0.0135);
    const near = new Shot(g, w, h, { eye: [0, 7, 74], at: [0, 0, 0], fov: 30, shift: [-0.24, 0.17], sun: [-0.55, 0.6, 0.5] });
    craft(near, [0, 0, 0], pose(16, 3, 8));
    near.paint();
  },

  // the hub's face, dead ahead
  port(g, w, h) {
    sky(g, w, h, [[0, '#010308'], [1, '#03060d']]);
    stars(g, w, h, 31, 60);
    const cx = w * 0.5, cy = h * 0.5, R = h * 0.62, c = chance(12);
    for (let k = 0; k < 6; k++) {   // the spokes, trusses
      const t = (k / 6) * 2 * Math.PI + 0.26, dx = Math.cos(t), dy = Math.sin(t), nx = -dy * h * 0.05, ny = dx * h * 0.05;
      g.strokeStyle = 'rgba(150,156,166,0.95)'; g.lineWidth = h / 90;
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * nx, cy + s * ny); g.lineTo(cx + dx * w + s * nx, cy + dy * w + s * ny); g.stroke(); }
      g.lineWidth = h / 170;
      for (let j = 0; j < 14; j++) { const a = R + j * h * 0.11, b = a + h * 0.11, s = j % 2 ? 1 : -1; g.beginPath(); g.moveTo(cx + dx * a + s * nx, cy + dy * a + s * ny); g.lineTo(cx + dx * b - s * nx, cy + dy * b - s * ny); g.stroke(); }
    }
    for (let i = 0; i < 9; i++) {   // the plated face, ring by ring, lit from the left
      const r0 = R * (0.3 + 0.7 * (i / 9)), r1 = R * (0.3 + 0.7 * ((i + 1) / 9)), n = 14 + 6 * i;
      for (let j = 0; j < n; j++) {
        const t0 = (j / n) * 2 * Math.PI, t1 = ((j + 1) / n) * 2 * Math.PI, v = 128 + 46 * c() - 34 * Math.cos((t0 + t1) / 2 - 0.4);
        g.fillStyle = c() > 0.965 ? 'rgb(178,142,62)' : css([v, v * 1.01, v * 1.04]);
        g.beginPath(); g.arc(cx, cy, r1 - h * 0.004, t0 + 0.006, t1 - 0.006); g.arc(cx, cy, r0, t1 - 0.006, t0 + 0.006, true); g.closePath(); g.fill();
      }
    }
    const disc = (r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(cx, cy, R * r, 0, 2 * Math.PI); g.fill(); };
    const teal = g.createLinearGradient(cx - R * 0.3, cy - R * 0.3, cx + R * 0.3, cy + R * 0.3);
    teal.addColorStop(0, '#8fd0dc'); teal.addColorStop(0.5, '#1f7f96'); teal.addColorStop(1, '#0f5468');
    disc(0.34, teal); disc(0.27, '#0d1218');
    for (let i = 0; i < 24; i++) { const t = (i / 24) * 2 * Math.PI; glow(g, cx + Math.cos(t) * R * 0.225, cy + Math.sin(t) * R * 0.225, h * 0.022, 'rgba(190,240,255,0.9)'); }
    disc(0.13, '#9aa2ac'); disc(0.095, '#e8ebef'); disc(0.06, '#343b46');
    g.strokeStyle = 'rgba(255,138,42,0.95)'; g.lineWidth = h / 34; g.beginPath(); g.moveTo(cx, cy - R * 0.13); g.lineTo(cx, cy - R * 0.25); g.stroke();
    g.strokeStyle = 'rgba(236,242,248,0.85)'; g.lineWidth = h / 150;   // the reticle over it
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.beginPath(); g.moveTo(cx + dx * R * 0.1, cy + dy * R * 0.1); g.lineTo(cx + dx * R * 0.62, cy + dy * R * 0.62); g.stroke(); }
    g.strokeStyle = 'rgba(111,224,138,0.95)'; g.lineWidth = h / 110; g.beginPath(); g.arc(cx, cy, R * 0.44, 0, 2 * Math.PI); g.stroke();
  },

  // down the band, the town climbing ahead
  approach(g, w, h) {
    sky(g, w, h, [[0, '#02040a'], [1, '#0a1626']]);
    stars(g, w, h, 41, 60);
    const shot = new Shot(g, w, h, { eye: [0, 330, 260], at: [0, 380, -1500], fov: 52, sun: [0.3, 0.8, 0.2], dark: [120, 134, 150] });
    inside(shot, { tones: [[74, 116, 74], [92, 126, 82], [150, 150, 146], [66, 104, 70], [128, 134, 138]], wall: [146, 152, 162], haze: [150, 190, 214], from: -0.01, to: 1.5, deck: [0.3, 0.55] });
    shot.paint();
    for (let i = 0; i < 12; i++) {   // the glide path, in the floor's own curve: down to a pad on the deck ahead
      const t = 0.05 + 0.036 * i, up = 20 + 190 * (1 - i / 11), r = RING.floor - up;
      shot.lamp([0, RING.floor - r * Math.cos(t), -r * Math.sin(t)], 'rgba(255,106,213,0.95)', h * (0.075 - 0.004 * i));
    }
    const near = new Shot(g, w, h, { eye: [0, 11, 66], at: [0, 0, 0], fov: 32, shift: [0, 0.08], sun: [0.4, 0.8, 0.4], dark: [110, 124, 146] });
    craft(near, [0, 0, 0], pose(0, 3, 0), { gear: true });
    near.paint();
  },

  // over the pad, the drive straight down
  hover(g, w, h) {
    sky(g, w, h, [[0, '#010308'], [1, '#04070e']]);
    stars(g, w, h * 0.5, 47, 70);
    const shot = new Shot(g, w, h, { eye: [34, 26, 60], at: [0, 8.5, 0], fov: 40, sun: [-0.6, 0.62, 0.5], dark: [64, 76, 100] });
    deckFloor(shot);
    const put = craft(shot, [0, 16, 0], pose(-28, 2, 0), { gear: true });
    shot.paint();
    plume(shot, put, 17, { way: [0, -1], from: (e) => [-1.5, -1.2, e.z * 1.6], wide: 1.5, strength: 1 });
    pool(shot, [0, 0.1, 0], 30);
  },

  // at rest on it, the great door behind
  deck(g, w, h) {
    sky(g, w, h, [[0, '#010308'], [1, '#04070e']]);
    stars(g, w, h * 0.4, 53, 50);
    const shot = new Shot(g, w, h, { eye: [-26, 9, 44], at: [4, 5, 0], fov: 40, sun: [-0.35, 0.6, 0.7], light: [255, 240, 214], dark: [70, 82, 106] });
    bulkhead(shot, -420);
    deckFloor(shot);
    craft(shot, [0, 3, 0], pose(148, 0, 0), { gear: true });
    shot.paint();
  },

  // the air alight under it, and streaming back
  entry(g, w, h) {
    sky(g, w, h, [[0, '#02030a'], [1, '#0b0818']]);
    stars(g, w, h * 0.6, 59, 80);
    earth(g, w, h, w * 0.6, h * 0.8, h * 4.4, { seed: 14, warm: 0.55 });
    const shot = new Shot(g, w, h, { eye: [8, -34, 66], at: [0, 1, 0], fov: 33, sun: [-0.5, 0.7, 0.3], light: [255, 226, 200], dark: [120, 96, 120] });
    const at = [9, 2, 0], stand = pose(74, 34, 0), way = unit([-1, 0.34, -0.1]), c = chance(77);   // the way the air goes past it
    const puff = (d, off, size, colour) => { const p = shot.at(add(at, add(mul(way, d), off))); if (p) glow(g, p[0], p[1], size * h, colour); };
    for (let i = 0; i < 150; i++) {   // the wake: many soft lights, from all along the belly, wide and red far back
      const t = (i / 150) ** 1.3, col = mix([255, 214, 170], [226, 58, 50], Math.min(1, t * 1.6)), wide = 2 + 5 * t;
      puff(2 + 112 * t, add(mul(stand.fwd, (c() - 0.5) * 30 * (1 - t) ** 2), [0, (c() - 0.5) * wide, (c() - 0.5) * wide]), 0.13 + 0.17 * t, css(col, 0.15 * (1 - t) ** 0.8));
    }
    for (let i = 0; i < 40; i++) puff(-1.5, add(mul(stand.fwd, -16 + 0.8 * i), mul(stand.up, -3.4)), 0.17, 'rgba(255,122,70,0.13)');   // the shock, along the belly
    craft(shot, at, stand, { heat: 1, belly: [120, 58, 44] });
    shot.paint();
    for (let i = 0; i < 40; i++) puff(-1.8, add(mul(stand.fwd, -14 + 0.75 * i), mul(stand.up, -2.6)), 0.07, 'rgba(255,206,160,0.13)');
    puff(-1, mul(stand.fwd, 15), 0.16, 'rgba(255,232,206,0.8)');
  },

  // down the gates
  final(g, w, h) {
    const horizon = h * 0.4, haze = [244, 208, 160];
    sky(g, w, h, [[0, '#0f2a52'], [0.45, '#3f6fa6'], [0.8, '#d9b58c'], [1, css(haze)]], horizon);
    sunAt(g, w * 0.84, horizon * 0.66, h, 0.85, '255,206,140');
    const slope = 5.5 * D2R, over = (z) => 18 + z * Math.tan(slope), Z = 3300;
    const shot = new Shot(g, w, h, { eye: [-26, over(Z) + 26, Z], at: [-26, over(Z) + 26, -4000], fov: 40, shift: [0, -0.1], sun: [0.8, 0.4, -0.4], light: [255, 220, 176], dark: [98, 110, 136] });
    ground(g, w, h, horizon, haze, [120, 122, 84]);
    fields(shot, haze, FARM, { size: 700, reach: 24, seed: 6 });
    runway(shot, { near: 0, half: 40, lights: 'rgba(255,240,200,0.95)' });
    [500, 1000, 1500, 2000, 2450, 2800, 3060].forEach((z, i, all) => {   // the gates, down the glide path
      const a = [[-60, -30], [60, -30], [60, 30], [-60, 30]].map(([x, dy]) => [x, over(z) + dy, z]), k = i / (all.length - 1);
      for (let j = 0; j < 4; j++) shot.line(a[j], a[(j + 1) % 4], `rgba(255,106,213,${0.6 + 0.4 * k})`, (h / 150) * (0.8 + 1.5 * k));
    });
    const near = new Shot(g, w, h, { eye: [0, 13, 74], at: [0, 0, 0], fov: 32, shift: [0.06, 0.19], sun: [0.85, 0.35, 0.15], light: [255, 222, 178], dark: [104, 116, 142] });
    const put = craft(near, [0, 0, 0], pose(-3, 4, 0), { gear: true });
    near.paint();
    plume(near, put, 9, { strength: 0.35 });
  },
};

// The deck round a pad: dark plating, the pad's disc and ring, its number, its lamps, the lead-in line.
function deckFloor(shot) {
  const { g } = shot, R = RING.deck.padRadius, c = chance(71);
  const ring = (r, fill, a0 = 0, a1 = 2 * Math.PI, r1 = 0) => {
    const pts = [], n = 48;
    for (let i = 0; i <= n; i++) { const t = a0 + ((a1 - a0) * i) / n; pts.push([Math.cos(t) * r, 0.02, Math.sin(t) * r]); }
    if (r1) for (let i = n; i >= 0; i--) { const t = a0 + ((a1 - a0) * i) / n; pts.push([Math.cos(t) * r1, 0.02, Math.sin(t) * r1]); }
    const p = pts.map((q) => shot.at(q));
    if (p.some((q) => !q)) return;
    g.fillStyle = fill; g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); g.fill();
  };
  for (let z = -420; z < 40; z += 20) for (let x = -200; x < 200; x += 20) {
    const p = [[x, 0, z], [x + 20, 0, z], [x + 20, 0, z + 20], [x, 0, z + 20]].map((q) => shot.at(q));
    if (p.some((q) => !q)) continue;
    const v = 34 + 12 * c() + 20 * clamp(-z / 420, 0, 1);
    g.fillStyle = g.strokeStyle = css([v, v * 1.05, v * 1.18]); g.lineWidth = 0.7;
    g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); g.fill(); g.stroke();
  }
  for (let z = -400; z < -R - 4; z += 16) shot.line([0, 0.02, z], [0, 0.02, z + 9], 'rgba(230,232,236,0.75)', shot.h / 150);
  ring(R, 'rgb(48,56,70)'); ring(R, 'rgba(236,238,242,0.92)', 0, 2 * Math.PI, R - 1.4);
  ring(9, 'rgba(232,182,72,0.95)', 0, 2 * Math.PI, 8);
  shot.line([-R + 6, 0.02, 0], [R - 6, 0.02, 0], 'rgba(236,238,242,0.7)', shot.h / 130);
  shot.line([0, 0.02, -R + 6], [0, 0.02, R - 6], 'rgba(236,238,242,0.7)', shot.h / 130);
  for (let i = 0; i < 16; i++) { const t = (i / 16) * 2 * Math.PI; shot.lamp([Math.cos(t) * (R + 1.5), 0.3, Math.sin(t) * (R + 1.5)], 'rgba(120,255,160,0.95)', shot.h * 0.035); }
}

function bulkhead(shot, z) {   // the sector's end: a wall of plates 300 m tall, its door lit round the edge
  const c = chance(83);
  for (let x = -500; x < 500; x += 50) for (let y = 0; y < 300; y += 25) {
    const door = Math.abs(x + 25) < 280 && y < 210, v = door ? 104 : 78 + 34 * c();
    shot.face([[x, y, z], [x + 50, y, z], [x + 50, y + 25, z], [x, y + 25, z]], c() > 0.97 && !door ? [150, 118, 54] : [v, v * 1.02, v * 1.06], { n: [0, 0, 1], glow: 0.25 });
  }
  shot.paint();
  for (let y = 0; y <= 210; y += 14) for (const x of [-280, 280]) shot.lamp([x, y, z + 1], 'rgba(255,232,190,0.9)', shot.h * 0.02);
  for (let x = -280; x <= 280; x += 14) shot.lamp([x, 210, z + 1], 'rgba(255,232,190,0.9)', shot.h * 0.02);
}

function pool(shot, at, r) {   // the light the jets throw on the pad
  const p = shot.at(at), q = shot.at(add(at, [r, 0, 0]));
  if (p && q) { shot.g.save(); shot.g.translate(p[0], p[1]); shot.g.scale(1, 0.36); glow(shot.g, 0, 0, Math.abs(q[0] - p[0]), 'rgba(150,200,255,0.55)'); shot.g.restore(); }
}

// The craft as the hands have it, for the page of sticks and throttles: seen from behind over a level horizon, nosed up,
// banked and turned as far as the stick asks, its plume as long as the throttle is open, its wheels down with the gear and
// red with the brakes on. hands: input.js's.
export function drawHands(g, w, h, hands) {
  const horizon = h * 0.52 + hands.pitch * h * 0.12;
  g.save();
  g.clearRect(0, 0, w, h);
  g.beginPath(); g.rect(0, 0, w, h); g.clip();
  sky(g, w, h, [[0, '#0d2748'], [0.7, '#33628f'], [1, '#9dbdd0']], horizon);
  ground(g, w, h, horizon, [150, 172, 176], [62, 74, 58]);
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = h / 220;
  g.beginPath(); g.moveTo(0, horizon); g.lineTo(w, horizon); g.stroke();
  const shot = new Shot(g, w, h, { eye: [0, 9, 58], at: [0, 1, 0], fov: 33, sun: [-0.5, 0.75, 0.45], dark: [92, 108, 134] });
  const put = craft(shot, [0, 0, 0], pose(hands.yaw * 26, hands.pitch * 32, hands.roll * 58), { gear: hands.gear });
  if (hands.throttle > 0.01) plume(shot, put, 4 + 30 * hands.throttle, { strength: 0.35 + 0.65 * hands.throttle, wide: 1 + 0.5 * hands.throttle });
  shot.paint();
  if (hands.gear && hands.brake > 0.02) for (const [x, z] of [[-3, -3.5], [-3, 3.5]]) shot.lamp(put(x, -2.7, z), `rgba(255,70,50,${0.4 + 0.6 * hands.brake})`, h * 0.09);
  g.restore();
}

// Where across each picture the thing it is of stands, 0 to 1: a card narrower than WIDE shows the part round it.
const FOCUS = { runway: 0.34, aerobatics: 0.58, edge: 0.58, orbit: 0.45, port: 0.5, approach: 0.5, hover: 0.5, deck: 0.5, entry: 0.58, final: 0.55 };
const WIDE = 15 / 7;

// Draws a card's picture to fill its canvas, w by h pixels. Tells whether there was one of that name.
export function drawArt(name, g, w, h) {
  const art = ART[name];
  if (!art) return false;
  const full = Math.max(w, h * WIDE), left = clamp(FOCUS[name] * full - w / 2, 0, full - w);
  g.save();
  g.clearRect(0, 0, w, h);
  g.beginPath(); g.rect(0, 0, w, h); g.clip();
  g.translate(-left, 0);
  art(g, full, h);
  g.restore();
  return true;
}
