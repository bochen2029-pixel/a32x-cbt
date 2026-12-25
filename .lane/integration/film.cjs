// Mach 1 as a player sees it from behind: a frame each tenth of a second of the flight, with the words, from just before to six seconds after
const { chromium } = require('playwright');
(async () => {
  const [page, at, until, out, w, h, q] = [process.argv[2], process.argv[3], Number(process.argv[4]), process.argv[5], Number(process.argv[6] || 960), Number(process.argv[7] || 540), process.argv[8] || 'medium'];
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto(`file://${page}?res=fixed&bare&q=${q}&at=${at}`, { timeout: 240000 }); await p.waitForFunction(() => window.orbitSketch, null, { timeout: 240000 });
  await p.evaluate(() => { window.orbitSketch.command && 0; document.querySelectorAll('#buttons, #readouts, #status, #map, #hint').forEach((e) => { e.style.visibility = 'hidden'; }); });
  let last = -1, n = 0; const log = [];
  for (let i = 0; i < 400; i++) {
    const s = await p.evaluate(() => { const c = window.orbitSketch.core; return [c.s.t, c.s.mach]; });
    if (s[0] - last >= 0.09) { last = s[0]; const f = `${out}/${String(n++).padStart(3, '0')}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 88, timeout: 120000 }); log.push(`${s[0].toFixed(2)}:${s[1].toFixed(3)}`); }
    if (s[0] > until) break;
    await p.waitForTimeout(15);
  }
  console.log(n, 'frames', log.join(' ')); await b.close();
})();
