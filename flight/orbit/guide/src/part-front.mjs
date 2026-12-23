// part-front.mjs: what comes before the flight. The cover; the reader's first twelve minutes, on the climb they are flown on; the
// whole flight on four pages with the book hung on it, which is the contents; and how to read a page. MIT.

import { art, clock, key, metres, say, see, state, thousands, words } from './book.mjs';
import { frame, thin } from './chart.mjs';
import { apart, isLand } from './geo.mjs';
import { linePath, lineOf, PAGE } from './horizon.mjs';
import { C, W, clip, dot, el, esc, fill, glow, keycap, line, linear, n, porthole, ringAt, spark, stroke, text } from './pen.mjs';
import { ribbon, strip } from './ribbon.mjs';

export const near = (T, t) => { let lo = 0, hi = T.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m].t <= t) lo = m; else hi = m; } return Math.abs(T[lo].t - t) < Math.abs(T[hi].t - t) ? T[lo] : T[hi]; };

export default function front(book, { F, E, K }) {
  book.part('');
  book.page({ id: 'cover', plate: 'cover', title: 'Runway to Ring', titleHtml: 'Runway<br>to Ring', at: 'left:46pt;top:40pt;font-size:60pt', where: { h: 500000 }, strip: false,
    alt: 'The spaceplane in orbit at sunrise, the Ring ahead of it and the Earth’s limb below',
    body: words(50, 180, 240, 'The flight manual', 'lede') });
  first(book, { F, E, K });
  whole(book, { F, E });

  // ---- how to read a page
  book.page({ id: 'reading', title: 'One line, one flight', where: { h: 124000 }, now: state(F.climb.track.find((m) => m.alt >= 124000)), draw: art(reading(), 'The line at six heights, the colours, and the three marks a number can carry'),
    body: [
      words(44, 92, 330, `<p>A line runs through this book. It is the horizon, as a level camera would see it from where the flight is on that page: flat on the runway, bending as you climb, the edge of the world in orbit. On the Ring it turns over, because there the ground rises ahead of you and behind.</p>`),
      words(490, 92, 330, `<p>On the line, at the right, is the flight at that page: the clock, the height, the speed, and what you weigh. The clock is the one on your screen and starts when the brakes let go. The landing on the deck is a second flight, and keeps its own time.</p>`),
    ] });
}

// The line at six heights, all through one point, as the book's own lens draws them; the colours; the marks.
function reading() {
  const out = [], y0 = 262, rows = [[{ ring: 5000, span: 1500 }, 'the Ring’s floor', '1,500 m of it', 262, -58], [{ h: 0 }, 'runway 17C', '0 m', 498, 116], [{ h: 10000 }, 'where airliners are', '10 km', 542, 99], [{ h: 38600 }, 'above the air', '38.6 km', 586, 82], [{ h: 124000 }, 'this page', '124 km', 630, 65], [{ h: 500000 }, 'orbit', '500 km', 674, 48]];
  for (const [where, , , at9] of rows) {
    const f = lineOf(where), base = f(PAGE.w / 2), pts = []; for (let x = -8; x <= PAGE.w + 8; x += 16) pts.push([x, y0 + (f(x) - base)]);
    out.push(where.h === 124000 ? glow(line(pts), { w: 1.6, c: '#6fb2ff', reach: 10 }) : stroke(line(pts), { w: where.ring ? 1.5 : 1.1, c: where.ring ? C.ring : where.h ? '#6fb2ff' : '#cfe4fa' })); rows.find((r) => r[0] === where).y = y0 + f(at9) - base;
  }
  for (const r of rows) { const [, name, h, x, dy] = r, y = y0 + dy; out.push(stroke(line([[x, r.y], [x, y + (dy < 0 ? 4 : -9)]]), { w: 0.45, c: C.soft }), dot(x, r.y, 1.9, C.ink), text(x + (dy < 0 ? 0 : 6), y, name, { size: 10.6, c: C.ink, anchor: dy < 0 ? 'middle' : 'start' }), dy < 0 ? '' : text(820, y, h, { size: 8.8, face: 'mono', anchor: 'end' })); }
  // the colours, as they are in the cockpit
  const Y = 436, key9 = [[C.path, 'where the craft goes'], [C.ring, 'the Ring; on a dial, not yet'], [C.guide, 'what the guidance asks'], [C.go, 'inside the limits'], [C.alarm, 'past them'], [C.symbol, 'you, on a dial']];
  key9.forEach(([c, t], i) => { const x = 44 + (i % 3) * 152, yy = Y + Math.floor(i / 3) * 30; out.push(stroke(line([[x, yy], [x + 22, yy]]), { w: 2.4, c, cap: 'butt' }), text(x + 30, yy + 3.4, t, { size: 10, c: C.ink })); });
  // what a number is
  [['flown', 'it came out of a flight, made for this book'], ['chosen', 'somebody put it in'], ['a limit', 'stay on this side of it']].forEach(([a, b], i) => { const x = 526, yy = Y + i * 22; out.push(i === 0 ? dot(x, yy, 2.9, C.ink) : i === 1 ? ringAt(x, yy, 2.7, { w: 0.9, c: C.ink }) : stroke(line([[x, yy - 6], [x, yy + 6]]), { w: 2, c: C.ink, cap: 'butt' }), text(x + 14, yy + 3.4, a, { size: 10.4, c: '#fff' }), text(x + 62, yy + 3.4, b, { size: 10 })); });
  return out;
}

