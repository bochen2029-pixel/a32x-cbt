const { chromium } = require('playwright');
(async () => {
  const [, , page, ...qs] = process.argv, b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const q of qs) {
    const p = await b.newPage({ viewport: { width: 480, height: 270 } });
    const errors = []; p.on('pageerror', (e) => errors.push(e.stack.split('\n').slice(0, 7).join('\n')));
    await p.goto('file://' + page + '?res=fixed&' + q); await p.waitForFunction(() => window.orbitSketch, null, { timeout: 180000 });
    await p.waitForTimeout(9000);
    console.log(q, '| t', await p.evaluate(() => window.orbitSketch.core.s.t.toFixed(1)), '| errors', errors.length, errors[0] || '');
    await p.close();
  }
  await b.close();
})();
