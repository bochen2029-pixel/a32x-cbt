// part-front.mjs: what comes before the flight. The cover; that none of it exists; the flight as the contents; how to
// read a page; the three ways to fly. MIT.

import { art, clock, key, metres, number, see, thousands, words } from './book.mjs';
import { frame, thin } from './chart.mjs';
import { linePath, lineOf, PAGE } from './horizon.mjs';
import { C, W, arc, at, dot, el, esc, fill, glow, leader, line, n, ringAt, spark, stroke, text } from './pen.mjs';

export default function front(book, { F, E, K }) {
  book.part('');
  book.page({ id: 'cover', plate: 'cover', title: 'Runway to Ring', titleHtml: 'Runway<br>to Ring', at: 'left:46pt;top:40pt;font-size:60pt', where: { h: 500000 }, strip: false,
    alt: 'The spaceplane in orbit at sunrise, the Ring ahead of it and the Earth’s limb below',
    body: words(50, 180, 240, 'The flight manual', 'lede') });

  // ---- none of this exists
  book.page({ id: 'nothing', title: 'None of this exists', at: 'left:246pt;top:150pt', where: { h: 0, dark: true }, light: 0.07, tone: '#c9d6e2', strip: false,
    body: words(248, 214, 372, `<p class="lede">There is no such craft, and no such station. Nobody has built them, nobody has flown them, and no page here is fit to steer anything by. This is a manual for flying at a desk.</p>
      <p>What moves them is meant honestly. The Earth is round and turns. The air thins with height as the standard atmosphere says it does. An orbit keeps Kepler’s time, and a spinning wheel holds its people to its rim. One thing is made up, the drive, and ${see('drive', 'page ')} says by how much.</p>
      <p>So fly it as if it were there. The runway is.</p>`) });

  // ---- the flight, as the contents
  book.page({ id: 'contents', title: 'The flight', where: { h: 0, dark: true }, light: 0.08, strip: true, draw: [], body: [], late: (b) => contents(b, { F, E }) });

  // ---- how to read a page
  book.page({ id: 'reading', title: 'How to read a page', where: { h: 124000 }, now: ['T+05:10', '124 km', '2.05 km/s', '1.45 g'], draw: art(reading(), 'The line at six heights, the four colours and the three marks a number can carry'),
    body: [
      words(44, 96, 236, `<h3>The line</h3><p>One horizon runs through the book. It is what a level camera would see from where the flight is on that page: flat on the runway, bending as you climb, the edge of the world in orbit. On the Ring it turns over, because there the ground rises ahead of you and behind.</p>
        <h3>The strip</h3><p>On the line, at the right, is the flight at that page: the clock, the height, the speed, and what you weigh. The clock is the one on your screen. It starts when the brakes let go.</p>`),
      words(598, 96, 222, `<h3>The colours</h3><p>They are the cockpit’s. Learn them here and you can read the screen.</p>`),
      words(598, 296, 222, `<h3>The numbers</h3>`),
      words(616, 317, 204, `<p><b>Flown.</b> It came out of a flight, made for this book by the craft’s own computer.</p>`),
      words(616, 366, 204, `<p><b>Chosen.</b> Somebody put it in.</p>`),
      words(616, 400, 204, `<p><b>A limit.</b> Stay on this side of it.</p>`),
    ] });
}

