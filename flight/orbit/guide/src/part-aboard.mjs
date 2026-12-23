// part-aboard.mjs: inside the Ring, on foot. The ride down a spoke; why nothing falls straight; what walking does to your
// weight; the floor's plan. The walker, the ball and the plan are the walk's own core (orbit_walk.h). MIT.

import { art, key, number, see, steps, table, thousands, words } from './book.mjs';
import { axisX, axisY, frame, mark, thin, under } from './chart.mjs';
import { cite } from './facts.mjs';
import { PAGE, lineOf } from './horizon.mjs';
import { C, arc, cap, clip, curve, dim, dot, el, fill, glow, leader, line, n, polar, ringAt, spark, stroke, text } from './pen.mjs';
import { RING } from './ring-art.mjs';

const TAU = 2 * Math.PI;

export default function aboard(book, { F, E, K }) {
  book.part('Aboard');
  const R = F.ride, foot = F.foot, FLOOR = { ring: K.floor, span: RING.deck.arc }, bottom = R[R.length - 1];
  book.page({ id: 'aboard', title: 'Aboard', plate: 'floor', at: 'left:46pt;top:40pt', where: FLOOR, now: ['on the floor', '1.4 m/s', '1.00 g'], alt: 'On the Ring’s floor, looking spinward: the ground rises ahead and closes overhead',
    body: words(50, 104, 250, `<p>${key('Enter')}, once you are docked. The hatch opens on a room where you weigh as much as a cat. A lift takes you down five kilometres, though it never feels like down for long, and lets you out into a street.</p>`) });

  // ---- the ride
  const y0 = lineOf(FLOOR), xs = 600, top = 62, foot0 = y0(xs), kr = (foot0 - top) / (K.floor - 0), Y = (r) => top + r * kr, A = [];
  const w = 9;
  A.push(stroke(line([[xs - w, Y(RING.collar.r)], [xs - w, Y(K.floor)]]) + line([[xs + w, Y(RING.collar.r)], [xs + w, Y(K.floor)]]), { w: 0.5 }));
  { const z = []; for (let r = RING.collar.r, i = 0; r <= K.floor; r += 190, i++) z.push([xs + (i % 2 ? w : -w), Y(r)]); A.push(stroke(line(z), { w: 0.25, o: 0.6 })); }
  A.push(stroke(line([[xs - 24, Y(0)], [xs + 24, Y(0)]]), { w: 0.4, dash: '6 2 1.4 2' }), text(xs + 30, Y(0) + 3, 'the axis', { size: 9 }), stroke(line([[xs - 26, Y(RING.hub)], [xs + 26, Y(RING.hub)]]), { w: 0.6 }));
  // what the riders hang by: a plumb line at every twenty seconds, as long and as slanted as the core says they feel it
  const plumb = 62;
  for (let i = 0; i < R.length; i += 20) {
    const m = R[i], y = Y(m.liftR), s = m.feltS / K.G0, h = -m.feltH / K.G0, big = i % 60 === 0;
    A.push(stroke(line([[xs, y], [xs - s * -plumb, y + h * plumb]]), { w: big ? 1.6 : 0.9, c: C.path, o: big ? 1 : 0.55 }), dot(xs, y, big ? 2.2 : 1.3, C.ink));
    if (big && i) A.push(text(xs + 92, y + 3, `${(i / 60).toFixed(0)} min`, { size: 8.4, face: 'mono' }), text(xs + 136, y + 3, `${m.g.toFixed(2)} g`, { size: 8.4, face: 'mono', c: C.ink }), text(xs + 180, y + 3, `leaning ${Math.round((Math.atan2(Math.abs(m.feltS), Math.max(1e-6, -m.feltH)) * 180) / Math.PI)}°`, { size: 9 }));
  }
  A.push(text(xs + 92, Y(R[4].liftR) - 14, 'the lobby', { size: 9.4, c: C.ink }));
  const f = frame({ x: [0, 340], y: [0, 1.15], at: [84, 330, 440, 466] }), wt = thin(R.map((m) => [f.X(m.t), f.Y(m.g)]), 0.06), side = thin(R.map((m) => [f.X(m.t), f.Y(Math.abs(m.feltS) / K.G0)]), 0.06);
  A.push(under(wt, f.y0, { c: C.path, o: 0.09 }), glow(line(wt), { w: 1.7, c: C.path, reach: 8 }), stroke(line(side), { w: 1.2, c: C.ink, dash: '4 2.4' }), axisX(f, [0, 60, 120, 180, 240, 300], { fmt: (v) => `${v / 60} min` , name: '' }), axisY(f, [0.5, 1], { fmt: (v) => v.toFixed(1), rule: 0.12, name: 'g' }));
  A.push(text(f.X(176), f.Y(0.62), 'what you weigh', { size: 9.4, c: C.ink, anchor: 'end' }), text(f.X(300), f.Y(0.2), 'the push sideways', { size: 9.4, c: C.ink, anchor: 'end' }));
  book.page({ id: 'spoke', title: 'Down the spoke', where: FLOOR, now: ['in the lift', `${K.walk ? cite('16.9 m/s', 'the speed that holds it to 1.5 m/s², 16.9 m/s') : ''}`, '0.03 to 1.00 g'], draw: art(A, 'The lift’s ride down a spoke, with which way and how hard the riders are pulled'), body: [
    words(44, 96, 236, `<p>Five and a half minutes, hub to floor. You gain weight all the way, and all the way something leans on you from the side.</p><p>The lift is going down, but it is also being swept round, and faster the further out it gets. The wall has to speed you up. That is the push.</p>`),
    words(300, 96, 200, `<p>The blue lines are a weight on a string, held up in the car: which way it hangs, and how heavy it is in your hand. Near the hub it hangs nearer sideways than down.</p>`),
  ] });

  // ---- nothing falls straight
  book.page({ id: 'crooked', title: 'Nothing falls straight', where: FLOOR, now: ['in the lobby', '4.4 m/s', '0.03 g'], draw: art(crooked(foot, K), 'One leap in the hub’s lobby, seen from the lobby and from outside it'), body: [
    words(44, 84, 330, `<p><b>From inside.</b> Jump in the lobby (${key('Space')}) and you are in the air for ${foot.lobby.time.toFixed(0)} seconds. You go up ${foot.lobby.rise.toFixed(0)} metres, drift, and come down ${foot.lobby.along.toFixed(1)} metres from where you left.</p>`),
    words(470, 84, 350, `<p><b>From outside.</b> Nothing drifted. You left the floor with its speed and your own, and went in a straight line until the floor came round and met you.</p>`),
    words(44, 436, 776, `<p style="columns:2;column-gap:36pt">On the big floor the same thing is there, only small. A metre’s jump lands you ${(foot.floor.along * 1000).toFixed(0)} millimetres spinward. Drop a ball from two metres (${key('F')}) and it lands ${(Math.abs(foot.drop.along) * 1000).toFixed(0)} millimetres the other way. Stand there and drop it again. It is not the wind.</p>`),
  ] });

  // ---- on foot
  const p = foot.paces;
  book.page({ id: 'onfoot', title: 'On foot', where: FLOOR, now: ['on the floor', '1.4 m/s', `${p.walkWith.g.toFixed(3)} g`], draw: art([paces(foot, K), plan(foot, K)], 'What walking and running do to your weight, and the plan of the floor between two spokes'), body: [
    words(44, 96, 236, `<p>Walk the way the Ring turns and you go round faster than the floor, so you weigh more. Walk against it and you weigh less. At a run you can feel it in your knees.</p>`),
    words(44, 222, 236, `<p>${key('W')} ${key('S')} walk, ${key('A')} ${key('D')} step aside, the arrows or the mouse turn. ${key('Shift')} runs, ${key('Space')} jumps, ${key('E')} works a lift and the hatch, ${key('F')} drops a ball and ${key('G')} throws one.</p>`),
  ] });
}

