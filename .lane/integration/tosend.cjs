// pictures for the owner, twice the pixels, each place by itself so that several can be taken at once: node tosend.cjs <name>
const { chromium } = require('playwright');
const PLACES = {
  mountains: ['q=high&scene=range', "o.core.step(300);", 5000, true],
  gulf: ['q=high&scene=gulf', "o.core.step(150);", 5000, true],
  loop: ['q=high&scene=aerobatics', "o.ctx.input.held.add('s');", 11000, true],
  title: ['q=high', '', 5000, true],
  climb: ['q=high&at=62', "Object.assign(o.ctx.input.look, { az: 0.5, el: 0.12, dist: 62 });", 2500],
  mach: ['q=high&at=98.4', '', 2600, true],
  vector: ['q=high&scene=aerobatics', "o.command('tv'); o.ctx.input.hands.throttle = 1; o.ctx.input.held.add('s');", 9000, true],
  ring: ['q=high&scene=orbit', "o.command('approach'); let k = 0; while (o.core.s.ringRange > 9000 && k++ < 4000) o.core.step(50); Object.assign(o.ctx.input.look, { az: 0.25, el: 0.12, dist: 60 });", 2500],
  glide: ['q=high&scene=approach', "o.core.step(1500);", 5000, true],
  deck: ['q=high&scene=hover', "Object.assign(o.ctx.input.look, { az: 0.6, el: 0.16, dist: 62 });", 4000],
  foot: ['q=high&walk=floor', '', 7000],
  town: ['q=high&walk=floor', "o.ctx.walk && o.ctx.walk.v && (o.ctx.walk.v.look.heading += 1.35);", 7000],
};
(async () => {
  const name = process.argv[2], [q, run, wait, hud] = PLACES[name];
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1120, height: 630 }, deviceScaleFactor: 2 }), errors = [];
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });
  await p.goto('file:///tmp/claude-0/s/508311917994/scratchpad/look-page.html?res=fixed&' + q, { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch, null, { timeout: 240000 });
  if (!hud) await p.addStyleTag({ content: 'body > :not(canvas), body > * :not(canvas) { visibility: hidden !important; } canvas { visibility: visible !important; }' });
  if (run) await p.evaluate(`(() => { const o = window.orbitSketch; ${run} })()`);
  await p.waitForTimeout(wait); await p.screenshot({ path: `s-${name}.png`, timeout: 240000 });
  console.log(name, await p.evaluate(() => { const s = window.orbitSketch.core.s; return JSON.stringify({ t: +s.t.toFixed(1), alt: Math.round(s.alt), range: Math.round(s.ringRange), crashed: s.crashed }); }), errors.length ? JSON.stringify(errors.slice(0, 2)) : '');
  await b.close();
})();
