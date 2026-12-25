// The spaceplane built: craft-shape.js's numbers made into surfaces with craft-mesh.js. The skin is cut along its
// real seams, so the doors, the elevons, the rudders and the windows are openings with depth behind them; the
// wells, the legs and wheels, the ducts and their petals, the cockpit with its panel and its crew are all there
// to be seen into. Two buffers come out: the craft, everything opaque, each corner with its bone, one draw call;
// and the glass. No three.js here, so the tests can measure it. MIT.

import {
  Shape, add3, ball, box, cut, draw, grid, heightfield, lathe, lerp, look, mul3, panel, plate, rim, rod, skin, smooth, stitch, unit3, well,
} from './craft-mesh.js';
import {
  BELL, BONE, DOORS, DUCT, ENGINES, FIN, GEAR, GROUND, HINGE, LAMPS, PROBE, SPAN, STICK, TAIL, edgeAt, finAt, finLeading, finTrailing, fuselageWidth, halfSpan,
  innerSpan, inset, lowY, navLights, thrusters, topY, trailing,
} from './craft-shape.js';

// The zones the paint knows (craft-skin.js): what pattern, if any, a corner's surface is given.
export const ZONE = { plain: 0, skin: 1, tiles: 2, carbon: 3, fin: 4, nozzle: 5, rubber: 6, well: 7, screen: 8, cabin: 9 };
// Which of the craft's glows lights a surface: the whole part of its glow (craft.js sets how bright each is).
export const GLOW = { bell: 1, liftJet: 2, posts: 3, brakes: 4, screens: 5, lamps: 6, strips: 7 };

const WHITE = [0.80, 0.80, 0.775], BLACK = [0.035, 0.036, 0.04], CARBON = [0.05, 0.05, 0.054], TILE = [0.05, 0.05, 0.052];
const STEEL = [0.42, 0.43, 0.45], DARK = [0.055, 0.057, 0.062], CHROME = [0.62, 0.63, 0.65], RUBBER = [0.018, 0.018, 0.019], WELL = [0.20, 0.215, 0.20];
const ORANGE = [0.86, 0.17, 0.02], SUIT = [0.085, 0.092, 0.105];

// How finely each tier's craft is made: the stations kept along the body, lines across the body and the wing,
// segments round a turned part, and whether the small parts and the cockpit's inside are made at all.
export const DETAIL = [
  { every: 3, body: 8, wing: 2, round: 12, edge: 4, fine: 0 },
  { every: 2, body: 16, wing: 5, round: 18, edge: 6, fine: 1 },
  { every: 1, body: 22, wing: 7, round: 32, edge: 8, fine: 2 },
];

// Stations along the skin. Those in KEEP are kept whatever the tier: a seam, a crank or a turn of the outline.
const KEEP = [15.999, 15.98, 15.8, 15.4, 14.6, 13.4, 12.95, 12.5, 12, 11.5, 11, 10.4, 9.5, 8.8, 7.9, 5, 1, -1, -2.5, -4, -7, -10, -11.6, -12.3, -13, HINGE];
const MORE = [
  15.93, 15.65, 15.1, 14.9, 14.3, 14, 13.7, 13.2, 12.75, 12.65, 12.35, 12.2, 12.1, 11.85, 11.7, 11.3, 11.15, 10.8, 10.6, 10, 9.75, 9.2, 8.4, 7.6, 7, 6.4, 5.7, 4.2, 3.4, 2.6, 1.8, 0.2,
  -0.5, -1.6, -2, -3, -3.5, -4.7, -5.4, -6.2, -7.8, -8.6, -9.3, -10.6, -11.1, -12, -12.65,
];
// Every one of them ahead of the canopy's tail, where the paint's edges and the glass are, but at low.
const stations = (every) => [...KEEP, ...MORE.filter((x, i) => i % every === 0 || (every < 3 && x > 9))].sort((a, b) => b - a);
const AFT = [HINGE, -14, -14.6, -15.1, TAIL];
const SIDE = 2.72;                                 // m: the body's side aft of the hinge, where the elevons begin

// The top's paint: its edges are worked out in the shader, from where a point is (craft-skin.js).
const paintTop = look(WHITE, ZONE.skin, 0.36, 0, 0, [0, 0]);
const paintLow = () => look(TILE, ZONE.tiles, 0.75, 0, 0);
const darkMetal = look(DARK, ZONE.plain, 0.55, 0.4), steel = look(STEEL, ZONE.plain, 0.38, 0.75), chrome = look(CHROME, ZONE.plain, 0.16, 0.95);
const inside = look(WELL, ZONE.well, 0.7, 0.1), black = look(BLACK, ZONE.plain, 0.7, 0);

// How far round the section (x, z) is from the spine, m: where the panels' lines run along the body.
function roundTo(x, z) {
  const n = 14;
  let s = 0, y0 = topY(x, 0);
  for (let i = 1; i <= n; i++) { const y = topY(x, (z * i) / n); s += Math.hypot(z / n, y - y0); y0 = y; }
  return Math.abs(s);
}
const TOP = heightfield(topY, 1, (x, z) => [x, roundTo(x, z)]);
const LOW = heightfield(lowY, -1, (x, z) => [x, z]);

// Lines across the top at station x: evenly spaced by the length of the section from the spine to the body's
// foot, so that a flank as steep as a wall still gets its share, then evenly over the wing to the strip.
function across(x, D) {
  const si = innerSpan(x), foot = x <= HINGE ? SIDE : Math.min(si, lerp(fuselageWidth(x) + 0.12, SIDE, smooth(-9, HINGE, x)));
  const n = 60, s = [0], out = [];
  for (let i = 1; i <= n; i++) { const a = (foot * (i - 1)) / n, b = (foot * i) / n; s.push(s[i - 1] + Math.hypot(b - a, topY(x, b) - topY(x, a))); }
  for (let j = 0, i = 0; j <= D.body; j++) {
    const want = (s[n] * j) / D.body;
    while (i < n - 1 && s[i + 1] < want) i++;
    out.push(j === D.body ? foot : (foot * (i + (want - s[i]) / Math.max(1e-9, s[i + 1] - s[i]))) / n);
  }
  if (x > HINGE - 1e-6) {
    // over the wing: evenly to a metre and a half off the strip, then lines that run along it, close where the surface
    // turns down to the edge, so that no facet crosses the stripe painted there
    const w = si - foot, near = D.fine ? [Math.min(1.5, 0.62 * w), Math.min(0.95, 0.42 * w), Math.min(0.5, 0.24 * w), Math.min(0.18, 0.1 * w)] : [Math.min(1.2, 0.5 * w)], n = D.wing - (D.fine ? 2 : 1);
    for (let j = 1; j <= n; j++) out.push(lerp(foot, si - near[0], j / n));
    for (const e of [...near.slice(1), 0]) out.push(si - e);
  }
  return out;
}

