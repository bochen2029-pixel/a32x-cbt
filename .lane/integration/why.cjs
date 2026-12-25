const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 800, height: 450 } });
  p.on('pageerror', (e) => console.log('ERROR', (e.stack || e.message).slice(0, 1500))); p.on('console', (m) => console.log(m.type(), m.text().slice(0, 400)));
  await p.goto('file://' + process.argv[2] + '?res=fixed&q=low' + (process.argv[3] || ''), { timeout: 60000 });
  await p.waitForTimeout(14000);
  console.log('the page says:', (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 500), '| up:', await p.evaluate(() => !!window.orbitSketch));
  await b.close();
})();
