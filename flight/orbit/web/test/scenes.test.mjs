// The start points on the page: the cards are the header's scenes, say what they are in two sentences, and what they say to
// press the core takes there and then; the pictures are drawn, each its own; the menu opens, holds the flight, goes where it
// is told by key, click and tap, and starting again comes back. The module tests need the core as WebAssembly, the last two
// the built page and Playwright's Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUTO, Core, SAS } from '../src/core.js';
import { DECK_OUT } from '../src/deck-hud.js';
import { DOCK_OUT } from '../src/dock-hud.js';
import { HELP, HELP_TOUCH } from '../src/input.js';
import { CHALLENGES } from '../src/challenges.js';
import { ART, drawArt } from '../src/scenes-art.js';
import { CARDS, OFF_MENU, SCENE, cardOf, handsFor, reachesOrbit, sceneAsked } from '../src/scenes-cards.js';

const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const noCore = !existsSync(built) && `no module at ${built}: build it first`;
const nameOf = (scene) => Object.keys(SCENE).find((k) => SCENE[k] === scene);

async function core() {
  const c = new Core(await require(built)());
  c.reset();
  c.addBlock('deck', '_oc_deck_out', '_oc_deck_out_len', DECK_OUT);
  c.addBlock('dock', '_oc_dock_out', '_oc_dock_out_len', DOCK_OUT);
  return c;
}

test('a card for every scene, two sentences each, and what to press first', () => {
  assert.deepEqual([...CARDS, ...OFF_MENU].map((c) => c.scene).sort((a, b) => a - b), Object.values(SCENE).sort((a, b) => a - b));
  assert.ok(CARDS.length <= 12, 'a key for each: 1 to 9, 0, - and =');
  for (const c of CARDS) {
    assert.equal(c.text.split(/(?<=[.!?])\s+/).length, 2, `${c.name}: "${c.text}"`);
    assert.ok(c.text.length <= 155, `${c.name}: ${c.text.length} characters, too long for its card`);
    assert.ok(c.press.length >= 1 && c.press.length <= 3 && c.press.every((p) => p.does.length <= 31), `${c.name}: what to press`);
    assert.ok(c.press.some((p) => p.touch), `${c.name}: nothing to press on a phone`);
    assert.ok(c.say && c.where && c.name && c.view);
  }
  assert.equal(new Set(CARDS.map((c) => c.name)).size, CARDS.length);
});

test('every key and button a card names is in the help, by the same name', () => {
  const keys = new Set(HELP.flatMap(([k]) => k.split(/[\s/,]+/)).filter(Boolean)), touch = HELP_TOUCH.map(([k]) => k).join(' ');
  for (const c of CARDS) {
    for (const p of c.press) {
      for (const k of p.key.split(' ')) assert.ok(keys.has(k), `${c.name}: ${k} is not in the help`);
      if (p.touch && !['TV', 'AUTOLAND'].includes(p.touch)) assert.ok(touch.includes(p.touch), `${c.name}: ${p.touch} is not in the phone's help`);
    }
  }
});

test('what the cards say to press, the core takes: the crews fly, and the hands move the craft', { skip: noCore }, async () => {
  const c = await core();
  let pressed = 0;
  for (const card of CARDS) {
    const there = c.m._oc_scene(card.scene) === 1;
    assert.equal(there, card.built !== false, `${card.name}: the card says it is ${card.built === false ? 'not built' : 'built'}`);
    if (!there) continue;
    for (const p of card.press) {
      c.m._oc_scene(card.scene);
      c.read();
      assert.equal(c.s.crashed, 0, card.name);
      const hands = handsFor(c.s, c.deck, SAS);
      c.controls(hands);
      if (p.auto !== undefined) {
        // as the page gives it: CREW and TO ORBIT are the crew's and the pilot's, the rest their own modes
        if (Math.round(c.s.auto) !== p.auto) c.auto(p.auto);
        c.step(1);
        assert.equal(Math.round(c.s.auto), p.auto, `${card.name}: ${p.key}, ${p.does}: refused`);
        pressed++;
      } else if (p.hands) {
        // the same hands left alone and moved, two seconds on: the craft has done something else
        c.step(100);
        const still = [c.s.siteE, c.s.siteN, c.s.siteU, c.s.pitch, c.s.roll];
        c.m._oc_scene(card.scene);
        c.controls({ ...hands, ...p.hands });
        c.step(100);
        const moved = [c.s.siteE, c.s.siteN, c.s.siteU, c.s.pitch, c.s.roll].map((v, i) => Math.abs(v - still[i]));
        assert.ok(Math.max(...moved) > 0.5, `${card.name}: ${p.key}, ${p.does}: moved ${moved.map((v) => v.toFixed(2))}`);
        pressed++;
      }
    }
  }
  assert.ok(pressed >= 18, `${pressed} pressed`);
});