// The windows, right half, in plan: the windscreen's half, the raked quarter light, the side light. Convex.
export const WINDOWS = [
  [[12.40, 0], [12.24, 0.53], [10.97, 0.61], [10.92, 0]],
  [[12.10, 0.63], [10.93, 0.71], [10.60, 0.92], [10.68, 1.045], [11.72, 0.935]],
  [[10.47, 0.93], [9.68, 0.95], [9.42, 1.035], [9.50, 1.062], [10.50, 1.052]],
];

const both = (f) => { f(false, 1, 'R'); f(true, -1, 'L'); };
const side = (p, s) => [p[0], p[1], s * p[2]];
const rect = (d, z = [0, d.z]) => [[d.x[0], z[0]], [d.x[1], z[0]], [d.x[1], z[1]], [d.x[0], z[1]]];

// ---- the skin -----------------------------------------------------------------------------------------

function hull(out, glass, D) {
  const xs = stations(D.every), rows = xs.map((x) => across(x, D)), aft = AFT.map((x) => across(x, D).slice(0, D.body + 1));
  let top = [...grid(xs, (i) => rows[i]), ...grid(AFT, (i) => aft[i])];
  let panes = [];
  for (const w of WINDOWS) { const c = cut(top, w); panes.push(c.inside); top = c.outside; }
  const jetTop = cut(top, rect(DOORS.jetTop));
  const sewn = stitch([jetTop.outside, jetTop.inside, ...panes]);
  top = sewn[0];
  jetTop.inside = sewn[1];
  panes = sewn.slice(2);

  // the belly: straight lines from the nose to the tail, cut by the wells
  const share = [0, 0.12, 0.24, 0.38, 0.52, 0.66, 0.78, 0.88, 0.95, 1].filter((_, i) => D.fine > 0 || i % 2 === 0 || i === 9);
  let low = [...grid(xs, (i) => share.map((b) => b * innerSpan(xs[i]))), ...grid(AFT, [0, 0.5, 1, 1.6, 2.2, SIDE])];
  const D1 = DOORS, chamfer = (d) => [[d.x[0], 0], [d.x[1], 0], [d.x[1], d.z - 0.12], [d.x[1] - 0.15, d.z], [d.x[0] + 0.15, d.z], [d.x[0], d.z - 0.12]];
  const holes = {};
  for (const [name, outline] of Object.entries({
    nose: chamfer(D1.nose), inner: rect(D1.inner, D1.inner.z), leg: rect(D1.leg, D1.leg.z), jetLow: rect(D1.jetLow), post: rect(D1.post, D1.post.z),
  })) { const c = cut(low, outline); holes[name] = c.inside; low = c.outside; }
  const lower = stitch([low, ...Object.values(holes)]);
  low = lower[0];
  Object.keys(holes).forEach((name, i) => { holes[name] = lower[i + 1]; });

  both((mirror, s, S) => {
    const o = { mirror };
    draw(out, top, TOP, paintTop, o);
    draw(out, low, LOW, paintLow, o);
    // the wells, each with its floor, and the doors over them
    well(out, holes.nose, LOW, () => 0.1, inside, o);
    well(out, holes.inner, LOW, (x, z) => Math.min(0.12, topY(x, z) - 0.14), inside, o);
    well(out, holes.leg, LOW, (x, z) => topY(x, z) - 0.14, inside, o);
    well(out, holes.jetLow, LOW, () => -0.2, look(DARK, ZONE.well, 0.5, 0.6), o);
    well(out, holes.post, LOW, () => -0.62, look(DARK, ZONE.well, 0.5, 0.6), o);
    well(out, jetTop.inside, TOP, () => 0.75, look(DARK, ZONE.well, 0.5, 0.6), o);
    const door = (polys, S1, bone, face) => panel(out, polys, S1, 0.05, face, look(WHITE, ZONE.plain, 0.5, 0.1), { mirror, bone: BONE[bone + S] });
    door(holes.nose, LOW, 'noseDoor', paintLow());
    door(holes.inner, LOW, 'innerDoor', paintLow());
    door(holes.leg, LOW, 'legDoor', paintLow());
    door(holes.jetLow, LOW, 'jetLow', paintLow());
    door(holes.post, LOW, 'post', paintLow());
    door(jetTop.inside, TOP, 'jetTop', look(WHITE, ZONE.skin, 0.36));

    // the leading edge's strip, nose to tip, one run of it round the nose
    const as = Array.from({ length: D.edge + 1 }, (_, i) => (Math.PI * i) / D.edge), tip = [...xs, -13.9, -14.4, trailing(9)];
    let run = 0;
    const along = new Map(tip.map((x, i) => { if (i) run += Math.hypot(x - tip[i - 1], halfSpan(x) - halfSpan(tip[i - 1])); return [x, run]; }));
    const strip = { ...skin(edgeAt, (_, x, a) => [0, Math.cos(a), Math.sin(a)], (x, a) => [along.get(x) ?? 0, a / Math.PI]) };
    const carbon = look(CARBON, ZONE.carbon, 0.42, 0.1), outer = BONE['elevonOut' + S];   // aft of the hinge the tip turns with the outer elevon
    draw(out, grid(tip.filter((x) => x >= HINGE), as), strip, carbon, o);
    draw(out, grid(tip.filter((x) => x <= HINGE), as), strip, carbon, { mirror, bone: outer });
    // its end, at the trailing edge, and its inboard face beside the elevon
    const end = trailing(9), ring = as.map((a) => edgeAt(end, a)), mid = [end, ring[0][1] / 2 + ring[D.edge][1] / 2, innerSpan(end)];
    const c0 = out.corner(side(mid, s), [-1, 0, 0], [0, 0], black, outer), rk = ring.map((p) => out.corner(side(p, s), [-1, 0, 0], [0, 0], black, outer));
    for (let i = 0; i < D.edge; i++) out.tri(c0, rk[i], rk[i + 1]);

    // the body's side aft of the hinge, the coves the elevons turn in, and the tail's closing plate
    wall(out, AFT, (x) => [x, topY(x, SIDE), SIDE], (x) => [x, lowY(x, SIDE), SIDE], [0, 0, 1], look(WHITE, ZONE.plain, 0.5), s);
    const zs = [SIDE, 4, 5.4, 7, innerSpan(-13)];
    wall(out, zs, (z) => [HINGE + 0.24, topY(HINGE + 0.24, z) - 0.02, z], (z) => [HINGE + 0.24, lowY(HINGE + 0.24, z) + 0.02, z], [-1, 0, 0], black, s);
    base(out, D, s);
    for (const [name, z0, z1] of [['elevonIn', SIDE + 0.05, 5.72], ['elevonOut', 5.79, innerSpan(-14)]]) elevon(out, D, z0, z1, BONE[name + S], mirror, s);
    fin(out, D, BONE['rudder' + S], mirror, s);
    // the cabin's lining, a hand's breadth inside the canopy, and the windows' deep edges between the two
    if (D.fine) {
      const lined = cut(top, [[8.84, 0], [12.62, 0], [12.62, SILL + 0.12], [8.84, SILL + 0.12]]).inside;
      draw(out, lined, TOP, look([0.105, 0.108, 0.115], ZONE.cabin, 0.85), { mirror, lift: -0.055, flip: true });
      for (const p of panes) for (const [a, b] of rim(p)) {
        if (Math.abs(a[1]) < 1e-6 && Math.abs(b[1]) < 1e-6) continue;   // the windscreen's halves meet there: no edge
        const at = (q, d) => add3(TOP.at(q[0], q[1]), mul3(TOP.normal(q[0], q[1]), d)), m = p.flat().reduce((t, q) => [t[0] + q[0], t[1] + q[1]], [0, 0]).map((v) => v / p.flat().length);
        const pa = at(a, 0), pb = at(b, 0), into = add3(TOP.at(m[0], m[1]), mul3(add3(pa, pb), -0.5));
        out.quad([pa, pb, at(b, -0.055), at(a, -0.055)].map((q) => side(q, s)), side(into, s), look([0.05, 0.052, 0.056], ZONE.cabin, 0.7));
      }
    }
    // the glass, flush with its frames
    for (const p of panes) draw(glass, p, TOP, look([0.02, 0.03, 0.035], ZONE.plain, 0.05), { mirror });
  });
}

