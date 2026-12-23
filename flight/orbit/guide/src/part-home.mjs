// part-home.mjs: the way back. Asking to go home; the ground under it on the real map; the entry's corridor; how a bank is a
// steering wheel; the last two hundred kilometres; the last eight; and what stops a flight, or stops it starting. MIT.

import { art, clock, key, metres, number, see, state, steps, table, thousands, words } from './book.mjs';
import { axisX, axisY, frame, limit, mark, thin, under } from './chart.mjs';
import { cite } from './facts.mjs';
import { flatCoasts, flatLakes } from './geo.mjs';
import { PAGE, lineOf } from './horizon.mjs';
import { ink } from './panels.mjs';
import { C, arc, cap, clip, curve, dim, dot, el, fill, glow, leader, line, n, polar, ringAt, spark, stroke, text } from './pen.mjs';

const D = Math.PI / 180, RE = 6371000, FIRE = '#ff9a66';

export default function home(book, { F, E, K, air, panels }) {
  book.part('Home');
  const H = F.loop.home, HOT = { h: E.hottest.alt };
  book.page({ id: 'home', title: 'Home', plate: 'entry', at: 'left:46pt;top:40pt', where: HOT, now: state(E.hottest), alt: 'The craft in the entry, the air glowing round it',
    body: words(50, 104, 236, `<p>You are carrying the energy that took twenty-five tonnes of propellant to give you, and you have four tonnes left. So you will hand it to the air instead. All you need is to hit the air at the right angle, belly first, half a world early.</p>`) });

  // ---- the ground under it
  const box = [-180, 180, -52, 62], k = 776 / 360, x0 = 44, y0 = 196, X = (lo) => x0 + (lo + 180) * k, Y = (la) => y0 + (box[3] - la) * k, M = [];
  M.push(`<defs>${clip('gm', `M${x0} ${y0}H${x0 + 776}V${n(Y(box[2]))}H${x0}Z`)}</defs><g clip-path="url(#gm)">`, fill(flatCoasts({ box, at: [x0, y0, k], least: 0.9 }), { c: '#9fc9b4', o: 0.13, rule: 'evenodd' }), stroke(flatCoasts({ box, at: [x0, y0, k], least: 0.9 }), { w: 0.35, c: '#a9d2c0', o: 0.75 }), fill(flatLakes({ box, at: [x0, y0, k], least: 0.8 }), { c: C.night }));
  for (let lo = -150; lo <= 150; lo += 30) M.push(stroke(line([[X(lo), y0], [X(lo), Y(box[2])]]), { w: 0.25, c: C.soft, o: 0.2 }));
  for (let la = -30; la <= 60; la += 30) M.push(stroke(line([[x0, Y(la)], [x0 + 776, Y(la)]]), { w: 0.25, c: C.soft, o: la ? 0.2 : 0.5 }));
  const runs = (list) => { const r = []; let cur = []; for (const m of list) { if (cur.length && Math.abs(m.lon - cur[cur.length - 1].lon) > 180) { r.push(cur); cur = []; } cur.push(m); } r.push(cur); return r.map((q) => thin(q.map((m) => [X(m.lon), Y(m.lat)]), 0.06)); };
  for (const r of runs([...F.climb.track.filter((m) => m.t <= 752), ...F.loop.docking])) M.push(stroke(line(r), { w: 1, c: C.path, o: 0.55 }));
  for (const r of runs(H.filter((m) => m.t <= E.interface.t))) M.push(glow(line(r), { w: 1.5, c: C.path, reach: 7 }));
  for (const r of runs(H.filter((m) => m.t >= E.interface.t))) M.push(glow(line(r), { w: 1.8, c: FIRE, reach: 9 }));
  M.push('</g>');
  for (let t = 1800; t < E.interface.t; t += 300) { const m = H.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)); M.push(dot(X(m.lon), Y(m.lat), 1.2, C.ink)); }
  const spot = (m, name, sub, dx, dy, an) => { const x = X(m.lon), y = Y(m.lat); M.push(dot(x, y, 3.2, C.night), dot(x, y, 2.1, C.ink), stroke(line([[x + Math.sign(dx) * 3, y + Math.sign(dy) * 3], [x + dx * 0.8, y + dy * 0.8]]), { w: 0.4, c: C.soft }), text(x + dx, y + dy + (dy > 0 ? 7 : 0), name, { size: 9.4, c: C.ink, anchor: an }), text(x + dx, y + dy + (dy > 0 ? 18 : 11), sub, { size: 8.2, face: 'mono', anchor: an })); };
  spot(E.letgo, 'let go of the Ring', clock(E.letgo.t), -30, -26, 'end'); spot(E.burn, 'tail first, and burn', clock(E.burn.t), 26, 22, 'start'); spot(E.interface, 'the air', `${clock(E.interface.t)}  120 km`, -14, 32, 'end'); spot(E.hottest, 'hottest', clock(E.hottest.t), -22, -26, 'end'); spot(E.stopped, 'home', clock(E.stopped.t), 24, -24, 'start');
  book.page({ id: 'askhome', title: 'Asking to go home', where: { h: E.burn.alt }, now: state(E.burn), draw: art(M, 'The ground under the flight, on the real map'), body: [
    words(44, 92, 236, `<p>Press ${key('R')}. The crew waits for a pass that comes down over Texas, which happens four or five times a day in a row and then not for nineteen hours. ${key('R')} again skips the wait.</p>`),
    words(314, 92, 236, `<p>Then it turns the craft round and burns backwards for ${(E.coast.t - E.burn.t).toFixed(0)} seconds: ${E.burn.ret.dv.toFixed(0)} metres a second, out of ${thousands(Math.round(E.burn.vorb))}. The other side of the orbit drops into the air.</p>`),
    words(584, 92, 236, `<p>The burn is over South Africa. From there it is all falling, ${Math.round((E.interface.t - E.coast.t) / 60)} minutes of it, past Australia and New Guinea, and the first breath of air is in the middle of the Pacific.</p>`),
  ] });

  // ---- the entry corridor
  const f = frame({ x: [0, 8], y: [20, 125], at: [84, 108, 560, 470] }), A = [], SG = 1.7415e-4;   // return.cpp, SUTTON_GRAVES; a nose of 1 m
  const under40 = H.filter((m) => m.ret.phase >= 5 && m.tas < 8000 && m.alt > 20000), track = thin(under40.map((m) => [f.X(m.tas / 1000), f.Y(m.alt / 1000)]), 0.05);
  const floorOf = (fn) => { const p = []; for (let v = 900; v <= 8000; v += 100) { let lo = 0, hi = 90000; for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (fn(v, mid)) lo = mid; else hi = mid; } p.push([f.X(v / 1000), f.Y(lo / 1000)]); } return p; };
  // the load goes with the air's push at the entry's fixed angle: the ratio is the flight's own, at its heaviest
  const perPa = E.heaviest.ret.load / E.heaviest.qbar;
  const heat = floorOf((v, h) => SG * Math.sqrt(air.rho(h)) * v ** 3 > K.home.HEAT_LIMIT), press = floorOf((v, h) => 0.5 * air.rho(h) * v * v > K.home.QBAR_LIMIT), load = floorOf((v, h) => 0.5 * air.rho(h) * v * v * perPa > K.home.LOAD_LIMIT);
  const worst = heat.map((p, i) => [p[0], Math.min(p[1], load[i][1], press[i][1])]);
  A.push(`<defs>${clip('en', `M${f.x0} ${f.y1}H${f.x1}V${f.y0}H${f.x0}Z`)}</defs><g clip-path="url(#en)">`, fill(line([...worst, [f.x1, f.y0], [worst[0][0], f.y0]], true), { c: C.alarm, o: 0.07 }), stroke(line(thin(heat, 0.05)), { w: 0.8, dash: '5 3.2' }), stroke(line(thin(load, 0.05)), { w: 0.8, dash: '5 3.2' }), '</g>');
  A.push(axisX(f, [0, 1, 2, 3, 4, 5, 6, 7, 8], { name: 'speed through the air, km/s' }), axisY(f, [40, 60, 80, 100, 120], { name: 'height, km', rule: 0.1 }));
  A.push(glow(line(track), { w: 2, c: FIRE, reach: 11 }));
  const at = (m) => [f.X(m.tas / 1000), f.Y(m.alt / 1000)];
  A.push(leader([at(E.interface), [at(E.interface)[0] - 40, at(E.interface)[1] + 6], [at(E.interface)[0] - 52, at(E.interface)[1] + 6]], 'the air', { size: 9.6, sub: clock(E.interface.t), r: 2.2 }));
  A.push(leader([at(E.hottest), [at(E.hottest)[0] - 34, at(E.hottest)[1] - 34], [at(E.hottest)[0] - 46, at(E.hottest)[1] - 34]], 'hottest', { size: 9.6, sub: `${(E.hottest.ret.heat / 1000).toFixed(0)} kW/m²`, r: 2.2 }));
  A.push(leader([at(E.heaviest), [at(E.heaviest)[0] - 30, at(E.heaviest)[1] - 38], [at(E.heaviest)[0] - 30, at(E.heaviest)[1] - 50]], '', { r: 2.2 }), text(at(E.heaviest)[0] - 30, at(E.heaviest)[1] - 66, 'heaviest', { size: 9.6, c: C.ink, anchor: 'middle' }), text(at(E.heaviest)[0] - 30, at(E.heaviest)[1] - 54.5, `${E.heaviest.ret.load.toFixed(2)} g`, { size: 8.6, face: 'mono', anchor: 'middle' }));
  A.push(text(f.X(6.9), f.Y(57.5), 'the nose melts', { size: 9.4, c: C.ink, anchor: 'end' }), text(f.X(3.3), f.Y(33), 'the frame gives', { size: 9.4, c: C.ink }));
  book.page({ id: 'entry', title: 'Through the fire', where: HOT, tone: FIRE, now: state(E.hottest), draw: art(A, 'The entry: height against speed, with the limits of heat and load'), body: [
    words(600, 100, 220, `<p>There is no steering this with the nose. She holds it ${cite('40', 'Nose 40° above the air’s flow')} degrees above the way she is going, all the way down to Mach 5, and the belly takes the heat.</p>
      <p>What the crew can choose is how much of the lift points up. It flies the rest of the entry in its head every two seconds, and banks a little more or a little less.</p>`),
    number(600, 306, (E.hottest.ret.heat / 1000).toFixed(0), 'kW/m²', `on the nose at the worst, off California. The skin is at ${thousands(Math.round(E.hottest.ret.temp))} kelvin and glows.`, { w: 214 }),
    number(600, 398, E.heaviest.ret.load.toFixed(2), 'g', `at the most. After an hour of nothing it will feel like four.`, { w: 214 }),
  ] });

  // ---- a bank is a steering wheel
  const e0 = E.interface.t, S = H.filter((m) => m.t >= e0 + 150 && m.t <= E.terminal.t), g1 = frame({ x: [150, E.terminal.t - e0], y: [-90, 90], at: [92, 112, 820, 262] }), B = [];
  const sgn = thin(S.map((m) => [g1.X(m.t - e0), g1.Y(m.ret.bankCmd)]), 0.08);
  B.push(axisY(g1, [-60, -30, 30, 60], { fmt: (v) => `${Math.abs(v)}°`, rule: 0.1 }), stroke(line([[g1.x0, g1.Y(0)], [g1.x1, g1.Y(0)]]), { w: 0.5, c: C.soft }), text(g1.x0, g1.y1 - 6, 'banked right', { size: 9.4, c: C.ink }), text(g1.x0, g1.y0 + 10, 'banked left', { size: 9.4, c: C.ink }), glow(line(sgn), { w: 1.8, c: FIRE, reach: 8 }));
  const g2 = frame({ x: [150, E.terminal.t - e0], y: [-700, 700], at: [92, 300, 820, 400] }), off = thin(S.map((m) => [g2.X(m.t - e0), g2.Y(m.ret.cross / 1000)]), 0.06);
  B.push(axisY(g2, [-500, 500], { fmt: (v) => String(Math.abs(v)), rule: 0.1 }), stroke(line([[g2.x0, g2.Y(0)], [g2.x1, g2.Y(0)]]), { w: 0.7, c: C.soft, dash: '5 3.2' }), text(g2.x1, g2.Y(0) - 5, 'the runway, dead ahead', { size: 9, anchor: 'end' }), stroke(line(off), { w: 1.6, c: C.path }), text(g2.x0, g2.y1 - 7, 'how far to one side the runway lies, km', { size: 9.4, c: C.ink }));
  B.push(axisX(g2, [300, 600, 900, 1200, 1500, 1800], { fmt: (v) => `${v / 60} min`, name: 'since the first air' }));
  book.page({ id: 'banks', title: 'A bank is a steering wheel', where: { h: 60000 }, tone: FIRE, now: state(H.find((m) => m.ret.phase === 5 && m.alt < 60000)), draw: art(B, 'The bank through the entry, and how far to one side the runway lay'), body: [
    words(44, 446, 372, `<p>How far she banks sets how fast she sinks, and so how far she goes. Which way she banks sets which way she turns. When the runway has drifted too far to one side, she rolls over to the other: ${E.terminal.ret.reversals.toFixed(0)} times today.</p>`),
    words(448, 446, 372, `<p>By hand: the magenta mark on the bank scale is what the crew would fly. Lead it, by about half a second. A hand that only follows it passes the limit on load, ${cite('2.70 g', 'but 4.87 m/s and 2.70 g')} against ${K.home.LOAD_LIMIT}.</p>`),
  ] });

  // ---- the last two hundred kilometres
  book.page({ id: 'glide', title: 'The last two hundred kilometres', short: 'The glide', where: { h: E.terminal.alt }, now: state(E.terminal), draw: art(glide(F, E, K), 'The glide to the runway from above, and from the side'), body: [
    words(44, 96, 210, `<p>Thirty kilometres up and two and a half times the speed of sound, with nothing lit. The craft is a glider that has to arrive at one place with neither too much height nor too little.</p>
      <p>If there is too much, it holds the nose higher and wastes it. If there is far too much, it goes once more round the circle.</p>`),
  ] });

  // ---- final
  if (panels?.final) book.page({ id: 'final', title: 'Seventeen Centre', where: { h: panels.final.s.alt }, now: state(panels.final.s), draw: art(finalApproach(F, E, K, panels.final), 'The last eight kilometres, and the display that flies them'), body: [
    steps(44, 96, 250, [
      `${key('Space')} On long final, when it is lit and level. She is flying at ${E.approach.tas.toFixed(0)} m/s and wants to stay there.`,
      `Fly through the gates. They are a kilometre apart, and you belong in the middle of them.`,
      `Keep both diamonds green: the one below is the centreline, the one at the side is the slope.`,
      `${key('S')} At twelve metres, a little back. You have two seconds. Shut the throttle.`,
      `${key('B')} Brakes, and ${key('Q')} ${key('E')} for the nose wheel.`,
    ]),
  ] });
  book.page({ id: 'stopped', title: 'Stopped', plate: 'home', at: 'left:46pt;top:40pt', where: { h: 0 }, now: state(E.stopped), alt: 'The craft at rest on runway 17C as the day begins',
    body: words(50, 104, 262, `<p>${Math.round(E.stopped.ret.tdAlong)} metres past the threshold, two centimetres off the line, sinking at ${E.stopped.ret.tdSink.toFixed(2)} metres a second. Two hours and eight minutes ago you were standing where you are now, a third of a sky further west.</p><p>There are ${(E.stopped.prop / 1000).toFixed(1)} tonnes left in the tanks. ${key('Backspace')} fills them.</p>`) });

  // ---- when it says no
  book.page({ id: 'refused', title: 'When it says no', where: { h: 0, dark: true }, light: 0.1, body: refused() });
}

