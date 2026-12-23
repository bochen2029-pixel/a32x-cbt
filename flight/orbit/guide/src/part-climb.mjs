// part-climb.mjs: from the runway to orbit. The take-off to the runway's own scale; the climb's corridor; Mach 1, drawn
// from the sound the craft has made; the long push above the air; then the whole flight, round the Earth to scale and
// end to end by the clock. Every curve is a flight of the core (flight.mjs, by way of facts.mjs). MIT.

import { art, clock, key, metres, number, say, see, state, steps, thousands, words } from './book.mjs';
import { axisX, axisY, frame, limit, mark, thin, under } from './chart.mjs';
import { cite } from './facts.mjs';
import { eci, orbitPlane, dot as dot3, WE, RE } from './geo.mjs';
import { PAGE, lineOf } from './horizon.mjs';
import { globeOf, lay as layLand } from './relief.mjs';
import { shadow } from './model.mjs';
import { attitude } from './part-craft.mjs';
import { C, W, arc, at, cap, clip, curve, dim, dot, el, fill, g, glow, leader, line, linear, n, polar, ringAt, spark, stroke, text } from './pen.mjs';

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

  // ---- the way up: the crew's climb and five others, height and distance to one scale, the sky the colour it is
  const W9 = wayUp({ F, E, K, air, model });
  book.page({ id: 'corridor', title: 'The way up is wide', where: { h: 0, dark: true }, light: 0, strip: 'level', now: undefined, draw: art(W9.art, 'Six climbs through the air to one scale: the crew’s, and others flown too steep and too flat, with what each cost'), body: [
    words(44, 92, 252, `<p>Nothing on this page is fatal. We flew it wrong on purpose, by the director’s cues in all but the pitch, and gave it back to the crew above the air. All of them came to orbit.</p>
      <p>What you can lose is the Ring. It passes when it passes, and it does not wait.</p>`),
    words(44, 262, 240, `<p><b>By hand.</b> Hold the bank until you head ${key('100')}, then level the wings. Raise the nose by the figures on the line. Ease the throttle to ${pct(minThrottle(T, E))} where the air pushes hardest, and open it again. At 38 kilometres the wings have nothing left to hold, and the cross takes over (${see('director')}).</p>`.replace("<kbd>100</kbd>", '100')),
  ] });

  // ---- Mach 1
  book.page({ id: 'through', title: 'Through', plate: 'mach1', at: 'left:46pt;top:40pt', quietly: true, where: { h: E.mach1.alt }, now: state(E.mach1), alt: 'The craft going through Mach 1 as the Sun goes down',
    body: words(50, 104, 236, `<p>Seventy-nine seconds from the brakes. The horizon has just begun to bend.</p>`) });
  book.page({ id: 'mach1', title: 'Mach 1 comes down to meet you', where: { h: E.mach1.alt }, now: state(E.mach1), draw: art(mach({ T, E, air }), 'The sound the craft has made in the last five seconds, below, at and above its speed'), body: [
    words(44, 92, 268, `<p>Sound is handed on by the air’s own molecules, and goes about as fast as they do. That depends on how warm they are and on nothing else. As you climb the air grows colder, and the barrier comes down.</p>`),
    words(596, 432, 224, `<p><b>What to expect.</b> ${F.boom ? shaking(F.boom) : 'A rumble,'} a thump, and you are through. From here on you leave your own noise behind you.</p>`),
  ] });

  // ---- who hears it
  if (F.boom) { const H = heard(F.boom); book.page({ id: 'heard', title: 'Nobody at the airfield hears it', short: 'Who hears it', where: { h: H.first.alt }, now: state(H.first), draw: art(H.art, 'Where the shocks come down: the climb, and the way from it to the ground, to scale'), body: [
    words(44, 92, 372, `<p>You are climbing too steeply. The shocks run out square to the cone, and while the nose is so high they run up and ahead. All the way from Mach 1 to Mach ${H.first.mach.toFixed(1)}, none of them comes down.</p>`),
    words(448, 92, 372, `<p>The first that do leave you ${(H.first.alt / 1000).toFixed(0)} kilometres up. They are ${say((H.loud.boom.groundT - H.loud.t) / 60)} minutes on the way, and the loudest comes down ${(H.loud.far / 1000).toFixed(0)} kilometres from the runway, on people who have never heard of you. By then you are ${(H.when.alt / 1000).toFixed(0)} kilometres up.</p>`),
  ] }); }

  // ---- above the air
  book.page({ id: 'above', title: 'Above the air', plate: 'above', at: 'left:46pt;top:40pt', where: { h: 124400 }, now: state(T.find((m) => m.t >= 330)), alt: 'The craft at 124 km, nose up, the Sun behind it',
    body: words(50, 104, 252, `<p>The sky went black at about the height where the wings stopped working. Nothing out here will slow you, turn you or hold you up. From now on, there is only the drive and where you point it.</p>`) });
  book.page({ id: 'push', title: 'The long push', where: { h: 330000 }, now: state(T.find((m) => m.alt >= 330000)), draw: art(pushed({ T, E, K, model }), 'The craft at six moments of the climb, at the angle it flew, its tanks emptying and its crew growing heavier; and then the drive stops'), body: [
    words(330, 38, 236, `<p>The thrust stays the same while the propellant goes: ${((K.prop0 - E.orbit.prop) / 1000).toFixed(1)} tonnes, at 36 kilograms a second. She grows lighter, so the same push pushes harder, and you grow heavier.</p>`),
    words(596, 38, 224, `<p><b>By hand.</b> Keep the magenta cross. The last ten seconds matter most: the throttle’s arrow comes down, and yours should come down with it. Full throttle to the end leaves the far side of your orbit at ${cite('572.0', 'the throttle full until its cue says shut | 572.0 × 499.1 km').replace('.0', '')} kilometres instead of 500.</p>`),
  ] });

  // ---- the whole flight, to scale
  book.page({ id: 'toscale', title: 'All of it, to scale', where: { h: 500000 }, now: state(E.docked), draw: art(globe({ F, E }), 'The whole flight round the Earth, everything to one scale'), body: [
    words(44, 104, 222, `<p>From above the orbit’s plane, the Earth and the flight at one scale. The runway, the Ring, the fire and the landing are all in the blue line.</p>
      <p>It is 12,742 kilometres through the middle, and you never go more than five hundred from the outside.</p>
      <p>The runway is in two places because the Earth turned while you were gone. You land on it where it is by then.</p>`),
  ] });
}

