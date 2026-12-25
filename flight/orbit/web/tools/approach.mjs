// Pictures of the approach into the open Ring as the page draws it, at any moments of the core's own flight: the page is opened at the
// glide path's fix, the core stepped on, and the picture taken there. Build the page first (tools/build.mjs); Playwright and its Chromium
// must be there (NODE_PATH=$(npm root -g)).
//
//   node web/tools/approach.mjs shots/a 10 27 46 52 t2 t20 [--w 1366] [--h 768] [--q low] [--view chase|cockpit|deck] [--wind 0..3]
//                                                          [--hand] [--phone] [--ratio 1] [--query "&..."]
//
// writes shots/a-10.png and so on. A moment is seconds from the fix (10 the bridge goes over, 27 over the lake on its wings, 46 the drive
// takes over, 58 straight down), or after the touch with a t before it. --hand: a person takes it four seconds before each.
//
//   node web/tools/approach.mjs shots/f --film 30 0 90 [the same]        and then
//   ffmpeg -framerate 30 -i shots/f-%04d.jpg -c:v libx264 -crf 18 -pix_fmt yuv420p landing.mp4
//
// films it from one moment to another at so many pictures a second: shots/f-0000.jpg and on. The page runs by itself, as it does for a person, but
// its clock goes one picture's time a frame however long the frame takes to draw (about half a second here): nothing on it knows it is slow. MIT.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2), opt = { w: 1366, h: 768, q: 'low', view: 'chase', wind: null, ratio: 1, query: '' }, plain = [];
for (let i = 0; i < args.length; i++) { if (args[i] === '--hand' || args[i] === '--phone') opt[args[i].slice(2)] = true; else if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[++i]; else plain.push(args[i]); }
const [out, ...moments] = plain;
if (!out || !moments.length) { console.error('usage: node web/tools/approach.mjs out-prefix seconds... [--w --h --q --view --wind --hand --phone --ratio --query]'); process.exit(2); }
const { chromium, devices } = createRequire(join(process.env.NODE_PATH || here, '/'))('playwright');
mkdirSync(dirname(resolve(out)), { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const size = { width: Number(opt.w), height: Number(opt.h) };
  const p = await (await browser.newContext(opt.phone ? { ...devices['iPhone 13'], deviceScaleFactor: Number(opt.ratio) } : { viewport: size, deviceScaleFactor: Number(opt.ratio) })).newPage();
  p.on('pageerror', (e) => console.error('the page:', e.message));
  // the page's clock, which a film takes in hand: until then the browser's own
  await p.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window), now = performance.now.bind(performance), film = { on: false, now: 0, next: [] };
    performance.now = () => (film.on ? film.now : now());
    window.requestAnimationFrame = (f) => (film.on ? film.next.push(f) : raf((t) => (film.on ? film.next.push(f) : f(t))));
    window.film = film;
    film.begin = () => { film.now = now(); film.on = true; };
    film.frame = (ms) => { film.now += ms; for (const f of film.next.splice(0)) f(film.now); };
    film.real = raf;
  });
  await p.goto(`${pathToFileURL(join(here, '..', '..', 'build-web', 'index.html')).href}?q=${opt.q}&res=fixed&scene=approach${opt.wind === null ? '' : `&wind=${opt.wind}`}${opt.query}`, { timeout: 240000 });
  await p.waitForFunction(() => window.orbitSketch && window.orbitSketch.ctx.autoland.where, null, { timeout: 240000 });
  await p.evaluate(({ view }) => {
    const o = window.orbitSketch, { core, ctx } = o, a = ctx.autoland;
    Object.defineProperty(o.state, 'debt', { get: () => 0, set: () => {}, configurable: true });   // the page's own clock stands: the core is stepped from here
    document.getElementById('help')?.classList.remove('shown');
    o.state.view = ctx.VIEWS.indexOf(view === 'deck' ? 'from the Ring' : view);
    const t0 = core.s.t, on = (so) => { while (!so() && !core.s.crashed && core.s.t - t0 < 400) { core.step(5); a.keep(ctx); } };
    window.flyTo = (moment, hand) => {
      const late = moment.startsWith('t'), at = Number(late ? moment.slice(1) : moment);
      if (hand) { on(() => core.s.t - t0 >= at - 4); ctx.input.commands.push('crew'); return 'crew'; }
      on(() => (late ? core.deck.tdT > t0 && core.s.t >= core.deck.tdT + at : core.s.t - t0 >= at));
      return '';
    };
  }, opt);
  if (opt.film) {
    const fps = Number(opt.film), [from, to] = moments.map(Number);
    await p.evaluate(() => { delete window.orbitSketch.state.debt; window.orbitSketch.state.debt = 0; });   // the flight goes by the page's clock again
    await p.evaluate(({ from, view }) => { const o = window.orbitSketch; if (from > 0) window.flyTo(String(from), false); o.state.view = o.ctx.VIEWS.indexOf(view === 'deck' ? 'from the Ring' : view); window.film.begin(); }, { from, view: opt.view });
    await p.waitForFunction(() => window.film.next.length > 0, null, { timeout: 60000, polling: 50 });
    const n = Math.round((to - from) * fps);
    for (let i = 0; i < n; i++) {
      await p.evaluate((ms) => new Promise((done) => { window.film.frame(ms); window.film.real(() => done(true)); }), 1000 / fps);
      await p.screenshot({ path: `${out}-${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92, timeout: 240000 });
      if (i % (fps * 5) === 0) console.log(`${(from + i / fps).toFixed(0)} s: ${await p.$eval('#statusline', (e) => e.textContent)}`);
    }
    moments.length = 0;
  }
  const frames = (n) => p.evaluate((n) => new Promise((done) => { let k = n; const f = () => (--k > 0 ? requestAnimationFrame(f) : done(true)); requestAnimationFrame(f); }), n);
  for (const moment of moments) {
    if (await p.evaluate(([m, hand]) => window.flyTo(m, hand), [moment, Boolean(opt.hand)])) { await frames(3); await p.evaluate((m) => window.flyTo(m, false), moment); }
    await p.waitForFunction(() => window.orbitSketch.ctx.autoland.share === 1 || window.orbitSketch.core.deck.onDeck > 0.5 || window.orbitSketch.state.view !== 0, null, { timeout: 120000 });
    await frames(12);
    await p.evaluate(() => { document.getElementById('say').textContent = ''; });
    await p.screenshot({ path: `${out}-${moment}.png`, timeout: 240000 });
    console.log(`${out}-${moment}.png: ${await p.$eval('#statusline', (e) => e.textContent)}`);
  }
} finally { await browser.close(); }