// ---- the first twelve minutes, on the crew's own climb: what to press, at the moment to press it ------------------------------------
function first(book, { F, E, K }) {
  const T = F.climb.track, y0 = lineOf({ h: 0 })(0), f = frame({ x: [0, 780], y: [0, 500000], at: [44, 132, 806, y0] }), out = [], P = (t) => { const m = near(T, t); return [f.X(m.t), f.Y(Math.max(0, m.alt - 3))]; };
  const pts = thin(T.filter((m) => m.t <= 775).map((m) => [f.X(m.t), f.Y(Math.max(0, m.alt - 3))]), 0.06);
  out.push(glow(line(pts), { w: 1.8, c: C.path, reach: 11 }));
  for (let m = 0; m <= 12; m++) { const x = f.X(20 + m * 60); out.push(stroke(line([[x, y0 + 4], [x, y0 + (m % 3 ? 7 : 10)]]), { w: 0.5, c: C.soft }), m % 3 ? '' : text(x, y0 + 22, m ? `${m} min` : '0', { size: 8.6, face: 'mono', anchor: 'middle' })); }
  // each: when; the key; how high its flag stands; what it does. The first four hang over the runway, the rest stand under the climb
  const say9 = [
    [0, null, 150, 'Do nothing.', 'You are on runway 17C with the brakes on, and the crew has the controls. In twenty seconds they let go.'],
    [48, 'V', 222, 'Look.', 'The next view: the cockpit, then from the Ring, then behind her again. Drag to look round; the wheel comes closer.'],
    [150, 'Space', 294, 'Take her.', 'Nothing happens. She goes on doing what she was doing until you move something. Try the arrow keys.'],
  ];
  const cut = (t, w) => t.split(' ').reduce((r, q) => { if (r.length && `${r[r.length - 1]} ${q}`.length <= w) r[r.length - 1] += ` ${q}`; else r.push(q); return r; }, []);
  const flag = (t, k, y, head, body, wide) => {
    const [x, py] = P(t); out.push(stroke(line([[x, py - 3.4], [x, y + (k ? 14 : -9)]]), { w: 0.5, c: C.soft, o: 0.75 }), dot(x, py, 3.6, C.night), dot(x, py, 2.3, C.ink));
    const w = k ? Math.max(28, k.length * 7 + 15) : 0; if (k) out.push(keycap(x + w / 2 - 0.3, y, k, { h: 28, w, size: 13, c: C.path, lit: 0.24 })); else out.push('');
    const tx = x + (k ? w + 11 : 11); out.push(text(tx, y + 0.5, head, { size: 13.4, face: 'text', c: '#fff', weight: 600 }), ...cut(body, wide).map((r, i) => text(tx, y + 15.6 + i * 14.4, r, { size: 10.8, face: 'text', c: '#d3dce4' })));
  };
  for (const [t, k, y, head, body] of say9) flag(t, k, y, head, body, [62, 54, 40][Math.round((y - 150) / 72)]);
  // under the climb
  const under = (t, k, dx, dy, head, body, wide) => { const [x, py] = P(t), w = Math.max(28, k.length * 7 + 15), kx = x + dx, ky = py + dy; out.push(stroke(line([[x, py + 3.4], [x, ky - 14]]), { w: 0.5, c: C.soft, o: 0.75 }), dot(x, py, 3.6, C.night), dot(x, py, 2.3, C.ink), keycap(kx, ky, k, { h: 28, w, size: 13, c: k === 'P' ? C.guide : C.ink, lit: 0.24 })); const tx = kx + w / 2 + 11; out.push(text(tx, ky - 1, head, { size: 13.4, face: 'text', c: '#fff', weight: 600 }), ...cut(body, wide).map((r, i) => text(tx, ky + 15.6 + i * 14.4, r, { size: 10.8, face: 'text', c: '#d3dce4' }))); };
  under(335, 'Space', 14, 46, 'Give her back.', 'The crew goes on from wherever you have got to. Change hands as often as you like.', 38);
  under(480, '.', 0, 50, 'Hurry.', 'Time runs up to a hundred times faster. Comma slows it again.', 40);
  under(640, 'P', 0, 64, 'Dock.', 'Once you are in orbit. The crew does it, and then Enter goes aboard.', 26);
  const end = P(E.orbit.t); out.push(ringAt(end[0], end[1], 7, { w: 1.2, c: C.ring }), dot(...end, 2.4, C.ink), text(end[0] - 13, end[1] - 13, 'orbit, 500 km up', { size: 10.4, c: C.ink, anchor: 'end' }));
  if (Math.round((E.orbit.t - 20) / 60) !== 12) throw new Error('the climb is no longer twelve minutes');
  book.page({ id: 'first', title: 'Your first twelve minutes', where: { h: 0, dark: true }, light: 0.13, strip: 'level', now: undefined, draw: art(out, 'The climb to orbit against the clock, with what to press on the way'), body: [
    words(44, 84, 620, `<p>It opens on the runway, about to go. Here is the climb it is about to make, and what to press on the way.</p>`),
    words(610, 448, 210, `<p>${key('Backspace')} is the runway again. ${key('0')} is the whole loop, flown for you, with words.</p>`),
  ] });
}

