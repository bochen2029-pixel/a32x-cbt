// part-aboard.mjs: inside the Ring, on foot. The ride down a spoke; why nothing falls straight; what walking does to your
// weight; the floor's plan. The walker, the ball and the plan are the walk's own core (orbit_walk.h). MIT.

import { art, key, number, say, thousands, words } from './book.mjs';
import { thin } from './chart.mjs';
import { cite } from './facts.mjs';
import { PAGE, lineOf } from './horizon.mjs';
import { person } from './people.mjs';
import { C, arc, clip, dim, dot, el, fill, glow, keycap, line, linear, n, polar, ringAt, spark, stroke, text } from './pen.mjs';
import { chart } from './country.mjs';
import { RING } from './ring-art.mjs';
import { band } from './stars.mjs';

const TAU = 2 * Math.PI;

export default function aboard(book, { F, E, K, land }) {
  book.part('Aboard');
  const R = F.ride, foot = F.foot, FLOOR = { ring: K.floor, span: RING.deck.arc }, bottom = R[R.length - 1];
  book.page({ id: 'aboard', title: 'Aboard', plate: 'floor', at: 'left:46pt;top:40pt', where: FLOOR, now: ['on the floor', '1.4 m/s', '1.00 g'], alt: 'On the Ring’s floor, looking spinward: the ground rises ahead and closes overhead',
    body: words(50, 104, 250, `<p>${key('Enter')}, once you are docked. The hatch opens on a room where you weigh less than a cat. A lift takes you down five kilometres, and lets you out beside a canal, in a street that climbs away in both directions until it is overhead.</p>`) });

  if (land) maps(book, land, K, FLOOR);

  // ---- the ride, as the stars see it
  const turns = (K.spin * bottom.t) / TAU;
  book.page({ id: 'spoke', title: 'Down the spoke', where: FLOOR, now: ['in the lift', '16.9 m/s', '0.01 to 1.10 g'], draw: art(ride(R, K), 'The lift’s way from the hub to the floor as the stars see it: a spiral, with its riders at every minute, leaning'), body: [
    words(44, 92, 234, `<p>Five and a half minutes, hub to floor. You gain weight all the way, and all the way something leans on you from the side.</p>
      <p>The lift only goes down. But the spoke it goes down is turning, and by the time you step out you have been round ${say(Math.floor(turns))} times and a third, faster and faster. The wall of the car has to speed you up, and you lean against it.</p>
      <p>It keeps to ${cite('16.9 m/s', 'the speed that holds it to 1.5 m/s², 16.9 m/s')} so that you can bear it.</p>`),
  ] });
  if (Math.abs(turns - 2.35) > 0.06) throw new Error(`the ride is ${turns.toFixed(2)} turns, not two and a third`);

  book.page({ id: 'window', title: 'The window', plate: 'lift', at: 'left:46pt;top:40pt', quietly: true, where: FLOOR, alt: 'From the lift’s car, the Ring’s floor two kilometres below',
    body: words(50, 104, 236, `<p>The car has a window. Two kilometres to go, and you can already see that the ground runs uphill both ways.</p>`) });

  // ---- nothing falls straight
  book.page({ id: 'crooked', title: 'Nothing falls straight', where: FLOOR, now: ['in the lobby', '4.4 m/s', '0.03 g'], draw: art(crooked(foot, K), 'One leap in the hub’s lobby, seen from the lobby and from outside it'), body: [
    words(44, 88, 344, `<p><b>From inside.</b> Jump in the lobby (${key('Space')}) and you are in the air for ${foot.lobby.time.toFixed(0)} seconds. You go up ${foot.lobby.rise.toFixed(0)} metres, drift, and come down ${foot.lobby.along.toFixed(1)} metres from where you left.</p>`),
    words(446, 88, 374, `<p><b>From outside.</b> Nothing drifted. You left the floor with its speed and your own, and went in a straight line until the floor came round and met you.</p>`),
    words(44, 480, 372, `<p class="fine" style="font-size:9.8pt">On the big floor the same thing is there, only small. A metre’s jump lands you ${(foot.floor.along * 1000).toFixed(0)} millimetres spinward.</p>`),
    words(446, 480, 374, `<p class="fine" style="font-size:9.8pt">Drop a ball from two metres (${key('F')}) and it lands ${(Math.abs(foot.drop.along) * 1000).toFixed(0)} millimetres the other way. Nothing pushed either of them.</p>`),
  ] });

  // ---- on foot
  const p = foot.paces;
  book.page({ id: 'onfoot', title: 'On foot', where: { h: 0, dark: true }, light: 0.12, tone: C.ring, strip: 'level', now: undefined, draw: art(paces(foot, K), 'Five people on the Ring’s floor, running and walking against its turning, standing, walking and running with it, and what each weighs more or less'), body: [
    words(44, 92, 372, `<p>Walk the way the Ring turns and you go round faster than the floor, so you weigh more. Walk against it and you weigh less. At a run you can feel it in your knees.</p>`),
  ] });

  // ---- out on the deck, and up out of its air
  const M = F.mast; if (!M) return;
  book.page({ id: 'stepout', title: 'Down the ladder', plate: 'stepout', at: 'left:222pt;top:34pt;font-size:42pt', where: FLOOR, now: ['on the deck', '1.00 g'], alt: 'On foot on the flight deck, under the craft’s nose, the rim wall and the country beyond it climbing away',
    body: words(224, 88, 196, `<p>There is another way in. Land on a pad, shut the drive down and press ${key('Enter')}. There is a ladder, and at its foot there is air. The country begins at the end of the deck, through a gate.</p>`) });
  const top = M.up.reduce((a, b) => (b.h > a.h ? b : a)), at40 = M.pressure / M.floor;
  book.page({ id: 'mast', title: 'Out of the top of the sky', where: { h: 0, dark: true }, light: 0, tone: C.ring, strip: 'level', now: undefined, bright: true, draw: art(mast(M, F.ringAir, K), 'The mast on the flight deck to scale, with a person on the deck, on each of its gratings and on its ladder where the hands stop; behind it the Ring’s air, as thick as it is at each height'), body: [
    words(44, 92, 312, `<p>The Ring’s air is thirty metres deep. Over that a field holds it down, and in twenty metres more there is none. By the hangar stands a mast, and it is ${M.plan.mast} metres tall. So you can climb out of the sky on your own feet.</p>
      <p>${key('E')} at its foot is the ladder and ${key('W')} is up. ${key('E')} again steps off onto a grating. As the air goes, so does your breath, and when that is gone your hands bring you down to where there is some. Nobody is lost.</p><p>${key('E')} at the craft’s own ladder takes you back aboard, and she flies on from where you left her.</p>`),
  ] });
  if (Math.abs(M.breath - 22) > 1.5 || at40 < 0.2 || at40 > 0.27 || Math.abs(top.h - 44.1) > 0.5) throw new Error('the mast is no longer the one the words describe');
}

