// The page's front: the title says what this is and gives three things to press; every button stands in one named panel with
// the key that does the same; a job of the crew's is offered where the core takes it and nowhere else; what is under a
// phone's thumbs; and a person who has never seen it takes off by doing only what the hint line says. return-view.js draws
// with three.js, which this test takes from flight/web's packages, and the flights need the core as WebAssembly. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createRequire, register } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { AUTO, Core, PH, SAS } from '../src/core.js';
import { DECK_OUT } from '../src/deck-hud.js';
import { DOCK_OUT } from '../src/dock-hud.js';
import { GROUPS, KEYS, SHOWS, lit, offers, thumbs, waitLine } from '../src/front.js';
import { LIFT_MS, coach, status } from '../src/hud.js';
import { HELP, HELP_PAGES, HELP_TOUCH, Input, helpHtml } from '../src/input.js';
import { SCENE } from '../src/scenes-cards.js';

const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const threePath = join(here, '..', '..', '..', 'web', 'node_modules', 'three', 'build', 'three.module.js');
const noCore = !existsSync(built) && `no module at ${built}: build it first`;
const noThree = !existsSync(threePath) && `three.js is not at ${threePath}: npm ci in flight/web`;
let ret = {};
if (!noThree) {
  register(`data:text/javascript,export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(pathToFileURL(threePath).href)}, shortCircuit: true } : next(s, c); }`);
  ret = await import('../src/return-view.js');
}
const html = readFileSync(join(here, '..', 'index.html'), 'utf8');
globalThis.window ??= { addEventListener() {} };

async function core() {
  const c = new Core(await require(built)());
  c.reset();
  c.addBlock('deck', '_oc_deck_out', '_oc_deck_out_len', DECK_OUT);
  c.addBlock('dock', '_oc_dock_out', '_oc_dock_out_len', DOCK_OUT);
  if (ret.RET_OUT) c.addBlock('ret', '_oc_return_out', '_oc_return_out_len', ret.RET_OUT);
  return c;
}

test('the title says what this is in a breath, and gives three things to press, each a command with its key', () => {
  const words = (t) => t.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).length;
  const what = html.match(/<p class="what">([^]*?)<\/p>/)[1], ways = [...html.matchAll(/<button type="button" data-first="(\w+)"><b>([^<]+)<\/b><span class="k">([^<]+)<\/span><span class="t">([^<]+)<\/span><kbd>([^<]+)<\/kbd>/g)];
  assert.match(html, /<h1>Runway to Ring<\/h1>/);
  for (const thing of [/spaceplane/, /runway/, /orbit/, /ring|wheel/i, /[Ff]ly it/]) assert.match(what, thing);
  assert.deepEqual(ways.map((w) => w[1]), ['tour', 'crew', 'scenes']);
  // ten seconds at four words a second (chosen: an unhurried reader's pace), the headings and the first way's line with it
  assert.ok(words(what) + ways.reduce((n, w) => n + words(w[2]), 0) <= 45, `${words(what)} words and the ways' names`);
  for (const [, way, , long, short, key] of ways) {
    assert.equal(key, KEYS[way], `${way}'s key`);
    assert.ok(words(long) <= 14 && words(short) <= 9, `${way}: "${long}", "${short}"`);
  }
});