const pct = (v) => `${Math.round(v * 100)} %`;
const minThrottle = (T, E) => Math.min(...T.filter((m) => m.t > 45 && m.t < 100).map((m) => m.throttle));

// The way up from the side, the crew's and the ones flown wrong, everything to one scale: height over distance from the brakes.
function wayUp({ F, E, K, air, model }) {
  const T = F.climb.track, out = [], base = lineOf({ h: 0 })(0), k = 11.2 / 1000, x0 = 300, X = (m) => x0 + m * k, Y = (h) => base - h * k, S = F.spoiled, mine = S.find((q) => !q.off && !q.open), top = base / k;
  // the sky overhead at every height, by the air left over it
  const stops = []; for (let i = 0; i <= 24; i++) { const h = (top * i) / 24, a = air.overhead(h); stops.push([1 - i / 24, `rgb(${Math.round(6 + 78 * a ** 0.8)},${Math.round(8 + 122 * a ** 0.8)},${Math.round(12 + 170 * a ** 0.75)})`]); }
  out.push(`<defs>${linear('sky-up', [0, 0], [0, base], stops.reverse())}</defs>`, el('rect', { x: 0, y: 0, width: PAGE.w, height: base, fill: 'url(#sky-up)' }));
  for (const h of [10, 20, 30, 40]) out.push(stroke(line([[0, Y(h * 1000)], [PAGE.w, Y(h * 1000)]]), { w: 0.4, c: C.ink, o: 0.2 }), text(PAGE.w - 14, Y(h * 1000) - 5, `${h} km`, { size: 9.6, face: 'mono', c: C.ink, anchor: 'end' }));
  const lined = (tr, to = 45000) => thin(tr.filter((m) => m.alt <= to).map((m) => [X(m.downrange), Y(m.alt - 3)]), 0.05);
  const head = T.filter((m) => m.t >= 20 && m.t <= 45);
  for (const q of S.filter((s) => s.off)) out.push(stroke(line(lined([...head, ...q.track])), { w: 1.1, c: C.ink, o: 0.72, dash: Math.abs(q.off) > 10 ? '6 4' : '2.5 3' }));
  out.push(glow(line(lined(T.filter((m) => m.t >= 20))), { w: 2.2, c: C.path, reach: 11 }));
  // what each cost, at the end of its line
  const over = (t) => t.replace('<text', '<text stroke="#10243c" stroke-width="3" stroke-opacity="0.72" paint-order="stroke" stroke-linejoin="round"');   // letters that keep the lines behind them off
  const kg = (q) => `${Math.round((mine.left - q.left) / 10) * 10} kg`, km = (q) => `${Math.round(q.ring / 1000)} km`;
  const ends = [[20, 398, 44, 'end'], [10, 470, 44, 'end'], [-10, 742, 64, 'start'], [-20, 0, 0, 'start']];
  for (const [off] of ends) {
    const q = S.find((s) => s.off === off), tr = q.track.filter((m) => m.alt <= 45000), e = off === -20 ? q.track.filter((m) => X(m.downrange) <= 846).pop() : tr[tr.length - 1], x = X(e.downrange), y = Y(e.alt), said = [`${Math.abs(off)}° too ${off > 0 ? 'steep' : 'flat'}`, `${kg(q)} more`, `the Ring ${km(q)} off`];
    const at9 = off === 20 ? [x - 16, 40, 'end'] : off === 10 ? [x + 10, 40, 'start'] : off === -10 ? [806, 164, 'end'] : [806, 296, 'end'];
    said.forEach((t, i) => out.push(over(text(at9[0], at9[1] + i * 13.4, t, { size: i ? 10.2 : 11.6, c: i ? C.ink : '#fff', anchor: at9[2] }))));
  }
  // the crew's own figures, height by height, with the craft as it flew there
  const sh = model && shadow(model, 'craft-way'); if (sh) out.push(`<defs>${sh.shape}</defs>`);
  for (const [h, dx] of [[2.2, 24], [5, 24], [10, 24], [20, 24], [30, 24], [38.6, 24]]) {
    const m = T.find((q) => q.t > 45 && q.alt >= h * 1000), x = X(m.downrange), y = Y(m.alt); if (sh) out.push(sh.at(x, y, 0.92, m.pitch, { c: '#fff' }));
    out.push(over(text(x + dx, y + 1, `nose ${m.pitch.toFixed(0)}°`, { size: 11.6, face: 'mono', c: '#fff' })), over(text(x + dx, y + 14, h === 2.2 ? `the air pushes hardest, ${(E.maxq.qbar / 1000).toFixed(0)} kPa` : h === 38.6 ? `above the air, ${clock(m.t)}` : `${m.tas.toFixed(0)} m/s`, { size: 10.2, c: C.ink })));
  }
  const m1 = [X(E.mach1.downrange), Y(E.mach1.alt)]; out.push(dot(...m1, 3.6, '#0b1a2c'), dot(...m1, 2.5, '#fff'), stroke(line([[m1[0] - 4, m1[1]], [m1[0] - 26, m1[1]]]), { w: 0.6, c: C.ink }), text(m1[0] - 30, m1[1] + 3.6, 'Mach 1', { size: 11, c: '#fff', anchor: 'end' }));
  const flat = S.find((s) => s.off === -20), hot = S.find((s) => s.open); if (!(flat.q > mine.q * 1.2 && hot.q > mine.q * 1.15)) throw new Error('flat and full no longer push harder');
  out.push(text(44, base + 22, `Too flat, and the air pushes at ${(flat.q / 1000).toFixed(0)} kPa instead of ${(mine.q / 1000).toFixed(0)}. Never easing the throttle does the same.`, { size: 10.4 }));
  return { art: out };
}

