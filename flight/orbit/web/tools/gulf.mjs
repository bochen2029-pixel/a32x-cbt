// Pictures and films of the Gulf (src/sea.js): the built page at its start point, flown on by the core for so many seconds, seen from wherever
// one likes, still by still or thirty a second. Drawn in software, so keep it small. Playwright and its Chromium must be installed. MIT.
//
//   node tools/gulf.mjs --out <folder> [--page <index.html>] [--only a,b] [--q medium] [--w 960] [--h 540] [--par 2] [--list]
//   node tools/gulf.mjs --out <folder> --film <shot> [--secs 4] [--fps 15]      frames <shot>-0000.png on, for ffmpeg
//
// A shot is { at: seconds after the start point's own moment, look: [round, up, m off] for the chase view, or eye: how to place it (below), do: a line run in
// the page first; stage: a craft put where no flight has brought it, for its picture (below); run: the last so many seconds with the page's sea at work, for
// spray and foam to have come about }. eye: { from: [m east, north and up of the platform, or of the craft where of: 'craft'; along, aside and up where of: 'rig'], to: the same, of }. MIT.

import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const opt = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const page0 = resolve(opt('page', join(here, '..', '..', 'build-web', 'index.html'))), out = resolve(opt('out', 'gulf'));
const q = opt('q', 'medium'), W = Number(opt('w', 960)), H = Number(opt('h', 540)), par = Number(opt('par', 2)), only = opt('only', '') ? opt('only', '').split(',') : null, extra = opt('extra', '');
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

const wave = (left) => ({ do: `o.ctx.sea.letGo(o.ctx, ${left + 60}); o.core.sas(0)`, at: 60 }), AM = '&date=2026-11-12T10:20Z';   // let go a minute sooner, for it to have risen
export const SHOTS = {
  start: { at: 0 },
  'start-5': { at: 5 },
  side: { at: 2, look: [1.5, 0.06, 45] },
  front: { at: 2, look: [2.7, 0.1, 50] },
  above: { at: 2, look: [0.4, 0.9, 120] },
  cockpit: { at: 3, view: 'cockpit' },
  low: { at: 2, eye: { of: 'craft', from: [-60, 40, -44], to: [120, -120, -40] } },
  still: { at: 2, eye: { of: 'craft', from: [300, 200, -46], to: [0, 0, -10] } },
  high: { at: 2, do: 'high(600)', look: [0.3, 0.25, 70] },
  higher: { at: 2, do: 'high(2500)', look: [0.3, 0.35, 70] },
  highest: { at: 2, do: 'high(4200)', look: [0.3, 0.35, 70] },
  // the platform
  rig: { at: 0, eye: { from: [-150, 210, 46], to: [-10, 10, 44] } },
  'rig-sea': { at: 0, eye: { from: [170, -140, 12], to: [0, 0, 40] } },
  'rig-deck': { at: 0, eye: { of: 'rig', from: [-22, 21, 43.5], to: [-75, -14, 38] } },
  'rig-house': { at: 0, eye: { of: 'rig', from: [-72, 24, 44], to: [-10, -4, 46] } },
  'rig-under': { at: 0, eye: { of: 'rig', from: [70, 5, 9], to: [-60, -3, 16] } },
  'rig-air': { at: 0, eye: { of: 'rig', from: [-150, 120, 130], to: [-10, 0, 35] } },
  'rig-far': { at: 0, eye: { from: [900, 1200, 60], to: [0, 0, 40], fov: 25 } },
  'rig-am': { at: 0, query: AM, eye: { from: [-190, 90, 30], to: [0, 0, 44] } },
  'rig-dusk': { at: 0, query: '&date=2026-11-12T20:05Z', eye: { from: [-170, 190, 40], to: [-5, 5, 46] } },
  // the great wave, from where the platform's deck is to be: so many seconds before it is there; by the evening's light and by the morning's
  'wave-far': { ...wave(200), eye: { from: [0, 0, 36], to: [643, -766, 34], fov: 40 } },
  'wave-60': { ...wave(60), eye: { from: [0, 0, 36], to: [643, -766, 60] } },
  'wave-15': { ...wave(15), eye: { from: [0, 0, 36], to: [643, -766, 160] } },
  'wave-60-am': { ...wave(60), query: AM, eye: { from: [0, 0, 36], to: [643, -766, 60] } },
  'wave-15-am': { ...wave(15), query: AM, eye: { from: [0, 0, 36], to: [643, -766, 160] } },
  'wave-face': { ...wave(8), query: AM, eye: { from: [-120, -100, 60], to: [400, -300, 60] } },
  'wave-along': { ...wave(6), query: AM, eye: { from: [900, 760, 150], to: [100, -500, 60] } },
  'wave-over': { ...wave(3), eye: { from: [60, -60, 190], to: [-400, 600, 0] } },
  'rig-wave-20': { ...wave(20), query: AM, eye: { of: 'rig', from: [-20, 25, 44], to: [-200, -20, 62] } },
  'rig-wave-8': { ...wave(8), query: AM, eye: { of: 'rig', from: [60, 190, 60], to: [-100, -20, 55] } },
  'rig-wave-down': { ...wave(21), query: AM, eye: { of: 'rig', from: [-130, 150, 14], to: [-30, 0, 14] } },
  'rig-gone': { do: 'o.ctx.sea.letGo(o.ctx, 34); o.core.sas(0)', at: 60, eye: { of: 'rig', from: [-160, 130, 40], to: [0, 0, 14] } },
  'wave-high': { ...wave(60), eye: { from: [-2500, -500, 1200], to: [1500, -2200, 0] } },
};

