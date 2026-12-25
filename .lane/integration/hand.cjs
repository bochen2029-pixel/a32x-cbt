// flying by hand over the deck, by real keys: up, along, over the town, and what the page shows of it; then straight at the wall
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }), errors = [];
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });
  await p.goto('file:///tmp/claude-0/s/508311917994/scratchpad/look-page.html?res=fixed&q=medium&scene=hover', { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch, null, { timeout: 240000 });
  const s = () => p.evaluate(() => { const o = window.orbitSketch, d = o.core.deck, g = o.core.guard; return { t: +o.core.s.t.toFixed(1), height: +d.height.toFixed(1), along: +d.along.toFixed(1), across: +d.across.toFixed(1), up: +d.vertical.toFixed(1), lever: +o.ctx.input.hands.throttle.toFixed(2), guard: g.flying, saves: g.saves, crashed: o.core.s.crashed, status: document.querySelector('#status')?.innerText.replace(/\s+/g, ' ').slice(0, 130) }; });
  const until = async (t) => { for (;;) { const q = await s(); if (q.t >= t || q.crashed) return q; await p.waitForTimeout(50); } };
  let t0 = (await s()).t; console.log('start      ', JSON.stringify(await s()));
  await p.keyboard.down('='); await until(t0 + 3); await p.keyboard.up('='); console.log('= for 3 s  ', JSON.stringify(await s()));
  await until(t0 + 6); console.log('let go 3 s ', JSON.stringify(await s())); await p.screenshot({ path: 'h-0.png' });
  await p.keyboard.down('w'); await until(t0 + 18); console.log('W for 12 s ', JSON.stringify(await s())); await p.screenshot({ path: 'h-1.png' });
  await p.keyboard.up('w'); await p.keyboard.down('d'); let q = await s(); const from = q.t;
  for (let i = 0; i < 900; i++) { q = await s(); if (q.crashed || q.guard > 0.5 || q.t > from + 60) break; await p.waitForTimeout(40); }
  console.log('D at a wall', JSON.stringify(q)); await p.screenshot({ path: 'h-2.png' });
  const g0 = (await s()).t; await until(g0 + 6); console.log('6 s on     ', JSON.stringify(await s())); await p.screenshot({ path: 'h-3.png' });
  console.log('errors', JSON.stringify(errors)); await b.close();
})();
