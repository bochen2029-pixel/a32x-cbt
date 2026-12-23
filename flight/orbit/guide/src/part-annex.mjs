// part-annex.mjs: the engineering, short. What flies it, by weight; what it promises, read from INVARIANTS.md; what in it is
// real, what is ours and what is missing; how to run it; this book; and the back cover, the Ring, the runway and the craft
// at one scale. Every count is taken when the book is built. MIT.

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { art, esc, number, say, see, table, thousands, words } from './book.mjs';
import { cite } from './facts.mjs';
import { orbit } from './flight.mjs';
import { PAGE, lineOf } from './horizon.mjs';
import { C, arc, dim, dot, el, glow, line, n, polar, ringAt, spark, stroke, text } from './pen.mjs';
import { RING } from './ring-art.mjs';

const cap1 = (w) => w[0].toUpperCase() + w.slice(1);
const wrap = (t, w) => t.split(' ').reduce((r, q) => { if (r.length && (r[r.length - 1] + ' ' + q).length <= w) r[r.length - 1] += ` ${q}`; else r.push(q); return r; }, []);
const read = (...p) => readFileSync(join(orbit, ...p), 'utf8');
// what each file of the core is for, in a word or two; a file not named here goes by its own name
const DOES = {
  'return.cpp': 'the flight home', 'deck.cpp': 'the flight deck', 'walk.cpp': 'the walk', 'orbit_core.cpp': 'the climb, the air, the step', 'socp.cpp': 'the solver', 'dock.cpp': 'docking, and hitting things', 'deck_plan.cpp': 'the deck’s plans',
  'wind.cpp': 'the wind', 'sky.cpp': 'the Sun, Moon and stars', 'fd.cpp': 'the flight director', 'ring_air.cpp': 'the open Ring', 'tv.cpp': 'thrust vectoring', 'boom.cpp': 'the sound barrier', 'autoland.cpp': 'the autoland', 'scene.cpp': 'where to start',
};
const count = (dir, ext, re) => readdirSync(join(orbit, dir)).filter((f) => f.endsWith(ext)).reduce((s, f) => s + (read(dir, f).match(re) || []).length, 0);

