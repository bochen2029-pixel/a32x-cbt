// part-home.mjs: the way back. Asking to go home; the ground under it on the real map; the entry's corridor; how a bank is a
// steering wheel; the last two hundred kilometres; the last eight; and what stops a flight, or stops it starting. MIT.

import { art, clock, key, metres, number, say, see, state, steps, table, thousands, words } from './book.mjs';
import { axisX, axisY, frame, limit, mark, thin, under } from './chart.mjs';
import { cite } from './facts.mjs';
import { flatCoasts, flatLakes } from './geo.mjs';
import { PAGE, lineOf } from './horizon.mjs';
import { ink } from './panels.mjs';
import { attitude } from './part-craft.mjs';
import { C, arc, cap, clip, curve, dim, dot, el, fill, glow, leader, line, n, polar, ringAt, spark, stroke, text } from './pen.mjs';

const D = Math.PI / 180, RE = 6371000, FIRE = '#ff9a66';

export default function home(book, { F, E, K, air, panels, model }) {
  book.part('Home');
  const H = F.loop.home, HOT = { h: E.hottest.alt };
  book.page({ id: 'home', title: 'Home', plate: 'entry', at: 'left:46pt;top:40pt', where: HOT, now: state(E.hottest), alt: 'The craft in the entry, the air glowing round it',
    body: words(50, 104, 236, `<p>It took ${say((K.prop0 - E.orbit.prop) / 1000)} tonnes of propellant to get you up to this speed, and you have ${say(E.letgo.prop / 1000)} left. So you will hand it to the air instead. All you need is to hit the air at the right angle, belly first, half a world early.</p>`) });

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
  spot(E.letgo, 'let go of the Ring', clock(E.letgo.t), -20, 24, 'end'); spot(E.burn, 'tail first, and burn', clock(E.burn.t), 26, 22, 'start'); spot(E.interface, 'the first air', clock(E.interface.t), 6, 46, 'middle'); spot(E.hottest, 'hottest', clock(E.hottest.t), -22, -26, 'end'); spot(E.stopped, 'home', clock(E.stopped.t), 24, -24, 'start');
  book.page({ id: 'askhome', title: 'Asking to go home', where: { h: E.burn.alt }, now: state(E.burn), draw: art(M, 'The ground under the flight, on the real map'), body: [
    words(44, 92, 236, `<p>Press ${key('R')}. The crew waits for a pass that comes down over Texas, which happens four or five times a day in a row and then not for nineteen hours. ${key('R')} again skips the wait.</p>`),
    words(314, 92, 236, `<p>Then it turns the craft round and burns backwards for ${(E.coast.t - E.burn.t).toFixed(0)} seconds: ${E.burn.ret.dv.toFixed(0)} metres a second, out of ${thousands(Math.round(E.burn.vorb))}. The other side of the orbit drops into the air.</p>`),
    words(584, 92, 236, `<p>The burn is over South Africa. From there it is all falling, ${Math.round((E.interface.t - E.coast.t) / 60)} minutes of it, past Australia and New Guinea, and the first breath of air is over the western Pacific.</p>`),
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
  A.push(leader([at(E.interface), [at(E.interface)[0] - 40, at(E.interface)[1] + 6], [at(E.interface)[0] - 52, at(E.interface)[1] + 6]], 'the first air', { size: 9.6, subc: C.soft, sub: clock(E.interface.t), r: 2.2 }));
  A.push(leader([at(E.hottest), [at(E.hottest)[0] - 34, at(E.hottest)[1] - 34], [at(E.hottest)[0] - 46, at(E.hottest)[1] - 34]], 'hottest', { size: 9.6, subc: C.soft, sub: `${(E.hottest.ret.heat / 1000).toFixed(0)} kW/m²`, r: 2.2 }));
  A.push(leader([at(E.heaviest), [at(E.heaviest)[0] - 30, at(E.heaviest)[1] - 38], [at(E.heaviest)[0] - 30, at(E.heaviest)[1] - 50]], '', { r: 2.2 }), text(at(E.heaviest)[0] - 30, at(E.heaviest)[1] - 66, 'heaviest', { size: 9.6, c: C.ink, anchor: 'middle' }), text(at(E.heaviest)[0] - 30, at(E.heaviest)[1] - 54.5, `${E.heaviest.ret.load.toFixed(2)} g`, { size: 8.6, face: 'mono', anchor: 'middle' }));
  const on = (list, v) => list.reduce((a, b) => (Math.abs(b[0] - f.X(v)) < Math.abs(a[0] - f.X(v)) ? b : a)), Hq = on(heat, 7.35), Lq = on(load, 2.55);
  A.push(leader([Hq, [Hq[0] - 24, f.Y(47)], [Hq[0] - 34, f.Y(47)]], 'the nose melts', { size: 9.8, subc: C.soft, sub: `past ${K.home.HEAT_LIMIT / 1000} kW/m²`, r: 1.4, anchor: 'end' }), leader([Lq, [Lq[0] + 34, f.Y(29)], [Lq[0] + 44, f.Y(29)]], 'the frame gives', { size: 9.8, subc: C.soft, sub: `past ${K.home.LOAD_LIMIT} g`, r: 1.4 }));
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
  book.page({ id: 'banks', title: 'A bank is a steering wheel', short: 'Steering by bank', where: { h: 60000 }, tone: FIRE, now: state(H.find((m) => m.ret.phase === 5 && m.alt < 60000)), draw: art(B, 'The bank through the entry, and how far to one side the runway lay'), body: [
    words(44, 446, 372, `<p>How far she banks sets how fast she sinks, and so how far she goes. Which way she banks sets which way she turns. When the runway has drifted too far to one side, she rolls over to the other: ${E.terminal.ret.reversals.toFixed(0)} times today.</p>`),
    words(448, 446, 372, `<p>By hand: the magenta mark on the bank scale is what the crew would fly. Lead it, by about half a second. A hand that only follows it passes the limit on load, ${cite('2.70 g', 'but 4.87 m/s and 2.70 g')} against ${K.home.LOAD_LIMIT}.</p>`),
  ] });

  // ---- the last two hundred kilometres
  book.page({ id: 'glide', title: 'The last two hundred kilometres', short: 'The glide', where: { h: E.terminal.alt }, now: state(E.terminal), draw: art(glide(F, E, K), 'The glide to the runway from above, and from the side'), body: [
    words(44, 92, 372, `<p>Thirty kilometres up and two and a half times the speed of sound, with nothing lit. She is a glider now, and has to arrive at one place with neither too much height nor too little.</p>`),
    words(448, 92, 372, `<p>With too much, the crew holds the nose higher and wastes it. With far too much, it goes once more round the last turn. With too little there is nothing it can do, which is why it never starts with too little.</p>`),
  ] });

  // ---- final
  book.page({ id: 'short', title: 'Short final', plate: 'final', at: 'left:46pt;top:40pt', quietly: true, where: { h: 45 }, now: state(F.loop.home.find((m) => m.ret.phase >= 7 && m.alt < 45)), alt: 'The craft a few seconds from runway 17C before sunrise', body: [] });
  if (panels?.final) book.page({ id: 'final', title: 'Seventeen Centre', where: { h: panels.final.s.alt }, now: state(panels.final.s), draw: art([finalApproach(F, E, K, panels.final), model ? [attitude(model, F.loop.home.find((m) => m.ret.phase === 7 && m.alt < 120), 126, 352, 4, 'down the slope'), attitude(model, E.touch, 126, 440, 4, 'the touch', { ground: true })] : []].flat(2), 'The last eight kilometres, and the display that flies them'), body: [
    steps(44, 96, 250, [
      `${key('Space')} On long final, when it is lit and level. She is flying at just over ${Math.floor(Math.min(E.approach.tas, E.touch.tas) / 10) * 10} m/s and wants to stay there.`,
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

// The last 200 km on the map, north up; and under it, on the same kilometres of path, the height.
function glide(F, E, K) {
  const H = F.loop.home.filter((m) => m.t >= E.terminal.t), out = [], k = 2.0, x1 = 690, y1 = 318, P = (m) => [x1 + (m.siteE / 1000) * k, y1 - (m.siteN / 1000) * k], pts = thin(H.map(P), 0.04);
  const last = H.find((m) => m.ret.phase === 7), side = last.siteE > 0 ? 1 : -1, turn = H.filter((m) => m.ret.phase === 6 && m.ret.togo < 40000);
  // the circle it turns on: 5 km in radius, touching the runway's line 14 km out (return.cpp, HAC_R and FINAL_M)
  const west = turn[0].siteE < 0 ? -1 : 1, c = [x1 + west * 5 * k, y1 - 14 * k];
  out.push(ringAt(...c, 5 * k, { w: 0.5, c: C.soft }), glow(line(pts), { w: 1.7, c: C.path, reach: 8 }));
  out.push(stroke(line([[x1, y1], [x1, y1 + (K.home.RUNWAY_M / 1000) * k]]), { w: 2.8, c: C.ink, cap: 'butt' }), text(x1 + 9, y1 + 10, '17C', { size: 9.8, c: C.ink }));
  const at0 = pts[0]; out.push(dot(...at0, 2.4, C.ink), text(at0[0] - 9, at0[1] - 1, 'the entry ends', { size: 9.8, c: C.ink, anchor: 'end' }), text(at0[0] - 9, at0[1] + 10.5, `Mach ${E.terminal.mach.toFixed(1)}, ${(E.terminal.alt / 1000).toFixed(0)} km up`, { size: 8.4, face: 'mono', anchor: 'end' }));
  out.push(leader([[c[0] + 5 * k * 0.7, c[1] - 5 * k * 0.7], [c[0] + 46, c[1] - 26], [c[0] + 56, c[1] - 26]], 'the last turn', { size: 9.8, subc: C.soft, sub: 'ten kilometres across', r: 0.1 }));
  out.push(dim([x1 - 50 * k - 30, y1 + 4], [x1 - 30, y1 + 4], '50 km', { size: 8.4 }));
  const m1 = H.find((m) => m.mach < 1), pm = P(m1); out.push(dot(...pm, 3.4, C.night), dot(...pm, 2.1, C.ink), text(pm[0] + 7, pm[1] - 7, 'below Mach 1', { size: 9.4, c: C.ink }));
  const f = frame({ x: [205, 0], y: [0, 34], at: [92, 372, 820, 478] }), prof = thin(H.filter((m) => m.ret.togo > 0 && m.ret.phase <= 8).map((m) => [f.X(m.ret.togo / 1000), f.Y(m.alt / 1000)]), 0.05);
  out.push(under(prof, f.y0, { c: C.path, o: 0.09 }), stroke(line(prof), { w: 1.6, c: C.path }), axisX(f, [200, 150, 100, 50, 0], { name: 'kilometres left to fly' }), axisY(f, [10, 20, 30], { rule: 0.12 }), text(f.x0, f.y1 - 8, 'height, km', { size: 9.4, c: C.ink }));
  out.push(dot(f.X(m1.ret.togo / 1000), f.Y(m1.alt / 1000), 3.4, C.night), dot(f.X(m1.ret.togo / 1000), f.Y(m1.alt / 1000), 2.1, C.ink));
  return out;
}

function finalApproach(F, E, K, p) {
  const out = [], c = p.ink['fd-display'], clipArc = c.ops.map((o) => o.clip).find(Boolean), R = clipArc.path.find((q) => q[0] === 'A')[1] * c.k, cx = clipArc.path[0][1] * c.k - R, cy = clipArc.path[0][2] * c.k, k = 88 / R, x9 = 530, y9 = 218;
  const near = (o) => (o.op === 'text' ? o.at[0] * c.k > cx - R - 24 && o.at[1] * c.k > cy - R - 40 : o.path.some((s) => s[0] !== 'Z' && s[s.length - 2] * c.k > cx - R - 24 && s[s.length - 1] * c.k > cy - R - 40)), panel = c.ops.find((o) => o.op === 'fill' && o.path.length > 8);
  out.push(`<g transform="translate(${n(x9 - cx * k)} ${n(y9 - cy * k)}) scale(${n(k, 4)})" data-over="pfd" data-tiny="1">${ink(c, { keep: (o) => near(o) && JSON.stringify(o.path) !== JSON.stringify(panel?.path) && o.op !== 'text' })}</g>`);
  const L = (from, to, label, sub, an) => out.push(leader([from, ...to], label, { size: 9.8, sub, anchor: an, r: 1.6 }));
  const gems = c.ops.filter((o) => o.op === 'fill' && /6fe08a|111, 224, 138/i.test(o.c) && o.path.filter((q) => q[0] !== 'Z').length === 4).map((o) => { const v = o.path.filter((q) => q[0] !== 'Z').map((q) => q.slice(-2)); return [v.reduce((a, b) => a + b[0], 0) / 4, v.reduce((a, b) => a + b[1], 0) / 4].map((q, i) => (i ? y9 + (q * c.k - cy) * k : x9 + (q * c.k - cx) * k)); });
  if (gems.length < 2) throw new Error('the display on final shows no green diamonds: read it again where the craft is on the path');
  const [down, aside] = [...gems].sort((a, b) => b[1] - a[1]);
  L([down[0] + 6, down[1]], [[down[0] + 96, down[1] + 26], [down[0] + 108, down[1] + 26]], 'the centreline'); L([aside[0] + 6, aside[1] + 2], [[aside[0] + 62, aside[1] + 62], [aside[0] + 74, aside[1] + 62]], 'the slope');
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
