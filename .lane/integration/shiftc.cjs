// what Shift-C does at START AT 6, in the page the owner has
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  await p.goto('file:///home/user/a32x-cbt/flight/orbit/build-web/index.html?q=low&scene=approach', { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch, null, { timeout: 240000 });
  const look = () => p.evaluate(() => { const o = window.orbitSketch; o.core.read(); const a = o.core.autoland; return JSON.stringify({ t: +o.core.s.t.toFixed(1), auto: o.core.s.auto, pad: a.pad, phase: a.phase, alt: +o.core.deck.height?.toFixed?.(0), say: document.getElementById('msg')?.textContent || document.querySelector('[aria-live]')?.textContent }); });
  console.log('at the start ', await look());
  await p.waitForTimeout(1500); await p.keyboard.press('Shift+C'); await p.waitForTimeout(1500);
  console.log('Shift-C      ', await look());
  for (let i = 0; i < 6; i++) { await p.evaluate(() => { const o = window.orbitSketch; o.core.step(50 * 20); }); await p.waitForTimeout(300); console.log('+20 s        ', await look()); }
  await b.close();
})();