// The deck's mast and the back of its hangar, seen from the deck's middle, and the air behind them as thick as it is.
function mast(M, air, K) {
  const out = [], P = M.plan, k = 9.6, y0 = lineOf({ h: 0 })(0), x0 = 560, Y = (h) => y0 - h * k, X = (s) => x0 - (s - P.mastS) * k, tall = P.tall * k, side = P.mastW * k;
  // the sky: this air's density at each height, and over it the stars
  const DENS = 3, top = air.reduce((a, b) => (b[DENS] > 0 ? b[0] : a), 0), sigma = (h) => { const q = air.find((a) => a[0] >= h); return q ? q[DENS] / air[0][DENS] : 0; };
  out.push(`<defs>${linear('mast-air', [0, y0], [0, Y(top + 0.5)], air.filter((a) => a[0] <= top + 0.5 && a[0] % 2 === 0 || a[0] === top + 0.5).map((a) => [a[0] / (top + 0.5), '#3a7fd0', 0.78 * sigma(a[0])]))}</defs>`);
  out.push(band([0, -40, 864, 560], { to: 4.4, size: 0.9, fade: (x, y) => Math.max(0, 1 - 1.15 * sigma((y0 - y) / k)) }), el('rect', { x: 0, y: Y(top + 0.5), width: PAGE.w, height: y0 - Y(top + 0.5), fill: 'url(#mast-air)' }));
  // the hangar, its near wall taken away: the bench along its back wall, and what was left running there
  const hx = X(P.hangarS0), hy = Y(P.hangarTall), wall = 0.5 * k; out.push(fill(line([[-4, hy], [hx, hy], [hx, y0], [-4, y0]], true), { c: '#080c12', o: 0.93 }), stroke(line([[-4, hy], [hx, hy], [hx, y0]]), { w: 1.3 }), stroke(line([[-4, hy + wall], [hx - wall, hy + wall], [hx - wall, y0]]), { w: 0.5, c: C.soft }));
  for (let x = hx - 6 * k; x > -4; x -= 6 * k) out.push(stroke(line([[x, hy + wall], [x, hy + wall + 7], [x - 3 * k, hy + wall], [x - 6 * k, hy + wall + 7]]), { w: 0.45, c: C.soft, o: 0.8 }));
  const bench = Y(0.9), sx = hx - wall - 1.0 * k; out.push(stroke(line([[hx - wall, bench], [hx - wall - 1.7 * k, bench], [hx - wall - 1.7 * k, y0]]), { w: 0.8 }), el('ellipse', { cx: sx - 6, cy: bench - 5, rx: 34, ry: 24, fill: '#6fe08a', 'fill-opacity': 0.07 }), el('ellipse', { cx: sx - 4, cy: bench - 5, rx: 18, ry: 14, fill: '#6fe08a', 'fill-opacity': 0.12 }), fill(line([[sx + 4, bench], [sx - 3, bench], [sx - 4.2, bench - 8.6], [sx + 3, bench - 8.6]], true), { c: '#0c1410' }), stroke(line([[sx - 3, bench - 0.6], [sx - 4.2, bench - 8.4]]), { w: 1.8, c: '#8dffab' }), stroke(line([[sx - 3, bench], [sx + 4, bench], [sx + 3, bench - 8.6], [sx - 4.2, bench - 8.6]], true), { w: 0.6 }));
  out.push(person(sx - 25, y0 - 0.6, tall, { c: '#e6f2ea' }), text(sx - 44, y0 - 40, 'Something was left running in here.', { size: 11, c: C.ink, anchor: 'end' }), text(sx - 44, y0 - 26, 'Let it run a while.', { size: 11, c: C.ink, anchor: 'end' }));
  // the mast, its ladder on the side that faces you, and its two gratings
  const bays = []; for (let h = 0; h < P.mast; h += 2) { const a = Y(h), b = Y(Math.min(P.mast, h + 2)), f = (h / 2) % 2; bays.push(line([[x0 - side, a], [x0 + side, a]]), line(f ? [[x0 - side, a], [x0 + side, b]] : [[x0 + side, a], [x0 - side, b]])); }
  out.push(fill(line([[x0 - side, y0], [x0 + side, y0], [x0 + side, Y(P.mast)], [x0 - side, Y(P.mast)]], true), { c: '#0a1420', o: 0.55 }), stroke(bays.join(''), { w: 0.5, o: 0.75 }), stroke(line([[x0 - side, y0], [x0 - side, Y(P.mast)], [x0 + side, Y(P.mast)], [x0 + side, y0]]), { w: 1.3 }));
  const rungs = []; for (let h = 0.3; h < P.mast - 0.4; h += 0.3) rungs.push(line([[x0 - 2.4, Y(h)], [x0 + 2.4, Y(h)]])); out.push(stroke(rungs.join(''), { w: 0.4, c: '#fff', o: 0.9 }), stroke(line([[x0 - 2.4, y0], [x0 - 2.4, Y(P.mast)]]) + line([[x0 + 2.4, y0], [x0 + 2.4, Y(P.mast)]]), { w: 0.6, c: '#fff' }));
  for (const h of [P.mastLow, P.mastHigh]) { const w = P.grate * k, y = Y(h), r = Y(h + 1.1); out.push(stroke(line([[x0 - w, y], [x0 + w, y]]), { w: 2, c: '#fff' }), stroke(line([[x0 - w, y], [x0 - w, r], [x0 + w, r], [x0 + w, y]]) + line([[x0 - w / 2, y], [x0 - w / 2, r]]) + line([[x0 + w / 2, y], [x0 + w / 2, r]]) + line([[x0 - w, (y + r) / 2], [x0 + w, (y + r) / 2]]), { w: 0.55 })); }
  out.push(spark(x0, Y(P.mast) - 3, { r: 1.8, c: C.alarm, reach: 9 }));
  const hands = M.up.reduce((a, b) => (b.h > a.h ? b : a));
  out.push(person(x0 + 60, y0 - 0.6, tall, { pose: 'walk', flip: true }), person(x0 + 15, Y(P.mastLow) - 1, tall), person(x0 - 15, Y(P.mastHigh) - 1, tall), fill(line([[x0 - side + 1, Y(hands.h) + 3], [x0 + side - 1, Y(hands.h) + 3], [x0 + side - 1, Y(hands.h) - tall * 1.14], [x0 - side + 1, Y(hands.h) - tall * 1.14]], true), { c: '#0a1420', o: 0.86 }), person(x0, Y(hands.h), tall, { pose: 'climb' }));
  // what there is left at each height, written there
  const pc = (h) => { const q = M.up.find((m) => m.h >= h - 0.01); return q; }, row = (h, a, b, dy = 0) => { const y = Y(h); out.push(stroke(line([[x0 + 30, y], [x0 + 46, y + dy]]), { w: 0.5, c: C.soft }), text(x0 + 51, y + dy + 1.5, a, { size: 12.4, face: 'text', c: '#fff' }), text(x0 + 51, y + dy + 15.5, b, { size: 10.6, c: C.ink })); };
  row(hands.h, `${hands.h.toFixed(0)} metres, and the hands stop`, `${(hands.p / 1000).toFixed(0)} kilopascals. At the top there is nothing.`, -6);
  row(P.mastHigh, `The upper grating`, `${(M.pressure / 1000).toFixed(0)} kilopascals. Your breath lasts ${say(M.breath)} seconds.`, 14);
  row(30, 'Thirty metres: the air begins to go', `Still ${(pc(30).p / 1000).toFixed(0)} kilopascals, but not for long.`);
  row(P.mastLow, 'The lower grating', `As much as on the deck. Stay as long as you like.`);
  // a ball let go thirty metres up
  const f = M.falls[M.falls.length - 1], bx = 822, way = (p) => [bx - p[0] * k, Y(p[1])], last = f.path[f.path.length - 1]; out.push(stroke(line([[bx, Y(f.h)], [bx, y0]]), { w: 0.5, c: C.soft, dash: '2 3' }), glow(line(thin(f.path.map(way), 0.03)), { w: 1.2, c: C.path, reach: 5 }));
  for (let i = 0; i < f.path.length; i += 12) out.push(dot(...way(f.path[i]), 1.5, '#fff')); out.push(dot(...way(last), 2.2, '#fff'), text(way(last)[0] - 10 - 18, y0 - 66, 'a ball let go', { size: 10.4, anchor: 'end' }), text(way(last)[0] - 28, y0 - 53, 'thirty metres up lands', { size: 10.4, anchor: 'end' }), text(way(last)[0] - 28, y0 - 40, `${Math.abs(f.along).toFixed(1)} m antispinward`, { size: 10.4, anchor: 'end', c: C.ink }));
  out.push(dim([196, y0 + 32], [196 + 10 * k, y0 + 32], '10 m', { size: 9.6 }), text(196 + 10 * k + 14, y0 + 36, 'Seen from the deck’s middle. Spinward is to the left.', { size: 10.4 })); void K;
  return out;
}

