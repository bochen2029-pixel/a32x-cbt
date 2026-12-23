// part-ring.mjs: the Ring, and how to arrive at it. Hub to floor; its size against the field you left; the last
// twenty-five kilometres; the catch; docking by hand; the flight deck; one landing seen from the stars and from the
// floor; taking up the deck's speed; onto the pad by hand. MIT.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { art, clock, key, metres, number, say, see, state, steps, table, thousands, words } from './book.mjs';
import { thin } from './chart.mjs';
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
import { chart } from './country.mjs';
import { cuts, heights, shadow } from './model.mjs';
import { person } from './people.mjs';
import { RING, band, onWheel, wheel } from './ring-art.mjs';

const D = Math.PI / 180, LINE0 = 0.91 * 576;
const over = (t, c = '#0a0f16') => t.replace(/<text/g, `<text stroke="${c}" stroke-width="3" stroke-opacity="0.75" paint-order="stroke" stroke-linejoin="round"`);   // letters that keep what is behind them off

export default function ring(book, { F, E, K, panels, open = false, model, land }) {
  book.part('The Ring');
  const gAt = (r) => (K.spin ** 2 * r) / K.G0, period = (2 * Math.PI) / K.spin, floorV = K.spin * K.floor;
  const FLOOR = { ring: K.floor, span: RING.deck.arc };
  book.page({ id: 'ring', title: 'The Ring', plate: 'ring', at: 'left:46pt;top:40pt', where: { h: 500000 }, now: state(E.end), alt: 'The Ring from three kilometres off its hub, the land inside its rim, the craft in front of it',
    body: words(50, 104, 262, `<p>A wheel ten kilometres across, turning once every ${Math.round(period)} seconds, with a country round the inside of its rim. Down there you weigh what you weigh at home. At its hub you weigh nothing, and that is where the door is.</p>`) });

  // ---- hub to floor: the lower half of the wheel, from the axis at the top of the page to the floor at the line, a point ten metres
  const HALF = { ring: K.floor, span: 8640, deep: true };
  book.page({ id: 'hubfloor', title: 'Hub to floor', at: 'left:96pt;top:226pt', where: HALF, strip: 'level', now: undefined, draw: art(hubToFloor(K, model, land, open), 'The lower half of the Ring from its axis to its floor, to scale, with what you weigh on the way down a spoke'), body: [
    words(98, 274, 236, `<p>Nothing pulls you down here. The floor is on its way round and keeps running into you, and what you feel is the push. The nearer the hub, the less there is to feel.</p><p>The hairs on the line are houses. The speck is you.</p>`),
  ] });

  // ---- its air, in the open Ring
  if (open && F.ringAir) book.page({ id: 'air', title: 'A sea of air, fifty metres deep', where: { ring: K.floor, span: 864 / 5.2 }, strip: 'level', now: undefined, draw: art(airSection(F.ringAir, model, land), 'The air on the Ring’s floor cut through, to scale, with the craft hovering in it'), body: [
    words(44, 92, 372, `<p>There is no roof. The air lies on the floor as water lies in a tray, and you fly in through the top of it. At fifty metres there is none. At thirty it is as thick as at the seaside.</p>`),
    words(448, 92, 372, `<p>The first thirty metres hold themselves down: the spin does it, as it does for you. The rest is held by something we made up, a field that pushes on air and on nothing else. It is the second impossible thing in this book, and the last.</p>`),
  ] });

  // ---- how big
  book.page({ id: 'howbig', title: 'How big it is', where: { h: 0, dark: true }, light: 0, bare: true, strip: 'level', now: undefined, draw: art(howBig(K), 'The Ring laid over the airfield it left, to one scale, with its runways and terminals'), body: [
    words(44, 92, 214, `<p>Laid flat on the airfield you left, it goes round all seven runways, the five terminals and the road between them, and has room.</p>
      <p>The bright line is 17C, four kilometres of it. The craft, on its end, is thirty-four metres long.</p>
      <p>Walk round the floor at a walking pace and it takes six hours and a quarter.</p>`),
  ] });
  if (Math.abs((2 * Math.PI * K.floor) / 1.4 / 3600 - 6.25) > 0.05) throw new Error('six hours and a quarter is another pace, or another floor');

  // ---- the last 25 km
  book.page({ id: 'rendezvous', title: 'The last twenty-five kilometres', where: { h: 500000 }, now: state(F.loop.docking[Math.floor(F.loop.docking.length / 3)]), draw: art(rendezvous(F, E, K), 'The approach, seen from the Ring'), body: rendezvousWords(F, E, K) });

  // ---- the port, and the other way in
  book.page({ id: 'port', title: 'Two doors', plate: 'hub', at: 'left:46pt;top:40pt', where: { h: 500000 }, now: state(E.caught), alt: 'At the hold point, the hub’s port dead ahead',
    body: words(50, 104, 210, `<p>You are ${K.standoff} metres off the hub, on the axis. The wheel does not come at you or go past you. It turns.</p>
      <p>${key('P')} is the door in front of you: dock, and walk. ${key('C')} is the one you cannot see from here, five kilometres out along a spoke: land on the deck, and stay with the craft.</p>`) });

  // ---- the catch, life size
  book.page({ id: 'catch', title: 'This page is life size', at: 'left:246pt;top:40pt', where: { h: 0, dark: true }, light: 0, bare: true, strip: 'level', now: undefined, draw: art(lifeSize(K, model), 'What the latches will take, at the size it is: the port’s middle at the left edge of the page, the limit at the right'), body: [
    words(248, 92, 330, `<p>Printed twelve inches wide. The middle of the port is at the left edge, and the furthest off it you may be is at the right. The white curve is the ball on the end of your probe.</p>`),
    words(248, 446, 420, `<p>All six at the first touch, or you are not caught. Miss, and the probe bounces and you try again. Come in at three metres a second and there is nothing to try again with.</p>`),
  ] });

  // ---- docking by hand
  if (panels?.reticle) book.page({ id: 'dockhand', title: 'Docking, by hand', where: { h: 500000 }, now: state(E.caught), draw: art(reticle(panels.reticle), 'The docking reticle, enlarged and named'), body: [
    steps(44, 100, 252, [
      `${key('T')} The crew flies you to the hold point. ${key('Space')} when it says it is holding.`,
      `${key('5')} Hold on the port. The craft lines itself up and turns with it, and your hands have only to move it.`,
      `${key('V')} until you are in the cockpit. This is what you see.`,
      `${key('I')} Two seconds of it and you are closing at a metre a second. Leave it at that. It is five minutes to the port, and you will want them.`,
      `${key('J')} ${key('L')} ${key('U')} ${key('M')} Bring the blue cross to the middle, then stop it there: every push you give has to be taken off again.`,
      `${key('K')} At twenty metres, slow down: a tenth of a metre a second at the face. Nothing seems to happen for a long time, and then you are home.`,
    ]),
    words(610, 404, 210, `<p>Green is inside what the latches take. Amber is outside. When everything is green, keep your hands still.</p>`),
  ] });

  book.page({ id: 'caught', title: 'Caught', plate: 'docked', at: 'left:46pt;top:40pt', quietly: true, where: { h: 500000 }, now: state(E.docked), alt: 'The craft docked at the hub of the Ring, turning with it',
    body: words(50, 104, 246, `<p>The latches take the head of the probe and draw you in over ${say(K.dock.DRAW_S)} seconds. You are part of the wheel now. ${key('Enter')} goes aboard; ${key('P')} lets go.</p>`) });

  // ---- the deck, a point two metres
  book.page({ id: 'deck', title: 'The flight deck', at: 'left:86pt;top:92pt', where: { h: 0, dark: true }, light: 0, bare: Boolean(open && land), strip: 'level', now: undefined, draw: art(open && land ? deckMap(K, model, land) : deckPlan(K, panels, open), 'The flight deck in plan, to scale, and the land at both its ends'), body: open && land ? [
    words(88, 140, 330, `<p>A kilometre and a half of the Ring’s own floor, kept clear. Three pads down the middle, and room for forty-three of you nose to tail.</p>`),
    words(88, 372, 330, `<p>It is flat in this drawing only. Stand on pad 2 and it rises ahead of you and behind, and goes on rising until it is overhead.</p>`),
  ] : deckWords(K, open) });
  if (Math.floor(RING.deck.arc / 34.3) !== 43) throw new Error('forty-three of you no longer fit on the deck');

  // ---- one landing, twice
  book.page({ id: 'twice', title: 'One landing, seen twice', where: FLOOR, now: [clock(E.gate.t), `${E.gate.deck.height.toFixed(1)} m up`, `${E.gate.deck.apparentG.toFixed(2)} g`], draw: art(twice(F, E, K, open), 'The same landing on the deck, from the stars and from the floor'), body: [
    words(44, 92, 340, `<p><b>From the stars.</b> A nudge outward, a long straight line with nothing pushing, and a burn at the end that bends the path into the wheel’s own.</p>`),
    words(446, 92, 374, `<p><b>From the floor.</b> The same seconds. The craft falls out of the hub in a widening spiral, always backwards and always faster, and is caught by its own drive at the last moment.</p>`),
  ] });

  book.page({ id: 'slam', title: open ? 'Down between the walls' : 'Down through the gap', plate: 'deck', at: 'left:46pt;top:40pt', where: FLOOR, now: [clock(F.deck.landing.find((m) => m.deck.height < 330 && m.deck.phase >= 4).t), '330 m up', `${F.deck.landing.find((m) => m.deck.height < 330 && m.deck.phase >= 4).deck.apparentG.toFixed(2)} g`], alt: 'The craft above the flight deck in its final burn' });

  // ---- taking up the speed: the last burn along the floor it is flown over
  book.page({ id: 'speed', title: 'Twenty seconds of weight', at: 'left:350pt;top:40pt', where: { ring: K.floor, span: SLAM.span, deep: true }, strip: 'level', now: undefined, draw: art(slam(F, E, K, model), 'The final burn along the deck, to scale: the craft every four seconds, the speed it has still to lose, and what its crew weighs'), body: [
    words(352, 92, 300, `<p>Hanging among the stars you weigh nothing, and the deck goes by beneath you at ${Math.abs(E.final.deck.along).toFixed(0)} metres a second. To land is to take up its speed. As you do, you begin to weigh, though nothing has changed but how fast you are going.</p>`),
  ] });

  // ---- the other way down: the autoland
  if (F.autoland && open) {
    const A = E, used = A.alOut.prop - A.alDown.prop;
    book.page({ id: 'uphill', title: 'Down a hill that climbs', plate: 'approach', at: 'left:46pt;top:30pt;font-size:42pt', dim: [716, 396, 210, 92, 0.66], where: FLOOR, now: [clock(A.alFix.t), metres(A.alFix.al.height), `${A.alFix.al.pull.toFixed(2)} g`], alt: 'On the glide path into the open Ring, the gates ahead climbing with the floor',
      body: words(610, 350, 212, `<p>${key('Shift')} ${key('C')}, and she comes in as an airliner does: three degrees down, a gate every two hundred metres, the city going by on both sides. The pad is above you. It stays above you all the way down to it.</p>`) });
    book.page({ id: 'autoland', title: 'The gentle way', where: { ring: K.floor, span: HILL.span, deep: true }, strip: 'level', now: undefined, draw: art(hillPath(F, E, K, model), 'The autoland’s last three and a half kilometres along the floor, to scale, and the whole of it on the wheel'), body: [
      words(44, 92, 372, `<p>From the hub she falls out into the wheel, and is put on the path ${metres(A.alFix.al.toGo)} short of the pad, ${A.alFix.al.height.toFixed(0)} metres up at ${A.alFix.al.speed.toFixed(0)} metres a second. From there it is one steady slowing. The drive leans back a little and never more, and your weight comes on as the speed goes.</p>`),
      words(44, 176, 262, `<p><b>By hand.</b> ${key('Space')} takes her on the way in. ${key('W')} goes faster; let go and she slows by herself. ${key('=')} ${key('−')} set how fast you come down. Put the way you are going in the magenta ring, and go through the gates.</p><p>${key('Shift')} ${key('C')} again takes another pad, or on the last of it breaks off and hovers.</p>`),
    ] });
    if (Math.abs(used - 1405) > 60 || A.alDown.deck.tdSink > 0.3) throw new Error('the autoland is no longer the one the words describe');
  }

  // ---- the deck's display, as you find it and as you want it
  if (panels?.hover) book.page({ id: 'dials', title: 'Over the pad', where: { ring: K.floor, span: 864 / 5.2 }, strip: 'level', now: undefined, draw: art(overPad(panels, K, model), 'The deck’s display over a pad twice: as it is found, and as it should be'), body: [
    words(44, 92, 372, `<p>The dial in the middle is the deck from above, your nose up the page. A magenta ring says where your speed ought to point, and a blue line where it does. Put the end of the line in the ring and the pad comes to you.</p>`),
    words(448, 92, 372, `<p>At the right is your height, and beside it how fast that is changing: the blue bar yours, the magenta what it asks. The bars at the left are for the long way in. Over the pad you will not need them.</p>`),
  ] });

  // ---- by hand
  book.page({ id: 'deckhand', title: 'Onto the pad, by hand', where: { h: 0, dark: true }, light: 0, bare: true, strip: 'level', now: undefined, draw: art(padHand(K, panels, model), 'Pad 2 from above with the craft on it, to scale'), body: [
    steps(44, 100, 282, [
      `${key('C')} The crew takes you out, across and down. Let it. ${key('Space')} when it says DESCENDING, and you have her, holding still over the deck.`,
      `${key('W')} ${key('A')} ${key('S')} ${key('D')} The stick is now a speed over the deck, ten metres a second at its stops. Let go and she stops where she is.`,
      `${key('=')} ${key('−')} The throttle is up and down. Its middle holds your height.`,
      `${key('X')} Over the pad, shut the throttle. She sinks, and eases herself onto the legs. The gear is down already: the crew put it down.`,
    ]),
    words(44, 370, 282, `<p><b>A good landing</b> sinks at under ${K.deck.TOL_SINK} metres a second, slides at under ${K.deck.TOL_DRIFT} and leans under ${say(K.deck.TOL_TILT_DEG)} degrees. At ${say(K.deck.CRASH_SINK)}, ${say(K.deck.CRASH_DRIFT)} or ${say(K.deck.CRASH_TILT_DEG)} a leg folds.</p>
      <p><b>Off again.</b> Open the throttle, or press ${key('7')}: the crew goes up and out and stops at the hold point ${(E.held.t - E.lift.t).toFixed(0)} seconds later, ${(E.lift.prop - E.held.prop).toFixed(0)} kg lighter. From there ${key('R')} takes you home.</p>`),
  ] });
  book.page({ id: 'down', title: 'Down', plate: 'pad', at: 'left:46pt;top:40pt', quietly: true, where: FLOOR, now: [clock(E.pad.t), 'on the pad', '1.00 g'], alt: 'The craft standing on its pad on the flight deck, the floor rising ahead of it with a river on it',
    body: words(50, 104, 262, `<p>The crew put her down at ${E.pad.deck.tdSink.toFixed(2)} metres a second, ${E.pad.deck.tdOff < 1 ? 'less than a metre' : `${E.pad.deck.tdOff.toFixed(1)} metres`} from the middle of the pad. That is not a wall ahead of her. It is the floor, on its way overhead.</p>`) });
}