// A strip between two curves, facing `out`: f and g give a point each at each of us.
function wall(out, us, f, g, face, l, s = 1) {
  for (let i = 0; i < us.length - 1; i++) out.quad([side(f(us[i]), s), side(f(us[i + 1]), s), side(g(us[i + 1]), s), side(g(us[i]), s)], side(face, s), l);
}

// The tail's closing plate round a duct's hole: rays from the duct's centre to the outline.
function base(out, D, s) {
  const e = { y: ENGINES[1].y, z: ENGINES[1].z }, r = DUCT.ball + 0.05, x = TAIL, n = D.round;
  const outline = (th) => {
    const dz = Math.cos(th), dy = Math.sin(th);
    let lo = 0, hi = 4;
    const within = (k) => { const z = e.z + dz * k, y = e.y + dy * k; return z > 0 && z < SIDE && y < topY(x, z) && y > lowY(x, z); };
    for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (within(m)) lo = m; else hi = m; }
    return lo;
  };
  const S = {
    at: (th, k) => { const R = Math.max(r, outline(th)), d = lerp(r, R, k); return [x - 0.0 + (1 - k) * 0.12, e.y + Math.sin(th) * d, e.z + Math.cos(th) * d]; },
    normal: () => [-1, 0, 0], uv: (th, k) => [th, k],
  };
  const ths = Array.from({ length: n + 1 }, (_, i) => (Math.PI * 2 * i) / n);
  draw(out, grid(ths, [0, 0.5, 1]), S, look([0.09, 0.088, 0.088], ZONE.nozzle, 0.6, 0.5), { mirror: s < 0 });
}

// An elevon: its two faces from the skin's own, a round nose that turns in the cove, its ends and its trailing edge.
function elevon(out, D, z0, z1, bone, mirror, s) {
  const at = (u, z) => lerp(HINGE - 0.02, trailing(z), u), us = [0, 0.3, 0.65, 1], zs = [z0, lerp(z0, z1, 0.5), z1];
  const face = (y, up, uv) => { const F = heightfield(y, up, uv); return { at: (u, z) => F.at(at(u, z), z), normal: (u, z) => F.normal(at(u, z), z), uv: (u, z) => F.uv(at(u, z), z) }; };
  draw(out, grid(us, zs), face(topY, 1, (x, z) => [x, 8 + z]), look(WHITE, ZONE.skin, 0.36, 0, 0, [-1, 1]), { bone, mirror });
  draw(out, grid(us, zs), face(lowY, -1, (x, z) => [x, z]), paintLow(), { bone, mirror });
  const nose = { ...skin((a, z) => { const x = HINGE - 0.02, t = topY(x, z), b = lowY(x, z), h = (t - b) / 2; return [x + h * Math.sin(a), (t + b) / 2 + h * Math.cos(a), z]; }, () => [1, 0, 0]) };
  draw(out, grid([0, 0.8, 1.57, 2.34, Math.PI], zs), nose, darkMetal, { bone, mirror });
  for (const [z, f] of [[z0, -1], [z1, 1]]) {
    for (let i = 0; i < us.length - 1; i++) {
      const a = at(us[i], z), b = at(us[i + 1], z);
      out.quad([[a, topY(a, z), z], [b, topY(b, z), z], [b, lowY(b, z), z], [a, lowY(a, z), z]].map((p) => side(p, s)), [0, 0, f * s], look(DARK, ZONE.plain, 0.6), bone);
    }
  }
  for (let i = 0; i < zs.length - 1; i++) {
    const a = zs[i], b = zs[i + 1], x = trailing(a), y = trailing(b);
    out.quad([[x, topY(x, a), a], [y, topY(y, b), b], [y, lowY(y, b), b], [x, lowY(x, a), a]].map((p) => side(p, s)), [-1, 0, 0], black, bone);
  }
}

