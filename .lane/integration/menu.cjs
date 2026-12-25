const { chromium } = require('playwright');
(async () => {
  const page = process.argv[2], b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.goto('file://' + page + '?q=low&res=fixed'); await p.waitForFunction(() => window.orbitSketch, null, { timeout: 120000 });
  await p.keyboard.press('Backslash'); await p.waitForTimeout(2500); await p.screenshot({ path: 'menu.png' });
  await p.goto('file://' + page + '?q=medium&res=fixed&scene=aerobatics'); await p.waitForFunction(() => window.orbitSketch, null, { timeout: 120000 }); await p.waitForTimeout(4000); await p.screenshot({ path: 'aero.png' });
  console.log('errors', errors); await b.close();
})();
