// part-home.mjs: the way back. Asking to go home; the ground under it on the real map; the entry's corridor; how a bank is a
// steering wheel; the last two hundred kilometres; the last eight; and what stops a flight, or stops it starting. MIT.

import { art, clock, key, say, state, steps, thousands, words } from './book.mjs';
import { thin } from './chart.mjs';
import { cite } from './facts.mjs';
import { RE, cross, dot as dot3, homeCountry, unit } from './geo.mjs';
import { PAGE, lineOf } from './horizon.mjs';
import { ink } from './panels.mjs';
import { shadow } from './model.mjs';
import { attitude, lay } from './part-craft.mjs';
import { C, clip, dim, dot, el, fill, glow, keycap, leader, line, linear, n, spark, stroke, text } from './pen.mjs';
import { lay as layLand, remember, survey } from './relief.mjs';
import { sunOf, townsOf } from './ribbon.mjs';
import { RING } from './ring-art.mjs';
import { drawn } from './solid.mjs';
import { trace } from './trace.mjs';

const D = Math.PI / 180, FIRE = '#ff9a66';

export default async function home(book, { F, E, K, air, panels, model }) {
  book.part('Home');
  const H = F.loop.home, HOT = { h: E.hottest.alt };
  book.page({ id: 'home', title: 'Home', plate: 'entry', at: 'left:46pt;top:40pt', where: HOT, now: state(E.hottest), alt: 'The craft in the entry, the air glowing round it',
    body: words(50, 104, 236, `<p>It took ${say((K.prop0 - E.orbit.prop) / 1000)} tonnes of propellant to get you up to this speed, and you have ${say(E.letgo.prop / 1000)} left. So you will hand it to the air instead. All you need is to hit the air at the right angle, belly first, half a world early.</p>`) });

  // ---- the ground under it, the map turned so that the way home runs across it unbroken
  book.page({ id: 'askhome', title: 'Asking to go home', where: { h: 0, dark: true }, light: 0.04, strip: 'level', now: state(E.burn), draw: art(ground({ F, E }), 'The ground under the flight, on the real map, day and night as they lie when the drive burns'), body: [
    words(44, 88, 372, `<p>Press ${key('R')}. The crew waits for a pass that comes down over Texas. There are four or five in a row each day, one an orbit, and then none for nineteen hours. ${key('R')} again skips the wait.</p>`),
    words(448, 88, 372, `<p>It turns the craft round and burns backwards for ${(E.coast.t - E.burn.t).toFixed(0)} seconds: ${E.burn.ret.dv.toFixed(0)} metres a second, out of ${thousands(Math.round(E.burn.vorb))}. The other side of the orbit drops into the air. The rest is falling, ${Math.round((E.interface.t - E.coast.t) / 60)} minutes of it.</p>`),
  ] });

  // ---- the entry
  const fireW = fire({ F, E, K, air, model });
  book.page({ id: 'entry', title: 'Through the fire', at: 'left:424pt;top:40pt', where: { h: 0, dark: true }, light: 0, tone: FIRE, strip: 'level', now: state(E.hottest), draw: art(fireW, 'The entry: how high against how fast, the craft at the angle it was flown, and the heat and load that would end it'), body: [
    words(426, 92, 394, `<p>She holds her nose ${cite('40', 'Nose 40° above the air’s flow')} degrees above the way she is going, all the way down to Mach 5, and the belly takes the heat. There is no steering with the nose. What the crew can choose is how much of the lift points up: every two seconds it flies the rest of the entry in its head, and banks a little more or a little less.</p>`),
  ] });

  // ---- a bank is a steering wheel
  book.page({ id: 'banks', title: 'A bank is a steering wheel', where: { h: 60000 }, tone: FIRE, now: state(H.find((m) => m.ret.phase === 5 && m.alt < 60000)), draw: art(turns({ F, E, K, model }), 'The entry’s way from the Pacific to Texas from above, and the craft from behind at each change of bank'), body: [
    words(44, 88, 372, `<p>How far she banks sets how fast she sinks, and so how far she goes. Which way she banks sets which way she turns. When the runway has drifted too far to one side she rolls over to the other: ${say(E.terminal.ret.reversals)} times today.</p>`),
    words(448, 88, 372, `<p><b>By hand.</b> The magenta mark on the bank scale is what the crew would fly. Lead it by about half a second: a hand that only follows it goes past the limit on load, ${cite('2.70 g', 'but 4.87 m/s and 2.70 g')} against ${K.home.LOAD_LIMIT}.</p>`),
  ] });

  // ---- the last two hundred kilometres
  book.page({ id: 'glide', title: 'Nothing lit', where: { h: 0, dark: true }, light: 0, bare: true, strip: 'level', now: state(E.terminal), draw: art(await glide(F, E, K), 'The glide to the runway from the south and above, over the real country, on posts: height and distance to one scale'), body: [
    words(44, 316, 296, `<p>Thirty kilometres up, at two and a half times the speed of sound, and she is a glider now. She has to arrive at one place with neither too much height nor too little.</p><p>With too much, the nose goes higher and wastes it, or she goes once more round the last turn. With too little there is nothing to be done, which is why she never starts with too little.</p>
      <p><b>By hand.</b> Follow the cross. The drive comes back at a whisper for the last fifteen kilometres.</p>`),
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
    body: words(50, 104, 262, `<p>She touched ${Math.round(E.stopped.ret.tdAlong)} metres past the threshold, two centimetres off the line, sinking at ${E.stopped.ret.tdSink.toFixed(2)} metres a second. Two hours and eight minutes ago you were standing where you are now, and it was the Earth that moved.</p><p>There are ${(E.stopped.prop / 1000).toFixed(1)} tonnes left in the tanks. ${key('Backspace')} takes you back to the beginning, with them full.</p>`) });

  // ---- when it says no, when it has got away from you, and what breaks her
  book.page({ id: 'refused', title: 'When it says no', where: { h: 0, dark: true }, light: 0.1, strip: 'level', body: refused() });
  book.page({ id: 'lost', title: 'When it has got away from you', where: { h: 0, dark: true }, light: 0.12, strip: 'level', draw: art(lost(E), 'Five keys that get you out of trouble'), body: [] });
  if (model) book.page({ id: 'breaks', title: 'Five ways to break her', where: { h: 0, dark: true }, light: 0.08, tone: C.alarm, strip: 'level', draw: art(breaks(K, model), 'Five accidents, drawn as a cabin card draws them'), body: [] });
}

// The Earth laid flat from sixty degrees west all the way round to sixty degrees west, the way home across it; the night as it lies when the
// drive burns, with the towns lit.
function ground({ F, E }) {
  const H = F.loop.home, out = [], lo0 = -60, k = PAGE.w / 360, la1 = 64, la0 = -58, y0 = 172, X = (lo) => ((((lo - lo0) % 360) + 360) % 360) * k, Y = (la) => y0 + (la1 - la) * k * 1.04, bottom = Y(la0);
  const S = remember('flat', [lo0, la0, la1], () => survey((lo, la) => [la, ((lo + 540) % 360) - 180], [lo0, lo0 + 360, 720], [la0, la1, 244], { round: 100 })), sun = sunOf(E.burn), high = (lo, la) => (Math.asin(Math.max(-1, Math.min(1, dot3([Math.cos(la * D) * Math.cos(lo * D), Math.cos(la * D) * Math.sin(lo * D), Math.sin(la * D)], sun)))) / D);
  out.push(`<defs>${clip('gm', `M0 ${n(y0)}H${PAGE.w}V${n(bottom)}H0Z`)}</defs><g clip-path="url(#gm)">`, el('rect', { x: 0, y: y0, width: PAGE.w, height: bottom - y0, fill: '#164062' }), layLand(S, (lo, la) => [(lo - lo0) * k, Y(la)], { dim: 0.92 }));
  for (let i = 0; i < 16; i++) { const e = 1.5 - i * 1.15; out.push(fill(trace((lo, la) => high(lo, la) < e, { u: [lo0, lo0 + 360, 120], v: [la0, la1, 60] }).map((l) => line(l.map(([lo, la]) => [(lo - lo0) * k, Y(la)]), true)).join(''), { c: '#02050b', o: 0.095, rule: 'evenodd' })); }
  const lit = townsOf().map(([v, p]) => [Math.atan2(v[1], v[0]) / D, Math.asin(v[2]) / D, p]).filter(([lo, la, p]) => p > 4e4 && la > la0 && la < la1 && high(lo, la) < -3); for (const [least, r, o] of [[4e4, 0.55, 0.5], [6e5, 1, 0.8], [3e6, 1.7, 1]]) out.push(stroke(lit.filter((q) => q[2] >= least).map(([lo, la]) => `M${n(X(lo), 1)} ${n(Y(la), 1)}h0`).join(''), { w: r, c: '#ffd9a0', o }));
  const runs = (list) => { const r = []; let cur = []; for (const m of list) { if (cur.length && Math.abs(X(m.lon) - X(cur[cur.length - 1].lon)) > 200) { r.push(cur); cur = []; } cur.push(m); } r.push(cur); return r.filter((q) => q.length > 1).map((q) => line(thin(q.map((m) => [X(m.lon), Y(m.lat)]), 0.05))); };
  for (const r of runs([...F.climb.track.filter((m) => m.t <= 752), ...F.loop.docking])) out.push(stroke(r, { w: 1.2, c: C.path, o: 0.7, dash: '5 3' }));
  for (const r of runs(H.filter((m) => m.t <= E.interface.t))) out.push(glow(r, { w: 1.9, c: C.path, reach: 8 })); for (const r of runs(H.filter((m) => m.t >= E.interface.t))) out.push(glow(r, { w: 2.4, c: FIRE, reach: 11 }));
  out.push('</g>', stroke(line([[0, y0], [PAGE.w, y0]]) + line([[0, bottom], [PAGE.w, bottom]]), { w: 0.6, c: '#9cc9f0', o: 0.6 }));
  const halo = (t) => t.replace(/<text/g, '<text stroke="#050b12" stroke-width="3" stroke-opacity="0.75" paint-order="stroke" stroke-linejoin="round"');
  for (const [name, la, lo] of [['Africa', 8, 21], ['Australia', -25, 134], ['Asia', 48, 92], ['North America', 48, -104], ['the Pacific', -14, -152], ['the Indian Ocean', -14, 76]]) out.push(halo(text(X(lo), Y(la), name, { size: 11, c: '#cfdbe4', anchor: 'middle' })));
  const spot = (m, name, dx, dy, an) => { const x = X(m.lon), y = Y(m.lat); out.push(dot(x, y, 3.8, C.night), dot(x, y, 2.6, '#fff'), stroke(line([[x + Math.sign(dx) * 3, y + Math.sign(dy) * 4], [x + dx * 0.86, y + dy * 0.86]]), { w: 0.6, c: C.ink }), halo(text(x + dx, y + dy + (dy > 0 ? 9 : -11), name, { size: 11.4, c: '#fff', anchor: an }) + text(x + dx, y + dy + (dy > 0 ? 22 : 2), clock(m.t), { size: 9.6, face: 'mono', c: C.ink, anchor: an }))); };
  spot(E.letgo, 'let go of the Ring', 6, -26, 'start'); spot(E.burn, 'tail first, and burn', 20, 30, 'start'); spot(E.interface, 'the first air', -6, -34, 'end'); spot(E.hottest, 'hottest', -18, -28, 'end'); spot(E.stopped, 'home', 10, 32, 'middle');
  return out;
}

// How high against how fast, the clock running to the right as the speed runs out: the air's own wall under it, where the nose would melt or
// the frame give, filled to the ground; and the craft on its way, at the angle to level it flew at.
function fire({ F, E, K, air, model }) {
  const H = F.loop.home, out = [], base = lineOf({ h: 0 })(0), kx = 846 / 7800, ky = 452 / 124000, X = (v) => 850 - v * kx, Y = (h) => base - h * ky, SG = 1.7415e-4;   // return.cpp, SUTTON_GRAVES; a nose of 1 m
  const floorOf = (fn) => { const p = []; for (let v = 40; v <= 7900; v += v < 400 ? 20 : 50) { let lo = 0, hi = 90000; for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (fn(v, mid)) lo = mid; else hi = mid; } p.push([v, lo]); } return p; };
  const perPa = E.heaviest.ret.load / E.heaviest.qbar;   // the load goes with the air's push at the entry's fixed angle: the ratio is the flight's own, at its heaviest
  const heat = floorOf((v, h) => SG * Math.sqrt(air.rho(h)) * v ** 3 > K.home.HEAT_LIMIT), load = floorOf((v, h) => 0.5 * air.rho(h) * v * v * perPa > K.home.LOAD_LIMIT), wall = heat.map(([v, h], i) => [X(v), Y(Math.max(h, load[i][1]))]);
  out.push(`<defs>${linear('fire9', [0, Y(74000)], [0, base], [[0, '#ff7a3c', 0.72], [0.45, '#b8401c', 0.6], [1, '#3a130a', 0.75]])}</defs>`, fill(line([[X(7900) - 20, wall[wall.length - 1][1]], ...[...wall].reverse(), [PAGE.w + 10, wall[0][1]], [PAGE.w + 10, base], [-10, base], [-10, wall[wall.length - 1][1]]], true), { c: 'url(#fire9)' }), glow(line(thin(wall, 0.05)), { w: 1.3, c: '#ffb48a', reach: 8, core: null }));
  const on = H.filter((m) => m.ret.phase >= 5 && m.ret.touched < 0.5 && m.tas < 7900), at = (m) => [X(m.tas), Y(m.alt)]; out.push(glow(line(thin(on.map(at), 0.05)), { w: 2.4, c: '#ffd9c2', reach: 12 }));
  const sh = model && shadow(model, 'craft-fire'); if (sh) out.push(`<defs>${sh.shape}</defs>`);
  const lab = (m, name, sub, dx, dy, an = 'start') => { const [x, y] = at(m); if (sh) out.push(sh.at(x, y, 1.7, m.pitch, { c: '#fff' })); else out.push(dot(x, y, 3, '#fff')); out.push(text(x + dx, y + dy, name, { size: 12, c: '#fff', anchor: an }), text(x + dx, y + dy + 13.6, sub, { size: 10, face: 'mono', c: C.ink, anchor: an })); };
  lab(H.find((m) => m.ret.phase >= 5 && m.alt < 112000), 'the first air', `120 km, ${clock(E.interface.t)}`, 40, 0); lab(E.hottest, 'hottest', `${(E.hottest.ret.heat / 1000).toFixed(0)} kW/m², the nose at ${thousands(Math.round(E.hottest.ret.temp))} K`, 24, -30); lab(E.heaviest, 'heaviest', `${E.heaviest.ret.load.toFixed(2)} g. It will feel like four.`, -10, -58); lab(E.terminal, 'a glider', `Mach ${E.terminal.mach.toFixed(1)}, ${(E.terminal.alt / 1000).toFixed(0)} km`, 34, -62, 'middle');
  const h9 = wall.find((p) => p[0] < 240), l9 = wall.find((p) => p[0] < 640); out.push(text(150, Y(38000), 'here the nose melts', { size: 15, face: 'text', c: '#ffe2d2', weight: 600 }), text(150, Y(38000) + 15, `past ${K.home.HEAT_LIMIT / 1000} kilowatts on each square metre`, { size: 11, c: '#ffd0b8' }), text(560, Y(12000), 'here the frame gives', { size: 15, face: 'text', c: '#ffe2d2', weight: 600 }), text(560, Y(12000) + 15, `past ${K.home.LOAD_LIMIT} g`, { size: 11, c: '#ffd0b8' }));
  for (const v of [7000, 6000, 5000, 4000, 3000, 2000, 1000]) out.push(stroke(line([[X(v), base], [X(v), base + 6]]), { w: 0.6, c: C.soft }), text(X(v), base + 19, `${v / 1000} km/s`, { size: 9.6, face: 'mono', anchor: 'middle' }));
  for (const h of [20, 40, 60, 80, 100, 120]) out.push(text(PAGE.w - 14, Y(h * 1000) + 3, `${h} km`, { size: 9.4, face: 'mono', c: C.soft, anchor: 'end' }));
  return out;
}