// The leap, twice, at one scale. Inside, the floor stands still and the leap is a lopsided arch. Outside, the leap is the
// straight line it always was, laid level here, and it is the floor that comes round under it.
function crooked(foot, K) {
  const out = [], path = foot.lobby.path, R0 = K.walk.LOBBY_M, k = 1.0, foot0 = 446, cy = foot0 - R0 * k, T = foot.lobby.time, a0 = path[0].a, turn = K.spin * T + foot.lobby.along / R0;
  const cxA = 216, cxB = 638, floor = (cx) => glow(arc(cx, cy, R0 * k, 0, TAU), { w: 1.1, c: C.ring, reach: 8 });
  // both turned so that the jump lies evenly about the foot of the circle: inside by half its reach, outside by half the whole sweep
  const inside = (m) => polar(cxA, cy, m.r * k, Math.PI + foot.lobby.along / R0 / 2 - (m.a - a0)), outside = (m) => polar(cxB, cy, m.r * k, Math.PI + turn / 2 - (m.a - a0) - K.spin * m.t);
  for (const [cx, P] of [[cxA, inside], [cxB, outside]]) {
    out.push(floor(cx), stroke(line([[cx - 5, cy], [cx + 5, cy]]) + line([[cx, cy - 5], [cx, cy + 5]]), { w: 0.5, c: C.soft }));
    out.push(glow(line(thin([...path.slice(0, -1).map(P), P(path[path.length - 1])], 0.02)), { w: 1.8, c: C.path, reach: 9 }));
    for (let t = 0; t <= T; t += 2) { const m = path.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)); out.push(dot(...P(m), 1.2, C.ink)); }
    out.push(dot(...P(path[0]), 2.8, C.ink), dot(...P(path[path.length - 1]), 2.8, C.ink));
  }
  out.push(text(cxA + 10, cy + 3, 'the axis', { size: 9 }));
  const s = inside(path[0]), e = inside(path[path.length - 1]), s2 = outside(path[0]), e2 = outside(path[path.length - 1]), right = e[0] > s[0] ? 1 : -1;
  out.push(text(s[0] - right * 8, s[1] + 17, 'up', { size: 9.6, c: C.ink, anchor: 'middle' }), text(e[0] + right * 8, e[1] + 17, 'down', { size: 9.6, c: C.ink, anchor: 'middle' }));
  out.push(text(s2[0] - right * 4, s2[1] + 20, 'up', { size: 9.6, c: C.ink, anchor: 'middle' }), text(e2[0] + right * 4, e2[1] + 20, 'down', { size: 9.6, c: C.ink, anchor: 'middle' }));
  // where the spot they left has got to, seen from outside, and the way it went
  const spot = polar(cxB, cy, R0 * k, Math.PI + turn / 2 - K.spin * T), A0 = Math.PI + turn / 2;
  out.push(ringAt(...spot, 3.8, { w: 1, c: C.ring }), stroke(arc(cxB, cy, R0 * k + 13, A0 - 0.09, A0 - K.spin * T), { w: 0.7, c: C.ring }), text(cxB - right * 14, foot0 + 27, 'the spot you left, carried round', { size: 9.4, c: C.ink, anchor: 'middle' }));
  const tip = polar(cxB, cy, R0 * k + 13, A0 - K.spin * T), back = [0.028, -0.0].map((d) => d); out.push(fill(line([tip, polar(cxB, cy, R0 * k + 10.4, A0 - K.spin * T + back[0]), polar(cxB, cy, R0 * k + 15.6, A0 - K.spin * T + back[0])], true), { c: C.ring }));
  out.push(dim([402, 340], [402 + 50 * k, 340], '50 m', { size: 8.4 }), text(427, 312, ['a mark every', 'two seconds'][0], { size: 9, anchor: 'middle' }), text(427, 323.5, 'two seconds', { size: 9, anchor: 'middle' }));
  return out;
}