// ---- the whole flight by the clock, over four pages, one long drawing cut at the page's edge, and the book hung on it ---------------
const PLACES = [   // land under the track, and where to look for it: the drawing finds when the flight is over each
  ['Texas', 32.7, -95.4], ['the Southeast', 32.3, -88], ['Namibia', -20.2, 14.9], ['South Africa', -26.0, 28.6], ['Western Australia', -21.4, 117.6], ['Arnhem Land', -13.2, 131.3], ['New Guinea', -6.1, 142.3], ['California', 36.6, -120.6], ['New Mexico', 34.6, -105.6],
];
export const SEAS = [['the Atlantic', 12, -36], ['the Indian Ocean', -32.4, 66], ['the Pacific', 15, 171]];
const HUNG = [   // the parts of the book: [its name, the page of the four, the window's middle, the photograph in it, where in the photograph, the list's place]
  { part: 'The craft', p: 0, at: [376, 158], plate: 'craft', w: 134 }, { part: 'The cockpit', p: 0, at: [518, 158], plate: 'screen', w: 122 }, { part: 'The climb', p: 0, at: [676, 158], plate: 'mach1', w: 144 },
  { part: 'The Ring', p: 1, at: [44, 158], plate: 'ring', cols: 2 }, { part: 'Aboard', p: 1, at: [382, 158], plate: 'floor' },
  { part: 'Home', p: 2, at: [600, 96], plate: 'entry', w: 176 }, { part: 'The annex', p: 3, at: [600, 96], plate: 'home', w: 176 },
];
function whole(book, { F, E }) {
  const T = [...F.climb.track.filter((m) => m.t <= 752), ...F.loop.docking, ...F.loop.home], pages = 4, t0 = -85, t1 = E.stopped.t + 105, ks = (PAGE.w * pages) / (t1 - t0), X = (t) => (t - t0) * ks;
  const base = 398, Y = (h) => base - (Math.max(0, h) / 500000) * 286, line0 = lineOf({ h: 0 })(0), half = 780e3, mid = 458, up = T.map((m) => ({ ...m, y: Y(m.alt - 3) }));
  const heavy = (m) => (m.t < 20.5 || m.ret?.touched > 0.5 ? 1 : Math.min(2.2, m.g)), along = Array.from({ length: Math.round((T[T.length - 1].t - 20) / 4) + 1 }, (_, i) => near(up, 20 + i * 4)), body9 = (grow, a, b) => {   // the line, as thick as you are heavy
    const P = along.map((m) => [X(m.t), m.y, heavy(m)]).filter((p) => p[0] > a - 30 && p[0] < b + 30), L = [], R = []; if (P.length < 2) return '';
    P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = 0.42 + 1.25 * p[2] + grow, nx = (-(b[1] - a[1]) / l) * w, ny = ((b[0] - a[0]) / l) * w; L.push([p[0] + nx, p[1] + ny]); R.push([p[0] - nx, p[1] - ny]); });
    return line([...L, ...R.reverse()], true);
  };
  const S = strip(T, { t0, t1, half }), under = ribbon(S, { X, mid, half, k: 48 / half, id: 'whole', x0: -20, x1: PAGE.w * pages + 20 });
  const find = (la, lo, name, least, land) => { const m = T.reduce((a, b) => (apart(b.lat, b.lon, la, lo) < apart(a.lat, a.lon, la, lo) ? b : a)); if (apart(m.lat, m.lon, la, lo) > least) throw new Error(`the flight does not pass over ${name}`); if (isLand(la, lo) !== land) throw new Error(`${name} is ${land ? 'not land' : 'land'} there`); return [name, m.t]; };
  const names = [...PLACES.map(([name, la, lo]) => find(la, lo, name, 260e3, true)), ...SEAS.map(([name, la, lo]) => find(la, lo, name, 300e3, false))];
  // the day over the line: the air lit from the side the Sun is on, as deep as it is
  const day = (deep) => { const p = []; for (let i = 0; i <= 300; i++) { const t = t0 + ((t1 - t0) * i) / 300; p.push([X(t), base - deep * Math.max(0, Math.min(1, (S.high(t, 0) + 7) / 16))]); } return line([[X(t0) - 20, base], ...p, [X(t1) + 20, base]], true); };
  const ev = (m, name, dx, dy, o = {}) => ({ m, name, dx, dy, ...o });
  const events = [
    ev(E.rotate, 'the runway', 5, -34), ev(E.mach1, 'Mach 1', 5, -82), ev(E.thin, 'above the air', 5, -138), ev(E.orbit, 'the drive stops: orbit, 500 km up', 4, 20),
    ev(E.caught, 'the Ring', -10, 24, { c: C.ring, anchor: 'end' }), ev(E.burn, 'tail first, and burn', 0, 22, { anchor: 'middle' }), ev(E.interface, 'the air again', 0, -26, { anchor: 'middle' }),
    ev(E.hottest, 'hottest', 4, -40), ev(E.heaviest, 'heaviest', 0, -70, { anchor: 'middle' }), ev(E.terminal, 'the glide', 6, -40), ev(E.touch, 'down', -4, -74, { anchor: 'end' }),
  ];
  const cap1 = (w) => w[0].toUpperCase() + w.slice(1), felt = F.loop.home.find((m) => m.t > E.interface.t && m.g >= 0.1);
  if (Math.round((E.interface.t - E.orbit.t) / 60) !== 66) throw new Error('the words say sixty-six minutes of weighing nothing, and the flight does not');
  if (Math.abs((E.approach.t - E.terminal.t) / 60 - 15) > 1.5) throw new Error('the glide is no longer a quarter of an hour');
  const titles = ['Two hours and eight minutes', 'Half a world of falling', 'Over the Pacific, the air begins', 'Down, on the runway you left'], total = (E.stopped.t - E.go.t) / 60;
  if (Math.round(total) !== 128) throw new Error(`the flight takes ${total.toFixed(1)} minutes, not two hours and eight`);
  const notes = [
    'The whole flight on four pages, and the book hung on it. The line is how high you are, and as thick as you are heavy. Under it is the land you pass over, by day and by night.',
    `From the end of the push to the first of the air is an hour and six minutes, and you weigh nothing. In all of it the drive runs for ${say(E.coast.t - E.burn.t)} seconds.`,
    `${cap1(say((E.interface.t - E.coast.t) / 60))} minutes after that burn the air begins, too thin to feel. It is ${say((felt.t - E.interface.t) / 60)} minutes more before you weigh a tenth of what you do at home.`,
    `The air takes ${say((E.terminal.t - E.interface.t) / 60)} minutes to use up what the drive took ${say((E.orbit.t - E.go.t) / 60)} to give you. Then a quarter of an hour of gliding, and you are standing still.`,
  ];
  for (let p = 0; p < pages; p++) {
    const a = p * PAGE.w, seen = (x, m = 0) => x > a - m && x < a + PAGE.w + m;
    book.page({ id: `end${p + 1}`, title: titles[p], quietly: true, where: { h: 0, dark: true }, light: 0.02, strip: 'level', late: (b) => {
      const inner = []; for (const deep of [96, 80, 67, 56, 46.5, 38, 30.5, 24, 18, 12.5, 7.5, 3]) inner.push(fill(day(deep), { c: '#6fb2ff', o: 0.046 }));
      for (const h of [100, 200, 300, 400]) inner.push(stroke(line([[a - 5, Y(h * 1000 + 3)], [a + PAGE.w + 5, Y(h * 1000 + 3)]]), { w: 0.3, c: C.soft, o: 0.2 }));
      inner.push(stroke(line([[a - 5, base], [a + PAGE.w + 5, base]]), { w: 0.6, c: '#9cc9f0', o: 0.7 }), under.replace(/"(sea-whole)"/g, `"$1${p}"`).replace('url(#sea-whole)', `url(#sea-whole${p})`), stroke(line([[a - 5, mid], [a + PAGE.w + 5, mid]]), { w: 0.7, c: C.path, o: 0.85 }));
      for (const [grow, o] of [[9, 0.035], [6, 0.05], [3.4, 0.08], [1.6, 0.14]]) inner.push(fill(body9(grow, a, a + PAGE.w), { c: C.path, o }));
      inner.push(fill(body9(0, a, a + PAGE.w), { c: C.path }));
      for (let m = 0; m <= 128; m += 1) { const x = X(20 + m * 60); if (!seen(x)) continue; inner.push(stroke(line([[x, line0 + 3], [x, line0 + (m % 10 ? m % 5 ? 4.6 : 7 : 9)]]), { w: 0.45, c: C.soft })); if (m % 10 === 0) inner.push(text(x, line0 + 20, m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` : m ? `${m} min` : '0', { size: 8.4, face: 'mono', anchor: 'middle' })); }
      for (const [name, t] of names) if (seen(X(t), -8)) { const x = X(t), dark = S.high(t, 0) < -4; inner.push(text(x, mid + (dark ? 40 : 40), name, { size: 9.4, c: '#f1f6f3', anchor: x - a < 40 ? 'start' : x - a > PAGE.w - 50 ? 'end' : 'middle' }).replace('<text', '<text stroke="#071019" stroke-width="2.4" stroke-opacity="0.6" paint-order="stroke" data-over="map"')); }
      for (const e of events) {
        const x = X(e.m.t), y = Y(e.m.alt - 3); if (!seen(x)) continue;
        const down = e.dy > 0, ty = y + e.dy, an = e.anchor ?? 'start';
        inner.push(stroke(line([[x, y + (down ? 4 : -4)], [x, ty + (down ? -10 : 14)]]), { w: 0.45, c: C.soft }), dot(x, y, 3.6, C.night), dot(x, y, 2.3, e.c ?? C.ink), e.c ? ringAt(x, y, 6.4, { w: 1, c: e.c }) : '', text(x + e.dx, ty, e.name, { size: 10.2, c: C.ink, anchor: an }), text(x + e.dx, ty + 11.8, clock(e.m.t), { size: 8.6, face: 'mono', anchor: an }));
      }
      const out = [`<defs>${clip(`e2e${p}`, `M0 0H${PAGE.w}V${PAGE.h}H0Z`)}</defs><g clip-path="url(#e2e${p})"><g transform="translate(${n(-a)} 0)">${inner.join('')}</g></g>`], body = [words(...[[44, 82, 262], [560, 252, 260], [44, 82, 330], [44, 82, 380]][p], `<p>${notes[p]}</p>`)];
      // the parts of the book, each through its own window
      for (const q of HUNG.filter((h) => h.p === p)) {
        const list = b.pages.filter((g) => g.partName === q.part && !g.quietly && g.title); if (!list.length) continue;
        const [x, y] = q.at, r = 21, w = q.w ?? 142, rows = Math.ceil(list.length / (q.cols ?? 1)); if (q.plate) out.push(porthole(x + r, y + r, r, q.plate, { c: q.part === 'The Ring' || q.part === 'Aboard' ? C.ring : C.ink }));
        body.push(`<a class="t part" href="#${list[0].id}" style="left:${n(q.plate ? x + 2 * r + 11 : x)}pt;top:${n(y + 9)}pt">${esc(q.part)}</a>`);
        for (let k = 0; k * rows < list.length; k++) body.push(`<div class="t toc" style="left:${n(x + k * (w + 18))}pt;top:${n(y + (q.plate ? 2 * r + 13 : 46))}pt;width:${w}pt">${list.slice(k * rows, (k + 1) * rows).map((g) => `<a href="#${g.id}"><span>${esc(g.title)}</span><i>${b.numberOf(g.id)}</i></a>`).join('')}</div>`);
      }
      return { draw: art(out, 'The whole flight by the clock: its height, the land beneath, and the parts of this book where they happen'), body };
    } });
  }
}
