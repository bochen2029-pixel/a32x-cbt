// part-climb.mjs: from the runway to orbit. The take-off to the runway's own scale; the climb's corridor; Mach 1, drawn
// from the sound the craft has made; the long push above the air; then the whole flight, round the Earth to scale and
// end to end by the clock. Every curve is a flight of the core (flight.mjs, by way of facts.mjs). MIT.

import { art, clock, key, metres, number, say, see, state, steps, thousands, words } from './book.mjs';
import { axisX, axisY, frame, limit, mark, thin, under } from './chart.mjs';
import { cite } from './facts.mjs';
import { apart, eci, globeCoasts, isLand, orbitPlane, dot as dot3, length, WE, RE } from './geo.mjs';
import { PAGE, lineOf } from './horizon.mjs';
import { shadow } from './model.mjs';
import { attitude } from './part-craft.mjs';
import { C, W, arc, at, cap, clip, curve, dim, dot, el, fill, g, glow, leader, line, n, polar, ringAt, spark, stroke, text } from './pen.mjs';

export default function climb(book, { F, E, K, air, model }) {
  const T = F.climb.track;
  book.part('The climb');
  book.page({ id: 'climb', title: 'The climb', plate: 'runway', at: 'left:46pt;top:40pt', where: { h: 0 }, now: state(E.rotate), alt: 'The craft lifting its nose on runway 17C after sunset',
    body: words(50, 104, 268, `<p>Runway 17C at Dallas/Fort Worth points due south and is four kilometres long. You will use a quarter of it. Twelve minutes after the brakes let go there is no weather, no sound outside and no up, and it all begins with one hand on a throttle.</p>`) });

  // ---- take-off
  const y0 = lineOf({ h: 0 })(0), kx = 776 / K.home.RUNWAY_M, X = (m) => 44 + m * kx, Y = (h) => y0 - h * kx;
  const alt = (m) => Math.max(0, m.alt - 3), roll = T.filter((m) => m.t >= 20 && m.downrange < 4400), art1 = [];
  art1.push(glow(curve(thin(roll.map((m) => [X(m.downrange), Y(alt(m))]), 0.05)), { w: 1.5, c: C.path, reach: 9 }));
  // the craft itself, at the drawing's own scale, once a second: its size, its place and its nose's angle as they were flown
  const down = model && shadow(model, 'craft-down', { state: { gear: 1, probe: 0 } }), up9 = model && shadow(model, 'craft-up');
  if (model) art1.push(`<defs>${down.shape}${up9.shape}</defs>`);
  for (let t = 20; t < 64; t++) { const m = T.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)); if (m.downrange >= 4300) continue; art1.push(model ? (m.gear > 0.5 ? down : up9).at(X(m.downrange), y0 - m.alt * kx, kx, m.pitch) : dot(X(m.downrange), Y(alt(m)), 1.15, C.ink)); }
  if (model) [[T.find((m) => m.t >= 30), 'rolling'], [E.off, 'wheels off'], [E.up300, 'climbing']].forEach(([m, name], i) => art1.push(attitude(model, m, 366 + i * 172, 296, 4, name)));   // three of those moments, near: the nose's angle is the whole of the art
  for (let d = 0; d <= 4000; d += 500) art1.push(stroke(line([[X(d), y0 + 3], [X(d), y0 + (d % 1000 ? 6 : 9)]]), { w: 0.45, c: C.soft }), d % 1000 || d === 4000 ? '' : text(X(d), y0 + 20, d ? `${d / 1000} km` : '0', { size: 8, face: 'mono', anchor: 'middle' }));
  art1.push(stroke(line([[X(K.home.RUNWAY_M), y0 - 1], [X(K.home.RUNWAY_M), y0 + 9]]), { w: 1, c: C.ink }), text(X(K.home.RUNWAY_M), y0 + 20, 'the end of 17C', { size: 8.4, anchor: 'end', c: C.soft }));
  const flag = (no, m, up, label, sub, dx = 0) => { const x = X(m.downrange), y = Y(alt(m)); art1.push(stroke(line([[x, y - (no === 3 ? 20 : 3.5)], [x, y - up]]), { w: 0.4, c: C.soft }), ringAt(x, y - up - 7, 7, { w: 0.6, c: C.ink }), text(x, y - up - 4, String(no), { size: 8, face: 'mono', c: C.ink, anchor: 'middle' }), text(x + 11 + dx, y - up - 4, label, { size: 9.4, c: C.ink }), text(x + 11 + dx, y - up + 7.5, sub, { size: 8.2, face: 'mono' })); };
  flag(3, E.go, 62, 'full throttle', `${(K.thrust / K.mass / K.G0).toFixed(1)} g, along the runway`);
  flag(4, E.rotate, 34, 'pull', `${E.rotate.tas.toFixed(0)} m/s`);
  flag(5, E.off, 62, 'wheels off', `${E.off.tas.toFixed(0)} m/s, ${thousands(Math.round(E.off.downrange))} m`);
  flag(6, E.up300, 58, 'turn left', `${E.up300.tas.toFixed(0)} m/s, 300 m up`);
  book.page({ id: 'takeoff', title: 'Take-off, by hand', where: { h: 0 }, now: state(E.rotate), draw: art(art1, 'The take-off along runway 17C to scale, a mark for every second'), body: [
    steps(44, 100, 372, [
      `${key('Space')} Take the controls. The brakes stay on until you let them go.`,
      `${key('B')} Brakes off.`,
      `${key('Z')} Full throttle. She weighs sixty tonnes and the drive pushes with seventy-two.`,
    ]),
    `<ol class="t steps" style="left:448pt;top:100pt;width:372pt;counter-reset:s 3">${[
      `${key('S')} At ${E.rotate.tas.toFixed(0)} m/s, pull. There are three kilometres of runway left and you want none of them.`,
      `${key('G')} Gear up, once the wheels are off. With weight on them they stay locked, whatever you press.`,
      `${key('A')} Left, to a heading of 090. Let go at thirty degrees and the law holds the bank for you.`].map((s) => `<li>${s}</li>`).join('')}</ol>`,
    words(44, 282, 200, `<p class="fine">The crew’s take-off, and the craft, both at the runway’s own scale. She is drawn once a second.</p>`),
  ] });

  // ---- the corridor
  const f = frame({ x: [0, 1300], y: [0, 100], at: [92, 104, 560, 478] });
  const track = thin(T.filter((m) => m.t >= 20 && m.tas <= 1300 && m.alt <= 100500).map((m) => [f.X(m.tas), f.Y(m.alt / 1000)]), 0.05), cor = [];
  const iso = (q) => { const p = []; for (let h = 0; h <= 90000; h += 500) { const v = Math.sqrt((2 * q) / air.rho(h)); if (v <= 1300) p.push([f.X(v), f.Y(h / 1000)]); } return p; };
  cor.push(`<defs>${clip('cor', `M${f.x0} ${f.y1}H${f.x1}V${f.y0}H${f.x0}Z`)}</defs>`);
  const qs = [[1000, '1 kPa'], [5000, '5'], [20000, '20'], [36566, '36.6']];
  cor.push(`<g clip-path="url(#cor)">${fill(line([...iso(36566), [f.x1, f.y1], [f.x1, f.y0]], true), { c: C.alarm, o: 0.05 })}${qs.map(([q], i) => stroke(line(iso(q)), { w: i === 3 ? 0.7 : 0.4, c: i === 3 ? C.ink : C.soft, o: i === 3 ? 0.9 : 0.55, dash: i === 3 ? '5 3.2' : undefined })).join('')}</g>`);
  const sound = []; for (let h = 0; h <= 86000; h += 1000) sound.push([f.X(air.sound(h)), f.Y(h / 1000)]);
  cor.push(stroke(curve(sound), { w: 0.9, c: C.ink }), axisX(f, [0, 200, 400, 600, 800, 1000, 1200], { name: 'speed through the air, m/s' }), axisY(f, [20, 40, 60, 80, 100], { name: 'height, km', rule: 0.1 }));
  cor.push(glow(line(track), { w: 1.8, c: C.path, reach: 10 }));
  const P = (m) => [f.X(m.tas), f.Y(m.alt / 1000)];
  cor.push(text(f.X(252), f.Y(66), 'the speed of sound', { size: 9.2, c: C.ink, rotate: -88, anchor: 'middle' }));
  // each curve of equal push, named where it leaves the graph
  for (const [q] of qs) { let lo = 0, hi = 90000; for (let i = 0; i < 40; i++) { const h = (lo + hi) / 2; if (0.5 * air.rho(h) * 1290 ** 2 > q) lo = h; else hi = h; } cor.push(text(f.X(1296), f.Y(lo / 1000) + (q === 36566 ? 13 : -6), q === 1000 ? 'the air pushing at 1 kPa' : q === 36566 ? 'the most it reached' : `${q / 1000} kPa`, { size: 8.6, anchor: 'end', c: q === 36566 ? C.ink : C.soft })); }
  const mq = P(E.maxq), m1 = P(E.mach1), th = P(E.thin), k1 = P(E.km100);
  cor.push(leader([mq, [mq[0] + 88, mq[1] - 15], [mq[0] + 98, mq[1] - 15]], 'the air pushes hardest', { size: 9.6, subc: C.soft, sub: `${(E.maxq.qbar / 1000).toFixed(1)} kPa at ${clock(E.maxq.t)}`, r: 2.2 }));
  cor.push(leader([m1, [m1[0] - 40, m1[1] - 58], [m1[0] - 52, m1[1] - 58]], 'Mach 1', { size: 9.6, subc: C.soft, sub: clock(E.mach1.t), r: 2.2 }));
  cor.push(leader([th, [th[0] + 40, th[1] - 24], [th[0] + 52, th[1] - 24]], 'above the air', { size: 9.6, subc: C.soft, sub: `${(E.thin.alt / 1000).toFixed(1)} km at ${clock(E.thin.t)}`, r: 2.2 }));
  book.page({ id: 'corridor', title: 'The way up is narrow', short: 'The corridor', where: { h: E.thin.alt }, now: state(E.thin), draw: art(cor, 'Height against speed on the way to orbit, with the pressure of the air and the speed of sound'), body: [
    words(600, 104, 220, `<p>Too slow, and the climb is all weight. Too fast, too low, and the air breaks things. Between them is a path, and the crew flies it by a table: so high, so steep.</p>
      <p>The grey curves join places where the air pushes equally hard. The push goes with the square of the speed and with the air’s density, so the same speed that costs nothing at forty kilometres is ruinous at two.</p>`),
    number(600, 306, (E.maxq.qbar / 1000).toFixed(1), 'kPa', `the most the air pushes, at Mach ${E.maxq.mach.toFixed(1)} and ${(E.maxq.alt / 1000).toFixed(1)} km. The crew eases the throttle to ${pct(minThrottle(T, E))} to keep it there.`, { w: 214 }),
    number(600, 398, String(Math.round((E.thin.downrange) / 1000)), 'km', `from the runway when the air is behind you. Straight up is the short way out.`, { w: 214 }),
  ] });

  // ---- Mach 1
  book.page({ id: 'through', title: 'Through', plate: 'mach1', at: 'left:46pt;top:40pt', quietly: true, where: { h: E.mach1.alt }, now: state(E.mach1), alt: 'The craft going through Mach 1 as the Sun goes down',
    body: words(50, 104, 236, `<p>Seventy-nine seconds from the brakes. The horizon has just begun to bend.</p>`) });
  book.page({ id: 'mach1', title: 'Mach 1 comes down to meet you', short: 'Mach 1', where: { h: E.mach1.alt }, now: state(E.mach1), draw: art(mach({ T, E, air }), 'The sound the craft has made, below, at and above its speed; and the speed of sound against height'), body: [
    words(44, 98, 236, `<p>Sound travels at the speed the air’s molecules already have, so it goes with the temperature and nothing else. As you climb, the air grows colder and the barrier gets lower. You reach it at ${E.mach1.tas.toFixed(0)} m/s, which would not have been enough on the runway.</p>`),
    words(584, 400, 236, `<h3>What to expect</h3><p>${F.boom ? shaking(F.boom) : 'A rumble,'} a thump, and you are through. From here on you leave your own noise behind you.</p>`),
  ] });

  // ---- who hears it
  if (F.boom) { const H = heard(F.boom); book.page({ id: 'heard', title: 'Nobody at the airfield hears it', short: 'Who hears it', where: { h: H.first.alt }, now: state(H.first), draw: art(H.art, 'Where the shocks come down: the climb, and the way from it to the ground, to scale'), body: [
    words(44, 92, 372, `<p>You are climbing too steeply. The shocks run out square to the cone, and while the nose is so high they run up and ahead. All the way from Mach 1 to Mach ${H.first.mach.toFixed(1)}, none of them comes down.</p>`),
    words(448, 92, 372, `<p>The first that do leave you ${(H.first.alt / 1000).toFixed(0)} kilometres up. They are ${say((H.loud.boom.groundT - H.loud.t) / 60)} minutes on the way, and the loudest comes down ${(H.loud.far / 1000).toFixed(0)} kilometres from the runway, on people who have never heard of you. By then you are ${(H.when.alt / 1000).toFixed(0)} kilometres up.</p>`),
  ] }); }

  // ---- above the air
  book.page({ id: 'above', title: 'Above the air', plate: 'above', at: 'left:46pt;top:40pt', where: { h: 124400 }, now: state(T.find((m) => m.t >= 330)), alt: 'The craft at 124 km, nose up, the Sun behind it',
    body: words(50, 104, 252, `<p>The sky went black at about the height where the wings stopped working. Nothing out here will slow you, turn you or hold you up. From now on, there is only the drive and where you point it.</p>`) });
  const wt = frame({ x: [0, 760], y: [0, 2.4], at: [84, 118, 820, 330] }), TT = T.filter((m) => m.t >= 20), up = [];
  const gp = thin(TT.map((m) => [wt.X(m.t - 20), wt.Y(m.t < 20.5 ? 1 : m.g)]), 0.12), clampG = gp.map(([x, y]) => [x, Math.max(wt.y1 - 4, y)]);
  up.push(under(clampG, wt.y0, { c: C.path, o: 0.09 }), stroke(line([[wt.x0, wt.Y(1)], [wt.x1, wt.Y(1)]]), { w: 0.7, c: C.soft, dash: '5 3.2' }), text(wt.X(400), wt.Y(1) - 5, 'what you weigh at home', { size: 8.8 }));
  up.push(axisX(wt, [0, 60, 120, 180, 240, 300, 360, 420, 480, 540, 600, 660, 720], { fmt: (v) => clock(v + 20).slice(2), name: 'the clock' }), axisY(wt, [0.5, 1, 1.5, 2], { fmt: (v) => v.toFixed(1), rule: 0.1 }), text(wt.x0, wt.y1 - 9, 'what you weigh, g', { size: 9.4, c: C.ink }));
  up.push(glow(line(clampG), { w: 1.7, c: C.path, reach: 9 }));
  const gm = (m) => [wt.X(m.t - 20), wt.Y(m.g)];
  up.push(mark(...gm(E.maxg), 'the most you weigh', `${E.maxg.g.toFixed(2)} g`, { anchor: 'end', dx: -4, dy: -12, lead: -11 }), mark(wt.X(E.orbit.t - 20), wt.Y(0), 'the drive stops', undefined, { anchor: 'end', dx: -8, dy: -6 }));
  up.push(mark(...gm(E.thin), 'the air is behind you', undefined, { dx: 5, dy: 0, stem: [0, -34] }));
  book.page({ id: 'push', title: 'The long push', where: { h: 330000 }, now: state(T.find((m) => m.alt >= 330000)), draw: art(up, 'What the crew weighs from the runway to orbit'), body: [
    words(44, 376, 236, `<h3>It gets heavier as it gets lighter</h3><p>The thrust stays the same while the propellant goes: ${((K.prop0 - E.orbit.prop) / 1000).toFixed(1)} tonnes of it, at 36 kg a second. The craft weighs less every second, so the same push pushes harder.</p>`),
    words(314, 376, 236, `<h3>How the crew steers</h3><p>Fifty times a second it works out where the burn would end if it went on like this, and tilts the nose so that it ends at the Ring’s height, level, and at the speed that stays there.</p>`),
    words(584, 376, 236, `<h3>By hand</h3><p>Keep the magenta cross (${see('director')}). The last ten seconds matter most: the throttle’s arrow comes down, and yours should come down with it. Full throttle to the end puts the far side of your orbit ${cite('572.0', 'the throttle full until its cue says shut | 572.0 × 499.1 km').replace('.0', '')} km up instead of 500.</p>`),
  ] });

  // ---- the whole flight, to scale
  book.page({ id: 'toscale', title: 'All of it, to scale', where: { h: 500000 }, now: state(E.docked), draw: art(globe({ F, E }), 'The whole flight round the Earth, everything to one scale'), body: [
    words(44, 104, 222, `<p>From above the orbit’s plane, the Earth and the flight at one scale. The runway, the Ring, the fire and the landing are all in the blue line.</p>
      <p>The far side of the sky is 500 kilometres up, a drive of five hours if you could drive it. The Earth under it is 12,742 kilometres across.</p>
      <p>The runway is in two places because the Earth turned ${((WE * E.stopped.t * 180) / Math.PI).toFixed(0)}° while you were gone. You land where it has got to.</p>`),
  ] });
  end2end(book, { F, E });
}

