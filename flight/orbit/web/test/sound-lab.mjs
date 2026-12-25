// The sound's laboratory: the page's own sound part played over a flight and rendered, faster than it would play, in
// headless Chromium. For the tests (what each moment's loudness is, that nothing clicks or clips) and for looking at
// the sound (tools/listen.mjs writes each moment as a WAV file). Not a test itself. It needs Chromium through
// Playwright, the page's esbuild (flight/web, npm ci) and the core as WebAssembly; without them `why` says what is
// missing. MIT.
//
//   const lab = await openLab();            // or null, with whyNot() saying why
//   const r = await lab.render({ moment: 'takeoff', view: 'cockpit', samples: true });
//   r.measures.lufs, r.curve, r.channels    // the moments are sound-moments.mjs's
//   await lab.close();

import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const find = (name, extra = []) => {
  for (const from of [here, ...extra]) {
    try { return createRequire(join(from, 'x.js')).resolve(name); } catch { /* not here */ }
  }
  return null;
};
// Playwright where node finds it, or installed globally beside node; esbuild from flight/web's own
const playwright = process.env.PLAYWRIGHT_MODULE || find('playwright', [join(dirname(process.execPath), '..', 'lib', 'node_modules')]);
const esbuild = find('esbuild', [join(here, '..', '..', '..', 'web'), join(here, '..', '..')]);
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
let why = !playwright ? 'no Playwright: npm install it, or set PLAYWRIGHT_MODULE' : !esbuild ? 'no esbuild: npm ci in flight/web'
  : !existsSync(built) ? `no module at ${built}: build it first` : '';
let chromium = null;
if (!why) {
  try { chromium = require(playwright).chromium; if (!existsSync(chromium.executablePath())) why = 'Playwright has no Chromium: npx playwright install chromium'; } catch (e) { why = `Playwright would not load: ${e.message}`; }
}
export const whyNot = () => why || false;

// entry: the page's half; another module can be bundled in its place, for a blank page with the instrument alone.
export async function openLab({ entry = join(here, 'sound-lab-page.mjs'), timeout = 600000 } = {}) {
  if (why) return null;
  const { build } = require(esbuild);
  const bundle = await build({ entryPoints: [entry], bundle: true, format: 'iife', globalName: 'Lab', write: false, logLevel: 'silent', platform: 'browser' });
  const source = `${bundle.outputFiles[0].text}\nglobalThis.Lab = Lab;`;
  const browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
  // a render that never ends would keep the browser, and the test's process with it, alive for ever
  const watchdog = setTimeout(() => { browser.close().catch(() => {}); }, timeout);
  const errors = [], page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.setContent('<!doctype html><title>sound</title>');
  await page.addScriptTag({ content: readFileSync(built, 'utf8') });
  await page.evaluate((src) => { globalThis.labSource = src; }, source);
  // each render starts the page's part afresh: its modules, and all they remember, made again
  const evaluate = (f, arg) => page.evaluate(`(async (arg) => { (0, eval)(globalThis.labSource); return (${f})(globalThis.Lab, arg); })(${JSON.stringify(arg ?? null)})`);
  return {
    errors, page, evaluate,
    async render(spec) {
      const r = await evaluate((Lab, s) => Lab.render(s), spec);
      if (r.samples) r.channels = r.samples.map((b) => { const raw = Buffer.from(b, 'base64'); return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)); });
      delete r.samples;
      return r;
    },
    async close() { clearTimeout(watchdog); await browser.close().catch(() => {}); },
  };
}

// A WAV file's bytes, 32-bit floats, from channels of samples.
export function wav(channels, rate = 48000) {
  const n = channels[0].length, ch = channels.length, data = Buffer.alloc(n * ch * 4), head = Buffer.alloc(44);
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) data.writeFloatLE(channels[c][i], 4 * (i * ch + c));
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(3, 20);
  head.writeUInt16LE(ch, 22); head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * ch * 4, 28); head.writeUInt16LE(ch * 4, 32); head.writeUInt16LE(32, 34);
  head.write('data', 36); head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}
