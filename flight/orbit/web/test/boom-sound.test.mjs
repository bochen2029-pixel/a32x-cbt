// The sonic boom, rendered: boom-sound.js on sound.js's engine, on an OfflineAudioContext in a browser, stepped a frame at a
// time as the page steps it, and measured. On the ground nothing at all is heard until the shocks come, though the craft has
// gone over; then two, as far apart as the core said, under full scale; and then the drive. Aboard, the buffet's rumble
// grows with the shaking, and after Mach 1 it goes quiet. The waves themselves are measured as numbers first. Needs Chromium
// through Playwright and the page's esbuild, as sound-render.test.mjs does; without them that half is skipped, and says so. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEAD, ROLL_RATE, crack, nWave, peakOf, riseOf, roll, shocksIn } from '../src/boom-tone.js';

const RATE = 48000;
const db = (v) => (v > 0 ? 20 * Math.log10(v) : -Infinity);

test('the N-wave is one: up by dp, down in a straight line to as much below, up again; its rise as asked', () => {
  const dur = 0.2, x = nWave(RATE, dur, 0.0005), at = (t) => x[Math.round((LEAD + t) * RATE)];
  assert.ok(Math.abs(at(0.006) - (1 - (2 * 0.006) / dur)) < 0.01, `just behind the bow shock ${at(0.006)}`);
  assert.ok(Math.abs(at(dur / 2)) < 1e-3, 'nil half way');
  assert.ok(Math.abs(at(dur - 0.006) + (1 - (2 * 0.006) / dur)) < 0.01, `just ahead of the tail shock ${at(dur - 0.006)}`);
  assert.ok(Math.abs(at(-0.008)) < 1e-3 && Math.abs(at(dur + 0.008)) < 1e-3, 'nothing before or after');
  let sum = 0;
  for (const v of x) sum += v / RATE;
  assert.ok(Math.abs(sum) < 1e-4, `as much push as pull: ${sum}`);
  // PCBoom's rule: T 1 ms at a pound to the square foot, inversely as the strength; from 10 to 90 % that is 2.2 T
  assert.ok(Math.abs(riseOf(47.88) - 0.001) < 1e-6 && Math.abs(riseOf(478.8) - 0.0001) < 1e-7, `${riseOf(47.88)} s`);
  const y = nWave(RATE, 0.4, riseOf(35)), up = (v) => y.findIndex((q) => q > v) / RATE;
  assert.ok(Math.abs(up(0.9) - up(0.1) - 2.2 * riseOf(35)) < 2e-4, `it rises in ${((up(0.9) - up(0.1)) * 1000).toFixed(2)} ms`);
});

test('the boom as it is played has its two shocks as far apart as the wave is long, and never passes full scale', () => {
  for (const [dp, dur] of [[2500, 0.143], [900, 0.16], [35, 0.37], [60, 1.3]]) {
    // when a shock comes can be told to about its own thickness, 3 T: 60 microseconds of a hard one, 4 ms of a weak one
    const x = crack(RATE, { dp, dur, seconds: dur + 1 }), thick = 3 * riseOf(dp), s = shocksIn(x, RATE, 0.42, 0.06, Math.max(0.0012, thick));
    assert.equal(s.length, 2, `${dp} Pa, ${dur} s: ${s.length} shocks`);
    assert.ok(Math.abs(s[0] - LEAD) < 0.0015 + thick && Math.abs(s[1] - s[0] - dur) < 0.0005 + thick, `${dp} Pa: ${(s[1] - s[0]).toFixed(4)} s apart, not ${dur}`);
    let m = 0;
    for (const v of x) { assert.ok(Number.isFinite(v)); m = Math.max(m, Math.abs(v)); }
    assert.ok(m <= 1 + 1e-6 && m > 0.99, `peak ${m}`);
  }
  assert.deepEqual(crack(RATE, { dp: 500, dur: 0.15 }), crack(RATE, { dp: 500, dur: 0.15 }), 'the same twice');
  assert.ok(peakOf(2500) > 3.5 * peakOf(35) && peakOf(1e5) === 1 && peakOf(0) === 0, 'harder is louder, to a limit');
  const r = roll(ROLL_RATE, { dur: 0.14 });
  const by = (a, b) => { let q = 0; for (let i = a * ROLL_RATE; i < b * ROLL_RATE; i++) q += r[0][i] ** 2; return Math.sqrt(q / ((b - a) * ROLL_RATE)); };
  assert.ok(by(0, 2) > 5 * by(4, 6) && by(4, 6) > 0, 'the roll dies away');
});