test('every button stands in one panel, under a name; none is lost and none is there twice', () => {
  const all = Object.values(GROUPS).flat();
  assert.equal(new Set(all).size, all.length);
  assert.equal(GROUPS.page.at(-1), 'more', 'MORE, or LESS, is the last');
  // the page's own, and every one another part adds: all of them named here, so that none falls in with the strays
  const own = [...html.matchAll(/data-cmd="([\w-]+)"/g)].map((m) => m[1]);
  assert.ok(own.length >= 15);
  const src = join(here, '..', 'src'), added = readdirSync(src).filter((f) => f.endsWith('.js')).flatMap((f) => {
    const t = readFileSync(join(src, f), 'utf8');
    return [...t.matchAll(/\bb\.dataset\.cmd = '([\w-]+)'/g), ...t.matchAll(/\bbutton\('btn-[\w-]+', '([\w-]+)'/g)].map((m) => m[1]);
  });
  assert.ok(added.length >= 6, `${added}`);
  for (const c of [...own, ...added]) assert.ok(all.includes(c), `${c} is in no panel`);
  for (const g of Object.keys(GROUPS)) assert.match(html, new RegExp(`data-group="${g}" data-name="[A-Z ]+"`), g);
});

test('the key a button shows gives the same command, and is in the help', () => {
  const input = new Input({ addEventListener() {} });
  const press = (key, more = {}) => {
    input.key({ key, target: { tagName: 'CANVAS' }, repeat: false, shiftKey: false, preventDefault() {}, ...more }, true);
    input.held.clear();
    return input.commands.splice(0);
  };
  const own = { tour: '0', 'tour-landing': 'shift-0', show: 'f4', map: 'n', sound: 'y', replay: '[' };   // kept by their own parts (tour.js, tv-show.js, map.js, sound.js, replay-view.js)
  const caps = HELP.flatMap(([k]) => k.split(/[\s,]+/)).concat(',', '.', '/');
  for (const [c, key] of Object.entries(KEYS)) {
    if (own[c]) assert.equal(key.toLowerCase(), own[c]);
    else if (c === 'sas-next') for (const n of '123456') assert.deepEqual(press(n), [`sas${n - 1}`]);
    else if (key === 'Shift-C' || key === 'Shift-G' || key === 'Shift-F') assert.deepEqual(press(key.at(-1), { shiftKey: true }), [c]);
    else assert.deepEqual(press(key === 'Space' ? ' ' : key.length === 1 ? key.toLowerCase() : key), [c], key);
    if (c !== 'sas-next') assert.ok(caps.includes(key), `${key} is not in the help`);
  }
});

test('the help is whole: every key that gives a command is on a page, and every button in the phone\'s', () => {
  const input = new Input({ addEventListener() {} }), caps = new Set(HELP.flatMap(([k]) => k.split(/\s+/)).map((k) => (k.length > 1 ? k.replace(/,$/, '') : k)));
  let gives = 0;
  for (const key of ['Enter', 'Backspace', ' ', ...'abcdefghijklmnopqrstuvwxyz0123456789`~\\/,.=-']) {
    input.key({ key, target: { tagName: 'CANVAS' }, repeat: false, shiftKey: false, preventDefault() {} }, true);
    input.held.clear();
    if (!input.commands.splice(0).length) continue;
    gives++;
    assert.ok(caps.has(key === ' ' ? 'Space' : key.length === 1 ? key.toUpperCase() : key), `${key} gives a command the help does not name`);
  }
  assert.ok(gives >= 28, `${gives} keys`);
  for (const p of HELP_PAGES) assert.ok(p.name && p.rows.length >= 4 && p.rows.length <= 9, `${p.name}: ${p.rows.length} rows`);
  const labels = [...html.matchAll(/data-cmd="[\w-]+"[^>]*>([^<]+)<\/button>/g)].map((m) => m[1]).concat('TOUR', 'START AT', 'AUTOLAND', 'LAND DECK', 'TAKE OFF', 'MAP', 'SOUND', 'STICKS', 'TV', 'FREE');
  for (const l of labels.filter((x) => x !== 'HELP')) assert.ok(HELP_TOUCH.some(([k]) => k === l || (/^TIME/.test(l) && /^TIME/.test(k))), `${l} is not in the phone's help`);
});

test('the help\'s keys stand each in its cap, and its words are only words', () => {
  const cap = (k) => helpHtml([[k, 'x']]).match(/<dt>(.*?)<\/dt>/)[1];
  assert.equal(cap('W S / ↑ ↓'), '<kbd>W</kbd><kbd>S</kbd><i>or</i><kbd>↑</kbd><kbd>↓</kbd>');
  assert.equal(cap('E, Enter'), '<kbd>E</kbd><kbd>Enter</kbd>');
  assert.equal(cap(', .'), '<kbd>,</kbd><kbd>.</kbd>');
  assert.equal(cap('/'), '<kbd>/</kbd>');
  assert.equal(cap('TO ORBIT'), '<kbd>TO ORBIT</kbd>');
  assert.equal(cap(''), '');
  assert.match(helpHtml([['<b>', 'a & b']]), /<kbd>&lt;b&gt;<\/kbd><\/dt><dd>a &amp; b<\/dd>/);
  assert.equal((helpHtml(HELP_PAGES, 'T', 'w').match(/<section>/g) || []).length, HELP_PAGES.length);
});

// The flight at a dozen places, and how the core is put there.
const PLACES = {
  'on 17C': (c) => c.m._oc_scene(SCENE.runway),
  'climbing': (c) => { c.m._oc_scene(SCENE.runway); c.step(10000); },
  'over Dallas': (c) => c.m._oc_scene(SCENE.aerobatics),
  'on final': (c) => c.m._oc_scene(SCENE.final),
  'the edge of space': (c) => c.m._oc_scene(SCENE.edge),
  'in orbit': (c) => c.m._oc_scene(SCENE.orbit),
  'at the port': (c) => c.m._oc_scene(SCENE.port),
  'docked': (c) => { c.m._oc_scene(SCENE.port); c.auto(AUTO.dock); for (let i = 0; i < 4000 && Math.round(c.dock.phase) !== 5; i++) c.step(10); assert.equal(Math.round(c.dock.phase), 5, 'docked'); },
  'hovering': (c) => c.m._oc_scene(SCENE.hover),
  'on the deck': (c) => c.m._oc_scene(SCENE.deck),
  'coming home': (c) => c.m._oc_scene(SCENE.entry),
};
const ASKS = { approach: AUTO.approach, dock: AUTO.dock, deck: AUTO.deck, takeoff: AUTO.takeoff, return: AUTO.return };

test('what the crew can do from here is shown, and nothing it would refuse: at eleven places, by asking the core', { skip: noCore || noThree }, async () => {
  const c = await core();
  const shown = {};
  for (const [place, put] of Object.entries(PLACES)) {
    put(c);
    c.read();
    const offered = offers(c.s, { dock: c.dock, deck: c.deck, home: ret.canReturn(c.s, c.ret, c.deck).ok });
    shown[place] = [...offered];
    const docked = c.dock.docked > 0.5;
    for (const [job, mode] of Object.entries(ASKS)) {
      put(c);
      c.read();
      if (Math.round(c.s.auto) === mode) { assert.ok(offered.has(job), `${place}: ${job} is being done, and not shown`); continue; }
      // docked, DOCK and RETURN let go of the port first, as the page does (dock-view.js, return-view.js)
      if (docked && job === 'dock') { assert.ok(offered.has(job)); continue; }
      if (docked && job === 'return') c.m._oc_undock();
      c.auto(mode);
      c.step(1);
      // where the page is stricter than the core: it does not set out for home from the runway (canReturn), nor fly a docked craft (dock-view.js)
      if (!offered.has(job) && (job === 'return' || docked)) continue;
      assert.equal(offered.has(job), Math.round(c.s.auto) === mode, `${place}: ${job} is ${offered.has(job) ? 'shown, and the core refuses it' : 'taken by the core, and not shown'}`);
      // while it is done it stays, lit
      if (offered.has(job)) assert.ok(offers(c.s, { dock: c.dock, deck: c.deck }).has(job) && lit(c.s, { brake: 0 }, { dock: c.dock }).has(job), `${place}: ${job} goes from the panel as it starts`);
    }
  }
  // and what a person would look for there
  const has = (place, ...jobs) => { for (const j of jobs) assert.ok(shown[place].includes(j), `${place}: no ${j} in ${shown[place]}`); };
  assert.deepEqual(shown['on 17C'], ['crew', 'orbit']);
  assert.deepEqual(shown.climbing, ['crew', 'orbit']);
  assert.deepEqual(shown['over Dallas'], ['crew'], 'half a tank does not reach orbit');
  has('in orbit', 'approach', 'dock', 'deck', 'return');
  assert.ok(!shown['in orbit'].includes('orbit') && !shown['in orbit'].includes('walk'));
  assert.deepEqual(shown.docked.sort(), ['dock', 'return', 'walk']);
  has('on the deck', 'takeoff');
  has('coming home', 'return');
  // in orbit with the Ring far off, or passing it fast, nothing of the Ring's: the way home alone
  PLACES['in orbit'](c);
  c.read();
  for (const away of [{ ringRange: 228700 }, { vrelE: 713 }]) assert.deepEqual([...offers({ ...c.s, ...away }, { dock: c.dock, deck: c.deck, home: true })], ['crew', 'return'], JSON.stringify(away));
});

test('crashed, or walking, only what still makes sense is shown', () => {
  const s = { auto: 0, crashed: 1, peri: 5e5, ringRange: 25000, vrelE: 0, vrelN: 0, vrelU: 0, prop: 4000, mass: 34000, vorb: 7617, alt: 5e5, sas: 0, onGround: 0 };
  assert.equal(offers(s).size, 0);
  assert.deepEqual([...offers({ ...s, crashed: 0 }, { walking: true })], ['walk']);
  assert.deepEqual(thumbs(s, offers(s)), ['reset', 'scenes', 'tour', 'view', 'faster']);
});

test('lit: who flies and at what, the gear that is down, the brakes the pilot holds', () => {
  const s = { auto: AUTO.crew, gear: 1 };
  assert.deepEqual([...lit(s, { brake: 1 })], ['crew', 'gear'], 'the crew\'s brakes are its own');
  assert.deepEqual([...lit({ auto: AUTO.off, gear: 0 }, { brake: 1 })], ['brake']);
  assert.deepEqual([...lit({ auto: AUTO.dock, gear: 0 }, { brake: 0 })], ['crew', 'dock']);
  assert.deepEqual([...lit({ auto: AUTO.off, gear: 0 }, { brake: 0 }, { dock: { docked: 1 } })], []);
  assert.deepEqual([...lit({ auto: AUTO.crew, gear: 0 }, { brake: 0 }, { skipping: true })], ['crew', 'orbit']);
  for (const c of [...lit(s, { brake: 1 })]) assert.ok(SHOWS.includes(c));
});

test('under a phone\'s thumbs: five, of buttons there are; CREW, VIEW and TIME + where they always are, and two that go with the flight', { skip: noCore || noThree }, async () => {
  const c = await core(), here = {};
  // the buttons of this build: the page's and the parts', with neither the autoland's nor thrust vectoring's
  const there = (x) => !['autoland', 'tv', 'tour-landing', 'world'].includes(x);
  for (const [place, put] of Object.entries(PLACES)) {
    put(c);
    c.read();
    const offered = offers(c.s, { dock: c.dock, deck: c.deck, home: ret.canReturn(c.s, c.ret, c.deck).ok });
    const five = here[place] = thumbs(c.s, offered, { deck: c.deck, hands: { brake: c.s.onGround > 0.5 ? 1 : 0 }, there });
    assert.equal(five.length, 5);
    assert.equal(new Set(five).size, 5, `${place}: ${five}`);
    for (const x of five) {
      assert.ok(there(x) && Object.values(GROUPS).flat().includes(x), `${place}: ${x}`);
      assert.ok(!GROUPS.crew.includes(x) || offered.has(x), `${place}: ${x} would be refused`);
    }
    assert.deepEqual(five.slice(3), ['view', 'faster'], place);
    if (offered.has('crew')) assert.equal(five[0], 'crew', place);
  }
  assert.ok(here['on 17C'].includes('orbit'));
  assert.ok(here['in orbit'].includes('dock') && here['in orbit'].includes('deck'));
  assert.deepEqual(here.docked.slice(0, 3), ['walk', 'return', 'dock']);
  assert.ok(here['on the deck'].includes('takeoff'));
  // a landing just made is one tap from being watched again; in the air it is not in the way
  PLACES['on the deck'](c);
  c.read();
  const on = offers(c.s, { dock: c.dock, deck: c.deck });
  assert.equal(thumbs(c.s, on, { deck: c.deck, there, again: true })[1], 'replay');
  PLACES['over Dallas'](c);
  c.read();
  assert.ok(!thumbs(c.s, offers(c.s, { dock: c.dock, deck: c.deck }), { deck: c.deck, there, again: true }).includes('replay'));
});

test('the hint line teaches the take-off: a person who does only what it says is flying within 25 s, and the crew can go on to orbit', { skip: noCore }, async () => {
  const c = await core();
  for (const [touch, react] of [[false, 0.3], [false, 1.5], [true, 0.7]]) {   // s from a new line to the hand: quick, slow
    c.reset();
    c.auto(AUTO.off);
    c.sas(SAS.hold);
    const h = { pitch: 0, roll: 0, yaw: 0, throttle: 0, tx: 0, ty: 0, tz: 0, gear: true, brake: 1 }, said = [];
    let lines = [], off = 0;
    while (c.s.t < 60) {
      const hint = status(c.s, 1, touch, h).hint;
      if (said.at(-1) !== hint) said.push(hint);
      lines.push([c.s.t, hint]);
      lines = lines.filter(([t], i) => t > c.s.t - react || i === lines.length - 1 || lines[i + 1][0] > c.s.t - react);
      const read = lines[0][0] <= c.s.t - react ? lines[0][1] : '';
      if (/let (the brakes|them) go/.test(read)) h.brake = 0;
      if (/for power/.test(read)) h.throttle = Math.min(1, h.throttle + 0.06);        // = held, or THR slid
      h.pitch = /^hold S|^pull the stick back:/.test(read) ? 1 : 0;
      if (/gear up/.test(read)) h.gear = false;
      c.controls(h);
      c.step(5);
      assert.equal(c.s.crashed, 0, `at ${c.s.t.toFixed(1)} s: ${said.join(' | ')}`);
      if (!off && c.s.onGround < 0.5) off = c.s.t;
    }
    assert.ok(off > 5 && off < 25, `off the ground at ${off} s`);
    assert.ok(c.s.alt > 1500 && c.s.gear < 0.5 && c.s.vs > 10, `a minute on: ${c.s.alt.toFixed(0)} m, gear ${c.s.gear}`);
    // each thing once, in its order
    const order = touch ? [/^BRAKES: let/, /^slide THR/, /^at 95/, /^pull/, /^GEAR: gear up/, /CREW: the crew goes on/] : [/^B: let/, /^hold the = key/, /^Q E.*95/, /^hold S/, /^G: gear up/, /Space: the crew goes on/];
    assert.deepEqual(said.filter(Boolean).map((l) => order.findIndex((r) => r.test(l))), [0, 1, 2, 3, 4, 5], said.join(' | '));
    if (react === 1.5) {
      c.auto(AUTO.crew);
      while (c.s.phase < PH.orbit && c.s.crashed === 0 && c.s.t < 1500) c.step(500);
      assert.ok(c.s.peri > 150000 && c.s.prop > 0, `the crew went on to ${(c.s.peri / 1000).toFixed(0)} km`);
    }
  }
});

test('the hint goes with the craft on the way down too, and says nothing when nothing is due', () => {
  const s = { onGround: 0, tas: 125, alt: 500, vs: -6, gear: 0 }, h = { throttle: 0.2, brake: 0 };
  assert.equal(coach(s, h), 'G: gear down');
  assert.equal(coach({ ...s, gear: 1 }, h), '');
  assert.equal(coach({ ...s, tas: 250 }, h), '', 'a low pass is no landing');
  assert.equal(coach({ onGround: 1, tas: 80, alt: 3, vs: 0, gear: 1 }, { throttle: 0, brake: 0 }), 'B: brakes, to slow down');
  assert.equal(coach({ onGround: 1, tas: 80, alt: 3, vs: 0, gear: 1 }, { throttle: 0, brake: 1 }), '');
  assert.equal(coach({ onGround: 0, tas: 7000, alt: 5e5, vs: 1, gear: 0 }, h), '');
  assert.equal(coach({ ...s, gear: 1, vs: 5 }, h, true), 'GEAR: gear up');
  // the director's marks up, on the way down to the runway: what to do with them; then the nose, near the ground
  const down = { ...s, gear: 1, fdPhase: 14 };
  assert.equal(coach(down, h), 'W S A D: keep the white mark on the pink one · = −: the power');
  assert.equal(coach({ ...down, alt: 18 }, h), 'S, a little: the nose up, and let it settle');
  // floating in the flare, or a foot too high on the path, with the power down: not a climb, and the wheels stay where they are
  for (const x of [{ alt: 5, vs: 2.5, fdPhase: 15 }, { alt: 300, vs: 1.8 }, { alt: 4, vs: -0.8 }]) for (const touch of [false, true]) assert.doesNotMatch(coach({ ...down, ...x }, h, touch), /up$|wheels up/, JSON.stringify(x));
  assert.equal(coach({ ...down, alt: 40, vs: 3 }, { throttle: 0.9, brake: 0 }), 'G: gear up', 'going round again, on its power');
  assert.equal(coach({ ...down, tas: 250 }, h), '');
});

test('the crew lifts the nose at the speed the hint names', () => {
  const src = readFileSync(join(here, '..', '..', 'core', 'orbit_core.cpp'), 'utf8');
  assert.equal(Number(src.match(/if \(L\.tas >= ([\d.]+)\) s\.phase = OC_PH_ROTATE;/)[1]), LIFT_MS);
  assert.equal(waitLine({ window: 12.3 }), 'Or only watch: the crew lets the brakes go in 13 seconds, and flies it up');
  assert.match(waitLine({ window: 0.4 }), /now/);
});

test('no title over an address that says where to begin', () => {
  const said = html.match(/if \(\/(.+?)\/\.test\(location\.search\)\)/);
  assert.ok(said, 'the title\'s own script asks the address');
  const where = new RegExp(said[1]);
  for (const q of ['?at=60', '?scene=orbit', '?challenge=pad', '?tour', '?tour=landing', '?q=low&tour', '?walk=floor', '?sticks', '?bare']) assert.ok(where.test(q), q);
  for (const q of ['', '?q=low', '?world=roofed', '?date=2026-11-12', '?perf', '?volume=0.5']) assert.ok(!where.test(q), q);
});