// The keys of the walk; and five people on the floor, at one scale, with what the walk's own core says the floor pushes back with.
function paces(foot, K) {
  const out = [], y0 = lineOf({ h: 0 })(0), P = foot.paces, tall = 128;
  [['W', 'on'], ['S', 'back'], ['A', 'aside'], ['D', 'aside'], ['Shift', 'run'], ['Space', 'jump'], ['E', 'lift, hatch'], ['F', 'drop a ball'], ['G', 'throw one']].reduce((x, [k, does]) => { const w = Math.max(28, k.length * 7 + 15), wide = Math.max(w, does.length * 5.1); out.push(keycap(x + w / 2, 196, k, { h: 28, w, size: 13 }), text(x, 226, does, { size: 10.6 })); return x + wide + 15; }, 44);
  out.push(text(546, 200, 'The arrows, or the mouse, turn you.', { size: 10.6 }));
  const five = [[P.runAgainst, 112, 'run', true, 'running against it'], [P.walkAgainst, 272, 'walk', true, 'walking against it'], [P.still, 432, 'stand', false, 'standing'], [P.walkWith, 592, 'walk', false, 'walking with it'], [P.runWith, 752, 'run', false, 'running with it']];
  for (const [q, x, pose, flip, name] of five) {
    const d = (q.g / P.still.g - 1) * 100, still = q === P.still; out.push(person(x, y0 - 2, tall, { pose, flip, c: still ? '#fff' : C.ink }));
    out.push(text(x, y0 - tall - 38, still ? 'nothing' : `${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(1)} %`, { size: 27, face: 'title', c: '#fff', anchor: 'middle' }), text(x, y0 - tall - 20, name, { size: 11, c: C.ink, anchor: 'middle' }), still ? '' : text(x, y0 + 20, `${Math.abs(q.v).toFixed(1)} m/s`, { size: 9.6, face: 'mono', anchor: 'middle' }));
  }
  out.push(glow(line([[330, 268], [520, 268]]), { w: 1.2, c: C.ring, reach: 6 }), fill(line([[532, 268], [518, 263], [518, 273]], true), { c: C.ring }), text(320, 272, 'the way the floor is going, and you on it', { size: 11, c: C.ink, anchor: 'end' }));
  return out;
}

