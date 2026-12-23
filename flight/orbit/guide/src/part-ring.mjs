// part-ring.mjs: the Ring, and how to arrive at it. Hub to floor; its size against the field you left; the last
// twenty-five kilometres; the catch; docking by hand; the flight deck; one landing seen from the stars and from the
// floor; taking up the deck's speed; onto the pad by hand. MIT.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { art, clock, key, metres, number, see, state, steps, table, thousands, words } from './book.mjs';
import { axisX, axisY, frame, mark, thin, under } from './chart.mjs';
import { cite } from './facts.mjs';
import { orbit } from './flight.mjs';
import { add, cross, dot as dot3, eci, length, scale, sub, unit } from './geo.mjs';
import { placeEci } from './flight.mjs';
import { PAGE, lineOf } from './horizon.mjs';
import { ink } from './panels.mjs';
import { C, W, arc, at, cap, clip, curve, dim, dot, el, fill, g, glow, leader, line, lines, n, polar, ringAt, spark, stroke, text } from './pen.mjs';
import { RING, band, onWheel, wheel } from './ring-art.mjs';

const D = Math.PI / 180;

export default function ring(book, { F, E, K, panels, open = false }) {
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
  A.push(leader([polar(cx, cy, RING.floor * k, 262 * D), [cx - 150, cy + 58], [cx - 144, cy + 58]], 'the floor', { size: 9.2 }), text(cx + 62, cy - 86, 'a spoke', { size: 9.2, c: C.ink }));
  const B = band(661, 256, 0.3, { open });
  A.push(B.art);
  A.push(dim([B.X(-500), B.Y(RING.hull) + 13], [B.X(500), B.Y(RING.hull) + 13], '1,000 m', { size: 8.4 }));
  A.push(text(B.X(-440), B.Y(RING.floor) - 7, 'the floor', { size: 9.2, c: C.ink }), text(B.X(-440), B.Y(RING.roof) - 5, open ? 'yoke' : 'the roof, glass', { size: 9.2 }), text(B.X(62), B.Y(RING.rim) - 32, 'spoke and lift', { size: 9.2 }));
  A.push(dim([B.X(330), B.Y(RING.roof)], [B.X(330), B.Y(RING.floor)], '300 m', { size: 8.4, along: false, side: -1 }));
  const f = frame({ x: [0, 5000], y: [0, 1.06], at: [511, 336, 811, 456] }), wl = [[f.X(0), f.Y(0)], [f.X(K.floor), f.Y(gAt(K.floor))]];
  A.push(under(wl, f.y0, { c: C.path, o: 0.1 }), stroke(line(wl), { w: 1.7, c: C.path }), axisX(f, [0, 1000, 2000, 3000, 4000, 5000], { fmt: (v) => String(v / 1000), name: 'kilometres from the axis' }));
  const q = (r, name, dx, dy, anchor) => A.push(dot(f.X(r), f.Y(gAt(r)), 3.4, C.night), dot(f.X(r), f.Y(gAt(r)), 2.1, C.ink), text(f.X(r) + dx, f.Y(gAt(r)) + dy, name, { size: 9.2, c: C.ink, anchor }), text(f.X(r) + dx, f.Y(gAt(r)) + dy - 11, `${gAt(r).toFixed(2)} g`, { size: 8.4, face: 'mono', anchor }));
  q(K.walk.LOBBY_M, 'in the lobby', 2, -9, 'start'); q(2500, 'half way down', -7, -6, 'end'); q(K.floor, 'on the floor', -9, -5, 'end');
  book.page({ id: 'hubfloor', title: 'Hub to floor', where: FLOOR, now: ['on the floor', `${floorV.toFixed(1)} m/s`, '1.00 g'], draw: art(A, 'The Ring face on, its band cut across, and the weight at each distance from the axis'), body: [
    words(511, 34, 309, `<p>Nothing pulls you down here. The floor pushes you round, and what you feel is the push. It goes with the distance from the axis and with nothing else.</p>`),
  ] });

  // ---- how big
  book.page({ id: 'howbig', title: 'How big it is', where: { h: 500000 }, now: state(E.end), draw: art(howBig(K), 'The Ring over the airfield, to one scale'), body: [
    words(44, 100, 190, `<p>Lay it flat on the airfield you left and it covers every runway there is, with the terminals, the motorways and a good deal of Texas.</p>
      <p>Seven runways, the longest four kilometres. The craft, at this scale, is the dot on 17C. It is thirty-four metres long.</p>`),
    number(44, 300, `${((2 * Math.PI * K.floor) / 1000).toFixed(1)}`, 'km', 'round the floor. Walk it, at a walking pace, in six hours and a quarter.', { w: 176, kind: 'chosen' }),
    number(44, 398, floorV.toFixed(1), 'm/s', 'how fast the floor is going, and so are you, standing on it.', { w: 176, kind: 'chosen' }),
  ] });

  // ---- the last 25 km
  book.page({ id: 'rendezvous', title: 'The last twenty-five kilometres', where: { h: 500000 }, now: state(F.loop.docking[Math.floor(F.loop.docking.length / 3)]), draw: art(rendezvous(F, E, K), 'The approach, seen from the Ring'), body: rendezvousWords(F, E, K) });

  // ---- the port
  book.page({ id: 'port', title: 'The port', plate: 'hub', at: 'left:46pt;top:40pt', where: { h: 500000 }, now: state(E.caught), alt: 'At the hold point, the hub’s face ahead',
    body: words(50, 104, 236, `<p>The hold point is ${K.standoff} metres off the hub, on the axis. From here the wheel does not come at you or go past you. It turns. To dock you have to turn with it, and then it stands still, and the stars turn instead.</p>`) });

  // ---- the catch
  book.page({ id: 'catch', title: 'What the latches will take', where: { h: 500000 }, now: state(E.caught), draw: art(theCatch(K, panels), 'The port’s target, and each of the six tolerances of the catch'), body: catchWords(K) });

  // ---- docking by hand
  if (panels?.reticle) book.page({ id: 'dockhand', title: 'Docking, by hand', where: { h: 500000 }, now: state(E.caught), draw: art(reticle(panels.reticle), 'The docking reticle, enlarged and named'), body: [
    steps(44, 100, 252, [
      `${key('T')} The crew flies you to the hold point. ${key('Space')} when it says it is holding.`,
      `${key('5')} Hold on the port. The craft lines itself up and turns with it, and your hands have only to move it.`,
      `${key('V')} until you are in the cockpit. This is what you see.`,
      `${key('I')} Four seconds of it, and you are closing at about two metres a second less than you fear. Watch the number. Stop pushing at 1 m/s.`,
      `${key('J')} ${key('L')} ${key('U')} ${key('M')} Put the blue cross on the middle, and take off the speed you put it there with.`,
      `${key('K')} At twenty metres, slow down: a tenth of a metre a second at the face. It will feel like nothing is happening.`,
    ]),
    words(610, 404, 210, `<p>Green is inside what the latches take. Amber is outside. When everything is green, keep your hands still.</p>`),
  ] });

  // ---- the deck
  book.page({ id: 'deck', title: 'The flight deck', where: FLOOR, now: ['on the deck', `${floorV.toFixed(1)} m/s`, '1.00 g'], draw: art(deckPlan(K, panels, open), 'The flight deck in plan, to scale'), body: deckWords(K, open) });

  // ---- one landing, twice
  book.page({ id: 'twice', title: 'One landing, seen twice', where: FLOOR, now: [clock(E.gate.t), `${E.gate.deck.height.toFixed(1)} m up`, `${E.gate.deck.apparentG.toFixed(2)} g`], draw: art(twice(F, E, K, open), 'The same landing on the deck, from the stars and from the floor'), body: [
    words(44, 80, 340, `<p><b>From the stars.</b> A nudge outward, a long straight line with nothing pushing, and a burn at the end that bends the path into the wheel’s own.</p>`),
    words(470, 80, 350, `<p><b>From the floor.</b> The same seconds. The craft falls out of the hub in a widening spiral, ${Math.abs(E.drift.deck.along).toFixed(0)} metres a second backwards, and is caught by its own drive at the last moment.</p>`),
  ] });

  book.page({ id: 'slam', title: 'Down through the gap', short: 'The final burn', plate: 'deck', at: 'left:46pt;top:40pt', where: FLOOR, now: [clock(F.deck.landing.find((m) => m.deck.height < 330 && m.deck.phase >= 4).t), '330 m up', `${F.deck.landing.find((m) => m.deck.height < 330 && m.deck.phase >= 4).deck.apparentG.toFixed(2)} g`], alt: 'The craft above the flight deck in its final burn' });

  // ---- taking up the speed
  book.page({ id: 'speed', title: 'Twenty seconds of weight', where: FLOOR, now: [clock(E.final.t), metres(E.final.deck.height), `${E.final.deck.apparentG.toFixed(2)} g`], draw: art(speedUp(F, E, K, panels), 'The final burn by the second: speed against the deck, weight and the drive’s swivel'), body: speedWords(E, K) });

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
}