// ---- the drawings -----------------------------------------------------------------------------------------
// The lower half of the wheel. The page is 8,640 metres of it, a point ten metres, the axis 5,000 metres over the line.
function hubToFloor(K, model, land, open) {
  const out = [], k = 0.1, cx = 432, cy = LINE0 - K.floor * k, P = (r, a) => [cx + r * k * Math.sin(a), cy + r * k * Math.cos(a)], G = (r) => (K.spin ** 2 * r) / K.G0, half = 1.047;
  // everything here hangs from the axis: an angle is from straight down, spinward to the right
  const ring9 = (r, w, o, c = C.ink, dash) => { const p = []; for (let a = -half; a <= half + 1e-9; a += 0.02) p.push(P(r, a)); return stroke(line(p), { w, c, o, dash }); };
  // the band: walls, the land on the floor, and what is built on it, each as tall as it is
  const wall = []; for (let a = -half; a <= half + 1e-9; a += 0.02) wall.push(P(RING.rim, a)); for (let a = half; a >= -half - 1e-9; a -= 0.02) wall.push(P(K.floor, a));
  out.push(fill(line(wall, true), { c: C.ring, o: 0.07 }), ring9(RING.rim, 0.7, 0.8)); if (!open) out.push(ring9(RING.roof, 0.5, 0.6, C.ink, '4 3'));
  // weight, as rings: every quarter of a g
  for (const q of [0.25, 0.5, 0.75]) out.push(ring9((q * K.G0) / K.spin ** 2, 0.5, 0.3, C.path, '2 5'));
  // spokes, with the lattice of their trusses and the lifts in them
  const spoke = (a, w = 1) => { const h = (RING.spoke / 2) * k, e = [Math.cos(a), -Math.sin(a)], S = (r, s) => { const p = P(r, a); return [p[0] + e[0] * s * h, p[1] + e[1] * s * h]; }, z = []; for (let r = RING.collar.r, j = 0; r < RING.yoke.r0; r += 100, j++) z.push(S(r, j % 2 ? 1 : -1)); return stroke(line([S(RING.collar.r, -1), S(RING.yoke.r0, -1)]) + line([S(RING.collar.r, 1), S(RING.yoke.r0, 1)]), { w: 0.7 * w }) + stroke(line(z), { w: 0.35 * w, o: 0.7 }) + stroke(line([P(RING.yoke.r0, a), P(K.floor, a)]), { w: 0.5, o: 0.7 }); };
  const TURN = (2 * Math.PI) / RING.spokes; for (const i of [-1, 0, 1]) out.push(spoke(i * TURN, i ? 0.8 : 1));
  // the hub, its lower half, at the top of the page
  out.push(el('circle', { cx, cy, r: RING.hub * k, fill: '#0c1420', stroke: C.ink, 'stroke-width': 1 }), el('circle', { cx, cy, r: 3, fill: C.ink }));
  // the houses and the craft, on the line: the spoke straight down is number 2 (the core's 1), the deck half a sixth round from it
  const deckAt = RING.deck.angle * D - TURN; if (land) { const h9 = []; for (const h of land.L.houses) { let a = h.s / K.floor - TURN; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) > half) continue; const [x, y] = P(K.floor, a), u = [-Math.sin(a), -Math.cos(a)], t = (h.h + h.ridge) * k; h9.push(line([[x, y], [x + u[0] * t, y + u[1] * t]])); } out.push(stroke(h9.join(''), { w: Math.max(0.5, 12 * k * 0.6), c: '#ffd9a0', cap: 'butt', o: 0.95 })); }
  const pad = P(K.floor - 9, deckAt); out.push(spark(pad[0], pad[1], { r: 1.5, c: '#fff', reach: 7 }), stroke(line([[pad[0] + 4, pad[1] - 8], [pad[0] + 22, pad[1] - 46]]), { w: 0.5, c: C.soft }), text(pad[0] + 26, pad[1] - 50, 'the flight deck, and you', { size: 11, c: '#fff' }));
  // the weights on the way down
  const mark = (r, name, sub) => { const y = cy + r * k, w = G(r), x = cx + 28; out.push(stroke(line([[cx + 9, y], [x - 4, y]]), { w: 0.6, c: C.ink }), text(x, y + 5, `${w.toFixed(2)} g`, { size: 15, face: 'mono', c: '#fff' }), text(x + 62, y + 5, name, { size: 11, c: C.ink }), sub ? text(x + 62, y + 18, sub, { size: 10.2 }) : ''); };
  mark(K.walk.LOBBY_M, 'the lobby, inside the hub'); mark((0.25 * K.G0) / K.spin ** 2, ''); mark((0.5 * K.G0) / K.spin ** 2, 'half of you, half way'); mark((0.75 * K.G0) / K.spin ** 2, '');
  out.push(text(cx + 28, LINE0 - 46, `${G(K.floor).toFixed(2)} g`, { size: 27, face: 'title', c: '#fff' }), text(cx + 28, LINE0 - 30, `the floor, going by at ${(K.spin * K.floor).toFixed(1)} metres a second`, { size: 11, c: C.ink }));
  // which way it goes, and how far in ten seconds
  const t10 = K.spin * 10, a0 = 0.62, arrow = []; for (let i = 0; i <= 20; i++) arrow.push(P(K.floor - 640, a0 + (t10 * i) / 20)); const e = arrow[20], w9 = arrow[18], L9 = Math.hypot(e[0] - w9[0], e[1] - w9[1]), u9 = [(e[0] - w9[0]) / L9, (e[1] - w9[1]) / L9];
  out.push(stroke(line(arrow), { w: 1.4, c: C.ring }), fill(line([[e[0] + u9[0] * 7, e[1] + u9[1] * 7], [e[0] - u9[1] * 4, e[1] + u9[0] * 4], [e[0] + u9[1] * 4, e[1] - u9[0] * 4]], true), { c: C.ring }), text(arrow[10][0] - 12, arrow[10][1] - 12, 'ten seconds', { size: 11, c: C.ink, anchor: 'end' }));
  out.push(dim([700, 60], [800, 60], '1 km', { size: 9.4 }), text(cx - 18, cy + 16, 'the axis', { size: 11, c: C.ink, anchor: 'end' }));
  return out;
}

