// how long a place takes to come up, and what it says: node probe.cjs "<query>" <picture>
const { chromium } = require('playwright');
(async () => {
  const [q, out, w, h] = [process.argv[2], process.argv[3], Number(process.argv[4] || 960), Number(process.argv[5] || 540)], t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(1);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: w, height: h } }); const said = [];
  p.on('pageerror', (e) => said.push('ERROR ' + e.message.slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') said.push(m.type() + ' ' + m.text().slice(0, 200)); });
  await p.goto('file:///tmp/claude-0/s/508311917994/scratchpad/look-page.html?res=fixed&' + q, { timeout: 90000 }); console.log(q, 'loaded', at());
  await p.waitForFunction(() => window.orbitSketch, null, { timeout: 90000 }); console.log('  core up', at());
  await p.waitForTimeout(6000); const s = await p.evaluate(() => { const s = window.orbitSketch.core.s; return [s.t, s.alt, s.tas, s.crashed].map((v) => +v.toFixed(1)); }); console.log('  after 6 s', at(), JSON.stringify(s));
  if (out) { await p.screenshot({ path: out, timeout: 60000 }); console.log('  picture', at()); }
  console.log('  said:', said.slice(0, 6)); await b.close();
})().catch((e) => { console.log('  FAILED', e.message.split('\n')[0]); process.exit(1); });