Object.assign(SHOTS, {
  // the craft and the water: staged = { at: m east and north of the platform; up: m over the still sea; course, nose, bank: deg; fast: m/s; mach; lever; swivel: deg }
  shadow: { run: 1, query: AM, stage: { at: [-3000, -3000], up: 24, course: 340, bank: 12, fast: 150, mach: 0.44, lever: 0.3 }, eye: { of: 'craft', from: [46, -22, 15], to: [-46, 24, -17] } },
  hover: { run: 5, query: AM, stage: { at: [-3000, -3000], up: 13, course: 250, nose: 3, lever: 0.62, swivel: 90 }, eye: { of: 'craft', from: [40, 34, -4], to: [0, 0, -6] } },
  'hover-high': { run: 5, query: AM, stage: { at: [-3000, -3000], up: 13, course: 250, nose: 3, lever: 0.62, swivel: 90 }, eye: { of: 'craft', from: [30, -48, 40], to: [0, 0, -10] } },
  standing: { run: 5, query: AM, stage: { at: [-3000, -3000], up: 34, course: 250, nose: 88, lever: 0.6 }, eye: { of: 'craft', from: [58, 44, -24], to: [0, 0, -12] } },
  mach: { run: 7, query: AM, stage: { at: [-3000, -3000], up: 30, course: 320, nose: 3, fast: 347, mach: 1.02, lever: 1 }, eye: { of: 'craft', from: [120, -160, 26], to: [-10, 20, -6] } },
  'mach-side': { run: 7, query: AM, stage: { at: [-3000, -3000], up: 30, course: 320, nose: 3, fast: 347, mach: 1.02, lever: 1 }, eye: { of: 'craft', from: [310, 60, 4], to: [90, -150, -16] } },
  'mach-after': { run: 7, stage: { at: [-3000, -3000], up: 30, course: 320, nose: 3, fast: 347, mach: 1.02, lever: 1 }, eye: { of: 'craft', from: [520, -640, -6], to: [0, 0, 6] } },
  'wave-crest': { ...wave(12), run: 3, query: AM, eye: { of: 'rig', from: [-250, 60, 120], to: [-700, -60, 104] } },
  'wave-crest-pm': { ...wave(12), run: 3, eye: { of: 'rig', from: [-250, 60, 120], to: [-700, -60, 104] } },
  'wave-crest-side': { ...wave(12), run: 3, query: AM, eye: { of: 'rig', from: [-560, 420, 128], to: [-640, -100, 100] } },
  'wave-specks': { ...wave(6), query: AM, eye: { of: 'rig', from: [150, 210, 80], to: [-150, 90, 60], fov: 30 } },
  // the supply ship: beside the platform, and going up the great wave
  ship: { run: 2, at: 6, query: AM, eye: { of: 'rig', from: [-96, -128, 17], to: [0, -52, 14] } },
  'ship-near': { run: 2, at: 6, query: AM, eye: { of: 'rig', from: [-52, -96, 13], to: [0, -66, 9] } },
  'ship-aft': { run: 2, at: 6, query: AM, eye: { of: 'rig', from: [66, -92, 16], to: [-8, -62, 10] } },
  'ship-meets': { do: 'o.core.m._oc_guard(1); o.ctx.sea.letGo(o.ctx, 180); o.core.sas(0)', at: 159.5, run: 4, query: AM, eye: { of: 'ship', from: [34, -96, 4], to: [-4, 0, 16] } },
  'ship-crest': { do: 'o.core.m._oc_guard(1); o.ctx.sea.letGo(o.ctx, 180); o.core.sas(0)', at: 161.5, run: 4, query: AM, eye: { of: 'ship', from: [70, -62, -4], to: [-6, 0, 12] } },
  'ship-over': { do: 'o.core.m._oc_guard(1); o.ctx.sea.letGo(o.ctx, 180); o.core.sas(0)', at: 159.5, run: 4, eye: { of: 'ship', from: [60, 150, 40], to: [-20, 0, 14] } },
  'ship-deck': { do: 'o.core.m._oc_guard(1); o.ctx.sea.letGo(o.ctx, 180); o.core.sas(0)', at: 156, run: 4, query: AM, eye: { of: 'rig', from: [-30, -22, 43], to: [-900, -66, 56], fov: 34 } },
  // the shore, sixty kilometres on: from the sea, from over it, from the air
  'shore-sea': { run: 1, query: AM, stage: { at: [-36500, 43500], up: 90, course: 320, fast: 150, mach: 0.44, lever: 0.3, nose: 3 }, eye: { of: 'rig', from: [56200, 60, 70], to: [60200, -200, 10] } },
  'shore-air': { run: 1, query: AM, stage: { at: [-36500, 43500], up: 900, course: 320, fast: 150, mach: 0.44, lever: 0.3, nose: 3 }, eye: { of: 'rig', from: [56500, 1500, 1100], to: [60300, -600, 0] } },
  'shore-high': { run: 1, query: AM, stage: { at: [-36500, 43500], up: 900, course: 320, fast: 150, mach: 0.44, lever: 0.3, nose: 3 }, eye: { of: 'rig', from: [52000, 6000, 4800], to: [62000, -1500, 0] } },
  // the nine: at their work, and running to a craft that stands there
  nine: { at: 6, query: AM, eye: { of: 'rig', from: [-31, 17, 42.6], to: [-20, 4, 41] } },
  'nine-run': { run: 7, query: AM, stage: { at: [29.57, -35.24], up: 42.9, course: 140, gear: 1, lever: 0.05, deck: 0 }, eye: { of: 'rig', from: [-36, 19, 42.4], to: [-46, 2, 41.4] } },
  'nine-board': { run: 13, query: AM, stage: { at: [29.57, -35.24], up: 42.9, course: 140, gear: 1, lever: 0.05, deck: 0 }, eye: { of: 'rig', from: [-49, 13, 41.7], to: [-55.5, 2.5, 41.6] } },
  'nine-air': { run: 6, query: AM, stage: { at: [29.57, -35.24], up: 42.9, course: 140, gear: 1, lever: 0.05, deck: 0 }, eye: { of: 'rig', from: [-20, 62, 66], to: [-42, 0, 40] } },
  'boat-falls': { do: 'o.core.m._oc_guard(1); o.ctx.sea.letGo(o.ctx, 60); o.core.sas(0)', at: 46.6, run: 2, query: AM, eye: { of: 'rig', from: [34, 66, 30], to: [-8, 34, 26] } },
  'boat-rides': { do: 'o.core.m._oc_guard(1); o.ctx.sea.letGo(o.ctx, 60); o.core.sas(0)', at: 57, run: 5, query: AM, eye: { of: 'boat', from: [7, 21, 3], to: [-7, -8, 5] } },
  'boat-over': { do: 'o.core.m._oc_guard(1); o.ctx.sea.letGo(o.ctx, 60); o.core.sas(0)', at: 66, run: 5, query: AM, eye: { of: 'boat', from: [-22, 15, 2.5], to: [10, -4, 5] } },
  'rig-hit': { ...wave(6), run: 3, query: AM, eye: { of: 'rig', from: [150, 210, 80], to: [-50, -10, 45] } },
});