// Six moments of the push: the craft at the angle it flew, filled as far as its tanks are, and under it what a scale would say; then nothing.
function pushed({ T, E, K, model }) {
  const out = [], at9 = [180, 300, 420, 540, 660, E.maxg.t].map((t) => T.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a))), k = 2.72, y = 236, g1 = 74, y0 = 322, D = Math.PI / 180, step = 96;
  out.push(stroke(line([[44, y0 + g1], [44 + step * 6, y0 + g1]]), { w: 0.7, c: C.soft, dash: '5 4' }), text(44, y0 + g1 - 6, 'at home', { size: 10.4 }));
  const one = shadow(model, 'craft-push'); out.push(`<defs>${one.shape}</defs>`);
  at9.forEach((m, i) => {
    const x = 44 + step * (i + 0.5), id = `tank${i}`, a = m.pitch * D, L = (model.S.NOSE - model.S.TAIL) * k, full = m.prop / K.prop0, u = [Math.cos(a), -Math.sin(a)], v = [u[1], -u[0]], p0 = [x + model.S.TAIL * k * u[0], y + model.S.TAIL * k * u[1]], p1 = [p0[0] + u[0] * L * full, p0[1] + u[1] * L * full], w = 34;
    out.push(`<defs>${clip(id, line([[p0[0] + v[0] * w - u[0] * 20, p0[1] + v[1] * w - u[1] * 20], [p0[0] - v[0] * w - u[0] * 20, p0[1] - v[1] * w - u[1] * 20], [p1[0] - v[0] * w, p1[1] - v[1] * w], [p1[0] + v[0] * w, p1[1] + v[1] * w]], true))}</defs>`);
    out.push(one.at(x, y, k, m.pitch, { c: '#0c1622', stroke: C.ink, w: 1 }), `<g clip-path="url(#${id})">${one.at(x, y, k, m.pitch, { c: C.path, o: 0.72 })}</g>`);
    const gy = y0 + m.g * g1; out.push(glow(line([[x, y0], [x, gy - 7]]), { w: 3.4, c: C.path, reach: 8, core: null }), fill(line([[x, gy], [x - 6.4, gy - 11], [x + 6.4, gy - 11]], true), { c: C.path }), text(x + 11, gy - 1, `${m.g.toFixed(2)} g`, { size: 12.6, face: 'mono', c: '#fff' }), text(x, y0 - 14, clock(m.t).slice(2), { size: 10, face: 'mono', anchor: 'middle' }));
  });
  // and then the drive stops
  const x9 = 44 + step * 6 + 30; out.push(one.at(x9 + 92, 300, k, T[T.length - 1].pitch, { c: '#0c1622', stroke: C.ink, w: 1 }), text(x9, 400, '0.00 g', { size: 47, face: 'title', c: '#fff' }), text(x9 + 3, 422, `${clock(E.orbit.t)}. The drive stops, all at once,`, { size: 10.8 }), text(x9 + 3, 436, 'and you weigh nothing for an hour.', { size: 10.8 }));
  out.push(fill(line([[44, 150], [54, 150], [54, 158], [44, 158]], true), { c: C.path, o: 0.72 }), text(61, 158, 'what is left in the tanks', { size: 10.4 }));
  return out;
}