// ---- rendered ---------------------------------------------------------------------------------------

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const find = (name, extra = []) => {
  for (const from of [here, ...extra]) { try { return createRequire(join(from, 'x.js')).resolve(name); } catch { /* not here */ } }
  return null;
};
const playwright = process.env.PLAYWRIGHT_MODULE || find('playwright', [join(dirname(process.execPath), '..', 'lib', 'node_modules')]);
const esbuild = find('esbuild', [join(here, '..', '..', '..', 'web')]);
let why = !playwright ? 'no Playwright: npm install it, or set PLAYWRIGHT_MODULE' : !esbuild ? 'no esbuild: npm ci in flight/web' : '';
let chromium = null;
if (!why) {
  try { chromium = require(playwright).chromium; if (!existsSync(chromium.executablePath())) why = 'Playwright has no Chromium: npx playwright install chromium'; } catch (e) { why = `Playwright would not load: ${e.message}`; }
}

// The page side: a flight that is only numbers, given to the engine and to the boom's part a frame at a time.
const ENTRY = `
import * as M from ${JSON.stringify(join(here, '..', 'src', 'sound-mix.js'))};
import * as S from ${JSON.stringify(join(here, '..', 'src', 'sound.js'))};
import { BoomSound } from ${JSON.stringify(join(here, '..', 'src', 'boom-sound.js'))};
const FS = 48000, FPS = 50;
window.fly = async (seconds, view, make) => {
  const ac = new OfflineAudioContext(2, Math.floor(seconds * FS), FS), e = new S.Engine(ac), mix = M.newMix(), inputs = M.newInputs();
  const ctx = {
    s: { t: 0, qbar: 0, throttle: 1, alt: 300, tas: 340 }, core: { boom: { buffetG: 0, mach: 1.2, crossings: 1, sound: 340 } }, state: { running: 1, view: 0 }, VIEWS: [view],
    P: [0, 0, 300], cam: [0, 0, 0], alt: 300, camera: { matrixWorldInverse: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] } }, sound: { on: true, engine: e },
  };
  const boom = new BoomSound(ctx), step = make(ctx, boom);
  for (let k = 0; k < seconds * FPS; k++) {
    const t = k / FPS, go = () => {
      ctx.s.t = t;
      const over = step(t) || {};
      e.apply(M.mix(Object.assign(inputs, { volume: 1, sampleRate: FS, thr: 0, onGround: 0, rho: 1.2, outside: view === 'cockpit' ? 0 : 1, heard: 0 }, over.mix), mix), ac.currentTime, k === 0);
      boom.update(ctx, { view, ears: over.ears || null, spot: over.spot || null });
    };
    if (k === 0) go(); else ac.suspend(t).then(() => { go(); ac.resume(); });
  }
  const buf = await ac.startRendering();
  if (boom.failed) throw new Error(boom.failed);
  return [Array.from(buf.getChannelData(0)), Array.from(buf.getChannelData(1))];
};
`;

// A craft going straight over an ear at Mach mach, h up, overhead at t0: what the core would say of it.
const OVERHEAD = `(mach, h, t0, wave) => (ctx) => {
  const a = 340, v = mach * a, beta = Math.sqrt(mach * mach - 1), at = t0 + (h * beta) / (mach * a);
  return (t) => {
    const x = v * (t - t0), R = Math.hypot(x, h), closing = 1 + (v * x) / (R * a);
    const heard = t >= at ? 1 : 0;
    ctx.P = [0, x, h];
    const ear = { lit: 1, soundAt: t + R / a, spread: R, closing, heard, waiting: heard ? 0 : 1, nextT: heard ? 0 : at, nextDp: wave.dp, nextDur: wave.dur, nextAz: 180, nextEl: 40, lastT: heard ? at : 0, lastDp: wave.dp, lastDur: wave.dur };
    return { ears: [ear], spot: { own: 0, p: [0, 0, 1.7] } };
  };
}`;