const pct = (v) => `${Math.round(v * 100)} %`;
const minThrottle = (T, E) => Math.min(...T.filter((m) => m.t > 45 && m.t < 100).map((m) => m.throttle));

// Mach 1 three ways: the rings of sound the craft has sent out in the last six seconds, each where and when it was sent
// and as far as sound has carried it since, at three moments of the same climb; and the two speeds against the height.
function mach({ T, E, air }) {
  const out = [], k = 0.04, near = (t) => T.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a));
  const shots = [[62, 384, 'below it', 'the sound runs ahead of you'], [E.mach1.t + 1, 384, 'at it', 'it piles up at the nose'], [150, 384, 'past it', 'you have left it in a cone']];
  shots.forEach(([t, y, name, sub], i) => {
    const now = near(t), a = air.sound(now.alt), back = i === 2 ? 6 : 5, x0 = [392, 560, 752][i], y1 = [196, 196, 158][i];
    const P = (m) => [x0 + (m.downrange - now.downrange) * k, y1 - (m.alt - now.alt) * k];
    for (let s = 1; s <= back; s++) { const m = near(t - s), [x, yy] = P(m); out.push(ringAt(x, yy, a * s * k, { w: 0.55, c: i === 1 ? C.ink : C.soft, o: 0.95 - s * 0.07 })); }
    const path = []; for (let s = back; s >= 0; s--) path.push(P(near(t - s)));
    out.push(i === 1 ? glow(curve(path), { w: 1.6, c: C.path, reach: 8 }) : stroke(curve(path), { w: 1.6, c: C.path }), dot(...P(now), 2.4, C.ink));
    if (i === 2) {   // the cone those rings make: its half angle is asin(1 / M)
      const mu = Math.asin(1 / now.mach), dir = Math.atan2(now.alt - near(t - 1).alt, now.downrange - near(t - 1).downrange), L = a * back * k * Math.sqrt(now.mach ** 2 - 1);
      for (const s of [-1, 1]) out.push(stroke(line([P(now), [P(now)[0] - Math.cos(dir + s * mu) * L * 1.12, P(now)[1] + Math.sin(dir + s * mu) * L * 1.12]]), { w: 0.9, c: C.ink }));
    }
    out.push(text(x0 - (i === 2 ? 40 : 22), 332, name, { size: 11, c: C.ink, anchor: 'middle' }), text(x0 - (i === 2 ? 40 : 22), 346, `Mach ${now.mach.toFixed(2)}`, { size: 8.6, face: 'mono', anchor: 'middle' }), text(x0 - (i === 2 ? 40 : 22), 359, sub, { size: 8.8, anchor: 'middle' }));
  });
  // the two speeds against the height
  const f = frame({ x: [180, 420], y: [0, 14], at: [92, 268, 280, 470] }), s = [], v = [];
  for (let h = 0; h <= 14000; h += 250) s.push([f.X(air.sound(h)), f.Y(h / 1000)]);
  for (const m of T.filter((q) => q.t > 40 && q.alt <= 14000 && q.tas > 180)) v.push([f.X(m.tas), f.Y(m.alt / 1000)]);
  out.push(axisX(f, [200, 300, 400], { name: 'm/s' }), axisY(f, [5, 10], { name: 'height, km', rule: 0.12 }), stroke(line(s), { w: 1, c: C.ink }), stroke(line(thin(v, 0.05)), { w: 1.7, c: C.path }));
  const p = [f.X(E.mach1.tas), f.Y(E.mach1.alt / 1000)];
  out.push(spark(...p, { r: 2.4, reach: 8 }), text(f.X(air.sound(1200)) + 6, f.Y(1.2) + 3, 'sound', { size: 9.2, c: C.ink }), text(f.X(236), f.Y(1.5), 'you', { size: 9.2, c: C.ink, anchor: 'end' }));
  out.push(leader([p, [p[0] + 40, p[1] - 6], [p[0] + 52, p[1] - 6]], `${(E.mach1.alt / 1000).toFixed(1)} km`, { size: 9.4, sub: `${E.mach1.tas.toFixed(0)} m/s`, r: 0.1 }));
  return out;
}