// Mach 1 three ways: the rings of sound the craft has sent out in the last seconds, a ring a second, each where and when it was sent and as
// far as sound has carried it since, at three moments of the same climb, and what the air was at each.
function mach({ T, E, air }) {
  const out = [], k = 0.0585, near = (t) => T.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a));
  const shots = [[62, [236, 330], 'below it', 'the sound runs ahead of you', [148, 482]], [E.mach1.t + 0.5, [474, 214], 'at it', 'it piles up at the nose', [408, 396]], [150, [752, 128], 'past it', 'it is left behind, in a cone', [662, 380]]];
  shots.forEach(([t, at9, name, sub, lab], i) => {
    const now = near(t), a = air.sound(now.alt), back = i === 2 ? 6 : 5, P = (m) => [at9[0] + (m.downrange - now.downrange) * k, at9[1] - (m.alt - now.alt) * k], rings = [];
    for (let s = 1; s <= back; s++) { const m = near(t - s); rings.push([P(m), a * (now.t - m.t) * k]); }
    for (const [s, [c, r]] of rings.entries()) out.push(fill(arc(...c, r, 0, 2 * Math.PI), { c: '#8fc4ff', o: 0.035 }), stroke(arc(...c, r, 0, 2 * Math.PI), { w: i === 1 ? 0.9 : 0.7, c: i === 1 ? '#fff' : C.ink, o: 0.95 - s * 0.09 }));
    const path = []; for (let s = back; s >= 0; s -= 0.5) path.push(P(near(t - s)));
    if (i === 2) for (const side of [-1, 1]) {   // the cone: from the nose along the rings, touching each
      const q = [at9]; for (const [c, r] of rings) { const d = [c[0] - at9[0], c[1] - at9[1]], L = Math.hypot(...d); if (L <= r) continue; const b = Math.asin(r / L), len = Math.sqrt(L * L - r * r), f = Math.atan2(d[1], d[0]) + side * b; q.push([at9[0] + Math.cos(f) * len, at9[1] + Math.sin(f) * len]); }
      const e = q[q.length - 1], w = q[q.length - 2], L = Math.hypot(e[0] - w[0], e[1] - w[1]); q.push([e[0] + ((e[0] - w[0]) / L) * 34, e[1] + ((e[1] - w[1]) / L) * 34]); out.push(glow(curve(q), { w: 1.3, c: '#cfe4fa', reach: 6 }));
    }
    out.push(glow(curve(path), { w: 1.9, c: C.path, reach: 8 }), dot(...at9, 3.2, '#fff'));
    const c9 = air.temp(now.alt) - 273.15; out.push(text(lab[0], lab[1], name, { size: 14.5, face: 'text', c: '#fff', weight: 600 }), text(lab[0], lab[1] + 15, sub, { size: 10.8 }), text(lab[0], lab[1] + 31, `${c9 < 0 ? '−' : '+'}${Math.abs(c9).toFixed(0)} °C  sound ${a.toFixed(0)}  you ${now.tas.toFixed(0)} m/s`, { size: 10, face: 'mono', c: C.ink }));
  });
  if (!(air.sound(near(150).alt) < air.sound(E.mach1.alt) && air.sound(E.mach1.alt) < air.sound(near(62).alt))) throw new Error('the barrier no longer comes down as you climb');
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