function crooked(foot, K) {
  const out = [], path = foot.lobby.path, R0 = K.walk.LOBBY_M, k = 1.02, cy = 330;
  const lobby = (cx, o = 1) => [stroke(arc(cx, cy, R0 * k * 0.93, 0, TAU), { w: 0.5, o: 0.0 }), glow(arc(cx, cy, R0 * k, 0.55 * Math.PI, 1.45 * Math.PI), { w: 1, c: C.ring, reach: 7, light: 0.8 }), stroke(arc(cx, cy, R0 * k, -0.55 * Math.PI, 0.55 * Math.PI), { w: 0.6, c: C.ring, o: 0.6 })].join('');
  // the floor under the jumper is at the foot of the page: turn everything so that they start there
  const a0 = path[0].a, cxA = 236, cxB = 638, inside = (m) => polar(cxA, cy, m.r * k, Math.PI - (m.a - a0)), outside = (m) => polar(cxB, cy, m.r * k, Math.PI - (m.a - a0) - K.spin * (m.t - 0));
  out.push(lobby(cxA), lobby(cxB));
  for (const cx of [cxA, cxB]) out.push(stroke(line([[cx - 5, cy], [cx + 5, cy]]) + line([[cx, cy - 5], [cx, cy + 5]]), { w: 0.5, c: C.soft }));
  for (const [P, cx] of [[inside, cxA], [outside, cxB]]) {
    out.push(glow(curve(thin(path.map(P), 0.03)), { w: 1.8, c: C.path, reach: 9 }));
    for (let t = 0; t <= foot.lobby.time; t += 2) { const m = path.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)); out.push(dot(...P(m), 1.4, C.ink)); }
    out.push(dot(...P(path[0]), 2.8, C.ink), dot(...P(path[path.length - 1]), 2.8, C.ink));
  }
  // where the spot they left has got to, seen from outside
  const T = foot.lobby.time, spot = polar(cxB, cy, R0 * k, Math.PI - K.spin * T);
  out.push(ringAt(...spot, 3.6, { w: 0.9, c: C.ring }), leader([spot, [spot[0] - (spot[0] < cxB ? 16 : -16), spot[1] - 14], [spot[0] - (spot[0] < cxB ? 24 : -24), spot[1] - 14]], ['the spot you left,', 'carried round'], { size: 9, r: 0.1, anchor: spot[0] < cxB ? 'end' : 'start' }));
  const s = inside(path[0]), e = inside(path[path.length - 1]);
  out.push(text(s[0] + (e[0] < s[0] ? 10 : -10), s[1] + 15, 'up', { size: 9.2, c: C.ink, anchor: e[0] < s[0] ? 'start' : 'end' }), text(e[0] + (e[0] < s[0] ? -9 : 9), e[1] + 14, 'down', { size: 9.2, c: C.ink, anchor: e[0] < s[0] ? 'end' : 'start' }));
  const s2 = outside(path[0]), e2 = outside(path[path.length - 1]);
  out.push(text(s2[0] + 10, s2[1] + 15, 'up', { size: 9.2, c: C.ink }), text(e2[0] + (e2[0] < s2[0] ? -9 : 9), e2[1] + 15, 'down', { size: 9.2, c: C.ink, anchor: e2[0] < s2[0] ? 'end' : 'start' }));
  out.push(text(432, 420, 'a mark every two seconds', { size: 9, anchor: 'middle' }), dim([cxA - R0 * k, cy - R0 * k - 12], [cxA + R0 * k, cy - R0 * k - 12], '', { size: 8.4 }));
  return out;
}

