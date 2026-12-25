// The loudness meter (loudness.mjs), held to what the standard says of signals whose loudness is known: ITU-R BS.1770-4's
// own calibration, the gates, and a peak between two samples. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FS, db, hardest, integrated, kWeighted, loudest, loudnessCurve, measure, truePeak } from './loudness.mjs';

const near = (a, b, tol, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} is not ${b} within ${tol}`);
const sine = (hz, amp, seconds, phase = 0) => Float32Array.from({ length: Math.round(seconds * FS) }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / FS + phase));
const silence = (seconds) => new Float32Array(Math.round(seconds * FS));
const join = (...parts) => { const out = new Float32Array(parts.reduce((a, p) => a + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };

test('a sine of 997 Hz at full scale in one channel is -3.01 LUFS, and in both at -23 dBFS is -23.0: the standard\'s calibration', () => {
  near(integrated([sine(997, 1, 5), silence(5)]), -3.01, 0.02, 'one channel');
  const a = Math.pow(10, -23 / 20);
  near(integrated([sine(997, a, 5), sine(997, a, 5)]), -23, 0.05, 'both');
  near(loudest(loudnessCurve([sine(997, a, 5), sine(997, a, 5)], 3)), -23, 0.05, 'short-term');
});

test('the weighting hears the lowest notes less and the high ones 4 dB more', () => {
  const gain = (hz) => { const y = kWeighted(sine(hz, 1, 2)); let e = 0; for (let i = FS; i < y.length; i++) e += y[i] * y[i]; return 10 * Math.log10((2 * e) / FS); };
  near(gain(10000) - gain(997), 3.3, 0.15, '10 kHz over 1 kHz');
  assert.ok(gain(40) < gain(997) - 5 && gain(20) < gain(997) - 13, `40 Hz ${gain(40).toFixed(1)} dB, 20 Hz ${gain(20).toFixed(1)} dB`);
});

test('the gates: silence round a sound does not make it quieter, nor does a murmur 20 dB under it', () => {
  const loud = sine(997, 0.1, 10), soft = sine(997, 0.01, 10);
  // but for the windows it only partly fills at each end, a quarter, a half and three quarters full, which pass the
  // gate: over 10 s they take 10 log(100 / 103) = 0.13 LU off
  const alone = integrated([loud, loud]), ends = 10 * Math.log10(100 / 103);
  near(integrated([join(silence(20), loud, silence(20)), join(silence(20), loud, silence(20))]), alone + ends, 0.02, 'in silence');
  near(integrated([join(soft, loud), join(soft, loud)]), alone + ends / 2, 0.02, 'after a murmur');
  assert.equal(integrated([silence(5), silence(5)]), -Infinity);
});

test('a peak between the samples is found: a quarter of the sample rate, its crests all missed', () => {
  const x = sine(FS / 4, 1, 0.1, Math.PI / 4);   // every sample is 0.707
  near(db(Math.max(...x)), -3.01, 0.01, 'the samples');
  near(db(truePeak([x])), 0, 0.15, 'the wave');
  const m = measure([x, x]);
  assert.ok(m.truePeak > 1.35 * m.peak && m.bad === 0);
  assert.ok(measure([Float32Array.of(0, NaN, 1)]).bad === 1);
});

test('a click is found in a noise and in a note, and neither is one by itself', () => {
  let x = 7;
  const noise = Float32Array.from({ length: 2 * FS }, () => { x = (x * 48271) % 2147483647; return 0.02 * ((2 * x) / 2147483647 - 1); }), note = sine(220, 0.1, 2);
  assert.ok(hardest([noise]).ratio < 3 && hardest([note]).ratio < 3);
  for (const clean of [noise, note]) {
    const cut = Float32Array.from(clean, (v, i) => (i === FS ? v + 0.12 : v)), h = hardest([cut]);
    assert.ok(h.ratio > 4 && Math.abs(h.at - 1) < 0.01, `${h.ratio.toFixed(1)} at ${h.at.toFixed(3)} s`);
  }
});