function glide(F, E, K) {
  const H = F.loop.home.filter((m) => m.t >= E.terminal.t), out = [], th = 180.3 * D, xa = (m) => m.siteE * Math.sin(th) + m.siteN * Math.cos(th), xc = (m) => m.siteE * Math.cos(th) - m.siteN * Math.sin(th);   // along the runway past its threshold, and to its right
  // from above: north to the left, so that the runway runs away to the right and home is where the page ends
  const k = 3.1, x1 = 770, y1 = 250, P = (m) => [x1 + (xa(m) / 1000) * k, y1 + (xc(m) / 1000) * k];
  const pts = thin(H.map(P), 0.04);
  out.push(`<defs>${clip('gl', 'M300 84H850V400H300Z')}</defs>`, `<g clip-path="url(#gl)">`, glow(line(pts), { w: 1.6, c: C.path, reach: 8 }), '</g>');
  const kc = k; out.push(ringAt(x1 - 14 * kc, y1 + (P(H.find((m) => m.ret.phase === 7))[1] > 0 ? (xc(H.find((m) => m.ret.phase === 6 && m.ret.togo < 40000)) > 0 ? 5 : -5) * kc : 0), 5 * kc, { w: 0.5, c: C.soft }));
  out.push(stroke(line([[x1, y1], [x1 + (K.home.RUNWAY_M / 1000) * k, y1]]), { w: 2.6, c: C.ink, cap: 'butt' }), text(x1 + 6, y1 + 16, '17C', { size: 9.4, c: C.ink, anchor: 'middle' }));
  out.push(dim([x1 - 50 * k, y1 + 70], [x1, y1 + 70], '50 km', { size: 8.4 }));
  // from the side: the height against what is left to fly
  const f = frame({ x: [205, 0], y: [0, 34], at: [330, 352, 800, 472] }), side = thin(H.filter((m) => m.ret.togo > 0 && m.ret.phase <= 8).map((m) => [f.X(m.ret.togo / 1000), f.Y(m.alt / 1000)]), 0.05);
  out.push(under(side, f.y0, { c: C.path, o: 0.09 }), stroke(line(side), { w: 1.6, c: C.path }), axisX(f, [200, 150, 100, 50, 0], { name: 'kilometres left to fly' }), axisY(f, [10, 20, 30], { name: 'height, km', rule: 0.12 }));
  const m1 = H.find((m) => m.mach < 1); out.push(mark(f.X(m1.ret.togo / 1000), f.Y(m1.alt / 1000), 'below Mach 1', undefined, { dx: 7, dy: -7 }));
  return out;
}