// The Ring laid over the airfield it left, by night: its runways, terminals and aprons as they were surveyed, one scale for both.
function howBig(K) {
  const field = JSON.parse(readFileSync(KDFW, 'utf8')), out = [], cx = 566, cy = 276, k = 0.0432;
  const ends = field.runways.flatMap((r) => r.ends), la0 = ends.reduce((s, e, _, a) => s + e.lat / a.length, 0), lo0 = ends.reduce((s, e, _, a) => s + e.lon / a.length, 0), P = (la, lo) => [cx + (lo - lo0) * D * 6371000 * Math.cos(la0 * D) * k, cy - (la - la0) * D * 6371000 * k];
  out.push(el('rect', { x: 0, y: 0, width: PAGE.w, height: PAGE.h, fill: '#080c11' })); for (let i = -14; i <= 8; i++) out.push(stroke(line([[cx + i * 1000 * k, 0], [cx + i * 1000 * k, PAGE.h]]), { w: 0.3, c: '#7f93a6', o: 0.16 })); for (let i = -7; i <= 7; i++) out.push(stroke(line([[0, cy + i * 1000 * k], [PAGE.w, cy + i * 1000 * k]]), { w: 0.3, c: '#7f93a6', o: 0.16 }));
  out.push(wheel(cx, cy, k, { phase: -0.28, light: false, detail: false, open: true, o: 0.34 }), glow(arc(cx, cy, K.floor * k, 0, 2 * Math.PI), { w: 2.2, c: C.ring, reach: 16 }));
  for (const r of field.ramps) out.push(fill(line(r.outline.map(([la, lo]) => P(la, lo)), true), { c: '#2b3742' }));
  const sp = field.spine; if (sp) for (const d of [-0.9, 0.9]) out.push(stroke(line([P(sp.fromLat, sp.lon), P(sp.toLat, sp.lon)].map(([x, y]) => [x + d, y])), { w: 0.8, c: '#ffd09a', o: 0.9 }));
  for (const t of field.terminals) { const p = t.outline.map(([la, lo]) => P(la, lo)); out.push(fill(line(p, true), { c: '#ffe3bd' }), stroke(line(p, true), { w: 0.5, c: '#fff' })); }
  for (const r of field.runways) {
    const [a, b] = r.ends.map((e) => P(e.lat, e.lon)), mine = r.ends.some((e) => e.id === '17C');
    out.push(mine ? glow(line([a, b]), { w: 3, c: C.path, reach: 9 }) : stroke(line([a, b]), { w: 2.6, c: '#eef2f6', o: 0.94, cap: 'butt' }));
    const e = r.ends.find((q) => /^(17|18|13|31)/.test(q.id)), p = P(e.lat, e.lon), o = r.ends.find((q) => q !== e), q = P(o.lat, o.lon), L = Math.hypot(p[0] - q[0], p[1] - q[1]), u = [(p[0] - q[0]) / L, (p[1] - q[1]) / L], dx = /^(17R|18R)$/.test(e.id) ? -10 : /^(17C|18L)$/.test(e.id) ? 10 : 0;
    out.push(over(text(p[0] + u[0] * 11 + dx, p[1] + u[1] * 11 + 3.4, e.id, { size: 10, face: 'mono', c: mine ? '#fff' : C.ink, anchor: 'middle' })));
  }
  const s = ends.find((e) => e.id === '17C'), p = P(s.lat, s.lon); out.push(spark(p[0], p[1] + 1.4, { r: 1.2, c: '#fff', reach: 7 }));
  const T = field.terminals.find((t) => t.name === 'D') ?? field.terminals[0], tp = P(...T.outline.reduce((a, q) => [a[0] + q[0] / T.outline.length, a[1] + q[1] / T.outline.length], [0, 0])); out.push(stroke(line([[tp[0] - 6, tp[1]], [tp[0] - 34, tp[1] - 40]]), { w: 0.6, c: C.ink }), over(text(tp[0] - 38, tp[1] - 44, 'the terminals', { size: 11, c: '#fff', anchor: 'end' })));
  out.push(dim([cx - 5000 * k, cy + 238], [cx + 5000 * k, cy + 238], '10 km', { size: 10, c: C.ink }), text(820, 40, 'north up; the squares are a kilometre', { size: 10.4, anchor: 'end' }));
  return out;
}

