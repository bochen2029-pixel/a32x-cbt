// part-ring.mjs: the Ring, and how to arrive at it. Hub to floor; its size against the field you left; the last
// twenty-five kilometres; the catch; docking by hand; the flight deck; one landing seen from the stars and from the
// floor; taking up the deck's speed; onto the pad by hand. MIT.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { art, clock, key, metres, number, say, see, state, steps, table, thousands, words } from './book.mjs';
import { axisX, axisY, frame, mark, thin, under } from './chart.mjs';
import { cite } from './facts.mjs';
import { orbit } from './flight.mjs';
import { add, cross, dot as dot3, eci, length, scale, sub, unit } from './geo.mjs';
import { placeEci } from './flight.mjs';
import { PAGE, lineOf } from './horizon.mjs';
import { KDFW } from './outside.mjs';
import { ink } from './panels.mjs';
import { C, W, arc, at, cap, clip, curve, dim, dot, el, fill, g, glow, leader, line, linear, lines, n, polar, ringAt, spark, stroke, text } from './pen.mjs';
import { lay } from './part-craft.mjs';
import { VIEWS, drawn } from './solid.mjs';
import { RING, band, onWheel, wheel } from './ring-art.mjs';

const D = Math.PI / 180;

export default function ring(book, { F, E, K, panels, open = false, model, land }) {
  book.part('The Ring');
  const gAt = (r) => (K.spin ** 2 * r) / K.G0, period = (2 * Math.PI) / K.spin, floorV = K.spin * K.floor;
  const FLOOR = { ring: K.floor, span: RING.deck.arc };
  book.page({ id: 'ring', title: 'The Ring', plate: 'ring', at: 'left:560pt;top:40pt', where: { h: 500000 }, now: state(E.end), alt: 'The Ring twenty-five kilometres ahead at sunrise, the craft in front of it',
    body: words(564, 104, 246, `<p>Twenty-five kilometres ahead: a wheel ten kilometres across, turning once every ${Math.round(period)} seconds. At its rim you weigh what you weigh at home. At its hub you weigh nothing, and that is where the door is.</p>`) });

  // ---- hub to floor
  const cx = 254, cy = 300, k = 196 / RING.hull, A = [wheel(cx, cy, k, { open })];
  const r1 = 206;
  for (let t = 0; t < period - 5; t += 10) { const a = K.spin * t, big = t % 30 === 0; A.push(stroke(line([polar(cx, cy, r1, a), polar(cx, cy, r1 + (big ? 6 : 3.4), a)]), { w: 0.45, c: C.soft })); if (big && t) { const [x, y] = polar(cx, cy, r1 + 14, a); A.push(text(x, y + 2.8, `${t} s`, { size: 8, face: 'mono', anchor: 'middle' })); } }
  A.push(stroke(arc(cx, cy, r1, 0.02, K.spin * 22), { w: 1, c: C.ink }), fill(line([polar(cx, cy, r1 - 3, K.spin * 22), polar(cx, cy, r1 + 3, K.spin * 22), polar(cx, cy, r1, K.spin * 22 + 0.045)], true), { c: C.ink }));
  const pd = polar(cx, cy, (RING.floor - 40) * k, RING.deck.angle * D);
  A.push(leader([pd, [pd[0] - 34, pd[1] + 62], [pd[0] - 34, pd[1] + 74]], '', { r: 1.4 }), text(pd[0] - 34, pd[1] + 84, 'the flight deck', { size: 9.2, c: C.ink, anchor: 'middle' }));
  A.push(leader([polar(cx, cy, 5, 230 * D), [cx - 38, cy + 26], [cx - 46, cy + 26]], 'the hub', { size: 9.2 }));
  A.push(leader([polar(cx, cy, RING.floor * k, 262 * D), [cx - 150, cy + 58], [cx - 144, cy + 58]], 'the floor', { size: 9.2 }), text(cx - 6, cy - 96, 'a spoke', { size: 9.2, c: C.ink, rotate: -90 }));
  const B = band(661, 256, 0.3, { open });
  A.push(B.art);
  A.push(dim([B.X(-500), B.Y(RING.hull) + 13], [B.X(500), B.Y(RING.hull) + 13], '1,000 m', { size: 8.4 }));
  A.push(text(B.X(-440), B.Y(RING.floor) - 7, 'the floor', { size: 9.2, c: C.ink }), open ? text(B.X(-440), B.Y(RING.yoke.r0) - 18, 'a yoke, where the spoke meets it', { size: 9.2 }) : text(B.X(-440), B.Y(RING.roof) - 5, 'the roof, glass', { size: 9.2 }), text(B.X(62), B.Y(RING.rim) - 32, 'spoke and lift', { size: 9.2 }));
  A.push(dim([B.X(330), B.Y(open ? RING.yoke.r1 : RING.roof)], [B.X(330), B.Y(RING.floor)], '300 m', { size: 8.4, along: false, side: -1 }));
  const f = frame({ x: [0, 5000], y: [0, 1.06], at: [511, 336, 811, 456] }), wl = [[f.X(0), f.Y(0)], [f.X(K.floor), f.Y(gAt(K.floor))]];
  A.push(under(wl, f.y0, { c: C.path, o: 0.1 }), stroke(line(wl), { w: 1.7, c: C.path }), axisX(f, [0, 1000, 2000, 3000, 4000, 5000], { fmt: (v) => String(v / 1000), name: 'kilometres from the axis' }));
  const q = (r, name, dx, dy, anchor) => A.push(dot(f.X(r), f.Y(gAt(r)), 3.4, C.night), dot(f.X(r), f.Y(gAt(r)), 2.1, C.ink), text(f.X(r) + dx, f.Y(gAt(r)) + dy, name, { size: 9.2, c: C.ink, anchor }), text(f.X(r) + dx, f.Y(gAt(r)) + dy - 11, `${gAt(r).toFixed(2)} g`, { size: 8.4, face: 'mono', anchor }));
  A.push(stroke(line([[f.X(K.walk.LOBBY_M), f.Y(gAt(K.walk.LOBBY_M)) - 4], [f.X(K.walk.LOBBY_M), f.Y(0) - 44]]), { w: 0.4, c: C.soft })); q(K.walk.LOBBY_M, 'in the lobby', 5, -34, 'start'); q(2500, 'half way down', -7, -6, 'end'); q(K.floor, 'on the floor', -9, -5, 'end');
  book.page({ id: 'hubfloor', title: 'Hub to floor', where: FLOOR, now: ['on the floor', `${floorV.toFixed(1)} m/s`, '1.00 g'], draw: art(A, 'The Ring face on, its band cut across, and the weight at each distance from the axis'), body: [
    words(511, 34, 309, `<p>Nothing pulls you down here. The floor pushes you round, and what you feel is the push. It goes with the distance from the axis and with nothing else.</p>`),
  ] });

  // ---- its air, in the open Ring
  if (open && F.ringAir) book.page({ id: 'air', title: 'A sea of air, fifty metres deep', short: 'Its air', where: FLOOR, now: ['on the floor', `${F.ringAir[0][1].toFixed(3)} kg/m³`, '1.00 g'], draw: art(airSection(F.ringAir, model, land), 'The air on the Ring’s floor cut through, to scale, with the craft hovering in it'), body: [
    words(44, 92, 372, `<p>There is no roof. The air lies on the floor as water lies in a tray, and you fly in through the top of it. At fifty metres there is none. At thirty it is as thick as at the seaside.</p>`),
    words(448, 92, 372, `<p>The first thirty metres hold themselves down: the spin does it, as it does for you. The rest is held by something we made up, a field that pushes on air and on nothing else. It is the second impossible thing in this book, and the last.</p>`),
  ] });

  // ---- how big
  book.page({ id: 'howbig', title: 'How big it is', where: { h: 500000 }, now: state(E.end), draw: art(howBig(K), 'The Ring over the airfield, to one scale'), body: [
    words(44, 100, 190, `<p>Lay it flat on the airfield you left and it covers every runway there is, with the terminals, the motorways and a good deal of Texas.</p>
      <p>Seven runways, the longest four kilometres. The craft, at this scale, is the dot on 17C. It is thirty-four metres long.</p>`),
    number(44, 300, `${((2 * Math.PI * K.floor) / 1000).toFixed(1)}`, 'km', 'round the floor. Walk it, at a walking pace, in six hours and a quarter.', { w: 176, kind: 'chosen' }),
    number(44, 398, floorV.toFixed(1), 'm/s', 'how fast the floor is going, and so are you, standing on it.', { w: 176, kind: 'chosen' }),
  ] });

  // ---- the last 25 km
  book.page({ id: 'rendezvous', title: 'The last twenty-five kilometres', short: 'The last 25 km', where: { h: 500000 }, now: state(F.loop.docking[Math.floor(F.loop.docking.length / 3)]), draw: art(rendezvous(F, E, K), 'The approach, seen from the Ring'), body: rendezvousWords(F, E, K) });

  // ---- the port
  book.page({ id: 'port', title: 'The port', plate: 'hub', at: 'left:46pt;top:40pt', where: { h: 500000 }, now: state(E.caught), alt: 'At the hold point, the hub’s face ahead',
    body: words(50, 104, 236, `<p>The hold point is ${K.standoff} metres off the hub, on the axis. From here the wheel does not come at you or go past you. It turns. To dock you have to turn with it, and then it stands still, and the stars turn instead.</p>`) });

  // ---- the catch
  book.page({ id: 'catch', title: 'What the latches will take', short: 'The catch', where: { h: 500000 }, now: state(E.caught), draw: art(theCatch(K, panels), 'The port’s target, and each of the six tolerances of the catch'), body: catchWords(K) });

  // ---- docking by hand
  if (panels?.reticle) book.page({ id: 'dockhand', title: 'Docking, by hand', where: { h: 500000 }, now: state(E.caught), draw: art(reticle(panels.reticle), 'The docking reticle, enlarged and named'), body: [
    steps(44, 100, 252, [
      `${key('T')} The crew flies you to the hold point. ${key('Space')} when it says it is holding.`,
      `${key('5')} Hold on the port. The craft lines itself up and turns with it, and your hands have only to move it.`,
      `${key('V')} until you are in the cockpit. This is what you see.`,
      `${key('I')} Two seconds of it and you are closing at a metre a second. Leave it at that. It is five minutes to the port, and you will want them.`,
      `${key('J')} ${key('L')} ${key('U')} ${key('M')} Put the blue cross on the middle, and take off the speed you put it there with.`,
      `${key('K')} At twenty metres, slow down: a tenth of a metre a second at the face. It will feel like nothing is happening.`,
    ]),
    words(610, 404, 210, `<p>Green is inside what the latches take. Amber is outside. When everything is green, keep your hands still.</p>`),
  ] });

  book.page({ id: 'caught', title: 'Caught', plate: 'docked', at: 'left:46pt;top:40pt', quietly: true, where: { h: 500000 }, now: state(E.docked), alt: 'The craft docked at the hub of the Ring, turning with it',
    body: words(50, 104, 246, `<p>The latches take the head of the probe and draw you in over ${say(K.dock.DRAW_S)} seconds. You are part of the wheel now. ${key('Enter')} goes aboard; ${key('P')} lets go.</p>`) });

  // ---- the deck
  book.page({ id: 'deck', title: 'The flight deck', where: FLOOR, now: ['on the deck', `${floorV.toFixed(1)} m/s`, '1.00 g'], draw: art(deckPlan(K, panels, open), 'The flight deck in plan, to scale'), body: deckWords(K, open) });

  // ---- one landing, twice
  book.page({ id: 'twice', title: 'One landing, seen twice', short: 'One landing, twice', where: FLOOR, now: [clock(E.gate.t), `${E.gate.deck.height.toFixed(1)} m up`, `${E.gate.deck.apparentG.toFixed(2)} g`], draw: art(twice(F, E, K, open), 'The same landing on the deck, from the stars and from the floor'), body: [
    words(44, 92, 340, `<p><b>From the stars.</b> A nudge outward, a long straight line with nothing pushing, and a burn at the end that bends the path into the wheel’s own.</p>`),
    words(446, 92, 374, `<p><b>From the floor.</b> The same seconds. The craft falls out of the hub in a widening spiral, always backwards and always faster, and is caught by its own drive at the last moment.</p>`),
  ] });

  book.page({ id: 'slam', title: 'Down through the gap', short: 'The final burn', plate: 'deck', at: 'left:46pt;top:40pt', where: FLOOR, now: [clock(F.deck.landing.find((m) => m.deck.height < 330 && m.deck.phase >= 4).t), '330 m up', `${F.deck.landing.find((m) => m.deck.height < 330 && m.deck.phase >= 4).deck.apparentG.toFixed(2)} g`], alt: 'The craft above the flight deck in its final burn' });

  // ---- taking up the speed
  book.page({ id: 'speed', title: 'Twenty seconds of weight', short: 'Taking up its speed', where: FLOOR, now: [clock(E.final.t), metres(E.final.deck.height), `${E.final.deck.apparentG.toFixed(2)} g`], draw: art(speedUp(F, E, K, panels), 'The final burn by the second: speed against the deck, weight and the drive’s swivel'), body: speedWords(E, K) });

  // ---- the deck's display
  if (panels?.hover) book.page({ id: 'dials', title: 'Three dials over the deck', short: 'Three dials', where: FLOOR, now: ['T+27:02', `${panels.hover.k.height.toFixed(0)} m up`, `${panels.hover.k.apparentG.toFixed(2)} g`].map((v, i) => (i ? v : clock(panels.hover.s.t))), draw: art(dials(panels.hover), 'The deck’s display, enlarged and named'), body: [
    words(44, 416, 236, `<h3>Off the way down</h3><p>The way down onto the pad is at the middle. The upright bar is how far you are to one side of it, the level bar how far above or below. Both green, and you are on it.</p>`),
    words(314, 416, 236, `<h3>From above, nose up</h3><p>Fly the end of the blue line into the magenta ring and keep it there. The pad will come to you. It is slower than you want and faster than it looks.</p>`),
    words(584, 416, 236, `<h3>Height</h3><p>The number is metres over the floor. The blue bar is how fast it is changing, from the middle up or down. The magenta one is what it ought to be.</p>`),
  ] });

  // ---- by hand
  book.page({ id: 'deckhand', title: 'Onto the pad, by hand', where: FLOOR, now: [clock(E.gate.t), `${E.gate.deck.height.toFixed(0)} m up`, '1.00 g'], draw: art(padHand(K, panels), 'Pad 1 to scale, and the limits of a touchdown'), body: [
    steps(44, 100, 330, [
      `${key('C')} The crew takes you out, across and down. Let it. ${key('Space')} when it says DESCENDING: you have the deck hold, and the throttle at its middle.`,
      `${key('W')} ${key('A')} ${key('S')} ${key('D')} The stick is now a speed over the deck, ten metres a second at its stops. Let go and she stops where she is.`,
      `${key('=')} ${key('−')} The throttle is up and down. Its middle holds your height. Put the blue line on the magenta ring.`,
      `${key('X')} Over the pad, shut the throttle. She sinks, and eases herself onto the legs.`,
    ]),
    words(44, 336, 330, `<h3>Getting off again</h3><p>Open the throttle and she lifts. Or press ${key('7')}: the crew goes straight up for ${(E.away.t - E.lift.t).toFixed(0)} seconds, out through the gap, and stops at the hold point ${(E.held.t - E.lift.t).toFixed(0)} seconds later. It costs ${(E.lift.prop - E.held.prop).toFixed(0)} kg. From there ${key('R')} takes you home.</p>`),
  ] });
  book.page({ id: 'down', title: 'Down', plate: 'pad', at: 'left:46pt;top:40pt', quietly: true, where: FLOOR, now: [clock(E.pad.t), 'on the pad', '1.00 g'], alt: 'The craft standing on its pad on the flight deck',
    body: words(50, 104, 246, `<p>The crew put her down at ${E.pad.deck.tdSink.toFixed(2)} metres a second, ${E.pad.deck.tdOff < 1 ? 'less than a metre' : `${E.pad.deck.tdOff.toFixed(1)} metres`} from the middle of the pad. She weighs what she weighed in Texas, less what she has burnt, and the stars go round her once in ${say(Math.floor(period / 60))} minutes and ${say(period % 60)} seconds.</p>`) });
}