test('the hands start where the craft is: left alone, nothing jumps', { skip: noCore }, async () => {
  const c = await core();
  for (const card of CARDS.filter((k) => k.built !== false)) {
    c.m._oc_scene(card.scene);
    c.read();
    const g = c.s.g, gear = c.s.gear, thr = c.s.throttle, on = c.deck.onDeck;
    c.controls(handsFor(c.s, c.deck, SAS));
    c.step(50);
    assert.equal(c.s.gear, gear, `${card.name}: the gear moved`);
    assert.ok(Math.abs(c.s.throttle - thr) < 0.02, `${card.name}: the drive went from ${thr} to ${c.s.throttle}`);
    assert.equal(c.deck.onDeck, on, card.name);
    if (card.scene !== SCENE.runway) assert.ok(Math.abs(c.s.g - g) < 0.05, `${card.name}: from ${g} g to ${c.s.g}`);
  }
});

test('TO ORBIT is refused where the tank would run dry on the way, and only there', { skip: noCore }, async () => {
  const c = await core();
  for (const [scene, reaches] of [[SCENE.runway, true], [SCENE.edge, true], [SCENE.aerobatics, false], [SCENE.final, false]]) {
    c.m._oc_scene(scene);
    c.read();
    assert.equal(reachesOrbit(c.s), reaches, nameOf(scene));
    // and flown: the crew gets there, or the tank is dry first
    c.auto(AUTO.crew);
    while (c.s.phase < 6 && c.s.crashed === 0 && c.s.t < 12000) { c.step(50); if (reaches) assert.ok(reachesOrbit(c.s) || c.s.peri > 0, `refused at ${c.s.t.toFixed(0)} s of a climb that gets there`); }
    assert.equal(c.s.prop > 0 && c.s.peri > 150000, reaches, `${nameOf(scene)}: ${c.s.prop.toFixed(0)} kg left, the low point ${(c.s.peri / 1000).toFixed(0)} km`);
  }
});

test('?scene= takes a name or its number, and says so of any other', () => {
  assert.equal(sceneAsked('?q=low'), undefined);
  assert.equal(sceneAsked('?scene=hover'), SCENE.hover);
  assert.equal(sceneAsked('?scene=HOVER&q=low'), SCENE.hover);
  assert.equal(sceneAsked('?scene=2'), SCENE.final);
  for (const bad of ['moon', '', '11', '-1', '2.5', 'constructor', 'toString']) assert.equal(sceneAsked(`?scene=${bad}`), null, bad);
  assert.equal(cardOf(99), null);
});

// A canvas that only counts: that the pictures draw something, inside their frame, with every number a number.
function counting() {
  const seen = { fills: 0, bad: 0 };
  const grad = { addColorStop(at, c) { if (!(at >= 0 && at <= 1) || /NaN|undefined/.test(c)) seen.bad++; } };
  return new Proxy(seen, {
    get(t, k) {
      if (k in t) return t[k];
      if (/^create/.test(String(k))) return (...a) => { if (a.some((v) => !Number.isFinite(v))) t.bad++; return grad; };
      if (['globalCompositeOperation', 'fillStyle', 'strokeStyle', 'lineWidth', 'lineJoin'].includes(k)) return '';
      return (...a) => { if (a.some((v) => typeof v === 'number' && !Number.isFinite(v))) t.bad++; if (k === 'fill' || k === 'fillRect') t.fills++; };
    },
    set(t, k, v) { if (/NaN|undefined/.test(String(v))) t.bad++; return true; },
  });
}