// The air on the floor cut through, edge to edge, at one scale: its density as light, by the core's own function; a house, trees and
// people of the size they are there; and the craft over a pad, on its drive. The page's line is the floor.
function airSection(A, model, land) {
  const k = 5.2, line9 = lineOf({ ring: RING.floor, span: PAGE.w / k }), Y = (h, x = 432) => line9(x) - h * k, out = [], sig = (h) => A.reduce((a, b) => (Math.abs(b[0] - h) < Math.abs(a[0] - h) ? b : a))[3], ground = (h) => { const p = []; for (let x = -16; x <= PAGE.w + 16; x += 16) p.push([x, Y(h, x)]); return p; };
  const stops = []; for (let h = 50; h >= 0; h -= 1.25) stops.push([(50 - h) / 50, '#6fa8e0', 0.46 * sig(h)]);
  out.push(`<defs>${linear('sea', [0, Y(50)], [0, Y(0)], stops)}</defs>`, fill(line([...ground(50.6), ...ground(0).reverse()], true), { c: 'url(#sea)' }));
  for (const h of [30, 50]) out.push(stroke(line(ground(h)), { w: 0.6, c: C.ink, dash: '6 4', o: 0.8 }));
  out.push(text(44, Y(50) - 8, 'nothing', { size: 11.6, c: '#fff' }), text(44, Y(50) + 17, 'thinning, and held down', { size: 11.6, c: '#fff' }), text(44, Y(30) + 17, 'ordinary air', { size: 11.6, c: '#fff' }));
  for (const h of [50, 45, 40, 35, 30, 20, 10]) out.push(over(text(820, Y(h, 820) + 4, `${h} m`, { size: 9.8, face: 'mono', c: C.ink, anchor: 'end' }), '#101c2a'), over(text(776, Y(h, 820) + 4, h === 50 ? 'none' : `${(sig(h) * 100).toFixed(sig(h) > 0.99 ? 1 : 0)} %`, { size: 9.8, face: 'mono', c: '#fff', anchor: 'end' }), '#101c2a'));
  // a street of the town: three houses the size of three that are there, trees, and somebody
  const tall = land ? [...land.L.houses].filter((h) => h.roof === 1).sort((a, b) => b.h + b.ridge - a.h - a.ridge) : [], house = (h, x) => { const w = (h.w * k) / 2, y = (q) => Y(q, x); out.push(fill(line([[x - w, y(0)], [x - w, y(h.h)], [x, y(h.h + h.ridge)], [x + w, y(h.h)], [x + w, y(0)]], true), { c: '#0b121b' }), stroke(line([[x - w, y(0)], [x - w, y(h.h)], [x, y(h.h + h.ridge)], [x + w, y(h.h)], [x + w, y(0)]]), { w: 1.1 })); const n9 = Math.max(2, Math.round((2 * w) / 21)); for (let s = 0; s * 3.05 + 2.5 < h.h; s++) for (let i = 0; i < n9; i++) if ((s * 7 + i * 5 + Math.round(x)) % 4) out.push(el('rect', { x: x - w + ((i + 0.5) * 2 * w) / n9 - 3.6, y: y(s * 3.05 + 2.5), width: 7.2, height: 1.5 * k, fill: C.ring, 'fill-opacity': 0.9 })); };
  if (tall.length) { house(tall[0], 118); house(tall[Math.floor(tall.length * 0.5)], 194); house(tall[Math.floor(tall.length * 0.8)], 322); }
  const tree = (x, h, w) => { out.push(stroke(line([[x, Y(0, x)], [x, Y(h * 0.5, x)]]), { w: 1.8 }), el('ellipse', { cx: x, cy: Y(h * 0.62, x), rx: (w * k) / 2, ry: h * 0.38 * k, fill: '#0e1c15', stroke: '#9fd6a8', 'stroke-width': 1 })); };
  tree(62, 11, 8); tree(248, 13, 9); tree(374, 9, 6.6);
  out.push(person(281, Y(0, 281), 1.75 * k, { pose: 'walk' }), person(294, Y(0, 294), 1.68 * k, {}), text(286, Y(0) - 17, 'you', { size: 11, c: '#fff', anchor: 'middle' }));
  if (model) {
    const x = 560, y = Y(20, x), r = drawn(model.stand({ gear: 1, probe: 0, swivel: Math.PI / 2, jet: 1 }), VIEWS.side, { k, at: [x, y], res: 6, curves: cuts(model.S, [1, 2, 3.5, 5.5, 7.5]) }), m = model.S.mouth(1, { swivel: Math.PI / 2 }), [mx, my] = r.P(m.p), jet = (a, b, w0, w1, o) => fill(line([[a - w0, b], [a + w0, b], [a + w1, Y(0, a)], [a - w1, Y(0, a)]], true), { c: '#bfe0ff', o });
    out.push(jet(mx, my, 5, 13, 0.18), jet(mx, my, 3.4, 7, 0.32), jet(mx, my, 1.4, 2.4, 0.85)); const [lx, ly] = r.P([6.5, -1, 0]); out.push(jet(lx, ly, 2, 5.6, 0.2), jet(lx, ly, 1, 1.6, 0.6));
    out.push(lay(r, { w: 1.05 }), stroke(line([[x - 130, Y(0, x) - 0.6], [x + 130, Y(0, x) - 0.6]]), { w: 3, c: '#fff', cap: 'butt' }), dim([x + 112, y], [x + 112, Y(0, x)], '20 m', { size: 10, along: false, side: -1, c: '#fff' }));
  }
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
  out.push(stroke(line([[60, y1], [820, y1]]), { w: 0.35, c: C.soft, o: 0.6 }), text(330, y1 - 7, 'the way all of it is going, at seven and a half kilometres a second', { size: 10.4 }), stroke(line([[690, y1 + 128], [690, y1 + 160]]), { w: 0.9, c: C.ink }), fill(line([[690, y1 + 168], [686, y1 + 158], [694, y1 + 158]], true), { c: C.ink }), text(700, y1 + 150, 'the Earth, 500 km', { size: 10.4, c: C.ink }));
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
  // among the stars it is nearly a straight line: how far off one
  const near9 = L.filter((m) => m.t <= hold.t && m.ringRange > 1500), d = near9.map((m) => sub(eci(m), placeEci([m.ringE, m.ringN, m.ringU], m.t))), ab = sub(d[d.length - 1], d[0]), n9 = length(ab), off = Math.max(...d.map((q) => { const p = sub(q, d[0]), t = dot3(p, ab) / n9 / n9; return length(sub(p, ab.map((v) => v * t))); }));
  if (off / n9 > 0.04) throw new Error(`the approach is ${(off / n9 * 100).toFixed(1)} % off straight among the stars, and the words say nearly straight`);
  return [
    words(44, 92, 372, `<p>${key('T')} takes you to the hold point, ${key('P')} all the way in. The crew works up to ${top.toFixed(0)} metres a second on the small thrusters, holds that, and spends the last ${say((hold.t - slow.t) / 60)} minutes slowing down.</p>`),
    words(448, 92, 372, `<p>Among the stars this is nearly a straight line. It bows here because the drawing turns with the Ring, once round the Earth in an orbit. By hand, point at the Ring and burn and you will not go to it (${see('map')}): go gently, and keep correcting.</p>`),
  ];
};