function paces(foot, K) {
  const out = [], x0 = 560, y0 = 206, ks = 5600, P = foot.paces, X = (v) => x0 + v * 50, H = 66;
  out.push(text(330, 104, 'what a scale would say', { size: 9.8, c: C.ink }), stroke(line([[330, y0], [820, y0]]), { w: 0.7, c: C.soft, dash: '5 3.2' }), text(820, y0 + 13, 'standing still, 1.000 g', { size: 9, anchor: 'end' }));
  const law = []; for (let v = -4.4; v <= 4.4; v += 0.2) law.push([X(v), y0 - (((K.spin * K.floor + v) ** 2 / K.floor / K.G0) / ((K.spin * K.floor) ** 2 / K.floor / K.G0) - 1) * 1900]);
  out.push(stroke(curve(law), { w: 1.4, c: C.path }));
  for (const [q, name, a] of [[P.runAgainst, 'running against the spin', 'start'], [P.walkAgainst, 'walking against it', 'end'], [P.walkWith, 'walking with it', 'start'], [P.runWith, 'running with it', 'end']]) {
    const x = X(q.v), y = y0 - (q.g / P.still.g - 1) * 1900, up = q.g > 1, pct = `${up ? '+' : '−'}${Math.abs((q.g / P.still.g - 1) * 100).toFixed(1)} %`;
    out.push(dot(x, y, 3.3, C.night), dot(x, y, 2.1, C.ink), text(x + (a === 'start' ? 9 : -9), y + (up ? -6 : 14), name, { size: 9.2, c: C.ink, anchor: a }), text(x + (a === 'start' ? 9 : -9), y + (up ? -17 : 25), pct, { size: 8.6, face: 'mono', anchor: a }));
  }
  return out.join('');
}