// ---- the drawings -----------------------------------------------------------------------------------------
function howBig(K) {
  const field = JSON.parse(readFileSync(KDFW, 'utf8')), out = [], cx = 548, cy = 262, k = 222 / RING.hull;
  const la0 = field.runways.flatMap((r) => r.ends).reduce((s, e, _, a) => s + e.lat / a.length, 0), lo0 = field.runways.flatMap((r) => r.ends).reduce((s, e, _, a) => s + e.lon / a.length, 0);
  const P = (la, lo) => [cx + (lo - lo0) * D * 6371000 * Math.cos(la0 * D) * k, cy - (la - la0) * D * 6371000 * k];
  out.push(wheel(cx, cy, k, { phase: -0.28, light: true, detail: true, o: 0.85 }));
  for (const r of field.runways) {
    const [a, b] = r.ends.map((e) => P(e.lat, e.lon)), c = r.ends.some((e) => e.id === '17C');
    out.push(stroke(line([a, b]), { w: Math.max(2.2, r.widthM * k), c: c ? C.path : '#dfe7ee', o: c ? 1 : 0.75, cap: 'butt' }));
    const e = r.ends.find((q) => /^(17|18|13|31)/.test(q.id)), p = P(e.lat, e.lon), other = r.ends.find((q) => q !== e), q = P(other.lat, other.lon), u = [(p[0] - q[0]) / Math.hypot(p[0] - q[0], p[1] - q[1]), (p[1] - q[1]) / Math.hypot(p[0] - q[0], p[1] - q[1])];
    out.push(text(p[0] + u[0] * 9 + (/R$/.test(e.id) && /^1[78]/.test(e.id) ? -6 : /^(17C|18L)$/.test(e.id) ? 6 : 0), p[1] + u[1] * 9 + 3, e.id, { size: 8, face: 'mono', c: c ? '#fff' : C.soft, anchor: 'middle' }));
  }
  const s = field.runways.flatMap((r) => r.ends).find((e) => e.id === '17C'), p = P(s.lat, s.lon);
  out.push(spark(p[0], p[1] + 2.4, { r: 1, c: '#fff', reach: 6 }), leader([[p[0], p[1] + 2.4], [p[0] + 20, p[1] - 46], [p[0] + 30, p[1] - 46]], 'the craft', { size: 9.4, r: 0.1 }));
  out.push(dim([cx - 5000 * k, cy + 236], [cx + 5000 * k, cy + 236], '10,000 m', { size: 8.6 }));
  return out;
}

