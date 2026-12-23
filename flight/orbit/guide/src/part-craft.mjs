// part-craft.mjs: the craft. Three views at a scale, standing on the page's own line; cut down the middle; taken apart; the
// drive, which is the one thing made up; and the ways it can move where there is nothing to push on. All of it drawn from
// the page's own model (model.mjs, solid.mjs), none of it by hand. MIT.

import { art, key, number, see, thousands, words } from './book.mjs';
import { cite } from './facts.mjs';
import { cuts, heights, holds, sections } from './model.mjs';
import { C, W, arc, cap, curve, dim, dot, el, fill, glow, leader, line, n, polar, ringAt, spark, stroke, text } from './pen.mjs';
import { VIEWS, drawn, from, together } from './solid.mjs';

const PT = 72 / 0.0254;                               // points a metre at full size
const SKIN = '#0a1018';
/** A drawing of the craft laid down: its body dark, its contours faint, its seams, its folds, its outline. */
export const lay = (r, { body = SKIN, solid = 1, contour = 0.3, tint = '#b9d8f2', edge = 0.8, w = 1, lit = false, lines = true } = {}) =>
  fill(r.outline, { c: body, o: solid }) + (r.curves ? stroke(r.curves, { w: 0.28 * w, c: tint, o: contour }) : '') + (lines ? stroke(r.edges, { w: 0.4 * w, o: edge }) + stroke(r.folds, { w: 0.45 * w, o: edge }) : '')
  + (lit ? glow(r.outline, { w: 0.9 * w, c: '#bcdcff', reach: 7, light: 0.75, core: null }) : '') + stroke(r.outline, { w: 1 * w });
const centre = (x, y, r = 5) => ringAt(x, y, r, { w: 0.6, bg: C.night }) + fill(`M${n(x)} ${n(y)}V${n(y - r)}A${r} ${r} 0 0 1 ${n(x + r)} ${n(y)}ZM${n(x)} ${n(y)}V${n(y + r)}A${r} ${r} 0 0 1 ${n(x - r)} ${n(y)}Z`, { c: C.ink });