// A fin: two faces with the rudder cut out of them, the rudder on its own bone, a sharp dark edge ahead, a flat
// one aft and a cap; the accent over the tip, raked with the leading edge.
function fin(out, D, bone, mirror, s) {
  const cs = [0, 0.03, 0.09, 0.2, 0.38, 0.55, FIN.hinge, 0.85, 1], hs = D.fine ? [0, 0.03, 0.06, 0.1, FIN.rudder[0], 0.2, 0.26, 0.33, 0.45, 0.6, 0.72, FIN.rudder[1], 0.94, 1] : [0, 0.06, FIN.rudder[0], 0.27, 0.45, FIN.rudder[1], 1];
  const paint = (c, h) => look(WHITE, ZONE.fin, 0.36, 0, 0, [0.15 - c * (finLeading(h) - finTrailing(h)), 0]);   // the dark edge ahead
  const cells = grid(cs, hs), gap = 0.006;
  const rudder = cut(cells, [[FIN.hinge, FIN.rudder[0]], [1.01, FIN.rudder[0]], [1.01, FIN.rudder[1]], [FIN.hinge, FIN.rudder[1]]]);
  for (const f of [1, -1]) {
    const S = skin((c, h) => finAt(Math.min(1, Math.max(0, c)), h, f), () => [0, -Math.sin(FIN.cant) * f, Math.cos(FIN.cant) * f], (c, h) => [finAt(c, h)[0], h * FIN.height], 0.004), side_ = S.normal;
    S.normal = (c, h) => {   // the leading edge itself faces ahead, square to the way it runs
      if (c > 1e-6) return side_(c, h);
      const a = finAt(0, Math.max(0, h - 0.01)), b = finAt(0, Math.min(1, h + 0.01)), t = unit3(add3(b, mul3(a, -1)));
      return unit3(add3([1, 0, 0], mul3(t, -t[0])));
    };
    draw(out, rudder.outside, S, paint, { mirror });
    const R = { ...S, at: (c, h) => S.at(lerp(FIN.hinge + gap, 1, (c - FIN.hinge) / (1 - FIN.hinge)), h) };
    draw(out, rudder.inside, R, paint, { mirror, bone });
  }
  const strip = (us, f, g, face, l, b) => { for (let i = 0; i < us.length - 1; i++) out.quad([f(us[i]), f(us[i + 1]), g(us[i + 1]), g(us[i])].map((p) => side(p, s)), side(face, s), l, b); };
  const A = (c) => (h) => finAt(c, h, 1), B = (c) => (h) => finAt(c, h, -1), up = [0, Math.cos(FIN.cant), Math.sin(FIN.cant)], [r0, r1] = FIN.rudder;
  strip([0, r0], A(1), B(1), [-1, 0, 0], black, 0);
  strip([r1, 1], A(1), B(1), [-1, 0, 0], black, 0);
  strip([r0, 0.5, r1], A(1), B(1), [-1, 0, 0], black, bone);
  strip([r0, 0.5, r1], A(FIN.hinge), B(FIN.hinge), [-1, 0, 0], black, 0);
  strip([r0, 0.5, r1], A(FIN.hinge + gap), B(FIN.hinge + gap), [1, 0, 0], black, bone);
  for (const [h, d] of [[r0, 1], [r1, -1]]) {
    strip([FIN.hinge, 1], (c) => finAt(c, h, 1), (c) => finAt(c, h, -1), mul3(up, d), black, 0);
    strip([FIN.hinge + gap, 1], (c) => finAt(c, h + d * 0.004, 1), (c) => finAt(c, h + d * 0.004, -1), mul3(up, -d), black, bone);
  }
  strip(cs, (c) => finAt(c, 1, 1), (c) => finAt(c, 1, -1), up, look(ORANGE, ZONE.plain, 0.45), 0);
}

// ---- the drive ------------------------------------------------------------------------------------------

// Metal that has been hot: straw, purple and blue toward the mouth, as titanium colours by the heat it has seen.
const HOT = [[0, [0.16, 0.16, 0.17]], [0.3, [0.24, 0.21, 0.18]], [0.5, [0.30, 0.20, 0.12]], [0.66, [0.20, 0.12, 0.16]], [0.82, [0.10, 0.13, 0.24]], [1, [0.20, 0.21, 0.23]]];
function tint(t) {
  for (let i = 0; i < HOT.length - 1; i++) if (t <= HOT[i + 1][0]) { const k = (t - HOT[i][0]) / (HOT[i + 1][0] - HOT[i][0]); return HOT[i][1].map((v, j) => lerp(v, HOT[i + 1][1][j], k)); }
  return HOT[HOT.length - 1][1];
}

function drive(out, D) {
  const n = D.fine ? D.round + 8 : 14, aftward = [-1, 0, 0], L = BELL.length;
  for (const [i, S] of [[0, 'L'], [1, 'R']]) {
    const e = ENGINES[i];
    for (let k = 0; k < DUCT.joints; k++) {
      // a ring of a ball about each joint, so that the elbow stays shut however it is bent
      const at = [DUCT.at - k * DUCT.step, e.y, e.z], r = DUCT.ball - 0.012 * (DUCT.joints - k), prof = [];
      const a0 = k === 0 ? -0.2 : -0.38, a1 = 0.38;
      const rows = D.fine ? 4 : 2;
      for (let j = 0; j <= rows; j++) { const a = lerp(a0, a1, j / rows); prof.push([r * Math.sin(a), r * Math.cos(a)]); }
      lathe(out, at, aftward, prof, look([0.115, 0.108, 0.105], ZONE.nozzle, 0.48, 0.85), { n, bone: BONE[`duct${S}${k}`] });
    }
    // the nozzle: sixteen petals, waisted and opening again, dark rings where the petals hinge, and the bell within
    const bone = BONE[`duct${S}${DUCT.joints - 1}`], at = [BELL.at, e.y, e.z];
    lathe(out, at, aftward, [[0.30, 0.93], [0.36, 0.985], [0.46, 0.985], [0.50, 0.93]], look([0.10, 0.10, 0.105], ZONE.plain, 0.4, 0.8), { n, bone, flat: true });
    lathe(out, at, aftward, [[0.34, 0.92], [0.55, 0.885], [0.8, 0.90], [1.05, 0.95], [L, BELL.exit + 0.045]], null, {
      n: D.fine ? 48 : n, bone, waves: D.fine ? { n: 16, depth: 0.028 } : null, lookAt: (a) => look(tint((a - 0.34) / (L - 0.34)), ZONE.nozzle, 0.34, 0.9),
    });
    lathe(out, at, aftward, [[L, BELL.exit + 0.045], [L + 0.005, BELL.exit]], look([0.13, 0.12, 0.12], ZONE.plain, 0.5, 0.8), { n, bone, flat: true });
    const bell = [];
    for (let j = 0, m = D.fine ? 8 : 4; j <= m; j++) { const t = j / m; bell.push([lerp(-0.45, L, t), BELL.throat + (BELL.exit - BELL.throat) * Math.pow(t, 0.6)]); }
    lathe(out, at, aftward, bell, null, { n, bone, inside: true, lookAt: (a) => { const t = (a + 0.45) / (L + 0.45); return look([0.16, 0.15, 0.15], ZONE.nozzle, 0.55, 0.7, GLOW.bell + 0.95 * Math.pow(1 - t, 1.3) + 0.03); } });
    lathe(out, at, aftward, [[-0.44, BELL.throat], [-0.45, 0]], look([0.2, 0.18, 0.17], ZONE.plain, 0.6, 0.5, GLOW.bell + 0.99), { n, bone, flat: true });
  }
}