// The air on the floor, cut through at one scale: its density as light, by the core's own function; a house, a tree and a person of
// the size they are there; and the craft over a pad, on its drive.
function airSection(A, model, land) {
  const k = 4.9, y0 = 476, Y = (h) => y0 - h * k, x0 = 44, x1 = 604, out = [], top = 50, sig = (h) => A.reduce((a, b) => (Math.abs(b[0] - h) < Math.abs(a[0] - h) ? b : a))[3];
  const stops = []; for (let h = 0; h <= top; h += 2.5) stops.push([(top - h) / top, '#8fc4ff', 0.36 * sig(h)]);
  out.push(`<defs>${linear('sea', [0, Y(top)], [0, y0], stops.reverse())}</defs>`, el('rect', { x: x0, y: Y(top), width: x1 - x0, height: top * k, fill: 'url(#sea)' }));
  for (const [h, t] of [[30, ''], [50, '']]) out.push(stroke(line([[x0, Y(h)], [820, Y(h)]]), { w: 0.45, c: C.soft, dash: '5 3.2', o: 0.8 }));
  out.push(text(x0 + 4, Y(50) - 6, 'nothing', { size: 9.8, c: C.ink }), text(x0 + 4, Y(50) + 13, 'thinning, and held down', { size: 9.8, c: C.ink }), text(x0 + 4, Y(30) + 13, 'ordinary air', { size: 9.8, c: C.ink }));
  // who lives in it
  const H = land ? land.L.houses.reduce((a, b) => (b.roof === 1 && b.h + b.ridge > a.h + a.ridge ? b : a), land.L.houses.find((h) => h.roof === 1)) : null;
  if (H) { const x = 150, w = (H.w * k) / 2; out.push(fill(line([[x - w, y0], [x - w, Y(H.h)], [x, Y(H.h + H.ridge)], [x + w, Y(H.h)], [x + w, y0]], true), { c: '#0a0e14' }), stroke(line([[x - w, y0], [x - w, Y(H.h)], [x, Y(H.h + H.ridge)], [x + w, Y(H.h)], [x + w, y0]]), { w: 0.9 })); for (let s = 0; s * 3.05 + 2.4 < H.h; s++) for (const dx of [-0.52, 0.12]) out.push(el('rect', { x: x + dx * w, y: Y(s * 3.05 + 2.6), width: w * 0.36, height: 1.5 * k, fill: C.ring, 'fill-opacity': 0.85 })); }
  const tree = (x, h, w) => { out.push(stroke(line([[x, y0], [x, Y(h * 0.45)]]), { w: 1.3 }), el('ellipse', { cx: x, cy: Y(h * 0.64), rx: (w * k) / 2, ry: h * 0.36 * k, fill: '#0d1712', stroke: '#9fd6a8', 'stroke-width': 0.8 })); };
  tree(74, 14, 9); tree(222, 9, 6.4);
  const man = (x) => out.push(stroke(line([[x, y0], [x, Y(1.32)]]), { w: 2.1, c: '#fff' }), dot(x, Y(1.6), 1.2, '#fff')); man(196); man(203);
  out.push(text(200, y0 + 14, 'you', { size: 9.2, c: C.ink, anchor: 'middle' }));
  // the craft, twenty metres up, on its drive
  if (model) {
    const x = 420, y = Y(20), r = drawn(model.stand({ gear: 1, probe: 0, swivel: Math.PI / 2, jet: 1 }), VIEWS.side, { k, at: [x, y], res: 7 }), m = model.S.mouth(1, { swivel: Math.PI / 2 }), [mx, my] = r.P(m.p), jet = (a, b, w0, w1, o) => fill(line([[a - w0, b], [a + w0, b], [a + w1, y0], [a - w1, y0]], true), { c: '#8fc8ff', o });
    out.push(jet(mx, my, 4.6, 11, 0.16), jet(mx, my, 3, 6, 0.3), jet(mx, my, 1.2, 2, 0.7)); const [lx, ly] = r.P([6.5, -1, 0]); out.push(jet(lx, ly, 1.8, 5, 0.18), jet(lx, ly, 0.9, 1.4, 0.5));
    out.push(lay(r, { w: 0.95 }), stroke(line([[x - 120, y0 + 0.5], [x + 122, y0 + 0.5]]), { w: 2.4, c: C.ink, cap: 'butt' }), dim([x + 104, y], [x + 104, y0], '20 m', { size: 8.4, along: false, side: -1 }));
  }
  out.push(glow(line([[x0, y0], [x1, y0]]), { w: 1, c: C.ring, reach: 8 }));
  // the same air, as a curve
  const X = (s) => 646 + s * 168, curve9 = A.filter((a) => a[0] <= 58).map((a) => [X(a[3]), Y(a[0])]);
  out.push(stroke(line([[X(0), y0], [X(1), y0]]), { w: 0.45, c: C.soft }), fill(line([[X(0), y0], ...curve9, [X(0), Y(58)]], true), { c: '#8fc4ff', o: 0.12 }), stroke(line(thin(curve9, 0.05)), { w: 1.6, c: '#a9d4ff' }));
  for (const s of [0, 0.5, 1]) out.push(stroke(line([[X(s), y0], [X(s), y0 + 4]]), { w: 0.45, c: C.soft }), text(X(s), y0 + 14, s ? `${s * 100} %` : '0', { size: 8, face: 'mono', anchor: 'middle' }));
  for (const h of [0, 10, 20, 30, 40, 50]) out.push(text(836, Y(h) + 3, h ? `${h}` : '0 m', { size: 8, face: 'mono', anchor: 'middle' }));
  out.push(text(X(0.5), y0 + 26, 'as thick as at the floor', { size: 9, anchor: 'middle' }));
  return out;
}