// ---- the drawings -----------------------------------------------------------------------------------------
function howBig(K) {
  const field = JSON.parse(readFileSync(join(orbit, '..', 'web', 'data', 'kdfw.json'), 'utf8')), out = [], cx = 548, cy = 262, k = 222 / RING.hull;
  const la0 = field.runways.flatMap((r) => r.ends).reduce((s, e, _, a) => s + e.lat / a.length, 0), lo0 = field.runways.flatMap((r) => r.ends).reduce((s, e, _, a) => s + e.lon / a.length, 0);
  const P = (la, lo) => [cx + (lo - lo0) * D * 6371000 * Math.cos(la0 * D) * k, cy - (la - la0) * D * 6371000 * k];
  out.push(wheel(cx, cy, k, { phase: -0.28, light: true, detail: true, o: 0.85 }));
  for (const r of field.runways) {
    const [a, b] = r.ends.map((e) => P(e.lat, e.lon)), c = r.ends.some((e) => e.id === '17C');
    out.push(stroke(line([a, b]), { w: Math.max(2.2, r.widthM * k), c: c ? C.path : '#dfe7ee', o: c ? 1 : 0.75, cap: 'butt' }));
    const e = r.ends.find((q) => /^(17|18|13|31)/.test(q.id)), p = P(e.lat, e.lon), other = r.ends.find((q) => q !== e), q = P(other.lat, other.lon), u = [(p[0] - q[0]) / Math.hypot(p[0] - q[0], p[1] - q[1]), (p[1] - q[1]) / Math.hypot(p[0] - q[0], p[1] - q[1])];
    out.push(text(p[0] + u[0] * 9, p[1] + u[1] * 9 + 3, e.id, { size: 8, face: 'mono', c: c ? '#fff' : C.soft, anchor: 'middle' }));
  }
  const s = field.runways.flatMap((r) => r.ends).find((e) => e.id === '17C'), p = P(s.lat, s.lon);
  out.push(spark(p[0], p[1] + 2.4, { r: 1, c: '#fff', reach: 6 }), leader([[p[0], p[1] + 2.4], [p[0] + 34, p[1] - 22], [p[0] + 44, p[1] - 22]], 'the craft', { size: 9.4, r: 0.1 }));
  out.push(dim([cx - 5000 * k, cy + 236], [cx + 5000 * k, cy + 236], '10,000 m', { size: 8.6 }));
  return out;
}