// The lift's way as the stars see it: down the spoke at its own pace while the spoke goes round. The cars are drawn large, a rider in
// each standing as the core says they feel the pull: along it, whichever way it comes.
function ride(R, K) {
  const out = [], cx = 560, cy = 282, k = 236 / K.floor, at = (m) => polar(cx, cy, m.liftR * k, K.spin * m.t - 0.45), T = R[R.length - 1].t;
  out.push(fill(arc(cx, cy, K.floor * k + 5, 0, TAU) + arc(cx, cy, RING.rim * k, 0, TAU), { c: C.ring, o: 0.08, rule: 'evenodd' }), stroke(arc(cx, cy, RING.rim * k, 0, TAU), { w: 0.5, o: 0.6 }), glow(arc(cx, cy, K.floor * k, 0, TAU), { w: 1.6, c: C.ring, reach: 11 }), el('circle', { cx, cy, r: RING.hub * k, fill: '#0c1420', stroke: C.ink, 'stroke-width': 0.8 }));
  out.push(glow(line(thin(R.map(at), 0.04)), { w: 1.7, c: C.path, reach: 9 }));
  for (let t = 10; t < T; t += 10) out.push(dot(...at(R.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a))), 1.1, C.ink));
  // the spoke itself where it stood as they set out, and as they stepped off
  for (const [t, o] of [[0, 0.35], [T, 0.8]]) { const a = K.spin * t - 0.45; out.push(stroke(line([polar(cx, cy, RING.collar.r * k, a), polar(cx, cy, K.floor * k, a)]), { w: 1.1, o, dash: t ? undefined : '4 3' })); }
  for (const t of [60, 120, 180, 240, 300]) {
    const m = R.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)), [x, y] = at(m), a = K.spin * m.t - 0.45, o = [Math.sin(a), -Math.cos(a)], s = [Math.cos(a), Math.sin(a)], h = 21;
    const corner = (i, j) => [x + s[0] * i * h + o[0] * j * h, y + s[1] * i * h + o[1] * j * h], box = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
    // the pull they feel, along the spin and outward; they stand along it, head the other way
    const pull = [m.feltS * s[0] - m.feltH * o[0], m.feltS * s[1] - m.feltH * o[1]], L = Math.hypot(...pull), lean = (Math.atan2(-pull[0] / L, pull[1] / L) * 180) / Math.PI, off = (Math.atan2(Math.abs(m.feltS), -m.feltH) * 180) / Math.PI, feet = corner(Math.sign(m.feltS) * Math.min(0.7, Math.tan((off * Math.PI) / 180) * 0.5), 0.94);
    out.push(fill(line(box, true), { c: '#0b1420' }), stroke(line(box, true), { w: 1.1 }), stroke(line([corner(-1, 1), corner(1, 1)]), { w: 2.6, c: '#fff' }), person(feet[0], feet[1], 33, { lean, c: '#ffd9a8' }));
    const lab = polar(x, y, 0, 0), out9 = m.liftR * k > 150 ? -1 : 1, q = [x + o[0] * out9 * 40, y + o[1] * out9 * 40], an = q[0] > x + 8 ? 'start' : q[0] < x - 8 ? 'end' : 'middle'; out.push(text(q[0], q[1], `${(t / 60).toFixed(0)} min`, { size: 11, c: '#fff', anchor: an }), text(q[0], q[1] + 13.4, `${m.g.toFixed(2)} g, ${off.toFixed(0)}° over`, { size: 10, face: 'mono', c: C.ink, anchor: an }));
  }
  return out;
}

