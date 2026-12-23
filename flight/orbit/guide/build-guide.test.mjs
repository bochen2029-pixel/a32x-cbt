// The manual's promises. Its numbers are the core's and the README's; its drawings are the geometry they are drawn from; the
// keys it names are the page's; and the press stops for a page that is wrong. Each check that could pass by doing nothing is
// run a second time on something broken, and must refuse it. No photograph is taken here: that is build-guide.mjs's own
// run. MIT.
//
//   node --test flight/orbit/guide/build-guide.test.mjs        (npm ci in flight/orbit/guide first; the core built)

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDF_NAME, plateMark } from './build-guide.mjs';
import { EMBEDDED, FACES, fontCss, pdfFonts, pdfPages, print, sheet } from './src/bind.mjs';
import { Book, clock, say } from './src/book.mjs';
import { country } from './src/country.mjs';
import { cite, facts } from './src/facts.mjs';
import { header, defined } from './src/flight.mjs';
import { ACROSS_DEG, LINE_Y, PAGE, lineOf } from './src/horizon.mjs';
import { TITLE, manual } from './src/manual.mjs';
import { craftModel, heights, holds } from './src/model.mjs';
import { KEYS, PAD } from './src/part-cockpit.mjs';
import { PLATES, PLATE_NAMES } from './src/plates.mjs';
import { RING, onWheel } from './src/ring-art.mjs';
import { VIEWS, drawn, from, stand } from './src/solid.mjs';
import { Input } from '../web/src/input.js';

const here = dirname(fileURLToPath(import.meta.url)), orbit = join(here, '..');
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} against ${b}, more than ${tol} apart`);
const quiet = () => {}, out = join(here, 'out');
const panels = existsSync(join(out, 'panels.json')) ? JSON.parse(readFileSync(join(out, 'panels.json'), 'utf8')) : null;
const have = await facts({ out, log: quiet, world: process.env.MANUAL_WORLD ?? panels?.world }), { F, E, K } = have, model = await craftModel();
const land = await country({ out: existsSync(out) ? out : undefined }), whole = await manual(have, { extra: { panels, model, out: existsSync(out) ? out : undefined } });
const words = (html) => html.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<defs>[\s\S]*?<\/defs>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');

// ---- the numbers ------------------------------------------------------------------------------------------

test('the flights drawn are the flights the README describes', () => {
  const readme = readFileSync(join(orbit, 'README.md'), 'utf8').replace(/[*`]/g, '').replace(/\s+/g, ' ');
  const says = (words2, value, tol, what) => { assert.ok(readme.includes(words2), `the README no longer says "${words2}"`); near(value, Number(/-?[\d,]+\.?\d*/.exec(words2.slice(words2.search(/\d/)))[0].replace(/,/g, '')), tol, what); };
  says('753 s: 500.4 × 499.7 km', E.orbit.t, 0.5, 'the drive stops');
  says('4.39 t of 30', E.orbit.prop / 1000, 0.005, 'propellant in orbit');
  says('2,726 s (125 m/s)', E.burn.t, 0.6, 'the burn for home');
  says('7,652 s: 437 m past the threshold', E.touch.t, 0.6, 'the touch');
  says('437 m past the threshold', E.stopped.ret.tdAlong, 1, 'how far past the threshold');
  says('sinking 0.73 m/s', E.stopped.ret.tdSink, 0.005, 'how hard');
});

test('the crew’s deck landing and the walk are the README’s too', () => {
  cite('53.3', '53.3 mm'); near(F.foot.floor.along * 1000, 53.3, 0.1, 'a metre’s jump, mm spinward');
  near(F.foot.lobby.along, 38.5, 0.05, 'the lobby’s leap, m');
  near(-F.foot.drop.along * 1000, 37.7, 0.1, 'a dropped ball, mm antispinward');
  assert.ok(E.pad.deck.tdSink < K.deck.TOL_SINK && E.pad.deck.tdOff < K.deck.TOL_OFF_M, 'the landing drawn is a good one');
});

