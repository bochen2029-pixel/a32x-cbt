// part-craft.mjs: the craft. Three views at a scale, standing on the page's own line; cut down the middle; taken apart; the
// drive, which is the one thing made up; and the ways it can move where there is nothing to push on. All of it drawn from
// the page's own model (model.mjs, solid.mjs), none of it by hand. MIT.

import { art, key, number, see, state, thousands, words } from './book.mjs';
import { cite } from './facts.mjs';
import { cuts, heights, holds, sections } from './model.mjs';
import { C, W, arc, curve, dim, dot, el, fill, glow, keycap, leader, line, n, polar, ringAt, spark, stroke, text } from './pen.mjs';
import { VIEWS, drawn, from, together } from './solid.mjs';

const PT = 72 / 0.0254;                               // points a metre at full size
const SKIN = '#0a1018';
/** A drawing of the craft laid down: its body dark, its contours faint, its seams, its folds, its outline. */
export const lay = (r, { body = SKIN, solid = 1, contour = 0.3, tint = '#b9d8f2', edge = 0.8, w = 1, lit = false, lines = true } = {}) =>
  fill(r.outline, { c: body, o: solid }) + (r.curves ? stroke(r.curves, { w: 0.28 * w, c: tint, o: contour }) : '') + (lines ? stroke(r.edges, { w: 0.4 * w, o: edge }) + stroke(r.folds, { w: 0.45 * w, o: edge }) : '')
  + (lit ? glow(r.outline, { w: 0.9 * w, c: '#bcdcff', reach: 7, light: 0.75, core: null }) : '') + stroke(r.outline, { w: 1 * w });
/** The craft from its right at a moment of a flight, its nose at the angle it had, over the ground if its wheels are down: near enough
    to read the angle. m: the moment; k: points a metre. */
