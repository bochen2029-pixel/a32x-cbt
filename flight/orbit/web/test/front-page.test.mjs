// The built page's front, as a person meets it: the title before anything else, each way out of it going where it says, also
// when it is chosen while the page still loads; the panels showing what can be done; the help holding the flight while it is
// read; and on a phone everything on the screen, big enough for a thumb and clear of the stick. Build first (tools/build.mjs).
// Skipped without a built page or without Playwright and its Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const page = new URL('../../build-web/index.html', import.meta.url);
let chromium = null, devices = null;
try { ({ chromium, devices } = require('playwright')); } catch { /* not installed here */ }
const skip = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const WAIT = { timeout: 60000, polling: 50 }, TAP = { timeout: 60000 };

async function open(browser, query, options, early) {
  const context = await browser.newContext(options), p = await context.newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => {   // all the page says, kept: a word on the screen lasts 3.5 s
    window.said = [];
    document.addEventListener('DOMContentLoaded', () => {
      const say = document.querySelector('#say');
      new MutationObserver(() => { if (say.textContent) window.said.push(say.textContent); }).observe(say, { childList: true, characterData: true, subtree: true });
    });
  });
  if (early) await p.addInitScript(early);
  await p.goto(page.href + query, { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch || /^Failed/.test((document.querySelector('#status') || {}).textContent || ''), null, { timeout: 240000 });
  assert.ok(!/^Failed/.test(await p.$eval('#status', (e) => e.textContent)), `${query}: failed to start`);
  await p.waitForFunction(() => window.orbitSketch.core.s.t > 0, null, WAIT);
  return { p, context, errors };
}
const heard = (p, re) => p.waitForFunction((src) => window.said.some((t) => new RegExp(src).test(t)), re.source, WAIT);
const frames = (p, n) => p.evaluate((k) => new Promise((done) => { const f = (i) => (i <= 0 ? done() : requestAnimationFrame(() => f(i - 1))); f(k); }), n);
const crewPanel = (p) => p.$$eval('#buttons [data-group="crew"] button', (all) => all.filter((b) => b.getClientRects().length).map((b) => b.textContent));