// The Earth from above the orbit's plane with the flight round it, one scale for both, among the stars: the land where it was when the
// brakes let go, and the runway where it was then and where the turning Earth had carried it by the end.
function globe({ F, E }) {
  const cx = 544, cy = 268, R = 208, k = R / RE, out = [], { nHat, ex, ey } = orbitPlane(E.orbit, E.docked), w0 = WE * E.go.t;
  const P = (r) => [cx + dot3(r, ex) * k, cy - dot3(r, ey) * k], back = (v) => [v[0] * Math.cos(w0) + v[1] * Math.sin(w0), -v[0] * Math.sin(w0) + v[1] * Math.cos(w0), v[2]];
  const S = globeOf('globe-go', { ex: back(ex), ey: back(ey), nHat: back(nHat) }), D = Math.PI / 180;
  out.push(`<defs><radialGradient id="ea" gradientUnits="userSpaceOnUse" cx="${cx - 60}" cy="${cy - 70}" r="${R * 1.3}"><stop offset="0" stop-color="#1c527c"/><stop offset="1" stop-color="#0a1c2e"/></radialGradient></defs>`, el('circle', { cx, cy, r: R, fill: 'url(#ea)' }), layLand(S, (x, y) => [cx + x * R, cy - y * R], { dim: 0.78, coast: 0.45 }), glow(arc(cx, cy, R, 0, 2 * Math.PI), { w: 0.7, c: '#6fb2ff', reach: 7, core: null }));
  // a place on the ground, as it stood at a moment of the flight
  const spot = (la, lo, t) => { const a = lo * D + WE * t, c = Math.cos(la * D); return [c * Math.cos(a) * RE, c * Math.sin(a) * RE, Math.sin(la * D) * RE]; };
  for (const [name, la, lo] of [['Africa', 14, 24], ['India', 21, 79], ['Siberia', 61, 100], ['Greenland', 74, -40], ['China', 34, 106]]) { const r = spot(la, lo, E.go.t); if (dot3(r, nHat) < 0) throw new Error(`${name} is round the back`); const [x, y] = P(r); out.push(text(x, y + 4, name, { size: 11, c: '#f3f8f4', anchor: 'middle' }).replace('<text', '<text stroke="#0c2018" stroke-width="2.6" stroke-opacity="0.7" paint-order="stroke"')); }
  const T = [...F.climb.track.filter((m) => m.t <= 752), ...F.loop.docking, ...F.loop.home], pts = thin(T.map((m) => P(eci(m))), 0.05);
  out.push(glow(line(pts), { w: 1.7, c: C.path, reach: 9 }));
  // the runway carried round
  const turned = []; for (let i = 0; i <= 40; i++) turned.push(P(spot(E.go.lat, E.go.lon, E.go.t + ((E.stopped.t - E.go.t) * i) / 40))); const in9 = turned.map(([x, y]) => [cx + (x - cx) * 0.955, cy + (y - cy) * 0.955]), q = in9[40], w9 = in9[36], L9 = Math.hypot(q[0] - w9[0], q[1] - w9[1]), u9 = [(q[0] - w9[0]) / L9, (q[1] - w9[1]) / L9];
  out.push(stroke(curve(in9), { w: 1.2, c: '#fff' }), fill(line([q, [q[0] - u9[0] * 9 - u9[1] * 3.8, q[1] - u9[1] * 9 + u9[0] * 3.8], [q[0] - u9[0] * 9 + u9[1] * 3.8, q[1] - u9[1] * 9 - u9[0] * 3.8]], true), { c: '#fff' }), text(in9[20][0] + 6, in9[20][1] + 17, `${(((E.stopped.t - E.go.t) * WE) / D).toFixed(0)}°`, { size: 11.6, c: '#fff', anchor: 'middle' }).replace('<text', '<text stroke="#0c2018" stroke-width="2.6" stroke-opacity="0.7" paint-order="stroke"'));
  const lab = (m, name, sub, dx, dy, anchor) => { const p = P(eci(m)), u = [(p[0] - cx) / Math.hypot(p[0] - cx, p[1] - cy), (p[1] - cy) / Math.hypot(p[0] - cx, p[1] - cy)], q9 = [p[0] + u[0] * 24, p[1] + u[1] * 24], an = anchor ?? (u[0] < 0 ? 'end' : 'start'); out.push(dot(...p, 3.6, C.night), dot(...p, 2.4, m === E.docked ? C.ring : C.ink), stroke(line([[p[0] + u[0] * 4, p[1] + u[1] * 4], q9]), { w: 0.5, c: C.soft }), text(q9[0] + (dx ?? Math.sign(u[0]) * 5), q9[1] + (dy ?? 3), name, { size: 10.8, c: C.ink, anchor: an }), text(q9[0] + (dx ?? Math.sign(u[0]) * 5), q9[1] + (dy ?? 3) + 12.4, sub, { size: 9, face: 'mono', anchor: an })); };
  lab(E.go, 'the runway, at the start', clock(E.go.t), 5, 2, 'start'); lab(E.docked, 'the Ring', clock(E.docked.t)); lab(E.burn, 'tail first', clock(E.burn.t)); lab(E.interface, 'the air again', clock(E.interface.t)); lab(E.stopped, 'the runway, at the end', clock(E.stopped.t), -6, 0, 'end');
  return out;
}

const near = (T, t) => { let lo = 0, hi = T.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m].t <= t) lo = m; else hi = m; } return Math.abs(T[lo].t - t) < Math.abs(T[hi].t - t) ? T[lo] : T[hi]; };