// The shaking aboard, in words, from the core's own buffet: from where to where, and how hard.
function shaking(B) {
  const on = B.filter((q) => q.boom.buffet > 0.02), most = Math.max(...B.map((q) => q.boom.buffetG));
  return `From Mach ${on[0].mach.toFixed(2)} she shakes, for ${say(Math.round((on[on.length - 1].t - on[0].t) / 5) * 5)} seconds and by ${most.toFixed(2)} g at the worst. Then`;
}
// Where the shocks of the climb reach the ground, by the core's own rays (orbit_boom.h): from where each left the craft to where it
// lands, joined by a straight line though the ray itself bends a little; when it lands, and how hard.
function heard(B) {
  const down = B.filter((q) => q.far !== null && q.boom.groundDp > 1 && q.t < 262), first = down[0], loud = down.reduce((a, b) => (b.boom.groundDp > a.boom.groundDp ? b : a)), when = B.reduce((a, b) => (Math.abs(b.t - loud.boom.groundT) < Math.abs(a.t - loud.boom.groundT) ? b : a)), out = [];
  const k = 3.55, x0 = 62, y0 = 470, Rk = (RE / 1000) * k, X = (m) => x0 + (m / 1000) * k, G = (x) => y0 + Rk - Math.sqrt(Rk ** 2 - (x - x0) ** 2), Y = (m, h) => G(X(m)) - (h / 1000) * k;
  const ground = []; for (let x = 0; x <= PAGE.w; x += 24) ground.push([x, G(x)]);
  const path = B.filter((q) => q.t <= 262).map((q) => [X(q.downrange), Y(q.downrange, q.alt)]), one = B.find((q) => q.mach >= 1), silent = B.filter((q) => q.mach >= 1 && q.t <= first.t);
  for (const q of down) if (Math.abs((q.t - first.t) % 3) < 0.01) out.push(stroke(line([[X(q.downrange), Y(q.downrange, q.alt)], [X(q.far), G(X(q.far))]]), { w: q === loud || Math.abs(q.t - loud.t) < 1 ? 1 : 0.4, c: C.ink, o: q.t < 212 ? 0.85 : 0.42 }));
  out.push(stroke(line(ground), { w: 0.9, c: C.soft }), stroke(line(thin(path, 0.05)), { w: 1.5, c: C.path }), glow(line(thin(silent.map((q) => [X(q.downrange), Y(q.downrange, q.alt)]), 0.05)), { w: 2, c: C.path, reach: 8 }));
  const p1 = [X(one.downrange), Y(one.downrange, one.alt)], pf = [X(first.downrange), Y(first.downrange, first.alt)], pl = [X(loud.far), G(X(loud.far))];
  out.push(dot(...p1, 2.4, C.ink), dot(...pf, 2.4, C.ink), spark(...pl, { r: 2.6, reach: 10 }));
  out.push(text(p1[0] - 10, p1[1] - 2, 'Mach 1', { size: 9.8, c: C.ink, anchor: 'end' }), text(pf[0] - 10, pf[1] - 2, `Mach ${first.mach.toFixed(1)}`, { size: 9.8, c: C.ink, anchor: 'end' }), text(pf[0] - 10, pf[1] + 10, clock(first.t), { size: 8.4, face: 'mono', anchor: 'end' }));
  out.push(text((p1[0] + pf[0]) / 2 + 22, (p1[1] + pf[1]) / 2 + 26, 'none of this', { size: 9.8, c: C.ink }), text((p1[0] + pf[0]) / 2 + 22, (p1[1] + pf[1]) / 2 + 38, 'comes down', { size: 9.8, c: C.ink }));
  out.push(text(X(0), y0 + 17, 'the airfield: nothing', { size: 9.8, c: C.ink, anchor: 'middle' }), text(pl[0], pl[1] + 17, `${clock(loud.boom.groundT)}, ${loud.boom.groundDp.toFixed(0)} Pa`, { size: 9, face: 'mono', c: C.ink, anchor: 'middle' }), text(pl[0], pl[1] + 29, 'the loudest place', { size: 9.8, anchor: 'middle' }));
  const later = down.filter((q) => q.t > 222); for (const q of [later[Math.floor(later.length / 2)], later[later.length - 1]]) { const x = X(q.far); out.push(dot(x, G(x), 1.6, C.soft), text(x, G(x) + 17, clock(q.boom.groundT), { size: 8.6, face: 'mono', anchor: 'middle' }), text(x, G(x) + 28, `${q.boom.groundDp.toFixed(0)} Pa`, { size: 8.4, face: 'mono', anchor: 'middle' })); }
  out.push(dim([44, 186], [44 + 50 * k, 186], '50 km', { size: 8.6 }));
  return { art: out, first, loud, when };
}

