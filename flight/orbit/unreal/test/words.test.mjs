// The game's words are the page's: the status line, its hint and the readouts, as the bridge writes them in C++
// (Bridge/Words.h), against the page's own functions given the same readouts, letter for letter, over flights that go
// everywhere (test/words_dump.cpp); and the lists behind what is said in passing: refusals, phases, figures. What the
// bridge says of its own accord (the path's numbers, the Ring's air, the director) comes among the page's lines or
// after them, and is not judged here. MIT.
//
//     RTR_WORDS_DUMP=<the built rtr_words_dump> node --test flight/orbit/unreal/test/words.test.mjs

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { register } from 'node:module';
import { before, test } from 'node:test';
import { AUTO, OUT, SAS } from '../../web/src/core.js';
import { aboutTheDeck, AUTOLAND_OUT, autolandCommand, autolandLines, autolandStatus, byHand, engagedText, refusedText, wavedText } from '../../web/src/autoland-hud.js';
import { DOCK_OUT, DPH, REFUSED, dockCommand, dockLines, dockStatus, engagedText as dockEngaged } from '../../web/src/dock-hud.js';
import { DECK_OUT, deckCommand, deckLines, deckStatus, engagedText as deckEngaged } from '../../web/src/deck-hud.js';
import { fdLabel } from '../../web/src/fd-hud.js';
import { few, fixed, fmtClock, fmtDistance, readouts, status } from '../../web/src/hud.js';
import { GUARD_OUT, doingText, guardLines, guardSays, guardStatus, offText } from '../../web/src/guard-hud.js';
import { worldText } from '../../web/src/ring-air.js';
import { FIGURES, SHOW_OUT, captionOf, nameOf, refusedText as showRefused, showStatus } from '../../web/src/tv-figures.js';
import { TV_OUT, tvLines, tvSays, tvState, tvStatus, whyText } from '../../web/src/tv-hud.js';
import { WALK_OUT } from '../../web/src/walk-core.js';
import { walkLines, walkStatus } from '../../web/src/walk-math.js';

const dump = process.env.RTR_WORDS_DUMP, skip = dump ? false : 'RTR_WORDS_DUMP is not set';
let R, moments = [], numbers = [], lists = null;

before(async () => {
  if (skip) return;
  // its words are in the file that draws with three.js, which has nothing to do with them: an empty module stands for it
  register(`data:text/javascript,export async function resolve(s, c, next) { return s === 'three' ? { url: 'data:text/javascript,export {}', shortCircuit: true } : next(s, c); }`);
  R = await import('../../web/src/return-view.js').catch((e) => ({ why: e.message }));
  const lines = execFileSync(dump, { encoding: 'utf8', maxBuffer: 1 << 30 }).trim().split('\n').map((l) => JSON.parse(l));
  moments = lines.filter((l) => l.flight);
  numbers = lines.filter((l) => l.decimals !== undefined);
  lists = lines.find((l) => l.lists);
});

const named = (names, list) => { assert.equal(names.length, list.length, 'the page knows another number of readouts'); return Object.fromEntries(names.map((n, i) => [n, list[i]])); };