// ---- the gear -------------------------------------------------------------------------------------------

function gear(out, D) {
  const paint = look([0.72, 0.73, 0.72], ZONE.plain, 0.35, 0.25), n = D.fine ? Math.round(D.round * 0.6) : 6, wn = Math.max(12, D.round);
  GEAR.forEach((g, i) => {
    const S = 'NLR'[i], leg = BONE[`leg${S}`], piston = BONE[`piston${S}`], wheel = BONE[`wheel${S}`];
    const axle = GROUND + g.wheel, mid = lerp(g.trunnion, axle, 0.52), r = i ? 0.15 : 0.11, p = (x, y, z) => [g.x + x, y, g.z + z];
    rod(out, p(0, g.trunnion + 0.1, 0), p(0, mid, 0), r, paint, { n, bone: leg });
    rod(out, p(0, mid + 0.02, 0), p(0, mid - 0.06, 0), r * 1.22, steel, { n, bone: leg });
    rod(out, p(0, mid + 0.35, 0), p(0, axle, 0), r * 0.68, chrome, { n, bone: piston });
    rod(out, p(0, axle, -0.32), p(0, axle, 0.32), r * 0.6, steel, { n, bone: piston });
    if (D.fine) {
      // the trunnion's cross-tube, a drag brace, the torque links behind the leg
      rod(out, p(-0.42, g.trunnion + 0.05, 0), p(0.42, g.trunnion + 0.05, 0), r * 0.8, paint, { n, bone: leg });
      rod(out, p(i ? 0.05 : -0.05, lerp(g.trunnion, mid, 0.85), 0), p(i ? 0.85 : -0.46, g.trunnion + 0.05, 0), r * 0.42, paint, { n: 8, bone: leg });
      const links = [p(-0.1, mid - 0.02, 0), p(-0.34, lerp(mid, axle, 0.42), 0), p(-0.1, axle + 0.1, 0)];
      rod(out, links[0], links[1], 0.035, steel, { n: 6, bone: leg });
      rod(out, links[1], links[2], 0.035, steel, { n: 6, bone: piston });
    }
    const w = g.wheel, tw = i ? 0.17 : 0.125;
    for (const dz of i ? [-0.29, 0.29] : [-0.21, 0.21]) {
      const c = p(0, axle, dz), hub = w * 0.56, t = Math.sign(dz);
      const tyre = D.fine ? [[0.02, hub], [0, hub + 0.03], [0.0, w * 0.80], [0.05, w * 0.955], [tw * 0.7, w], [tw * 1.3, w], [2 * tw - 0.05, w * 0.955], [2 * tw, w * 0.80], [2 * tw, hub + 0.03], [2 * tw - 0.02, hub]]
        : [[0, hub], [0.02, w * 0.93], [tw * 0.6, w], [tw * 1.4, w], [2 * tw - 0.02, w * 0.93], [2 * tw, hub]];
      lathe(out, add3(c, [0, 0, -tw]), [0, 0, 1], tyre,
        look(RUBBER, ZONE.rubber, 0.88, 0), { n: wn, bone: wheel });
      // the rim, dished, its spokes, and the brake's glow inside it
      for (const f of [-1, 1]) {
        lathe(out, add3(c, [0, 0, f * (tw - 0.02)]), [0, 0, f], D.fine ? [[-0.07, 0.06], [-0.05, hub * 0.45], [-0.09, hub * 0.7], [0, hub]] : [[-0.07, 0], [0, hub]], look([0.60, 0.61, 0.62], ZONE.plain, 0.35, 0.75, i ? GLOW.brakes + 0.55 : 0), { n: wn, bone: wheel, flat: true, up: [1, 0, 0] });
        if (D.fine) rod(out, add3(c, [0, 0, f * (tw - 0.09)]), add3(c, [0, 0, f * (tw + 0.02)]), 0.07, steel, { n: 8, bone: wheel });
        if (D.fine) for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 + (t > 0 ? 0.3 : 0);
          box(out, add3(c, [Math.cos(a) * hub * 0.58, Math.sin(a) * hub * 0.58, f * (tw - 0.075)]), [hub * 0.30, 0.035, 0.03], look([0.10, 0.10, 0.11], ZONE.plain, 0.5, 0.6), { bone: wheel, axes: [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]] });
        }
      }
      if (i) rod(out, p(0, axle, dz - t * (tw + 0.10)), p(0, axle, dz - t * (tw - 0.05)), hub * 0.72, look([0.14, 0.12, 0.11], ZONE.plain, 0.6, 0.6, GLOW.brakes + 0.95), { n, bone: piston });
    }
  });
  for (const l of LAMPS) {
    const bone = l.leg ? BONE.legN : 0;
    if (l.leg) rod(out, add3(l.p, [-0.16, 0, 0]), l.p, 0.075, darkMetal, { n: 10, r1: 0.115, bone });
    lathe(out, l.p, [1, 0, 0], [[0.004, 0], [0.004, 0.1]], look([0.9, 0.9, 0.86], ZONE.plain, 0.15, 0, GLOW.lamps + 0.98), { n: 12, bone, flat: true });
  }
}

// ---- the cockpit ------------------------------------------------------------------------------------------