// The Earth from above the orbit's plane with the flight round it, one scale for both, among the stars: the coasts where
// they were at the start, and the runway where it was at the start and at the end.
function globe({ F, E }) {
  const cx = 552, cy = 268, R = 203, k = R / RE, out = [], { nHat, ex, ey } = orbitPlane(E.orbit, E.docked);
  const P = (r) => [cx + dot3(r, ex) * k, cy - dot3(r, ey) * k];
  out.push(`<defs><radialGradient id="ea" gradientUnits="userSpaceOnUse" cx="${cx - 60}" cy="${cy - 60}" r="${R * 1.25}"><stop offset="0" stop-color="#17456e" stop-opacity=".95"/><stop offset="1" stop-color="#081726"/></radialGradient></defs>`);
  out.push(el('circle', { cx, cy, r: R, fill: 'url(#ea)' }), stroke(globeCoasts({ ex, ey, eye: nHat, cx, cy, R }), { w: 0.4, c: '#a9d2c0', o: 0.7 }), ringAt(cx, cy, (RE + 100000) * k, { w: 0.3, c: '#6fb2ff', o: 0.6 }));
  const T = [...F.climb.track.filter((m) => m.t <= 752), ...F.loop.docking, ...F.loop.home], pts = thin(T.map((m) => P(eci(m))), 0.05);
  out.push(glow(line(pts), { w: 1.3, c: C.path, reach: 8 }));
  const lab = (m, name, sub, dx, dy, anchor) => { const p = P(eci(m)), u = [(p[0] - cx) / Math.hypot(p[0] - cx, p[1] - cy), (p[1] - cy) / Math.hypot(p[0] - cx, p[1] - cy)], q = [p[0] + u[0] * 26, p[1] + u[1] * 26]; out.push(dot(...p, 3.2, C.night), dot(...p, 2, m === E.docked ? C.ring : C.ink), stroke(line([[p[0] + u[0] * 4, p[1] + u[1] * 4], q]), { w: 0.4, c: C.soft }), text(q[0] + (dx ?? Math.sign(u[0]) * 5), q[1] + (dy ?? 3), name, { size: 9.4, c: C.ink, anchor: anchor ?? (u[0] < 0 ? 'end' : 'start') }), text(q[0] + (dx ?? Math.sign(u[0]) * 5), q[1] + (dy ?? 3) + 11.5, sub, { size: 8.2, face: 'mono', anchor: anchor ?? (u[0] < 0 ? 'end' : 'start') })); };
  lab(E.go, 'the runway, at the start', clock(E.go.t), -4, -9, 'end'); lab(E.docked, 'the Ring', clock(E.docked.t)); lab(E.burn, 'tail first', clock(E.burn.t)); lab(E.interface, 'the air again', clock(E.interface.t)); lab(E.hottest, 'hottest', clock(E.hottest.t), 5, -9, 'start'); lab(E.stopped, 'the runway, at the end', clock(E.stopped.t), -4, -10, 'end');
  out.push(dim([cx - R, cy + R + 32], [cx + R, cy + R + 32], '12,742 km', { size: 8.6 }));
  return out;
}

