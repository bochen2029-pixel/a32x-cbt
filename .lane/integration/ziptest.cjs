const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const c = await b.newContext({ viewport: { width: 960, height: 540 }, offline: true });
  const p = await c.newPage();
  const errors = [], asked = [];
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  p.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) asked.push(r.url()); });
  await p.goto('file://' + encodeURI('/tmp/claude-0/s/508311917994/scratchpad/ziptest/Runway to Ring/Runway to Ring.html'), { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch, null, { timeout: 240000 });
  await p.waitForTimeout(3000);
  await p.keyboard.press('Space');               // take the controls, as the read-me says
  await p.waitForTimeout(500);
  await p.keyboard.down('='); await p.waitForTimeout(9000); await p.keyboard.up('=');
  const s = await p.evaluate(() => { const o = window.orbitSketch; o.core.read(); return { t: o.core.s.t, throttle: o.core.s.throttle, tas: o.core.s.tas, crashed: o.core.s.crashed, open: o.core.ringAir.open }; });
  console.log('from the zip, offline:', JSON.stringify(s), 'errors', JSON.stringify(errors), 'asked the network for', JSON.stringify(asked));
  await p.screenshot({ path: '/tmp/claude-0/s/508311917994/scratchpad/shots/ziptest.png' });
  await b.close();
})();