test('a quotation the README does not hold stops the build', () => {
  assert.equal(cite('706 kN'), '706 kN');
  assert.throws(() => cite('707 kN'), /does not say/);
  assert.throws(() => cite('706', 'the drive | 1.2 × the take-off weight, 705 kN'), /does not say/);
  assert.throws(() => cite('9', 'Nose 40° above the air’s flow'), /not in the words quoted/);
});

test('the clock printed is the one on the screen: T+ from the brakes’ release', () => {
  near(E.go.t, K.go, 0.6, 'the brakes let go');
  assert.equal(clock(K.go), 'T+00:00');
  assert.equal(clock(E.orbit.t), 'T+12:13');
  assert.equal(clock(E.touch.t), 'T+2:07:12');
  assert.equal(clock(0), 'T−00:20');
});

test('numbers in words are the numbers', () => {
  assert.deepEqual([0, 7, 12, 19, 20, 32, 66, 99].map(say), ['nought', 'seven', 'twelve', 'nineteen', 'twenty', 'thirty-two', 'sixty-six', 'ninety-nine']);
  assert.throws(() => say(120)); assert.throws(() => say(NaN));
});

// ---- the line ---------------------------------------------------------------------------------------------

test('the line is the horizon a level camera sees: the limb of a sphere, point by point', () => {
  // every direction to the limb makes one angle with the vertical, asin(R / (R + h)); so must the ray through each point of the line
  const R = 6371000, f = PAGE.w / 2 / Math.tan((ACROSS_DEG * Math.PI) / 360);
  const spread = (y, h) => { const want = Math.acos(R / (R + h)), at = []; for (let x = 0; x <= PAGE.w; x += 27) { const X = (x - PAGE.w / 2) / f, base = y(PAGE.w / 2), Y = (base - y(x)) / f - Math.tan(want); at.push(Math.asin(-Y / Math.hypot(1, X, Y)) - want); } return Math.max(...at.map(Math.abs)); };
  for (const h of [0, 2000, 10000, 124000, 500000]) assert.ok(spread(lineOf({ h }), h) < 1e-9, `at ${h} m the line leaves the limb by ${spread(lineOf({ h }), h)} rad`);
  assert.ok(spread((x) => lineOf({ h: 500000 })(x) + 0.4 * Math.sin(x / 90), 500000) > 1e-4, 'a line that wavers four tenths of a point is refused');
  for (const h of [0, 38600, 500000]) near(lineOf({ h })(PAGE.w / 2), LINE_Y * PAGE.h, 1e-9, 'every page has it at one height');
});

test('on the Ring the line is its floor: a circle of five kilometres, at the page’s own scale', () => {
  const span = RING.deck.arc, y = lineOf({ ring: K.floor, span }), k = PAGE.w / span, foot = y(PAGE.w / 2);
  for (const x of [0, 200, 500, 864]) { const m = (x - PAGE.w / 2) / k; near((foot - y(x)) / k, K.floor - Math.sqrt(K.floor ** 2 - m * m), 0.02, `the floor’s rise ${m.toFixed(0)} m along`); }
  assert.ok(y(0) < foot && lineOf({ h: 500000 })(0) > lineOf({ h: 500000 })(PAGE.w / 2), 'it turns over: up at the ends on the Ring, down in orbit');
});

// ---- the solid drawings -----------------------------------------------------------------------------------