export const HELPER = `(cfg) => {
  const o = window.orbitSketch, c = o.core, RE = 6371000;
  if (!o.gulf) {
    Object.defineProperty(o.state, 'debt', { get: () => 0, set: () => {}, configurable: true });   // the flight stands still but for what is asked of it
    for (const id of ['hud', 'status', 'tour-caption', 'help', 'say', 'buttons']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; }
    const e = document.createElement('style'); o.renderer.domElement.classList.add('gulf-view'); e.textContent = 'body *:not(.gulf-view) { visibility: hidden !important; } .gulf-view { visibility: visible !important; }'; document.head.append(e);
    const D = Math.PI / 180, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const axes = (la, lo) => { la *= D; lo *= D; const up = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)], east = [-Math.sin(lo), Math.cos(lo), 0]; return { up, east, north: [up[1] * east[2] - up[2] * east[1], up[2] * east[0] - up[0] * east[2], up[0] * east[1] - up[1] * east[0]] }; };
    const site = axes(32.91569901, -97.02600098), gulf = axes(28.79, -94.53), toSite = (v) => [dot(v, site.east), dot(v, site.north), dot(v, site.up)];
    // a place so many m east and north of the platform, and up, or of the craft along the level there, site frame
    // of: 'rig': so many m along the way to the shore from the platform's middle, to the right of that, and up
    const place = (p, of) => {
      if (of === 'boat') { const b = o.ctx.sea.afloat; if (b) p = [p[0] + b.p[0], p[1] + b.p[2], p[2] + b.p[1]]; of = 'rig'; }   // so many m from the lifeboat, once it is on the water
      if (of === 'ship') { const h = c.ship; p = [p[0] + h.along, p[1] + h.aside, p[2] + h.up]; of = 'rig'; }
      if (of === 'rig') { const w = 320 * D; p = [p[0] * Math.sin(w) + p[1] * Math.cos(w), p[0] * Math.cos(w) - p[1] * Math.sin(w), p[2]]; }
      const s = c.s, craft = [s.siteE, s.siteN, s.siteU];
      if (of === 'craft') { const e0 = [0, 1, 2].map((i) => site.east[i] * craft[0] + site.north[i] * craft[1] + site.up[i] * (craft[2] + RE)), r = Math.hypot(...e0), lat = Math.asin(e0[2] / r) / D, lon = Math.atan2(e0[1], e0[0]) / D, a = axes(lat, lon);
        return craft.map((v, i) => v + p[0] * toSite(a.east)[i] + p[1] * toSite(a.north)[i] + p[2] * toSite(a.up)[i]); }
      const h = Math.sqrt(RE * RE - p[0] * p[0] - p[1] * p[1]), n = [0, 1, 2].map((i) => (gulf.up[i] * h + gulf.east[i] * p[0] + gulf.north[i] * p[1]) / RE), at = toSite(n.map((v) => v * (RE + p[2])));
      return [at[0], at[1], at[2] - RE];
    };
    const upAt = (p) => { const e = [p[0], p[1], p[2] + RE], n = Math.hypot(...e); return e.map((v) => v / n); };
    o.gulf = { place, upAt, eye: null,
      high(h) { const read = c.read.bind(c); c.read = () => { const s = read(), u = upAt([s.siteE, s.siteN, s.siteU]), by = h - s.alt; Object.assign(s, { siteE: s.siteE + u[0] * by, siteN: s.siteN + u[1] * by, siteU: s.siteU + u[2] * by, alt: h }); return s; }; c.read(); } };
    // A craft put where no flight has brought it: its place, its way and what its drive does; the core goes on underneath it for the time and the sea.
    o.gulf.stage = (q) => {
      const read = c.read.bind(c), t0 = c.s.t, way = (q.course || 0) * D, nose = (q.nose || 0) * D, bank = (q.bank || 0) * D;
      const mul = (a, k) => a.map((v) => v * k), plus = (a, b) => a.map((v, i) => v + b[i]), x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      c.read = () => {
        const s = read(), go = (q.fast || 0) * (s.t - t0), at = [q.at[0] + Math.sin(way) * go, q.at[1] + Math.cos(way) * go], P = place([...at, q.up]), up = upAt(P);
        let on = plus(place([at[0] + Math.sin(way), at[1] + Math.cos(way), q.up]), mul(P, -1));
        on = plus(on, mul(up, -dot(on, up))); on = mul(on, 1 / Math.hypot(...on));
        const f = plus(mul(on, Math.cos(nose)), mul(up, Math.sin(nose))), r0 = x(on, up), d0 = x(f, r0), r = plus(mul(r0, Math.cos(bank)), mul(d0, Math.sin(bank))), d = x(f, r);
        const m = [[f[0], r[0], d[0]], [f[1], r[1], d[1]], [f[2], r[2], d[2]]], w = Math.sqrt(Math.max(0, 1 + m[0][0] + m[1][1] + m[2][2])) / 2;
        let v = [w, 0, 0, 0];
        if (w > 1e-3) v = [w, (m[2][1] - m[1][2]) / (4 * w), (m[0][2] - m[2][0]) / (4 * w), (m[1][0] - m[0][1]) / (4 * w)];
        else { const i = [0, 1, 2].reduce((a, b) => (m[b][b] > m[a][a] ? b : a), 0), j = (i + 1) % 3, k = (i + 2) % 3, n = Math.sqrt(Math.max(1e-9, 1 + m[i][i] - m[j][j] - m[k][k])) * 2; v = [(m[k][j] - m[j][k]) / n, 0, 0, 0]; v[1 + i] = n / 4; v[1 + j] = (m[j][i] + m[i][j]) / n; v[1 + k] = (m[k][i] + m[i][k]) / n; }
        Object.assign(s, { siteE: P[0], siteN: P[1], siteU: P[2], qw: v[0], qx: v[1], qy: v[2], qz: v[3], alt: q.up, vs: 0, tas: q.fast || 0, mach: q.mach || 0, qbar: 0.6 * (q.fast || 0) ** 2, alpha: 3, beta: 0, throttle: q.lever || 0, g: 1, crashed: 0, onGround: 0, gear: q.gear ? 1 : 0 });
        c.sea.near = 1; c.sea.over = q.up - o.ctx.sea.waterUnder(o.ctx, P);
        if (c.deck) c.deck.nozzle = q.swivel || 0;
        if (q.deck !== undefined) {   // it stands on the landing deck, the nine on their way to it since so many seconds (rig.cpp's own sum, for a craft in the deck's middle with its nose to the sea)
          const on = s.t - t0 + q.deck;
          s.onGround = 1; s.vs = 0;
          Object.assign(c.rig, { along: 0, aside: 0, above: 0, onDeck: 1, coming: on, aboard: Math.max(0, Math.min(9, Math.floor((on - 0.6 - 37.2 / 5.2) / 1.4))), boat: 0, went: 0, home: 0, gone: 0 });
          if (c.rig.aboard === 9) c.rig.coming = 0;
        }
        return s;
      };
      c.read();
    };
    // Some seconds with the page's sea at work and nothing drawn: what lies on the water and what is in the air over it come about in time.
    o.gulf.run = (secs, eye, hz = 12) => {
      const turned = (v, s) => { const u = [s.qx, s.qy, s.qz], w = s.qw, t = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]].map((a) => 2 * a); return [v[0] + w * t[0] + u[1] * t[2] - u[2] * t[1], v[1] + w * t[1] + u[2] * t[0] - u[0] * t[2], v[2] + w * t[2] + u[0] * t[1] - u[1] * t[0]]; };
      for (let i = 0, n = Math.round(secs * hz); i < n; i++) {
        const s = c.step(Math.max(1, Math.round(50 / hz))), P = [s.siteE, s.siteN, s.siteU], up = upAt(P);
        const cam = eye ? place(eye.from, eye.of) : P.map((v, j) => v - 50 * turned([1, 0, 0], s)[j] + 10 * up[j]);
        Object.assign(o.ctx, { P, up, cam, alt: Math.hypot(cam[0], cam[1], cam[2] + RE) - RE, axes: { fwd: turned([1, 0, 0], s), right: turned([0, 1, 0], s), down: turned([0, 0, 1], s) } });
        const to = eye ? place(eye.to, eye.of) : P, d = to.map((v, j) => v - cam[j]);
        o.ctx.camera.up.set(up[0], up[2], -up[1]); o.ctx.camera.lookAt(d[0], d[2], -d[1]); o.ctx.camera.updateMatrixWorld();
        o.ctx.sea.update(o.ctx);
      }
    };
    // the last word on where the eye is
    const f = o.features || null, sea = o.ctx.sea;
    if (sea) { const was = sea.pose.bind(sea); sea.pose = (ctx, base, a) => { const g = o.gulf.eye; if (!g) return was(ctx, base, a); const eye = place(g.from, g.of), target = place(g.to, g.of); return { eye, target, up: upAt(eye), ...(g.fov ? { fov: g.fov } : {}) }; }; }
  }
  if (cfg.do) new Function('high', 'o', 'c', 'gulf', cfg.do)((h) => o.gulf.high(h), o, c, o.gulf);
  if (cfg.stage) o.gulf.stage(cfg.stage);
  const run = Math.min(cfg.run || 0, cfg.stage ? 99 : cfg.step || 0), alone = (cfg.step || 0) - (cfg.stage ? 0 : run);
  if (alone > 0) c.step(Math.round(alone * 50)); else c.read();
  if (run > 0) o.gulf.run(run, cfg.eye);
  o.gulf.eye = cfg.eye || null;
  o.state.view = Math.max(0, o.ctx.VIEWS.indexOf(cfg.view || 'chase'));
  o.state.heading = null; o.state.cut = true;
  const L = cfg.look || [0, 0.13, 58];
  Object.assign(o.ctx.input.look, { az: L[0], el: L[1], dist: L[2] });
}`;
const settle = '(n) => new Promise((done) => { let left = n; const tick = () => { if (--left > 0) requestAnimationFrame(tick); else { const gl = window.orbitSketch.renderer.getContext(), px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); done(true); } }; requestAnimationFrame(tick); })';