// ---- end to end: the whole flight by the clock, over four pages, one long drawing cut at the page's edge -------------
const PLACES = [   // land under the track, and where to look for it: the drawing finds when the flight is over each
  ['Texas', 32.7, -95.4], ['the Southeast', 32.3, -88], ['Namibia', -20.2, 14.9], ['South Africa', -26.0, 28.6], ['Western Australia', -21.4, 117.6], ['Arnhem Land', -13.2, 131.3], ['New Guinea', -6.1, 142.3], ['California', 36.6, -120.6], ['New Mexico', 34.6, -105.6],
];
export const SEAS = [['the Atlantic', 12, -36], ['the Indian Ocean', -32.4, 66], ['the Pacific', 15, 171]];
function end2end(book, { F, E }) {
  const T = [...F.climb.track.filter((m) => m.t <= 752), ...F.loop.docking, ...F.loop.home], pages = 4, t0 = -85, t1 = E.stopped.t + 105, ks = (PAGE.w * pages) / (t1 - t0);
  const X = (t) => (t - t0) * ks, base = 436, Y = (h) => base - (h / 500000) * 318, G = (v) => 500 - Math.min(2.4, v) * 17;
  const pts = thin(T.map((m) => [X(m.t), Y(Math.max(0, m.alt - 3))]), 0.05), wt = thin(T.map((m) => [X(m.t), G(m.t < 20.5 ? 1 : m.ret && m.ret.touched > 0.5 ? 1 : m.g)]), 0.1);
  const lands = []; let from = null;
  for (let t = 0; t <= E.stopped.t; t += 8) { const m = near(T, t), l = isLand(m.lat, m.lon); if (l && from === null) from = t; if (!l && from !== null) { lands.push([from, t]); from = null; } }
  if (from !== null) lands.push([from, E.stopped.t]);
  const names = PLACES.map(([name, la, lo]) => { const m = T.reduce((a, b) => (apart(b.lat, b.lon, la, lo) < apart(a.lat, a.lon, la, lo) ? b : a)); if (apart(m.lat, m.lon, la, lo) > 260e3) throw new Error(`the flight does not pass over ${name}`); if (!isLand(la, lo)) throw new Error(`${name} is not land there`); return [name, m.t]; });
  const seas = SEAS.map(([name, la, lo]) => { const m = T.reduce((a, b) => (apart(b.lat, b.lon, la, lo) < apart(a.lat, a.lon, la, lo) ? b : a)); if (apart(m.lat, m.lon, la, lo) > 300e3) throw new Error(`the flight does not pass over ${name}`); if (isLand(la, lo)) throw new Error(`${name} is land there`); return [name, m.t]; });
  const ev = (m, name, dy, o = {}) => ({ t: m.t, h: m.alt, name, dy, ...o });
  const events = [
    ev(E.rotate, 'rotate', -150, { dx: 5 }), ev(E.mach1, 'Mach 1', -112, { dx: 5 }), ev(E.thin, 'above the air', -196, { dx: 5, sub: `${(E.thin.alt / 1000).toFixed(1)} km` }), ev(E.orbit, 'the drive stops: orbit', 22, { dx: -4, anchor: 'start', sub: `${(E.orbit.vorb / 1000).toFixed(2)} km/s` }),
    ev(E.caught, 'caught at the hub', 22, { c: C.ring, anchor: 'end', dx: 2 }), ev(E.letgo, 'let go', -36, { anchor: 'end', dx: 11 }), ev(E.burn, 'tail first, and burn', 22, { sub: `${E.burn.ret.dv.toFixed(0)} m/s off` }), ev(E.interface, 'the air again', -30, { sub: '120 km' }),
    ev(E.hottest, 'hottest', -46, { dx: 5, sub: `${(E.hottest.ret.heat / 1000).toFixed(0)} kW/m²` }), ev(E.heaviest, 'heaviest', -74, { sub: `${E.heaviest.ret.load.toFixed(2)} g` }), ev(E.terminal, 'the glide home', -46, { sub: `Mach ${E.terminal.mach.toFixed(1)}` }), ev(E.approach, 'long final', -46, { anchor: 'end', dx: -6 }), ev(E.touch, 'down on 17C', -96, { anchor: 'end', dx: -6 }),
  ];
  const heavy = F.loop.home.find((m) => m.t > E.interface.t && m.g >= 0.1), cap1 = (w) => w[0].toUpperCase() + w.slice(1);
  if (Math.abs((E.approach.t - E.terminal.t) / 60 - 15) > 1.5) throw new Error('the glide is no longer a quarter of an hour');
  for (let p = 0; p < pages; p++) {
    const a = p * PAGE.w, seen = (x, m = 0) => x > a - m && x < a + PAGE.w + m, out = [];
    out.push(`<defs>${clip(`e2e${p}`, `M0 0H${PAGE.w}V${PAGE.h}H0Z`)}</defs>`);
    const inner = [];
    for (const h of [100, 200, 300, 400, 500]) inner.push(stroke(line([[a - 5, Y(h * 1000)], [a + PAGE.w + 5, Y(h * 1000)]]), { w: 0.3, c: C.soft, o: 0.18 }));
    inner.push(stroke(line([[a - 5, base], [a + PAGE.w + 5, base]]), { w: 0.5, c: C.soft }));
    for (const [s, e] of lands) if (X(e) > a && X(s) < a + PAGE.w) inner.push(el('rect', { x: X(s), y: base, width: X(e) - X(s), height: 5, fill: '#a9d2c0', 'fill-opacity': 0.75 }));
    inner.push(fill(line([[wt[0][0], 500], ...wt, [wt[wt.length - 1][0], 500]], true), { c: C.ink, o: 0.13 }), stroke(line(wt), { w: 0.7, c: C.ink, o: 0.85 }));
    inner.push(glow(line(pts), { w: 1.7, c: C.path, reach: 10 }));
    for (let m = 0; m <= 128; m += 5) { const x = X(20 + m * 60); if (!seen(x)) continue; inner.push(stroke(line([[x, base - 3], [x, base]]), { w: 0.4, c: C.soft })); if (m % 10 === 0) inner.push(text(x, base - 7, m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` : `${m} min`, { size: 7.8, face: 'mono', anchor: m ? 'middle' : 'end' }).replace('<text', m ? '<text' : '<text dx="-4"')); }
    for (const [name, t] of [...names, ...seas]) if (seen(X(t), -8)) inner.push(text(X(t), base + 16.5, name, { size: 8.8, anchor: X(t) - a < 40 ? 'start' : X(t) - a > PAGE.w - 50 ? 'end' : 'middle', c: names.some((q) => q[0] === name) ? '#cfe6da' : C.soft }));
    for (const e of events) {
      const x = X(e.t), y = Y(e.h); if (!seen(x)) continue;
      const down = e.dy > 0, ty = y + e.dy;
      inner.push(stroke(line([[x, y + (down ? 4 : -4)], [x, ty + (down ? -9 : e.dx ? 3 : 15)]]), { w: 0.4, c: C.soft }), dot(x, y, 3.2, C.night), dot(x, y, 2, e.c ?? C.ink), text(x + (e.dx ?? 0), ty, e.name, { size: 9.4, c: C.ink, anchor: e.anchor ?? (e.dx ? 'start' : 'middle') }), text(x + (e.dx ?? 0), ty + 11.5, [clock(e.t), e.sub].filter(Boolean).join('  '), { size: 8, face: 'mono', anchor: e.anchor ?? (e.dx ? 'start' : 'middle') }));
    }
    out.push(`<g clip-path="url(#e2e${p})"><g transform="translate(${n(-a)} 0)">${inner.join('')}</g></g>`);
    if (p === 0) out.push(text(18, Y(500000) - 4, '500 km', { size: 7.8, face: 'mono' }), text(18, Y(100000) - 4, '100 km', { size: 7.8, face: 'mono' }));
    const mid = near(T, (a + PAGE.w / 2) / ks), notes = [`<p>The whole flight on four pages, one long drawing cut at the page’s edge. The blue line is your height. Under it is the land you are over, and at the foot, what you weigh.</p>`, `<p>From the end of the push to the first of the air is an hour and more. In all of it the drive runs for ${say(E.coast.t - E.burn.t)} seconds.</p>`, `<p>${cap1(say((E.interface.t - E.coast.t) / 60))} minutes after that burn, the air begins, too thin to feel. It is ${say((heavy.t - E.interface.t) / 60)} minutes more before you weigh a tenth of what you do at home.</p>`, `<p>The air takes ${say((E.terminal.t - E.interface.t) / 60)} minutes to use up what the drive took ${say((E.orbit.t - E.go.t) / 60)} to give you. Then a quarter of an hour of gliding, and you are standing still.</p>`], titles = ['Two hours and eight minutes', 'Half a world of falling', 'The Pacific, from above and then from inside', 'And the runway, where it has got to'];
    if (Math.round((E.interface.t - E.orbit.t) / 60) !== 66) throw new Error('the words say sixty-six minutes of weighing nothing, and the flight does not');
    if (p === 1) out.push(text(180, 474, 'for sixty-six minutes you weigh nothing', { size: 9.4, c: C.ink }));
    if (p === 0) out.push(text(X(E.orbit.t) + 9, 474, 'what you weigh', { size: 9.4, c: C.ink }), text(X(0) - 5, G(1) + 3, '1 g', { size: 7.8, face: 'mono', anchor: 'end' }));
    book.page({ id: `end${p + 1}`, title: titles[p], short: p ? titles[p] : 'End to end, four pages', quietly: p > 0, where: { h: Math.max(0, mid.alt) }, now: state(mid), draw: art(out, 'The whole flight by the clock: height, the land beneath, and weight'), body: words(p ? 44 : 566, p === 0 ? 38 : p === 1 ? 190 : 126, p ? 300 : 254, p ? notes[p] : notes[p].replace('<p>', '<p class="fine">')) });
  }
}
const near = (T, t) => { let lo = 0, hi = T.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m].t <= t) lo = m; else hi = m; } return Math.abs(T[lo].t - t) < Math.abs(T[hi].t - t) ? T[lo] : T[hi]; };
