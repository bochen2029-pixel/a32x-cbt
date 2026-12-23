// part-craft.mjs: the craft. Three views at a scale, standing on the page's own line; cut down the middle; taken apart; the
// drive, which is the one thing made up; and the ways it can move where there is nothing to push on. All of it drawn from
// the page's own model (model.mjs, solid.mjs), none of it by hand. MIT.

import { art, key, say, state, thousands, words } from './book.mjs';
import { lineOf } from './horizon.mjs';
import { cite } from './facts.mjs';
import { cuts, heights, holds, sections } from './model.mjs';
import { C, W, arc, curve, dim, dot, el, fill, glow, keycap, leader, line, n, polar, ringAt, spark, stroke, text } from './pen.mjs';
import { VIEWS, drawn, from, together } from './solid.mjs';

const PT = 72 / 0.0254;                               // points a metre at full size
const SKIN = '#0a1018', cap9 = (w) => w[0].toUpperCase() + w.slice(1);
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
  A.push(leader([[x0 + 4, yp - 4], [x0 + 52, yp - 104], [x0 + 64, yp - 104]], 'where she balances', { size: 10.4, r: 0.1 }));
  book.page({ id: 'views', title: 'At one to two hundred', where: { h: 0 }, draw: art(A, 'The craft from above, from its right and from ahead, to one scale, parked on the runway'), body: [
    words(566, 38, 254, `<p>Printed at its own size, twelve inches by eight, five millimetres on this page is a metre on the runway.</p>
      <p>Sixty tonnes with the tanks full, thirty with them empty. A hundred and fifty square metres of wing and belly to lean on the air with. Nearly empty, she likes ${E.approach.tas.toFixed(0)} metres a second on final.</p>
      <p>The fine lines are contours. On the back they join places of one height, 25 centimetres apart, as on a map.</p>`),
  ] });
  if (K.mass !== 60000 || K.dry !== 30000 || K.area !== 150) throw new Error('the words say sixty tonnes, thirty and a hundred and fifty square metres');

  // ---- cut down the middle, nose to tail across the page
  const ki = PT / 126, xi = 432 - ((S.PROBE + S.MOUTH) / 2) * ki, yi = 316, isR = (p) => /R\d?$/.test(model.bone(p));
  const open = model.stand({ gear: 0, probe: 1 }, { keep: (p) => !isR(p) && !(p.bone === 0 && p.lo[2] > 0.2 && p.c[2] > 0.5) && !(p.bone === 0 && p.c[2] > 0.2 && p.lo[0] > 8.8 && p.hi[0] < 12.4), cutBy: (p, c) => p.bone === 0 && c[2] > 0.0005 && (p.lo[2] < -2 || p.n > 1000 || p.hi[2] - p.lo[2] > 1.2) });
  const cut = drawn(open, VIEWS.side, { k: ki, at: [xi, yi], inside: true, folds: true, curves: cuts(S, [-1, -2, -3.5, -5.5, -7.5]) }), I = [], X = (x) => xi + x * ki, Y = (y) => yi - y * ki;
  const prof = []; for (let x = S.TAIL; x <= S.NOSE; x += 0.1) prof.push([X(x), Y(S.topY(x, 0))]); const keel = []; for (let x = S.NOSE; x >= S.TAIL; x -= 0.1) keel.push([X(x), Y(S.lowY(x, 0))]);
  I.push(fill(cut.outline, { c: SKIN }), fill(line([...prof, ...keel], true), { c: '#17304a', o: 0.62 }), stroke(cut.curves, { w: 0.34, c: '#b9d8f2', o: 0.2 }));
  // what thirty tonnes would take up as water: a drum of the hull's own height
  const V = holds(S), drum = { d: 2.4, x: -3.2 }; drum.l = K.prop0 / 1000 / ((Math.PI / 4) * drum.d ** 2);
  if (V < 300 || V > 400 || K.prop0 !== 30000 || Math.min(S.topY(drum.x - drum.l / 2, 0), S.topY(drum.x + drum.l / 2, 0)) - S.lowY(drum.x, 0) < drum.d + 0.1) throw new Error(`the words about the tanks were written for another craft: ${V.toFixed(0)} m3, ${K.prop0} kg`);
  const dl = X(drum.x - drum.l / 2), dr = X(drum.x + drum.l / 2), dy = Y((S.topY(drum.x, 0) + S.lowY(drum.x, 0)) / 2), dh = (drum.d / 2) * ki, er = dh * 0.24;
  I.push(fill(`M${n(dl)} ${n(dy - dh)}H${n(dr)}A${n(er)} ${n(dh)} 0 0 1 ${n(dr)} ${n(dy + dh)}H${n(dl)}A${n(er)} ${n(dh)} 0 0 1 ${n(dl)} ${n(dy - dh)}Z`, { c: C.path, o: 0.2 }), stroke(`M${n(dl)} ${n(dy - dh)}H${n(dr)}M${n(dl)} ${n(dy + dh)}H${n(dr)}`, { w: 0.9, c: C.path }), el('ellipse', { cx: dl, cy: dy, rx: er, ry: dh, fill: 'none', stroke: C.path, 'stroke-width': 0.9 }), stroke(`M${n(dr)} ${n(dy - dh)}A${n(er)} ${n(dh)} 0 0 1 ${n(dr)} ${n(dy + dh)}`, { w: 0.9, c: C.path }));
  I.push(stroke(cut.edges, { w: 0.5, o: 0.9 }), stroke(cut.folds, { w: 0.5, o: 0.85 }), stroke(cut.outline, { w: 0.7, o: 0.8 }), glow(line([...prof, ...keel], true), { w: 1.5, c: '#cfe6ff', reach: 8, light: 0.7, core: null }));
  const name = (p, x, y, label, sub, anchor = 'middle') => { const above = y < yi, at2 = [X(p[0]), Y(p[1])]; I.push(stroke(line([at2, [x, y + (above ? (sub ? 20 : 7) : -13)]]), { w: 0.45, c: C.soft }), dot(...at2, 1.8, C.ink), text(x + (anchor === 'start' ? -4 : anchor === 'end' ? 4 : 0), y, label, { size: 12, c: '#fff', anchor }), sub ? text(x + (anchor === 'start' ? -4 : anchor === 'end' ? 4 : 0), y + 13.6, sub, { size: 10.4, anchor }) : ''); };
  name([S.finAt(0.5, 0.9)[0], S.finAt(0.5, 0.9)[1]], X(-10.4), 168, 'a fin, one of two', undefined, 'start'); name([6.5, 1.3], X(5.0), 196, 'the lift jet', 'holds the nose up over the deck');
  name([11.0, 1.35], X(11.4), 168, 'the cabin', 'you in front, two behind'); name([S.PROBE - 0.13, 0], X(S.PROBE - 0.5), 226, 'the probe', 'what the Ring takes hold of', 'end');
  name([-16.6, -0.5], X(-16.9), 404, 'the drive', 'five joints, to swing it down', 'start'); name([drum.x - 1.2, (S.topY(drum.x, 0) + S.lowY(drum.x, 0)) / 2 + 0.7], X(-3.6), 196, 'thirty tonnes, if it were water', 'thirty of the hull’s cubic metres'); name([G[1].x + 0.8, -0.55], X(-2.6), 404, 'the main legs', 'fold in, wheels to the middle'); name([G[0].x - 1.2, -0.45], X(8.2), 404, 'the nose leg', 'folds aft');
  book.page({ id: 'inside', title: 'Down the middle', where: { h: 500000 }, now: undefined, draw: art(I, 'The craft cut along its middle, nose to tail across the page'), body: [
    words(44, 92, 300, `<p>Everything blue is inside the skin: ${V.toFixed(0)} cubic metres, wings and all. The propellant would fill a tenth of it if it were as heavy as water. The best is lighter, and wants the room.</p>`),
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
  book.page({ id: 'apart', title: 'Everything that moves', where: { h: 500000 }, draw: art([...P, ...partNames({ place, gone, bone, crew, fan, fins, glassUp })], 'The craft taken apart along the ways its parts move'), body: [
    words(566, 40, 254, `<p>${cap9(say(S.BONES.length - 1))} pieces of her move by themselves. Everything else is one piece.</p>`),
  ] });

  // ---- the drive
  book.page({ id: 'drive', title: 'One impossible thing', where: { h: 0, dark: true }, light: 0.12, strip: 'level', draw: art(drive(model, K, E), 'The drive from beside it, swung from aft to straight down over the runway, and what its propellant buys against the best real rocket’s'), body: [
    words(44, 92, 300, `<p>Burn the best rocket propellant there is and it pushes with its own weight for ${cite('450', 'At 450 s, the best of chemical rockets')} seconds. This drive makes it ${thousands(K.isp)}. Nobody knows how.</p><p>It is the one thing in her that is made up outright.</p>`),
  ] });

  // ---- the ways it can move where there is nothing to push on
  book.page({ id: 'six', title: 'Six ways to go, three to turn', where: { h: 500000 }, now: state(E.end), draw: art(six(model), 'The craft with the six ways the small thrusters push it and the three ways they turn it, each with its key'), body: [
    words(44, 92, 214, `<p>Up here there is nothing to lean on and nothing to rub against. What you start, goes on.</p><p>Hold ${key('I')} for one second and you are going half a metre a second faster. Let go, and you still are. In a minute you will be thirty metres on. To stop, hold ${key('K')} for one second.</p><p>That is all of spaceflight, and it takes an evening to believe.</p>`),
    words(44, 420, 214, `<p class="fine">${S.thrusters().length} small ports do the pushing. With a hold on (${key('1')} to ${key('5')}) she stops her own turning when you let go.</p>`),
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

// The drive at one to twenty-eight, the craft parked on the page's own line: the last metres of her, the swing exposed five times, and the
// jet. Beside it, to one scale, what the thirty tonnes in the tanks buy: the rocket equation, at both.
function drive(model, K, E) {
  const { S } = model, out = [], k = 100, xt = 640, y0 = lineOf({ h: 0 })(0) + S.GROUND * k, x0 = xt - S.TAIL * k, D = Math.PI / 180, ground = lineOf({ h: 0 })(0);
  const keep = (p) => /^ductR/.test(model.bone(p)), mouth = (deg) => { const m = S.mouth(1, { swivel: deg * D }); return { p: [x0 + m.p[0] * k, y0 - m.p[1] * k], d: [m.d[0], -m.d[1]] }; };
  // the jet, straight down
  const m9 = mouth(90); for (const [w, spread, o] of [[74, 26, 0.09], [58, 12, 0.14], [40, 2, 0.26], [20, -6, 0.6]]) out.push(fill(line([[m9.p[0] - w, m9.p[1]], [m9.p[0] + w, m9.p[1]], [m9.p[0] + w + spread, ground], [m9.p[0] - w - spread, ground]], true), { c: w === 20 ? '#eaf5ff' : '#8fc8ff', o }));
  for (const [rx, ry, o] of [[250, 16, 0.05], [170, 10, 0.09], [100, 5.5, 0.18]]) out.push(el('ellipse', { cx: m9.p[0], cy: ground, rx, ry, fill: '#8fc8ff', 'fill-opacity': o }));
  [0, 22.5, 45, 67.5, 90].forEach((deg, i) => { const r = drawn(model.stand({ swivel: deg * D }, { keep }), VIEWS.side, { k, at: [x0, y0], res: 4 }), last = i === 4; out.push(`<g opacity="${[0.62, 0.3, 0.36, 0.44, 1][i]}">${lay(r, { solid: last ? 1 : 0.5, lit: last, w: 1.2 })}</g>`); });
  // the last of the hull, cut where the page ends
  const top = [], low = []; for (let x = S.TAIL; x <= S.TAIL + 2.6; x += 0.05) top.push([x0 + x * k, y0 - S.topY(x, 1.35) * k]); for (let x = S.TAIL + 2.6; x >= S.TAIL; x -= 0.05) low.push([x0 + x * k, y0 - S.lowY(x, 1.35) * k]);
  out.push(fill(line([...top, ...low], true), { c: SKIN }), stroke(line(top) + line([top[0], low[low.length - 1]]) + line(low), { w: 1.5 }));
  // the swing
  const arcs = []; for (let a = 0; a <= 90; a += 3) { const m = mouth(a); arcs.push([m.p[0] + m.d[0] * 26, m.p[1] + m.d[1] * 26]); }
  const cut90 = arcs.slice(0, -4); out.push(stroke(curve(cut90), { w: 0.7, c: C.ink }));
  for (const a of [0, 45]) { const m = mouth(a), q = (d) => [m.p[0] + m.d[0] * d, m.p[1] + m.d[1] * d]; out.push(stroke(line([q(26), q(34)]), { w: 0.7, c: C.ink }), text(q(43)[0], q(43)[1] + 4, `${a}°`, { size: 11, face: 'mono', c: C.ink, anchor: 'end' })); }
  out.push(text(m9.p[0] + 92, ground - 62, `${Math.round(K.thrust / 1000)} kN`, { size: 21, face: 'title', c: '#fff' }), text(m9.p[0] + 92, ground - 45, 'a fifth more than she weighs, tanks full', { size: 10.8 }), text(m9.p[0] + 92, ground - 31, `${say(90 / K.deck.SWIVEL_DPS)} seconds from aft to straight down`, { size: 10.8 }));
  if (Math.abs(K.thrust / (K.mass * K.G0) - 1.2) > 0.005) throw new Error('the drive is no longer a fifth more than the weight');
  // what the propellant buys, standing on the runway
  const buys = (isp, m1 = K.dry) => isp * K.G0 * Math.log(K.mass / m1), tall = (v) => (v / 14000) * 262, took = buys(K.isp, K.dry + E.orbit.prop);
  [['the best real rocket', buys(450), 62, C.ink], ['this drive', buys(K.isp), 214, C.path]].forEach(([name, v, x, c], i) => { const d = line([[x, ground - 1], [x, ground - tall(v)]]); out.push(i ? glow(d, { w: 7, c, reach: 10, core: null }) : stroke(d, { w: 7, c, cap: 'butt' }), text(x + 13, ground - tall(v) + (i ? 9 : -2), `${(v / 1000).toFixed(2)} km/s`, { size: 12, face: 'mono', c: '#fff' }), text(x + 13, ground - tall(v) + (i ? 24 : 12), name, { size: 10.8 })); });
  out.push(stroke(line([[44, ground - tall(took)], [334, ground - tall(took)]]), { w: 0.9, c: C.ink, dash: '6 4' }), text(44, ground - tall(took) - 7, `orbit took ${(took / 1000).toFixed(2)}`, { size: 12, c: '#fff' }));
  return out;
}

function six(model) {
  const { S } = model, k = 11, view = from(48, 24), at = [548, 300], out = [];
  const place = (p) => [at[0] + (p[0] * view.R[0] + p[1] * view.R[1] + p[2] * view.R[2]) * k, at[1] - (p[0] * view.U[0] + p[1] * view.U[1] + p[2] * view.U[2]) * k];
  const head = (a, b, c, size = 6) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; return fill(line([b, [b[0] - u[0] * size - u[1] * size * 0.42, b[1] - u[1] * size + u[0] * size * 0.42], [b[0] - u[0] * size + u[1] * size * 0.42, b[1] - u[1] * size - u[0] * size * 0.42]], true), { c }); };
  // the six ways: out along the craft's own axes, from outside its skin; those that begin behind it are drawn first
  const ways = [['I', 'ahead', [1, 0, 0], 20, 26.5], ['K', 'back', [-1, 0, 0], 20.5, 26.5], ['U', 'up', [0, 1, 0], 3, 14], ['M', 'down', [0, -1, 0], 4, 13.5], ['L', 'right', [0, 0, 1], 10.5, 17], ['J', 'left', [0, 0, -1], 10.5, 16]];
  const arrow = ([l, name, d, r0, r1]) => { const a = place(d.map((v) => v * r0)), b = place(d.map((v) => v * r1)), L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], c = [b[0] + u[0] * 19, b[1] + u[1] * 19]; return glow(line([a, [b[0] - u[0] * 4, b[1] - u[1] * 4]]), { w: 1.9, c: C.path, reach: 8 }) + head(a, b, C.path, 10) + keycap(c[0], c[1], l, { h: 25, size: 12.4, c: C.path, lit: 0.3 }) + text(c[0] + (u[0] < -0.4 ? -19 : 19), c[1] + 4, name, { size: 11.6, c: '#fff', anchor: u[0] < -0.4 ? 'end' : 'start' }); };
  // and the three turns: a piece of a ring about each axis, a key at each end of it, by the way that key turns her
  const about = (e1, e2, c, r, a0, a1) => { const p = []; for (let i = 0; i <= 60; i++) { const a = a0 + ((a1 - a0) * i) / 60; p.push(place([0, 1, 2].map((j) => c[j] + r * (Math.cos(a) * e1[j] + Math.sin(a) * e2[j])))); } return p; };
  const turn = (a, b, na, nb, p, sides) => { const end = (q, w, l, name, side) => { const L = Math.hypot(q[0] - w[0], q[1] - w[1]) || 1, c = [q[0] + ((q[0] - w[0]) / L) * 16, q[1] + ((q[1] - w[1]) / L) * 16]; out.push(head(w, q, C.ink, 9), keycap(...c, l, { h: 22, size: 11, c: C.ink }), text(c[0] + side[0], c[1] + side[1], name, { size: 10.6, c: C.ink, anchor: side[2] })); }; out.push(stroke(curve(p), { w: 1.4, c: C.ink })); end(p[60], p[56], a, na, sides[0]); end(p[0], p[4], b, nb, sides[1]); };
  out.push(arrow(ways[5]), arrow(ways[3]));
  const flying = model.stand({ gear: 0, probe: 1 });
  out.push(lay(drawn(flying, view, { k, at, curves: sections(S, Array.from({ length: 30 }, (_, i) => 15 - i)) }), { contour: 0.34 }));
  // the ports, and which way each one blows
  for (const t of S.thrusters()) { const a = place(t.p), b = place(t.p.map((v, i) => v + t.d[i] * 1.5)); out.push(stroke(line([a, b]), { w: 1.8, c: C.path, o: 0.26 }), stroke(line([a, b]), { w: 0.6, c: '#dff0ff', o: 0.95 }), dot(...a, 1.1, C.ink)); }
  out.push(arrow(ways[0]), arrow(ways[1]), arrow(ways[2]), arrow(ways[4]));
  turn('S', 'W', 'nose up', 'nose down', about([1, 0, 0], [0, 1, 0], [0, 0, 0], 22.6, -0.36, 0.4), [[16, 4, 'start'], [16, 4, 'start']]);
  turn('E', 'Q', 'yaw right', 'yaw left', about([1, 0, 0], [0, 0, 1], [0, 0, 0], 21.4, -0.72, 0.62), [[-15, 4, 'end'], [0, -16, 'middle']]);
  turn('D', 'A', 'bank right', 'bank left', about([0, 0, -1], [0, 1, 0], [-15.5, 0, 0], 10.6, 0.3, 1.24), [[-16, 4, 'end'], [0, 25, 'middle']]);
  return out;
}