function finalApproach(F, E, K, p) {
  const out = [], c = p.ink['fd-display'], clipArc = c.ops.map((o) => o.clip).find(Boolean), R = clipArc.path.find((q) => q[0] === 'A')[1] * c.k, cx = clipArc.path[0][1] * c.k - R, cy = clipArc.path[0][2] * c.k, k = 88 / R, x9 = 530, y9 = 218;
  const near = (o) => (o.op === 'text' ? o.at[0] * c.k > cx - R - 24 && o.at[1] * c.k > cy - R - 40 : o.path.some((s) => s[0] !== 'Z' && s[s.length - 2] * c.k > cx - R - 24 && s[s.length - 1] * c.k > cy - R - 40)), panel = c.ops.find((o) => o.op === 'fill' && o.path.length > 8);
  out.push(`<g transform="translate(${n(x9 - cx * k)} ${n(y9 - cy * k)}) scale(${n(k, 4)})" data-over="pfd" data-tiny="1">${ink(c, { keep: (o) => near(o) && JSON.stringify(o.path) !== JSON.stringify(panel?.path) && o.op !== 'text' })}</g>`);
  const L = (from, to, label, sub, an) => out.push(leader([from, ...to], label, { size: 9.8, sub, anchor: an, r: 1.6 }));
  L([x9 + 22, y9 + (R + 16) * k], [[x9 + 118, y9 + 146], [x9 + 134, y9 + 146]], 'the centreline'); L([x9 + (R + 18) * k, y9 + 24], [[x9 + 170, y9 + 74], [x9 + 184, y9 + 74]], 'the slope');
  // the slope itself, to scale both ways: the last eight and a half kilometres
  const H = F.loop.home.filter((m) => m.ret.phase >= 7), th = 180.3 * D, xa = (m) => m.siteE * Math.sin(th) + m.siteN * Math.cos(th), y0 = 480, kx = 700 / 9000, X = (d) => 764 + d * kx, Y = (h) => y0 - h * kx * 2;
  const pts = thin(H.filter((m) => xa(m) > -9000 && xa(m) < 900).map((m) => [X(xa(m)), Y(Math.max(0, m.alt - 3))]), 0.04);
  out.push(stroke(line([[330, y0], [X(0), y0]]), { w: 0.5, c: C.soft }), stroke(line([[X(0), y0], [830, y0]]), { w: 2.4, c: C.ink, cap: 'butt' }), `<defs>${clip('fa', 'M330 330H850V500H330Z')}</defs><g clip-path="url(#fa)">`, glow(line(pts), { w: 1.6, c: C.path, reach: 7 }), '</g>');
  for (let d = 1000; d <= 5000; d += 1000) { const h = (d + 291) * Math.tan(3 * D) + 3; out.push(el('rect', { x: X(-d) - 1.6, y: Y(h + 30), width: 3.2, height: 60 * kx * 2, fill: 'none', stroke: C.guide, 'stroke-width': 0.9 }), text(X(-d), y0 + 13, `${d / 1000} km`, { size: 8, face: 'mono', anchor: 'middle' })); }
  out.push(text(X(0) + 4, y0 + 13, '17C', { size: 9, c: C.ink }), text(338, Y(430) - 2, '3°, drawn twice as steep', { size: 8.8 }));
  return out;
}