// The approach in the frame that turns with the Ring's orbit: ahead to the right, up to the top (map-math.js, hillAxes).
function hill(list) {
  const R = (m) => placeEci([m.ringE, m.ringN, m.ringU], m.t), nHat = unit(cross(R(list[0]), R(list[list.length - 1])));
  return list.map((m) => { const rr = R(m), up = unit(rr), ahead = cross(nHat, up), d = sub(eci(m), rr); return { m, x: dot3(d, ahead), y: dot3(d, up), z: dot3(d, nHat) }; });
}
function rendezvous(F, E, K) {
  const L = F.loop.docking, H = hill(L), out = [], k = 720 / 25600, x1 = 796, y1 = 330, P = (h) => [x1 + h.x * k, y1 - h.y * k];
  const a = placeEci([L[0].ringE, L[0].ringN, L[0].ringU], L[0].t);
  // the Ring edge on, to scale, where its axis points when the craft arrives
  const last = L.find((m) => Math.round(m.dock.phase) >= 2) ?? L[L.length - 1], hh = H[L.indexOf(last)], ax = [last.ringAxE, last.ringAxN, last.ringAxU];
  const h0 = hill([last, { ...last, ringE: last.ringE + ax[0], ringN: last.ringN + ax[1], ringU: last.ringU + ax[2] }]);
  out.push(stroke(line([[60, y1], [820, y1]]), { w: 0.35, c: C.soft, o: 0.6 }), text(820, y1 + 22, 'the way the Ring is going', { size: 8.6, anchor: 'end' }));
  const axis2 = (() => { const rr = placeEci([last.ringE, last.ringN, last.ringU], last.t), nH = unit(cross(placeEci([L[0].ringE, L[0].ringN, L[0].ringU], L[0].t), rr)), up = unit(rr), ahead = cross(nH, up), q = placeEci([last.ringE + ax[0] * 1000, last.ringN + ax[1] * 1000, last.ringU + ax[2] * 1000], last.t), d = unit(sub(q, rr)); return [dot3(d, ahead), dot3(d, up)]; })();
  const pr = [-axis2[1], axis2[0]], pl = Math.hypot(...pr) || 1, rim = (s) => [x1 + (pr[0] / pl) * s * RING.hull * k, y1 - (pr[1] / pl) * s * RING.hull * k];
  out.push(glow(line([rim(-1), rim(1)]), { w: 2.4, c: C.ring, reach: 10 }), text(rim(1)[0] + (rim(1)[0] > x1 ? -8 : 8), rim(1)[1] + 2, 'the Ring, edge on', { size: 9.4, c: C.ink, anchor: rim(1)[0] > x1 - 60 ? 'end' : 'start' }));
  out.push(glow(line(thin(H.map(P), 0.05)), { w: 1.7, c: C.path, reach: 9 }));
  for (const h of H) if (Math.abs((h.m.t - L[0].t) % 60) < 1.01 && h.m.t - L[0].t < 740) out.push(dot(...P(h), 1.4, C.ink));
  const start = P(H[0]);
  out.push(text(start[0] - 4, start[1] - 12, 'where the climb left you', { size: 9.4, c: C.ink }), text(start[0] - 4, start[1] + 18, metres(H[0].m.ringRange), { size: 8.4, face: 'mono' }));
  out.push(dim([x1 - 5000 * k, 452], [x1, 452], '5 km', { size: 8.4 }));
  // the closing speed, under it, on the same seconds
  return out.concat(closing(L));
}
function closing(L) {
  const t0 = L[0].t, f = frame({ x: [0, 1060], y: [0, 60], at: [86, 392, 420, 470] }), out = [], v = thin(L.map((m) => [f.X(m.t - t0), f.Y(Math.max(0, -m.ringRate))]), 0.08);
  out.push(under(v, f.y0, { c: C.path, o: 0.1 }), stroke(line(v), { w: 1.4, c: C.path }), axisX(f, [0, 300, 600, 900], { fmt: (s) => `${s / 60} min`, name: '' }), axisY(f, [20, 40, 60], { name: 'closing, m/s', rule: 0.12 }));
  return out;
}
const rendezvousWords = (F, E, K) => {
  const L = F.loop.docking, hold = L.find((m) => Math.round(m.dock.phase) >= 2), top = Math.max(...L.map((m) => -m.ringRate));
  return [
    words(44, 96, 236, `<p>Press ${key('T')} to stop at the hold point, or ${key('P')} to go all the way in. The crew flies it on the small thrusters, and does not touch the drive.</p>`),
    words(314, 96, 236, `<p>It speeds up for half the distance and slows for the other half, ${top.toFixed(0)} m/s at the most, and arrives after ${((hold.t - L[0].t) / 60).toFixed(0)} minutes, lined up and nearly still.</p>`),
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
  words(44, 452, 316, `<p class="fine">The port, as it is painted: the orange bar is its key, and it turns. Your probe is a ball on a boom, two metres past the nose, eighteen from where you sit in the arithmetic.</p>`),
  words(392, 452, 428, `<p>All six at the moment of the first touch, or it is not caught. Miss, and the probe bounces and you try again. Come in at three metres a second and there is nothing to try again with.</p>`),
];

function reticle(p) {
  const c = p.ink['dock-reticle'], out = [], big = c.ops.filter((o) => o.op === 'stroke' && o.path.some((s) => s[0] === 'A')).reduce((a, b) => (Math.max(...a.path.filter((s) => s[0] === 'A').map((s) => s[1])) > Math.max(...b.path.filter((s) => s[0] === 'A').map((s) => s[1])) ? a : b));
  const R = big.path.find((s) => s[0] === 'A')[1] * c.k, cx = big.path[0][1] * c.k - R, cy = big.path[0][2] * c.k, k = 152 / R, x0 = 482, y0 = 250, P = (x, y) => [x0 + (x - cx) * k, y0 + (y - cy) * k];
  const box = c.ops.find((o) => o.op === 'fill' && o.path.length === 5 && /rgba\(6, 10, 16/.test(o.c));
  out.push(`<g transform="translate(${n(x0 - cx * k)} ${n(y0 - cy * k)}) scale(${n(k, 4)})" data-over="reticle">${ink(c, { keep: (o) => o !== box && o.op !== 'text' })}</g>`);
  const words3 = c.ops.filter((o) => o.op === 'text');
  words3.forEach((o, i) => out.push(text(x0, y0 + R * k + 30 + i * 14, o.str.replace(/ {2,}/g, '   '), { size: 10, face: 'mono', c: o.c.startsWith('rgba') ? C.ink : o.c, anchor: 'middle' }).replace('<text', '<text xml:space="preserve"')));
  const d = p.d, soft = (x, q) => (R * x) / (Math.abs(x) + q), off = Math.hypot(d.offY, d.offZ), s = off > 1e-9 ? soft(off, 1) / off : 0, port = [cx - d.offY * s, cy - d.offZ * s];
  const L = (from, to, label, sub, anchor) => out.push(leader([from, ...to], label, { size: 10, sub, anchor, r: 1.8 }));
  L(P(port[0], port[1] - R * 0.22), [[356, 112], [344, 112]], 'the port, and its key', 'it turns when you do not', 'end');
  L(P(cx + R * 0.72, cy), [[650, 214], [662, 214]], 'where your probe is going');
  L(P(cx + soft(0.3, 1) * 0.72, cy + soft(0.3, 1) * 0.7), [[640, 300], [662, 300]], 'the mouth of the port', 'inside this circle, it takes you');
  L(P(cx + soft(d.yaw, 5) + 6, cy - soft(d.pitch, 5) - 5), [[640, 128], [662, 128]], 'where the port points', 'on your cross when you are square to it');
  return out;
}

function deckPlan(K, panels, open) {
  // the floor unrolled: along the deck across the page, spinward to the right, the port's side at the top
  const k = 776 / 1560, x0 = 432, y0 = 300, X = (s) => x0 + s * k, Y = (c) => y0 + c * k, half = RING.deck.arc / 2, H = RING.width / 2, out = [];
  out.push(fill(line([[X(-half), Y(-H)], [X(half), Y(-H)], [X(half), Y(H)], [X(-half), Y(H)]], true), { c: C.ring, o: 0.05 }), stroke(line([[X(-half - 30), Y(-H)], [X(half + 30), Y(-H)]]) + line([[X(-half - 30), Y(H)], [X(half + 30), Y(H)]]), { w: 1 }));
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
  out.push(dim([X(pads[0]), Y(0) + 34], [X(pads[1]), Y(0) + 34], `${RING.deck.padSpacing} m`, { size: 8.6 }), dim([X(-half), Y(H) - 14], [X(half), Y(H) - 14], '1,500 m of floor', { size: 8.6, side: -1 }));
  // the craft on pad 2, at this scale, nose spinward
  out.push(fill(line([[X(17), Y(0)], [X(-6), Y(-3)], [X(-16), Y(-9)], [X(-16), Y(9)], [X(-6), Y(3)]], true), { c: C.path }), leader([[X(6), Y(-4)], [X(70), Y(-92)], [X(84), Y(-92)]], 'the craft', { size: 9.6 }));
  out.push(leader([[X(half - 12), Y(-H + 60)], [X(half - 70), Y(-H + 120)], [X(half - 84), Y(-H + 120)]], open ? 'the town goes on' : 'a bulkhead, twenty metres thick', { size: 9.4, anchor: 'end' }), leader([[X(half - 130), Y(0) - 4], [X(half - 190), Y(120)], [X(half - 204), Y(120)]], 'lights that run toward the pads', { size: 9.4, anchor: 'end' }));
  out.push(stroke(line([[X(-half + 40), Y(H - 90)], [X(-half + 150), Y(H - 90)]]), { w: 1 }), fill(line([[X(-half + 150), Y(H - 96)], [X(-half + 150), Y(H - 84)], [X(-half + 168), Y(H - 90)]], true)), text(X(-half + 40), Y(H - 90) - 6, 'spinward', { size: 9.4, c: C.ink }));
  return out;
}
const deckWords = (K, open) => [
  words(300, 22, 250, `<p>A piece of the Ring’s own floor, a kilometre and a half of it, ${open ? 'kept clear' : 'with no roof over it and no air'}. You weigh one g here.</p>`),
  words(570, 22, 250, `<p>It is flat in this plan only. Standing on pad 2 you would see it rise ahead and behind, as the line at the foot of this page does.</p>`),
];

function twice(F, E, K, open) {
  const L = F.deck.landing, out = [], k = 176 / RING.hull, t1 = L[L.length - 1].t, cy = 336, burn = (m) => Math.round(m.deck.phase) === 2 || Math.round(m.deck.phase) >= 4;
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
  out.push(leader([s1, [s1[0] + (s1[0] > cxA ? 24 : -24), s1[1] - 34], [s1[0] + (s1[0] > cxA ? 32 : -32), s1[1] - 34]], 'the burn', { size: 9.4, r: 0.1 }), text(432, 506, 'a mark every ten seconds; bright where the drive is lit', { size: 9, anchor: 'middle' }));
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
  const real = thin(F.deck.landing.filter((m) => m.t >= t0 && m.t <= E.gate.t).map((m) => [f.X(m.deck.along), f.Y(m.deck.apparentG)]), 0.05);
  out.push(glow(line(real), { w: 1.7, c: C.path, reach: 8 }), dot(f.X(0), f.Y((K.spin * K.floor) ** 2 / K.floor / K.G0), 3.4, C.night), dot(f.X(0), f.Y((K.spin * K.floor) ** 2 / K.floor / K.G0), 2.1, C.ink));
  return out;
}
const speedWords = (E, K) => [
  words(560, 98, 260, `<p>Hanging among the stars you weigh nothing, and the deck goes by beneath you at ${(K.spin * K.floor).toFixed(1)} metres a second. To land is to take up its speed. As you do, the floor begins to pull, though nothing has changed but how fast you are going.</p>
    <p>The drive starts out behind you and ends up underneath. It swings through a right angle in the time it takes to read this sentence twice.</p>`),
];

function padHand(K, panels) {
  const out = [], paint = panels?.paint?.find((q) => /deck/.test(q.in)), cx = 632, cy = 236, k = 150 / RING.deck.padRadius;
  if (paint) out.push(`<svg x="${cx - 150}" y="${cy - 150}" width="300" height="300" viewBox="0 0 ${paint.h} ${paint.h}" data-over="pad" data-tiny="1">${ink(paint)}</svg>`);
  // the craft over it, to scale: the gear's three feet and the wing's span
  const P = (x, z) => [cx + z * k, cy - x * k];
  out.push(...[[10, 0], [-3, -3.5], [-3, 3.5]].map(([x, z]) => ringAt(...P(x, z), 2.6, { w: 1.1, c: C.path })), stroke(line([P(10, 0), P(-3, -3.5), P(-3, 3.5)], true), { w: 0.4, c: C.path, dash: '3 2' }));
  out.push(leader([P(-3, 3.5), [cx + 118, cy + 62], [cx + 158, cy + 62]], 'your three legs', { size: 9.4, r: 0.1 }), leader([[cx + K.deck.TOL_OFF_M * k * 0.72, cy - K.deck.TOL_OFF_M * k * 0.7], [cx + 122, cy - 96], [cx + 158, cy - 96]], 'inside this', { size: 9.4, sub: 'a good landing' }));
  // the limits of the touch: good, and too much
  const rows = [['sinking', K.deck.TOL_SINK, K.deck.CRASH_SINK, 'm/s'], ['sliding', K.deck.TOL_DRIFT, K.deck.CRASH_DRIFT, 'm/s'], ['tilted', K.deck.TOL_TILT_DEG, K.deck.CRASH_TILT_DEG, '°']];
  rows.forEach(([name, good, bad, u], i) => { const x = 484 + i * 116, y = 446, w = 96, s = w / (bad * 1.18); out.push(stroke(line([[x, y], [x + w, y]]), { w: 0.4, c: C.soft }), stroke(line([[x, y], [x + good * s, y]]), { w: 3.4, c: C.go, cap: 'butt' }), stroke(line([[x + bad * s, y], [x + w, y]]), { w: 3.4, c: C.alarm, cap: 'butt' }), text(x, y - 9, name, { size: 9.8, c: C.ink }), text(x + good * s, y + 13, `${good}`, { size: 8.4, face: 'mono', anchor: 'middle' }), text(x + bad * s, y + 13, `${bad}${u === '°' ? u : ` ${u}`}`, { size: 8.4, face: 'mono', anchor: 'middle' })); });
  out.push(text(484, 480, 'Green is a good landing. Red folds a leg.', { size: 9.4 }));
  return out;
}