function person(out, x, y, z, D, bone = 0) {
  const suit = look(SUIT, ZONE.cabin, 0.8), helmet = look([0.82, 0.82, 0.8], ZONE.cabin, 0.25), n = [7, 10, 14][D.fine];
  ball(out, [x, y + 0.60, z], 0.175, helmet, { n, squash: [1.05, 1.08, 0.95], bone });
  ball(out, [x + 0.045, y + 0.605, z], 0.158, look([0.24, 0.13, 0.03], ZONE.cabin, 0.08, 0.85), { n, squash: [1.05, 0.72, 0.86], bone });
  ball(out, [x - 0.02, y + 0.18, z], 0.25, suit, { n, squash: [0.72, 1.12, 1], bone });
  if (!D.fine) return;
  for (const s of [-1, 1]) {
    rod(out, [x + 0.02, y + 0.33, z + s * 0.24], [x + 0.26, y + 0.10, z + s * 0.27], 0.07, suit, { n: 7, bone });
    rod(out, [x + 0.26, y + 0.10, z + s * 0.27], [x + 0.52, y + 0.16, z + s * 0.20], 0.055, suit, { n: 7, bone });
    rod(out, [x, y - 0.06, z + s * 0.11], [x + 0.5, y + 0.0, z + s * 0.12], 0.085, suit, { n: 7, bone });
  }
}

const SILL = 1.22;   // m: how far out the cabin's lining comes down

// The panel: three displays under a glare shield, the middle one the pilot's own; where each stands on it, across (z)
// and up its face, and half its size, m. craft-panel.js draws what they show.
export const DISPLAYS = [{ z: -0.505, w: 0.225, k: 1 }, { z: 0, w: 0.235, k: 2 }, { z: 0.505, w: 0.225, k: 3 }];

function cockpit(out, D) {
  const grey = look([0.085, 0.09, 0.098], ZONE.cabin, 0.85), floor = 0.36, seat = look([0.045, 0.05, 0.056], ZONE.cabin, 0.9), trim = look([0.15, 0.155, 0.165], ZONE.cabin, 0.6);
  const lamp = (c, k) => look(c, ZONE.cabin, 0.4, 0, GLOW.screens + k);
  // the tub: a floor, two sides that lean in under the sills, the bulkhead behind and the footwell ahead
  box(out, [10.55, floor - 0.02, 0], [1.75, 0.02, 0.98], grey);
  for (const s of [-1, 1]) {
    out.quad([[12.25, floor, s * 0.62], [8.85, floor, s * 0.94], [8.85, 1.02, s * 1.03], [12.2, 0.96, s * 0.80]], [0, 0.2, -s], grey);
    box(out, [10.62, 0.84, s * 0.78], [0.72, 0.05, 0.15], trim);                                // the side consoles
    if (!D.fine) continue;
    for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) {                                    // their keys, lit from within
      const on = (k * 3 + j + (s > 0 ? 1 : 0)) % 5;
      box(out, [11.06 - k * 0.13, 0.897, s * (0.70 + j * 0.075)], [0.042, 0.007, 0.026], on === 0 ? lamp([0.9, 0.55, 0.1], 0.45) : on < 3 ? lamp([0.3, 0.8, 0.85], 0.28) : look([0.04, 0.042, 0.046], ZONE.cabin, 0.5));
    }
  }
  // the bulkhead up to the lining, and a sill from the tub's sides out to it, so that nothing is seen of outside but by a window
  const shut = [0, 0.25, 0.5, 0.75, 0.95, SILL], sill = [8.85, 9.4, 10, 10.6, 11.2, 11.8, 12.3, 12.6], lid = (x, z) => topY(x, z) - 0.03;
  for (const s of [-1, 1]) {
    for (let i = 0; i < shut.length - 1; i++) out.quad([[8.85, floor, s * shut[i]], [8.85, floor, s * shut[i + 1]], [8.85, lid(8.85, shut[i + 1]), s * shut[i + 1]], [8.85, lid(8.85, shut[i]), s * shut[i]]], [1, 0, 0], grey);
    const edge = (x) => { const t = (x - 8.85) / 3.35, z = lerp(1.03, 0.80, t) - 0.01; return [x, Math.min(lerp(1.02, 0.96, t) - 0.01, lid(x, z) - 0.02), s * z]; }, skin_ = (x) => { const z = Math.min(SILL, innerSpan(x) - 0.08); return [x, lid(x, z), s * z]; };
    for (let i = 0; i < sill.length - 1; i++) out.quad([edge(sill[i]), edge(sill[i + 1]), skin_(sill[i + 1]), skin_(sill[i])], [0, 1, -0.4 * s], grey);
  }
  // the panel, leaning away from the pilot, its displays each in a raised frame with keys below it, and a row of warning lamps
  const up = unit3([0.30, 0.95, 0]), face = [-up[1], up[0], 0], centre = [11.60, 0.955, 0], at = (a, b, out_ = 0) => add3(add3(centre, mul3(face, out_)), [up[0] * a, up[1] * a, b]);
  box(out, at(0, 0, -0.05), [0.245, 0.05, 0.80], trim, { axes: [up, face, [0, 0, 1]] });
  for (const { z, w, k } of DISPLAYS) {
    out.quad([at(-0.172, z - w, 0.013), at(-0.172, z + w, 0.013), at(0.215, z + w, 0.013), at(0.215, z - w, 0.013)], face, look([k, 0, 0], ZONE.screen, 0.18, 0, GLOW.screens + 0.98), 0, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    if (!D.fine) continue;
    for (const [a, h, b, l] of [[-0.182, 0.010, z, w + 0.012], [0.225, 0.010, z, w + 0.012]]) box(out, at(a, b, 0.010), [h, 0.014, l], look([0.03, 0.031, 0.034], ZONE.cabin, 0.45), { axes: [up, face, [0, 0, 1]] });
    for (const b of [z - w - 0.010, z + w + 0.010]) box(out, at(0.0215, b, 0.010), [0.20, 0.014, 0.010], look([0.03, 0.031, 0.034], ZONE.cabin, 0.45), { axes: [up, face, [0, 0, 1]] });
    for (let i = 0; i < 6; i++) box(out, at(-0.213, z - w + 0.04 + (i * (2 * w - 0.08)) / 5, 0.012), [0.014, 0.012, 0.022], i % 3 === 1 ? lamp([0.35, 0.8, 0.85], 0.3) : look([0.045, 0.047, 0.05], ZONE.cabin, 0.5), { axes: [up, face, [0, 0, 1]] });
  }
  // the glare shield over it, curved down at its near edge, and the deck ahead of it to the windscreen's foot
  const hood = look([0.018, 0.019, 0.021], ZONE.cabin, 0.96), lip = [[11.555, 1.150], [11.57, 1.185], [11.63, 1.200], [11.90, 1.175], [12.42, 1.02]];
  for (let i = 0; i < lip.length - 1; i++) {
    const [a, b] = [lip[i], lip[i + 1]], wa = lerp(0.80, 0.52, (a[0] - 11.555) / 0.87), wb = lerp(0.80, 0.52, (b[0] - 11.555) / 0.87);
    out.quad([[a[0], a[1], -wa], [a[0], a[1], wa], [b[0], b[1], wb], [b[0], b[1], -wb]], [-0.3, 1, 0], hood);
  }
  if (D.fine) for (let i = 0; i < 7; i++) box(out, [11.560, 1.163, (i - 3) * 0.062], [0.006, 0.008, 0.024], i === 3 ? lamp([0.95, 0.5, 0.08], 0.5) : lamp([0.2, 0.75, 0.35], 0.34));
  // the stick between the pilot's knees and the throttle on the left console
  rod(out, STICK, [10.93, 0.90, 0], 0.018, look([0.10, 0.10, 0.11], ZONE.cabin, 0.4, 0.5), { n: 8, bone: BONE.stick });
  ball(out, [10.925, 0.945, 0], 0.036, look([0.03, 0.03, 0.033], ZONE.cabin, 0.6), { n: 8, squash: [0.9, 1.9, 0.9], bone: BONE.stick });
  box(out, [10.62, 0.96, -0.70], [0.02, 0.075, 0.018], look([0.12, 0.12, 0.13], ZONE.cabin, 0.4, 0.5), { bone: BONE.lever });
  box(out, [10.62, 1.035, -0.70], [0.032, 0.022, 0.05], look([0.75, 0.16, 0.03], ZONE.cabin, 0.5), { bone: BONE.lever });
  // the seats and the crew: one ahead on the centreline, raised to see over the nose, two behind
  for (const [x, y, z, bone] of [[10.50, 0.80, 0, BONE.pilot], [9.45, 0.66, -0.46, 0], [9.45, 0.66, 0.46, 0]]) {
    box(out, [x + 0.12, y - 0.17, z], [0.28, 0.05, 0.24], seat);
    box(out, [x - 0.24, y + 0.28, z], [0.05, 0.45, 0.24], seat, { axes: [unit3([0.98, 0.17, 0]), unit3([-0.17, 0.98, 0]), [0, 0, 1]], bone });
    box(out, [x - 0.02, y - 0.26, z], [0.1, 0.14, 0.12], trim);
    person(out, x, y, z, D, bone);
  }
}