// What the latches take, at the size it is, on a page twelve inches wide: the port's middle at the left edge. Speeds are drawn as how far
// they carry you in one second, angles as they are.
function lifeSize(K, model) {
  const T = K.dock, m = 72 / 0.0254, out = [], x0 = (PAGE.w - T.TOL_OFFSET_M * m) / 2, y0 = 300, X = (cm) => x0 + (cm / 100) * m, base = LINE0, head = (x, y, a, c, s = 9) => fill(line([[x, y], [x - Math.cos(a) * s - Math.sin(a) * s * 0.42, y - Math.sin(a) * s + Math.cos(a) * s * 0.42], [x - Math.cos(a) * s + Math.sin(a) * s * 0.42, y - Math.sin(a) * s - Math.cos(a) * s * 0.42]], true), { c });
  const R = T.TOL_OFFSET_M * m, ball = Number(cite('0.15', '{{OC_DOCK_PROBE_M, 0, 0}, 0.15, OC_DOCK_PART_PROBE}', 'core/dock.cpp')) * m;
  if (Math.abs(R - 850.4) > 0.5) throw new Error('thirty centimetres is no longer the width of the page');
  out.push(el('rect', { x: 0, y: 0, width: PAGE.w, height: PAGE.h, fill: '#070b10' }), el('circle', { cx: x0, cy: y0, r: R, fill: C.go, 'fill-opacity': 0.045 }), glow(arc(x0, y0, R, 0.9, 2.24), { w: 2, c: C.go, reach: 11 }));
  // the ball on the end of the probe, a little off the middle, as you would see it over the port
  const bx = X(11.5), by = 330; out.push(el('circle', { cx: bx, cy: by, r: ball, fill: '#dfe9f2', 'fill-opacity': 0.05, stroke: '#fff', 'stroke-width': 1.8 }));
  // the axis, and three degrees either side of it
  const w3 = Math.tan(T.TOL_ANGLE_DEG * D) * (PAGE.w - x0); out.push(fill(line([[x0, y0], [PAGE.w, y0 - w3], [PAGE.w, y0 + w3]], true), { c: C.go, o: 0.13 }), stroke(line([[x0, y0], [PAGE.w, y0 - w3]]) + line([[x0, y0], [PAGE.w, y0 + w3]]), { w: 0.9, c: C.go }), stroke(line([[x0, y0], [PAGE.w, y0]]), { w: 0.6, c: C.soft, dash: '8 4 2 4' }), dot(x0, y0, 4, '#fff'));
  out.push(text(506, y0 - 8, `your nose, within ${say(T.TOL_ANGLE_DEG)} degrees of this`, { size: 12, c: '#fff' }));
  // two degrees of roll: the port's key straight up, and how far out of step yours may be
  const h = y0 - 24, w2 = Math.tan(T.TOL_ROLL_DEG * D) * h; out.push(fill(line([[x0, y0], [x0 - w2, 24], [x0 + w2, 24]], true), { c: C.go, o: 0.16 }), stroke(line([[x0, y0], [x0 + w2, 24]]), { w: 0.9, c: C.go }), stroke(line([[x0, y0], [x0, 24]]), { w: 2, c: '#ff7a1a' }), text(x0 + w2 + 9, 54, 'the port’s key; yours,', { size: 12, c: '#fff' }), text(x0 + w2 + 9, 69, `within ${say(T.TOL_ROLL_DEG)} degrees of it`, { size: 12, c: '#fff' }));
  // closing: how far in one second
  const yc = 214, a9 = X(T.V_MIN * 100), b9 = X(T.V_MAX * 100); out.push(glow(line([[a9, yc], [b9 - 8, yc]]), { w: 2.6, c: C.go, reach: 7 }), head(b9, yc, 0, C.go, 12), stroke(line([[a9, yc - 9], [a9, yc + 9]]), { w: 1.6, c: C.go }), text(a9 + 8, yc - 11, 'closing, in one second: no less than this', { size: 12, c: '#fff' }), text(b9 - 14, yc - 11, 'and no more than this', { size: 12, c: '#fff', anchor: 'end' }));
  // sliding: how far in one second
  const xs = 176, ys = 226, ye = ys + T.TOL_SLIDE * m; out.push(glow(line([[xs, ys], [xs, ye - 8]]), { w: 2.6, c: C.go, reach: 7 }), head(xs, ye, Math.PI / 2, C.go, 12), ...['sliding,', 'in one second:', 'no more', 'than this'].map((t, i) => text(xs - 12, 392 + i * 15, t, { size: 12, c: '#fff', anchor: 'end' })));
  // the port's own turn in one second, at the limit's edge, and how little you may differ from it
  const turn = K.spin, rate = T.TOL_ROLL_RATE_DPS * D, P = (a, r = R) => [x0 + r * Math.cos(a), y0 + r * Math.sin(a)], q = []; for (let i = 0; i <= 12; i++) q.push(P(0.09 + (turn * i) / 12, R - 16)); out.push(stroke(line(q), { w: 2, c: '#ff7a1a' }), head(...P(0.09 + turn + 0.008, R - 16), Math.PI / 2 + 0.12, '#ff7a1a', 9)); const e = []; for (let i = 0; i <= 6; i++) e.push(P(0.09 + turn + 0.008 + (rate * i) / 6, R - 16)); out.push(stroke(line(e), { w: 6, c: C.go, cap: 'butt' }));
  out.push(...['the port turns this far', 'in one second, and you', 'with it, to within the', 'green'].map((t, i) => text(806, 390 + i * 15, t, { size: 12, c: '#fff', anchor: 'end' })), stroke(line([[812, 386], [P(0.09 + turn * 0.5, R - 16)[0] - 5, P(0.09 + turn * 0.5, R - 16)[1]]]), { w: 0.5, c: C.soft }));
  // the rule, on the line
  for (let mm = 0; mm <= 300; mm += 1) { const x = X(mm / 10); out.push(stroke(line([[x, base], [x, base + (mm % 10 ? mm % 5 ? 3.5 : 6 : 10)]]), { w: 0.45, c: C.ink, o: mm % 10 ? 0.7 : 1 })); if (mm % 50 === 0) out.push(text(Math.min(PAGE.w - 16, Math.max(16, x)), base + 23, mm ? `${mm / 10} cm` : '0', { size: 10, face: 'mono', c: C.ink, anchor: mm === 0 ? 'start' : mm === 300 ? 'end' : 'middle' })); }
  out.push(glow(line([[0, base], [PAGE.w, base]]), { w: 0.9, c: '#6fb2ff', reach: 7 }));
  return out;
}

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
  L(P(cx + soft(0.3, 1) * 0.72, cy + soft(0.3, 1) * 0.7), [[640, 300], [662, 300]], 'your margin', 'inside it, the latches take you');
  L(P(cx + soft(d.yaw, 5) + 6, cy - soft(d.pitch, 5) - 5), [[640, 128], [662, 128]], 'the way the port faces', 'on your cross when you are square to it');
  return out;
}