// The entry from above: the great circle from the first air to the runway laid level across the page, the land each side of it, and the way
// she really went, as a ribbon as wide as her wings look from above at the bank she held. Under it, from behind, every bank she rolled to.
function turns({ F, E, K, model }) {
  const H = F.loop.home.filter((m) => m.t >= E.interface.t && m.t <= E.terminal.t + 400), out = [], ec = (la, lo) => [Math.cos(la * D) * Math.cos(lo * D), Math.cos(la * D) * Math.sin(lo * D), Math.sin(la * D)], a = ec(H[0].lat, H[0].lon), b = ec(E.stopped.lat, E.stopped.lon), nrm = unit(cross(a, b)), fwd = cross(nrm, a), whole = Math.acos(dot3(a, b)) * RE;
  const k = 812 / whole, x0 = 24, y0 = 246, half = 95 / k, along = (v) => Math.atan2(dot3(v, fwd), dot3(v, a)) * RE, left = (v) => Math.asin(dot3(v, nrm)) * RE, P = (m) => { const v = ec(m.lat, m.lon); return [x0 + along(v) * k, y0 - left(v) * k]; };
  const spot = (s, c) => { const f = s / RE, g = c / RE, p = [0, 1, 2].map((i) => Math.cos(g) * (Math.cos(f) * a[i] + Math.sin(f) * fwd[i]) + Math.sin(g) * nrm[i]); return [Math.asin(p[2]) / D, Math.atan2(p[1], p[0]) / D]; };
  const s0 = -x0 / k, s1 = (PAGE.w - x0) / k, S = remember('entry', [H[0].lat, H[0].lon, E.stopped.lat, E.stopped.lon].map((v) => Math.round(v * 100) / 100), () => survey((s, c) => spot(s, c), [s0, s1, 760], [-half, half, 170], { round: 0.01 }));
  out.push(`<defs>${clip('ent', `M0 ${n(y0 - 95)}H${PAGE.w}V${n(y0 + 95)}H0Z`)}</defs><g clip-path="url(#ent)">`, el('rect', { x: 0, y: y0 - 95, width: PAGE.w, height: 190, fill: '#164062' }), layLand(S, (s, c) => [x0 + s * k, y0 - c * k]), stroke(line([[0, y0], [PAGE.w, y0]]), { w: 0.6, c: '#fff', o: 0.6, dash: '7 5' }));
  // the ribbon: its near edge light, its far edge dark, so that it can be seen to roll over
  const R = H.filter((m, i) => i % 2 === 0), W = 9, L = [], Q = []; R.forEach((m, i) => { const p = P(m), q = P(R[Math.min(R.length - 1, i + 1)]), o = P(R[Math.max(0, i - 1)]), l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, nx = -(q[1] - o[1]) / l, ny = (q[0] - o[0]) / l, bank = (m.ret.phase === 5 ? m.ret.bankCmd : m.roll) * D, w = 1.6 + W * Math.abs(Math.cos(bank)); L.push([p[0] + nx * w, p[1] + ny * w, bank]); Q.push([p[0] - nx * w, p[1] - ny * w]); });
  // rolled left, the left wing is the low one and dark; rolled right, the other: where the two change sides she has rolled over
  for (let i = 0, from = 0; i < R.length; i++) { const s = Math.sign(L[i][2]) || 1; if (i + 1 < R.length && (Math.sign(L[i + 1][2]) || 1) === s) continue; const a9 = L.slice(from, i + 2), b9 = Q.slice(from, i + 2), c9 = a9.map((p, j) => [(p[0] + b9[j][0]) / 2, (p[1] + b9[j][1]) / 2]), [hi, lo] = s < 0 ? [b9, a9] : [a9, b9]; if (a9.length > 1) out.push(fill(line([...hi, ...[...c9].reverse()], true), { c: '#ffd2b4', o: 0.95 }), fill(line([...lo, ...[...c9].reverse()], true), { c: '#a5401b', o: 0.95 })); from = i + 1; }
  out.push(stroke(line(L), { w: 0.7, c: '#fff' }), stroke(line(Q), { w: 0.7, c: '#fff' }), '</g>');
  const halo = (t) => t.replace(/<text/g, '<text stroke="#071018" stroke-width="3" stroke-opacity="0.75" paint-order="stroke" stroke-linejoin="round"'), at9 = (la, lo) => { const v = ec(la, lo); return [x0 + along(v) * k, y0 - left(v) * k]; };
  for (const [name, la, lo, an] of [['California', 36.9, -119.8, 'middle'], ['Texas', 31.2, -99.6, 'middle'], ['Hawaii', 21.6, -157.2, 'start'], ['the Pacific', 24.5, 176, 'middle']]) { const [x, y] = at9(la, lo); if (y > y0 - 90 && y < y0 + 90) out.push(halo(text(x, y + 4, name, { size: 11, c: '#e6eef4', anchor: an }))); }
  const z = P(E.stopped); out.push(spark(...z, { r: 2.4, c: '#fff', reach: 9 }), halo(text(z[0] - 2, z[1] - 14, '17C', { size: 11.4, c: '#fff', anchor: 'middle' })), halo(text(x0 + 4, y0 + 20, 'the first air', { size: 11, c: '#fff' })));
  // from behind, at each bank she rolled to
  const banks = []; for (const m of F.loop.home.filter((q) => q.ret.phase === 5 && q.t > E.interface.t + 200)) { const s = Math.sign(m.ret.bankCmd), last = banks[banks.length - 1]; if (Math.abs(m.ret.bankCmd) < 12) continue; if (!last || last.s !== s) banks.push({ s, list: [m] }); else last.list.push(m); }
  if (banks.length !== Math.round(E.terminal.ret.reversals) + 1) throw new Error(`${banks.length} banks for ${E.terminal.ret.reversals} reversals`);
  const line9 = lineOf({ h: 60000 }), step = 776 / banks.length; banks.forEach((q, i) => {
    const m = q.list[Math.floor(q.list.length / 2)], x = 44 + step * (i + 0.5), y = 420, turn = m.ret.bankCmd, r = drawn(model.stand({ gear: 0, probe: 0 }), { R: [0, Math.sin(turn * D), Math.cos(turn * D)], U: [0, Math.cos(turn * D), -Math.sin(turn * D)], F: [-1, 0, 0] }, { k: 4.3, at: [x, y], res: 8 }), p = P(m);
    out.push(stroke(line([p, [x, y0 + 106], [x, y - 46]]), { w: 0.45, c: C.soft, o: 0.85 }), dot(...p, 2, '#fff'), stroke(line([[x - 42, y], [x + 42, y]]), { w: 0.5, c: C.soft, dash: '4 3' }), lay(r, { body: '#0d1622', w: 0.95 }), text(x, y + 60, `${Math.abs(turn).toFixed(0)}° ${turn > 0 ? 'right' : 'left'}`, { size: 11.6, c: '#fff', anchor: 'middle' }), text(x, y + 74, clock(q.list[0].t).slice(2), { size: 9.4, face: 'mono', anchor: 'middle' }));
  });
  return out;
}