// what the page would show, put together as its main loop does: the first of its parts that has a status, else the flight's
function page(m) {
  const s = named(OUT, m.out), d = named(DOCK_OUT, m.dock), k = named(DECK_OUT, m.deck), r = named(R.RET_OUT, m.ret), hands = { brake: m.brake, throttle: m.throttle };
  if (m.walking) {
    const o = named(WALK_OUT, m.walk), st = walkStatus(o, m.warp);
    // two differences meant: the mouse is always the walker's look in the game, with nothing to drag or click; and there
    // a throw is one press
    return { line: st.line, hint: st.hint.replace('drag or click: look', 'the mouse: look').replace('G held: throw', 'G: throw'), lines: walkLines(o, m.warp, null) };
  }
  const home = () => {
    const auto = Math.round(s.auto);
    if (auto === AUTO.off && m.homeward) { const own = status(s, m.warp, false, hands); return { line: own.line, hint: own.hint || 'Space: the crew flies home from here' }; }
    return auto === AUTO.return ? R.returnStatus(r, s, { skipping: Boolean(m.skipping) }) : null;
  };
  const a = named(AUTOLAND_OUT, m.autoland), t = named(TV_OUT, m.tv), w = named(SHOW_OUT, m.show), g = named(GUARD_OUT, m.guard), hand = byHand(s, a) && !aboutTheDeck(s, a), open = m.ringAir[0] > 0.5;
  // in the order of the page's own list (features.js)
  const st = guardStatus(g, s) || dockStatus(s, d) || nozzle(tvStatus(t, s)) || showStatus(s, w) || home() || (hand ? null : deckStatus(s, k, false, open)) || own(autolandStatus(s, a, k)) || status(s, m.warp, false, hands);
  const warp = m.skipping ? 'MAX' : m.warp;
  const extra = [...guardLines(g, s), ...dockLines(s, d), ...tvLines(t, s), ...R.returnHud(r, s), ...(hand ? [] : deckLines(s, k, false, m.lastCrew)), ...autolandLines(s, a)], seat = { warp, view: m.view, hands };
  return { ...st, lines: [...readouts(s, seat).split('\n'), ...extra], few: few(s, seat, extra).split('\n') };
}
// its key in the game is N: the page's opens the engine's console
// and by hand on the approach the page speaks of the rings it draws there, which the game has not got
function own(o) { return o && { line: o.line, hint: o.hint.replace('Fly the blue ring into the pink one: W faster · A D across · = up · − down', 'W faster, let go slows · A D across · = − the sink') }; }
function nozzle(o) { return o && { line: o.line, hint: o.hint.replaceAll('`', 'N') }; }

const STATES = ['off', 'waits', 'flies', 'stands', 'returns'];
const OWN = /^(AIR {2}\d+ % at the craft|FD {3}| {5}path \d| {5}speed -?\d)/;   // the lines the page has not got

test('at every moment the game says what the page says', { skip }, (t) => {
  assert.ok(R.returnStatus, `the page's return-view.js will not load here: ${R.why}`);
  let last = null;
  const seen = new Set(), wrong = [], engaged = new Set(), said = new Set();
  for (const m of moments) {
    const p = page(m);
    if (m.warp === 0) p.hint = 'paused · .: time runs again';
    const say = (what, ours, theirs) => { if (ours !== theirs) wrong.push(`${m.flight}, T ${m.out[0].toFixed(1)}: ${what}\n   game: ${ours}\n   page: ${theirs}`); };
    say('the line', m.line, p.line);
    say('the hint', m.hint, p.hint);
    const ours = m.lines.filter((l) => !OWN.test(l));
    p.lines.forEach((l, i) => say(`line ${i + 1}`, ours[i], l));
    if (ours.length !== p.lines.length) wrong.push(`${m.flight}, T ${m.out[0].toFixed(1)}: the game has ${ours.length} lines, the page ${p.lines.length}: ${ours.slice(p.lines.length).join(' / ')}`);
    if (!m.walking) {
      say('the few numbers', m.few.join(' / '), p.few.join(' / '));
      const s = named(OUT, m.out), a = named(AUTOLAND_OUT, m.autoland), t = named(TV_OUT, m.tv), w = named(SHOW_OUT, m.show), d = named(DOCK_OUT, m.dock), k = named(DECK_OUT, m.deck);
      const c = captionOf(s, t, w);
      say('the caption', `${m.captionTitle}: ${m.captionText}`, c ? `${c.title}: ${c.text}` : ': ');
      if (Math.round(s.auto) === AUTO.autoland) { say('the autoland, asked for', m.engaged, engagedText(s, a, { opened: true })); engaged.add(m.engaged.replace(/[\d.,]+/g, '#')); }
      say('the world', m.world, `${worldText(true, false, s, d, k)}|${worldText(false, false, s, d, k)}`);
      const was = STATES[m.vectoringWas], is = tvState(t);
      say('the vectoring', m.vectoring, tvSays(was, is, t));
      if (m.vectoring) said.add(m.vectoring);
      const g = named(GUARD_OUT, m.guard);
      if (last && last.flight === m.flight) say('the guard', m.guardSays, guardSays(last.was, g, s));
      last = { flight: m.flight, was: { flying: g.flying, prop: s.prop } };
    }
    seen.add(p.line.replace(/[\d.,]+/g, '#'));
  }
  t.diagnostic(`${moments.length} moments, ${seen.size} different status lines, ${new Set(moments.map((m) => m.captionTitle)).size - 1} captions, ${engaged.size} ways into the autoland, ${said.size} words on the vectoring`);
  assert.equal(wrong.length, 0, `${wrong.length} differ, the first of them:\n${wrong.slice(0, 6).join('\n')}`);
  assert.ok(moments.length > 5000 && seen.size >= 75, `${moments.length} moments and ${seen.size} status lines are too few to say so`);
});