// The approach in the frame that turns with the Ring's orbit: ahead to the right, up to the top (map-math.js, hillAxes).
function hill(list) {
  const R = (m) => placeEci([m.ringE, m.ringN, m.ringU], m.t), nHat = unit(cross(R(list[0]), R(list[list.length - 1])));
  return list.map((m) => { const rr = R(m), up = unit(rr), ahead = cross(nHat, up), d = sub(eci(m), rr); return { m, x: dot3(d, ahead), y: dot3(d, up), z: dot3(d, nHat) }; });
}
function rendezvous(F, E, K) {
  const L = F.loop.docking, H = hill(L), out = [], k = 700 / 25600, x1 = 780, y1 = 268, P = (h) => [x1 + h.x * k, y1 - h.y * k];
  const a = placeEci([L[0].ringE, L[0].ringN, L[0].ringU], L[0].t);
  // the Ring edge on, to scale, where its axis points when the craft arrives
  const last = L.find((m) => Math.round(m.dock.phase) >= 2) ?? L[L.length - 1], hh = H[L.indexOf(last)], ax = [last.ringAxE, last.ringAxN, last.ringAxU];
  const h0 = hill([last, { ...last, ringE: last.ringE + ax[0], ringN: last.ringN + ax[1], ringU: last.ringU + ax[2] }]);
  out.push(stroke(line([[60, y1], [820, y1]]), { w: 0.35, c: C.soft, o: 0.6 }), text(330, y1 - 7, 'the way all of it is going, at seven and a half kilometres a second', { size: 8.8 }));
  const axis2 = (() => { const rr = placeEci([last.ringE, last.ringN, last.ringU], last.t), nH = unit(cross(placeEci([L[0].ringE, L[0].ringN, L[0].ringU], L[0].t), rr)), up = unit(rr), ahead = cross(nH, up), q = placeEci([last.ringE + ax[0] * 1000, last.ringN + ax[1] * 1000, last.ringU + ax[2] * 1000], last.t), d = unit(sub(q, rr)); return [dot3(d, ahead), dot3(d, up)]; })();
  const pr = [-axis2[1], axis2[0]], pl = Math.hypot(...pr) || 1, rim = (s) => [x1 + (pr[0] / pl) * s * RING.hull * k, y1 - (pr[1] / pl) * s * RING.hull * k];
  out.push(glow(line([rim(-1), rim(1)]), { w: 2.4, c: C.ring, reach: 10 }), text(rim(1)[0] + (rim(1)[0] > x1 ? -8 : 8), rim(1)[1] + 2, 'the Ring, edge on', { size: 9.4, c: C.ink, anchor: rim(1)[0] > x1 - 60 ? 'end' : 'start' }));
  out.push(glow(line(thin(H.map(P), 0.05)), { w: 1.7, c: C.path, reach: 9 }));
  for (let min = 0; min <= 12; min++) {   // a mark a minute; every other one with the time and how fast it closes
    const h = H.reduce((a, b) => (Math.abs(b.m.t - L[0].t - min * 60) < Math.abs(a.m.t - L[0].t - min * 60) ? b : a)), p = P(h);
    out.push(dot(...p, 1.5, C.ink));
    if (min && min % 2 === 0) out.push(stroke(line([[p[0], p[1] + 5], [p[0], p[1] + 15]]), { w: 0.35, c: C.soft }), text(p[0], p[1] + 25, `${min} min`, { size: 8.8, c: C.ink, anchor: 'middle' }), text(p[0], p[1] + 36.5, `${Math.max(0, -h.m.ringRate).toFixed(min > 11 ? 1 : 0)} m/s`, { size: 8.2, face: 'mono', anchor: 'middle' }));
  }
  const start = P(H[0]);
  out.push(text(start[0] - 4, start[1] - 22, 'where the climb left you', { size: 9.4, c: C.ink }), text(start[0] - 4, start[1] - 10, `${metres(H[0].m.ringRange)} behind`, { size: 8.4, face: 'mono' }));
  out.push(dim([44, 470], [44 + 5000 * k, 470], '5 km', { size: 8.4 }));
  return out;
}
const rendezvousWords = (F, E, K) => {
  const L = F.loop.docking, hold = L.find((m) => Math.round(m.dock.phase) >= 2), slow = [...L].reverse().find((m) => m.t < hold.t && -m.ringRate > 39.5), top = Math.max(...L.map((m) => -m.ringRate));
  return [
    words(44, 96, 236, `<p>Press ${key('T')} to stop at the hold point, or ${key('P')} to go all the way in. The crew flies it on the small thrusters, and does not touch the drive.</p>`),
    words(314, 96, 236, `<p>It works up to ${top.toFixed(0)} m/s, holds that, and spends the last ${say((hold.t - slow.t) / 60)} minutes slowing down. After ${say((hold.t - L[0].t) / 60)} it is ${K.standoff} metres off the port, lined up and nearly still.</p>`),
    words(584, 96, 236, `<p>By hand, do less of the same. If you point at the Ring and burn, you will not go to the Ring: you will change your orbit, and miss (${see('map')}).</p>`),
  ];
};

