// Writes the flight's moments as sound files, to be listened to or looked at: the page's own part of the sound, played over
// the core's own flight (or over made-up readouts, where a moment says so) and rendered faster than it would play, with each
// one's loudness. It is how the sound's numbers in README.md were measured. MIT.
//
//   node web/tools/listen.mjs                              the moments there are
//   node web/tools/listen.mjs takeoff landing              these two, from the cockpit, into build-sound/
//   node web/tools/listen.mjs takeoff@chase openRing@chase@30   from behind; and only the first 30 s of it
//   --out <folder>   --tier low|medium|high   --volume 0..1
//
// Needs what the page's tests need: Playwright's Chromium, flight/web's esbuild, the core as WebAssembly. A WAV file is 32-bit
// floats at 48 kHz: ffmpeg -i takeoff-cockpit.wav -lavfi showspectrumpic=s=1600x600:scale=log takeoff.png draws one.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openLab, wav, whyNot } from '../test/sound-lab.mjs';
import { MOMENTS } from '../test/sound-moments.mjs';

const args = process.argv.slice(2), option = (name, or) => { const at = args.indexOf(name); return at < 0 ? or : args.splice(at, 2)[1]; };
const out = resolve(option('--out', join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'build-sound'))), tier = option('--tier', 'high'), volume = Number(option('--volume', 0.7));
if (!args.length) {
  console.log(`the moments: ${Object.entries(MOMENTS).map(([k, m]) => `${k} (${m.seconds} s)`).join(', ')}`);
  process.exit(0);
}
if (whyNot()) { console.error(`cannot render: ${whyNot()}`); process.exit(2); }
mkdirSync(out, { recursive: true });
const jobs = [...args], n = (v) => (Number.isFinite(v) ? v.toFixed(1) : 'none'), db = (v) => (v > 0 ? 20 * Math.log10(v) : -Infinity);
await Promise.all(Array.from({ length: Math.min(3, args.length) }, async () => {
  const lab = await openLab({ timeout: 1800000 });
  for (let job; (job = jobs.shift());) {
    const [moment, view = 'cockpit', seconds] = job.split('@');
    try {
      const r = await lab.render({ moment, view, seconds: seconds ? Number(seconds) : undefined, tier, volume, samples: true }), m = r.measures, file = join(out, `${moment}-${view.replace(/ /g, '-')}.wav`);
      writeFileSync(file, wav(r.channels));
      console.log(`${file}: ${r.seconds} s, ${n(m.lufs)} LUFS, its loudest 3 s ${n(m.shortTerm)}, its peak ${n(db(m.truePeak))} dBFS${r.said.length ? `; the page said: ${r.said.join(' | ')}` : ''}`);
    } catch (e) { console.error(`${job}: ${e.message.split('\n')[0]}`); process.exitCode = 1; }
  }
  await lab.close();
}));
