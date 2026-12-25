// straight at the ground with the stick held forward, by real keys: what the player sees as the guard takes the craft
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }), errors = [];
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });
  await p.goto('file:///tmp/claude-0/s/508311917994/scratchpad/look-page.html?res=fixed&q=medium&scene=aerobatics', { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch, null, { timeout: 240000 });
  await p.keyboard.down('w'); await p.keyboard.down('=');     // nose down, full power, and kept there
  const look = () => p.evaluate(() => { const o = window.orbitSketch, s = o.core.s, g = o.core.guard; return { t: +s.t.toFixed(1), alt: +s.alt.toFixed(0), tas: +s.tas.toFixed(0), pitch: +s.pitch.toFixed(0), g: +s.g.toFixed(1), on: g.on, flying: g.flying, left: +(+g.left).toFixed(1), low: +(+g.lowM || g.low || 0).toFixed(0), saves: g.saves, crashed: s.crashed }; });
  let shot = 0, was = 0, lowest = 1e9;
  for (let i = 0; i < 400 && shot < 4; i++) {
    const s = await look(); lowest = Math.min(lowest, s.alt);
    if (s.crashed) { console.log('CRASHED', JSON.stringify(s)); break; }
    if (shot === 0 && s.left < 2.5 && !s.flying) { await p.screenshot({ path: 'g-0.png' }); console.log('closing', JSON.stringify(await look())); shot = 1; }
    if (shot === 1 && s.flying) { await p.screenshot({ path: 'g-1.png' }); console.log('taken', JSON.stringify(await look())); shot = 2; }
    if (shot === 2 && s.flying && s.pitch > -8) { await p.screenshot({ path: 'g-2.png' }); console.log('level', JSON.stringify(await look())); shot = 3; }
    if (shot === 3 && !s.flying) { await p.screenshot({ path: 'g-3.png' }); console.log('back', JSON.stringify(await look())); shot = 4; }
    await p.waitForTimeout(60);
  }
  console.log('lowest', lowest, 'm; errors', JSON.stringify(errors)); await b.close();
})();
