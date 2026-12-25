const { chromium } = require('playwright');
(async () => {
  const page = process.argv[2], only = (process.argv[3] || '').split(',').filter(Boolean), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  const shot = async (name, q, run, wait = 9000, hud = false) => {
    if (only.length && !only.includes(name)) return;
    const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 }); p.on('pageerror', (e) => errors.push(name + ': ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(name + ': ' + m.text().slice(0, 160)); });
    await p.goto('file://' + page + '?res=fixed&' + q, { timeout: 240000 }); await p.waitForFunction(() => window.orbitSketch, null, { timeout: 180000 });
    if (!hud) await p.addStyleTag({ content: 'body > :not(canvas), body > * :not(canvas) { visibility: hidden !important; } canvas { visibility: visible !important; }' });
    if (run) await p.evaluate(`(() => { const o = window.orbitSketch; ${run} })()`);
    await p.waitForTimeout(wait); await p.screenshot({ path: 'u-' + name + '.png', timeout: 240000 });
    console.log(name, await p.evaluate(() => JSON.stringify({ t: +window.orbitSketch.core.s.t.toFixed(1), crashed: window.orbitSketch.core.s.crashed, fov: +window.orbitSketch.ctx.camera.fov.toFixed(1) }))); await p.close();
  };
  await shot('front', 'q=high', '', 5000, true);
  await shot('climb', 'q=high&at=60', "Object.assign(o.ctx.input.look, { az: 0.5, el: 0.12, dist: 70 });");
  await shot('mach', 'q=high&at=98.5', '', 3000);
  await shot('high', 'q=high&at=150', '');
  await shot('orbit', 'q=high&at=775', "Object.assign(o.ctx.input.look, { az: 0, el: 0.2, dist: 70 });");
  await shot('approach', 'q=high&scene=approach', '', 4000, true);
  await shot('hover', 'q=high&scene=hover', '', 4000, true);
  await shot('deck', 'q=high&scene=deck', "Object.assign(o.ctx.input.look, { az: 0.6, el: 0.15, dist: 60 });");
  await shot('step', 'q=high&scene=deck', "o.command('walk');", 7000);
  await shot('floor', 'q=high&walk=floor', '', 7000);
  await shot('final', 'q=high&scene=final', '', 3000);
  await shot('aero', 'q=high&scene=aerobatics', "o.command('tv');", 5000, true);
  console.log('errors', errors); await b.close();
})();