export default function craft(book, { F, E, K, model }) {
  book.part('The craft');
  book.page({ id: 'craft', title: 'The craft', plate: 'craft', at: 'left:46pt;top:40pt', where: { h: 500000 }, alt: 'The craft in orbit, seen from beside it',
    body: words(50, 104, 262, `<p>It leaves the runway as an aeroplane, meets the Ring as a spacecraft, lands there standing up, and comes home as a glider. One hull, one drive, three seats.</p>`) });
  if (!model) return;
  const { S } = model;

  // ---- three views, at one to two hundred, parked on the line
  const k = PT / 200, ground = 524.16, x0 = 44 - S.MOUTH * k, y0 = ground + S.GROUND * k, xf = 820 - (S.SPAN / 2) * k, fin = Math.max(...[0, 0.5, 1].map((c) => S.finAt(c, 1)[1])), yTop = y0 - fin * k, yp = yTop - 24 - (S.SPAN / 2) * k;
  const parked = model.stand({ probe: 0 }), A = [];
  const plan = drawn(parked, VIEWS.above, { k, at: [x0, yp], curves: heights(S, 0.25) }), side = drawn(parked, VIEWS.side, { k, at: [x0, y0], curves: cuts(S, [0.5, 1, 1.5, 2, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5]) }), ahead = drawn(parked, VIEWS.ahead, { k, at: [xf, y0], curves: sections(S, Array.from({ length: 28 }, (_, i) => 15 - i)) });
  for (const r of [plan, side, ahead]) A.push(lay(r, { body: '#08101c', solid: 0.72, contour: 0.42 }));
  A.push(centre(x0, yp), centre(x0, y0, 4), centre(xf, y0, 4));
  const yL = yTop - 11; A.push(dim([44, yL], [x0 + S.NOSE * k, yL], `${S.LENGTH.toFixed(1)} m`, { size: 8.6, c: '#dbe6f0' }));
  A.push(dim([xf - (S.SPAN / 2) * k, yL], [xf + (S.SPAN / 2) * k, yL], `${S.SPAN} m`, { size: 8.6, c: '#dbe6f0' }));
  const G = S.GEAR; A.push(dim([x0 + G[1].x * k, ground + 12], [x0 + G[0].x * k, ground + 12], `${G[0].x - G[1].x} m`, { size: 8.4 }), dim([xf - G[2].z * k, ground + 12], [xf + G[2].z * k, ground + 12], `${2 * G[2].z} m`, { size: 8.4 }));
  A.push(dim([x0 + S.NOSE * k + 17, ground - 1], [x0 + S.NOSE * k + 17, yTop], '', {}), text(x0 + S.NOSE * k + 13, ground - 74, `${(fin - S.GROUND).toFixed(1)} m`, { size: 8.6, face: 'mono', c: '#dbe6f0', rotate: -90 }));
  book.page({ id: 'views', title: 'At one to two hundred', short: 'Three views', where: { h: 0 }, draw: art(A, 'The craft from above, from its right and from ahead, to one scale, parked on the runway'), body: [
    words(565, 38, 255, `<p>Printed at its own size, twelve inches by eight, five millimetres on this page is a metre on the runway.</p><p>The fine lines are contours. On the back they join places of one height, 25 centimetres apart, as on a map.</p>`),
    number(565, 178, String(K.mass / 1000), 't', 'on the runway, with the tanks full', { w: 122, kind: 'chosen' }),
    number(700, 178, String(K.dry / 1000), 't', 'with them empty', { w: 120, kind: 'chosen' }),
    number(565, 262, String(K.area), 'm²', 'of wing and belly to lean on the air with', { w: 122, kind: 'chosen' }),
    number(700, 262, E.approach.tas.toFixed(0), 'm/s', 'the speed she likes on final, nearly empty', { w: 120 }),
  ] });

  // ---- cut down the middle
  const ki = PT / 140, xi = 434 - ((S.PROBE + S.MOUTH) / 2) * ki, yi = 306, isR = (p) => /R\d?$/.test(model.bone(p));
  const open = model.stand({ gear: 0, probe: 1 }, { keep: (p) => !isR(p) && !(p.bone === 0 && p.lo[2] > 0.2 && p.c[2] > 0.5) && !(p.bone === 0 && p.c[2] > 0.2 && p.lo[0] > 8.8 && p.hi[0] < 12.4), cutBy: (p, c) => p.bone === 0 && c[2] > 0.0005 && (p.lo[2] < -2 || p.n > 1000 || p.hi[2] - p.lo[2] > 1.2) });
  const cut = drawn(open, VIEWS.side, { k: ki, at: [xi, yi], inside: true, folds: true, curves: cuts(S, [-1, -2, -3.5, -5.5, -7.5]) }), I = [], X = (x) => xi + x * ki, Y = (y) => yi - y * ki;
  const prof = []; for (let x = S.TAIL; x <= S.NOSE; x += 0.1) prof.push([X(x), Y(S.topY(x, 0))]); const keel = []; for (let x = S.NOSE; x >= S.TAIL; x -= 0.1) keel.push([X(x), Y(S.lowY(x, 0))]);
  I.push(fill(cut.outline, { c: SKIN }), fill(line([...prof, ...keel], true), { c: '#17304a', o: 0.55 }), stroke(cut.curves, { w: 0.28, c: '#b9d8f2', o: 0.16 }), stroke(cut.edges, { w: 0.42, o: 0.85 }), stroke(cut.folds, { w: 0.42, o: 0.8 }), stroke(cut.outline, { w: 0.6, o: 0.75 }), glow(line([...prof, ...keel], true), { w: 1.3, c: '#cfe6ff', reach: 7, light: 0.7, core: null }));
  const V = holds(S), t30 = K.prop0 / 1000;
  const L = (p, to, label, sub, o = {}) => I.push(leader([[X(p[0]), Y(p[1])], ...to], label, { size: 10, sub, subc: C.soft, r: 1.5, gap: 5, ...o }));
  const up = 158, dn = 372, stem = (p, y, label, sub, dx = 0) => { const x = X(p[0]) + dx, above = y < yi; I.push(stroke(line([[X(p[0]), Y(p[1])], [x, y + (above ? 6 : -6)]]), { w: 0.35, c: C.soft, o: 0.9 }), dot(X(p[0]), Y(p[1]), 1.5, C.soft), text(x, y + (above ? (sub ? -10 : 1) : 6), label, { size: 10, c: C.ink, anchor: 'middle' }), sub ? text(x, y + (above ? 1 : 17), sub, { size: 9, anchor: 'middle' }) : ''); };
  stem([S.PROBE - 0.13, 0], up + 46, 'the probe', 'what the Ring takes hold of', -20);
  stem([10.5, 1.3], up, 'three seats', 'you in front', 24);
  stem([6.5, 1.3], up, 'the lift jet', 'holds the nose up over the deck', -30);
  stem([S.finAt(0.5, 0.9)[0], S.finAt(0.5, 0.9)[1]], up - 24, 'a fin, one of two', undefined, 20);
  stem([G[0].x - 1.2, -0.45], dn, 'nose leg', 'folds aft'); stem([G[1].x, -0.4], dn, 'main legs', 'fold in, wheels to the middle'); stem([-16.3, -0.6], dn, 'the drive', 'five joints, to swing it straight down', 48);
  book.page({ id: 'inside', title: 'Down the middle', short: 'Cut open', where: { h: 500000 }, now: undefined, draw: art(I, 'The craft cut along its middle, at one to a hundred and forty'), body: [
    words(44, 428, 236, `<p>One to a hundred and forty. Everything blue is inside the skin: ${V.toFixed(0)} cubic metres of it, wings and all.</p>`),
    words(314, 428, 236, `<p>${t30} tonnes of propellant go in there. If it were water it would take ${t30} of them, less than ${V / t30 > 11 ? 'a tenth' : 'an eighth'}. The rest is room for something lighter.</p>`),
    words(584, 428, 236, `<p>Your eye is ${(1.85 - S.GROUND).toFixed(1)} metres over the runway when she is standing on it, and the wheels are under you and behind.</p>`),
  ] });

  // ---- apart
  const far = (p) => {
    const b = model.bone(p), s = Math.sign(p.c[2]), j = /^duct.(\d)$/.exec(b);
    if (j) return [-2.2 - 1.25 * +j[1], 0, s * 0.5];
    if (/^elevon/.test(b)) return [-2.4, 0, s * 1.2];
    if (/^rudder/.test(b)) return [-2.6, 2.6, s * 2.2];
    if (p.bone === 0 && p.zones.has(4) && p.n > 100) return [-0.4, 2.6, s * 1.5];
    if (/^wheel/.test(b)) return [0, -5.4, s * 1.4]; if (/^piston/.test(b)) return [0, -4.4, s * 1.4]; if (/^leg.$/.test(b)) return [0, -3.4, s * 1.4];
    if (/Door|jetLow|^post/.test(b) && b !== 'probeDoor') return [0, -2.1, s * (Math.abs(p.c[2]) > 2 ? 1.6 : 0.8)];
    if (/^jetTop/.test(b)) return [0, 2.4, s * 0.9];
    if (b === 'probe') return [3.4, 0, 0]; if (b === 'probeDoor') return [2.0, 0, 0];
    if (p.bone === 0 && p.lo[0] > 8.8 && p.hi[0] < 12.45 && p.lo[1] > 0.3 && Math.abs(p.c[2]) < 1.05 && p.n < 400) return [0.4, 4.0, 0];
    if (p.bone === 0 && Math.hypot(p.c[0] - 6.5, p.c[2]) < 0.75 && p.c[1] > 1 && p.n < 200) return [0, 4.6, 0];
    if (p.bone === 0 && p.lo[0] > 5.9 && p.hi[0] < 7 && p.hi[1] < -0.4 && Math.abs(p.c[2]) < 0.2) return [0, -3.6, 0];
    return null;
  };
  const bits = together(model.stand({ probe: 1 }, { move: far }), model.pane({}, { move: () => [0.9, 6.6, 0] })), ka = 12.6, view = from(41, 27), at = [470, 300];
  const all = drawn(bits, view, { k: ka, at, curves: sections(S, Array.from({ length: 30 }, (_, i) => 15 - i)) }), P = [], bare = drawn(model.stand({ probe: 1 }), view, { k: ka, at });
  const place = (p) => [at[0] + (p[0] * view.R[0] + p[1] * view.R[1] + p[2] * view.R[2]) * ka, at[1] - (p[0] * view.U[0] + p[1] * view.U[1] + p[2] * view.U[2]) * ka], ways = [];
  const seenBones = new Set();
  for (const p of model.stand({ probe: 1 }).parts) { const m = far(p), b = model.bone(p); if (!m || (p.bone && seenBones.has(b)) || (!p.bone && p.n < 60 && !(p.lo[0] > 5.9 && p.hi[0] < 7))) continue; seenBones.add(b); ways.push(line([place(p.c), place(p.c.map((v, i) => v + m[i]))])); }
  P.push(stroke([...new Set(ways)].join(''), { w: 0.35, c: '#9fc6e8', o: 0.5, dash: '2.4 2.2' }), lay(all, { lit: false, contour: 0.3 }));
  book.page({ id: 'apart', title: 'Everything that moves', short: 'Apart', where: { h: 500000 }, draw: art(P, 'The craft taken apart along the ways its parts move'), body: [] });

  // ---- the drive
  book.page({ id: 'drive', title: 'One impossible thing', short: 'The drive', where: { h: 500000 }, now: [undefined], strip: true, draw: art(drive(model, K, E), 'The drive swung from aft to straight down, and what its propellant buys'), body: [
    words(44, 96, 330, `<p>Burn the best rocket propellant there is and it pushes with its own weight for ${cite('450', 'At 450 s, the best of chemical rockets')} seconds. This drive makes it ${thousands(K.isp)}. Nobody knows how.</p><p>With the real one, the thirty tonnes in these tanks would buy three kilometres a second, a third of what it takes to stay up, and this would be a book about a very fast aeroplane.</p>`),
  ] });
}

