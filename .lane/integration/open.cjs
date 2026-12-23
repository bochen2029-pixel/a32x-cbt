const { chromium } = require('playwright');
(async () => {
  const page = process.argv[2], b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  const shot = async (name, q, run, wait = 2500) => {
    const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', (e) => errors.push(name + ': ' + e.message));
    await p.goto('file://' + page + '?res=fixed&' + q, { timeout: 240000 }); await p.waitForFunction(() => window.orbitSketch, null, { timeout: 180000 });
    await p.addStyleTag({ content: 'body > :not(canvas), body > * :not(canvas) { visibility: hidden !important; } canvas { visibility: visible !important; }' });
    if (run) await p.evaluate(`(() => { const o = window.orbitSketch; ${run} })()`);
    await p.waitForTimeout(wait); await p.screenshot({ path: name + '.png' });
    console.log(name, await p.evaluate(() => JSON.stringify({ t: window.orbitSketch.core.s.t, open: window.orbitSketch.core.ringAir.open, crashed: window.orbitSketch.core.s.crashed }))); await p.close();
  };
  await shot('od-orbit', 'q=high&at=775', "Object.assign(o.ctx.input.look, { az: 0, el: 0.2, dist: 70 });");
  await shot('od-approach', 'q=high&scene=approach', '', 4000);
  await shot('od-hover', 'q=high&scene=hover', "Object.assign(o.ctx.input.look, { az: 0.5, el: 0.25, dist: 70 });");
  await shot('od-deck', 'q=high&scene=deck', "Object.assign(o.ctx.input.look, { az: 0.6, el: 0.15, dist: 60 });");
  await shot('od-walk', 'q=high&scene=deck', "o.command('walk');", 6000);
  await shot('od-floor', 'q=high&walk=floor', '', 6000);
  console.log('errors', errors); await b.close();
})();