async function open(browser, cfg) {
  const p = await browser.newPage({ viewport: { width: W, height: H } }), errs = [];
  p.on('pageerror', (e) => errs.push((e.stack || e.message).split('\n').slice(0, 4).join(' < ')));
  p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall/.test(m.text())) errs.push(m.text().slice(0, 2500)); });
  await p.goto(`${pathToFileURL(page0).href}?q=${cfg.q || q}&res=fixed&scene=${cfg.scene || 'gulf'}&guard=off${cfg.query || ''}${extra}`, { timeout: 180000 });
  await p.waitForFunction(() => window.orbitSketch || /^Failed/.test((document.querySelector('#status') || {}).textContent || ''), null, { timeout: 180000 });
  const st = await p.$eval('#status', (e) => e.textContent);
  if (/^Failed/.test(st)) throw new Error(st);
  return { p, errs };
}

async function main() {
  if (process.argv.includes('--list')) { for (const [n, c] of Object.entries(SHOTS)) console.log(n.padEnd(14), JSON.stringify(c)); return; }
  let chromium;
  try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ARGS }), t0 = Date.now(), film = opt('film', '');
  if (film) {
    const cfg = SHOTS[film], fps = Number(opt('fps', 15)), n = Math.round(Number(opt('secs', 4)) * fps);
    const part = async (k) => {   // so many pages, each a share of the frames
      const { p, errs } = await open(browser, cfg);
      for (let i = k, first = true; i < n; i += par, first = false) {
        const along = cfg.eye2 ? { eye: { ...cfg.eye, from: cfg.eye.from.map((v, j) => v + (cfg.eye2.from[j] - v) * (i / (n - 1))), to: cfg.eye.to.map((v, j) => v + (cfg.eye2.to[j] - v) * (i / (n - 1))) } } : {};
        await p.evaluate(`(${HELPER})(${JSON.stringify({ ...cfg, ...along, do: first ? cfg.do : '', step: first ? (cfg.at || 0) + i / fps : par / fps })})`);
        await p.evaluate(`(${settle})(${first ? 4 : 2})`);
        writeFileSync(join(out, `${film}-${String(i).padStart(4, '0')}.png`), await p.screenshot({ timeout: 120000 }));
      }
      if (errs.length) console.log(`  ! ${[...new Set(errs)].slice(0, 3).join(' | ')}`);
    };
    await Promise.all(Array.from({ length: par }, (_, k) => part(k)));
    console.log(`${n} frames, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  } else {
    const queue = Object.keys(SHOTS).filter((n) => !only || only.some((x) => (x.endsWith('*') ? n.startsWith(x.slice(0, -1)) : x === n)));
    await Promise.all(Array.from({ length: Math.min(par, queue.length) }, async () => {
      for (let name; (name = queue.shift());) {
        const t = Date.now();
        try {
          const { p, errs } = await open(browser, SHOTS[name]);
          await p.evaluate(`(${HELPER})(${JSON.stringify({ ...SHOTS[name], step: SHOTS[name].at || 0 })})`);
          await p.evaluate(`(${settle})(4)`);
          writeFileSync(join(out, `${name}.png`), await p.screenshot({ timeout: 120000 }));
          console.log(`${name} ${((Date.now() - t) / 1000).toFixed(1)} s${errs.length ? `  ! ${[...new Set(errs)].slice(0, 3).join(' | ')}` : ''}`);
          await p.close();
        } catch (e) { console.log(`${name} FAILED ${e.message.slice(0, 900)}`); }
      }
    }));
  }
  await browser.close();
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) main();
