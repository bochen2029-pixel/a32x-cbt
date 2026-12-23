// part-cockpit.mjs: how it is flown. Three ways to fly it; the screen, explained on the screen; the keys, a pad, a
// phone; the flight director and the map taken apart. The displays are the page's own, read off it by panels.mjs.
// KEYS and PAD say what each key and button does; build-guide.test.mjs holds them to web/src/input.js. MIT.

import { art, clock, key, metres, number, say, see, state, steps, table, words } from './book.mjs';
import { frame, thin } from './chart.mjs';
import { PAGE } from './horizon.mjs';
import { desk } from './hands.mjs';
import { furniture, ink } from './panels.mjs';
import { CARDS, SCENE } from '../../web/src/scenes-cards.js';
import { lineOf } from './horizon.mjs';
import { C, W, arc, at, cap, clip, keycap, curve, dim, dot, el, esc, fill, g, glow, leader, line, n, polar, ringAt, spark, stroke, svg, text } from './pen.mjs';

// key: [what the key's face says, the command input.js gives it ('' for the held ones), what it does, whose it is, the part
// of the core it waits for (facts.mjs, K.has)]
export const KEYS = {
  '`': ['`', 'tv', ['thrust', 'vectoring'], 'fly', 'vectoring'], '\\': ['\\', 'scenes', ['start', 'somewhere else'], 'view'], 1: ['1', 'sas0', ['hold', 'attitude'], 'hold'], 2: ['2', 'sas1', ['hold', 'prograde'], 'hold'], 3: ['3', 'sas2', ['hold', 'retrograde'], 'hold'], 4: ['4', 'sas3', ['hold on', 'the Ring'], 'hold'], 5: ['5', 'sas4', ['hold on', 'the port'], 'hold'], 6: ['6', 'sas5', ['hover over', 'the deck'], 'hold'],
  7: ['7', 'takeoff', ['deck', 'take-off'], 'crew'], 8: ['8', 'fd', ['flight', 'director'], 'view'], 9: ['9', 'quality', ['graphics'], 'view'], 0: ['0', 'tour', ['the tour'], 'crew'], '-': ['−', '', ['throttle', 'down'], 'fly'], '=': ['=', '', ['throttle', 'up'], 'fly'], Backspace: ['Backspace', 'reset', ['start again'], 'view'],
  q: ['Q', '', ['yaw left'], 'fly'], w: ['W', '', ['nose down'], 'fly'], e: ['E', '', ['yaw right'], 'fly'], r: ['R', 'return', ['fly home'], 'crew'], t: ['T', 'approach', ['to the', 'hold point'], 'crew'], y: ['Y', 'sound', ['sound'], 'view'], u: ['U', '', ['up'], 'push'], i: ['I', '', ['fore'], 'push'], o: ['O', 'orbit', ['skip to', 'orbit'], 'crew'], p: ['P', 'dock', ['dock,', 'let go'], 'crew'],
  a: ['A', '', ['bank left'], 'fly'], s: ['S', '', ['nose up'], 'fly'], d: ['D', '', ['bank right'], 'fly'], f: ['F', 'moon', ['the Moon'], 'view'], g: ['G', 'gear', ['gear'], 'fly'], h: ['H', 'help', ['help'], 'view'], j: ['J', '', ['left'], 'push'], k: ['K', '', ['aft'], 'push'], l: ['L', '', ['right'], 'push'], Enter: ['Enter', 'walk', ['go aboard'], 'crew'],
  z: ['Z', 'full', ['full', 'throttle'], 'fly'], x: ['X', 'cut', ['cut', 'throttle'], 'fly'], c: ['C', 'deck', ['land on', 'the deck'], 'crew'], v: ['V', 'view', ['view'], 'view'], b: ['B', 'brake', ['brakes'], 'fly'], n: ['N', 'map', ['map'], 'view'], m: ['M', '', ['down'], 'push'], ',': [',', 'slower', ['time', 'slower'], 'view'], '.': ['.', 'faster', ['time', 'faster'], 'view'], ' ': ['Space', 'crew', ['the crew has it, or you have'], 'crew'],
};
const ROWS = [
  [0, ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', ['Backspace', 2]]],
  [1.5, ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', null, null, ['\\', 1.5]]],
  [1.75, ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', null, null, ['Enter', 2.25]]],
  [2.25, ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.']],
  [3.75, [[' ', 6.25]]],
];
const TINT = { fly: C.path, crew: C.guide, hold: '#c08af0', push: undefined, view: undefined };
// the pad's buttons as input.js numbers them (the standard mapping): [what it is called there, the command]
export const PAD = { 0: 'crew', 1: 'view', 2: 'sas-next', 3: 'gear', 4: 'slower', 5: 'faster', 8: 'brake', 9: 'orbit' };

export default function cockpit(book, { F, E, K, panels, model }) {
  book.part('The cockpit');
  const here = { where: { h: 0 }, now: ['T−00:20', '0 m', '0 m/s', '1.00 g'] };

  // ---- three ways to fly it
  book.page({ id: 'ways', title: 'Three ways to fly it', ...here, where: { h: 0, dark: true }, light: 0.1, draw: art(ways({ F, E }), 'The same flight three times: the crew’s, the crew’s to your orders, and yours'), body: [
    words(44, 106, 236, `<h3>Watch</h3><p>Press ${key('0')}. The crew flies the whole loop, one part after another, and says what it is doing. It takes about twelve minutes, because time runs up to a hundred times faster when nothing is happening. Touch the controls and they are yours.</p>`),
    words(44, 238, 236, `<h3>Give the orders</h3><p>Each of the crew’s jobs has a key. From wherever you are it will do the one you ask, or say why not. This is how to see any part you like, in any order.</p>`),
    words(44, 370, 236, `<h3>Fly it yourself</h3><p>${key('Space')} and it is yours; ${key('Space')} again and it is the crew’s, from wherever you have got to. Change hands as often as you like. When you take over, time drops back to one second a second.</p>`),
  ] });

  // ---- ten places to begin
  book.page({ id: 'begin', title: `${cap1(say(CARDS.length))} places to begin`, short: 'Places to begin', ...here, where: { h: 0, dark: true }, light: 0.1, strip: false, draw: art(begin({ F, E }), 'The start points along the flight, each with its number and what to press first'), body: [
    words(44, 90, 372, `<p>You need not climb to land. Press ${key('\\')} and then a number, and you are there, at the right speed, the drive already lit where it has to be.</p>`),
    words(448, 90, 372, `<p>On some the crew is flying: ${key('Space')} takes it. ${key('Backspace')} brings you back to the one you chose last, as often as it takes.</p>`),
  ] });

  // ---- the screen
  if (panels?.screen) book.page({ id: 'screen', title: 'The screen', plate: 'screen', level: 'h2', at: 'left:330pt;top:398pt', where: { h: 500000 }, strip: false, shade: art(`<rect width="864" height="576" fill="#06080c" fill-opacity="0.42"/>`), draw: art(screen(panels.screen), 'The screen as it stands in orbit'), body: screenWords() });

  // ---- the instruments, line by line
  if (panels?.screen) book.page({ id: 'readouts', title: 'The instruments', where: { h: 500000 }, now: strip9(panels.screen.s), draw: art(readouts(panels.screen)), body: readoutWords(panels.screen) });

  // ---- the keys
  book.page({ id: 'keys', title: 'Under your fingers', ...here, draw: art(keyboard(K), 'A keyboard, each key that does something named'), body: [
    words(44, 372, 236, `<h3>Fly</h3><p>In the air, the stick asks for a pitch and a bank, and the law holds what you leave it. Above the air there is nothing to bank against: the same keys turn the craft, and it stays as you leave it. The arrow keys fly too.</p>`),
    words(314, 372, 236, `<h3>Push</h3><p>The small thrusters push six ways. Hold one, and every second you are going half a metre a second faster. They cost no propellant, one of the few mercies here. They are for the last few hundred metres to the port.</p>`),
    words(584, 372, 236, `<h3>Order</h3><p>The magenta keys are the crew’s jobs, the violet ones what it keeps the nose on. A job the crew cannot do from here it refuses, and the screen says why (${see('refused')}).</p>`),
  ] });

  // ---- the pad
  book.page({ id: 'pad', title: 'In your hands', ...here, draw: art(gamepad(), 'A game pad, each stick, trigger and button named'), body: [
    words(448, 462, 372, `<p>Any pad your browser calls a standard one. Plug it in and press something: a browser does not see a pad until it has been touched.</p>`),
  ] });

  // ---- a stick, a throttle, pedals
  if (model?.sticks) book.page({ id: 'desk', title: 'With both hands and both feet', short: 'Stick and throttle', ...here, draw: art(desk(model.mesh, model.sticks), 'A throttle, a stick and pedals, with what the page takes each of their movements for'), body: [
    words(44, 92, 372, `<p>Plug it in and move it. The page guesses what each lever is for, from its name and from how it behaves in the hand: a stick springs back, a throttle stays.</p>`),
    words(448, 92, 372, `<p>If it guesses wrong, press ${key('/')} and choose <b>set it up by moving it</b>. It asks for each thing in turn, you do it, and it remembers.</p>`),
  ] });

  // ---- a phone
  if (panels?.phone) book.page({ id: 'touch', title: 'Under your thumbs', ...here, draw: art(phone(panels.phone), 'The page on a phone'), body: [
    words(44, 106, 220, `<p>On a phone the stick is under the left thumb and the throttle under the right. The six buttons between them are the ones you will want most; ${key('MORE')} opens the rest, and any of them shuts it again.</p><p>Drag anywhere else to look round the craft. Turn the phone on its side and the buttons go three across.</p>`),
    words(44, 262, 220, `<h3>What it leaves out</h3><p>Nothing. The whole flight can be flown on a phone, the walk too. It draws fewer pixels when the phone is slow, and says so at ${key('GFX')}.</p>`),
  ] });

  // ---- the flight director
  if (panels?.director) book.page({ id: 'director', title: 'The flight director', where: { h: 22900 }, now: [clockOf(panels.director.s.t), metres(panels.director.s.alt), `${panels.director.s.tas.toFixed(0)} m/s`, `${panels.director.s.g.toFixed(2)} g`], draw: art(director(panels.director), 'The primary flight display, enlarged and named'), body: directorWords(panels.director) });

  // ---- the map
  if (panels?.['map-orbit']) book.page({ id: 'map', title: 'The map', where: { h: 500000 }, now: state(E.end), draw: art(maps(panels), 'The map’s three views'), body: [
    words(44, 384, 252, `<h3>Orbit</h3><p>From above the Ring’s plane, north up. The blue line is where you would go if you did nothing. Burn forward and its far side rises; burn backward and it falls.</p>`),
    words(330, 384, 210, `<h3>Ring</h3><p>The Ring held still, ahead to the right, up to the top. Two craft in one orbit do not pass in straight lines. The dashed curve is your next lap.</p>`),
    words(562, 384, 258, `<h3>Ground</h3><p>The track you have flown, and the next lap and a half. Each lap falls further west, because the Earth turns while you are gone.</p>`),
  ] });
}
const clockOf = clock, strip9 = (s) => state({ ...s, g: s.g ?? 0 });

function ways({ F, E }) {
  const T = thin([...F.climb.track.filter((m) => m.t <= 752), ...F.loop.docking, ...F.loop.home].map((m) => [m.t, m.alt]), 8), out = [];
  const jobs = [['O', E.go.t + 25, 'to orbit'], ['T', E.orbit.t + 60, 'alongside'], ['P', E.docked.t - 220, 'dock'], ['C', E.docked.t + 160, 'the deck'], ['7', E.docked.t + 470, 'off it'], ['R', E.burn.t + 150, 'home']];
  [110, 242, 374].forEach((y, k) => {
    const f = frame({ x: [0, E.stopped.t], y: [0, 500000], at: [330, y + 30, 820, y + 96] }), pts = T.map(f.pt);
    out.push(stroke(line([[330, y + 96], [820, y + 96]]), { w: 0.35, c: C.soft, o: 0.6 }));
    if (k < 2) out.push(stroke(line(pts), { w: 1.2, c: C.ink, o: k ? 0.7 : 1 }));
    else out.push(glow(line(pts), { w: 1.7, c: C.path, reach: 9 }));
    if (k === 0) out.push(keycap(312, y + 78, '0', { h: 22, size: 10.4, c: C.guide, lit: 0.2 }), ...[0.12, 0.3, 0.52, 0.72, 0.9].map((t) => { const p = pts[Math.floor(t * (pts.length - 1))]; return dot(p[0], p[1], 1.8, C.ink); }));
    if (k === 1) jobs.forEach(([l, t, name], i) => {
      const m = T.reduce((a, b) => (Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a)), [x, py] = f.pt(m), kx = [344, 392, 446, 498, 542, 592][i], Y = y + 4;
      out.push(stroke(line([[x, py], [kx, Y + 11]]), { w: 0.35, c: C.guide, o: 0.9 }), dot(x, py, 2, C.guide), keycap(kx, Y, l, { h: 20, c: C.guide, lit: 0.2, w: l === 'Enter' ? 38 : 20 }), text(kx, Y - 15, name, { size: 9, anchor: 'middle', c: C.soft }));
    });
    if (k === 2) out.push(keycap(303, y + 78, 'Space', { h: 22, size: 9.4, c: C.path, lit: 0.2, w: 40 }));
  });
  return out;
}

// The start points as stations along the flight, in the order the page's own menu has them (web/src/scenes-cards.js), each led
// down to where on the flight it is. Those at the Ring that are not on this flight's own way hang from the Ring.
const cap1 = (w) => w[0].toUpperCase() + w.slice(1);
const cut = (t, w) => t.split(' ').reduce((r, q) => { if (r.length && `${r[r.length - 1]} ${q}`.length <= w) r[r.length - 1] += ` ${q}`; else r.push(q); return r; }, []);
function begin({ F, E }) {
  const all = [...F.climb.track.filter((m) => m.t <= 752), ...F.loop.docking, ...F.loop.home], y0 = lineOf({ h: 0 })(0), f = frame({ x: [0, E.stopped.t], y: [0, 500000], at: [44, 392, 820, y0] }), out = [], near9 = (t) => all.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a));
  out.push(glow(line(thin(all.map((m) => [f.X(m.t), f.Y(Math.max(0, m.alt))]), 0.08)), { w: 1.4, c: C.path, reach: 8 }));
  const ring = [f.X(E.docked.t), f.Y(E.docked.alt)], at9 = { [SCENE.runway]: E.go.t, [SCENE.aerobatics]: all.find((m) => m.alt > 3000).t, [SCENE.edge]: 299, [SCENE.orbit]: 792, [SCENE.entry]: 4780, [SCENE.final]: E.approach.t };
  out.push(dot(...ring, 7.5, C.night), ringAt(...ring, 7, { w: 1.2, c: C.ring }));
  const w = 776 / CARDS.length;
  CARDS.forEach((c, i) => {
    const x = 44 + i * w, st = F.starts[Object.keys(SCENE).find((q) => SCENE[q] === c.scene)], ready = Boolean(st), mine = ready && st.auto === 0, t = at9[c.scene], p = t === undefined ? [ring[0] + (i - 5.5) * 2.4, ring[1] - 6.6] : [f.X(t), f.Y(Math.max(0, near9(t).alt))], col = mine ? C.path : C.guide;
    out.push(`<g${ready ? '' : ' opacity="0.45"'}>`, keycap(x + 10, 174, String((i + 1) % 10), { h: 20, size: 10, c: col, lit: 0.22 }));
    cut(c.name, 13).forEach((r, j) => out.push(text(x, 202 + j * 13, r, { size: 11, c: '#fff' })));
    cut(c.where, 17).forEach((r, j) => out.push(text(x, 230 + j * 11, r, { size: 9 })));
    const first = c.press[0]; let kx = x; for (const k of first.key.split(' ')) { const kw = k.length > 1 ? k.length * 4.7 + 7 : 14; out.push(keycap(kx + kw / 2, 268, k, { h: 14, w: kw, size: 7.6 })); kx += kw + 2.5; }
    cut(ready ? first.does.split(';')[0] : 'not built yet', 16).forEach((r, j) => out.push(text(x, 286 + j * 10.4, r, { size: 8.8 })));
    out.push(stroke(line([[x + 10, 318], [x + 10, 330], [p[0], p[1] - (t === undefined ? 0 : 4)]]), { w: 0.4, c: col, o: 0.75 }));
    if (t !== undefined) out.push(dot(...p, 3.2, C.night), dot(...p, 2.1, col));
    out.push('</g>');
  });
  out.push(dot(50, y0 + 26, 2.4, C.path), text(58, y0 + 29.4, 'yours from the start', { size: 9 }), dot(154, y0 + 26, 2.4, C.guide), text(162, y0 + 29.4, 'the crew is flying', { size: 9 }));
  return out;
}

// the screen at its own size: 1,280 pixels of it across the page
function screen(p) {
  const k = PAGE.w / p.w;
  return `<g transform="scale(${n(k, 4)})" data-over="screen" data-tiny="1">${furniture(p.furniture)}</g>` + screenLeads(p, k);
}
const find = (p, id) => p.furniture.find((o) => o.id === id && o.op === 'box') ?? p.furniture.find((o) => o.id === id);
function screenLeads(p, k) {
  const out = [], at2 = (o, fx, fy) => [(o.x + o.w * fx) * k, (o.y + o.h * fy) * k];
  const top = find(p, 'top'), read = find(p, 'readouts'), fpm = find(p, 'fpm'), ring = find(p, 'target') ?? find(p, 'target-label'), b = (id) => find(p, id);
  const lead = (from, to) => out.push(stroke(line([from, ...to]), { w: 0.45, c: C.ink, o: 0.85 }), dot(from[0], from[1], 1.5, C.ink));
  lead(at2(top, 1, 0.5), [[300, at2(top, 1, 0.5)[1]]]);
  const r = at2(read, 1, 0.12); lead(r, [[326, r[1]]]);
  for (const [id] of [['btn-orbit'], ['btn-view'], ['btn-help']]) { const q = b(id); if (q) { const e = at2(q, 0, 0.5); lead(e, [[e[0] - 20, e[1]]]); } }
  return out.join('');
}
const screenWords = () => [
  words(306, 17, 250, '<p><b>Who is flying,</b> and what you can press next. If you read one thing on the screen, read this.</p>'),
  words(610, 62, 98, '<p style="text-align:right"><b>The crew’s jobs</b></p>'), words(600, 168, 108, '<p style="text-align:right"><b>The view and the clock</b></p>'), words(610, 293, 98, '<p style="text-align:right"><b>The page itself</b></p>'),
  words(332, 448, 262, `<p>As it stands in orbit. At the left, ${see('readouts', 'the instruments, line by line on page ')}. The amber diamond is the Ring, wherever you are, and how far. When you are moving, a blue ring with wings shows where to.</p>`),
];

// the readouts as they stood on the screen's page, a line at a time, and what each says
const LINES = [
  ['T+', 'The clock from the brakes’ release; how fast time is running; where the camera is.'],
  ['ALT', 'Your height, and how fast it is changing.'],
  ['SPD', 'Speed through the air, in metres a second and in Machs, and how hard the air pushes. In orbit there is no air to speak of; do not read it.'],
  ['ATT', 'Where the nose points: above the horizon, wings, compass.'],
  ['AERO', 'How far the nose is above, and beside, the way you are going; and what you weigh.'],
  ['ORB', 'Speed among the stars; the highest and lowest points of your path, and its tilt. While the lowest is below ground, you are still on your way up.'],
  ['ENG', 'Thrust, propellant left, gear.'],
  ['RING', 'How far the Ring is, whether you are closing, and how fast you move past it.'],
];
function readouts(p) {
  const out = [], rows = p.furniture.filter((o) => o.op === 'words' && o.id === 'readouts');
  LINES.forEach(([head], i) => {
    const o = rows.find((r) => r.str.startsWith(head)), y = 112 + i * 47;
    if (!o) throw new Error(`the readouts have no ${head} line`);
    if (i) out.push(stroke(line([[44, y - 21], [820, y - 21]]), { w: 0.3, c: C.soft, o: 0.45 }));
    out.push(text(44, y + 3, o.str.replace(/\s+$/, '').replace(/ {2,}/g, '   '), { size: 10.6, face: 'code', c: '#fff' }).replace('<text', '<text xml:space="preserve"'));
  });
  return out;
}
const readoutWords = () => LINES.map(([, says], i) => words(470, 112 + i * 47 - (says.length > 72 ? 15.6 : 8.2), 350, `<p style="line-height:1.38">${says}</p>`));

function keyboard(K) {
  const u = 776 / 15, h = 46, gap = 4, x0 = 44, y0 = 96, out = [];
  ROWS.forEach(([start, row], j) => {
    let x = start;
    for (const k of row) {
      const [name, w] = Array.isArray(k) ? k : [k, 1];
      if (name === null) { x += w; continue; }
      const [face, , does, whose, needs] = KEYS[name], dead = needs && !K.has[needs];
      out.push(cap(x0 + x * u, y0 + j * (h + gap + 1.6), w * u - gap, h, dead ? '' : face, dead ? [] : does, { tint: whose && TINT[whose], lit: dead ? 0.02 : whose === 'push' ? 0.26 : 0.13, o: dead ? 0.45 : 1 }));
      x += w;
    }
  });
  return out;
}

// A pad reduced to what the browser calls standard: two sticks, a cross, four buttons, two in the middle, four at the
// back, the way they are numbered there. Drawn flat, square and symmetrical; it is nobody's.
function gamepad() {
  const out = [], x0 = 262, x1 = 602, y0 = 196, y1 = 386, r = 46;
  const body = `M${x0 + r} ${y0}H${x1 - r}A${r} ${r} 0 0 1 ${x1} ${y0 + r}V${y1 - r}A${r} ${r} 0 0 1 ${x1 - r} ${y1}H${x0 + r}A${r} ${r} 0 0 1 ${x0} ${y1 - r}V${y0 + r}A${r} ${r} 0 0 1 ${x0 + r} ${y0}Z`;
  out.push(fill(body, { c: C.ink, o: 0.05 }), stroke(body, { w: 1, c: C.ink }));
  const L = (p, q, label, sub, anchor) => out.push(leader([p, ...q], label, { size: 10.4, sub, anchor, r: 1.6, subc: C.soft }));
  const box = (x, y, w, h, c) => out.push(el('rect', { x, y, width: w, height: h, rx: h / 2, fill: c, 'fill-opacity': 0.12, stroke: c, 'stroke-width': 0.9 }));
  box(x0 + 26, 172, 84, 14, C.ink); box(x1 - 110, 172, 84, 14, C.ink); box(x0 + 36, 146, 64, 18, C.path); box(x1 - 100, 146, 64, 18, C.path);
  for (const x of [374, 490]) out.push(ringAt(x, 336, 31, { w: 0.6, c: C.ink }), ringAt(x, 336, 22, { w: 1.1, c: C.path, bg: 'rgba(124,199,255,0.12)' }), ...[0, 1, 2, 3].map((i) => fill(line([[polar(x, 336, 28.5, (i * Math.PI) / 2)[0], polar(x, 336, 28.5, (i * Math.PI) / 2)[1]], polar(x, 336, 25, (i * Math.PI) / 2 + 0.09), polar(x, 336, 25, (i * Math.PI) / 2 - 0.09)], true), { c: C.ink, o: 0.8 })));
  const p = [316, 264], a = 9, b = 27;
  out.push(stroke(line([[p[0] - a, p[1] - b], [p[0] + a, p[1] - b], [p[0] + a, p[1] - a], [p[0] + b, p[1] - a], [p[0] + b, p[1] + a], [p[0] + a, p[1] + a], [p[0] + a, p[1] + b], [p[0] - a, p[1] + b], [p[0] - a, p[1] + a], [p[0] - b, p[1] + a], [p[0] - b, p[1] - a], [p[0] - a, p[1] - a]], true), { w: 0.9, c: C.ink }));
  const B = { 0: [548, 290], 1: [574, 264], 2: [522, 264], 3: [548, 238] };
  for (const [i, [x, y]] of Object.entries(B)) out.push(ringAt(x, y, 11.5, { w: 1, c: i === '0' ? C.guide : C.ink, bg: i === '0' ? 'rgba(255,106,213,0.16)' : 'none' }));
  for (const x of [410, 454]) out.push(el('rect', { x: x - 9, y: 226, width: 18, height: 9, rx: 4.5, fill: 'none', stroke: C.ink, 'stroke-width': 0.8 }));
  L([x0 + 40, 155], [[212, 138], [200, 138]], 'throttle down', 'left trigger', 'end'); L([x1 - 40, 155], [[652, 138], [664, 138]], 'throttle up', 'right trigger');
  L([x0 + 32, 179], [[212, 184], [200, 184]], 'time slower', undefined, 'end'); L([x1 - 32, 179], [[652, 184], [664, 184]], 'time faster');
  L([p[0] - b, p[1]], [[212, 258], [200, 258]], 'the small thrusters', 'fore, aft, left, right', 'end');
  L([352, 340], [[232, 430], [200, 430]], 'pitch and bank', 'left stick', 'end'); L([512, 340], [[632, 430], [664, 430]], 'yaw', 'right stick, sideways');
  L([559.5, 236], [[652, 222], [664, 222]], 'gear', 'the top one'); L([585.5, 264], [[652, 262], [664, 262]], 'view', 'the right one'); L([559, 293], [[652, 306], [664, 306]], 'the crew has it, or you have', 'the bottom one, A on most');
  const over = (from, x, y, label) => out.push(stroke(line([from, [x, y]]), { w: 0.35, c: C.soft, o: 0.8 }), dot(...from, 1.6, C.soft), text(x, y + (y < from[1] ? -5 : 12), label, { size: 10.4, c: C.ink, anchor: 'middle' }));
  over([522, 252.5], 492, 126, 'what the nose is held on'); over([410, 226], 388, 126, 'brakes'); over([454, 235], 432, 412, 'skip to orbit');
  return out;
}

function phone(p) {
  const k = 0.655, x0 = 386, y0 = 58, w = p.w * k, h = p.h * k, out = [];
  out.push(el('rect', { x: x0 - 7, y: y0 - 7, width: w + 14, height: h + 14, rx: 17, fill: '#04060a', stroke: C.ink, 'stroke-width': 0.9 }));
  out.push(`<svg x="${n(x0)}" y="${n(y0)}" width="${n(w)}" height="${n(h)}" viewBox="0 0 ${p.w} ${p.h}" data-over="phone" data-tiny="1">${furniture(p.furniture)}</svg>`);
  const P = (id, fx = 0.5, fy = 0.5) => { const o = find(p, id); return o ? [x0 + (o.x + o.w * fx) * k, y0 + (o.y + o.h * fy) * k] : null; };
  const lead = (from, to, label, sub, anchor) => from && out.push(leader([from, ...to], label, { size: 10, sub, anchor, r: 1.6 }));
  const right = x0 + w + 30;
  lead(P('top', 0.92, 0.5), [[right - 8, 74], [right, 74]], 'who is flying');
  lead(P('readouts', 0.8, 0.4), [[right - 8, 126], [right, 126]], 'the instruments', 'shortened to fit');
  lead(P('throttle', 0.6, 0.35), [[right - 8, 352], [right, 352]], 'throttle', 'slide it');
  lead(P('btn-more', 0.9, 0.5) ?? P('btn-faster', 0.9, 0.5), [[right - 8, 430], [right, 430]], 'everything else');
  lead(P('stick', 0.3, 0.5), [[x0 - 26, 440], [x0 - 34, 440]], 'the stick', undefined, 'end');
  return out;
}

// the display and its cues, as they stood when it was read, three times their size
function director(p) {
  const c = p.ink['fd-display'], out = [], ball = c.ops.find((o) => o.op === 'fill' && o.path.some((s) => s[0] === 'A') === false && o.clip), clipArc = c.ops.map((o) => o.clip).find(Boolean);
  const R = clipArc.path.find((q) => q[0] === 'A')[1] * c.k, cx = clipArc.path[0][1] * c.k - R, cy = clipArc.path[0][2] * c.k;   // the ball is a whole circle, drawn from its right
  const k = 124 / R, x9 = 440, y9 = 262, X = (x) => x9 + (x - cx) * k, Y = (y) => y9 + (y - cy) * k;
  const inPanel = (o) => (o.op === 'text' ? o.at[0] * c.k > cx - R - 24 && o.at[1] * c.k > cy - R - 40 : o.path.some((s) => s[0] !== 'Z' && s[s.length - 2] * c.k > cx - R - 24 && s[s.length - 1] * c.k > cy - R - 40));
  const panel = c.ops.find((o) => o.op === 'fill' && o.path.length > 8);
  out.push(`<g transform="translate(${n(x9 - cx * k)} ${n(y9 - cy * k)}) scale(${n(k, 4)})" data-over="pfd">${ink(c, { keep: (o) => inPanel(o) && o !== panel && !(o.op === 'stroke' && o.path === panel?.path) && JSON.stringify(o.path) !== JSON.stringify(panel?.path) })}</g>`);
  p.anchor = { cx, cy, R, k, X, Y, c };
  // where the cues stand, by the law that draws them (fd-hud.js, fdCues)
  const s = p.s, soft = (e, q) => (R * e) / (Math.abs(e) + q), ePitch = s.fdPitch - s.pitch, eBank = ((s.fdBank - s.roll + 540) % 360) - 180;
  const px = X(cx) + soft(eBank, 30) * k, py = Y(cy) - soft(ePitch, 10) * k, tx = X(cx + R + 48), tTop = Y(cy - R * 0.9), tBot = Y(cy + R * 0.9);
  const L = (from, to, label, sub, anchor) => out.push(leader([from, ...to], label, { size: 10, sub, anchor, r: 1.8 }));
  L([X(cx) - R * k * 0.55, py], [[276, py - 34], [262, py - 34]], 'the pitch it asks for', undefined, 'end');
  L([px, Y(cy) + R * k * 0.5], [[276, 392], [262, 392]], 'the bank it asks for', undefined, 'end');
  L([X(cx) - R * k * 0.4, Y(cy)], [[276, 306], [262, 306]], 'you', undefined, 'end');
  const bank = (deg, r) => { const t = (-deg * Math.PI) / 180 - Math.PI / 2; return [X(cx) + Math.cos(t) * r * k, Y(cy) + Math.sin(t) * r * k]; };
  L(bank(s.fdBank, R + 17), [[498, 92], [510, 92]], 'its bank, on the scale', 'put the white one under it');
  L([tx + 9 * k * 0.6, tBot - (tBot - tTop) * s.throttle], [[640, tBot - (tBot - tTop) * s.throttle + 26], [650, tBot - (tBot - tTop) * s.throttle + 26]], 'your throttle', `${(s.throttle * 100).toFixed(0)} %`);
  L([tx - 13 * k, tBot - (tBot - tTop) * s.fdThrottle], [[tx - 6, tTop - 26], [650, tTop - 26]], 'its throttle', `${(s.fdThrottle * 100).toFixed(0)} %`);
  return out;
}
const directorWords = (p) => [
  words(44, 96, 200, '<p>While you fly, the crew’s guidance goes on working out what it would do, and shows you. It does not touch the controls.</p>'),
  words(44, 424, 372, `<h3>Fly yourself onto it</h3><p>Put the yellow craft under the magenta cross. If the bar is above you, pull; if it is to the right, bank right. Set your throttle where its arrow points. That is all there is to it, and it will take you to orbit and bring you home.</p>`),
  words(448, 424, 372, `<h3>When the cross goes dashed</h3><p>You are above the air. The upright bar is now a heading: yaw toward it with ${key('Q')} ${key('E')}, and roll to its bank. ${key('8')} shows the director while the crew flies too, or puts it away.</p>`),
];

const PLACES = [[44, 96, 262], [330, 122, 210], [562, 162, 258]];   // where each view stands, and how wide
function maps(p) {
  const out = [];
  const names = ['map-orbit', 'map-ring', 'map-ground'];
  names.forEach((name, i) => {
    const c = p[name].ink.map, img = c.ops.find((o) => o.op === 'image');
    // the drawing itself, without the panel's tabs and its table of numbers
    const box = name === 'map-ground' && img ? [img.at[0] * c.k + c.x, img.at[1] * c.k + c.y, img.size[0] * img.k[0] * c.k, img.size[1] * img.k[1] * c.k] : [c.x + 8, c.y + 36, c.w - 16, c.h - 36 - 100];
    const side = Math.min(box[2], box[3]) * (name === 'map-orbit' ? 0.94 : 1), mid = [box[0] + box[2] / 2, box[1] + box[3] / 2];
    if (name === 'map-orbit') box.splice(0, 4, mid[0] - side / 2, mid[1] - side / 2, side, side);   // square, about its middle
    const s = PLACES[i][2] / box[2], H = box[3] * s, W0 = box[2] * s, x = PLACES[i][0], y = PLACES[i][1];
    const id = `mp${i}`, skip = c.ops.slice(0, 2); c.ops = c.ops.map((o) => (o.op === 'text' ? { ...o, str: o.str.replace(/\s*[←-⇿]\s*/g, '') } : o));   // its arrows are in no face of ours
    out.push(`<defs>${clip(id, `M${n(box[0])} ${n(box[1])}h${n(box[2])}v${n(box[3])}h${n(-box[2])}Z`)}</defs>`);
    const words2 = new Set(['ORBIT', 'RING', 'GROUND', 'N closes']), off = (o) => o.at[0] * c.k + c.x < box[0] || o.at[0] * c.k + c.x > box[0] + box[2] || o.at[1] * c.k + c.y < box[1] || o.at[1] * c.k + c.y > box[1] + box[3];
    out.push(`<g transform="translate(${n(x - box[0] * s)} ${n(y - box[1] * s)}) scale(${n(s, 4)})" data-over="map" data-tiny="1"><g clip-path="url(#${id})">${ink(c, { keep: (o) => !skip.includes(o) && !(o.op === 'text' && (off(o) || words2.has(o.str) || o.c === 'rgba(0,0,0,0.75)' || o.c === 'rgba(0, 0, 0, 0.75)')) })}</g></g>`);
    if (name === 'map-ring') out.push(el('rect', { x, y, width: W0, height: H, fill: 'none', stroke: C.soft, 'stroke-width': 0.35, 'stroke-opacity': 0.5 }));
  });
  return out;
}
