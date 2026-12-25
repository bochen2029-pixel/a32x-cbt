#!/usr/bin/env node
// boom-shoot.mjs: the sound barrier shot frame by frame, for judging it as a film editor would. Each sequence flies the built
// page's own core to just before Mach 1 (or before the boom comes down), then on a few core steps for each frame it draws, so
// that what the page keeps of the craft's way fills as it does in play, and takes a picture where one is named. Needs
// Playwright and its Chromium (NODE_PATH=$(npm root -g) where they are installed globally); draws in software: a sequence takes
// one to two minutes. Nothing it writes is committed. MIT.
//
//   node flight/orbit/web/tools/boom-shoot.mjs --out <folder> [--only climb,low,...] [--q low|medium|high|ultra]
//        [--w 800 --h 450] [--clean] [--page flight/orbit/build-web/index.html] [--list]
//
//   climb    the crew's climb through Mach 1 at 7.5 km, from the chase view        low     a pilot at 300 m over Dallas, the same
//   cockpit  the crew's climb from the flight deck                                 cabin   the low pass from the flight deck
//   ground   the low pass from under its path                                      runway  the take-off from beside 17C, and on
//   home     the flight home's boom, from where it comes down
// --clean hides the readouts and buttons.

import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { lowPass } from './boom-pilot.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const view = (name) => `o.state.view = o.ctx.VIEWS.indexOf('${name}');`;
// at: seconds into the crew's flight; until: flown there by hand first, to this Mach number; then [core steps a frame, frames, the picture's name]
const SEQUENCES = {
  climb: { at: 96.5, run: [[20, 6], [5, 1, '-0.1'], [5, 2, '0.1'], [10, 4, '0.9'], [10, 5, '1.9'], [5, 3, '2.2'], [5, 1, '2.3'], [5, 1, '2.4'], [5, 1, '2.5'], [5, 2, '2.7'], [5, 2, '2.9'], [10, 5, '3.9'], [20, 8, '7.1']] },
  low: { hand: 0.95, run: [[20, 7], [5, 1, '-0.4'], [5, 5, '0.1'], [10, 4, '0.9'], [10, 3, '1.5'], [5, 3, '1.8'], [5, 1, '1.9'], [5, 1, '2.0'], [5, 1, '2.1'], [5, 1, '2.2'], [5, 1, '2.3'], [5, 2, '2.5'], [10, 4, '3.3']] },
  cockpit: { at: 95, before: view('cockpit'), run: [[25, 7], [5, 1, '-0.2'], [5, 3, '0.1'], [3, 1, '0.2'], [5, 2, '0.4'], [5, 4, '0.8'], [10, 5, '1.8'], [10, 7, '3.2']] },
  cabin: { hand: 0.95, before: view('cockpit'), run: [[20, 7], [5, 3, '-0.2'], [5, 2, '0.1'], [5, 2, '0.3'], [5, 4, '0.7'], [10, 8, '2.3']] },
  ground: { hand: 1.03, run: [[5, 3], view('from the ground'), [5, 1, 'before'], [20, 10], [10, 2, '-2.7'], [10, 5, '-1.7'], [10, 3, '-1.1'], [5, 5, '-0.6'], [5, 3, '-0.3'], [5, 2, '-0.1'], [5, 1, '0'], [5, 1, '0.1'], [5, 1, '0.2'], [5, 2, '0.4'], [5, 4, '0.8'], [10, 6, '2']] },
  runway: { at: 30, before: view('from the ground'), run: [[25, 4, '32'], [25, 6, '35'], [25, 6, '38'], [10, 5, '39'], [10, 3, '40'], [10, 3, '40.5'], [10, 4, '41'], [25, 6, '44'], [200, 5, '64'], [250, 8, '104']] },
  home: { at: 775, before: "o.command('return'); for (let n = 0; n < 20000 && !(s.alt < 31000 && o.core.boom.mach < 2.2 && o.core.ret.phase >= 6) && !s.crashed; n++) o.core.step(100);", run: [[5, 2], view('from the ground'), [5, 2, '0'], [250, 8, '1'], [250, 8, '2'], [250, 6, '3']] },
};

const args = process.argv.slice(2), opt = (name, or) => { const i = args.indexOf(`--${name}`); return i < 0 ? or : args[i + 1]; };
if (args.includes('--list') || !opt('out')) { console.log(Object.keys(SEQUENCES).join(' ')); process.exit(args.includes('--list') ? 0 : 2); }
const only = opt('only', Object.keys(SEQUENCES).join(',')).split(','), out = resolve(opt('out')), page = resolve(opt('page', join(here, '..', '..', 'build-web', 'index.html')));
for (const name of only) if (!SEQUENCES[name]) { console.error(`no sequence "${name}": ${Object.keys(SEQUENCES).join(' ')}`); process.exit(2); }
mkdirSync(out, { recursive: true });
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = 0;
for (const name of only) {
  const q = SEQUENCES[name], errors = [], p = await browser.newPage({ viewport: { width: Number(opt('w', 800)), height: Number(opt('h', 450)) } });
  p.setDefaultTimeout(600000);
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(`${pathToFileURL(page).href}?res=fixed&q=${opt('q', 'medium')}${q.at ? `&at=${q.at}` : ''}`);
  await p.waitForFunction(() => window.orbitSketch || document.getElementById('status')?.className === 'failed');
  const said = await p.evaluate(() => (window.orbitSketch ? '' : document.getElementById('status').textContent));
  if (said) { console.error(`${name}: the page says ${said}`); failed = 1; await p.close(); continue; }
  if (args.includes('--clean')) await p.addStyleTag({ content: '#top,#readouts,#buttons,#stick,#throttle,#help,#say,#fpm,#target,.mark,#fd-panel,.fd{visibility:hidden!important}' });
  const run = (js) => p.evaluate(`(() => { const o = window.orbitSketch, s = o.core.s; ${js} })()`);
  await run(`o.state.warp = 0; document.getElementById('help')?.classList.remove('shown'); window.on = (n) => o.core.step(n);`);
  if (q.hand) await run(`o.command('fd'); o.command('fd'); window.on = (${lowPass})(o.core, o.ctx.input.hands, { alt: 300, hdg: 150 }); while (s.t < 200 && o.core.boom.mach < ${q.hand}) window.on(5);`);
  if (q.before) await run(q.before);
  // two animation frames for each: one to draw what the core has done, one for it to have been shown
  const draw = () => p.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => { window.orbitSketch.renderer.getContext().finish(); done(); }))));
  for (const act of q.run) {
    if (typeof act === 'string') { await run(act); continue; }
    const [n, frames, shot] = act;
    for (let i = 0; i < frames; i++) { await run(`window.on(${n});`); await draw(); }
    if (!shot) continue;
    writeFileSync(join(out, `${name}_${shot}.png`), await p.screenshot());
    console.log(`${name} ${shot}:`, await run("const b = o.core.boom; return `${s.t.toFixed(2)} s, Mach ${b.mach.toFixed(4)}, ${s.alt.toFixed(0)} m`;"));
  }
  if (errors.length) { failed = 1; console.error(`${name}: ${[...new Set(errors)].join('; ')}`); }
  await p.close();
}
await browser.close();
process.exit(failed);