const refused = () => [
  words(44, 92, 372, '<p>The crew will not start what it cannot finish, and says so in a line at the middle of the screen. These are the ones you will meet.</p>'),
  table(44, 152, 372, [
    ['The approach starts in orbit', 'Get to orbit first. The lowest point of your path has to be above 150 km.'],
    ['The Ring is so far away', `The crew docks and lands from within ${cite('50 km', 'in orbit within 50 km of the Ring')}. ${key('4')} points you at it.`],
    ['Passing the Ring too fast', 'Under 50 m/s. Take off the difference and ask again.'],
    ['Docked: let go first', `${key('P')} lets go.`],
    ['Riding with the Ring', `You are moving with the deck. ${key('7')} takes you off it, and then you can ask.`],
    ['Too little propellant', 'A deck landing wants a tonne in hand, a take-off half of one. Go home while you can.'],
  ].map(([a, b]) => [`<td class="k" style="width:150pt">${a}</td>`, b])),
  words(448, 92, 372, '<h3>How to end a flight early</h3>'),
  table(448, 116, 372, [
    ['On the Ring', 'Touch it with anything but the probe or the wheels. Spokes come round every 24 seconds.'],
    ['On the port', 'Meet it at three metres a second. The probe has forty centimetres of give.'],
    ['On the deck', 'Sink onto it at more than 3 m/s, slide at more than 2, or lean more than 10°.'],
    ['Over the deck', `Let go of the deck hold. You weigh one g there, and nothing is holding you up. ${key('6')}`],
    ['In the air', 'Let the nose fall below the horizon with the ground close. It is an old way and it still works.'],
  ].map(([a, b]) => [`<td class="k" style="width:86pt">${a}</td>`, b])),
  words(448, 366, 372, `<p>A crash leaves the wreck where it struck, turning with whatever it hit, and the status line says what met what. ${key('Backspace')} puts you back on 17C. Nothing is counted against you.</p>`),
];