export function attitude(model, m, x, y, k, name, { say: said, ground = m.gear > 0.5 && m.alt < 8, w = 82 } = {}) {
  const turn = (m.pitch * Math.PI) / 180, gear = m.gear > 0.5 ? 1 : 0, view = { R: [Math.cos(turn), -Math.sin(turn), 0], U: [Math.sin(turn), Math.cos(turn), 0], F: [0, 0, 1] }, out = [];
  const r = drawn(model.stand({ gear, probe: 0 }), view, { k, at: [x, y], res: 8 }), low = Math.max(r.P([-3, -3, 0])[1], r.P([10, -3, 0])[1]), down = ground ? 34 : Math.max(34, r.box[3] - y + 16);
  out.push(ground ? stroke(line([[x - w, low + 0.6], [x + w - 8, low + 0.6]]), { w: 0.5, c: C.soft }) : stroke(line([[x - w, y], [x + w - 8, y]]), { w: 0.4, c: C.soft, dash: '4 3', o: 0.8 }), lay(r, { body: '#08101c', solid: 0.86, w: 0.85 }));
  if (m.pitch > 1) out.push(stroke(line([[x, y], [x + Math.cos(turn) * (w - 6), y - Math.sin(turn) * (w - 6)]]), { w: 0.4, c: C.path }), stroke(arc(x, y, w - 10, Math.PI / 2 - turn, Math.PI / 2), { w: 0.8, c: C.path }));
  out.push(text(x - w, y + down, name, { size: 9.8, c: C.ink }), text(x - w, y + down + 12, said ?? `nose ${Math.abs(m.pitch) < 0.5 ? 'level' : `up ${m.pitch.toFixed(0)}°`}, ${m.tas.toFixed(0)} m/s`, { size: 8.4, face: 'mono' }));
  return out.join('');
}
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
  A.push(leader([[x0 + 4, yp - 4], [x0 + 52, yp - 98], [x0 + 64, yp - 98]], 'where she balances', { size: 9.4, r: 0.1 }));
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
  const V = holds(S), eye = { fore: +cite('11.6', 'scale(axes.fwd, 11.6)), scale(bodyUp, 1.85)', 'web/src/main.js'), up: +cite('1.85', 'scale(axes.fwd, 11.6)), scale(bodyUp, 1.85)', 'web/src/main.js') };
  if (V < 300 || V > 400 || K.prop0 !== 30000) throw new Error(`the words about the tanks were written for another craft: ${V.toFixed(0)} m3, ${K.prop0} kg`);
  I.push(spark(X(eye.fore), Y(eye.up), { r: 0.1, reach: 1 }));
  const up = 158, dn = 372, stem = (p, y, label, sub, dx = 0) => { const x = X(p[0]) + dx, above = y < yi; I.push(stroke(line([[X(p[0]), Y(p[1])], [x, y + (above ? 6 : -6)]]), { w: 0.35, c: C.soft, o: 0.9 }), dot(X(p[0]), Y(p[1]), 1.5, C.soft), text(x, y + (above ? (sub ? -10 : 1) : 6), label, { size: 10, c: C.ink, anchor: 'middle' }), sub ? text(x, y + (above ? 1 : 17), sub, { size: 9, anchor: 'middle' }) : ''); };
  stem([S.PROBE - 0.13, 0], up + 46, 'the probe', 'what the Ring takes hold of', -20);
  stem([10.5, 1.3], up, 'three seats', 'you in front', 24);
  stem([6.5, 1.3], up, 'the lift jet', 'holds the nose up over the deck', -30);
  stem([S.finAt(0.5, 0.9)[0], S.finAt(0.5, 0.9)[1]], up - 24, 'a fin, one of two', undefined, 20);
  stem([G[0].x - 1.2, -0.45], dn, 'nose leg', 'folds aft'); stem([G[1].x, -0.4], dn, 'main legs', 'fold in, wheels to the middle'); stem([-16.3, -0.6], dn, 'the drive', 'five joints, to swing it straight down', 48);
  book.page({ id: 'inside', title: 'Down the middle', short: 'Cut open', where: { h: 500000 }, now: undefined, draw: art(I, 'The craft cut along its middle, at one to a hundred and forty'), body: [
    words(44, 428, 236, `<p>One to a hundred and forty. Everything blue is inside the skin: ${V.toFixed(0)} cubic metres of it, wings and all.</p>`),
    words(314, 428, 236, `<p>Thirty tonnes of propellant go in there. As water it would fill thirty of them, less than a tenth. The rest is room for something lighter.</p>`),
    words(584, 428, 236, `<p>Your eye is ${(eye.up - S.GROUND).toFixed(1)} metres above the runway as she stands, and ${(eye.fore - G[0].x).toFixed(1)} metres ahead of the nose wheel. Turn later than you want to.</p>`),
  ] });

  // ---- apart
  const far = (p) => {
    const b = model.bone(p), j = /^duct.(\d)$/.exec(b), s = /L\d?$/.test(b) ? -1 : /R\d?$/.test(b) ? 1 : p.bone ? 0 : Math.sign(p.c[2]);   // which side it belongs to
    if (j) return [-2.0 - 1.15 * +j[1], 0, s * 0.9];
    if (/^elevon/.test(b)) return [-2.6, 0, s * 1.4];
    if (/^rudder/.test(b)) return [-3.0, 3.0, s * 2.0];
    if (p.bone === 0 && p.zones.has(4) && p.n > 100) return [-0.6, 3.0, s * 1.6];
    if (/^(wheel|piston|leg).$/.test(b)) return [0, -3.7, s * 1.9];
    if (/Door|jetLow|^post/.test(b) && b !== 'probeDoor') return [0, -1.7, s * (Math.abs(p.c[2]) > 2 ? 0.9 : 0.5)];
    if (/^jetTop/.test(b)) return [0, 2.2, s * 1.0];
    if (b === 'probe') return [3.2, 0, 0]; if (b === 'probeDoor') return [1.9, 0, 0];
    if (p.bone === 0 && p.lo[0] > 8.8 && p.hi[0] < 12.45 && p.lo[1] > 0.3 && Math.abs(p.c[2]) < 1.05 && p.n < 400) return [0.2, 3.7, 0];
    if (p.bone === 0 && Math.hypot(p.c[0] - 6.5, p.c[2]) < 0.75 && p.c[1] > 1 && p.n < 200) return [0, 4.4, 0];
    if (p.bone === 0 && p.lo[0] > 5.9 && p.hi[0] < 7 && p.hi[1] < -0.4 && Math.abs(p.c[2]) < 0.2) return [0, -2.9, 0];
    return null;
  };
  const glassUp = [0.5, 6.0, 0], bits = together(model.stand({ probe: 1 }, { move: far }), model.pane({}, { move: () => glassUp })), ka = 16.4, view = from(50, 25), at = [416, 306], P = [];
  const all = drawn(bits, view, { k: ka, at, res: 5, curves: sections(S, Array.from({ length: 30 }, (_, i) => 15 - i)) });
  const place = (p) => [at[0] + (p[0] * view.R[0] + p[1] * view.R[1] + p[2] * view.R[2]) * ka, at[1] - (p[0] * view.U[0] + p[1] * view.U[1] + p[2] * view.U[2]) * ka], ways = new Set(), whole = model.stand({ probe: 1 }).parts, one = (f) => whole.filter(f).reduce((a, b) => (b.n > a.n ? b : a));
  const bone = (name) => one((p) => model.bone(p) === name), body = (f) => one((p) => p.bone === 0 && f(p)), gone = (p) => place(p.c.map((v, i) => v + (far(p)?.[i] ?? 0)));
  const crew = body((p) => far(p)?.[1] === 3.7), fan = body((p) => far(p)?.[1] === 4.4), fins = [1, -1].map((s) => body((p) => p.zones.has(4) && p.n > 100 && p.c[2] * s > 0));
  for (const p of [...['elevonInR', 'elevonOutR', 'elevonInL', 'elevonOutL', 'rudderR', 'rudderL', 'ductR4', 'ductL4', 'legN', 'legL', 'legR', 'probe', 'jetTopR', 'jetTopL', 'innerDoorR', 'innerDoorL', 'legDoorR', 'noseDoorR', 'postR', 'postL', 'jetLowR'].map(bone), crew, fan, ...fins]) ways.add(line([place(p.c), gone(p)]));
  ways.add(line([place([11.4, 1.6, 0]), place([11.9, 7.6, 0])]));
  P.push(stroke([...ways].join(''), { w: 0.4, c: '#9fc6e8', o: 0.55, dash: '2.4 2.2' }), lay(all, { contour: 0.32, w: 0.9 }));
  book.page({ id: 'apart', title: 'Everything that moves', short: 'Apart', where: { h: 500000 }, draw: art([...P, ...partNames({ place, gone, bone, crew, fan, fins, glassUp })], 'The craft taken apart along the ways its parts move'), body: [
    number(690, 40, String(S.BONES.length - 1), '', 'pieces of her move by themselves. Everything else is one piece.', { w: 130, kind: 'chosen' }),
  ] });

  // ---- the drive
  book.page({ id: 'drive', title: 'One impossible thing', short: 'The drive', where: { h: 500000 }, draw: art(drive(model, K, E), 'The drive swung from aft to straight down, and what its propellant buys'), body: [
    words(44, 96, 330, `<p>Burn the best rocket propellant there is and it pushes with its own weight for ${cite('450', 'At 450 s, the best of chemical rockets')} seconds. This drive makes it ${thousands(K.isp)}. Nobody knows how.</p><p>With the real one, the thirty tonnes in these tanks would buy three kilometres a second, a third of what it takes to stay up, and this would be a book about a very fast aeroplane.</p>`),
    number(584, 384, Math.round(K.thrust / 1000), 'kN', 'at full throttle: a fifth more than she weighs with full tanks', { w: 112, kind: 'chosen' }),
    number(712, 384, String(K.deck.SWIVEL_DPS), '°/s', 'the swing. Six seconds, from pushing you along to holding you up', { w: 110, kind: 'chosen' }),
  ] });

  // ---- the ways it can move where there is nothing to push on
  book.page({ id: 'six', title: 'Six ways to go, three to turn', short: 'Going and turning', where: { h: 500000 }, now: state(E.end), draw: art(six(model), 'The craft with the six ways the small thrusters push it and the three ways they turn it'), body: [
    words(44, 100, 226, `<p>Up here there is nothing to lean on and nothing to rub against. What you start, goes on.</p><p>${S.thrusters().length} small ports round the nose and the tail do the pushing. Each key opens the ones that push its way.</p>`),
    words(44, 264, 226, `<h3>One second</h3><p>Hold ${key('I')} for one second and you are going half a metre a second faster. Let go, and you still are. In a minute you will be thirty metres on. To stop, hold ${key('K')} for one second. That is all of spaceflight, and it takes an evening to believe.</p>`),
    words(44, 404, 226, `<p>With a hold on (${key('1')} to ${key('5')}) the craft stops its own turning when you let go.</p>`),
  ] });
}