test('a number is written as the page writes it', { skip }, () => {
  assert.equal(numbers.length, 20000);
  for (const n of numbers) {
    assert.equal(n.num, n.number.toFixed(n.decimals), `num(${n.number}, ${n.decimals})`);
    assert.equal(n.fixed, fixed(n.number, n.decimals), `fixed(${n.number}, ${n.decimals})`);
    assert.equal(n.distance, fmtDistance(Math.abs(n.number)), `distance(${Math.abs(n.number)})`);
    assert.equal(n.clock, fmtClock(n.number), `clockTime(${n.number})`);
    assert.equal(n.wait, R.fmtWait(Math.abs(n.number)), `wait(${Math.abs(n.number)})`);
  }
});

test('what is said in passing is the page\'s: refusals, phases, figures', { skip }, () => {
  const each = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const deckIn = (extra) => ({ ...Object.fromEntries(DECK_OUT.map((k) => [k, 0])), ...extra }), flight = { crashed: 0, auto: 0, ringRange: 1000, peri: 5e5, prop: 5000, vrelE: 0, vrelN: 0, vrelU: 0, portRange: 1 };
  assert.deepEqual(lists.deckRefusal.slice(1), each(11, (i) => deckEngaged({ ...flight, auto: AUTO.off }, deckIn({ refused: i + 1 })).replace('Deck landing refused: ', '')));
  assert.deepEqual(lists.deckPhase.slice(1), each(11, (i) => deckCommand({ ...flight, auto: AUTO.deck }, deckIn({ phase: i + 1 }), null).say.replace('The crew is landing: ', '')));
  assert.deepEqual(lists.dockRefusal.slice(1), each(5, (i) => dockEngaged({ ...flight, auto: AUTO.off }, { refused: i + 1, phase: DPH.none }).replace('Docking refused: ', '')));
  assert.equal(REFUSED.fast, 5);
  assert.deepEqual(lists.dockPhase.slice(1, 4), each(3, (i) => dockCommand({ ...flight, auto: AUTO.dock }, { docked: 0, phase: i + 1 }).say.replace('The crew is docking: ', '')));
  assert.deepEqual(lists.director, each(lists.director.length, fdLabel));
  assert.deepEqual(lists.autolandWaved, each(5, wavedText));
  assert.deepEqual(lists.autolandDoing.slice(6, 10), each(4, (i) => autolandCommand({ ...flight, auto: AUTO.autoland }, { phase: i + 6 }, null, null, null).say.replace('The autoland has it: ', '')));
  assert.deepEqual(lists.autolandRefusal, each(15, (i) => refusedText(i, { s: { prop: 1712.4 }, al: { propNeed: 1203.6 } })));
  assert.deepEqual(lists.vectoringWhy, each(6, whyText));
  assert.deepEqual(lists.figures, each(12, nameOf));
  assert.deepEqual(lists.guardDoing, each(10, doingText));
  assert.deepEqual(lists.guardOff, each(12, offText));
  assert.deepEqual(lists.fromField.slice(1), each(11, (i) => FIGURES[i + 1].from));
  assert.deepEqual(lists.showRefusal.slice(1), each(4, (i) => showRefused(i + 1).replace('F4 or SHOW', 'F4')));
});