test('the title first, then the controls and what to do with them; the help holds the flight', { skip, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, context, errors } = await open(browser, '?q=low', { viewport: { width: 1280, height: 720 } });
    // the title alone: what it is, three ways, and what happens if none is taken
    assert.ok(await p.isVisible('#first h1'));
    assert.equal(await p.$$eval('#first .ways button', (b) => b.length), 3);
    for (const id of ['#buttons', '#readouts', '#top', '#touch']) assert.ok(!(await p.isVisible(id)), `${id} waits behind the title`);
    await p.waitForFunction(() => /lets the brakes go in \d+ seconds/.test(document.querySelector('#first .wait').textContent), null, WAIT);
    // the arrows go from way to way, and fly nothing
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('ArrowRight');
    assert.equal(await p.evaluate(() => document.activeElement.dataset.first), 'crew');
    await p.evaluate(() => document.activeElement.blur());

    // the first shot stands behind the words, and the look round the craft is the page's own under it (look-page.test.mjs)
    assert.equal(await p.evaluate(() => window.orbitSketch.ctx.opening.share), 1);

    // the controls: by hand, off the brakes, told what to do; what the crew can do from here and no more; keys on the buttons
    await p.keyboard.press(' ');
    await p.waitForFunction(() => Math.round(window.orbitSketch.core.s.auto) === 0 && !document.querySelector('#first'), null, WAIT);
    await heard(p, /^Your controls: hold the = key for power$/);
    assert.equal(await p.evaluate(() => window.orbitSketch.ctx.input.hands.brake), 0);
    await p.waitForFunction(() => document.querySelector('#hint').textContent === 'hold the = key for power', null, WAIT);
    assert.ok(await p.isVisible('#buttons'));
    await p.waitForFunction(() => { const c = window.orbitSketch.ctx, l = c.input.look; return c.opening.share === 0 && l.az === 0 && l.el === 0.2 && l.dist === 70; }, null, WAIT);   // behind it, to fly from
    assert.deepEqual(await crewPanel(p), ['CREW', 'TO ORBIT']);
    assert.deepEqual(await p.$$eval('#buttons .group', (g) => g.map((x) => x.dataset.group)), ['go', 'crew', 'craft', 'view', 'page']);
    assert.equal(await p.$eval('#btn-gear', (b) => `${b.dataset.key} ${b.getAttribute('aria-pressed')} ${b.title}`), 'G true Gear up / down · G');
    // = held: the next thing is said as it comes
    await p.keyboard.down('=');
    await heard(p, /^Q E: keep to the centre line/);
    await p.keyboard.up('=');

    // the help: the flight waits while it is read; a key on it does what it says, and puts it away
    await p.keyboard.press('h');
    await p.waitForFunction(() => window.orbitSketch.state.warp === 0, null, WAIT);
    await frames(p, 2);
    const t = await p.evaluate(() => window.orbitSketch.core.s.t);
    await frames(p, 5);
    assert.equal(await p.evaluate(() => window.orbitSketch.core.s.t), t, 'the flight waits');
    const fits = await p.$eval('#help', (e) => e.scrollHeight <= e.clientHeight + 1);
    assert.ok(fits, 'the whole help is on a 1280 x 720 screen');
    await p.keyboard.press('v');
    await p.waitForFunction(() => window.orbitSketch.state.view === 1 && window.orbitSketch.state.warp === 1 && !document.querySelector('#help').classList.contains('shown'), null, WAIT);
    await p.keyboard.press('h');
    await p.waitForFunction(() => document.querySelector('#help').classList.contains('shown'), null, WAIT);
    await p.keyboard.press('Escape');
    await p.waitForFunction((was) => window.orbitSketch.core.s.t > was && window.orbitSketch.state.warp === 1, t, WAIT);

    // the view alone, and back by the same key, by Esc, and by a click on it; a drag looks about and leaves it alone
    const gates = () => p.evaluate(() => { const { camera, near, autoland } = window.orbitSketch.ctx; return [near.getObjectByName('glide path'), autoland.path.lines].map((g) => camera.layers.test(g.layers)); });
    const panels = () => p.$$eval('#readouts, #buttons .group, #top', (all) => all.filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').length);
    assert.ok(await panels() > 5);
    for (const back of [() => p.keyboard.press(']'), () => p.keyboard.press('Escape'), () => p.mouse.click(500, 330)]) {
      await p.keyboard.press(']');
      await p.waitForFunction(() => document.body.classList.contains('clear'), null, WAIT);
      assert.equal(await panels(), 0);
      await p.mouse.move(400, 300);
      await p.mouse.down();
      await p.mouse.move(460, 300);
      await p.mouse.up();
      assert.equal(await panels(), 0, 'a drag looks about');
      assert.deepEqual(await gates(), [false, false], 'nor the gates in the air');
      await back();
      await p.waitForFunction(() => !document.body.classList.contains('clear'), null, WAIT);
      assert.ok(await panels() > 5);
      assert.deepEqual(await gates(), [true, true]);
    }

    // the crew again, and a hand on the stick's keys: nothing comes of it, and the page says why
    await p.keyboard.press(' ');
    await p.waitForFunction(() => Math.round(window.orbitSketch.core.s.auto) === 1, null, WAIT);
    await p.keyboard.down('w');
    await heard(p, /^The crew has the controls: Space takes them$/);
    await p.keyboard.up('w');
    assert.deepEqual(errors, []);
    await context.close();
  } finally {
    await browser.close();
  }
});

test('a way chosen while the page loads is taken once it has; left alone, the title goes when the brakes do', { skip, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const small = { viewport: { width: 640, height: 400 } };
    const early = () => document.addEventListener('DOMContentLoaded', () => document.querySelector('[data-first="tour"]').click());
    const titled = () => document.addEventListener('DOMContentLoaded', () => { window.titled = !!document.querySelector('#first'); });   // before the flight has loaded
    const [one, two, three] = await Promise.all([open(browser, '?q=low', small, early), open(browser, '?q=low', small, titled), open(browser, '?q=low&at=60', small, titled)]);
    await one.p.waitForFunction(() => /^KDFW, runway 17C/.test(document.querySelector('#tour-caption').textContent) && !document.querySelector('#first'), null, WAIT);

    assert.ok(await two.p.isVisible('#first'));
    assert.equal(await two.p.evaluate(() => window.titled), true, 'there from the first moment');
    // whoever moves the eye has it: a drag, and the title's own way round is over
    await two.p.evaluate(() => { window.orbitSketch.ctx.input.look.az = 0.7; });
    await frames(two.p, 5);
    assert.equal(await two.p.evaluate(() => window.orbitSketch.ctx.input.look.az), 0.7);
    await two.p.evaluate(() => { window.orbitSketch.core.step(1000); });
    await two.p.waitForFunction(() => !document.querySelector('#first') && !document.body.classList.contains('first'), null, WAIT);
    assert.ok(await two.p.isVisible('#readouts'));
    assert.equal(await two.p.evaluate(() => Math.round(window.orbitSketch.core.s.auto)), 1, 'the crew flies on');

    // an address that says where to begin has no title, nor while it loads
    assert.equal(await three.p.$('#first'), null);
    assert.equal(await three.p.evaluate(() => window.titled), false);
    assert.ok(await three.p.isVisible('#buttons'));
    for (const x of [one, two, three]) assert.deepEqual(x.errors, []);
  } finally {
    await browser.close();
  }
});