// The floor unrolled between spoke 1 and spoke 2: everything solid on it, from the core's own list
function plan(foot, K) {
  const seg = (TAU * K.floor) / RING.spokes, x0 = 44, w = 776, k = w / (seg + 300), y0 = 398, X = (s) => x0 + (s + 150) * k, Y = (c) => y0 + c * k, out = [], H = RING.width / 2;
  out.push(fill(line([[X(-150), Y(-H)], [X(seg + 150), Y(-H)], [X(seg + 150), Y(H)], [X(-150), Y(H)]], true), { c: '#9fd6a8', o: 0.055 }));
  let blocks = '', parapets = '', posts = '', walls = '';
  const turn = TAU * K.floor;
  for (const [kind, s0, half, c0, c1] of foot.boxes) {
    let s = s0; while (s > turn - 160) s -= turn; if (s + half < -150 || s - half > seg + 150) continue;
    const r = `M${n(X(Math.max(-150, s - half)), 1)} ${n(Y(c0), 1)}H${n(X(Math.min(seg + 150, s + half)), 1)}V${n(Y(c1), 1)}H${n(X(Math.max(-150, s - half)), 1)}Z`;
    if (kind === 0) blocks += r; else if (kind === 1) parapets += r; else if (kind === 4 || kind === 5) walls += r; else posts += r;
  }
  out.push(fill(line([[X(-150), Y(-30)], [X(seg + 150), Y(-30)], [X(seg + 150), Y(30)], [X(-150), Y(30)]], true), { c: C.path, o: 0.2 }));
  const a = RING.deck.angle * (Math.PI / 180) * K.floor, h = RING.deck.arc / 2;
  out.push(fill(line([[X(a - h), Y(-H)], [X(a + h), Y(-H)], [X(a + h), Y(H)], [X(a - h), Y(H)]], true), { c: C.night }), fill(line([[X(a - h), Y(-H)], [X(a + h), Y(-H)], [X(a + h), Y(H)], [X(a - h), Y(H)]], true), { c: C.ring, o: 0.12 }));
  out.push(fill(blocks, { c: '#dfe7ee', o: 0.34 }), stroke(blocks, { w: 0.25, c: '#dfe7ee', o: 0.8 }), fill(parapets, { c: C.path, o: 0.7 }), fill(posts, { c: C.ink }), fill(walls, { c: C.ink, o: 0.8 }));
  out.push(stroke(line([[X(-150), Y(-H)], [X(seg + 150), Y(-H)]]) + line([[X(-150), Y(H)], [X(seg + 150), Y(H)]]), { w: 0.9 }));
  for (let p = 0; p < RING.deck.pads; p++) out.push(ringAt(X(a + (p - 1) * RING.deck.padSpacing), Y(0), RING.deck.padRadius * k, { w: 0.7, c: C.ink }));
  const lab = (s, t, an = 'middle') => out.push(text(X(s), Y(-H) - 7, t, { size: 9.2, c: C.ink, anchor: an }));
  lab(0, 'spoke 1', 'start'); lab(seg, 'spoke 2', 'end'); lab(a, 'the flight deck'); out.push(text(X(1300), Y(-H) - 7, 'town, and a canal down the middle', { size: 9.2, anchor: 'middle' }), dim([X(3700), Y(H) + 9], [X(4700), Y(H) + 9], '1 km', { size: 8.2 }));
  return out.join('');
}