// what each piece is called, and where its name stands: [the piece, the elbow, the name, what it does]
function partNames({ place, gone, bone, crew, fan, fins }) {
  const out = [], put = (p, to, label, sub, anchor) => out.push(leader([p, ...to], label, { size: 10, sub, subc: C.soft, r: 1.5, anchor, gap: 5 }));
  const by = (p, dx, dy) => [p[0] + dx, p[1] + dy];
  const mouth = gone(bone('ductR4')); out.push(stroke(line([mouth, [70, 178]]), { w: 0.35, c: C.soft, o: 0.8 }), dot(...mouth, 1.5, C.soft), text(44, 158, 'the drive', { size: 10, c: C.ink }), text(44, 170, 'five joints to each mouth', { size: 9.4 }));
  put(by(gone(bone('elevonInR')), -14, 2), [[148, 334], [136, 334]], 'elevons', 'four of them', 'end');
  put(gone(fins[1]), [[420, 108], [432, 108]], 'fin and rudder', 'leaning out 24°');
  put(gone(fan), [[486, 206], [474, 206]], 'the lift jet’s fan', 'under two lids', 'end');
  put(place([11.5, 7.8, 0]), [[616, 204], [628, 204]], 'the glass');
  put(by(gone(crew), 12, 2), [[640, 262], [652, 262]], 'the cockpit', 'three seats and their people');
  put(gone(bone('probe')), [[728, 366], [740, 366]], 'the probe', 'runs out 2.85 m');
  put(gone(bone('legN')), [[636, 452], [648, 452]], 'the nose leg', 'folds aft, and steers');
  put(gone(bone('legR')), [[262, 420], [250, 420]], 'a main leg', 'folds inward', 'end');
  put(gone(bone('innerDoorR')), [[402, 452], [414, 452]], 'the big doors', 'shut again once the legs are down');
  put(gone(bone('postR')), [[206, 376], [194, 376]], 'a roll post’s lid', 'one under each wing', 'end');
  return out;
}

