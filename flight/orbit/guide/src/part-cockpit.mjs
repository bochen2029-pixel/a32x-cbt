// part-cockpit.mjs: how it is flown. Three ways to fly it; the screen, explained on the screen; the keys, a pad, a
// phone; the flight director and the map taken apart. The displays are the page's own, read off it by panels.mjs.
// KEYS and PAD say what each key and button does; build-guide.test.mjs holds them to web/src/input.js. MIT.

import { art, clock, key, metres, number, say, see, state, steps, table, words } from './book.mjs';
import { frame, thin } from './chart.mjs';
import { PAGE } from './horizon.mjs';
import { desk, pad } from './hands.mjs';
import { furniture, ink } from './panels.mjs';
import { CARDS, SCENE } from '../../web/src/scenes-cards.js';
import { lineOf } from './horizon.mjs';
import { lay } from './part-craft.mjs';
import { RE, WE, orbitPlane } from './geo.mjs';
import { globeOf, lay as layLand } from './relief.mjs';
import { drawn } from './solid.mjs';
import { C, W, arc, at, cap, clip, keycap, curve, dim, dot, el, esc, fill, g, glow, leader, line, n, polar, porthole, ringAt, spark, stroke, svg, text } from './pen.mjs';

// key: [what the key's face says, the command input.js gives it ('' for the held ones), what it does, whose it is, the part
// of the core it waits for (facts.mjs, K.has)]
export const KEYS = {
  '`': ['`', 'tv', ['thrust', 'vectoring'], 'fly', 'vectoring'], '\\': ['\\', 'scenes', ['start', 'elsewhere'], 'view'], 1: ['1', 'sas0', ['hold', 'attitude'], 'hold'], 2: ['2', 'sas1', ['hold', 'prograde'], 'hold'], 3: ['3', 'sas2', ['hold', 'retrograde'], 'hold'], 4: ['4', 'sas3', ['hold on', 'the Ring'], 'hold'], 5: ['5', 'sas4', ['hold on', 'the port'], 'hold'], 6: ['6', 'sas5', ['hover over', 'the deck'], 'hold'],
  7: ['7', 'takeoff', ['deck', 'take-off'], 'crew'], 8: ['8', 'fd', ['flight', 'director'], 'view'], 9: ['9', 'quality', ['graphics'], 'view'], 0: ['0', 'tour', ['the tour'], 'crew'], '-': ['−', '', ['throttle', 'down'], 'fly'], '=': ['=', '', ['throttle', 'up'], 'fly'], Backspace: ['Backspace', 'reset', ['start again'], 'view'],
  q: ['Q', '', ['yaw left'], 'fly'], w: ['W', '', ['nose down'], 'fly'], e: ['E', '', ['yaw right'], 'fly'], r: ['R', 'return', ['fly home'], 'crew'], t: ['T', 'approach', ['to the', 'hold point'], 'crew'], y: ['Y', 'sound', ['sound'], 'view'], u: ['U', '', ['up'], 'push'], i: ['I', '', ['fore'], 'push'], o: ['O', 'orbit', ['skip to', 'orbit'], 'crew'], p: ['P', 'dock', ['dock,', 'let go'], 'crew'],
  a: ['A', '', ['bank left'], 'fly'], s: ['S', '', ['nose up'], 'fly'], d: ['D', '', ['bank right'], 'fly'], f: ['F', 'moon', ['the Moon'], 'view'], g: ['G', 'gear', ['gear'], 'fly'], h: ['H', 'help', ['help'], 'view'], j: ['J', '', ['left'], 'push'], k: ['K', '', ['aft'], 'push'], l: ['L', '', ['right'], 'push'], Enter: ['Enter', 'walk', ['go aboard'], 'crew'],
  z: ['Z', 'full', ['full', 'throttle'], 'fly'], x: ['X', 'cut', ['cut', 'throttle'], 'fly'], c: ['C', 'deck', ['land on', 'the deck'], 'crew'], v: ['V', 'view', ['view'], 'view'], b: ['B', 'brake', ['brakes'], 'fly'], n: ['N', 'map', ['map'], 'view'], m: ['M', '', ['down'], 'push'], ',': [',', 'slower', ['time', 'slower'], 'view'], '.': ['.', 'faster', ['time', 'faster'], 'view'], ' ': ['Space', 'crew', ['the crew has it, or you have'], 'crew'],
};
const ROWS = [
  [0, ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', ['Backspace', 2]]],
  [1.5, ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', 'blank[', 'blank]', ['\\', 1.5]]],
  [1.75, ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'blank;', "blank'", ['Enter', 2.25]]],
  [2.25, ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', 'blank/']],
  [3.75, [[' ', 6.25]]],
];
const TINT = { fly: C.path, crew: C.guide, hold: '#c08af0', push: undefined, view: undefined };
// the pad's buttons as input.js numbers them (the standard mapping): [what it is called there, the command]
export const PAD = { 0: 'crew', 1: 'view', 2: 'sas-next', 3: 'gear', 4: 'slower', 5: 'faster', 8: 'brake', 9: 'orbit' };

export default function cockpit(book, { F, E, K, panels, model }) {
  book.part('The cockpit');
  const here = { where: { h: 0 }, now: ['T−00:20', '0 m', '0 m/s', '1.00 g'] };

  // ---- three ways to fly it
  book.page({ id: 'ways', title: 'Three ways to fly it', where: { h: 0, dark: true }, light: 0.1, strip: 'level', draw: art(ways({ F, E }), 'The whole flight as one line, with the key that flies all of it, the keys that ask for its parts, and the one that takes it'), body: [
    words(566, 92, 254, `<h3>Watch</h3><p>${key('0')} and the crew flies the whole loop, saying what it is doing. About twelve minutes: time runs fast where nothing happens.</p>`),
    words(150, 344, 262, `<h3>Give the orders</h3><p>Each of the crew’s jobs has a key. Ask from wherever you are, in any order. It will do it, or say why not.</p>`),
    words(566, 300, 254, `<h3>Fly it yourself</h3><p>${key('Space')} and it is yours. ${key('Space')} again and it is the crew’s, from wherever you have got to. Take it as often as you like.</p>`),
  ] });

  // ---- ten places to begin, each through its own window
  book.page({ id: 'begin', title: `${cap1(say(CARDS.length))} places to begin`, where: { h: 0, dark: true }, light: 0.1, strip: 'level', draw: art(begin({ F }), 'Ten round windows, a photograph in each: the places a flight can start from'), body: [
    words(500, 38, 320, `<p>You need not climb to land. Press ${key('\\')} and a number, and you are there, at the right speed, the drive lit where it has to be. ${key('Backspace')} brings you back to it, as often as it takes.</p>`),
  ] });

  // ---- the screen
  if (panels?.screen) book.page({ id: 'screen', title: 'The screen', plate: 'screen', level: 'h2', at: 'left:330pt;top:398pt', where: { h: 500000 }, strip: false, shade: art(`<rect width="864" height="576" fill="#06080c" fill-opacity="0.42"/>`), draw: art(screen(panels.screen), 'The screen as it stands in orbit'), body: screenWords() });

  // ---- the instruments, each on what it measures
  if (panels?.aloft && model) book.page({ id: 'readouts', title: 'What the numbers are of', where: { globe: ALOFT.across, dark: true }, light: 0, strip: 'level', draw: art(aloft(panels.aloft, model, F), 'The craft on its way up, the Earth cut through under it, to scale, with each line of the instruments beside what it measures') });

  // ---- the keys
  book.page({ id: 'keys', title: 'Under your fingers', ...here, now: undefined, draw: art(keyboard(K), 'A keyboard from edge to edge, each key that does something named on it'), body: [
    words(44, 400, 236, `<h3>Blue flies</h3><p>In the air the stick asks for a pitch and a bank, and the craft holds what you leave it at. Above the air there is nothing to bank against: the same keys turn it, and it stays as you leave it. The arrow keys fly too.</p>`),
    words(314, 400, 236, `<h3>White pushes, and looks</h3><p><b>I J K L U M</b> are the small thrusters, six ways, half a metre a second for each second you hold one. They cost no propellant. The rest are for seeing: views, map, time.</p>`),
    words(584, 400, 236, `<h3>Magenta orders</h3><p>These are the crew’s jobs. Violet is what it keeps the nose on. A job it cannot do from here it refuses, and the screen says why (${see('refused')}).</p>`),
  ] });

  // ---- the pad
  if (model) book.page({ id: 'pad', title: 'In your hands', ...here, now: undefined, draw: art(pad(model.mesh), 'A game pad, each stick, trigger and button named'), body: [
    words(500, 38, 320, `<p>Any pad your browser calls a standard one. Plug it in and press something: a browser does not see a pad until it has been touched.</p>`),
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
  if (panels?.['map-orbit']) book.page({ id: 'map', title: 'The map', where: { h: 500000, dark: true }, now: state(E.end), draw: art([...oneBurn({ F, E }), ...maps(panels)], 'An orbit round the Earth, and what a hundred metres a second does to it either way; beside it the three views of the map as the screen shows them'), body: [
    words(44, 92, 190, `<p>${key('N')} shows it. ${key('Shift')} ${key('N')} turns to the next of its three views.</p><p style="margin-top:9pt">The one to learn is the first. In orbit you do not go where you point. You move the far side of your path.</p>`),
  ] });
}
// One orbit and two burns, to the globe's own scale: a hundred metres a second forward and the far side rises, as much backward and it
// falls. Two bodies; the numbers are Kepler's.
function oneBurn({ F, E }) {
  const mu = 3.986004418e14, r0 = RE + 500e3, v0 = Math.sqrt(mu / r0), dv = 100, other = (v) => { const a = 1 / (2 / r0 - (v * v) / mu); return { a, far: 2 * a - r0, t: 2 * Math.PI * Math.sqrt(a ** 3 / mu) }; }, up = other(v0 + dv), low = other(v0 - dv), round = other(v0), out = [];
  const cx = 420, cy = 270, R = 188, k = R / RE, pl = orbitPlane(E.orbit, E.docked), at0 = Math.PI * 0.5;   // the burn at the right, the far side at the left
  // the Earth as it is under the crew when they reach orbit: the axes among the stars, turned back by what the Earth has turned
  const w9 = WE * E.orbit.t, back = (v) => [v[0] * Math.cos(w9) + v[1] * Math.sin(w9), -v[0] * Math.sin(w9) + v[1] * Math.cos(w9), v[2]];
  const S = globeOf('globe', { ex: back(pl.ex), ey: back(pl.ey), nHat: back(pl.nHat) });
  out.push(`<defs><radialGradient id="sea-map" gradientUnits="userSpaceOnUse" cx="${cx - 60}" cy="${cy - 70}" r="${R * 1.3}"><stop offset="0" stop-color="#1c527c"/><stop offset="1" stop-color="#0a1c2e"/></radialGradient></defs>`, el('circle', { cx, cy, r: R, fill: 'url(#sea-map)' }), layLand(S, (x, y) => [cx + x * R, cy - y * R], { dim: 0.8, coast: 0.45 }), glow(arc(cx, cy, R, 0, 2 * Math.PI), { w: 0.8, c: '#6fb2ff', reach: 7, core: null }));
  const path = (o, a0 = 0, a1 = 2 * Math.PI) => { const e = Math.abs(o.far - r0) / (o.far + r0), per = o.far > r0 ? r0 : o.far, p = per * (1 + e), turn = o.far > r0 ? 0 : Math.PI, q = []; for (let i = 0; i <= 180; i++) { const f = a0 + ((a1 - a0) * i) / 180, r = p / (1 + e * Math.cos(f + turn)); q.push([cx + r * k * Math.cos(f), cy - r * k * Math.sin(f)]); } return q; };
  out.push(stroke(line(path(up)), { w: 1.3, c: C.go }), stroke(line(path(low)), { w: 1.3, c: C.fire ?? '#ff9a66', dash: '5 3' }), glow(line(path({ far: r0 })), { w: 1.6, c: C.path, reach: 8 }));
  const b = [cx + r0 * k, cy]; out.push(spark(...b, { r: 3, reach: 10 }), stroke(line([b, [b[0], b[1] - 44]]), { w: 1.5, c: C.go }), fill(line([[b[0], b[1] - 52], [b[0] - 4, b[1] - 42], [b[0] + 4, b[1] - 42]], true), { c: C.go }));
  out.push(text(b[0] - 30, b[1] + 4, 'burn here, 100 m/s', { size: 10.8, c: '#fff', anchor: 'end' }), stroke(line([[b[0] - 26, b[1]], [b[0] - 5, b[1]]]), { w: 0.5, c: C.ink }));
  const xu = cx - up.far * k, xl = cx - low.far * k; out.push(text(xu - 9, cy - 24, 'forward', { size: 12, c: '#fff', anchor: 'end' }), text(xu - 9, cy - 9, `${((up.far - r0) / 1000).toFixed(0)} km higher`, { size: 10.8, c: C.ink, anchor: 'end' }), text(xu - 9, cy + 24, 'backward', { size: 12, c: '#fff', anchor: 'end' }), text(xu - 9, cy + 39, `${((r0 - low.far) / 1000).toFixed(0)} km lower`, { size: 10.8, c: C.ink, anchor: 'end' }), text(xu - 9, cy + 54, `${((low.far - RE) / 1000).toFixed(0)} km up: nearly home`, { size: 10.8, c: C.soft, anchor: 'end' }));
  const late = up.t - round.t; out.push(...[`The higher path is the longer one: next time round you are`, `${say(late / 60)} minutes late. To catch what is ahead of you, slow down.`].map((t, i) => text(cx, cy + R + 38 + i * 14, t, { size: 10.8, c: C.ink, anchor: 'middle' })));
  return out;
}

const clockOf = clock, strip9 = (s) => state({ ...s, g: s.g ?? 0 });

// The whole loop, once, across the page: magenta where the crew flies it and blue where you have taken it.
function ways({ F, E }) {
  const all = [...F.climb.track.filter((m) => m.t <= 752), ...F.loop.docking, ...F.loop.home], y0 = lineOf({ h: 0 })(0), f = frame({ x: [20, E.stopped.t], y: [0, 500000], at: [44, 256, 820, y0] }), out = [], P = (t) => { const m = all.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)); return [f.X(m.t), f.Y(Math.max(0, m.alt - 3))]; };
  const yours = [[420, 660], [3900, 4900], [6750, 7600]], part = (a, b) => line(thin(all.filter((m) => m.t >= a && m.t <= b).map((m) => [f.X(m.t), f.Y(Math.max(0, m.alt - 3))]), 0.05));
  let at9 = 20; for (const [a, b] of [...yours, [E.stopped.t, E.stopped.t]]) { out.push(glow(part(at9, a), { w: 1.7, c: C.guide, reach: 8, light: 0.8 })); if (b > a) out.push(glow(part(a, b), { w: 2.6, c: C.path, reach: 12 })); at9 = b; }
  // all of it: the tour's key, and what it takes in
  const top = 208; out.push(stroke(`M44 ${top + 14}V${top}H820V${top + 14}`, { w: 0.7, c: C.guide }), keycap(432, top, '0', { h: 34, size: 16, c: C.guide, lit: 0.3 }));
  // the crew's jobs, each where it begins
  [['O', 250, 'to orbit'], ['T', 900, 'to the Ring'], ['P', 1440, 'dock'], ['C', 2050, 'the deck'], ['7', 2660, 'off the deck'], ['R', 3270, 'home']].forEach(([l, t, name]) => {
    const [x, y] = P(t); out.push(dot(x, y, 3.6, C.night), dot(x, y, 2.4, C.guide));
    if (l === 'O') { out.push(stroke(line([[x + 4, y], [x + 30, y]]), { w: 0.5, c: C.guide }), keycap(x + 44, y, l, { h: 28, size: 13.4, c: C.guide, lit: 0.28 }), text(x + 64, y + 3.8, name, { size: 11, c: C.ink })); return; }
    out.push(stroke(line([[x, y + 4], [x, y + 22]]), { w: 0.5, c: C.guide }), keycap(x, y + 36, l, { h: 28, size: 13.4, c: C.guide, lit: 0.28 }), text(x, y + 64, name, { size: 11, c: C.ink, anchor: 'middle' }));
  });
  for (const [a] of yours) { const [x, y] = P(a), up = y > 440; out.push(up ? stroke(line([[x, y - 24], [x, y - 3]]), { w: 0.5, c: C.path }) : '', keycap(up ? x : x + (a < 1000 ? 0 : 34), up ? y - 37 : y, 'Space', { h: 26, w: 50, size: 11, c: C.path, lit: 0.36 })); }
  out.push(dot(44, y0, 3, C.ink), dot(820, y0, 3, C.ink), text(44, y0 + 20, 'the runway', { size: 10, c: C.ink }), text(820, y0 + 20, 'the runway', { size: 10, c: C.ink, anchor: 'end' }), text(432, y0 + 20, 'the crew flies the magenta, and you the blue', { size: 10, anchor: 'middle' }));
  return out;
}

// The start points in the order the page's own menu has them (web/src/scenes-cards.js), each photographed where it leaves you.
const cap1 = (w) => w[0].toUpperCase() + w.slice(1);
const cut = (t, w) => t.split(' ').reduce((r, q) => { if (r.length && `${r[r.length - 1]} ${q}`.length <= w) r[r.length - 1] += ` ${q}`; else r.push(q); return r; }, []);
function begin({ F }) {
  const out = [], r = 62, step = 776 / 5;
  CARDS.forEach((c, i) => {
    const x = 44 + step * (i % 5) + step / 2, y = 176 + Math.floor(i / 5) * 212, name = Object.keys(SCENE).find((q) => SCENE[q] === c.scene), st = F.starts[name], mine = st && st.auto === 0, col = !st ? C.dark : mine ? C.path : C.guide;
    out.push(st ? porthole(x, y, r, `at-${name}`, { c: col, w: 1.6, wide: r * 3.2 }) : ringAt(x, y, r, { w: 1, c: C.dark, bg: '#0a0e14' }) + text(x, y + 3, 'not built yet', { size: 10, anchor: 'middle' }));
    out.push(keycap(x - r * 0.72, y + r * 0.72, String((i + 1) % 10), { h: 26, size: 13, c: col === C.dark ? C.ink : col, lit: 0.3 }));
    out.push(text(x, y + r + 22, c.name, { size: 13, face: 'text', c: '#fff', anchor: 'middle', weight: 600 }), text(x, y + r + 37, c.where.replace(/^(.{0,34}).*$/, '$1').replace(/, [^,]*$/, (q) => (c.where.length > 34 ? '' : q)), { size: 9.8, anchor: 'middle' }));
  });
  out.push(ringAt(560, 558.6, 4, { w: 1.6, c: C.path }), text(570, 562, 'yours from the start', { size: 10 }), ringAt(676, 558.6, 4, { w: 1.6, c: C.guide }), text(686, 562, 'the crew is flying: Space takes it', { size: 10 }));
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
  for (const [first, last, label] of [['btn-tour', 'btn-return', 'The crew’s jobs'], ['btn-view', 'btn-brake', 'The view and the clock'], ['btn-quality', 'btn-reset', 'The page itself']]) {   // each group of them, bracketed
    const a = b(first), z = b(last); if (!a || !z) throw new Error(`the screen has no ${a ? last : first}`);
    const x = Math.min(a.x, z.x) * k - 7, y0 = a.y * k, y1 = (z.y + z.h) * k; out.push(stroke(`M${n(x + 4)} ${n(y0)}H${n(x)}V${n(y1)}H${n(x + 4)}`, { w: 0.6, c: C.ink }), text(x - 7, (y0 + y1) / 2 + 4, label, { size: 10.8, face: 'text', c: '#fff', weight: 600, anchor: 'end' }));
  }
  return out.join('');
}
const screenWords = () => [
  words(306, 17, 250, '<p><b>Who is flying,</b> and what you can press next. If you read one thing on the screen, read this.</p>'),
  words(332, 448, 262, `<p>As it stands in orbit. At the left, ${see('readouts', 'the instruments, line by line on page ')}. The amber diamond is the Ring, wherever you are, and how far. When you are moving, a blue ring with wings shows where to.</p>`),
];

// The instruments six minutes into the climb, each line of them, as it stood on the screen (panels.mjs, aloft), beside the thing it
// measures: the Earth from the side, the craft's own way from there if nothing more were done, the Ring where it was. All to one scale but
// the craft, which is drawn large enough to see which way it points.
const ALOFT = { across: 2_160_000 };
const said = (p, head) => { const o = p.furniture.find((r) => r.op === 'words' && r.id === 'readouts' && r.str.startsWith(head)); if (!o) throw new Error(`the readouts have no ${head} line`); return o.str.replace(/\s+$/, '').replace(/ {2,}/g, '  '); };
function aloft(p, model, F) {
  const s = p.s, k = PAGE.w / ALOFT.across, yG = lineOf({ globe: ALOFT.across })(PAGE.w / 2), cx = PAGE.w / 2, D = Math.PI / 180, out = [];
  // the plane of its way: along (m from under the craft, round the Earth) and up, laid on the page with the craft over x9
  const x9 = 470, a9 = (x9 - cx) / k / RE, at9 = (th, r) => [cx + r * Math.sin(a9 + th) * k, yG + (RE - r * Math.cos(a9 + th)) * k], tilt = a9 / D;   // tilt: how far the ground under the craft leans on the page
  const c = at9(0, RE + s.alt), ray = (deg, len) => { const t = (deg - tilt) * D; return [c[0] + Math.cos(t) * len, c[1] - Math.sin(t) * len]; };
  // where it goes if the drive stops now: two bodies, from the state on the instruments
  const way = []; { const mu = 3.986004418e14; let r = RE + s.alt, th = 0, vr = s.vs, h = r * Math.sqrt(s.vorb ** 2 - s.vs ** 2); for (let i = 0; i < 4000 && r > RE - 2000; i++) { if (i % 10 === 0) way.push([th, r]); const dt = 0.5, ar = (h * h) / r ** 3 - mu / (r * r); vr += ar * dt; r += vr * dt; th += (h / (r * r)) * dt; } way.push([th, r]); }
  const top = way.reduce((a, b) => (b[1] > a[1] ? b : a)), land = way[way.length - 1], T = F.climb.track.filter((m) => m.t >= 20 && m.t <= s.t), me = T[T.length - 1];
  if (Math.abs(top[1] - RE - s.apo) > 3000) throw new Error(`the way drawn tops out at ${((top[1] - RE) / 1000).toFixed(1)} km and the instruments say ${(s.apo / 1000).toFixed(1)}`);
  const past = T.map((m) => at9(-(me.downrange - m.downrange) / RE, RE + Math.max(0, m.alt - 3))), ringAlt = 500e3;
  const orbit = []; for (let q = -0.2; q <= 0.2; q += 0.01) orbit.push(at9(q, RE + ringAlt));
  out.push(stroke(line(orbit), { w: 0.6, c: C.ring, o: 0.75, dash: '2 4' }));
  out.push(stroke(line(way.map(([th, r]) => at9(th, r))), { w: 1.2, c: C.path, dash: '6 4' }), glow(line(thin(past, 0.05)), { w: 1.8, c: C.path, reach: 10 }));
  // the air, as thick as it is: a line for every ten kilometres, as bright as what is over it presses
  const skin = []; for (let h = 100; h >= 2; h -= h > 30 ? 10 : 4) { const q = []; for (let x = -16; x <= PAGE.w + 16; x += 16) q.push([x, lineOf({ globe: ALOFT.across })(x) - h * 1000 * k]); for (let x = PAGE.w + 16; x >= -16; x -= 16) q.push([x, lineOf({ globe: ALOFT.across })(x)]); skin.push(fill(line(q, true), { c: '#6fb2ff', o: 0.052 })); }
  out.unshift(...skin);
  const code = (x, y, rows, does = [], { anchor = 'start' } = {}) => out.push(...rows.map((r, i) => text(x, y + i * 14.4, r, { size: 11.2, face: 'code', c: '#fff', anchor }).replace('<text', '<text xml:space="preserve"')), ...does.map((r, i) => text(x, y + (rows.length - 1) * 14.4 + 13.6 + i * 12.6, r, { size: 10.4, c: C.soft, anchor })));
  const split = (head, at2) => { const t = said(p, head), i = t.indexOf(at2); if (i < 0) throw new Error(`"${t}" has no ${at2}`); return [t.slice(0, i).trimEnd(), ' '.repeat(head.length + 1) + t.slice(i)]; };
  // the Ring, behind and above, on its own orbit
  const R = [s.ringE, s.ringN, s.ringU + RE], P = [s.siteE, s.siteN, s.siteU + RE], dt9 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], back = Math.acos(dt9(R, P) / Math.hypot(...R) / Math.hypot(...P)), ring = at9(-back, Math.hypot(...R));
  out.push(stroke(line([[c[0] - 14, c[1] - 4], [ring[0] + 10, ring[1] + 3]]), { w: 0.6, c: C.ring, dash: '4 3' }), el('ellipse', { cx: ring[0], cy: ring[1], rx: 3.4, ry: 9, fill: 'none', stroke: C.ring, 'stroke-width': 1.5 }), spark(ring[0], ring[1], { r: 0.6, c: C.ring, reach: 12 }));
  code(44, ring[1] - 62, [said(p, 'RING')], ['How far to the Ring, and how fast that is shrinking.', 'It is behind you, going three times as fast.']);
  if (Math.abs((s.vorb + s.ringRate * -1) / s.vorb - 3.1) > 0.4 && Math.abs(7617 / s.vorb - 3.1) > 0.2) throw new Error('the Ring no longer goes three times as fast');
  // straight down: the height
  const g9 = at9(0, RE); out.push(stroke(line([[c[0], c[1] + 14], [g9[0], g9[1] - 1]]), { w: 0.9, c: C.ink }), stroke(line([[g9[0] - 5, g9[1] - 1], [g9[0] + 5, g9[1] - 1]]), { w: 0.9, c: C.ink }));
  code(c[0] + 12, 494, [said(p, 'ALT')], ['How high, and how fast that is growing.']);
  // level, the nose, the way through the air
  const nose = s.pitch, go = s.pitch - s.alpha, arcAt = (r, a, b) => { const q = []; for (let i = 0; i <= 24; i++) q.push(ray(a + ((b - a) * i) / 24, r)); return line(q); }, N9 = 366, G9 = 268;
  out.push(stroke(line([ray(0, 36), ray(0, 318)]), { w: 0.6, c: C.soft, dash: '5 4' }), text(...ray(-1.9, 300), 'level', { size: 10, anchor: 'middle' }));
  out.push(stroke(line([ray(nose, 52), ray(nose, N9)]), { w: 0.9, c: C.ink }), stroke(arcAt(92, 0, nose), { w: 1, c: C.ink }), stroke(arcAt(236, go, nose), { w: 1.2, c: C.ink }), text(...ray(nose * 0.62, 101), 'pitch', { size: 10, c: C.ink }), text(...ray((nose + go) / 2 - 0.6, 243), 'α', { size: 12, face: 'code', c: C.ink }));
  const tip = ray(go, G9), u = [(tip[0] - c[0]) / G9, (tip[1] - c[1]) / G9]; out.push(stroke(line([ray(go, 30), ray(go, G9 - 6)]), { w: 1.8, c: C.path }), fill(line([tip, [tip[0] - u[0] * 11 - u[1] * 4.4, tip[1] - u[1] * 11 + u[0] * 4.4], [tip[0] - u[0] * 11 + u[1] * 4.4, tip[1] - u[1] * 11 - u[0] * 4.4]], true), { c: C.path }));
  const e = ray(nose, N9); code(e[0] - 12, e[1] - 8, [said(p, 'ATT')], ['Where the nose points: over the horizon, over the wings, round the compass.'], { anchor: 'end' });
  const col = 676, on9 = (deg2, x) => c[1] - Math.tan((deg2 - tilt) * D) * (x - c[0]);   // a column at the right, each line of it by the line it measures
  code(col + 14, on9(nose, col + 14) + 42, split('AERO', said(p, 'AERO').split('  ').pop()), ['The nose over the way you', 'go; and what you weigh.']);
  code(col + 14, 354, split('SPD', 'M '), ['Through the air.']);
  // the drive
  const turn = (nose - tilt) * D, view = { R: [Math.cos(turn), -Math.sin(turn), 0], U: [Math.sin(turn), Math.cos(turn), 0], F: [0, 0, 1] }, ship = drawn(model.stand({ gear: 0, probe: 0 }), view, { k: 2.9, at: c, res: 8 }), mouth = ship.P(model.S.mouth(1, {}).p), dir = [-Math.cos(turn), Math.sin(turn)], nx = -dir[1], ny = dir[0];
  for (const [w0, L, o] of [[4.4, 64, 0.16], [3.4, 50, 0.26], [2.4, 38, 0.5], [1.2, 28, 1]]) out.push(fill(line([[mouth[0] + nx * w0, mouth[1] + ny * w0], [mouth[0] - nx * w0, mouth[1] - ny * w0], [mouth[0] + dir[0] * L, mouth[1] + dir[1] * L]], true), { c: o === 1 ? '#fff' : '#8fc8ff', o }));
  out.push(lay(ship, { body: '#0a1220', w: 0.9 }));
  const j = [mouth[0] + dir[0] * 26, mouth[1] + dir[1] * 26]; out.push(stroke(line([[j[0] - 8, j[1] - 3], [400, 440], [392, 440]]), { w: 0.5, c: C.soft })); code(44, 444, [said(p, 'ENG')], ['How hard it pushes, and what is left to push with.']);
  // the path: its top, and where it would end
  const a1 = at9(top[0], top[1]), a2 = at9(land[0], RE); out.push(dot(...a1, 3.4, C.night), dot(...a1, 2.4, C.path), dot(...a2, 2.6, C.path), text(a1[0], a1[1] - 8, 'apo', { size: 10, c: C.ink, anchor: 'middle' }), text(746, 478, 'if you stopped now', { size: 10, c: C.ink }));
  { const [a, b] = split('ORB', 'apo'), [c9, d9] = [b.slice(0, b.indexOf('peri')).trimEnd(), b.slice(b.indexOf('peri'), b.indexOf('inc')).trimEnd()]; code(col + 14, 410, [a, c9, `${' '.repeat(c9.length - c9.trimStart().length)}${d9}`]); }
  code(490, 62, [said(p, 'T+')], ['The clock, from when the brakes let go; how fast time runs; whose eyes.']);
  return out;
}

// The desk's keys, edge to edge: those that fly in the pilot's blue, those that order the crew in its magenta, the rest dark. A key with
// nothing on it does nothing.
function keyboard(K) {
  const u = (PAGE.w + 6) / 15, h = 55, gap = 4, x0 = 2, y0 = 92, out = [];
  ROWS.forEach(([start, row], j) => {
    if (start) out.push(el('rect', { x: x0 - 8, y: y0 + j * (h + gap), width: start * u - gap + 8, height: h, rx: 4.5, fill: C.ink, 'fill-opacity': 0.035, stroke: C.ink, 'stroke-width': 0.4, 'stroke-opacity': 0.28 }));
    let x = start;
    for (const k of row) {
      const [name, w] = Array.isArray(k) ? k : [k, 1], X = x0 + x * u, Y = y0 + j * (h + gap), wide = w * u - gap;
      const [face, , does, whose, needs] = KEYS[name] ?? [String(name).startsWith('blank') ? '' : name, '', [], undefined], dead = !KEYS[name] || (needs && !K.has[needs]), tint = dead ? undefined : TINT[whose];
      out.push(el('rect', { x: X, y: Y, width: wide, height: h, rx: 4.5, fill: tint ?? C.ink, 'fill-opacity': dead ? 0.035 : tint ? 0.24 : 0.085, stroke: tint ?? C.ink, 'stroke-width': dead ? 0.4 : 0.7, 'stroke-opacity': dead ? 0.28 : 0.9 }));
      if (!dead) out.push(text(X + 6.5, Y + 16.5, face, { size: 12.6, face: 'mono', c: '#fff' }), ...[].concat(does).map((t, i, all) => text(X + 6.5, Y + h - 7 - (all.length - 1 - i) * 10.4, t, { size: 9.2, c: tint ? '#fff' : C.soft })));
      x += w;
    }
    const left = 15 - x; if (left > 0.05) out.push(el('rect', { x: x0 + x * u, y: y0 + j * (h + gap), width: left * u + 8, height: h, rx: 4.5, fill: C.ink, 'fill-opacity': 0.035, stroke: C.ink, 'stroke-width': 0.4, 'stroke-opacity': 0.28 }));
  });
  return out;
}

function phone(p) {
  const k = 0.655, x0 = 386, y0 = 58, w = p.w * k, h = p.h * k, out = [];
  out.push(el('rect', { x: x0 - 7, y: y0 - 7, width: w + 14, height: h + 14, rx: 17, fill: '#04060a', stroke: C.ink, 'stroke-width': 0.9 }));
  out.push(`<svg x="${n(x0)}" y="${n(y0)}" width="${n(w)}" height="${n(h)}" viewBox="0 0 ${p.w} ${p.h}" data-over="phone" data-tiny="1"><image href="{{plate:phone}}" x="0" y="0" width="${p.w}" height="${p.h}" preserveAspectRatio="xMidYMid slice"/>${furniture(p.furniture)}</svg>`);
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
  const k = 124 / R, x9 = 440, y9 = 250, X = (x) => x9 + (x - cx) * k, Y = (y) => y9 + (y - cy) * k;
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
  const said9 = c.ops.find((o) => o.op === 'text' && /^P -?\d/.test(o.str)); if (!said9) throw new Error('the director no longer gives its cue in figures');
  const fy = Y(said9.at[1] * c.k) - 3, fx = X(said9.at[0] * c.k) - (said9.align === 'center' ? said9.str.length * said9.size * c.k * k * 0.31 : 0); L([fx - 7, fy], [[276, fy + 4], [262, fy + 4]], 'the same, in figures', undefined, 'end');
  return out;
}
const directorWords = (p) => [
  words(44, 96, 200, '<p>While you fly, the crew’s guidance goes on working out what it would do, and shows you. It does not touch the controls.</p>'),
  words(44, 440, 372, `<h3>Fly yourself onto it</h3><p>Put the yellow craft under the magenta cross. If the bar is above you, pull; if it is to the right, bank right. Set your throttle where its arrow points. That is all there is to it, and it will take you to orbit and bring you home.</p>`),
  words(448, 440, 372, `<h3>When the cross goes dashed</h3><p>You are above the air. The upright bar is now a heading: yaw toward it with ${key('Q')} ${key('E')}, and roll to its bank. ${key('8')} shows the director while the crew flies too, or puts it away.</p>`),
];

const PLACES = [[676, 62, 144, 'ORBIT', 'the far side, and the near'], [676, 236, 144, 'RING', 'the Ring held still'], [676, 366, 144, 'GROUND', 'where you will be over']];   // where each view stands, how wide, its name and what for
function maps(p) {
  const out = [], names = ['map-orbit', 'map-ring', 'map-ground'];
  names.forEach((name, i) => {
    const c = p[name].ink.map, img = c.ops.find((o) => o.op === 'image');
    // the drawing itself, without the panel's tabs and its table of numbers
    const box = name === 'map-ground' && img ? [img.at[0] * c.k + c.x, img.at[1] * c.k + c.y, img.size[0] * img.k[0] * c.k, img.size[1] * img.k[1] * c.k] : [c.x + 8, c.y + 36, c.w - 16, c.h - 36 - 100];
    const side = Math.min(box[2], box[3]) * (name === 'map-orbit' ? 0.94 : 1), mid = [box[0] + box[2] / 2, box[1] + box[3] / 2];
    if (name === 'map-orbit') box.splice(0, 4, mid[0] - side / 2, mid[1] - side / 2, side, side);   // square, about its middle
    const s = PLACES[i][2] / box[2], H = box[3] * s, W0 = box[2] * s, x = PLACES[i][0], y = PLACES[i][1];
    const id = `mp${i}`, skip = c.ops.slice(0, 2), off = (o) => o.at[0] * c.k + c.x < box[0] || o.at[0] * c.k + c.x > box[0] + box[2] || o.at[1] * c.k + c.y < box[1] || o.at[1] * c.k + c.y > box[1] + box[3];
    out.push(`<defs>${clip(id, `M${n(box[0])} ${n(box[1])}h${n(box[2])}v${n(box[3])}h${n(-box[2])}Z`)}</defs>`);
    out.push(`<g transform="translate(${n(x - box[0] * s)} ${n(y - box[1] * s)}) scale(${n(s, 4)})" data-over="map" data-tiny="1"><g clip-path="url(#${id})">${ink(c, { keep: (o) => !skip.includes(o) && !(o.op === 'text') })}</g></g>`);
    if (i) out.push(el('rect', { x, y, width: W0, height: H, fill: 'none', stroke: C.soft, 'stroke-width': 0.45, 'stroke-opacity': 0.6 }));
    out.push(text(x, y + H + 15, PLACES[i][3], { size: 9.6, face: 'mono', c: '#fff' }), text(x + 52, y + H + 15, PLACES[i][4], { size: 9.8 }));
  });
  return out;
}
