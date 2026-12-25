const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  const t0 = Date.now();
  await p.goto('file:///tmp/claude-0/s/508311917994/scratchpad/served/index.html?q=medium', { timeout: 240000 }); await p.waitForFunction(() => window.orbitSketch, null, { timeout: 240000 });
  await p.waitForTimeout(6000); await p.screenshot({ path: 'served.png' });
  console.log('started in', ((Date.now() - t0) / 1000 - 6).toFixed(1), 's; body', await p.evaluate(() => getComputedStyle(document.body).backgroundColor), '; errors', errors);
  await b.close();
})();