function drive(model, K, E) {
  const { S } = model, out = [], k = 46, xm = 664, y0 = 192, x0 = xm - S.TAIL * k, D = Math.PI / 180;
  // the swing, exposed five times on one plate
  const keep = (p) => /^ductR/.test(model.bone(p)), angles = [0, 22.5, 45, 67.5, 90];
  const mouth = (deg) => { const m = S.mouth(1, { swivel: deg * D }); return { p: [x0 + m.p[0] * k, y0 - m.p[1] * k], d: [m.d[0], -m.d[1]] }; };
  angles.forEach((deg, i) => { const r = drawn(model.stand({ swivel: deg * D }, { keep }), VIEWS.side, { k, at: [x0, y0] }), last = i === angles.length - 1; out.push(`<g opacity="${[0.66, 0.34, 0.38, 0.44, 1][i]}">${lay(r, { solid: last ? 1 : 0.6, lit: last })}</g>`); });
  const arcs = []; for (let a = 0; a <= 90; a += 3) { const m = mouth(a); arcs.push([m.p[0] + m.d[0] * 34, m.p[1] + m.d[1] * 34]); }
  out.push(stroke(curve(arcs), { w: 0.5, c: C.soft }));
  for (const a of [0, 45, 90]) { const m = mouth(a), q = [m.p[0] + m.d[0] * 34, m.p[1] + m.d[1] * 34], e = [m.p[0] + m.d[0] * 41, m.p[1] + m.d[1] * 41], l = [m.p[0] + m.d[0] * 50, m.p[1] + m.d[1] * 50]; out.push(stroke(line([q, e]), { w: 0.6, c: C.soft }), text(l[0], l[1] + (a === 90 ? 6 : 3), a === 0 ? '0°' : `${a}°`, { size: 9, face: 'mono', c: C.ink, anchor: a === 90 ? 'middle' : 'end' })); }
  const top = [], low = []; for (let x = S.TAIL; x <= S.TAIL + 3.4; x += 0.1) top.push([x0 + x * k, y0 - S.topY(x, 1.35) * k]); for (let x = S.TAIL + 3.4; x >= S.TAIL; x -= 0.1) low.push([x0 + x * k, y0 - S.lowY(x, 1.35) * k]);
  out.push(fill(line([...top, ...low], true), { c: SKIN }), stroke(line(top) + line([top[0], low[low.length - 1]]) + line(low), { w: 0.9 }));
  // what the propellant buys: the rocket equation, at both; what the climb took of it, by the tanks
  const buys = (isp, m1 = K.dry) => isp * K.G0 * Math.log(K.mass / m1), f = (v) => 44 + (v / 14000) * 400, rows = [['the best real rocket would give you', buys(450), 0], ['this flight took, to reach orbit', buys(K.isp, K.dry + E.orbit.prop), 1], ['this drive gives you', buys(K.isp), 0]];
  rows.forEach(([name, v, flown], i) => { const y = 322 + i * 48, d = line([[44, y], [f(v), y]]); out.push(text(44, y - 9, name, { size: 10, c: C.ink }), flown ? glow(d, { w: 2.6, c: C.path, reach: 9 }) : stroke(d, { w: 2.6, cap: 'butt' }), text(f(v) + 11, y + 3.2, `${(v / 1000).toFixed(2)} km/s`, { size: 9, face: 'mono', c: C.ink })); });
  return out;
}

