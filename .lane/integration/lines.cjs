const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 }), p = await c.newPage();
  await p.goto('file:///home/user/a32x-cbt/flight/orbit/build-web/index.html?q=low&at=775&world=open', { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch, null, { timeout: 240000 });
  console.log(await p.evaluate((texts) => {
    const e = document.getElementById('tour-caption');
    document.body.classList.add('touring', 'landing', 'approach');
    e.innerHTML = '<b>T</b><span></span>';
    const words = e.lastChild, st = getComputedStyle(e), line = parseFloat(st.lineHeight), out = [`${e.getBoundingClientRect().width} px wide, ${st.fontFamily.slice(0, 60)} ${st.fontSize}`];
    for (const t of texts) { words.textContent = t; out.push(`${Math.round(words.getBoundingClientRect().height / line)} lines, ${t.length} letters: ${t.slice(0, 70)}`); }
    return out.join('\n');
  }, process.argv.slice(2)));
  await b.close();
})();
