const { chromium } = require('playwright');
(async () => {
  const page = process.argv[2], b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.goto('file://' + page + '?q=high&res=fixed&at=97'); await p.waitForFunction(() => window.orbitSketch, null, { timeout: 180000 });
  await p.addStyleTag({ content: 'body > :not(canvas), body > * :not(canvas) { visibility: hidden !important; } canvas { visibility: visible !important; }' });
  // the flight steps by itself; hold the page's own debt, and step it frame by frame, letting the page draw each
  await p.evaluate(() => { const o = window.orbitSketch; o.state.view = 0; Object.assign(o.ctx.input.look, { az: 1.2, el: 0.05, dist: 60 }); });
  const cross = async () => p.evaluate(() => window.orbitSketch.core.s.mach);
  let n = 0;
  for (let i = 0; i < 400 && n < 6; i++) {
    const m = await cross();
    if (m > [0.93, 0.985, 1.0, 1.01, 1.03, 1.08][n]) { await p.screenshot({ path: `mach${n}.png` }); console.log(n, m.toFixed(3), await p.evaluate(() => JSON.stringify(window.orbitSketch.core.boom && { buffet: window.orbitSketch.core.boom.buffet, cone: window.orbitSketch.core.boom.cone }))); n++; }
    await p.waitForTimeout(60);
  }
  console.log('errors', errors); await b.close();
})();