/** The promises as INVARIANTS.md states them: [number, its first sentence]. */
export const promises = () => [...read('INVARIANTS.md').matchAll(/^\| (O\d+) \| \*\*(.+?)\*\*/gm)].map((m) => [m[1], m[2].replace(/`/g, '').replace(/[.,:]$/, '').replace(/'/g, '’')]);

export default function annex(book, { F, E, K, model }) {
  book.part('The annex');
  const BLACK = { h: 0, dark: true };

  // ---- the core, by weight, standing on the line
  const files = readdirSync(join(orbit, 'core')).filter((f) => f.endsWith('.cpp')).map((f) => [f, read('core', f).split('\n').length]).sort((a, b) => b[1] - a[1]), heads = readdirSync(join(orbit, 'core')).filter((f) => f.endsWith('.h')).reduce((s, f) => s + read('core', f).split('\n').length, 0);
  const total = files.reduce((s, f) => s + f[1], heads), big = files.filter((f) => f[1] >= 100), y0 = lineOf(BLACK)(0), pitch = 776 / big.length, S = [], tall = 292 / big[0][1];
  big.forEach(([f, lines], i) => {
    const x = 46.5 + i * pitch, h = lines * tall;
    S.push(i ? stroke(line([[x, y0], [x, y0 - h]]), { w: 5, c: '#cfe0f0', o: 0.9, cap: 'butt' }) : glow(line([[x, y0], [x, y0 - h]]), { w: 5, c: '#9fd0ff', reach: 9 }), ...wrap(DOES[f] ?? f, 13).map((r, j) => text(x - 2.5, y0 + 15 + j * 10.6, r, { size: 9, c: C.ink })));
    S.push(text(x - 2.5, y0 - h - 7, thousands(lines), { size: 8.6, face: 'mono' }));
  });
  const tests = count('test', '.cpp', /^\/\/ TEST: /gm), page = count('web/test', '.mjs', /^test\(/gm);
  book.page({ id: 'engine', title: 'What flies it', where: BLACK, light: 0.1, strip: false, draw: art(S, 'The parts of the core, each as tall as it is long in lines of code'), body: [
    words(44, 92, 300, `<p>A program of ${say(Math.round(total / 1000))} thousand lines, in C++, that has never heard of a screen. Fifty times a second it takes your hands and says where that leaves you. Everything you see is somebody else’s job.</p>`),
    words(376, 92, 300, `<p>It is built twice, once for the machine and once for a browser. Give the same build the same hands and it will fly the same flight, to the last bit, as often as you like. That is how a landing can be a test.</p>`),
    number(708, 92, String(tests + page), '', `tests, ${tests} of the core and ${page} of the page`, { w: 112, kind: 'chosen' }),
  ] });

  // ---- what it promises
  const P = promises(), cols = P.length > 22 ? 3 : 2, half = Math.ceil(P.length / cols), wide = (776 - 32 * (cols - 1)) / cols, pitch9 = Math.min(41, 380 / half);
  book.page({ id: 'promises', title: `${cap1(say(P.length))} promises`, where: BLACK, light: 0.1, body: [
    words(44, 90, 776, `<p>Whoever flies it, and however long. Each has a test, and each test has been broken on purpose once, to see it fail.</p>`),
    ...P.map(([no, s], i) => `<p class="t vow" style="left:${n(44 + Math.floor(i / half) * (wide + 32))}pt;top:${n(130 + (i % half) * pitch9)}pt;width:${n(wide)}pt${cols > 2 ? ';font-size:10.4pt' : pitch9 < 40 ? ';font-size:11.6pt' : ''}"><i>${no}</i>${esc(s)}.</p>`),
  ] });

  // ---- what is real
  const col = (x, head, rows) => `<div class="t real" style="left:${x}pt;top:108pt;width:236pt"><p class="head">${head}</p>${rows.map((r) => `<p>${r}.</p>`).join('')}</div>`;
  book.page({ id: 'real', title: 'What is real, and what is not', short: 'What is real', where: BLACK, light: 0.1, body: [
    col(44, 'Somebody measured it', [
      `The air: the ${cite('1976', 'the 1976 standard atmosphere to 86 km')} standard atmosphere, to 86 kilometres`,
      `The wind, when there is one: ${cite('MIL-F-8785C')}’s, with von Kármán’s gusts`,
      'The coastlines, the lakes and the towns’ lights: Natural Earth’s',
      `The stars, all ${cite('8,615', '8,615 real stars')} of them, and the Sun and the Moon where they are on the day`,
      'The runways, taxiways and terminals of Dallas/Fort Worth',
      'How a slender delta lifts: Polhamus. How a nose heats: Sutton and Graves',
    ]),
    col(314, 'We made it up', [
      'The craft, its shape, its weights and its manners',
      `The drive, by a factor of about ${say(K.isp / 450)}`,
      'The Ring, and everyone who might live there',
      'The clouds, and the colour of the land',
      'The crew, who are arithmetic',
    ]),
    col(584, 'It is not there', [
      'Hills: the Earth is smooth, and the field is flat',
      'Weather, but for the wind',
      'Anyone on the Ring but you',
      'Anything breaking that you did not break',
      'Fuel for the small thrusters, which are free',
    ]),
  ] });

  // ---- running it
  book.page({ id: 'running', title: 'Running it', where: BLACK, light: 0.1, body: [
    words(44, 96, 372, `<h3>Open it</h3><p>The whole thing is one file, <code>build-web/index.html</code>. Open it in a browser. It asks the network for nothing.</p>`),
    words(44, 166, 372, `<h3>Build it</h3><p>From the repository, once, about ten minutes:</p><pre style="margin-top:4pt">bash flight/orbit/tools/setup.sh</pre><p style="margin-top:9pt">Then test it:</p><pre style="margin-top:4pt">ctest --test-dir flight/orbit/build
ctest --test-dir flight/orbit/build-wasm
node --test flight/orbit/web/test/*.test.mjs</pre>`),
    words(44, 330, 372, `<h3>Fly it with no screen at all</h3><p>The crew to orbit, a line every ten seconds:</p><pre style="margin-top:4pt">flight/orbit/build/orbit_run 10 900</pre>`),
    words(448, 96, 372, `<h3>Ask for something at the door</h3><p>These go on the end of the address.</p>`),
    table(448, 136, 372, [
      ['?at=775', 'Start that many seconds into the crew’s flight. 775 is orbit, with the Ring ahead.'],
      ['?date=2026-12-24T03:00Z', 'Another day, another sky. The Sun, the Moon and the stars go where they will be.'],
      ['?q=low|medium|high', 'How much is drawn, if you would rather say than let it judge.'],
      ['?scene=hover', `Start at one of the ${say(10)} places (${see('begin')}), by its name.`],
      ['?walk=floor', 'Start on foot, on the Ring’s floor.'],
      ['?perf', 'How fast it is drawing, in a corner.'],
    ].map(([a, b]) => [`<td style="width:140pt"><code>${cite(a)}</code></td>`, b])),
    words(448, 330, 372, `<h3>Take it further</h3><p>The core is plain C++ with no strings on it, under the MIT licence. <code>handoff/</code> is a kit for building the flight again in Unreal Engine, from cold, on another machine.</p>`),
  ] });

  // ---- this book
  const flown = (F.climb.track[F.climb.track.length - 1].t + F.loop.docking[F.loop.docking.length - 1].t - F.loop.docking[0].t + E.stopped.t - E.letgo.t + E.pad.t - F.deck.landing[0].t + E.held.t - F.deck.takeoff[0].t) / 3600;
  book.page({ id: 'colophon', title: 'This book', where: BLACK, light: 0.1, body: [
    words(44, 96, 372, `<p>Nothing in it was drawn by hand. Every line was laid down by a program from the craft’s own geometry, the Ring’s own numbers and ${flown.toFixed(1)} hours of flying, done for this book by the core that flies the craft. When they change, it is printed again and the drawings change with them.</p>
      <p>The instruments were read off the screen as it drew them. The photographs were taken through its windows.</p>
      <p>A number that came from none of those, and is not written down in the repository, stops the press.</p>`),
    words(448, 96, 372, `<h3>Type</h3>`),
    `<div class="t" style="left:448pt;top:116pt;width:372pt"><p style="font:200 21pt/1.3 'Encode Sans Expanded';color:#fff">Encode Sans Expanded</p><p class="fine" style="margin:0">for what things are called, and how big they are</p>
      <p style="font:400 14pt/1.3 'Encode Sans';color:#fff;margin-top:9pt">Encode Sans <span style="font-family:'Encode Sans Semi Condensed'">and its Semi Condensed</span></p><p class="fine" style="margin:0">for what to do and why, and for the names on the drawings</p>
      <p style="font:400 14pt/1.3 'B612';color:#fff;margin-top:9pt">B612 0123456789</p><p class="fine" style="margin:0">for what the instruments say. It was made for cockpit screens</p>
      <p style="font:400 13pt/1.3 'JetBrains Mono';color:#fff;margin-top:9pt">JetBrains Mono α β</p><p class="fine" style="margin:0">for what the computer says, and for Greek</p>
      <p class="fine" style="margin-top:12pt">All four families are free, under the SIL Open Font License.</p></div>`,
    words(44, 372, 372, `<p class="fine">Twelve inches by eight, to be read in the dark. The program, the pictures and the words are under the MIT licence, like the craft. Nothing here is fit for navigation (${see('nothing')}).</p>`),
  ] });

  // ---- the back cover: at one to a hundred thousand
  const k = 72 / 0.0254 / 100000, cx = 432, cy = 262, R = RING.floor * k, B = [];
  B.push(ringAt(cx, cy, R, { w: 0.9, c: C.ring }));
  const x17 = cx + 196, top = cy - (K.home.RUNWAY_M / 2) * k;
  B.push(stroke(line([[x17, top], [x17, top + K.home.RUNWAY_M * k]]), { w: 0.9, c: C.ink, cap: 'butt' }), el('rect', { x: cx - 214 - 0.25, y: cy - 17.15 * k, width: 0.5, height: 34.3 * k, fill: C.path }), dot(cx - 214, cy, 0.5, C.path));
  B.push(text(cx - 214, cy + R + 36, 'the craft', { size: 9.4, anchor: 'middle' }), text(cx, cy + R + 36, 'the Ring', { size: 9.4, anchor: 'middle' }), text(x17, cy + R + 36, 'the runway', { size: 9.4, anchor: 'middle' }));
  book.page({ id: 'back', title: 'One to a hundred thousand', at: 'left:0;top:500pt;width:864pt;text-align:center;font-size:13pt', where: BLACK, bare: true, quietly: true, strip: false, draw: art(B, 'The craft, the Ring and the runway at one to a hundred thousand'), body: [] });
}
