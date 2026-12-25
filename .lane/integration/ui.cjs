const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const url = 'file:///home/user/a32x-cbt/flight/orbit/build-web/index.html?q=low&bare';
  { const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); await p.goto(url, { timeout: 240000 }); await p.waitForFunction(() => window.orbitSketch, null, { timeout: 240000 });
    await p.keyboard.press('h'); await p.waitForTimeout(1500);
    console.log('help', await p.$eval('#help', (e) => JSON.stringify({ needs: e.scrollHeight, has: e.clientHeight, columns: getComputedStyle(e.querySelector('.pages')).columnCount, sections: [...e.querySelectorAll('section')].map((s) => `${s.querySelector('h3').textContent} ${Math.round(s.getBoundingClientRect().height)}`) })));
    await p.screenshot({ path: 'ui-help.png' }); await p.close(); }
  for (const [name, dev] of [['up', 'iPhone 13'], ['side', 'iPhone 13 landscape']]) {
    const c = await b.newContext({ ...devices[dev], deviceScaleFactor: 1 }), p = await c.newPage(); await p.goto(url, { timeout: 240000 }); await p.waitForFunction(() => window.orbitSketch, null, { timeout: 240000 });
    await p.tap('#btn-more', { force: true }).catch((e) => console.log(e.message.slice(0, 100))); await p.waitForTimeout(1500);
    console.log(name, await p.evaluate(() => { const r = (e) => { const q = e.getBoundingClientRect(); return `${Math.round(q.left)},${Math.round(q.top)} ${Math.round(q.width)}x${Math.round(q.height)}`; }; return JSON.stringify({ size: [innerWidth, innerHeight], buttons: r(document.querySelector('#buttons')), stick: [...document.querySelectorAll('#stick, #touch-stick, .stick')].map((e) => e.id + ' ' + r(e)), shown: [...document.querySelectorAll('#buttons button')].filter((e) => e.offsetParent).map((e) => e.id + ' ' + r(e)) }); }));
    await p.screenshot({ path: `ui-${name}.png` }); await c.close(); }
  await b.close();
})();