// The flight deck from above, a point two metres, out to the walls, with the land that begins at either end of it.
function deckMap(K, model, land) {
  const k = 0.5, x0 = 432, y0 = LINE0 - RING.width * k * 0.47, X = (s) => x0 + s * k, Y = (c) => y0 + c * k, half = RING.deck.arc / 2, out = [], mid = land.G.DECK_S;
  out.push(el('rect', { x: 0, y: 0, width: PAGE.w, height: PAGE.h, fill: '#0a0f14' }), chart(land, (s, c) => [X(s - mid), Y(c)], { s0: mid - x0 / k - 20, s1: mid + (PAGE.w - x0) / k + 20, k }));
  const light = `<defs>${linear('deck9', [X(-half), 0], [X(half), 0], [[0, '#8fb6d8', 0.1], [0.5, '#8fb6d8', 0.03], [1, '#8fb6d8', 0.1]])}</defs>`; out.push(light, el('rect', { x: X(-half), y: Y(-470), width: RING.deck.arc * k, height: 940 * k, fill: 'url(#deck9)' }));
  const pads = Array.from({ length: RING.deck.pads }, (_, i) => (i - (RING.deck.pads - 1) / 2) * RING.deck.padSpacing), dash = [], edge = [];
  for (let s = -half + 15; s < half - 10; s += 30) if (!pads.some((p) => Math.abs(s - p) < RING.deck.padRadius + 8)) dash.push(line([[X(s - 7), Y(0)], [X(s + 7), Y(0)]])); for (const c of [-RING.width / 2 + 60, RING.width / 2 - 60]) for (let s = -half + 10; s < half - 5; s += 20) edge.push(line([[X(s - 9), Y(c)], [X(s + 9), Y(c)]]));
  out.push(stroke(dash.join(''), { w: 1.5, c: '#fff', cap: 'butt', o: 0.95 }), stroke(edge.join(''), { w: 0.8, c: C.ink, cap: 'butt', o: 0.5 }));
  for (let i = 0; i < 14; i++) { const s = half - 30 - i * 25; if (s < pads[pads.length - 1] + RING.deck.padRadius + 20) break; out.push(spark(X(s), Y(0) - 6, { r: 1.1, c: '#fff1c2', reach: 4 })); }
  pads.forEach((s, i) => out.push(ringAt(X(s), Y(0), RING.deck.padRadius * k, { w: 1.6, c: '#fff', bg: '#1a2027' }), ringAt(X(s), Y(0), K.deck.TOL_OFF_M * k, { w: 1, c: C.symbol }), text(X(s), Y(0) - RING.deck.padRadius * k - 8, String(i + 1), { size: 16, face: 'mono', c: C.symbol, anchor: 'middle' })));
  const sh = shadow(model, 'craft-deck', { view: VIEWS.above, state: { gear: 1, probe: 0 } }); out.push(`<defs>${sh.shape}</defs>`, sh.at(X(pads[1]) + 1, Y(0), k * 1.0, 0, { c: '#fff' }));
  const L = (p, q, label, anchor = 'start') => out.push(stroke(line([p, q]), { w: 0.6, c: C.ink }), dot(...p, 1.7, C.ink), text(q[0] + (anchor === 'start' ? 6 : -6), q[1] + 3.8, label, { size: 11.6, c: '#fff', anchor }));
  L([X(8), Y(-10)], [X(70), Y(-92)], 'you, to scale'); L([X(half - 130), Y(0) - 6], [X(half - 180), Y(112)], 'lights that run toward the pads', 'end');
  out.push(dim([X(pads[0]), Y(0) + 30], [X(pads[1]), Y(0) + 30], `${RING.deck.padSpacing} m`, { size: 10, c: C.ink }), dim([X(-half), Y(-470) + 16], [X(half), Y(-470) + 16], '1,500 m of floor', { size: 10, c: C.ink }));
  out.push(stroke(line([[X(half - 250), Y(420)], [X(half - 100), Y(420)]]), { w: 1.3 }), fill(line([[X(half - 82), Y(420)], [X(half - 102), Y(412)], [X(half - 102), Y(428)]], true)), text(X(half - 262), Y(420) + 4, 'spinward', { size: 11.6, c: '#fff', anchor: 'end' }));
  out.push(over(text(34, 300, 'the town', { size: 11.6, c: '#fff', rotate: -90, anchor: 'middle' })), over(text(832, Y(0) + 4, 'the Long Water', { size: 11.6, c: '#cfe8fb', rotate: 90, anchor: 'middle' })));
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
// The deck's display over a pad, twice, each as it was read off the page, with the craft under them as it hung when it was: the floor is the
// page's line, a point a fifth of a metre.
function overPad(panels, K, model) {
  const out = [], k = 5.2, floor = lineOf({ ring: K.floor, span: PAGE.w / k }), put = (p, x9, right) => {
    const c = p.ink['deck-approach'], s9 = right ? 0.68 : 1.42, label = c.ops.filter((o) => o.op === 'text'), at = (i) => label[i].at.map((v) => v * c.k), R = (at(1)[1] - at(0)[1] - 18) / 2, mid = at(0)[1] + 15 + R, xs = [at(0)[0], at(2)[0], at(4)[0]], x0 = x9 - xs[1] * s9, y0 = 292 - mid * s9, X = (x) => x0 + x * s9, Y = (y) => y0 + y * s9;
    out.push(`<g transform="translate(${n(x0)} ${n(y0)}) scale(${n(s9, 4)})" data-over="dials">${ink(c, { keep: (o) => o.op !== 'text' && !(o.op === 'fill') })}</g>`);
    // where each mark stands, by the display's own law (deck-hud.js, approachLayout)
    const d = p.k, soft = (x, q) => (R * x) / (Math.abs(x) + q), h = (d.heading * Math.PI) / 180, nose = (a, b) => [a * Math.cos(h) + b * Math.sin(h), -a * Math.sin(h) + b * Math.cos(h)], vec = ([f, r], q) => { const m = Math.hypot(f, r), g9 = m > 1e-9 ? soft(m, q) / m : 0; return [xs[1] + r * g9, mid - f * g9]; };
    const pad = vec(nose(-d.s, -d.c), 60), vel = vec(nose(d.along, d.across), 10), want = vec(nose(d.fdAlong, d.fdAcross), 10), vs = (v) => mid - (R * v) / (Math.abs(v) + 3), locX = xs[0] + Math.max(-1, Math.min(1, (-(d.loc ?? d.locM) * Math.cos(h)) / 50)) * R, gsY = mid + Math.max(-1, Math.min(1, (d.gs ?? d.gsM) / 25)) * R;
    for (const i of [1, 3, 5]) out.push(text(X(at(i)[0]), Y(mid + R) + 18, label[i].str.replace(/ {2,}/g, '   '), { size: right ? 9 : 10.4, face: 'mono', c: C.ink, anchor: 'middle' }).replace('<text', '<text xml:space="preserve"'));
    if (right) return { X, Y, d, mid, R, xs };
    const L = (p9, to, name, anchor = 'middle') => out.push(stroke(line([[X(p9[0]), Y(p9[1])], to]), { w: 0.55, c: C.ink, o: 0.9 }), dot(X(p9[0]), Y(p9[1]), 1.7, C.ink), ...[].concat(name).map((t, i) => text(to[0], to[1] + (to[1] < Y(p9[1]) ? -5 - 13 * ([].concat(name).length - 1 - i) : 13 + 13 * i), t, { size: 11, c: '#fff', anchor })));
    L([locX, mid - 34], [X(locX) + 26, 210], ['how far', 'to one side']); L([xs[0] + 30, gsY], [X(xs[0]) + 58, 396], 'how high'); L([want[0], want[1] - 6], [X(want[0]) - 16, 210], ['where your speed', 'should point']); L(vel, [X(vel[0]) + 62, 222], 'where it does'); L([pad[0], pad[1]], [X(pad[0]) - 26, 396], 'the pad'); L([xs[2] + 4, vs(d.fdVertical)], [X(xs[2]) + 16, 210], ['how fast', 'to go down']);
    return { X, Y, d, mid, R, xs };
  };
  put(panels.hover, 304, false); if (panels.settled) put(panels.settled, 706, true);
  out.push(text(44, 176, 'as you find it', { size: 14.5, face: 'text', c: '#fff', weight: 600 }), panels.settled ? text(706, 196, 'as you want it', { size: 14.5, face: 'text', c: '#fff', weight: 600, anchor: 'middle' }) : '');
  // the craft itself under each, where it was: beside its pad, and over it
  const pose = model.stand({ gear: 1, probe: 0, swivel: Math.PI / 2, jet: 1 }), m9 = model.S.mouth(1, { swivel: Math.PI / 2 }), craft9 = (d, x9) => { const y = floor(x9) - d.height * 2.6, r = drawn(pose, VIEWS.side, { k: 2.6, at: [x9, y], res: 8 }), px = x9 - d.s * 2.6, jet = (p, w) => fill(line([[p[0] - w, p[1]], [p[0] + w, p[1]], [p[0] + w * 2, floor(p[0])], [p[0] - w * 2, floor(p[0])]], true), { c: '#bfe0ff', o: 0.45 }); out.push(jet(r.P(m9.p), 2.2), jet(r.P([6.5, -1, 0]), 1), lay(r, { w: 0.9 }), stroke(line([[px - 65, floor(px) - 0.8], [px + 65, floor(px) - 0.8]]), { w: 3.2, c: '#fff', cap: 'butt' })); };
  craft9(panels.hover.k, 330); if (panels.settled) craft9(panels.settled.k, 706);
  return out;
}

// The autoland's final from the side, the floor under it as the page's line; and the whole of it, hub to pad, on the wheel that turns with it.
const HILL = { span: 4300, pad: 786 };
function hillPath(F, E, K, model) {
  const L = F.autoland.landing, k = PAGE.w / HILL.span, R = K.floor, tp = (HILL.pad - PAGE.w / 2) / k / R, out = [], kc = 1.3, pad = E.alDown.ring.a, sOf = (m) => { const d = m.ring.a - pad; return Math.atan2(Math.sin(d), Math.cos(d)) * R; }, at = (r, s) => { const t = tp - s / R; return [PAGE.w / 2 + r * Math.sin(t) * k, LINE0 - (R - r * Math.cos(t)) * k]; }, H = (m) => R - m.ring.r;
  const final = L.filter((m) => m.al.phase >= 4 && m.al.phase <= 6), sign = Math.sign(sOf(final[0])), S = (m) => Math.abs(sOf(m)); if (sign === 0) throw new Error('the autoland does not come along the floor');
  // the air on the floor, and the path with its gates, each one dot either way: twenty metres wide, ten tall
  const skin = []; for (const h of [50, 0]) { const q = []; for (let s = -500; s <= 4200; s += 60) q.push(at(R - h, s)); skin.push(h ? q : q.reverse()); } out.push(fill(line(skin.flat(), true), { c: '#8fc4ff', o: 0.3 }));
  out.push(glow(line(thin(final.map((m) => at(m.ring.r, S(m))), 0.03)), { w: 1.8, c: C.path, reach: 8 }));
  const near = (s) => final.reduce((a, b) => (Math.abs(S(b) - s) < Math.abs(S(a) - s) ? b : a)); for (let s = 200; s <= 3400; s += 200) { const m = near(s), a = at(m.ring.r - 14, s), b = at(m.ring.r + 14, s); out.push(stroke(line([a, b]), { w: 1.3, c: C.guide, o: 0.95 })); }
  const sh = shadow(model, 'craft-hill', { state: { gear: 1, probe: 0 } }); out.push(`<defs>${sh.shape}</defs>`);
  const p0 = at(R, 0); out.push(stroke(line([at(R - 1, 26), at(R - 1, -26)]), { w: 3.4, c: '#fff', cap: 'butt' }), text(p0[0], p0[1] + 22, 'the pad', { size: 11, c: C.ink, anchor: 'middle' }));
  // the craft on the way, standing off its line so that both can be seen, with its weight
  for (const [s, head, sub, dy] of [[3435, 'the fix', (m) => `${H(m).toFixed(0)} m up, ${m.al.speed.toFixed(0)} m/s`, 58], [2050, '', (m) => `${m.al.speed.toFixed(0)} m/s`, 58], [763, 'she makes up her mind', (m) => `${H(m).toFixed(0)} m up, ${m.al.speed.toFixed(0)} m/s`, 64], [0, 'the hover', (m) => `${H(m).toFixed(0)} m, and down`, 78]]) {
    const m = s ? near(s) : E.alHover, c = at(m.ring.r, S(m)), th = tp - S(m) / R, up = [-Math.sin(th), -Math.cos(th)], fore = [-Math.cos(th), Math.sin(th)], a = m.ring.a, to = (q) => { const spin = (q[0] * Math.cos(a) - q[2] * Math.sin(a)) * sign, high = -(q[0] * Math.sin(a) + q[2] * Math.cos(a)); return [spin * fore[0] + high * up[0], spin * fore[1] + high * up[1]]; };
    const lift = s ? 30 : 34, q = [c[0] + up[0] * lift, c[1] + up[1] * lift], nose = to(m.ring.nose), turn = (Math.atan2(-nose[1], nose[0]) * 180) / Math.PI, g9 = m.al.pull;
    out.push(stroke(line([c, [q[0] - up[0] * 6, q[1] - up[1] * 6]]), { w: 0.5, c: C.soft, dash: '2 2' }), dot(...c, 1.8, '#fff'), sh.at(q[0], q[1], kc, turn, { flip: nose[0] < 0, c: '#fff' }));
    out.push(text(q[0], q[1] - dy + 14, `${g9.toFixed(2)} g`, { size: 16, face: 'mono', c: '#fff', anchor: s ? 'middle' : 'end' }), text(q[0], q[1] - dy + 28, sub(m), { size: 10.4, c: C.ink, anchor: s ? 'middle' : 'end' }), head ? text(q[0], q[1] - dy - 3, head, { size: 11.4, c: '#fff', anchor: s ? 'middle' : 'end' }) : '');
  }
  // from the fix, level, and the pad over it
  { const m = near(3435), c = at(m.ring.r, S(m)), th = tp - S(m) / R, lev = [Math.cos(th), -Math.sin(th)], e = [c[0] + lev[0] * 250, c[1] + lev[1] * 250], over9 = (Math.atan2(R - m.ring.r - 0 + 0, 1), Math.atan2(-(p0[1] - c[1]) , p0[0] - c[0]) - Math.atan2(-lev[1], lev[0])) / D; out.push(stroke(line([c, e]), { w: 0.7, c: C.soft, dash: '6 4' }), stroke(line([c, p0]), { w: 0.7, c: C.soft, dash: '6 4' }), text(e[0] + 6, e[1] + 4, 'level, from here', { size: 10.4 }), text(c[0] + 330, c[1] - 6, `the pad, ${over9.toFixed(0)}° above it`, { size: 10.4, c: C.ink })); if (Math.abs(over9 - 16) > 1.6) throw new Error(`the pad stands ${over9.toFixed(1)}° over level at the fix`); }
  // the whole of it on the wheel, turning with it
  const wx = 672, wy = 208, kw = 128 / R, W = (m) => polar(wx, wy, m.ring.r * kw, m.ring.a - pad + 2.2), all = L.filter((m) => m.al.phase <= 6); out.push(wheel(wx, wy, kw, { phase: -pad + 2.2, light: false, detail: false, open: true, o: 0.7 }), glow(line(thin(all.map(W), 0.03)), { w: 1.7, c: C.path, reach: 7 }));
  for (let t = 0; t <= E.alHover.t - L[0].t; t += 20) out.push(dot(...W(all.reduce((a, b) => (Math.abs(b.t - L[0].t - t) < Math.abs(a.t - L[0].t - t) ? b : a))), 1.4, '#fff'));
  const f9 = W(E.alFix), d9 = W(E.alDown); out.push(ringAt(...f9, 4, { w: 1, c: '#fff' }), dot(...d9, 2.8, '#fff'), text(wx - 128, wy + 118, 'a mark every', { size: 10.4, anchor: 'middle' }), text(wx - 128, wy + 131, 'twenty seconds', { size: 10.4, anchor: 'middle' }));
  out.push(dim([196, LINE0 + 34], [196 + 500 * k, LINE0 + 34], '500 m', { size: 9.6 }), text(196 + 500 * k + 16, LINE0 + 38, `The craft is drawn ${say(Math.round(kc / k))} times its size, over the place it was. Down at ${E.alDown.deck.tdSink.toFixed(2)} m/s; ${thousands(Math.round((E.alOut.prop - E.alDown.prop) / 5) * 5)} kg from the hub.`, { size: 10.4 }));
  return out;
}

// The final burn from the side, the Ring's own floor under it as the page's line: where the craft was, which way it pointed, how fast the deck was
// still going by, and what its crew weighed. A tail is as long as the speed still to lose, an arrow as long as the weight.
const SLAM = { span: 2480, pad: 766 };
function slam(F, E, K, model) {
  const L = F.deck.landing, k = PAGE.w / SLAM.span, R = K.floor, tp = (SLAM.pad - PAGE.w / 2) / k / R, pad = E.pad.ring.a, out = [], kc = 1.55, at = (r, s) => { const t = tp - s / R; return [PAGE.w / 2 + r * Math.sin(t) * k, LINE0 - (R - r * Math.cos(t)) * k]; }, near = (t) => L.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)), sOf = (m) => { const d = m.ring.a - pad; return Math.atan2(Math.sin(d), Math.cos(d)) * R; };
  const way = L.filter((m) => m.t >= E.final.t - 0.2).map((m) => at(m.ring.r, sOf(m))); out.push(stroke(line(thin(way, 0.05)), { w: 1.2, c: C.path, o: 0.75 }));
  const sh = shadow(model, 'craft-slam', { state: { gear: 1, probe: 0 } }); out.push(`<defs>${sh.shape}</defs>`);
  const p0 = at(R, 0); out.push(stroke(line([at(R - 1, 25), at(R - 1, -25)]), { w: 3.4, c: '#fff', cap: 'butt' }), text(p0[0], p0[1] + 22, 'the pad', { size: 11, c: C.ink, anchor: 'middle' }));
  for (const t of [0, 4, 8, 12, 25]) {
    const m = near(E.final.t + t), s = sOf(m), c = at(m.ring.r, s), th = tp - s / R, up = [-Math.sin(th), -Math.cos(th)], fore = [-Math.cos(th), Math.sin(th)], a = m.ring.a, v = Math.abs(m.deck.along), g9 = m.deck.apparentG;
    const to = (q) => { const spin = q[0] * Math.cos(a) - q[2] * Math.sin(a), high = -(q[0] * Math.sin(a) + q[2] * Math.cos(a)); return [spin * fore[0] + high * up[0], spin * fore[1] + high * up[1]]; }, nose = to(m.ring.nose), top = to(m.ring.top), turn = (Math.atan2(-nose[1], nose[0]) * 180) / Math.PI, flip = nose[0] < 0;
    // the speed still to lose, trailing it
    if (v > 1) { const e = [c[0] + fore[0] * v * 0.5, c[1] + fore[1] * v * 0.5], w = 7, nx = [-fore[1] * w, fore[0] * w]; out.push(fill(line([[c[0] + nx[0], c[1] + nx[1]], [c[0] - nx[0], c[1] - nx[1]], e], true), { c: C.path, o: 0.2 }), fill(line([[c[0] + nx[0] * 0.4, c[1] + nx[1] * 0.4], [c[0] - nx[0] * 0.4, c[1] - nx[1] * 0.4], [c[0] + fore[0] * v * 0.36, c[1] + fore[1] * v * 0.36]], true), { c: C.path, o: 0.45 })); }
    // its jet, by the swivel's own angle
    const j = (m.deck.nozzle * Math.PI) / 180, jet = [-nose[0] * Math.cos(j) - top[0] * Math.sin(j), -nose[1] * Math.cos(j) - top[1] * Math.sin(j)], q = model.S.mouth(1, { swivel: j }).p, mo = [c[0] + (nose[0] * q[0] + top[0] * q[1]) * kc, c[1] + (nose[1] * q[0] + top[1] * q[1]) * kc], len = Math.min(52, 14 + 48 * m.throttle);
    if (m.throttle > 0.1 && t < 20) for (const [w, l, o] of [[3.6, 1, 0.3], [2, 0.7, 0.7], [0.9, 0.45, 1]]) out.push(fill(line([[mo[0] - jet[1] * w, mo[1] + jet[0] * w], [mo[0] + jet[1] * w, mo[1] - jet[0] * w], [mo[0] + jet[0] * len * l, mo[1] + jet[1] * len * l]], true), { c: o === 1 ? '#fff' : '#8fc8ff', o }));
    out.push(sh.at(c[0], c[1], kc, turn, { flip, c: '#fff' }));
    // what you weigh, from under it, straight down as down is there
    const b = [c[0] - up[0] * 22, c[1] - up[1] * 22], len9 = g9 * 62, e = [b[0] - up[0] * len9, b[1] - up[1] * len9]; if (g9 > 0.03 && t < 20) out.push(glow(line([b, [e[0] + up[0] * 6, e[1] + up[1] * 6]]), { w: 3, c: C.guide, reach: 6, core: null, light: 0.7 }), fill(line([e, [e[0] + up[0] * 10 - up[1] * 5.4, e[1] + up[1] * 10 + up[0] * 5.4], [e[0] + up[0] * 10 + up[1] * 5.4, e[1] + up[1] * 10 - up[0] * 5.4]], true), { c: C.guide }));
    const lab = { 0: [-8, -58], 4: [14, -38], 8: [-62, -40], 12: [-8, -58], 25: [0, -40] }[t]; out.push(t === 0 || t === 25 ? '' : text(c[0] + lab[0], c[1] + lab[1], `${g9.toFixed(2)} g`, { size: 16, face: 'mono', c: '#fff', anchor: t === 12 ? 'middle' : 'start' }), v > 1 ? text(c[0] + lab[0], c[1] + lab[1] + (t === 0 ? 0 : 14), `${v.toFixed(0)} m/s to lose`, { size: 10.4, c: C.ink, anchor: t === 12 ? 'middle' : 'start' }) : '');
    if (t === 0) out.push(text(44, c[1] - 84, '0 g', { size: 46, face: 'title', c: '#fff' })); if (t === 25) out.push(text(820, c[1] - 62, '1 g', { size: 46, face: 'title', c: '#fff', anchor: 'end' }));
  }
  if (Math.abs(near(E.final.t + 25).deck.along) > 0.5 || near(E.final.t + 0.2).deck.apparentG > 0.02) throw new Error('the last burn no longer goes from nothing to one g in twenty-five seconds');
  out.push(dim([196, LINE0 + 34], [196 + 500 * k, LINE0 + 34], '500 m', { size: 9.6 }), text(196 + 500 * k + 16, LINE0 + 38, `The craft is drawn ${say(Math.round(kc / k))} times its size, every four seconds.`, { size: 10.4 }));
  return out;
}