test('every card has a picture made by code, that draws at any size and never with a number that is not one', () => {
  assert.deepEqual(Object.keys(ART).sort(), [...new Set([...[...CARDS, ...OFF_MENU].map((c) => nameOf(c.scene)), ...CHALLENGES.map((c) => c.art)])].sort());
  for (const scene of Object.keys(SCENE)) {
    for (const [w, h] of [[476, 208], [139, 114], [900, 300], [40, 90]]) {
      const g = counting();
      assert.equal(drawArt(scene, g, w, h), true);
      assert.ok(g.fills > 60, `${scene} at ${w} by ${h}: ${g.fills} fills`);
      assert.equal(g.bad, 0, `${scene} at ${w} by ${h}`);
    }
  }
  assert.equal(drawArt('nowhere', counting(), 100, 50), false);
});

// ---- the built page --------------------------------------------------------------------------------------------------

const page = new URL('../../build-web/index.html', import.meta.url);
let chromium = null, devices = null;
try { ({ chromium, devices } = require('playwright')); } catch { /* not installed here */ }
const why = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const WAIT = { timeout: 60000, polling: 50 };

async function open(browser, query, options) {
  const p = await (await browser.newContext(options)).newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(page.href + query, { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch, null, { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch.core.s.t > 0, null, WAIT);
  await p.evaluate(() => {   // what the page says, kept, and the frames counted
    window.said = [];
    const say = document.querySelector('#say');
    new MutationObserver(() => { if (say.textContent) window.said.push(say.textContent); }).observe(say, { childList: true, characterData: true, subtree: true });
    window.drawn = 0;
    const count = () => { window.drawn++; requestAnimationFrame(count); };
    count();
  });
  return { p, errors };
}
const shown = (p) => p.$eval('#scenes', (e) => getComputedStyle(e).display !== 'none');
const until = (p, fn, arg) => p.waitForFunction(fn, arg, WAIT);

test('the menu, by keys and the mouse: it holds the flight, goes at once, and starting again comes back', { skip: why, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(browser, '?q=low&scene=hover', { viewport: { width: 960, height: 600 } });
    // ?scene= began over the deck, in the pilot's hold, the lever in its middle
    assert.equal(await p.evaluate(() => window.orbitSketch.ctx.input.hands.throttle), 0.5);
    assert.ok(await p.evaluate(() => Math.abs(window.orbitSketch.core.deck.height - 20) < 0.1));
    // \ opens it, every picture drawn, and the flight waits
    await p.keyboard.press('\\');
    await until(p, () => document.querySelector('#scenes').classList.contains('shown'));
    const held = await p.evaluate(() => window.orbitSketch.core.s.t);
    await until(p, (n) => window.drawn > n + 3, await p.evaluate(() => window.drawn));
    assert.equal(await p.evaluate(() => window.orbitSketch.core.s.t), held, 'the flight went on under the menu');
    assert.deepEqual(await p.$$eval('#scenes .cards:not([hidden]) canvas', (all) => all.map((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) n += d[i] + d[i + 1] + d[i + 2] > 60; return c.width > 100 && n > 0.2 * c.width * c.height; })),
      Array(CARDS.length).fill(true), 'a picture is blank');
    // the keys are the menu's: a letter that is the flight's does nothing, 0 is the tenth card and not the tour
    await p.keyboard.press('g');
    assert.equal(await p.evaluate(() => window.orbitSketch.ctx.input.commands.length), 0);
    // the arrows move among the cards, Enter chooses
    await p.keyboard.press('ArrowLeft');
    assert.notEqual(await p.evaluate(() => document.activeElement.dataset.scene), 'hover');
    // how far the eye is from the craft on each frame from here on: from the Ring's deck to Texas it went over the way it goes
    // over near the Ring, two seconds of it through the Earth
    await p.evaluate(() => { const o = window.orbitSketch, eyes = window.eyes = [], look = () => { if (o.core.s.alt < 800) eyes.push(Math.hypot(...o.ctx.cam.map((x, i) => x - o.ctx.P[i]))); requestAnimationFrame(look); }; requestAnimationFrame(look); });
    await p.keyboard.press('0');
    await until(p, () => !document.querySelector('#scenes').classList.contains('shown') && window.orbitSketch.core.s.gear > 0.5 && window.orbitSketch.core.s.alt < 800 && window.eyes.length > 3);
    assert.ok(await p.evaluate(() => Math.max(...window.eyes)) < 200, 'the eye is behind the craft from the first frame');
    assert.ok(await p.evaluate(() => window.said.some((t) => /^Long final/.test(t))));
    assert.equal(await p.evaluate(() => document.querySelector('#tour-caption').classList.contains('shown')), false, '0 started the tour');
    assert.equal(await p.evaluate(() => window.orbitSketch.state.warp), 1);
    // Space, on the way home, is the crew's that lands it
    await p.keyboard.press(' ');
    await until(p, () => Math.round(window.orbitSketch.core.s.auto) === 3);
    // Backspace starts again here, not on the runway
    await until(p, () => window.orbitSketch.core.s.t > 9301);
    await p.keyboard.press('Backspace');
    await until(p, () => window.orbitSketch.core.s.t < 9301 && Math.round(window.orbitSketch.core.s.auto) === 0);
    // Esc closes it and the flight goes on where it was, at the rate it had
    await p.keyboard.press('.');
    await until(p, () => window.orbitSketch.state.warp === 2);
    await p.keyboard.press('\\');
    await until(p, () => document.querySelector('#scenes').classList.contains('shown'));
    await p.keyboard.press('Escape');
    await until(p, () => !document.querySelector('#scenes').classList.contains('shown') && window.orbitSketch.state.warp === 2);
    // a click on a card; and a card not built yet cannot be pressed
    await p.click('#btn-scenes');
    await until(p, () => document.querySelector('#scenes').classList.contains('shown'));
    for (const b of await p.$$eval('#scenes .card:disabled', (all) => all.map((e) => e.dataset.scene))) assert.equal(CARDS.find((c) => nameOf(c.scene) === b).built, false);
    await p.click('#scenes [data-scene="runway"]');
    await until(p, () => window.orbitSketch.core.s.onGround > 0.5 && window.orbitSketch.core.s.t < 60);
    await p.keyboard.press('Backspace');
    await until(p, () => window.said.some((t) => /^Back on 17C/.test(t)));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('the menu on a phone: every card on the screen\'s width, by a tap, and from inside the Ring', { skip: why, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(browser, '?q=low&walk=floor', { ...devices['iPhone 13'], deviceScaleFactor: 1 });
    await until(p, () => document.body.classList.contains('walking'));
    await p.evaluate(() => window.orbitSketch.command('scenes'));   // the walk hides the page's buttons on a phone
    await until(p, () => document.querySelector('#scenes').classList.contains('shown'));
    const off = await p.$$eval('#scenes .card', (all) => all.filter((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 0.5 || e.scrollWidth > e.clientWidth + 1; }).map((e) => e.dataset.scene));
    assert.deepEqual(off, [], 'cards past the screen\'s edge');
    assert.doesNotMatch(await p.$eval('#scenes', (e) => e.textContent), /Backspace|Space|Shift|Esc/, 'a keyboard\'s words on a phone');
    await p.locator('#scenes [data-scene="deck"]').tap({ timeout: 60000 });
    await until(p, () => !document.body.classList.contains('walking') && window.orbitSketch.core.deck.onDeck > 0.5 && !document.querySelector('#scenes').classList.contains('shown'));
    assert.equal(await shown(p), false);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
