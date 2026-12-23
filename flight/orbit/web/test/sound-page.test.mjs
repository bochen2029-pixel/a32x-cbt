// The sound in the built page, as a person meets it: silent and waiting until the first key, then there; its beds made between
// frames, none of them holding one up for long; muted, silent. Build first (tools/build.mjs). Skipped without a built
// page or without Playwright and its Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url), page = new URL('../../build-web/index.html', import.meta.url);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { /* not installed here */ }
const why = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

test('the page is silent until a key, and then sounds; its beds hold up no frame; muted, it is silent again', { skip: why, timeout: 240000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  try {
    const p = await (await browser.newContext({ viewport: { width: 480, height: 300 } })).newPage(), errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await p.goto(`${page.href}?q=low`, { timeout: 120000 });
    await p.waitForFunction(() => window.orbitSketch && window.orbitSketch.core.s.t > 0, null, { timeout: 120000 });
    const at = (f) => p.evaluate(f);
    assert.match(await at(() => window.orbitSketch.ctx.sound.state), /waiting for a key/);
    await p.keyboard.press('v');   // any key: this one looks from the cockpit
    await p.waitForFunction(() => window.orbitSketch.ctx.sound.on, null, { timeout: 30000 });
    await p.waitForFunction(() => window.orbitSketch.ctx.sound.level() > 1e-4, null, { timeout: 60000 });
    assert.equal(await at(() => window.orbitSketch.ctx.VIEWS[window.orbitSketch.state.view]), 'cockpit');
    await p.waitForFunction(() => window.orbitSketch.ctx.sound.making.left === 0, null, { timeout: 120000 });
    const { longest } = await at(() => window.orbitSketch.ctx.sound.making);
    assert.ok(longest > 0 && longest < 120, `a bed held a frame up for ${longest.toFixed(0)} ms`);   // a machine that draws in software and is shared; 4 ms is what each is given
    await p.keyboard.press('y');
    await p.waitForFunction(() => !window.orbitSketch.ctx.sound.on, null, { timeout: 30000 });
    assert.equal(await at(() => window.orbitSketch.ctx.sound.state), 'muted');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