function six(model) {
  const { S } = model, k = 9.8, view = from(48, 24), at = [560, 288], out = [];
  const place = (p) => [at[0] + (p[0] * view.R[0] + p[1] * view.R[1] + p[2] * view.R[2]) * k, at[1] - (p[0] * view.U[0] + p[1] * view.U[1] + p[2] * view.U[2]) * k];
  const head = (a, b, c, size = 6) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; return fill(line([b, [b[0] - u[0] * size - u[1] * size * 0.42, b[1] - u[1] * size + u[0] * size * 0.42], [b[0] - u[0] * size + u[1] * size * 0.42, b[1] - u[1] * size - u[0] * size * 0.42]], true), { c }); };
  // the six ways: out along the craft's own axes, from outside its skin; those that begin behind it are drawn first
  const ways = [['I', 'ahead', [1, 0, 0], 20, 29], ['K', 'back', [-1, 0, 0], 20.5, 29], ['U', 'up', [0, 1, 0], 3, 13], ['M', 'down', [0, -1, 0], 4, 13], ['L', 'right', [0, 0, 1], 10.5, 18], ['J', 'left', [0, 0, -1], 10.5, 16.5]];
  const arrow = ([l, name, d, r0, r1]) => { const a = place(d.map((v) => v * r0)), b = place(d.map((v) => v * r1)), L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], c = [b[0] + u[0] * 17, b[1] + u[1] * 17]; return glow(line([a, [b[0] - u[0] * 4, b[1] - u[1] * 4]]), { w: 1.5, c: C.path, reach: 6 }) + head(a, b, C.path, 8) + keycap(c[0], c[1], l, { h: 20, size: 10 }) + text(c[0] + (u[0] < -0.4 ? -16 : 16), c[1] + 3.4, name, { size: 10, c: C.ink, anchor: u[0] < -0.4 ? 'end' : 'start' }); };
  // and the three turns: a ring about each axis, seen as the craft is, with the arrow the first of its two keys gives
  const about = (e1, e2, c, r, a0, a1) => { const p = []; for (let i = 0; i <= 60; i++) { const a = a0 + ((a1 - a0) * i) / 60; p.push(place([0, 1, 2].map((j) => c[j] + r * (Math.cos(a) * e1[j] + Math.sin(a) * e2[j])))); } return p; };
  out.push(arrow(ways[5]), arrow(ways[3]));
  const flying = model.stand({ gear: 0, probe: 1 });
  out.push(lay(drawn(flying, view, { k, at, curves: sections(S, Array.from({ length: 30 }, (_, i) => 15 - i)) }), { contour: 0.3, w: 0.9 }));
  // the ports, and which way each one blows
  for (const t of S.thrusters()) { const a = place(t.p), b = place(t.p.map((v, i) => v + t.d[i] * 1.5)); out.push(stroke(line([a, b]), { w: 1.4, c: C.path, o: 0.22 }), stroke(line([a, b]), { w: 0.5, c: '#dff0ff', o: 0.9 }), dot(...a, 0.9, C.ink)); }
  out.push(arrow(ways[0]), arrow(ways[1]), arrow(ways[2]), arrow(ways[4]));
  const turns = [['S', 'W', 'nose up, nose down', about([1, 0, 0], [0, 1, 0], [0, 0, 0], 25, 0.1, 0.42)], ['D', 'A', 'bank right, bank left', about([0, 0, 1], [0, -1, 0], [3, 0, 0], 13.5, 0.16, 1.1)], ['E', 'Q', 'yaw right, yaw left', about([1, 0, 0], [0, 0, 1], [0, 0, 0], 23, 0.2, 0.66)]];
  turns.forEach(([a, b, name, p], i) => { out.push(stroke(curve(p), { w: 1.1, c: C.ink }), head(p[p.length - 4], p[p.length - 1], C.ink, 7), head(p[3], p[0], C.ink, 7)); const x = 330 + i * 168, y = 470; out.push(keycap(x + 9, y - 12, a), keycap(x + 32, y - 12, b), text(x + 49, y - 8.4, name, { size: 9.6, c: C.ink })); });
  return out;
}