// A thruster's port on whatever skin is at its place: an oval laid on the skin, longer the more the jet leans.
function port(out, t, n) {
  const [x, y, z] = t.p, s = Math.sign(z), az = Math.abs(z), up = Math.abs(topY(x, az) - y) < 0.02 && x > TAIL;
  const normal = up ? unit3((({ normal: f }) => { const q = f(x, az); return [q[0], q[1], q[2] * s]; })(TOP)) : x <= TAIL ? [-1, 0, 0] : x < -14 ? [0, 0, s] : unit3([0, y + 0.55, s * 0.12]);
  const lean = Math.min(1, Math.max(0.62, normal[0] * t.d[0] + normal[1] * t.d[1] + normal[2] * t.d[2]));
  const a = unit3(add3(t.d, mul3(normal, -(normal[0] * t.d[0] + normal[1] * t.d[1] + normal[2] * t.d[2])))), flat = Math.hypot(...a) > 0.5 && lean < 0.985 ? a : [1, 0, 0];
  const b = unit3([normal[1] * flat[2] - normal[2] * flat[1], normal[2] * flat[0] - normal[0] * flat[2], normal[0] * flat[1] - normal[1] * flat[0]]);
  const at = (r, th, lift) => {
    const q = add3(add3(t.p, mul3(flat, (Math.cos(th) * r) / lean)), mul3(b, Math.sin(th) * r));
    return add3(up && normal[1] > 0.55 ? [q[0], topY(q[0], q[2]), q[2]] : q, mul3(normal, lift + (up && normal[1] <= 0.55 ? 0.012 : 0)));
  };
  const all = [[0, 0.004, [0.006, 0.006, 0.007]], [0.085, 0.004, [0.02, 0.02, 0.022]], [0.105, 0.010, [0.30, 0.29, 0.28]], [0.135, 0.004, [0.20, 0.19, 0.18]]];
  const rings = n > 6 ? all : [all[0], all[3]];
  let was = null;
  for (const [r, lift, c] of rings) {
    const l = look(c, ZONE.plain, 0.45, 0.6), k = [];
    for (let j = 0; j <= n; j++) k.push(out.corner(at(r, (j / n) * Math.PI * 2, lift), normal, [0, 0], l));
    if (was) for (let j = 0; j < n; j++) { out.tri(was[j], k[j], k[j + 1]); out.tri(was[j], k[j + 1], was[j + 1]); }
    was = k;
  }
}

// ---- the rest: ports, probe, lamps, strips, small things ------------------------------------------------------

