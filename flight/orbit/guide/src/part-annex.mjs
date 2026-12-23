// part-annex.mjs: the back of the book. The lines that move the flight; the ways in by the address; what in it is real, what is ours
// and what is missing, each where it stands, which is also where the book says that none of it exists; this book; every key and number
// on one card; and the back cover. Every count is taken when the book is built. MIT.

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { STARS } from '../../web/data/stars.js';
import { STAR_PACK } from '../../web/src/sky-model.js';
import { art, key, say, see, thousands, words } from './book.mjs';
import { cite } from './facts.mjs';
import { orbit } from './flight.mjs';
import { PAGE, lineOf } from './horizon.mjs';
import { shadow } from './model.mjs';
import { C, arc, dot, el, fill, glow, line, porthole, ringAt, spark, stroke, text } from './pen.mjs';
import { RING, wheel } from './ring-art.mjs';

const read = (...p) => readFileSync(join(orbit, ...p), 'utf8');
const count = (dir, ext, re) => readdirSync(join(orbit, dir)).filter((f) => f.endsWith(ext)).reduce((s, f) => s + (read(dir, f).match(re) || []).length, 0);
/** How many promises INVARIANTS.md makes: its numbered rows. */
export const promises = () => [...read('INVARIANTS.md').matchAll(/^\| (O\d+) \| \*\*(.+?)\*\*/gm)].map((m) => [m[1], m[2]]);
// The four lines, as they stand in the core: a build whose step reads otherwise stops here
export const STEP = [
  ['s.r = s.r + (k1.rd + k2.rd * 2 + k3.rd * 2 + k4.rd) * c;', 'where she is'],
  ['s.v = s.v + (k1.vd + k2.vd * 2 + k3.vd * 2 + k4.vd) * c;', 'how fast she is going'],
  ['s.w = s.w + (k1.wd + k2.wd * 2 + k3.wd * 2 + k4.wd) * c;', 'how fast she is turning'],
  ['s.prop = std::fmax(0.0, s.prop + (k1.propd + 2 * k2.propd + 2 * k3.propd + k4.propd) * c);', 'and what is left in the tanks'],
];

