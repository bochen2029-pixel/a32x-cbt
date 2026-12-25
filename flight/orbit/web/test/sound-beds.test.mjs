// The sounds that go on, made by a rule (sound-beds.js): each has the spectrum and the life it should, closes on itself
// without a seam, is the same every time, and is made a little at a time. Measured on the samples themselves. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BEDS, BELL_HZ, BUFFET_HZ, Bakery, DRONE_HZ, PLACE_BEDS, ROAR_HZ, fft, makeBed, rng, shaped } from '../src/sound-beds.js';

const near = (a, b, tol, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} is not ${b} within ${tol}`);
const made = new Map();
const bed = (name) => { if (!made.has(name)) made.set(name, makeBed(name)); return made.get(name); };
const NAMES = [...Object.keys(BEDS), ...Object.keys(PLACE_BEDS)];

// the power of x in each third of an octave from 25 Hz up, dB, by the transform of its first 2^k samples
function thirds({ fs, channels: [x] }) {
  const n = 2 ** Math.floor(Math.log2(x.length)), re = Float64Array.from(x.subarray(0, n)), im = new Float64Array(n);
  fft(re, im);
  const out = [];
  for (let hz = 25; hz < 0.42 * fs; hz *= 2 ** (1 / 3)) {
    let p = 0;
    for (let k = Math.ceil(((hz * 2 ** (-1 / 6)) / fs) * n); k < ((hz * 2 ** (1 / 6)) / fs) * n; k++) p += re[k] ** 2 + im[k] ** 2;
    out.push([hz, 10 * Math.log10(p + 1e-30)]);
  }
  return out;
}
const at = (list, hz) => list.reduce((a, b) => (Math.abs(Math.log(b[0] / hz)) < Math.abs(Math.log(a[0] / hz)) ? b : a))[1];

test('every bed is made of numbers, level 1, with no steady push, and none reaches so high over its level that it would clip', () => {
  for (const name of NAMES) {
    const { channels } = bed(name);
    let p = 0, peak = 0;
    for (const x of channels) {
      let m = 0, e = 0;
      for (const v of x) { m += v; e += v * v; peak = Math.max(peak, Math.abs(v)); }
      assert.ok(Number.isFinite(e), `${name}: not a number`);
      near(m / x.length, 0, 1e-3, `${name}: its mean`);
      p += e / x.length;
    }
    near(p / channels.length, 1, 1e-3, `${name}: its power`);
    assert.ok(20 * Math.log10(peak) < 30, `${name}: ${(20 * Math.log10(peak)).toFixed(1)} dB over its level`);
  }
});

test('they close on themselves: the step from the last sample to the first is no larger than any other', () => {
  for (const name of NAMES.filter((n) => n !== 'bell')) for (const x of bed(name).channels) {
    let most = 0;
    for (let i = 1; i < x.length; i++) most = Math.max(most, Math.abs(x[i] - x[i - 1]));
    assert.ok(Math.abs(x[0] - x[x.length - 1]) <= most, `${name}: a seam of ${Math.abs(x[0] - x[x.length - 1])}, against ${most}`);
  }
  // a bell is struck, not played round: it starts and ends at nothing
  const [x] = bed('bell').channels;
  assert.ok(Math.abs(x[0]) < 1e-3 && Math.abs(x[x.length - 1]) < 1e-3);
});

test('the roar is a jet\'s: loudest about ROAR_HZ, falling 3 dB an octave and more above it, nothing like a hiss', () => {
  const t = thirds(bed('roar')), top = t.reduce((a, b) => (b[1] > a[1] ? b : a));
  assert.ok(top[0] > 0.6 * ROAR_HZ && top[0] < 1.8 * ROAR_HZ, `loudest at ${top[0].toFixed(0)} Hz`);
  assert.ok(at(t, 500) - at(t, 2000) > 5 && at(t, 500) - at(t, 2000) < 11, `${(at(t, 500) - at(t, 2000)).toFixed(1)} dB from 500 Hz to 2 kHz`);
  assert.ok(at(t, 150) - at(t, 4000) > 14, 'the top of it 14 dB and more under its middle');
  assert.ok(at(t, 125) - at(t, 31) > 3, 'and it falls away below');
});

test('the crackle leans positive and comes in flurries, as a rocket\'s does; the roar does not', () => {
  const skew = ([x]) => { let m2 = 0, m3 = 0; for (const v of x) { m2 += v * v; m3 += v * v * v; } return (m3 / x.length) / (m2 / x.length) ** 1.5; };
  assert.ok(skew(bed('crackle').channels) > 1.5, `${skew(bed('crackle').channels).toFixed(2)}`);
  assert.ok(Math.abs(skew(bed('roar').channels)) < 0.3);
});

test('the buffet beats at its pace: its level swings most at BUFFET_HZ, more than faster or slower', () => {
  const { fs, channels: [x] } = bed('buffet'), n = 4096, step = Math.floor(x.length / n), env = new Float64Array(n), im = new Float64Array(n);
  for (let k = 0; k < n; k++) { let e = 0; for (let i = 0; i < step; i++) e += x[k * step + i] ** 2; env[k] = Math.sqrt(e / step); }
  const mean = env.reduce((a, b) => a + b) / n;
  for (let k = 0; k < n; k++) env[k] -= mean;
  fft(env, im);
  const seconds = (n * step) / fs, power = (lo, hi) => { let p = 0; for (let k = Math.round(lo * seconds); k < hi * seconds; k++) p += env[k] ** 2 + im[k] ** 2; return p / (hi - lo); };
  const beat = power(0.88 * BUFFET_HZ, 1.12 * BUFFET_HZ);
  assert.ok(beat > 3 * power(1.25 * BUFFET_HZ, 1.8 * BUFFET_HZ) && beat > 2 * power(0.2 * BUFFET_HZ, 0.6 * BUFFET_HZ), 'the pace of the blows');
});

test('the drone never resolves and the bell is a founder\'s: their notes stand where they are said to', () => {
  const peaks = (name, hz) => { const { fs, channels: [x] } = bed(name), w = (2 * Math.PI * hz) / fs, n = Math.min(x.length, 2 * fs); let a = 0, b = 0; for (let i = 0; i < n; i++) { const h = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n); a += h * x[i] * Math.cos(w * i); b += h * x[i] * Math.sin(w * i); } return Math.hypot(a, b) / n; };
  for (const r of [1, 2, 2.98, 4.21]) assert.ok(peaks('drone', r * DRONE_HZ) > 8 * peaks('drone', (r + 0.4) * DRONE_HZ), `the drone at ${r}`);
  for (const r of [0.5, 1, 1.189, 1.498, 2]) assert.ok(peaks('bell', r * BELL_HZ) > 6 * peaks('bell', (r + 0.12) * BELL_HZ), `the bell at ${r}`);
  // it dies away, its high notes first
  const { fs, channels: [x] } = bed('bell'), bright = (from) => { let d = 0, e = 0; for (let i = Math.floor(from * fs); i < (from + 0.4) * fs; i++) { d += (x[i + 1] - x[i]) ** 2; e += x[i] ** 2; } return [d / e, e]; };
  const [b0, e0] = bright(0.05), [b3, e3] = bright(3);
  assert.ok(b3 < 0.6 * b0 && 10 * Math.log10(e0 / e3) > 9, `${(10 * Math.log10(e0 / e3)).toFixed(1)} dB in three seconds`);
});

test('low notes come to both ears alike and high ones as they will; the same seed gives the same samples', () => {
  const [l, r] = shaped(1 << 15, 24000, 5, () => 1, (f) => Math.exp(-f / 300));
  const alike = (lo, hi) => {   // the correlation of the two between lo and hi
    const n = l.length, a = Float64Array.from(l), b = Float64Array.from(r);
    fft(a, b);   // l + i r: take the two apart again
    let xy = 0, xx = 0, yy = 0;
    for (let k = Math.round((lo / 24000) * n); k < (hi / 24000) * n; k++) {
      const m = n - k, lr = (a[k] + a[m]) / 2, li = (b[k] - b[m]) / 2, rr = (b[k] + b[m]) / 2, ri = (a[m] - a[k]) / 2;
      xy += lr * rr + li * ri; xx += lr * lr + li * li; yy += rr * rr + ri * ri;
    }
    return xy / Math.sqrt(xx * yy);
  };
  assert.ok(alike(20, 60) > 0.75 && Math.abs(alike(2000, 6000)) < 0.1, `${alike(20, 60).toFixed(2)}, ${alike(2000, 6000).toFixed(2)}`);
  assert.deepEqual(shaped(1024, 24000, 7, (f) => 1 / f), shaped(1024, 24000, 7, (f) => 1 / f));
  assert.notDeepEqual(shaped(1024, 24000, 7, (f) => 1 / f), shaped(1024, 24000, 8, (f) => 1 / f));
  const a = rng(9), b = rng(9);
  for (let k = 0; k < 100; k++) assert.equal(a(), b());
});

test('made between frames they are the same samples, each told to whoever waits for it, and one wanted at once is had at once', () => {
  const b = new Bakery(), told = [];
  let clock = 0, slices = 0;
  b.want(['rattle', 'rumble']);
  b.get('rumble', (x) => told.push(x));
  while (b.work(1, () => (clock += 0.25))) { slices++; assert.ok(slices < 1e5); }
  assert.ok(slices > 5, `${slices} slices`);
  assert.equal(told.length, 1);
  assert.deepEqual(told[0].channels[0].subarray(0, 5000), bed('rumble').channels[0].subarray(0, 5000));
  b.want(['tyres', 'cabin']);
  b.work(1, () => (clock += 0.6));                       // begun
  assert.deepEqual(b.now('tyres').channels[0].subarray(0, 2000), bed('tyres').channels[0].subarray(0, 2000), 'finished from where it stood');
  assert.ok(b.done.has('tyres') && !b.done.has('cabin') && b.queue.length === 1);
  let again = 0;
  b.get('tyres', () => again++);
  assert.equal(again, 1, 'one that is there is told at once');
});

test('no chance that is not seeded anywhere in the sound: a render is the same every time', () => {
  for (const f of ['sound.js', 'sound-engine.js', 'sound-beds.js', 'sound-rooms.js', 'sound-mix.js', 'sound-ring.js', 'sound-land.js', 'sound-walk.js', 'sound-alerts.js']) {
    assert.ok(!/Math\.random|Date\.now/.test(readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')), f);
  }
});