// The last two hundred kilometres from the south and above, the ground tipped away from the eye, everything to one scale: the real country,
// Natural Earth's towns, lakes, rivers and roads, and over it the way she came down, on a post every ten kilometres.
async function glide(F, E, K) {
  const H = F.loop.home.filter((m) => m.t >= E.terminal.t), out = [], k = 3.62, tip = 36 * D, x1 = 742, y1 = 452, P = (e, nn, h = 0) => [x1 + e * k, y1 - nn * k * Math.sin(tip) - h * k * Math.cos(tip)], at = (m, h = m.alt / 1000) => P(m.siteE / 1000, m.siteN / 1000, h), home = await homeCountry(), la0 = K.has ? E.go.lat : 0, lo0 = E.go.lon;
  const flat = ([lo, la]) => P((lo - lo0) * D * 6371 * Math.cos(la * D), (la - la0) * D * 6371), seen = (l) => l.some(([x, y]) => x > -60 && x < 930 && y > 150 && y < 620), way = (set, close, keep = () => true) => set.filter(keep).map((q) => q.l.map(flat)).filter(seen).map((l) => line(thin(l, 0.15), close)).join('');
  out.push(`<defs>${linear('gnd', [0, 180], [0, 576], [[0, '#070b11'], [0.35, '#101a20'], [1, '#16232a']])}</defs>`, el('rect', { x: 0, y: 0, width: PAGE.w, height: PAGE.h, fill: '#06080c' }), el('rect', { x: 0, y: 180, width: PAGE.w, height: 396, fill: 'url(#gnd)' }));
  out.push(fill(way(home.towns, true), { c: '#ffb870', o: 0.2, rule: 'evenodd' }), stroke(way(home.towns, true), { w: 0.4, c: '#ffcf94', o: 0.5 }), stroke(way(home.rivers, false), { w: 0.6, c: '#4f93c0', o: 0.75 }), fill(way(home.lakes, true), { c: '#2a6a99' }), stroke(way(home.lakes, true), { w: 0.4, c: '#a9d6f5', o: 0.9 }));
  out.push(stroke(way(home.roads, false, (q) => q.kind !== 0), { w: 0.35, c: '#e8b57c', o: 0.4 }), stroke(way(home.roads, false, (q) => q.kind === 0), { w: 0.75, c: '#ffd09a', o: 0.75 }));
  // its shadow on the ground, its posts, and the way itself as a curtain of light
  const path = H.filter((m) => m.ret.phase <= 8), pts = path.map((m) => at(m)), low = path.map((m) => at(m, 0)); out.push(fill(line([...thin(pts, 0.05), ...thin(low, 0.05).reverse()], true), { c: C.path, o: 0.07 }), stroke(line(thin(low, 0.05)), { w: 0.7, c: C.path, o: 0.5, dash: '4 3' }));
  const total = path[0].ret.togo, posts = []; for (let d = 0; d <= 200; d += 10) { const m = path.reduce((a, b) => (Math.abs(b.ret.togo - d * 1000) < Math.abs(a.ret.togo - d * 1000) ? b : a)); if (d * 1000 > total) continue; posts.push([d, m]); }
  for (const [d, m] of posts) if (d >= 20) out.push(stroke(line([at(m, 0), at(m)]), { w: d % 50 ? 0.45 : 1, c: d % 50 ? C.path : '#fff', o: d % 50 ? 0.6 : 0.9 }));
  out.push(glow(line(thin(pts, 0.04)), { w: 2.2, c: C.path, reach: 11 }));
  const halo = (t) => t.replace(/<text/g, '<text stroke="#0a1016" stroke-width="3" stroke-opacity="0.75" paint-order="stroke" stroke-linejoin="round"');
  for (const [d, m] of posts) if (d && d % 50 === 0) { const [x, y] = at(m); out.push(dot(x, y, 3.4, C.night), dot(x, y, 2.3, '#fff'), halo(text(x + 7, y - 21, `${d} km to go`, { size: 11.6, c: '#fff' }) + text(x + 7, y - 8, `${(m.alt / 1000).toFixed(0)} km up, ${m.mach >= 1 ? `Mach ${m.mach.toFixed(1)}` : `${m.tas.toFixed(0)} m/s`}`, { size: 9.8, face: 'mono', c: C.ink }))); }
  const m1 = path.find((m) => m.mach < 1), p1 = at(m1); out.push(dot(...p1, 2, C.path), halo(text(p1[0] - 7, p1[1] + 17, 'below Mach 1', { size: 10.8, c: C.ink, anchor: 'end' })));
  const th = P(0, 0), end = P(0, -K.home.RUNWAY_M / 1000); out.push(stroke(line([th, end]), { w: 3.4, c: '#fff', cap: 'butt' }), halo(text(th[0] + 9, th[1] + 8, '17C', { size: 12, c: '#fff' })));
  const T = path.filter((m) => m.ret.togo < 40000 && m.ret.togo > 16000), tm = T[Math.floor(T.length / 2)]; { const [x, y] = at(tm); out.push(halo(text(x + 14, y - 26, 'the last turn,', { size: 11, c: '#fff' }) + text(x + 14, y - 13, 'ten kilometres across', { size: 11, c: '#fff' }))); }
  for (const [name, la, lo] of [['Dallas', 32.72, -96.66], ['Fort Worth', 32.7, -97.4], ['Wichita Falls', 33.9, -98.5], ['Abilene', 32.45, -99.73], ['Oklahoma City', 35.47, -97.52]]) { const [x, y] = flat([lo, la]); if (x > 40 && x < 830 && y > 200 && y < 540) out.push(halo(text(x, y + 14, name, { size: 10.8, c: '#ffe0b8', anchor: 'middle' }))); }
  out.push(dim([44, 540], [44 + 50 * k, 540], '50 km', { size: 9.6, c: C.ink }));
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

// The line the screen prints, large, and what to do about it
const refused = () => {
  const six = [
    ['The approach starts in orbit', 'Get there first. The lowest point of your path has to be above 150 kilometres.'],
    ['The Ring is so far away', `The crew docks and lands from within ${cite('50 km', 'in orbit within 50 km of the Ring').replace('km', 'kilometres')} of it. ${key('4')} points you at it.`],
    ['Passing the Ring too fast', 'Under fifty metres a second. Take off the difference and ask again.'],
    ['Docked: let go first', `${key('P')} lets go.`],
    ['Riding with the Ring', `You are moving with the deck. ${key('7')} takes you off it, and then you can ask.`],
    ['Too little propellant', `A deck landing wants a tonne in the tanks. Go home while you can: it takes less than half of one.`],
  ];
  return [words(44, 88, 640, '<p>The crew will not start what it cannot finish. It says so in one line at the middle of the screen, and carries on with what it was doing. These are the ones you will meet.</p>'),
    ...six.map(([a, b], i) => `<div class="t" style="left:${44 + (i % 2) * 404}pt;top:${164 + Math.floor(i / 2) * 114}pt;width:372pt"><p style="font:400 20pt/1.3 'B612';color:#fff">${a}</p><p style="margin-top:6pt">${b}</p></div>`)];
};

// Five keys for when it has gone wrong, standing on the line
function lost(E) {
  const out = [], y0 = lineOf({ h: 0 })(0), rows = [
    ['1', C.path, 'Everything is turning.', 'It holds her where she is pointing, and the turning stops.'], ['4', C.path, 'You cannot find the Ring.', 'It puts the nose on it, wherever it is, and keeps it there.'],
    ['Space', C.guide, 'You have lost the cross.', 'Give it back. The crew picks up the flight from wherever you have got to, whatever you have done to it.'],
    ['R', C.guide, 'You are running out.', `Go home. It takes ${Math.round((E.letgo.prop - E.stopped.prop) / 10) * 10} kilograms from orbit. The climb leaves you ${(E.orbit.prop / 1000).toFixed(1)} tonnes.`], ['Backspace', C.ink, 'You have hit something.', 'Back to where you began. Nothing is counted against you.'],
  ];
  const cut = (t, w) => t.split(' ').reduce((r, q) => { if (r.length && `${r[r.length - 1]} ${q}`.length <= w) r[r.length - 1] += ` ${q}`; else r.push(q); return r; }, []);
  rows.forEach(([k, c, head, body], i) => { const y = 122 + i * 80, w = Math.max(54, k.length * 11 + 26), x = 230 - w / 2; out.push(keycap(x, y, k, { h: 54, w, size: 21, c, lit: 0.3 }), text(258, y - 5, head, { size: 21, face: 'title', c: '#fff' }), ...cut(body, 92).map((t, j) => text(259, y + 13 + j * 14.4, t, { size: 11.4, face: 'text', c: '#d3dce4' }))); });
  return out;
}

// Five accidents, each to its own scale and all of them the craft's own shape
function breaks(K, model) {
  const out = [], y0 = lineOf({ h: 0 })(0), S = model.S, side = (o, k, x, y, turn = 0) => { const a = turn * D; return drawn(model.stand(o), { R: [Math.cos(a), -Math.sin(a), 0], U: [Math.sin(a), Math.cos(a), 0], F: [0, 0, 1] }, { k, at: [x, y], res: 8 }); };
  const cross9 = (x, y, r = 11) => stroke(line([[x - r, y - r], [x + r, y + r]]) + line([[x + r, y - r], [x - r, y + r]]), { w: 3.2, c: C.alarm }), put = (x, y, head, rows) => out.push(text(x, y, head, { size: 13.4, face: 'text', c: '#fff', weight: 600 }), ...rows.map((t, i) => text(x, y + 15.6 + i * 14, t, { size: 11, c: C.ink }))), arrow = (a, b, c = C.alarm, w = 2) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; return stroke(line([a, [b[0] - u[0] * 7, b[1] - u[1] * 7]]), { w, c }) + fill(line([b, [b[0] - u[0] * 11 - u[1] * 5, b[1] - u[1] * 11 + u[0] * 5], [b[0] - u[0] * 11 + u[1] * 5, b[1] - u[1] * 11 - u[0] * 5]], true), { c }); };
  const cell = (i) => [44 + (i % 3) * 270, i < 3 ? 96 : 304], say2 = (i, head, rows) => put(cell(i)[0], cell(i)[1] + 146, head, rows);
  // the spoke
  { const [x, y] = [cell(0)[0] + 118, cell(0)[1] + 62], k = 2.7, h = 35 * k; out.push(`<defs>${clip('br1', `M${cell(0)[0]} ${cell(0)[1]}h236v124h-236Z`)}</defs><g clip-path="url(#br1)">`, fill(line([[x, y - 90], [x + h, y - 90], [x + h, y + 90], [x, y + 90]], true), { c: '#0f1a26' }), stroke(line([[x, y - 90], [x, y + 90]]) + line([[x + h, y - 90], [x + h, y + 90]]), { w: 1.6 }), stroke(line(Array.from({ length: 5 }, (_, i) => [x + (i % 2 ? h : 0), y - 90 + i * 45])), { w: 0.7, o: 0.8 }), lay(side({ gear: 0, probe: 1 }, k, x - 48, y), { w: 1 }), '</g>', arrow([x + h + 58, y - 36], [x + h + 12, y - 36]), cross9(x - 1, y)); say2(0, 'Among the spokes', [`One comes round every ${say((2 * Math.PI) / K.spin / RING.spokes)} seconds.`, 'Touch the Ring with nothing but', 'the probe and the wheels.']); }
  // the port
  { const [x0, y] = [cell(1)[0], cell(1)[1] + 62], k = 6.2, r = side({ gear: 0, probe: 1 }, k, x0 + 176 - S.PROBE * k, y), nose = r.P([S.PROBE, 0, 0]); out.push(`<defs>${clip('br2', `M${x0} ${y - 62}h236v124h-236Z`)}</defs><g clip-path="url(#br2)">`, lay(r, { w: 1 }), '</g>', stroke(line([[nose[0] + 5, y - 60], [nose[0] + 5, y - 10], [nose[0] + 22, y - 3], [nose[0] + 22, y + 3], [nose[0] + 5, y + 10], [nose[0] + 5, y + 60]]), { w: 2 }), arrow([nose[0] - 90, y + 40], [nose[0] - 26, y + 40]), cross9(nose[0], y)); say2(1, 'Into the port', ['At three metres a second. The probe', 'gives forty centimetres, and then', 'it is your nose.']); }
  // a leg
  { const [x, y] = [cell(2)[0] + 108, cell(2)[1] + 58], k = 8.4, a = -9, r = drawn(model.stand({ gear: 1, probe: 0 }), { R: [0, Math.sin(a * D), Math.cos(a * D)], U: [0, Math.cos(a * D), -Math.sin(a * D)], F: [-1, 0, 0] }, { k, at: [x, y + 14], res: 7 }), low = r.box[3]; out.push(lay(r, { w: 1 }), stroke(line([[cell(2)[0], low], [cell(2)[0] + 224, low]]), { w: 2 }), arrow([x + 100, y - 52], [x + 100, y - 8]), cross9(x + 31, low - 8, 10)); say2(2, 'Onto a leg', [`Sinking at ${say(K.deck.CRASH_SINK)} metres a second, sliding`, `at ${say(K.deck.CRASH_DRIFT)}, or leaning ${say(K.deck.CRASH_TILT_DEG)} degrees`, 'folds one.']); }
  // off the hover
  { const [x, y] = [cell(3)[0] + 96, cell(3)[1] + 34], k = 4.3, r = side({ gear: 1, probe: 0 }, k, x, y, -14); out.push(lay(r, { w: 1 }), arrow([x + 4, y + 34], [x + 4, y + 82]), stroke(line([[x - 96, y + 92], [x + 136, y + 92]]), { w: 2, c: C.ring })); say2(3, 'Off the hover', ['Over the deck you weigh what you weigh', 'at home, and only the drive holds you up.', 'Keep the hold on: the key is 6.']); }
  // the ground
  { const [x, y] = [cell(4)[0] + 84, cell(4)[1] + 30], k = 4.3, r = side({ gear: 0, probe: 0 }, k, x, y, -24); out.push(lay(r, { w: 1 }), arrow([x + 88, y + 44], [x + 132, y + 66]), stroke(line([[x - 84, y + 96], [x + 152, y + 96]]), { w: 2 })); say2(4, 'Into the ground', ['The nose under the horizon and the', 'ground close. It is the oldest one,', 'and it still works.']); }
  return out;
}
