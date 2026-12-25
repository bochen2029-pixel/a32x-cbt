// The page keeps drawing where it is flown: from every start point, up through Mach 1, in the glow of the entry, past the
// stall, in both worlds. The parts' own tests run each part alone, and page.test.mjs that the page starts; what neither
// sees is one part's drawing meeting another's for the first time minutes into a flight. (It happened on 2026-12-23: the
// vapour at Mach 1 was cut by the old craft's fins, the new craft had others, and the page went black at Mach 0.98 with
// every other test green.) At each place the page's frames must go on, throw nothing, compile every shader they draw with,
// and show a picture. Build first
// (tools/build.mjs). Skipped without a built page or without Playwright and its Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { SCENE } from '../src/scenes-cards.js';

const require = createRequire(import.meta.url);
const page = new URL('../../build-web/index.html', import.meta.url);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { /* not installed here */ }
const why = !existsSync(fileURLToPath(page)) ? 'no built page: run tools/build.mjs' : !chromium ? 'Playwright is not installed' : false;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

// [what it is, the address, the page-side test that says it is there (its frames run by themselves until then), keys]
const PLACES = [
  ...Object.keys(SCENE).map((name) => [`the start point "${name}"`, `scene=${name}`, 'true']),
  ['up through Mach 1', 'at=97', 's.mach > 1.02'],
  ['up through Mach 1 at the high tier', 'q=high&at=98', 's.mach > 1.02'],
  ['down through Mach 1, coming home', 'at=775', 's.mach < 0.98', "o.command('return'); while (s.alt > 40000 || s.mach > 1.03) o.core.step(5);"],
  ['the entry, near the peak of its heat', 'at=775', 'true', "o.command('return'); while (!(o.core.ret.heat > 330000)) o.core.step(50);"],
  ['over Dallas in thrust vectoring, the stick held back', 'scene=aerobatics', 's.t > o.from + 4', "o.command('tv'); o.ctx.input.hands.throttle = 1; o.ctx.input.held.add('s'); o.from = s.t;"],
  ['the display off the runway, through the long lens from beside it', 'q=low', 's.auto === 8 && s.alt > 60 && o.ctx.camera.fov < 30', "o.command('show'); while (s.alt < 40 && !(s.crashed > 0)) o.core.step(5);"],
  ['the open Ring from orbit', 'world=open&at=775', 'true'],
  ['the open Ring from its hub', 'world=open&scene=port', 'true'],
  ['on the Ring\'s floor', 'walk=floor', 'true'],
];

test('the page draws on, without a fault, everywhere it is flown', { skip: why, timeout: 900000 }, async () => {
  const browser = await chromium.launch({ args: ARGS });
  const faults = [];
  try {
    const queue = [...PLACES];
    await Promise.all([0, 1].map(async () => {
      for (let place; (place = queue.shift());) {
        const [what, query, there, before = ''] = place, errors = [];
        const p = await browser.newPage({ viewport: { width: 480, height: 270 } });
        p.on('pageerror', (e) => errors.push(e.message));
        // a shader that does not compile throws nothing: three.js says so on the console, and what it draws is not there
        p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().replace(/\s+/g, ' ').slice(0, 300)); });
        try {
          await p.goto(`${page.href}?${query.includes('q=') ? '' : 'q=low&'}res=fixed&${query}`, { timeout: 240000 });
          await p.waitForFunction(() => window.orbitSketch, null, { timeout: 240000 });
          await p.addStyleTag({ content: 'body > :not(canvas), body > * :not(canvas) { visibility: hidden !important; } canvas { visibility: visible !important; }' });
          if (before) await p.evaluate(`(() => { const o = window.orbitSketch, s = o.core.s; ${before} })()`);
          const arrived = await p.waitForFunction(`(() => { const o = window.orbitSketch, s = o.core.s; return s.crashed > 0 || (${there}); })()`, null, { timeout: 60000 }).then(() => true, () => false);
          const drawn = () => p.evaluate(() => window.orbitSketch.renderer.info.render.frame);
          const from = await drawn();
          const went = await p.waitForFunction((n) => window.orbitSketch.renderer.info.render.frame > n + 30, from, { timeout: 60000 }).then(() => true, () => false);
          const shot = await p.screenshot();
          if (errors.length) faults.push(`${what}: ${errors[0]}`);
          else if (!went) faults.push(`${what}: the frames stopped`);
          else if (!arrived) faults.push(`${what}: never got there`);
          else if (await p.evaluate(() => window.orbitSketch.core.s.crashed > 0)) faults.push(`${what}: crashed`);
          else if (shot.length < 6000) faults.push(`${what}: a blank picture (${shot.length} bytes of PNG)`);
        } catch (e) { faults.push(`${what}: ${errors[0] || e.message.split('\n')[0]}`); }
        await p.close();
      }
    }));
  } finally {
    await browser.close();
  }
  assert.deepEqual(faults, []);
});