const cube = () => { const s = { pos: [], nor: [], idx: [], bone: [], tone: [] }, face = (o, u, v, m) => { const b = s.bone.length; for (const [a, c] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { s.pos.push(...o.map((q, i) => q + a * u[i] + c * v[i])); s.nor.push(...m); s.bone.push(0); s.tone.push(0, 0, 0, 0); } s.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  face([1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 0, 0]); face([0, 0, 0], [0, 0, 1], [0, 1, 0], [-1, 0, 0]); face([0, 1, 0], [0, 0, 1], [1, 0, 0], [0, 1, 0]); face([0, 0, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0]); face([0, 0, 1], [1, 0, 0], [0, 1, 0], [0, 0, 1]); face([0, 0, 0], [0, 1, 0], [1, 0, 0], [0, 0, -1]); return s; };
const lengthOf = (d) => { let s = 0; for (const m of d.split('M').slice(1)) { const p = m.replace('Z', '').split('L').map((q) => q.trim().split(' ').map(Number)); for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); } return s; };

test('what is behind is left out: a cube shows nine edges of its twelve', () => {
  const k = 60, view = from(45, 35.264), r = drawn(stand(cube()), view, { k, at: [200, 200], hidden: true }), edge = k * Math.sqrt(2 / 3);
  near(lengthOf(r.edges) / edge, 9, 0.25, 'edges drawn'); near(lengthOf(r.hidden) / edge, 3, 0.25, 'edges left out');
  const thin = drawn(stand(cube(), { keep: () => true, cutBy: (p, c) => c[0] > 0.99 }), view, { k, at: [200, 200], hidden: true });
  assert.ok(lengthOf(thin.hidden) / edge < 2.5, 'with a face off, what was behind it shows');
});

test('the three views are the craft’s own size: from the numbers it is built from', () => {
  assert.ok(model, 'web/src has no craft-parts.js: the craft is not plain geometry yet');
  const { S } = model, k = 10, parked = model.stand({ probe: 0 }), box = (v) => { const [a, b, c, d] = drawn(parked, VIEWS[v], { k, at: [0, 0], res: 3 }).box; return [(c - a) / k, (d - b) / k]; };
  near(box('side')[0], S.LENGTH, 0.02, 'length'); near(box('above')[0], S.LENGTH, 0.02, 'length from above');
  near(box('ahead')[0], S.SPAN, 0.15, 'span, its lamps with it'); near(S.SPAN, K.span, 1e-9, 'and the core flies that span');
  near(drawn(model.stand({ probe: 1 }), VIEWS.side, { k, at: [0, 0], res: 3 }).box[2] / k, K.dock.PROBE_M, 0.02, 'the probe’s head is where docking looks for it');
  assert.ok(Math.abs(drawn(model.stand({ probe: 0, gear: 0 }), VIEWS.side, { k, at: [0, 0], res: 3 }).box[3] / k - 3) > 1, 'with its legs up it does not stand on the runway');
});

test('contours are at the heights they say, on the skin', () => {
  const { S } = model, list = heights(S, 0.25);
  assert.ok(list.length > 500);
  for (const [a, b] of list) for (const p of [a, b]) { near(p[1] / 0.25, Math.round(p[1] / 0.25), 1e-9, 'a whole number of steps'); near(S.topY(p[0], p[2]), p[1], 0.002, 'the skin there'); }
  near(holds(S, 0.05), holds(S, 0.1), 2, 'what the skin holds does not hang on how it is summed, m3');
});

test('the drive swings about its own joints: mouth aft, then straight down', () => {
  const { S } = model, a = S.mouth(1, { swivel: 0 }), b = S.mouth(1, { swivel: Math.PI / 2 });
  near(a.d[0], -1, 1e-9, 'aft'); near(b.d[1], -1, 1e-9, 'down'); near(a.p[0], S.MOUTH, 1e-9, 'where it was drawn');
  assert.ok(b.p[1] > S.GROUND, 'and clear of the ground');
});

// ---- the Ring ---------------------------------------------------------------------------------------------

test('the Ring drawn is the header’s Ring, and its floor is one g', () => {
  const h = header('orbit_core.h');
  for (const [mine, theirs] of [['floor', 'OC_RING_FLOOR_M'], ['width', 'OC_RING_WIDTH_M']]) near(RING[mine], defined(h, theirs), 0, mine);
  near((K.spin ** 2 * K.floor) / K.G0, 1, 0.001, 'g at the floor');
  const at = onWheel(100, 100, 0.01); assert.deepEqual(at(5000, 0).map((v) => Math.round(v * 1e6) / 1e6), [100, 50], 'spoke 0 is at the top'); assert.ok(at(5000, 0.1)[0] > 100, 'and spinward is clockwise');
});

test('one landing, twice: from the stars the coast is a straight line, from the floor it is not', () => {
  const L = F.deck.landing, coast = L.filter((m) => Math.round(m.deck.phase) === 3), t1 = L[L.length - 1].t;
  const stars = coast.map((m) => { const a = m.ring.a + K.spin * (m.t - t1); return [m.ring.r * Math.sin(a), m.ring.r * Math.cos(a)]; }), floor = coast.map((m) => [m.ring.r * Math.sin(m.ring.a), m.ring.r * Math.cos(m.ring.a)]);
  const bow = (p) => { const [a, b] = [p[0], p[p.length - 1]], L2 = Math.hypot(b[0] - a[0], b[1] - a[1]); return Math.max(...p.map((q) => Math.abs((q[0] - a[0]) * (b[1] - a[1]) - (q[1] - a[1]) * (b[0] - a[0])) / L2)) / L2; };
  assert.ok(bow(stars) < 0.004, `straight among the stars, to ${bow(stars)} of its length`); assert.ok(bow(floor) > 0.3, `bent over the floor, by ${bow(floor)}`);
  near(E.pad.ring.r, K.floor - 3, 0.5, 'and it ends with the wheels on the floor');
});

test('nothing falls straight: the leap is straight from outside, to a millimetre, and an arch from inside', () => {
  const p = F.foot.lobby.path.slice(1, -1), out2 = p.map((m) => { const a = m.a + K.spin * m.t; return [m.r * Math.sin(a), m.r * Math.cos(a)]; }), inn = p.map((m) => [m.r * Math.sin(m.a), m.r * Math.cos(m.a)]);
  const off = (q) => { const [a, b] = [q[0], q[q.length - 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return Math.max(...q.map((c) => Math.abs((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / L)); };
  assert.ok(off(out2) < 0.001, `straight to ${off(out2)} m`); assert.ok(off(inn) > 20, `an arch ${off(inn)} m high`);
});

test('the map is the land: its shores lie on the shore, and it has as much water and wood as the plan', () => {
  const { G } = land, inside = (l) => { let s = 0; for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }, area = (loops) => Math.abs(loops.reduce((s, l) => s + inside(l), 0));
  let water = 0, wood = 0; const col = new G.Column(), d = 23; for (let s = d / 2; s < G.ROUND; s += d) { col.set(s); for (let c = -G.LAND + d / 2; c < G.LAND; c += d) { const w = col.water(c); if (w > 0) water += d * d; else if (col.ground(c, w) === G.KIND.wood) wood += d * d; } }
  near(area(land.shores) / water, 1, 0.02, 'the water'); near(area(land.woods) / wood, 1, 0.03, 'the woods');
  const off = (by) => { const e = []; for (const l of land.shores) for (let i = 0; i < l.length; i += 7) { const [s, c] = l[i]; if (Math.abs(c) < G.LAND - 12 && s > 12 && s < G.ROUND - 12 && Math.abs(G.along(s, G.DECK_S)) > 790) e.push(Math.abs(G.waterAt(s + by, c))); } return e.sort((x, y) => x - y)[Math.floor(e.length * 0.95)]; };
  assert.ok(off(0) < 3, `the shore drawn is within 3 m of the shore, not ${off(0).toFixed(1)}`); assert.ok(off(60) > 8, 'and a map laid sixty metres out would be seen');
  assert.ok(land.villages.length >= 9 && land.villages.every((v) => G.land().houses.some((h) => Math.hypot(G.along(h.s, v.s), h.c - v.c) < 700)), 'every village named has houses');
});

// ---- the controls -----------------------------------------------------------------------------------------

/** The page's own Input with nothing behind it: press a key, and see what it asks for. */
function hands() {
  const on = {}, was = globalThis.window; globalThis.window = { addEventListener: (k, f) => { on[k] = f; } };
  const input = new Input({ addEventListener() {} });
  if (was === undefined) delete globalThis.window; else globalThis.window = was;
  const event = (key) => ({ key, code: '', repeat: false, shiftKey: false, target: null, preventDefault() {} });
  return { press: (key) => { input.commands = []; input.held.clear(); input.key(event(key), true); const c = [...input.commands], h = input.hands.throttle; input.hands.throttle = 0.5; const got = input.poll(0.1), v = { ...input.hands }; input.key(event(key), false); input.hands.throttle = h; return { commands: got ?? c, hands: v }; }, input };
}
const DOES = { w: ['pitch', -1], s: ['pitch', 1], a: ['roll', -1], d: ['roll', 1], q: ['yaw', -1], e: ['yaw', 1], i: ['tx', 1], k: ['tx', -1], l: ['ty', 1], j: ['ty', -1], m: ['tz', 1], u: ['tz', -1] };
const OWN = { tour: 'tour.js', sound: 'sound.js', map: 'map.js' };   // parts of the page that listen for their one key themselves
const quarrels = (keys) => {
  const h = hands(), out3 = [];
  for (const [k, [, command]] of Object.entries(keys)) {
    const r = h.press(k);
    if (OWN[command]) { const src = readFileSync(join(orbit, 'web', 'src', OWN[command]), 'utf8'), on = src.slice(src.indexOf("addEventListener('keydown'")).slice(0, 700); if (!on.includes(`e.key === '${k}'`)) out3.push(`${k}: ${OWN[command]} does not listen for it`); } else if (command) { if (!r.commands.includes(command)) out3.push(`${k}: the manual says ${command}, the page ${r.commands.join() || 'nothing'}`); } else if (DOES[k]) { const [axis, way] = DOES[k]; if (Math.sign(r.hands[axis]) !== way) out3.push(`${k}: ${axis} does not go ${way}`); } else if (k === '=' || k === '-') { if (Math.sign(r.hands.throttle - 0.5) !== (k === '=' ? 1 : -1)) out3.push(`${k}: the throttle does not move so`); } else out3.push(`${k}: nothing says what it does`);
  }
  return out3;
};

test('every key drawn does what it says, asked of the page’s own input', () => {
  assert.deepEqual(quarrels(KEYS), []);
  assert.equal(quarrels({ ...KEYS, g: ['G', 'brake', ['brakes'], 'fly'] }).length, 1, 'a key drawn wrong is found');
  assert.equal(quarrels({ w: KEYS.w, s: ['S', '', ['nose up'], 'fly'], y: ['Y', 'nothing-like-it', [], 'view'] }).length, 1);
});

test('every button of the pad does what it says', () => {
  const { input } = hands(), press = (i) => { const buttons = Array.from({ length: 16 }, (_, j) => ({ pressed: j === i, value: j === i ? 1 : 0 })); const pad = { mapping: 'standard', index: 0, axes: [0, 0, 0, 0], buttons }; const nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator'); Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [pad] } }); input.pads = []; input.hands.throttle = 0.5; const c = input.poll(0.1); if (nav) Object.defineProperty(globalThis, 'navigator', nav); else delete globalThis.navigator; return { c, h: { ...input.hands } }; };
  for (const [i, command] of Object.entries(PAD)) assert.deepEqual(press(Number(i)).c, [command], `button ${i}`);
  assert.ok(press(7).h.throttle > 0.5 && press(6).h.throttle < 0.5, 'the triggers are the throttle'); assert.ok(press(12).h.tx > 0 && press(15).h.ty > 0, 'the cross is the thrusters');
  assert.deepEqual(press(10).c, [], 'and a button the manual leaves out does nothing');
});

// ---- the book ---------------------------------------------------------------------------------------------

test('every photograph the book shows can be taken again, and every one that is taken is shown', () => {
  const shown = whole.pages.filter((p) => p.plate).map((p) => p.plate);
  assert.deepEqual(shown.filter((n) => !PLATE_NAMES.includes(n)), [], 'shown, and nobody knows how to take it');
  assert.deepEqual(PLATE_NAMES.filter((n) => !shown.includes(n)), [], 'taken, and never shown');
  for (const s of PLATES) { assert.match(s.query, /^(at|walk)=[\w.]+&?/, s.query); for (const x of s.shots) assert.ok(x.about.length > 8 && x.run, `${x.name} says what it is`); }
  const m = plateMark('page', 'pad'); assert.notEqual(m, plateMark('another page', 'pad')); assert.notEqual(m, plateMark('page', 'deck'), 'a mark is the page’s and the line’s');
});

test('every page can be found from the contents, and every reference in it is to a page', () => {
  const html = whole.html({ css: '', title: TITLE, plates: (n) => n }), contents = whole.pages.find((p) => p.id === 'contents').body.join('');
  for (const p of whole.pages) if (p.partName && !p.quietly && p.id !== 'contents') assert.ok(contents.includes(`href="#${p.id}"`), `${p.id} is not in the contents`);
  for (const m of contents.matchAll(/<a href="#([\w-]+)"><span>[^<]*<\/span><i>(\d+)<\/i>/g)) assert.equal(Number(m[2]), whole.numberOf(m[1]), `${m[1]} is not on page ${m[2]}`);
  for (const [, id] of html.matchAll(/<a [^>]*href="#([\w-]+)"/g)) assert.ok(whole.pages.some((p) => p.id === id), `a link to ${id}`);
  const b = new Book({ air: have.air.overhead }); b.page({ id: 'one', title: 'One', body: ['<a href="#two">page {{page:two}}</a>'] });
  assert.throws(() => b.html({ css: '', title: '', plates: String }), /no page named two/);
  assert.throws(() => b.page({ id: 'one', title: 'Again' }), /two pages named one/);
});

test('it says once, and plainly, that none of it exists', () => {
  const said = whole.pages.filter((p) => /no such craft/i.test([].concat(p.body).join(' ')));
  assert.equal(said.length, 1); assert.equal(said[0].title, 'None of this exists'); assert.equal(whole.numberOf(said[0].id), 2, 'before anything else');
  assert.match(words([].concat(said[0].body).join(' ')), /manual for flying at a desk/);
});

test('it asks nobody for anything: no script, and nothing from any network', () => {
  const html = whole.html({ css: fontCss() + sheet(), title: TITLE, plates: (n) => `file:///${n}` });
  assert.doesNotMatch(html, /<script|<iframe|@import/i);
  const far = [...html.matchAll(/(?:src|href)=["']?((?:https?:)?\/\/[^"') ]+)|url\(["']?((?:https?:)?\/\/[^"')]+)/gi)].map((m) => m[1] ?? m[2]);
  assert.deepEqual(far, []);
});

test('its typefaces are pinned to a version, free to embed, and in the provenance file', () => {
  const pkg = JSON.parse(readFileSync(join(here, 'package.json'), 'utf8')), row = readFileSync(join(orbit, '..', '..', 'docs', 'provenance.md'), 'utf8');
  for (const [name, family] of FACES) {
    const v = pkg.devDependencies[`@fontsource/${name}`]; assert.match(v ?? '', /^\d+\.\d+\.\d+$/, `${name} is pinned`);
    assert.match(readFileSync(join(here, 'node_modules', '@fontsource', name, 'LICENSE'), 'utf8'), /SIL OPEN FONT LICENSE/i, `${name} is under the OFL`);
    assert.ok(row.includes(`@fontsource/${name}`) && row.includes(v), `${family} ${v} has its row in docs/provenance.md`);
  }
});

test('the PDF’s pages and faces are counted right, and a stray face is known for one', () => {
  const pdf = Buffer.from('%PDF-1.4\n1 0 obj << /Type /Pages /Count 2 /Kids [2 0 R 3 0 R] >> endobj\n2 0 obj << /Type /Page /Parent 1 0 R >> endobj\n3 0 obj << /Type/Page /Parent 1 0 R >> endobj\n4 0 obj << /FontName /ABCDEF+EncodeSans-Regular >> 5 0 obj << /FontName/QWERTY+LiberationSerif >>\n%%EOF\n', 'latin1');
  assert.equal(pdfPages(pdf), 2); assert.deepEqual(pdfFonts(pdf), ['EncodeSans-Regular', 'LiberationSerif']);
  assert.deepEqual(pdfFonts(pdf).filter((f) => !EMBEDDED.test(f)), ['LiberationSerif']);
});

test('the press stops for a page that is wrong, and says what is wrong with it', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'manual-')), book = () => new Book({ air: have.air.overhead });
  const faultsOf = async (page) => { const b = book(), dir2 = mkdtempSync(join(dir, 'p-')); b.page({ id: 'p', title: 'A page', where: { h: 0, dark: true }, ...page }); const said = []; await print({ book: b, html: b.html({ css: fontCss() + sheet(), title: 't', plates: (n) => `file://${dir}/${n}.jpg`, loose: true }), out: dir2, name: 'p.pdf', strict: false, log: (s) => said.push(s) }); return said.filter((s) => /fault:/.test(s)).join('\n'); };
  const T = (x, y, s, size = 9) => `<svg class="d" viewBox="0 0 864 576" width="864pt" height="576pt"><text class="f-label" x="${x}" y="${y}" font-size="${size}" fill="#fff">${s}</text></svg>`;
  try {
    const [good, over, off, small, on, dead, plate, unfilled] = await Promise.all([{ draw: T(100, 200, 'one') }, { draw: [T(100, 200, 'one thing'), T(104, 201, 'another thing')] }, { draw: T(838, 200, 'off the edge of it') }, { draw: T(100, 200, 'tiny', 5) }, { draw: T(100, 526, 'on the line') }, { body: '<div class="t" style="left:50pt;top:100pt"><a href="#nowhere">there</a></div>' }, { plate: 'none' }, { draw: T(100, 200, `${undefined} m`) }].map(faultsOf));
    assert.equal(good, '', 'a good page passes');
    assert.match(over, /on top of each other/); assert.match(off, /runs off the page/); assert.match(small, /is 5\.0 pt, under/); assert.match(on, /lies on the line/); assert.match(dead, /a link to nothing: #nowhere/); assert.match(plate, /no plate "none"/); assert.match(unfilled, /was not filled in/);
    const b = book(); b.page({ id: 'p', title: 'A page', where: { h: 0, dark: true }, draw: T(100, 200, 'tiny', 5) });
    await assert.rejects(print({ book: b, html: b.html({ css: fontCss() + sheet(), title: 't', plates: String }), out: dir, name: 'p.pdf', log: quiet }), /not fit to print/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the PDF there is, if it has been made, is the whole book and light enough to send', { skip: existsSync(join(out, PDF_NAME)) ? false : 'not made yet: node flight/orbit/guide/build-guide.mjs' }, () => {
  const pdf = readFileSync(join(out, PDF_NAME)), text = pdf.toString('latin1');
  assert.ok(pdf.length < 40e6, `${(pdf.length / 1e6).toFixed(1)} MB`); assert.ok(pdfPages(pdf) >= 40);
  assert.deepEqual(pdfFonts(pdf).filter((f) => !EMBEDDED.test(f)), []); assert.match(text, /\/Outlines/); assert.match(text, /\/StructTreeRoot/); assert.match(text, /\/Subtype\s*\/Link/);
});