function fittings(out, D) {
  const n = [6, 8, 12][D.fine];
  // the thrusters' ports, cut off flush with the skin as a hot craft's are: a worn metal rim round a dark throat
  for (const t of thrusters()) port(out, t, n);
  // the probe: a boom, a head with three guide petals, and the port it comes out of, with its lid
  const sleeve = look([0.24, 0.245, 0.25], ZONE.plain, 0.4, 0.7), boom = BONE.probe, ahead = [1, 0, 0];
  lathe(out, [14.6, 0, 0], ahead, [[0, 0.24], [0.68, 0.215], [0.72, 0.185], [0.70, 0.17]], sleeve, { n: n + 6, flat: true });
  lathe(out, [14.6, 0, 0], ahead, [[0.30, 0.17], [0.70, 0.17]], look([0.02, 0.02, 0.02], ZONE.plain, 0.8), { n: n + 6, inside: true, flat: true });
  rod(out, [15.30, 0, 0], [15.335, 0, 0], 0.205, look(CARBON, ZONE.plain, 0.5, 0.1), { n: n + 6, bone: BONE.probeDoor });
  rod(out, [15.2, 0, 0], [17.1, 0, 0], 0.105, steel, { n, bone: boom });
  rod(out, [17.0, 0, 0], [PROBE - 0.2, 0, 0], 0.06, chrome, { n, bone: boom });
  ball(out, [PROBE - 0.13, 0, 0], 0.13, look([0.75, 0.42, 0.10], ZONE.plain, 0.25, 0.9), { n: n + 2, bone: boom });
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
    rod(out, [17.12, s * 0.09, c * 0.09], [17.55, s * 0.17, c * 0.17], 0.022, steel, { n: 6, bone: boom });
  }
  // the lift jet's mouth and the roll posts' nozzles, in their wells
  lathe(out, [6.48, -0.98, 0], [0, 1, 0], [[0, 0.46], [0.5, 0.40], [0.52, 0]], look([0.12, 0.115, 0.11], ZONE.plain, 0.5, 0.7, GLOW.liftJet + 0.8), { n: D.round, inside: true });
  if (D.fine) {   // the fan's face under the spine's doors: vanes round a hub
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      box(out, [6.5 + c * 0.42, 1.22, s * 0.42], [0.24, 0.012, 0.075], look([0.30, 0.31, 0.33], ZONE.plain, 0.35, 0.85), { axes: [[c, 0, s], unit3([-s * 0.5, 0.86, c * 0.5]), unit3([-s * 0.86, -0.5, c * 0.86])] });
    }
    ball(out, [6.5, 1.22, 0], 0.17, steel, { n: 12, squash: [1, 0.6, 1] });
  }
  for (const s of [-1, 1]) lathe(out, [-6.1, -0.96, s * 4.5], [0, 1, 0], [[0, 0.24], [0.28, 0.2], [0.3, 0]], look([0.12, 0.115, 0.11], ZONE.plain, 0.5, 0.7, GLOW.posts + 0.8), { n: 14, inside: true });
  // the lamps' housings: a red and a green lens in the tips, the strobes' in the fins' caps
  for (const [i, l] of navLights().entries()) {
    const c = i === 0 ? [0.5, 0.02, 0.01] : i === 1 ? [0.01, 0.35, 0.08] : i < 5 ? [0.7, 0.7, 0.7] : [0.5, 0.03, 0.01];
    ball(out, i > 4 ? add3(l.p, [0, i === 5 ? -0.12 : 0.1, 0]) : l.p, i > 4 ? 0.1 : 0.075, look(c, ZONE.plain, 0.12), { n: D.fine ? 10 : 6, squash: i < 2 ? [2.4, 0.8, 0.6] : [1.5, 0.9, 1] });
  }
  if (!D.fine) return;
  // formation strips, which glow a little when it is dark: along each flank and across each fin
  const glow = look([0.50, 0.53, 0.44], ZONE.plain, 0.5, 0, GLOW.strips + 0.9);
  for (const [mirror] of [[false], [true]]) {
    draw(out, grid([8.5, 8.1, 7.7, 7.3], [fuselageWidth(7.9) * 0.900, fuselageWidth(7.9) * 0.914]), TOP, glow, { mirror, lift: 0.008 });
    draw(out, grid([-5.4, -5.9, -6.4], [1.70, 1.725]), TOP, glow, { mirror, lift: 0.008 });
    for (const f of [1, -1]) {
      const F = skin((c, h) => finAt(c, h, f), () => [0, -Math.sin(FIN.cant) * f, Math.cos(FIN.cant) * f], undefined, 0.004);
      draw(out, grid([0.30, 0.45, 0.6], [0.245, 0.256]), F, glow, { mirror, lift: 0.008 });
    }
  }
  // a low ridge along the spine to the beacon and on, blade aerials, the actuators' fairings under the hinge, vents
  const ridge = [5.2, 4.4, 3.2, 0, -3, -6, -9, -12, -13.6, -14.8], tall = (x) => 0.085 * smooth(5.2, 3.6, x) * smooth(-14.8, -12.6, x);
  for (let i = 0; i < ridge.length - 1; i++) {
    const [a, b] = [ridge[i], ridge[i + 1]], at = (x, z) => [x, topY(x, z) + tall(x) * (1 - (z / 0.34) ** 2) + 0.004, z];
    for (const s of [-1, 1]) for (const [p, q] of [[0, 0.17], [0.17, 0.34]]) out.quad([at(a, s * p), at(b, s * p), at(b, s * q), at(a, s * q)], [0, 1, 0.3 * s], look(WHITE, ZONE.plain, 0.36));
  }
  for (const [x, z, h, up] of [[4.0, 0, 0.42, 1], [-1.4, 0, 0.30, 1], [4.6, 0, 0.30, -1], [-6.4, 0.6, 0.24, -1], [-6.4, -0.6, 0.24, -1]]) {
    const y = up > 0 ? topY(x, z) + 0.05 : lowY(x, z);
    plate(out, [x, y, z], [1, 0, 0], [0, up, 0], [[0.28, -0.03], [-0.02, h], [-0.24, h], [-0.2, -0.03]], 0.03, look(up > 0 ? [0.72, 0.72, 0.7] : BLACK, ZONE.plain, 0.5));
  }
  for (const s of [-1, 1]) for (const z of [3.9, 7.0]) {
    const y = lowY(-12.9, z);
    plate(out, [-12.9, y + 0.02, s * z], [1, 0, 0], [0, -1, 0], [[1.05, 0], [0.35, 0.17], [-0.5, 0.15], [-1.0, 0]], 0.15, look(TILE, ZONE.plain, 0.8));
  }
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {   // vents on the shoulders: dark slots
    const x = -5.2 - k * 0.24, z = 0.86;
    out.quad([[x, topY(x, z) + 0.006, s * z], [x - 0.09, topY(x - 0.09, z) + 0.006, s * z], [x - 0.09, topY(x - 0.09, z + 0.3) + 0.006, s * (z + 0.3)], [x, topY(x, z + 0.3) + 0.006, s * (z + 0.3)]], [0, 1, 0], black);
  }
}

// Build it. detail: 0 to 2 (DETAIL). Returns { craft, glass }, two Shapes in the craft's own frame, the gear
// drawn down, the drive straight, the doors shut, the probe out: the pose every bone is still in.
export function buildCraft(detail = 1) {
  const D = DETAIL[Math.max(0, Math.min(DETAIL.length - 1, detail))], craft = new Shape(), glass = new Shape();
  hull(craft, glass, D);
  drive(craft, D);
  gear(craft, D);
  cockpit(craft, D);
  fittings(craft, D);
  return { craft, glass };
}
export { SPAN, inset };