export default function annex(book, { F, E, K, model }) {
  book.part('The annex');
  const BLACK = { h: 0, dark: true };

  // ---- the step
  const src = read('core', 'orbit_core.cpp'), lines = readdirSync(join(orbit, 'core')).filter((f) => /\.(cpp|h)$/.test(f)).reduce((s, f) => s + read('core', f).split('\n').length, 0), tests = count('test', '.cpp', /^\/\/ TEST: /gm), page = count('web/test', '.mjs', /^test\(/gm);
  for (const [l] of STEP) if (!src.includes(l)) throw new Error(`the core no longer steps by "${l}"`);
  const S = STEP.flatMap(([l, says], i) => { const size = l.length > 70 ? 14.9 : 21.6, y = 158 + i * 76; return [text(44, y, l, { size, face: 'code', c: '#fff' }).replace('<text', '<text xml:space="preserve"'), text(45, y + 21, says, { size: 12, c: C.path })]; });
  book.page({ id: 'step', title: 'Fifty times a second, this', where: BLACK, light: 0.12, strip: 'level', draw: art(S, 'Four lines of the core: the place, the speed, the turning and the propellant, moved on by a fiftieth of a second'), body: [
    words(44, 452, 372, `<p>And ${say(Math.round(lines / 1000))} thousand lines more to say what goes into them. The core is C++ and has never heard of a screen. Give it the same hands and it flies the same flight, to the last bit.</p>`),
    words(448, 452, 372, `<p>${thousands(tests + page)} tests hold it and the page to that, and ${say(promises().length)} promises it makes are written down with the test that would catch it breaking each.</p>`),
  ] });

  // ---- the door
  const y0 = 172, doors = [['?at=775', 'at-orbit', 'So many seconds into the', 'crew’s flight. 775 is orbit.'], ['?date=2026-12-24T03:00Z', 'runway', 'Another day, another sky.', 'The Sun and Moon move with it.'], ['?scene=hover', 'at-hover', 'One of the ten places', `to begin, by its name.`], ['?walk=craft', 'stepout', 'On foot, on the deck,', 'beside her.'], ['?tour=landing', 'at-approach', 'The landing, flown for you', 'and told.']], A = [], step = 776 / 5;
  A.push(el('rect', { x: 44, y: y0 - 26, width: 776, height: 44, rx: 22, fill: '#0f1722', stroke: C.ink, 'stroke-width': 1 }), text(70, y0 + 2, '…/runway-to-ring/index.html', { size: 15, face: 'code', c: C.soft }), text(70 + 27 * 9.02, y0 + 2, '?', { size: 15, face: 'code', c: C.guide }), glow(line([[70 + 28.4 * 9.02, y0 - 11], [70 + 28.4 * 9.02, y0 + 7]]), { w: 1.4, c: C.guide, reach: 6 }));
  doors.forEach(([end, plate, a, b], i) => { const x = 44 + step * (i + 0.5), y = 306; cite(end.startsWith('?date') ? '?date=2026-12-24T03:00Z' : end); A.push(stroke(line([[x, y0 + 18], [x, y - 58]]), { w: 0.6, c: C.soft }), porthole(x, y, 54, plate, { wide: 172, w: 1.4, c: C.guide }), text(x, y + 80, end.length > 14 ? '?date=2026-12-24' : end, { size: end.length > 14 ? 11 : 13, face: 'code', c: '#fff', anchor: 'middle' }), text(x, y + 98, a, { size: 10.8, anchor: 'middle' }), text(x, y + 111.4, b, { size: 10.8, anchor: 'middle' })); });
  book.page({ id: 'door', title: 'Ask for something at the door', where: BLACK, light: 0.1, strip: 'level', draw: art(A, 'An address bar with five endings hanging from it, each with a picture of where it takes you'), body: [
    words(44, 92, 776, `<p>It is one file, and it asks the network for nothing. What you put on the end of its address is where it begins.</p>`),
    words(44, 446, 372, `<p><b>To make it</b> from the repository: <code>bash flight/orbit/tools/setup.sh</code>, about ten minutes the first time. Then <code>ctest</code> for the core and <code>node --test</code> for the page.</p>`),
    words(448, 446, 372, `<p><b>To take it further</b>: the core is plain C++ under the MIT licence, with no strings on it, and <code>handoff/</code> is a kit for building the flight again in Unreal Engine, from cold.</p>`),
  ] });

  // ---- what is real, and that none of it exists
  book.page({ id: 'nothing', title: 'None of this exists', at: 'left:44pt;top:92pt', where: BLACK, light: 0.05, tone: '#c9d6e2', strip: 'level', draw: art(real(K, model), 'What is in the flight by how high it stands, from the runway to the stars: what was measured in white, what is made up in amber, what is missing in outline'), body: [
    words(46, 150, 226, `<p class="lede">There is no such craft and no such station. Nobody has built them, nobody has flown them, and no page here is fit to steer anything by. This is a manual for flying at a desk.</p>
      <p>What moves them is meant honestly. The Earth is round and turns, the air thins as it does, an orbit keeps Kepler’s time, and a spinning wheel holds its people to its rim.</p>
      <p>So fly it as if it were there. The runway is.</p>`),
  ] });

  // ---- this book
  const flown = (F.climb.track[F.climb.track.length - 1].t + F.loop.docking[F.loop.docking.length - 1].t - F.loop.docking[0].t + E.stopped.t - E.letgo.t + E.pad.t - F.deck.landing[0].t + E.held.t - F.deck.takeoff[0].t + (F.spoiled ? F.spoiled.reduce((s, q) => s + q.t, 0) : 0) + (F.display ? F.display.moments[F.display.moments.length - 1][0] : 0) + (F.autoland ? E.alDown.t - E.alOut.t : 0)) / 3600;
  book.page({ id: 'colophon', title: 'This book', where: BLACK, light: 0.1, strip: 'level', body: [
    `<div class="t" style="left:44pt;top:104pt;width:776pt"><p style="font:200 58pt/1.06 'Encode Sans Expanded';color:#fff;letter-spacing:-0.01em">Encode Sans<br>Expanded</p><p style="margin-top:4pt">for what things are called and how big they are</p></div>`,
    `<div class="t" style="left:44pt;top:286pt;width:250pt"><p style="font:400 25pt/1.2 'Encode Sans';color:#fff">Encode Sans, <span style="font-family:'Encode Sans Semi Condensed'">and narrow</span></p><p>for what to do and why, and for the names on the drawings</p></div>`,
    `<div class="t" style="left:318pt;top:286pt;width:240pt"><p style="font:400 25pt/1.2 'B612';color:#fff">B612 0123456789</p><p>for what the instruments say. It was made for cockpit screens</p></div>`,
    `<div class="t" style="left:596pt;top:286pt;width:226pt"><p style="font:400 23pt/1.3 'JetBrains Mono';color:#fff">JetBrains Mono α</p><p>for what the computer says, and for Greek</p></div>`,
    words(44, 404, 372, `<p>Nothing in it was drawn by hand. Every line was laid down by a program from the craft’s own shape, the Ring’s own numbers, real maps, and ${flown.toFixed(1)} hours of flying done for it by the core that flies the craft. When they change, it is printed again and the drawings change with them.</p>`),
    words(448, 404, 372, `<p>The instruments were read off the screen as it drew them, and the photographs taken through its windows. A number that came from none of those stops the press.</p><p class="fine">The typefaces are free, under the SIL Open Font License. The words, the pictures and the program are under the MIT licence, like the craft. Nothing here is fit for navigation (${see('nothing')}).</p>`),
  ] });

  // ---- every key and number, in the order of the flight
  book.page({ id: 'card', title: 'The card', where: BLACK, light: 0.08, strip: 'level', body: card({ E, K, F }) });

  // ---- the back cover: at one to a hundred thousand
  const k = 72 / 0.0254 / 100000, cx = 432, cy = 262, R = RING.floor * k, B = [];
  B.push(ringAt(cx, cy, R, { w: 0.9, c: C.ring }));
  const x17 = cx + 196, top = cy - (K.home.RUNWAY_M / 2) * k;
  B.push(stroke(line([[x17, top], [x17, top + K.home.RUNWAY_M * k]]), { w: 0.9, c: C.ink, cap: 'butt' }), el('rect', { x: cx - 214 - 0.25, y: cy - 17.15 * k, width: 0.5, height: 34.3 * k, fill: C.path }), dot(cx - 214, cy, 0.5, C.path));
  B.push(text(cx - 214, cy + R + 36, 'the craft', { size: 10.4, anchor: 'middle' }), text(cx, cy + R + 36, 'the Ring', { size: 10.4, anchor: 'middle' }), text(x17, cy + R + 36, 'the runway', { size: 10.4, anchor: 'middle' }));
  book.page({ id: 'back', title: 'One to a hundred thousand', at: 'left:0;top:500pt;width:864pt;text-align:center;font-size:13pt', where: BLACK, bare: true, quietly: true, strip: false, draw: art(B, 'The craft, the Ring and the runway at one to a hundred thousand'), body: [] });
}

// What there is by how high it stands, a decade of metres to every 34 points, from the runway to the stars
function real(K, model) {
  const out = [], y0 = lineOf({ h: 0 })(0), dec = 34.6, Y = (m) => y0 - Math.log10(Math.max(1, m)) * dec, x = 344, xm = 574, WHITE = '#f4f7fa', AM = C.ring, NOT = C.faint;
  // the stars themselves, the brightest of them, over everything: right ascension across, as they come
  let sky = ''; const pts = starPlaces().filter((s) => s.mag < 4.6); for (const s of pts) sky += el('circle', { cx: 300 + s.ra * 564, cy: 26 + (0.5 - s.dec / 2) * 76, r: Math.max(0.35, 1.5 - s.mag * 0.26), fill: '#fff', 'fill-opacity': Math.max(0.3, 1 - s.mag * 0.13) }); out.push(sky);
  const say9 = (h, t, col, c, sub) => { const y = typeof h === 'number' ? Y(h) : +h; out.push(text(col, y + 4, t, { size: 12.4, face: 'text', c }), sub ? text(col, y + 18, sub, { size: 10.4 }) : ''); };
  for (const [m, t] of [[1e3, '1 km'], [1e6, '1,000 km'], [1e9, '1 million km']]) out.push(stroke(line([[300, Y(m)], [312, Y(m)]]), { w: 0.6, c: C.soft }), text(296, Y(m) + 3.4, t, { size: 9.4, face: 'mono', anchor: 'end' }));
  out.push(stroke(line([[306, y0 - 2], [306, 116]]), { w: 0.6, c: C.soft }));
  // the air, as deep as it was measured
  const a = Y(1), b = Y(86000); out.push(fill(line([[314, a - 2], [326, a - 2], [326, b], [314, b]], true), { c: '#8fc4ff', o: 0.5 }));
  say9(1.6, 'the runways and the terminals', x, WHITE); say9(26, 'the lakes, the roads and the towns', x, WHITE); say9(330, 'how high the country stands', x, WHITE); say9(4000, 'the wind, when there is one', x, WHITE); say9(52000, `the air, to ${cite('86 km', 'the 1976 standard atmosphere to 86 km')}`, x, WHITE); say9(3.84e8, 'the Moon, and its face', x, WHITE); say9(1.5e11, 'the Sun', x, WHITE); out.push(text(x, 118, `the stars, all ${cite('8,615', '8,615 real stars')}`, { size: 12.4, face: 'text', c: WHITE }));
  const my = Y(3.84e8), sy = Y(1.5e11); out.push(el('circle', { cx: x - 13, cy: my, r: 5, fill: '#cfd6dc' }), spark(x - 13, sy, { r: 4, c: '#fff6da', reach: 12 }));
  // what is made up
  say9(1.6, 'the craft, her drive, and her crew', xm, AM); say9(50, 'the skin on the Ring’s air', xm, AM); say9(2600, 'the clouds', xm, AM); say9(5e5, 'the Ring, and the country on it', xm + 46, AM);
  const sh = model && shadow(model, 'craft-real'); if (sh) out.push(`<defs>${sh.shape}</defs>`, sh.at(xm + 100, Y(1) - 32 < 0 ? 0 : Y(12), 2.1, 0, { c: AM })); out.push(wheel(xm + 20, Y(5e5), 20 / RING.hull, { light: false, detail: false, open: true, o: 1 }), stroke(arc(xm + 20, Y(5e5), 20 * (RING.floor / RING.hull), 0, 2 * Math.PI), { w: 1.6, c: AM }));
  // and what is not there
  for (const [h, t] of [[9000, 'weather'], [130, 'anyone but you'], [1.2e5, 'anything that breaks by itself']]) { const y = Y(h), w = t.length * 5.9 + 18; out.push(el('rect', { x: 748 - w / 2, y: y - 11, width: w, height: 21, rx: 10.5, fill: 'none', stroke: NOT, 'stroke-width': 0.8, 'stroke-dasharray': '4 3' }), text(748, y + 3.8, t, { size: 11.4, c: NOT, anchor: 'middle' })); }
  out.push(el('rect', { x: 344, y: 548, width: 9, height: 9, fill: WHITE }), text(359, 556, 'measured', { size: 10.8, c: C.ink }), el('rect', { x: 424, y: 548, width: 9, height: 9, fill: AM }), text(439, 556, 'made up', { size: 10.8, c: C.ink }), el('rect', { x: 500, y: 548, width: 9, height: 9, fill: 'none', stroke: NOT, 'stroke-dasharray': '2 1.6' }), text(515, 556, 'not there', { size: 10.8, c: C.ink }), text(820, 556, 'each at its height, ten times as high every half inch', { size: 10.4, anchor: 'end' }));
  return out;
}
// the page's own stars, as it unpacks them: right ascension as a part of the way round, the sine of the declination, how bright
function starPlaces() {
  const st = STAR_PACK.unpack(STARS); if (st.ra.length !== STARS.count) throw new Error('the stars are not all there');
  return [...st.ra].map((ra, i) => ({ ra: ra / (2 * Math.PI), dec: Math.sin(st.dec[i]), mag: st.v[i] }));
}

// Every key and number a flight needs, in the order it needs them
function card({ E, K, F }) {
  const k = (...a) => a.map((q) => key(q)).join(' '), pitch = (h) => F.climb.track.find((m) => m.t > 45 && m.alt >= h).pitch.toFixed(0), kg = (a, b) => Math.round(a.prop - b.prop);
  const blocks = [
    ['Any time', [[k('Space'), 'yours, or the crew’s'], [k('\\'), 'ten places to begin'], [k('Backspace'), 'begin again'], [k(',', '.'), 'time slower, faster, stopped'], [k('V'), 'the view'], [k('N'), 'the map'], [k('8'), 'the director'], [k('H'), 'help'], [k('0'), 'the tour']]],
    ['Take-off', [[k('B'), 'brakes off'], [k('Z'), 'full throttle'], [k('S'), `pull at ${E.rotate.tas.toFixed(0)} m/s`], [k('G'), 'gear, once off'], [k('A'), 'left, 30° of bank, to 090']]],
    ['The climb', [['2 km', `nose ${pitch(2200)}°, throttle 70 %`], ['5 km', `nose ${pitch(5000)}°`], ['10 km', `nose ${pitch(10000)}°, full`], ['20 km', `nose ${pitch(20000)}°`], ['30 km', `nose ${pitch(30000)}°`], ['38 km', 'the magenta cross'], ['500 km', 'throttle by its arrow']]],
    ['In orbit', [[k('1'), 'hold still'], [k('2', '3'), 'nose the way you go, or back'], [k('4', '5'), 'nose on the Ring, its port'], [k('I', 'K'), 'ahead, back: ½ m/s a second'], [k('J', 'L'), 'left, right'], [k('U', 'M'), 'up, down']]],
    ['Docking', [[k('T'), 'to the hold point, 300 m'], [k('P'), 'the crew docks; lets go'], ['by hand', `${K.dock.V_MIN} to ${K.dock.V_MAX.toFixed(2)} m/s, 30 cm,`], ['', `${K.dock.TOL_ANGLE_DEG}° of nose, ${K.dock.TOL_ROLL_DEG}° of key`], [k('Enter'), 'aboard']]],
    ['The deck', [[k('C'), `the hard way: ${E.pad.t - F.deck.t0 > 0 ? (E.pad.t - F.deck.t0).toFixed(0) : ''} s, ${kg(F.deck.landing[0], E.pad)} kg`], [`${k('Shift')} ${k('C')}`, `the gentle way: ${F.autoland ? `${(E.alDown.t - E.alOut.t).toFixed(0)} s, ${thousands(kg(E.alOut, E.alDown))} kg` : ''}`], [k('6'), 'hover: the stick is a speed'], ['down at', `${K.deck.TOL_SINK} m/s; ${K.deck.CRASH_SINK} breaks a leg`], [k('7'), 'off again'], [k('Enter'), 'down the ladder']]],
    ['Home', [[k('R'), 'the crew, all the way'], ['the burn', `tail first, ${E.burn.ret.dv.toFixed(0)} m/s`], ['the entry', `nose 40° to the wind, under ${K.home.LOAD_LIMIT} g`], ['on final', `${E.approach.tas.toFixed(0)} m/s, both diamonds green`], ['at 12 m', `a little back, and ${k('X')}`], [k('B'), 'brakes']]],
    ['For the fun of it', [[k('`'), 'the nose let go; and home'], [k('S'), 'past the vertical'], [k('E'), 'right round, under 130 m/s'], [k('F4'), 'the crew’s display']]],
  ];
  const at = [[44, 98], [44, 352], [244, 98], [244, 306], [444, 98], [444, 274], [644, 98], [644, 306]];
  return blocks.map(([name, rows], i) => `<div class="t card" style="left:${at[i][0]}pt;top:${at[i][1]}pt;width:180pt"><h3>${name}</h3>${rows.map(([a, b]) => `<p><span>${a}</span><span>${b}</span></p>`).join('')}</div>`);
}
