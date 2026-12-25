const { chromium } = require('playwright');
(async () => {
  const page = process.argv[2], b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.goto('file://' + page + '?q=medium&res=fixed&scene=aerobatics'); await p.waitForFunction(() => window.orbitSketch, null, { timeout: 180000 });
  await p.keyboard.press('Backquote'); await p.evaluate(() => { window.orbitSketch.ctx.input.hands.throttle = 1; });
  await p.keyboard.down('s'); 
  const at = [2.5, 5]; const t0 = await p.evaluate(() => window.orbitSketch.core.s.t);
  for (const [k, dt] of at.entries()) { await p.waitForFunction((t) => window.orbitSketch.core.s.t > t, t0 + dt, { timeout: 120000 }); await p.screenshot({ path: `tv${k}.png` }); console.log(await p.evaluate(() => JSON.stringify({ t: window.orbitSketch.core.s.t, attack: window.orbitSketch.core.tv.attack, on: window.orbitSketch.core.tv.on, flying: window.orbitSketch.core.tv.flying, alt: window.orbitSketch.core.s.alt }))); }
  await p.keyboard.up('s');
  console.log('errors', errors); await b.close();
})();
