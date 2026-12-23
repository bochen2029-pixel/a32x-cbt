// The built page flown with made-up sticks, throttles and pedals, listed to it as a browser lists real ones: plugged in in
// the middle of a flight, they fly at once and the page says what it took them for; pulled out, they let go; the deck's
// hold and the walk take the stick as the air does; and the page that binds them holds the flight, binds what is moved,
// keeps it for the next visit and carries it as text. Build first (tools/build.mjs). Skipped without a built page or
// without Playwright and its Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const page = new URL('../../build-web/index.html', import.meta.url);
let chromium = null, devices = null;
try { ({ chromium, devices } = require('playwright')); } catch { /* not installed here */ }
const why = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const WAIT = { timeout: 60000, polling: 50 };

// What the browser would list: window.plugged, made of these.
function madeUp() {
  const btn = (n) => Array.from({ length: n }, () => ({ pressed: false, value: 0 }));
  window.stick = { id: 'A Flight Stick (Vendor: 0abc Product: 0001)', index: 0, mapping: '', connected: true, axes: [0, 0, 0, 0, 0, 0, 1, 0, 0, 3.2857], buttons: btn(12) };
  window.levers = { id: 'Some Throttle Unit (Vendor: 0abc Product: 0002)', index: 1, mapping: '', connected: true, axes: [0, 0, 1, 0, 0, 0], buttons: btn(6) };
  window.plugged = [];
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => { if (window.plugged === 'refused') throw new DOMException('no', 'SecurityError'); return window.plugged; } });
}