// Pad 2 from above at a scale that fills the page, with the craft standing on it: which part of you has to be inside which ring.
function padHand(K, panels, model) {
  const out = [], cx = 588, cy = 288, k = 9.7, R = RING.deck.padRadius * k, P = (x, z) => [cx + z * k, cy - x * k];
  out.push(el('rect', { x: 0, y: 0, width: PAGE.w, height: PAGE.h, fill: '#0c1116' }));
  const plates = []; for (let x = cx % 58; x < PAGE.w; x += 58) plates.push(`M${n(x)} 0V${PAGE.h}`); for (let y = cy % 58; y < PAGE.h; y += 58) plates.push(`M0 ${n(y)}H${PAGE.w}`); out.push(stroke(plates.join(''), { w: 0.5, c: '#2a333d', o: 0.8 }));
  out.push(stroke(line([[cx, 0], [cx, cy - R]]) + line([[cx, cy + R], [cx, PAGE.h]]), { w: 9, c: '#e9eef3', o: 0.9, cap: 'butt', dash: '64 48' }));
  out.push(el('circle', { cx, cy, r: R, fill: '#161c23', stroke: '#f2f5f8', 'stroke-width': 9 }), stroke(line([[cx - R * 0.62, cy], [cx + R * 0.62, cy]]) + line([[cx, cy - R * 0.62], [cx, cy + R * 0.62]]), { w: 6, c: '#f2f5f8', o: 0.85, cap: 'butt' }));
  for (let i = 0; i < 12; i++) out.push(spark(...polar(cx, cy, R + 11, (i * Math.PI) / 6), { r: 2, c: C.go, reach: 7 }));
  out.push(text(cx, cy + R * 0.86, '2', { size: 62, face: 'mono', c: C.symbol, anchor: 'middle' }));
  const r = drawn(model.stand({ gear: 1, probe: 0 }), { R: [0, 0, 1], U: [1, 0, 0], F: [0, 1, 0] }, { k, at: [cx, cy], res: 4, curves: heights(model.S, 0.25) });
  out.push(lay(r, { body: '#0b1520', solid: 0.8, contour: 0.4, w: 1.1 }));
  out.push(glow(arc(cx, cy, K.deck.TOL_OFF_M * k, 0, 2 * Math.PI), { w: 2.4, c: C.symbol, reach: 8, core: null }), ringAt(cx, cy, 6, { w: 1, c: '#fff', bg: C.night }), fill(`M${cx} ${cy}V${cy - 6}A6 6 0 0 1 ${cx + 6} ${cy}ZM${cx} ${cy}V${cy + 6}A6 6 0 0 1 ${cx - 6} ${cy}Z`));
  for (const g9 of model.S.GEAR) out.push(ringAt(...P(g9.x, g9.z), 5, { w: 1.3, c: C.path }));
  const L = (p, q, rows) => out.push(stroke(line([p, q]), { w: 0.6, c: C.ink }), dot(...p, 1.8, '#fff'), ...rows.map((t, i) => over(text(q[0] + 6, q[1] + 4 + i * 14, t, { size: 11.6, c: '#fff' }), '#0c1116')));
  L([cx + 4, cy - 4], [cx + 132, cy - 176], ['this point of you,']); L([cx + K.deck.TOL_OFF_M * k * 0.94, cy - K.deck.TOL_OFF_M * k * 0.34], [cx + 144, cy - 142], ['inside this ring:', 'five metres']); L(P(-3, 3.5), [cx + 138, cy + 108], ['one of three legs']);
  if (K.deck.TOL_OFF_M !== 5) throw new Error('the ring is no longer five metres');
  return out;
}