function drive(model, K, E) {
  const { S } = model, out = [], k = 46, xm = 640, y0 = 210, x0 = xm - S.TAIL * k;
  // the swing, exposed five times on one plate
  const keep = (p) => /^ductR/.test(model.bone(p));
  [0, 22.5, 45, 67.5, 90].forEach((deg, i, all) => { const r = drawn(model.stand({ swivel: (deg * Math.PI) / 180 }, { keep }), VIEWS.side, { k, at: [x0, y0] }), last = i === all.length - 1, o = [0.32, 0.26, 0.3, 0.42, 1][i]; out.push(`<g opacity="${o}">${lay(r, { solid: last ? 1 : 0.6, lit: last })}</g>`); });
  const body = []; for (let x = S.TAIL; x <= S.TAIL + 4.1; x += 0.1) body.push([x0 + x * k, y0 - S.topY(x, 1.35) * k]); const low = []; for (let x = S.TAIL + 4.1; x >= S.TAIL; x -= 0.1) low.push([x0 + x * k, y0 - S.lowY(x, 1.35) * k]);
  out.push(fill(line([...body, ...low], true), { c: SKIN }), stroke(line(body) + line([body[0], low[low.length - 1]]) + line(low), { w: 0.9 }));
  // what the propellant buys: the rocket equation, at both; what the climb took of it, by the tanks
  const buys = (isp, m1 = K.dry) => isp * K.G0 * Math.log(K.mass / m1), f = (v) => 44 + (v / 14000) * 440, rows = [['the best real rocket', buys(450), C.ink, 1], ['to orbit, as it was flown', buys(K.isp, K.dry + E.orbit.prop), C.path, 0], ['this one', buys(K.isp), C.ink, 1]];
  rows.forEach(([name, v, c, chosen], i) => { const y = 330 + i * 48; out.push(text(44, y - 8, name, { size: 10, c: C.ink }), stroke(line([[44, y], [f(v), y]]), { w: i === 1 ? 0.1 : 2.6, c, cap: 'butt' }), i === 1 ? glow(line([[44, y], [f(v), y]]), { w: 2.6, c, reach: 9 }) : '', text(f(v) + 9, y + 3, `${(v / 1000).toFixed(2)} km/s`, { size: 9, face: 'mono', c: C.ink })); });
  return out;
}
