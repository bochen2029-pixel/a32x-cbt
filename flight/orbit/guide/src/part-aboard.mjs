// part-aboard.mjs: inside the Ring, on foot. The ride down a spoke; why nothing falls straight; what walking does to your
// weight; the floor's plan. The walker, the ball and the plan are the walk's own core (orbit_walk.h). MIT.

import { art, key, number, say, see, steps, table, thousands, words } from './book.mjs';
import { axisX, axisY, frame, mark, thin, under } from './chart.mjs';
import { cite } from './facts.mjs';
import { PAGE, lineOf } from './horizon.mjs';
import { C, arc, cap, clip, curve, dim, dot, el, fill, glow, leader, line, n, polar, ringAt, spark, stroke, text } from './pen.mjs';
import { chart } from './country.mjs';
import { RING } from './ring-art.mjs';

const TAU = 2 * Math.PI;

export default function aboard(book, { F, E, K, land }) {
  book.part('Aboard');
  const R = F.ride, foot = F.foot, FLOOR = { ring: K.floor, span: RING.deck.arc }, bottom = R[R.length - 1];
  book.page({ id: 'aboard', title: 'Aboard', plate: 'floor', at: 'left:46pt;top:40pt', where: FLOOR, now: ['on the floor', '1.4 m/s', '1.00 g'], alt: 'On the Ring’s floor, looking spinward: the ground rises ahead and closes overhead',
    body: words(50, 104, 250, `<p>${key('Enter')}, once you are docked. The hatch opens on a room where you weigh less than a cat. A lift takes you down five kilometres, and lets you out beside a canal, in a street that climbs away in both directions until it is overhead.</p>`) });

  if (land) maps(book, land, K, FLOOR);

  // ---- the ride
  const y0 = lineOf(FLOOR), xs = 600, top = 62, foot0 = y0(xs), kr = (foot0 - top) / (K.floor - 0), Y = (r) => top + r * kr, A = [];
  const w = 9;
  A.push(stroke(line([[xs - w, Y(RING.collar.r)], [xs - w, Y(K.floor)]]) + line([[xs + w, Y(RING.collar.r)], [xs + w, Y(K.floor)]]), { w: 0.5 }));
  { const z = []; for (let r = RING.collar.r, i = 0; r <= K.floor; r += 190, i++) z.push([xs + (i % 2 ? w : -w), Y(r)]); A.push(stroke(line(z), { w: 0.25, o: 0.6 })); }
  A.push(stroke(line([[xs - 24, Y(0)], [xs + 24, Y(0)]]), { w: 0.4, dash: '6 2 1.4 2' }), text(xs + 30, Y(0) + 3, 'the axis', { size: 9 }), stroke(line([[xs - 26, Y(RING.hub)], [xs + 26, Y(RING.hub)]]), { w: 0.6 }));
  // what the riders hang by: a plumb line at every twenty seconds, as long and as slanted as the core says they feel it
  const plumb = 43;
  for (let i = 0; i <= 300; i += 20) {
    const m = R[i], y = Y(m.liftR), s = m.feltS / K.G0, h = -m.feltH / K.G0, big = i % 60 === 0;
    A.push(stroke(line([[xs, y], [xs - s * -plumb, y + h * plumb]]), { w: big ? 1.6 : 0.9, c: C.path, o: big ? 1 : 0.55 }), dot(xs, y, big ? 2.2 : 1.3, C.ink));
    if (big && i) A.push(text(xs + 92, y + 3, `${(i / 60).toFixed(0)} min`, { size: 8.4, face: 'mono' }), text(xs + 136, y + 3, `${m.g.toFixed(2)} g`, { size: 8.4, face: 'mono', c: C.ink }), text(xs + 180, y + 3, `leaning ${Math.round((Math.atan2(Math.abs(m.feltS), Math.max(1e-6, -m.feltH)) * 180) / Math.PI)}°`, { size: 9 }));
  }
  A.push(text(xs + 30, Y(RING.hub) + 12, 'the lobby', { size: 9, c: C.ink }));
  const f = frame({ x: [0, 340], y: [0, 1.15], at: [84, 330, 440, 466] }), wt = thin(R.map((m) => [f.X(m.t), f.Y(m.g)]), 0.06), side = thin(R.map((m) => [f.X(m.t), f.Y(Math.abs(m.feltS) / K.G0)]), 0.06);
  A.push(under(wt, f.y0, { c: C.path, o: 0.09 }), glow(line(wt), { w: 1.7, c: C.path, reach: 8 }), stroke(line(side), { w: 1.2, c: C.ink, dash: '4 2.4' }), axisX(f, [0, 60, 120, 180, 240, 300], { fmt: (v) => `${v / 60} min` , name: '' }), axisY(f, [0.5, 1], { fmt: (v) => v.toFixed(1), rule: 0.12, name: 'g' }));
  A.push(text(f.X(176), f.Y(0.62), 'what you weigh', { size: 9.4, c: C.ink, anchor: 'end' }), text(f.X(300), f.Y(0.2), 'the push sideways', { size: 9.4, c: C.ink, anchor: 'end' }));
  book.page({ id: 'spoke', title: 'Down the spoke', where: FLOOR, draw: art(A, 'The lift’s ride down a spoke, with which way and how hard the riders are pulled'), body: [
    words(44, 96, 236, `<p>Five and a half minutes, hub to floor. You gain weight all the way, and all the way something leans on you from the side.</p><p>The lift is going down, but it is also being swept round, and faster the further out it gets. The wall has to speed you up. That is the push. The car goes at ${cite('16.9 m/s', 'the speed that holds it to 1.5 m/s², 16.9 m/s')} to keep it bearable.</p>`),
    words(300, 96, 200, `<p>The blue lines are a weight on a string, held up in the car: which way it hangs, and how heavy it is in your hand. Near the hub it hangs nearer sideways than down.</p>`),
  ] });

  book.page({ id: 'window', title: 'The window', plate: 'lift', at: 'left:46pt;top:40pt', quietly: true, where: FLOOR, alt: 'From the lift’s car, the Ring’s floor two kilometres below',
    body: words(50, 104, 236, `<p>The car has a window. Two kilometres to go, and you can already see that the ground runs uphill both ways.</p>`) });

  // ---- nothing falls straight
  book.page({ id: 'crooked', title: 'Nothing falls straight', where: FLOOR, now: ['in the lobby', '4.4 m/s', '0.03 g'], draw: art(crooked(foot, K), 'One leap in the hub’s lobby, seen from the lobby and from outside it'), body: [
    words(44, 88, 344, `<p><b>From inside.</b> Jump in the lobby (${key('Space')}) and you are in the air for ${foot.lobby.time.toFixed(0)} seconds. You go up ${foot.lobby.rise.toFixed(0)} metres, drift, and come down ${foot.lobby.along.toFixed(1)} metres from where you left.</p>`),
    words(446, 88, 374, `<p><b>From outside.</b> Nothing drifted. You left the floor with its speed and your own, and went in a straight line until the floor came round and met you.</p>`),
    words(44, 480, 372, `<p class="fine" style="font-size:9.8pt">On the big floor the same thing is there, only small. A metre’s jump lands you ${(foot.floor.along * 1000).toFixed(0)} millimetres spinward.</p>`),
    words(446, 480, 374, `<p class="fine" style="font-size:9.8pt">Drop a ball from two metres (${key('F')}) and it lands ${(Math.abs(foot.drop.along) * 1000).toFixed(0)} millimetres the other way. Drop it again. It is not the wind.</p>`),
  ] });

  // ---- on foot
  const p = foot.paces;
  book.page({ id: 'onfoot', title: 'On foot', where: FLOOR, now: ['on the floor', '1.4 m/s', `${p.walkWith.g.toFixed(3)} g`], draw: art([paces(foot, K), plan(foot, K)], 'What walking and running do to your weight, and the plan of the floor between two spokes'), body: [
    words(44, 96, 236, `<p>Walk the way the Ring turns and you go round faster than the floor, so you weigh more. Walk against it and you weigh less. At a run you can feel it in your knees.</p>`),
    words(44, 222, 236, `<p>${key('W')} ${key('S')} walk, ${key('A')} ${key('D')} step aside, the arrows or the mouse turn. ${key('Shift')} runs, ${key('Space')} jumps, ${key('E')} works a lift and the hatch, ${key('F')} drops a ball and ${key('G')} throws one.</p>`),
  ] });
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

function paces(foot, K) {
  const out = [], x0 = 560, y0 = 206, ks = 5600, P = foot.paces, X = (v) => x0 + v * 50, H = 66;
  out.push(text(330, 104, 'what a scale would say', { size: 9.8, c: C.ink }), stroke(line([[330, y0], [820, y0]]), { w: 0.7, c: C.soft, dash: '5 3.2' }), text(820, y0 + 14, 'standing still', { size: 9, anchor: 'end' }));
  const law = []; for (let v = -4.4; v <= 4.4; v += 0.2) law.push([X(v), y0 - (((K.spin * K.floor + v) ** 2 / K.floor / K.G0) / ((K.spin * K.floor) ** 2 / K.floor / K.G0) - 1) * 1900]);
  out.push(stroke(curve(law), { w: 1.4, c: C.path }));
  for (const [q, name, a, dy] of [[P.runAgainst, 'running against the spin', 'start', 14], [P.walkAgainst, 'walking against it', 'start', 15], [P.walkWith, 'walking with it', 'end', -8], [P.runWith, 'running with it', 'end', -6]]) {
    const x = X(q.v), y = y0 - (q.g / P.still.g - 1) * 1900, up = q.g > 1, pct = `${up ? '+' : '−'}${Math.abs((q.g / P.still.g - 1) * 100).toFixed(1)} %`;
    out.push(dot(x, y, 3.3, C.night), dot(x, y, 2.1, C.ink), text(x + (a === 'start' ? 9 : -9), y + dy, name, { size: 9.2, c: C.ink, anchor: a }), text(x + (a === 'start' ? 9 : -9), y + dy + (dy < 0 ? -11 : 11), pct, { size: 8.6, face: 'mono', anchor: a }));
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