// ---- the country: once as the hub sees it, bent round into the wheel, and once unrolled ----------------------------
function maps(book, A, K, FLOOR) {
  const { G, L } = A, S = G.SPOKE_S, art1 = [], kr = 0.0428, cx = 576, cy = 268, R0 = K.floor * kr;
  // the port's side of the floor is the outer edge: from the port it is the nearer, and so the larger circle
  const T = (s, c) => { const a = s / K.floor, r = R0 - c * kr; return [cx + r * Math.sin(a), cy - r * Math.cos(a)]; }, inner = R0 - G.EDGE * kr;
  art1.push(glow(arc(cx, cy, R0, 0, TAU), { w: 2 * G.EDGE * kr, c: C.ring, reach: 12, light: 0.5, core: null, o: 0.05 }), chart(A, T, { k: kr, bend: 60 }));
  for (let i = 0; i < RING.spokes; i++) { const a = (i * S) / K.floor, p = polar(cx, cy, inner - 3, a), q = polar(cx, cy, inner - 13, a); art1.push(stroke(line([p, q]), { w: 0.7, c: C.soft })); const t = polar(cx, cy, inner - 21, a); art1.push(text(t[0], t[1] + 3, String(i + 1), { size: 8.4, face: 'mono', anchor: 'middle' })); }
  G.REACHES.forEach((r, i) => { const a = ((i + 0.5) * S) / K.floor, [x, y] = polar(cx, cy, inner - 11, a), side = Math.sin(a) > 0; art1.push(text(x + (side ? -3 : 3), y + (Math.abs(Math.cos(a)) < 0.3 ? 4 : Math.cos(a) > 0 ? 10 : 0), r.name, { size: 13, face: 'title', c: '#fff', anchor: side ? 'end' : 'start' })); });
  const pad = T(G.DECK_S, 0), out9 = polar(cx, cy, R0 + G.EDGE * kr + 8, G.DECK_S / K.floor);
  art1.push(text(out9[0] + 4, out9[1] + 2, 'the flight deck', { size: 9.4, c: C.ink }), stroke(arc(cx, cy, inner - 62, -0.22, 0.2), { w: 0.6, c: C.soft }), fill(line([polar(cx, cy, inner - 65, 0.2), polar(cx, cy, inner - 59, 0.2), polar(cx, cy, inner - 62, 0.24)], true), { c: C.soft }), text(cx, cy - inner + 78, 'spinward', { size: 9, anchor: 'middle' }));
  art1.push(dim([cx - 1000 * kr, cy + 62], [cx + 1000 * kr, cy + 62], '2 km', { size: 8.4 }));
  book.page({ id: 'country', title: 'A country with no ends', where: FLOOR, draw: art(art1, 'The whole floor of the Ring as a map, bent round as it is seen from the hub: six reaches, one river, the towns lit'), body: [
    `<div class="t" style="left:44pt;top:158pt;width:214pt"><p>The floor of the Ring, as it reads from the hub: like a dial. It is ${(G.ROUND / 1000).toFixed(1)} kilometres round and ${Math.round(2 * G.EDGE)} metres across, and if you set out along it after breakfast you will be back for dinner, from the other side.</p><p>One river runs the whole way round. It cannot run downhill for ever, so at the foot of each spoke a weir lifts it and lets it start again.</p></div>`,
    number(44, 330, thousands(L.houses.length), '', `roofs, in two towns and ${say(new Set(A.villages.map((v) => v.name).filter((q) => !/^the /.test(q))).size)} villages`, { w: 100, kind: 'chosen' }), number(156, 330, String(L.bridges.length), '', 'bridges, and one river', { w: 100, kind: 'chosen' }),
  ] });
  // unrolled: three reaches to a page, walking spinward from spoke 1
  const k = 776 / S, E9 = G.LAND + 12, tall = 2 * E9 * k, lakes = G.LAKES.filter((l) => !/pool/.test(l.name)), said = new Set();
  [[0, 1, 2], [3, 4, 5]].forEach((three, p) => {
    const D = [];
    three.forEach((i, r) => {
      const y0 = 91 + r * (tall + 5.5), s0 = i * S, U = (s, c) => [44 + (s - s0) * k, y0 + (c + E9) * k], id = `reach-${i}`, at9 = (s) => 44 + (s - s0) * k;
      D.push(`<defs>${clip(id, `M44 ${n(y0 - 1)}h776v${n(tall + 2)}h-776Z`)}</defs><g clip-path="url(#${id})">${chart(A, U, { s0, s1: s0 + S, k, edge: E9 })}</g>`);
      const name = (x, y, t, o) => D.push(text(x, y, t, { size: 8.8, ...o }).replace('<text', '<text stroke="#0c1712" stroke-width="2.2" stroke-opacity="0.75" paint-order="stroke"'));
      D.push(text(52, y0 + 20, G.REACHES[i].name, { size: 14, face: 'title', c: '#fff' }).replace('<text', '<text stroke="#0c1712" stroke-width="2.6" stroke-opacity="0.8" paint-order="stroke"'));
      for (const l of lakes) if (l.s >= s0 && l.s < s0 + S && l.a > 60 && !said.has(l.name + l.s)) { said.add(l.name + l.s); const [x, y] = U(l.s, l.c); if (l.a * k > 15) name(x, y + 3 + (l.name === 'the round basin' ? 30 : l.name === 'the basin' ? 34 : /Lake$/.test(l.name) ? 14 : 0), l.name, { c: '#a9d6f5', anchor: 'middle' }); }
      for (const v of A.villages) if (v.s >= s0 && v.s < s0 + S && !lakes.some((l) => l.name === v.name)) { const [x, y] = U(v.s, v.c < 0 ? v.foot : v.top); name(x, y + (v.c < 0 ? 15 : -8), v.name, { c: '#ffe0b0', anchor: 'middle' }); }
      if (i === 0) { name(at9(G.DECK_S), y0 + tall / 2 - 13, 'the flight deck', { c: C.ink, anchor: 'middle' }); }
    });
    book.page({ id: `walkmap${p + 1}`, title: p ? 'And home again' : 'Setting out spinward', short: p ? undefined : 'The map, two pages', quietly: p > 0, where: FLOOR, now: [`one to ${thousands(Math.round(72 / 0.0254 / k / 100) * 100)}`], draw: art(D, `The floor of the Ring unrolled, from spoke ${three[0] + 1} to spoke ${(three[2] + 1) % 6 + 1}`), body: words(p ? 330 : 420, 40, p ? 490 : 400, p ? `<p class="fine">From the Round Town by the woods and the gardens to the canal you started on. The left end of the first strip on the page before joins the right end of the last one here.</p>` : `<p class="fine">Half the way round, three reaches of ${(S / 1000).toFixed(1)} kilometres, one under another. The end of each strip is the start of the next. The town faces the deck as a theatre faces its stage: the ground rises behind it, so every row sees the landings.</p>`) });
  });
}
