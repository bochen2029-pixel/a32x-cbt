// The replay on the built page, in Chromium, after the real core's landing from the start point at the fix: the score card has
// its button; while it plays, everything is drawn from the tape and the core stands still, its hash what it was; V goes on to
// the next camera; a hand on the controls, or a key, ends it and is spent on that, the craft on its pad as it was, whoever had
// the controls still having them. Build first (tools/build.mjs). Skipped without a built page or without Playwright. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url), page = new URL('../../build-web/index.html', import.meta.url);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { /* not installed here */ }
const why = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], WAIT = { timeout: 120000, polling: 50 };

test('the landing again: by its button, from the tape, the core standing still, and back at a key', { skip: why, timeout: 400000 }, async (t) => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const p = await browser.newPage({ viewport: { width: 760, height: 480 } }), errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(`${page.href}?q=low&scene=approach`, { timeout: 240000 });
    await p.waitForFunction(() => window.orbitSketch || /^Failed/.test((document.querySelector('#status') || {}).textContent || ''), null, { timeout: 240000 });
    assert.ok(!/^Failed/.test(await p.$eval('#status', (e) => e.textContent)), await p.$eval('#status', (e) => e.textContent));
    if (await p.evaluate(() => Math.round(window.orbitSketch.core.s.auto) !== 7)) { t.skip('the core has no start point at the fix'); return; }
    // asked for before there is one, it says so
    await p.keyboard.press('Shift+V');
    await p.waitForFunction(() => /^Nothing to show again yet/.test(document.getElementById('say').textContent), null, WAIT);
    await p.evaluate(() => { window.orbitSketch.state.warp = 10; });
    await p.waitForFunction(() => document.getElementById('btn-film').style.display === 'block', null, WAIT);
    await p.waitForFunction(() => { const o = window.orbitSketch, f = o.ctx.autoland.film; return o.state.warp === 1 && o.core.s.t > f.tape.touch + 4; }, null, WAIT);
    const real = () => p.evaluate(() => { const o = window.orbitSketch, m = o.core.m, at = m._oc_out() / 8; return { t: m.HEAPF64[at], auto: m.HEAPF64[at + 2], hash: o.core.hash() }; });
    const seen = () => p.evaluate(() => { const o = window.orbitSketch, f = o.ctx.autoland.film; return { on: f.on, shot: document.querySelector('#al-film span').textContent, toGo: o.core.autoland.toGo, onDeck: o.core.deck.onDeck, view: o.state.view, craft: o.ctx.craft.group.visible, bars: getComputedStyle(document.getElementById('al-film')).visibility, buttons: getComputedStyle(document.getElementById('buttons')).display, score: !!o.ctx.autoland.score }; });
    // the pilot has moved the throttle a hair since, which the landing seen again is not to move back
    await p.evaluate(() => { window.orbitSketch.ctx.input.hands.throttle = 0.47; });
    await p.click('#btn-film');
    await p.waitForFunction(() => document.body.classList.contains('replay') && document.querySelector('#al-film span').textContent, null, WAIT);
    await p.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const before = await real(), first = await seen();
    const lever = await p.evaluate(() => window.orbitSketch.ctx.input.hands.throttle);   // in the deck's hold it goes back to its middle by itself (ring-fly.js)
    assert.equal(first.shot, 'FROM THE BRIDGE');
    assert.ok(first.on && first.toGo > 2300 && first.onDeck === 0 && first.craft, JSON.stringify(first));
    assert.deepEqual([first.bars, first.buttons], ['visible', 'none'], 'a film, and nothing of the page over it');
    await p.keyboard.press('v');
    await p.waitForFunction(() => document.querySelector('#al-film span').textContent === 'FROM THE WING', null, WAIT);
    // on to the touch, seen again; the craft in it is on its pad, and the core has not moved
    await p.evaluate(() => { const f = window.orbitSketch.ctx.autoland.film; f.clock = f.film.shots.at(-1).at + (f.tape.touch + 3.2 - f.film.shots.at(-1).from) / f.film.shots.at(-1).rate; });
    // read in the frame that shows it: a few tenths of a second on the film is over, and the flight goes on
    const then = await p.evaluate(() => new Promise((done) => {
      const look = () => {
        const o = window.orbitSketch, f = o.ctx.autoland.film, m = o.core.m;
        if (!(f.on && f.now.shot.name === 'THE TOUCH' && o.core.deck.onDeck > 0.5 && o.core.s.auto === 0)) { requestAnimationFrame(look); return; }   // and the crew has handed over again
        const at = m._oc_out() / 8;
        done({ t: m.HEAPF64[at], auto: m.HEAPF64[at + 2], hash: o.core.hash() });
      };
      look();
    }));
    assert.deepEqual(then, before, 'the core stands still while it plays, and nothing acts on what is only shown');
    assert.equal(await p.evaluate(() => window.orbitSketch.ctx.input.hands.throttle), lever, 'and the lever is where the film found it');
    await p.keyboard.press('w');
    await p.waitForFunction(() => !document.body.classList.contains('replay'), null, WAIT);
    const after = await seen();
    assert.ok(!after.on && after.onDeck === 1 && after.score, JSON.stringify(after));
    assert.equal(after.view, 0);
    // by its key, and left by 7, which is spent on that: asked of the flight, it would have the crew take off
    await p.keyboard.press('Shift+V');
    await p.waitForFunction(() => document.body.classList.contains('replay'), null, WAIT);
    await p.keyboard.press('7');
    await p.waitForFunction(() => !document.body.classList.contains('replay'), null, WAIT);
    await p.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    assert.equal((await real()).auto, 0, 'nobody takes off');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