async function open(browser, query, options = { viewport: { width: 1000, height: 640 } }, context = null) {
  const c = context || await browser.newContext(options), p = await c.newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(madeUp);
  await p.goto(page.href + query, { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch, null, { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch.core.s.t > 0 || document.querySelector('#sticks.shown'), null, WAIT);
  await p.evaluate(() => {
    window.said = [];
    const say = document.querySelector('#say');
    new MutationObserver(() => { if (say.textContent) window.said.push(say.textContent); }).observe(say, { childList: true, characterData: true, subtree: true });
  });
  return { p, errors, context: c };
}
const until = (p, fn, arg) => p.waitForFunction(fn, arg, WAIT);
const heard = (p, re) => until(p, (src) => window.said.some((t) => new RegExp(src).test(t)), re.source);

test('a stick and a throttle plugged in over Dallas fly at once, and pulled out let go', { skip: why, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(browser, '?q=low&scene=aerobatics');
    await p.evaluate(() => { window.plugged = [window.stick, null, window.levers]; });
    await heard(p, /taken for a (stick|throttle): .*\/ shows it, and changes it/);
    const thr = await p.evaluate(() => window.orbitSketch.ctx.input.hands.throttle);
    assert.ok(thr > 0.05 && thr < 0.3, 'a lever not moved took the throttle');
    // the stick to the right banks it right; pulled back, the nose comes up
    await p.evaluate(() => { window.stick.axes[0] = 0.9; });
    await until(p, () => window.orbitSketch.core.s.roll > 20);
    await p.evaluate(() => { window.stick.axes[0] = -0.9; });
    await until(p, () => window.orbitSketch.core.s.roll < 5);
    await p.evaluate(() => { window.stick.axes[0] = 0; window.stick.axes[1] = 0.9; });
    await until(p, () => window.orbitSketch.core.s.pitch > 12);
    // the lever pushed forward opens the drive to where it stands; = and − take it over; moved, it has it again
    await p.evaluate(() => { window.stick.axes[1] = 0; window.levers.axes[2] = -0.4; });
    await until(p, () => Math.abs(window.orbitSketch.core.s.throttle - 0.7) < 0.04);
    await p.keyboard.press('x');
    await until(p, () => window.orbitSketch.core.s.throttle < 0.02);
    await until(p, () => /the lever stands at (69|70)%, the throttle at 0%/.test(document.querySelector('#readouts').textContent));
    await p.evaluate(() => { window.levers.axes[2] = -1; });
    await until(p, () => window.orbitSketch.core.s.throttle > 0.97);
    // pulled out hard over: the craft is not left turning, the throttle stays, and the page says it is gone
    await p.evaluate(() => { window.stick.axes[0] = 1; });
    await until(p, () => window.orbitSketch.ctx.input.hands.roll === 1);
    await p.evaluate(() => { window.plugged = []; });
    await heard(p, /is gone: .* fly on, the throttle where it was/);
    assert.deepEqual(await p.evaluate(() => [window.orbitSketch.ctx.input.hands.roll, window.orbitSketch.ctx.input.hands.throttle]), [0, 1]);
    // moved while a crew flies, it is told who has the controls and which of its buttons takes them; and that button does
    await p.evaluate(() => { window.stick.axes[0] = 0; window.plugged = [window.stick]; window.orbitSketch.command('return'); });
    await until(p, () => Math.round(window.orbitSketch.core.s.auto) === 3);
    await p.evaluate(() => { window.stick.axes[0] = 1; });
    await heard(p, /^The crew has the controls: button 2, or Space takes them/);
    await p.evaluate(() => { window.stick.axes[0] = 0; window.stick.buttons[1] = { pressed: true, value: 1 }; });
    await until(p, () => Math.round(window.orbitSketch.core.s.auto) === 0);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test('the deck\'s hold and the walk take the stick as the air does', { skip: why, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors, context } = await open(browser, '?q=low&scene=hover');
    await p.evaluate(() => { window.plugged = [window.stick, window.levers]; });
    await p.evaluate(() => { window.stick.axes[1] = -1; });   // pushed: away along the deck, the way the nose points
    await until(p, () => window.orbitSketch.core.deck.along > 3);
    await p.evaluate(() => { window.stick.axes[1] = 0; });
    await until(p, () => Math.abs(window.orbitSketch.core.deck.along) < 0.3);
    assert.ok(await p.evaluate(() => Math.abs(window.orbitSketch.core.deck.height - 20) < 0.5), 'the lever, not moved, let the craft sink');
    await p.evaluate(() => { window.levers.axes[2] = -1; });
    await until(p, () => window.orbitSketch.core.deck.vertical > 3);
    assert.deepEqual(errors, []);
    await p.close();
    const walk = await open(browser, '?q=low&walk=floor', null, context);
    await until(walk.p, () => window.orbitSketch.ctx.walk.v.on);
    const from = await walk.p.evaluate(() => { const o = window.orbitSketch.ctx.walk.v.core.o; return [o.eyeX, o.eyeY, o.eyeZ]; });
    await walk.p.evaluate(() => { window.plugged = [window.stick]; window.stick.axes[1] = -1; });
    await until(walk.p, (a) => { const o = window.orbitSketch.ctx.walk.v.core.o; return Math.hypot(o.eyeX - a[0], o.eyeY - a[1], o.eyeZ - a[2]) > 1; }, from);
    const heading = await walk.p.evaluate(() => window.orbitSketch.ctx.walk.v.look.heading);
    await walk.p.evaluate(() => { window.stick.axes[1] = 0; window.stick.axes[5] = 1; });   // the twist turns the walker
    await until(walk.p, (h) => Math.abs(window.orbitSketch.ctx.walk.v.look.heading - h) > 0.3, heading);
    assert.deepEqual(walk.errors, []);
  } finally { await browser.close(); }
});

test('the page that binds them: the flight waits, what is moved is bound, kept for the next visit, and carried as text', { skip: why, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors, context } = await open(browser, '?q=low&scene=aerobatics');
    await p.keyboard.press('/');
    await until(p, () => /Nothing is connected that this page can see/.test(document.querySelector('#sticks').textContent));
    await p.evaluate(() => { window.plugged = [window.stick]; });
    await until(p, () => /A Flight Stick/.test(document.querySelector('#sticks').textContent) && document.querySelector('#sticks .tag').textContent === 'A GUESS');
    // moved here, it moves its bar and not the craft
    const t = await p.evaluate(() => window.orbitSketch.core.s.t);
    await p.evaluate(() => { window.stick.axes[0] = 0.8; });
    await until(p, () => parseFloat(document.querySelector('#sticks .bar i').style.left) > 85);
    assert.deepEqual(await p.evaluate(() => [window.orbitSketch.core.s.t, window.orbitSketch.ctx.input.hands.roll]), [t, 0]);
    await p.evaluate(() => { window.stick.axes[0] = 0; });
    // set up by moving it, this stick being made the other way about: its axis 4 is across, and falls to the right
    const asked = (re) => until(p, (src) => { const a = document.querySelector('#sticks .ask strong'); return a && new RegExp(src).test(a.textContent); }, re.source);
    await p.click('#sticks .main');
    await asked(/^Push the stick to the right/);
    await p.evaluate(() => { window.stick.axes[3] = -0.9; });
    await until(p, () => /axis 4 is moving/.test(document.querySelector('#sticks .ask').textContent));
    await p.evaluate(() => { window.stick.axes[3] = 0; });
    await asked(/^Pull the stick back/);
    await p.click('#sticks .ask button');   // SKIP
    await asked(/^Twist it/);
    await p.click('#sticks .ask button');
    await asked(/^Pull the throttle right back/);
    await p.evaluate(() => { window.stick.axes[7] = 1; });
    await p.waitForTimeout(700);   // right back, and held there: one end is not both
    await asked(/^Pull the throttle right back/);
    await p.evaluate(() => { window.stick.axes[7] = -1; });
    await asked(/^Push the hat up/);
    await p.evaluate(() => { window.stick.axes[9] = -1; });
    await until(p, () => /Look about: the hat/.test(document.querySelector('#sticks .ask').textContent));
    await p.evaluate(() => { window.stick.axes[9] = 3.2857; });
    await asked(/^Press the button for: crew on, off/);
    await p.evaluate(() => { window.stick.buttons[9] = { pressed: true, value: 1 }; });
    await asked(/^Press the button for: brakes/);
    await p.evaluate(() => { window.stick.buttons[9] = { pressed: false, value: 0 }; });
    await p.locator('#sticks .ask button', { hasText: 'STOP HERE' }).click();
    assert.equal(await p.$eval('#sticks .tag', (e) => e.textContent), 'YOURS');
    // tuned: the dead zone by its slide, and the text of it all
    await p.locator('#sticks .tools button', { hasText: 'TUNE' }).first().click();
    await p.locator('#sticks .tune input').first().fill('50');
    assert.equal(await p.evaluate(() => Object.values(window.orbitSketch.ctx.input.pads.devices[0].profile.axes).some((a) => a.dead === 0.2)), true);
    await p.locator('#sticks button', { hasText: 'AS TEXT' }).click();
    await p.waitForSelector('#sticks textarea', WAIT);
    const text = await p.$eval('#sticks textarea', (e) => e.value);
    assert.match(text, /"runway-to-ring sticks"/);
    await p.keyboard.press('Escape');
    await until(p, () => !document.querySelector('#sticks').classList.contains('shown'));
    // and it flies so: axis 4 falling banks right, axis 1 nothing any more, button 10 hands it to the crew
    await p.evaluate(() => { window.stick.axes[3] = -0.9; window.stick.axes[0] = -1; });
    await until(p, () => window.orbitSketch.core.s.roll > 15);
    await p.evaluate(() => { window.stick.axes[3] = 0; window.stick.axes[0] = 0; window.stick.buttons[9] = { pressed: true, value: 1 }; });
    await until(p, () => Math.round(window.orbitSketch.core.s.auto) === 3);
    assert.deepEqual(errors, []);
    await p.close();
    // the next visit
    const next = await open(browser, '?q=low&scene=aerobatics', null, context);
    await next.p.evaluate(() => { window.plugged = [window.stick]; });
    await heard(next.p, /^A Flight Stick, as you bound it/);
    // another browser: pasted in, and what is not ours refused with a reason
    const other = await open(browser, '?q=low&sticks');
    await other.p.evaluate(() => { window.plugged = [window.stick]; });
    await other.p.locator('#sticks button', { hasText: 'AS TEXT' }).click();
    await other.p.waitForSelector('#sticks textarea', WAIT);
    await other.p.fill('#sticks textarea', '{"form":"something else"}');
    await other.p.locator('#sticks button', { hasText: 'READ IT IN' }).click();
    await until(other.p, () => /not this page's/.test(document.querySelector('#sticks').textContent));
    await other.p.fill('#sticks textarea', text);
    await other.p.locator('#sticks button', { hasText: 'READ IT IN' }).click();
    await until(other.p, () => document.querySelector('#sticks .tag').textContent === 'YOURS' && /Read in: A Flight Stick/.test(document.querySelector('#sticks').textContent));
    assert.deepEqual([...next.errors, ...other.errors], []);
  } finally { await browser.close(); }
});

test('a page whose host refuses it game controllers says so, and on a phone the page of sticks fits', { skip: why, timeout: 300000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { p, errors } = await open(browser, '?q=low', { ...devices['iPhone 13'], deviceScaleFactor: 1 });
    await p.evaluate(() => { window.plugged = 'refused'; window.orbitSketch.command('pads'); });
    await until(p, () => /may not read game controllers here/.test(document.querySelector('#sticks').textContent));
    await p.evaluate(() => { window.plugged = [window.stick, window.levers]; });
    await until(p, () => document.querySelectorAll('#sticks .devices .box').length === 2);
    const past = await p.$$eval('#sticks .box, #sticks button, #sticks select', (all) => all.filter((e) => e.offsetParent && (e.getBoundingClientRect().right > innerWidth + 0.5 || e.getBoundingClientRect().left < -0.5)).map((e) => e.textContent.slice(0, 40)));
    assert.deepEqual(past, []);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