function theCatch(K, panels) {
  const out = [], T = K.dock, port = panels?.paint?.find((q) => q.w === 1024 && !/deck/.test(q.in));
  if (port) out.push(`<g transform="translate(44 118) scale(${n(300 / port.w, 5)})" data-over="target">${ink(port)}</g>`);
  out.push(dim([44, 432], [344, 432], '36 m', { size: 8.6 }));
  // six panes, each to its own scale and in the port's own shape
  const px = [392, 540, 688], py = [112, 304], w = 132, red = C.alarm;
  const pane = (i, j, title, limit) => { const x = px[i], y = py[j]; out.push(text(x, y, title, { size: 10.6, c: C.ink }), text(x, y + 15, limit, { size: 9, face: 'mono', c: C.go })); return [x + w / 2, y + 88]; };
  const drogue = (x, y, k) => [stroke(line([[x + 34, y - 0.7 * k], [x + 34 + 0.6 * k, y - 0.12 * k], [x + 34 + 0.6 * k, y + 0.12 * k], [x + 34, y + 0.7 * k]]), { w: 0.8 }), stroke(line([[x + 34, y - 1.05 * k], [x + 34, y - 0.7 * k]]) + line([[x + 34, y + 0.7 * k], [x + 34, y + 1.05 * k]]), { w: 0.8 })].join('');
  const probe = (x, y, k, a = 0, c = C.path) => `<g transform="rotate(${n(a)} ${n(x + 26)} ${n(y)})">${stroke(line([[x - 60, y - 0.075 * k], [x + 26 - 0.15 * k, y - 0.075 * k]]) + line([[x - 60, y + 0.075 * k], [x + 26 - 0.15 * k, y + 0.075 * k]]), { w: 0.8, c })}${ringAt(x + 26 - 0.15 * k, y, 0.15 * k, { w: 0.9, c, bg: C.night })}</g>`;
  let [x, y] = pane(0, 0, 'how fast you close', `${T.V_MIN} to ${T.V_MAX.toFixed(2)} m/s`);
  out.push(drogue(x, y, 42), probe(x, y, 42)); out.push(stroke(line([[x - 44, y + 26], [x - 44 + T.V_MAX * 180, y + 26]]), { w: 1.4, c: C.go }), stroke(line([[x - 44, y + 26], [x - 44 + T.V_MIN * 180, y + 26]]), { w: 1.6, c: C.ring }), text(x - 44, y + 40, 'slower, they do not trip', { size: 8.4 }));
  [x, y] = pane(1, 0, 'how far off the middle', `under ${(T.TOL_OFFSET_M * 100).toFixed(0)} cm`);
  { const k = 86; out.push(ringAt(x, y + 6, 0.7 * k * 0.72, { w: 0.8 }), el('circle', { cx: x, cy: y + 6, r: T.TOL_OFFSET_M * k, fill: C.go, 'fill-opacity': 0.14, stroke: C.go, 'stroke-width': 0.9 }), ringAt(x + 0.16 * k, y + 6 - 0.1 * k, 0.15 * k, { w: 1, c: C.path }), dot(x, y + 6, 1.2)); }
  [x, y] = pane(2, 0, 'how fast you slide', `under ${(T.TOL_SLIDE * 100).toFixed(0)} cm/s`);
  out.push(drogue(x, y, 42), probe(x, y, 42), stroke(line([[x + 15, y + 14], [x + 15, y + 14 + T.TOL_SLIDE * 260]]), { w: 1.4, c: C.go }), fill(line([[x + 11.6, y + 38], [x + 18.4, y + 38], [x + 15, y + 45]], true), { c: C.go }));
  [x, y] = pane(0, 1, 'where the nose points', `within ${T.TOL_ANGLE_DEG}°`);
  out.push(fill(line([[x + 26, y], [x - 62, y - 88 * Math.tan(T.TOL_ANGLE_DEG * D)], [x - 62, y + 88 * Math.tan(T.TOL_ANGLE_DEG * D)]], true), { c: C.go, o: 0.3 }), drogue(x, y, 42), probe(x, y, 42, -T.TOL_ANGLE_DEG * 0.7));
  [x, y] = pane(1, 1, 'which way is up', `within ${T.TOL_ROLL_DEG}°`);
  { const r = 44; out.push(ringAt(x, y + 6, r, { w: 0.8 }), fill(`${line([[x, y + 6], polar(x, y + 6, r, -T.TOL_ROLL_DEG * D)])}${arc(x, y + 6, r, -T.TOL_ROLL_DEG * D, T.TOL_ROLL_DEG * D).replace(/^M[^A]*/, '')}Z`, { c: C.go, o: 0.85 }), stroke(line([polar(x, y + 6, 6, 0), polar(x, y + 6, r - 5, 0)]), { w: 3.4, c: '#ff7a1a', cap: 'butt' }), stroke(line([polar(x, y + 6, r + 3, 1.2 * D), polar(x, y + 6, r + 12, 1.2 * D)]), { w: 1.6, c: C.path }), text(x + 7, y - 42, 'your key', { size: 8.4, c: C.soft })); }
  [x, y] = pane(2, 1, 'how fast you turn against it', `under ${T.TOL_ROLL_RATE_DPS}°/s`);
  { const r = 44, tk = []; for (let i = 0; i < 24; i++) tk.push(line([polar(x, y + 6, r - 4, (i * Math.PI) / 12), polar(x, y + 6, r, (i * Math.PI) / 12)])); out.push(ringAt(x, y + 6, r, { w: 0.8 }), stroke(tk.join(''), { w: 0.5 }), stroke(arc(x, y + 6, r + 7, -0.1, 0.95), { w: 1.1 }), fill(line([polar(x, y + 6, r + 4, 0.95), polar(x, y + 6, r + 10, 0.95), polar(x, y + 6, r + 7, 1.06)], true)), text(x, y + 9, `${((K.spin * 180) / Math.PI).toFixed(2)}°/s`, { size: 9, face: 'mono', c: C.ink, anchor: 'middle' })); }
  return out;
}
const catchWords = (K) => [
  words(44, 452, 316, `<p class="fine">The port, as it is painted: the orange bar is its key, and it turns. Your probe is a ball on a boom, two metres past the nose.</p>`),
  words(392, 452, 428, `<p>All six at the moment of the first touch, or it is not caught. Miss, and the probe bounces and you try again. Come in at three metres a second and there is nothing to try again with.</p>`),
];