function reading() {
  const out = [];
  // the line, six times: the same lens from six places
  const rows = [[{ h: 0 }, 'runway 17C', '0 m'], [{ h: 10000 }, 'where airliners are', '10 km'], [{ h: 38600 }, 'above the air', '38.6 km'], [{ h: 124000 }, 'this page', '124 km'], [{ h: 500000 }, 'orbit', '500 km'], [{ ring: 5000, span: 1500 }, 'the Ring’s floor', '1,500 m of it']];
  rows.forEach(([where, name, h], i) => {
    const x0 = 318, w = 236, y = 128 + i * 60, k = w / PAGE.w, f = lineOf(where), base = f(PAGE.w / 2), pts = [];
    for (let x = 0; x <= PAGE.w; x += 24) pts.push([x0 + x * k, y + (f(x) - base) * k + (where.ring ? 9 : 0)]);
    const c = where.ring ? C.ring : i === 0 ? '#a9cdf0' : '#6fb2ff';
    out.push(i === 3 ? glow(line(pts), { w: 1.2, c, reach: 8 }) : stroke(line(pts), { w: 1, c }));
    out.push(text(x0, y - 9, name, { size: 9.2, c: C.ink }), text(x0 + w, y - 9, h, { size: 8.4, face: 'mono', anchor: 'end' }));
  });
  // the colours
  [[C.path, 'where the craft goes'], [C.ring, 'the Ring'], [C.guide, 'what the guidance asks'], [C.go, 'inside the limits'], [C.ink, 'the things themselves']].forEach(([c, t], i) => {
    const y = 162 + i * 21;
    out.push(stroke(line([[598, y], [640, y]]), { w: i === 4 ? 0.5 : 1.6, c }), text(652, y + 3.2, t, { size: 9.8, c: C.ink }));
  });
  // the marks
  out.push(dot(602, 325.5, 2.6, C.ink), ringAt(602, 374.5, 2.5, { w: 0.8, c: C.ink }), stroke(line([[602, 403], [602, 413]]), { w: 1.7, c: C.ink, cap: 'butt' }));
  return out;
}

// The contents, on the flight itself: height against the clock, the crew's whole loop as the core flew it, and each
// part of the book hung from where it happens.
function contents(book, { F, E }) {
  const parts = [];
  for (const p of book.pages) { if (!p.partName || p.id === 'contents') continue; let q = parts.find((x) => x.name === p.partName); if (!q) parts.push(q = { name: p.partName, pages: [] }); q.pages.push(p); }
  const T = [...F.climb.track.filter((m) => m.t <= 752), ...F.loop.docking, ...F.loop.home], end = E.stopped.t;
  const f = frame({ x: [0, end], y: [0, 500000], at: [44, 372, 820, 512] }), out = [], pts = thin(T.map((m) => [f.X(m.t), f.Y(Math.max(0, m.alt))]), 0.08);
  out.push(glow(line(pts), { w: 1.4, c: C.path, reach: 8 }));
  const spots = [[E.go, 'brakes off'], [E.orbit, 'orbit'], [E.docked, 'the Ring'], [E.burn, 'tail first'], [E.interface, 'the air again'], [E.stopped, 'home']];
  for (const [m, name] of spots) {
    const x = f.X(m.t), y = f.Y(m.alt), last = m === E.stopped, first = m === E.go;
    out.push(dot(x, y, 3.4, C.night), dot(x, y, 2.1, m === E.docked ? C.ring : C.ink));
    if (m === E.docked) out.push(ringAt(x, y, 6.5, { w: 0.9, c: C.ring }));
    const up = first || last ? 24 : 15;
    out.push(text(x + (first ? 4 : 0), y + (m === E.interface ? -10 : first || last ? -12 : up + 4), name, { size: 8.8, c: C.ink, anchor: first ? 'start' : last ? 'end' : m === E.interface ? 'start' : 'middle' }));
    out.push(text(x + (first ? 4 : 0), y + (m === E.interface ? 1 : first || last ? -2.5 : up + 14.5), clock(m.t), { size: 7.8, face: 'mono', anchor: first ? 'start' : last ? 'end' : m === E.interface ? 'start' : 'middle' }).replace('<text', m === E.interface ? '<text dx="12"' : '<text'));
  }
  const body = [], cols = parts.length, gap = 14, w = (776 - gap * (cols - 1)) / cols;
  parts.forEach((q, i) => {
    const x = 44 + i * (w + gap);
    body.push(`<div class="t toc" style="left:${n(x)}pt;top:98pt;width:${n(w)}pt"><a href="#${q.pages[0].id}"><b>${esc(q.name)}</b></a>${q.pages.filter((p) => !p.quietly).map((p) => `<a href="#${p.id}"><span>${esc(p.short ?? p.title)}</span><i>${book.numberOf(p.id)}</i></a>`).join('')}</div>`);
  });
  return { draw: art(out, 'The height of the whole flight against its clock, from the runway to the runway'), body };
}