const rms = (x, a, b) => { let q = 0; const i0 = Math.floor(a * RATE), i1 = Math.floor(b * RATE); for (let i = i0; i < i1; i++) q += x[i] * x[i]; return Math.sqrt(q / Math.max(1, i1 - i0)); };
const most = (x, a = 0, b = Infinity) => { let m = 0; for (let i = Math.floor(a * RATE); i < Math.min(x.length, b * RATE); i++) m = Math.max(m, Math.abs(x[i])); return m; };

// BOOM_WAV=<folder>: the renders kept there, to be looked at (nothing is written otherwise).
function keep(name, [l, r]) {
  if (!process.env.BOOM_WAV) return;
  const n = l.length, b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 4, 28);
  b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, l[i])) * 32767), 44 + 4 * i); b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, r[i])) * 32767), 46 + 4 * i); }
  writeFileSync(join(process.env.BOOM_WAV, `${name}.wav`), b);
}

test('rendered: silence, the double boom where the core says, the drive behind it; the buffet, and the quiet', { skip: why || false, timeout: 300000 }, async () => {
  const { build } = require(esbuild);
  const bundle = await build({ stdin: { contents: ENTRY, resolveDir: here, loader: 'js' }, bundle: true, format: 'iife', write: false, logLevel: 'silent' });
  const browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
  const watchdog = setTimeout(() => { browser.close().catch(() => {}); }, 290000);   // as sound-render.test.mjs: a hung render must not hang the suite
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setContent('<!doctype html><title>boom</title>');
    await page.addScriptTag({ content: bundle.outputFiles[0].text });

    // on the ground: a pass at 300 m and Mach 1.2, 2.3 kPa, and one from 30 km up, 34 Pa
    const got = {};
    for (const [name, mach, h, t0, wave] of [['low', 1.2, 300, 1.6, { dp: 2300, dur: 0.131 }], ['high', 1.7, 900, 1.2, { dp: 34, dur: 0.37 }]]) {
      const a = 340, at = t0 + (h * Math.sqrt(mach * mach - 1)) / (mach * a);
      const x = await page.evaluate(`window.fly(7, 'from the ground', (${OVERHEAD})(${mach}, ${h}, ${t0}, ${JSON.stringify(wave)}))`);
      keep(`ground-${name}`, x);
      const mono = x[0].map((v, i) => (v + x[1][i]) / 2), peak = Math.max(most(x[0]), most(x[1]));
      assert.ok(mono.every(Number.isFinite), 'not a number');
      assert.ok(peak < 0.99, `${name}: clipped, ${db(peak).toFixed(1)} dBFS`);
      assert.ok(most(mono, 0, at - 0.004) < 1e-3, `${name}: heard before the shock, ${db(most(mono, 0, at - 0.004)).toFixed(0)} dBFS, with the craft overhead at ${t0} s`);
      const s = shocksIn(mono.slice(Math.floor((at - 0.05) * RATE), Math.floor((at + wave.dur + 0.05) * RATE)), RATE, 0.42, 0.06, Math.max(0.0012, 3 * riseOf(wave.dp)));
      assert.equal(s.length, 2, `${name}: ${s.length} shocks`);
      // the engine's limiter looks 6 ms ahead and its soft ceiling is oversampled: all it plays comes out about 10 ms late, this too
      assert.ok(s[0] - 0.05 > 0 && s[0] - 0.05 < 0.013, `${name}: it came ${((s[0] - 0.05) * 1000).toFixed(1)} ms off its hour`);
      assert.ok(Math.abs(s[1] - s[0] - wave.dur) < 0.001 + 3 * riseOf(wave.dp), `${name}: ${(1000 * (s[1] - s[0])).toFixed(1)} ms apart, not ${1000 * wave.dur}`);
      const after = rms(mono, at + 2.5, at + 3.5);
      assert.ok(after > 2e-3, `${name}: nothing behind the boom, ${db(after).toFixed(0)} dBFS`);
      got[name] = { peak: most(mono, at, at + 0.3), loud: rms(mono, at, at + 0.4) };
      console.log(`  ${name}: boom ${db(got[name].peak).toFixed(1)} dBFS at its peak, ${db(got[name].loud).toFixed(1)} rms over 0.4 s; the shocks ${(1000 * (s[1] - s[0])).toFixed(1)} ms apart; ${db(after).toFixed(0)} dBFS three seconds on`);
    }
    assert.ok(db(got.low.loud) - db(got.high.loud) > 6, 'the low pass is no louder than the high one');

    // aboard: the rumble with the buffet, by its strength, each over the same three seconds of the climb, whose own level comes
    // and goes: gear up, and the mix's own rumble round Mach 1 left to this part, as sound.js leaves it
    const CLIMB = '{ thr: 1, heard: 1, mach: 0.97, tas: 330, qbar: 36600, gear: 0, barrier: 0 }';
    const shaken = async (g) => {
      const x = await page.evaluate(`window.fly(4, 'cockpit', (ctx) => (t) => { Object.assign(ctx.core.boom, { buffetG: ${g}, mach: 0.97, crossings: 0 }); ctx.s.qbar = 36600; return { mix: ${CLIMB} }; })`);
      return rms(x[0].map((v, i) => (v + x[1][i]) / 2), 1, 4);
    };
    const calm = await shaken(0), some = await shaken(0.03), hard = await shaken(0.2), added = (v) => db(Math.sqrt(Math.max(0, v * v - calm * calm)));
    console.log(`  aboard: ${db(calm).toFixed(1)} dBFS with no buffet; 0.03 g of it adds ${added(some).toFixed(1)}, 0.2 g ${added(hard).toFixed(1)}: ${db(hard).toFixed(1)} in all`);
    assert.ok(added(hard) > added(some) + 6 && db(hard) > db(calm) + 2.5, 'the rumble does not grow with the shaking');

    // then Mach 1, the blows, and the quiet
    const aboard = await page.evaluate(`window.fly(12, 'cockpit', (ctx, boom) => (t) => {
      const b = ctx.core.boom;
      b.buffetG = t < 1 ? 0 : t < 2.5 ? 0.03 : t < 4 ? 0.2 : 0;
      b.mach = t < 4 ? 0.97 : 1.02; b.crossings = t < 4 ? 0 : 1; ctx.s.qbar = 60000;
      if (t >= 4 && !ctx.done) { ctx.done = true; boom.crossed(ctx, { up: true, first: true, t }, { g: 1.9, apart: 0.11 }); }
      return { mix: { ...${CLIMB}, mach: b.mach } };
    })`);
    keep('cockpit', aboard);
    const c = aboard[0].map((v, i) => (v + aboard[1][i]) / 2), at = (a, b) => rms(c, a, b), peak = Math.max(most(aboard[0]), most(aboard[1]));
    assert.ok(peak < 0.99, `aboard: ${db(peak).toFixed(1)} dBFS`);
    const none = at(0.4, 1), full = at(3, 4), blow = most(c, 4, 4.4), quiet = at(5.2, 6.2), back = at(10.5, 11.9);
    console.log(`  Mach 1 ${db(blow).toFixed(1)} dBFS at its peak, the buffet before it ${db(full).toFixed(1)}; then ${db(quiet).toFixed(1)}, against ${db(none).toFixed(1)} before it all, and ${db(back).toFixed(1)} again six seconds on`);
    assert.ok(blow > 2 * full, 'the moment is lost in the rumble');
    assert.ok(db(quiet) < db(none) - 6 && db(back) > db(none) - 2, `the quiet: ${db(quiet).toFixed(1)} against ${db(none).toFixed(1)} before`);

    // the camera, let go of: two shocks over it, 0.16 s apart
    const camera = await page.evaluate(`window.fly(4, 'chase', (ctx, boom) => (t) => {
      const hit = (which, at) => { if (t >= at && !ctx[which]) { ctx[which] = true; boom.crack(ctx, { t: at, dp: 1500, which }); } };
      hit('bow', 1.0); hit('tail', 1.16);
      return {};
    })`);
    keep('camera', camera);
    const k = camera[0], s = shocksIn(k.slice(0, Math.floor(1.6 * RATE)), RATE, 0.4);
    assert.ok(most(k) < 0.99 && most(k) > 0.25, `the cracks: ${db(most(k)).toFixed(1)} dBFS`);
    assert.ok(s.length === 2 && Math.abs(s[1] - s[0] - 0.16) < 0.021, `the cracks ${s.map((x) => x.toFixed(3)).join(' and ')} s: a frame's length of 0.16 apart`);
    assert.deepEqual(errors, []);
  } finally {
    clearTimeout(watchdog);
    await browser.close().catch(() => {});
  }
});