function reticle(p) {
  const c = p.ink['dock-reticle'], out = [], big = c.ops.filter((o) => o.op === 'stroke' && o.path.some((s) => s[0] === 'A')).reduce((a, b) => (Math.max(...a.path.filter((s) => s[0] === 'A').map((s) => s[1])) > Math.max(...b.path.filter((s) => s[0] === 'A').map((s) => s[1])) ? a : b));
  const R = big.path.find((s) => s[0] === 'A')[1] * c.k, cx = big.path[0][1] * c.k - R, cy = big.path[0][2] * c.k, k = 146 / R, x0 = 492, y0 = 256, P = (x, y) => [x0 + (x - cx) * k, y0 + (y - cy) * k];
  const box = c.ops.find((o) => o.op === 'fill' && o.path.length === 5 && /rgba\(6, 10, 16/.test(o.c));
  out.push(`<g transform="translate(${n(x0 - cx * k)} ${n(y0 - cy * k)}) scale(${n(k, 4)})" data-over="reticle">${ink(c, { keep: (o) => o !== box && o.op !== 'text' })}</g>`);
  const words3 = c.ops.filter((o) => o.op === 'text');
  words3.forEach((o, i) => out.push(text(x0, y0 + R * k + 30 + i * 14, o.str.replace(/ {2,}/g, '   '), { size: 10, face: 'mono', c: o.c.startsWith('rgba') ? C.ink : o.c, anchor: 'middle' }).replace('<text', '<text xml:space="preserve"')));
  const d = p.d, soft = (x, q) => (R * x) / (Math.abs(x) + q), off = Math.hypot(d.offY, d.offZ), s = off > 1e-9 ? soft(off, 1) / off : 0, port = [cx - d.offY * s, cy - d.offZ * s];
  const L = (from, to, label, sub, anchor) => out.push(leader([from, ...to], label, { size: 10, sub, anchor, r: 1.8 }));
  { const q = P(port[0], port[1] - R * 0.36); out.push(stroke(line([q, [398, 110]]), { w: 0.35, c: C.soft, o: 0.8 }), dot(...q, 1.8, C.soft), text(332, 92, 'the port, and its key', { size: 10, c: C.ink }), text(332, 104, 'it turns when you do not', { size: 9.4 })); }
  L(P(cx + R * 0.72, cy), [[650, 214], [662, 214]], 'where your probe is going');
  L(P(cx + soft(0.3, 1) * 0.72, cy + soft(0.3, 1) * 0.7), [[640, 300], [662, 300]], 'the mouth of the port', 'inside this circle, it takes you');
  L(P(cx + soft(d.yaw, 5) + 6, cy - soft(d.pitch, 5) - 5), [[640, 128], [662, 128]], 'where the port points', 'on your cross when you are square to it');
  return out;
}

function deckPlan(K, panels, open) {
  // the floor unrolled: along the deck across the page, spinward to the right, the port's side at the top
  const k = 0.322, x0 = 566, y0 = 282, X = (s) => x0 + s * k, Y = (c) => y0 + c * k, half = RING.deck.arc / 2, H = RING.width / 2, out = [];
  out.push(fill(line([[X(-half), Y(-H)], [X(half), Y(-H)], [X(half), Y(H)], [X(-half), Y(H)]], true), { c: C.ring, o: 0.05 }), stroke(line([[X(-half - 40), Y(-H)], [X(half + 40), Y(-H)]]) + line([[X(-half - 40), Y(H)], [X(half + 40), Y(H)]]), { w: 1 }));
  for (const s of [-1, 1]) out.push(fill(line([[X(s * half), Y(-H)], [X(s * (half + RING.deck.bulkhead)), Y(-H)], [X(s * (half + RING.deck.bulkhead)), Y(H)], [X(s * half), Y(H)]], true), { c: C.ink, o: 0.55 }));
  // its markings, as deck-view.js lays them: the centreline's dashes, the edges', the lead-in lights
  const pads = Array.from({ length: RING.deck.pads }, (_, i) => (i - (RING.deck.pads - 1) / 2) * RING.deck.padSpacing), dash = [];
  for (let s = -half + 15; s < half - 10; s += 30) if (!pads.some((p) => Math.abs(s - p) < RING.deck.padRadius + 8)) dash.push(line([[X(s - 7), Y(0)], [X(s + 7), Y(0)]]));
  out.push(stroke(dash.join(''), { w: 0.9, c: C.ink, cap: 'butt', o: 0.85 }));
  const edge = []; for (const c of [-H + 25, H - 25]) for (let s = -half + 10; s < half - 5; s += 20) edge.push(line([[X(s - 9), Y(c)], [X(s + 9), Y(c)]]));
  out.push(stroke(edge.join(''), { w: 0.6, c: C.ink, cap: 'butt', o: 0.5 }));
  for (let i = 0; i < 14; i++) { const s = half - 30 - i * 25; if (s < pads[pads.length - 1] + RING.deck.padRadius + 20) break; out.push(dot(X(s), Y(0) - 4, 1, '#fff1c2')); }
  const paint = panels?.paint?.find((q) => /deck/.test(q.in));
  pads.forEach((s, i) => {
    out.push(ringAt(X(s), Y(0), RING.deck.padRadius * k, { w: 1, c: C.ink, bg: '#1a1f25' }), ringAt(X(s), Y(0), K.deck.TOL_OFF_M * k, { w: 0.8, c: C.symbol }), text(X(s), Y(0) - RING.deck.padRadius * k - 6, String(i + 1), { size: 11, face: 'mono', c: C.symbol, anchor: 'middle' }));
  });
  out.push(dim([X(pads[0]), Y(0) + 26], [X(pads[1]), Y(0) + 26], `${RING.deck.padSpacing} m`, { size: 8.6 }), dim([X(-half), Y(H) + 13], [X(half), Y(H) + 13], '1,500 m of floor', { size: 8.6 }));
  // the craft on pad 2, at this scale, nose spinward
  out.push(fill(line([[X(17), Y(0)], [X(-6), Y(-3)], [X(-16), Y(-9)], [X(-16), Y(9)], [X(-6), Y(3)]], true), { c: C.path }), leader([[X(6), Y(-4)], [X(96), Y(-150)], [X(120), Y(-150)]], 'the craft', { size: 9.6 }));
  out.push(leader([[X(half - 12), Y(-H + 60)], [X(half - 90), Y(-H + 150)], [X(half - 110), Y(-H + 150)]], open ? 'the town goes on' : 'a bulkhead, twenty metres thick', { size: 9.4, anchor: 'end' }), leader([[X(half - 130), Y(0) - 4], [X(half - 220), Y(190)], [X(half - 240), Y(190)]], 'lights that run toward the pads', { size: 9.4, anchor: 'end' }));
  out.push(stroke(line([[X(-half + 40), Y(H - 90)], [X(-half + 150), Y(H - 90)]]), { w: 1 }), fill(line([[X(-half + 150), Y(H - 96)], [X(-half + 150), Y(H - 84)], [X(-half + 168), Y(H - 90)]], true)), text(X(-half + 40), Y(H - 90) - 6, 'spinward', { size: 9.4, c: C.ink }));
  return out;
}
const deckWords = (K, open) => [
  words(44, 100, 246, `<p>A piece of the Ring’s own floor, a kilometre and a half of it, ${open ? 'kept clear' : 'with no roof over it and no air'}. Three pads down the middle, and room between the bulkheads for forty-three of you, nose to tail.</p><p>It is flat in this drawing only. Stand on pad 2 and it rises ahead of you and behind, as the line at the foot of this page does.</p>`),
  words(44, 330, 246, `<h3>What holds you down</h3><p>Nothing does. The deck is on its way round at ${(K.spin * K.floor).toFixed(1)} metres a second and keeps running into you. Match its speed and you weigh one g. Let go of it and you are in orbit again, with a very large thing coming at you.</p>`),
];

function twice(F, E, K, open) {
  const L = F.deck.landing, out = [], k = 170 / RING.hull, t1 = L[L.length - 1].t, cy = 344, burn = (m) => Math.round(m.deck.phase) === 2 || Math.round(m.deck.phase) >= 4;
  const pad = E.pad.ring.a;
  // from the stars: the angle among the stars is the wheel's plus how far the wheel has turned since
  const put = (cx, ang) => (m) => { const [x, y] = polar(cx, cy, m.ring.r * k, ang(m)); return [x, y]; };
  const cxA = 236, cxB = 638, stars = put(cxA, (m) => m.ring.a + K.spin * (m.t - t1)), floor = put(cxB, (m) => m.ring.a);
  out.push(wheel(cxA, cy, k, { light: false, detail: false, open, o: 0.5 }), wheel(cxB, cy, k, { light: false, detail: false, open, o: 0.9 }));
  // where the pad was, every ten seconds, as the stars see it
  for (let t = 0; t <= t1 - L[0].t; t += 10) { const a = pad - K.spin * t; out.push(dot(...polar(cxA, cy, RING.floor * k, a), t ? 1.3 : 2.4, C.ring, t ? 0.75 : 1)); }
  out.push(stroke(arc(cxA, cy, RING.floor * k + 11, pad - K.spin * 60, pad - K.spin * 4), { w: 0.7, c: C.ring }), fill(line([polar(cxA, cy, RING.floor * k + 8.4, pad - K.spin * 4), polar(cxA, cy, RING.floor * k + 13.6, pad - K.spin * 4), polar(cxA, cy, RING.floor * k + 11, pad - K.spin * 1.6)], true), { c: C.ring }));
  for (const P of [stars, floor]) {
    let run = [L[0]], was = burn(L[0]);
    const flush = () => { const d = line(thin(run.map(P), 0.04)); out.push(was ? glow(d, { w: 2, c: C.path, reach: 9 }) : stroke(d, { w: 1.1, c: C.path })); };
    for (const m of L.slice(1)) { run.push(m); if (burn(m) !== was) { flush(); run = [m]; was = burn(m); } }
    flush();
    for (let t = 0; t <= t1 - L[0].t; t += 10) { const m = L.reduce((a, b) => (Math.abs(b.t - L[0].t - t) < Math.abs(a.t - L[0].t - t) ? b : a)); out.push(dot(...P(m), 1.3, C.ink)); }
    out.push(dot(...P(E.pad), 2.6, C.ink));
  }
  const s0 = stars(L[0]), f1 = floor(E.final), s1 = stars(E.final);
  out.push(leader([s1, [s1[0] + (s1[0] > cxA ? 24 : -24), s1[1] - 34], [s1[0] + (s1[0] > cxA ? 32 : -32), s1[1] - 34]], 'the burn', { size: 9.4, r: 0.1 }), text(432, 514, 'a mark every ten seconds; bright where the drive is lit', { size: 9, anchor: 'middle' }));
  return out;
}

// the deck's display as it stood when it was read, 2.1 times its size, and what each mark on it is
function dials(p) {
  const c = p.ink['deck-approach'], k9 = 2.1, cxm = 189, x0 = 432 - cxm * k9, y0 = 252 - 455 * k9, X = (x) => x0 + x * k9, Y = (y) => y0 + y * k9, out = [];
  const label = c.ops.filter((o) => o.op === 'text'), at = (i) => label[i].at.map((v) => v * c.k), R = (at(1)[1] - at(0)[1] - 18) / 2;   // drawApproach: the words above and below are set from the dial's radius
  out.push(`<g transform="translate(${n(x0)} ${n(y0)}) scale(${n(k9, 4)})" data-over="dials">${ink(c, { keep: (o) => o.op !== 'text' && !(o.op === 'fill') })}</g>`);
  const mid = at(0)[1] + 15 + R, xs = [at(0)[0], at(2)[0], at(4)[0]], d = p.k, soft = (x, q) => (R * x) / (Math.abs(x) + q);
  for (const i of [1, 3, 5]) out.push(text(X(at(i)[0]), Y(mid + R) + 19, label[i].str.replace(/ {2,}/g, '   '), { size: 9.4, face: 'mono', c: C.ink, anchor: 'middle' }).replace('<text', '<text xml:space="preserve"'));
  // where each mark stands, by the display's own law (deck-hud.js, approachLayout)
  const h = (d.heading * Math.PI) / 180, nose = (a, b) => [a * Math.cos(h) + b * Math.sin(h), -a * Math.sin(h) + b * Math.cos(h)], vec = ([f, r], q) => { const m = Math.hypot(f, r), g9 = m > 1e-9 ? soft(m, q) / m : 0; return [xs[1] + r * g9, mid - f * g9]; };
  const pad = vec(nose(-d.s, -d.c), 60), vel = vec(nose(d.along, d.across), 10), want = vec(nose(d.fdAlong, d.fdAcross), 10), vs = (v) => mid - (R * v) / (Math.abs(v) + 3);
  const loc = xs[0] + Math.max(-1, Math.min(1, (-d.loc * Math.cos(h)) / 50)) * R, gs = mid + Math.max(-1, Math.min(1, d.gs / 25)) * R;
  const L = (from, to, name, anchor) => out.push(leader([[X(from[0]), Y(from[1])], ...to], name, { size: 9.8, r: 1.6, anchor, gap: 5 }));
  L([loc, mid - 40], [[X(loc) - 26, 112], [X(loc) - 26, 108]], '', 'middle'); out.push(text(X(loc) - 26, 102, 'to one side', { size: 9.8, c: C.ink, anchor: 'middle' }));
  L([xs[0] + 38, gs], [[X(xs[0]) + 128, Y(gs) + 34], [X(xs[0]) + 128, Y(gs) + 40]], '', 'middle'); out.push(text(X(xs[0]) + 128, Y(gs) + 52, 'too high', { size: 9.8, c: C.ink, anchor: 'middle' }));
  L([xs[1], mid - 9], [[X(xs[1]), 112], [X(xs[1]), 108]], '', 'middle'); out.push(text(X(xs[1]), 102, 'you', { size: 9.8, c: C.ink, anchor: 'middle' }));
  L([want[0] - 5, want[1] - 4], [[X(want[0]) - 74, 128], [X(want[0]) - 74, 122]], '', 'middle'); out.push(text(X(want[0]) - 74, 116, 'where your speed should be', { size: 9.8, c: C.ink, anchor: 'middle' }));
  L([pad[0] - 6, pad[1] + 2], [[X(pad[0]) - 62, Y(mid) + 74], [X(pad[0]) - 62, Y(mid) + 80]], '', 'middle'); out.push(text(X(pad[0]) - 62, Y(mid) + 92, 'the pad', { size: 9.8, c: C.ink, anchor: 'middle' }));
  L(vel, [[X(vel[0]) + 52, 128], [X(vel[0]) + 52, 122]], '', 'middle'); out.push(text(X(vel[0]) + 52, 116, 'your speed', { size: 9.8, c: C.ink, anchor: 'middle' }));
  L([xs[2] + 10, vs(d.fdVertical)], [[X(xs[2]) + 46, Y(vs(d.fdVertical)) - 26], [X(xs[2]) + 56, Y(vs(d.fdVertical)) - 26]], 'what it asks', 'start');
  L([xs[2] + 3, (mid + vs(d.vertical)) / 2], [[X(xs[2]) + 46, Y(mid) + 22], [X(xs[2]) + 56, Y(mid) + 22]], ['you, climbing', `at ${d.vertical.toFixed(1)} m/s`], 'start');
  return out;
}

function speedUp(F, E, K, panels) {
  const L = F.deck.landing.filter((m) => m.t >= E.final.t - 4 && m.t <= E.pad.t + 1), t0 = E.final.t, out = [];
  const rows = [['speed over the deck, m/s', (m) => Math.hypot(m.deck.along, m.deck.across), [0, 200], [100, 200], (v) => String(v)], ['what you weigh, g', (m) => (m.deck.onDeck > 0.5 ? 1 : m.deck.apparentG), [0, 1.1], [0.5, 1], (v) => v.toFixed(1)], ['the drive’s swivel', (m) => m.deck.nozzle, [0, 95], [45, 90], (v) => `${v}°`]];
  rows.forEach(([name, get, yr, ticks, fmt], i) => {
    const f = frame({ x: [-4, 27.5], y: yr, at: [92, 112 + i * 122, 470, 196 + i * 122] }), p = thin(L.map((m) => [f.X(m.t - t0), f.Y(get(m))]), 0.06);
    out.push(under(p, f.y0, { c: C.path, o: 0.1 }), i === 1 ? glow(line(p), { w: 1.7, c: C.path, reach: 8 }) : stroke(line(p), { w: 1.6, c: C.path }), axisY(f, ticks, { fmt, rule: 0.14 }), text(f.x0, f.y1 - 8, name, { size: 9.8, c: C.ink }));
    out.push(axisX(f, [0, 5, 10, 15, 20, 25], { fmt: i === 2 ? (v) => `${v} s` : () => '', name: '', len: 3 }));
    const gx = f.X(E.gate.t - t0); out.push(stroke(line([[gx, f.y1 - 2], [gx, f.y0]]), { w: 0.6, c: C.soft, dash: '3 2.4' }));
    if (i === 0) out.push(text(gx + 4, f.y1 + 4, 'six metres up', { size: 8.8 }));
  });
  // the law: what you weigh against how fast you go over the deck
  const f = frame({ x: [-230, 60], y: [0, 1.7], at: [560, 300, 820, 452] }), law = [];
  for (let u = -K.spin * K.floor; u <= 60; u += 5) law.push([f.X(u), f.Y((K.spin * K.floor + u) ** 2 / K.floor / K.G0)]);
  out.push(under(law, f.y0, { c: C.ink, o: 0.05 }), stroke(curve(law), { w: 1.2, c: C.ink }), axisX(f, [-200, -100, 0], { name: 'your speed over the deck, m/s; + is spinward', fmt: (v) => (v < 0 ? `−${-v}` : String(v)) }), axisY(f, [0.5, 1, 1.5], { fmt: (v) => v.toFixed(1), rule: 0.12, name: 'g' }));
  out.push(text(f.X(26), f.Y(1.42), 'what the deck would make you weigh', { size: 9, anchor: 'end' }), text(f.X(-78), f.Y(0.28), 'as she came down', { size: 9, c: C.ink }));
  const real = thin(F.deck.landing.filter((m) => m.t >= t0 && m.t <= E.gate.t).map((m) => [f.X(m.deck.along), f.Y(m.deck.apparentG)]), 0.05);
  out.push(glow(line(real), { w: 1.7, c: C.path, reach: 8 }), dot(f.X(0), f.Y((K.spin * K.floor) ** 2 / K.floor / K.G0), 3.4, C.night), dot(f.X(0), f.Y((K.spin * K.floor) ** 2 / K.floor / K.G0), 2.1, C.ink));
  return out;
}
const speedWords = (E, K) => [
  words(560, 98, 260, `<p>Hanging among the stars you weigh nothing, and the deck goes by beneath you at ${(K.spin * K.floor).toFixed(1)} metres a second. To land is to take up its speed. As you do, the floor begins to pull, though nothing has changed but how fast you are going.</p>
    <p>The drive starts out behind you and ends up underneath. It swings through a right angle in twenty seconds, and holds you up from then on.</p>`),
];

function padHand(K, panels) {
  const out = [], paint = panels?.paint?.find((q) => /deck/.test(q.in)), cx = 616, cy = 240, k = 146 / RING.deck.padRadius;
  if (paint) out.push(`<svg x="${cx - 146}" y="${cy - 146}" width="292" height="292" viewBox="0 0 ${paint.h} ${paint.h}" data-over="pad" data-tiny="1">${ink(paint, { keep: (o) => o.op !== 'text' || o.at[0] < paint.h })}</svg>`);
  // the craft over it, to scale: the gear's three feet and the wing's span
  const P = (x, z) => [cx + z * k, cy - x * k];
  out.push(...[[10, 0], [-3, -3.5], [-3, 3.5]].map(([x, z]) => ringAt(...P(x, z), 2.6, { w: 1.1, c: C.path })), stroke(line([P(10, 0), P(-3, -3.5), P(-3, 3.5)], true), { w: 0.4, c: C.path, dash: '3 2' }));
  out.push(leader([P(-3, 3.5), [cx + 122, cy + 70], [cx + 152, cy + 70]], ['your three', 'legs'], { size: 9.4, r: 0.1 }), leader([[cx + K.deck.TOL_OFF_M * k * 0.72, cy - K.deck.TOL_OFF_M * k * 0.7], [cx + 118, cy - 104], [cx + 152, cy - 104]], 'inside this', { size: 9.4, subc: C.soft, sub: 'is good' }));
  // the limits of the touch: good, and too much
  const rows = [['sinking', K.deck.TOL_SINK, K.deck.CRASH_SINK, 'm/s'], ['sliding', K.deck.TOL_DRIFT, K.deck.CRASH_DRIFT, 'm/s'], ['tilted', K.deck.TOL_TILT_DEG, K.deck.CRASH_TILT_DEG, '°']];
  rows.forEach(([name, good, bad, u], i) => { const x = 484 + i * 116, y = 446, w = 96, s = w / (bad * 1.18); out.push(stroke(line([[x, y], [x + w, y]]), { w: 0.4, c: C.soft }), stroke(line([[x, y], [x + good * s, y]]), { w: 3.4, c: C.go, cap: 'butt' }), stroke(line([[x + bad * s, y], [x + w, y]]), { w: 3.4, c: C.alarm, cap: 'butt' }), text(x, y - 9, name, { size: 9.8, c: C.ink }), text(x + good * s, y + 13, `${good}`, { size: 8.4, face: 'mono', anchor: 'middle' }), text(x + bad * s, y + 13, `${bad}${u === '°' ? u : ` ${u}`}`, { size: 8.4, face: 'mono', anchor: 'middle' })); });
  out.push(text(484, 480, 'Green is a good landing. Red folds a leg.', { size: 9.4 }));
  return out;
}