test('on a phone: three ways a thumb can hit, six buttons that go with the flight, and MORE in named panels clear of the stick', { skip, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const phone = { ...devices['iPhone 13'], deviceScaleFactor: 1 };
    const { p, context, errors } = await open(browser, '?q=low', phone);
    const boxes = (sel) => p.$$eval(sel, (all) => all.filter((b) => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden').map((b) => { const r = b.getBoundingClientRect(); return { name: b.textContent, l: r.left, t: r.top, r: r.right, b: r.bottom }; }));
    const clear = (list, least) => {
      for (const [i, a] of list.entries()) {
        assert.ok(a.l >= 0 && a.t >= 0 && a.r <= 390 && a.b <= 664, `${a.name} is off the screen`);
        assert.ok(a.b - a.t >= least && a.r - a.l >= 60, `${a.name} is ${(a.r - a.l).toFixed(0)} x ${(a.b - a.t).toFixed(0)}`);
        for (const c of list.slice(i + 1)) assert.ok(a.r <= c.l || c.r <= a.l || a.b <= c.t || c.b <= a.t, `${a.name} over ${c.name}`);
      }
    };
    const ways = await boxes('#first .ways button');
    assert.equal(ways.length, 3);
    clear(ways, 44);
    // where the craft stands on the screen: the ways leave it in sight
    assert.ok(Math.min(...ways.map((w) => w.t)) > 664 * 0.55, `the first way at ${ways[0].t.toFixed(0)} px`);
    await p.tap('[data-first="scenes"]', TAP);
    await p.waitForFunction(() => document.querySelector('#scenes').classList.contains('shown'), null, WAIT);
    await p.tap('#scenes .close', TAP);

    const six = async () => (await boxes('#buttons button')).sort((a, b) => a.t - b.t || a.l - b.l).map((b) => b.name);
    await p.waitForFunction(() => document.querySelectorAll('#buttons button.quick').length === 6, null, WAIT);
    assert.deepEqual(await six(), ['CREW', 'TO ORBIT', 'MAP', 'VIEW', 'TIME +', 'MORE']);
    clear([...await boxes('#buttons button'), ...await boxes('#stick, #throttle')].map((b, i) => ({ ...b, name: b.name || `the stick or the throttle ${i}`, r: b.name === '' && b.r - b.l < 60 ? b.l + 60 : b.r })).filter((b) => b.r <= 390), 40);

    await p.tap('#btn-more', TAP);
    await p.waitForFunction(() => document.querySelector('#buttons').classList.contains('open'), null, WAIT);
    const open6 = await boxes('#buttons button'), stick = await boxes('#stick');
    clear([...open6, { ...stick[0], name: 'the stick' }], 36);
    assert.ok(open6.length >= 14, `${open6.length} buttons`);
    assert.equal(await p.$$eval('#buttons .group', (g) => g.filter((x) => getComputedStyle(x, '::before').display !== 'none').length), 5, 'each panel named');
    await p.tap('#btn-more', TAP);

    // in orbit the two that go with the flight are the Ring's
    await p.evaluate(() => window.orbitSketch.command('scene-orbit'));
    await p.waitForFunction(() => /DOCK/.test([...document.querySelectorAll('#buttons button.quick')].map((b) => b.textContent).join()), null, WAIT);
    const there = await six();
    assert.deepEqual([there[0], ...there.slice(3)], ['CREW', 'VIEW', 'TIME +', 'MORE'], 'the four that stay are where they were');
    assert.deepEqual(errors, []);
    await context.close();
  } finally {
    await browser.close();
  }
});
