// boom-tone.js — the sonic boom's waveforms, made as plain numbers: no Web Audio here, so a test can measure them. What
// passes a listener is an N-wave: the pressure jumps by dp at the bow shock, falls in a straight line to as much below as it
// was above, and jumps back at the tail shock; the two jumps are the two cracks, dur seconds apart. Everything is made by
// code and drawn from a seed. boom-sound.js plays it. MIT.

import { draw } from './boom-math.js';

// A shock is not quite sudden: the pressure goes up as (1 + tanh(t / T)) / 2 (Taylor 1910), and T goes inversely as its strength.
// 1 ms at a pound to the square foot, 47.9 Pa, is what NASA's PCBoom takes from the flights' measurements (its Technical
// Reference, 2022, equation 29). So for a wave of 35 Pa from 30 km up T is 1.4 ms, and it takes three from a tenth of its rise to nine: a
// thud; for a low pass's 2,300 Pa T is 21 microseconds, a whip's crack.
export const riseOf = (dp) => Math.min(0.004, 0.0479 / Math.max(dp, 1));   // s: T

// How loud a wave of dp pascals is played, 0 to 1 at its peak: the ear's range is not a loudspeaker's, so 35 Pa, from 30 km up,
// comes at an eighth and 2.4 kPa, from 300 m, at full (chosen; by the root).
export const peakOf = (dp) => Math.min(1, 0.12 * Math.sqrt(Math.max(0, dp) / 35));

// A second-order high- or low-pass over samples, in place (the audio cookbook's biquad, q 0.707).
export function pass(x, rate, hz, high) {
  const w = (2 * Math.PI * Math.min(hz, 0.45 * rate)) / rate, c = Math.cos(w), a = Math.sin(w) / (2 * 0.7071), a0 = 1 + a;
  const b0 = (high ? (1 + c) / 2 : (1 - c) / 2) / a0, b1 = (high ? -(1 + c) : 1 - c) / a0, a1 = (-2 * c) / a0, a2 = (1 - a) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; }
  return x;
}
const level = (x, peak = 1) => { let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); if (m > 0) for (let i = 0; i < x.length; i++) x[i] *= peak / m; return x; };

export const LEAD = 0.012;   // s: before the bow shock in every wave made here, so that its rise is whole

// The N-wave itself, dur s long, with rise its shocks' T: samples in units of its dp, from LEAD before the bow shock.
export function nWave(rate, dur, rise, seconds = dur + 2 * LEAD) {
  const n = Math.ceil(seconds * rate), x = new Float32Array(n), T = Math.max(rise, 0.3 / rate);   // no sharper than the samples can say
  for (let i = 0; i < n; i++) {
    const t = i / rate - LEAD;
    x[i] = 0.25 * (1 + Math.tanh(t / T)) * (1 - Math.tanh((t - dur) / T)) * (1 - (2 * t) / dur);
  }
  return x;
}

// The boom as it is played: that N-wave through what an ear and a loudspeaker have left of it (nothing under 16 Hz); with each of
// its shocks a blow under the ribs, a note falling from 74 Hz to 32 and gone in a tenth of a second, standing for the
// infrasound no loudspeaker gives; and behind each the crackle, the small sharp shocks the turbulence breaks off it, thinning
// over a twentieth of a second.
export function crack(rate, { dp, dur, seconds = 1.1, body = 0.6, crackle = 0.24, seed = 1, one = false } = {}) {
  const rise = riseOf(dp), n = Math.ceil(seconds * rate), x = new Float32Array(n), wave = one ? null : nWave(rate, dur, rise);
  const at = one ? [0] : [0, dur];
  if (one) {   // one shock alone: the jump, and the pressure easing off behind it
    const T = Math.max(rise, 0.3 / rate);
    for (let i = 0; i < n; i++) { const t = i / rate - LEAD; x[i] = 0.5 * (1 + Math.tanh(t / T)) * Math.exp(-Math.max(0, t) / 0.05); }
  } else x.set(wave.subarray(0, Math.min(n, wave.length)));
  pass(x, rate, 16, true);
  const hard = Math.min(1, Math.max(0, (dp - 60) / 900));   // a weak wave has no crackle left by the time it is down
  at.forEach((t0, k) => {
    const from = Math.floor((LEAD + t0) * rate);
    for (let j = 0; j < 46; j++) {
      const t = 0.0006 + 0.055 * draw(seed, j, 3 * k) ** 1.7, i0 = from + Math.floor(t * rate), a = crackle * hard * Math.exp(-t / 0.018) * (0.4 + 0.9 * draw(seed, j, 3 * k + 1)) * (draw(seed, j, 3 * k + 2) < 0.5 ? -1 : 1);
      const w = rate * (0.00012 + 0.00035 * draw(seed, j, 40 + k));
      for (let i = Math.max(0, i0 - Math.ceil(4 * w)); i < Math.min(n, i0 + Math.ceil(6 * w)); i++) { const u = (i - i0) / w; x[i] += a * u * Math.exp(0.5 - 0.5 * u * u); }
    }
    let ph = 0;
    for (let i = from; i < n; i++) {
      const t = (i - from) / rate, f = 32 + 42 * Math.exp(-t / 0.03);
      ph += (2 * Math.PI * f) / rate;
      x[i] += body * Math.sin(ph) * Math.exp(-t / 0.045) * (1 - Math.exp(-t / 0.002));
      if (t > 0.5) break;
    }
  });
  const fade = Math.floor(0.05 * rate);
  for (let i = 0; i < fade; i++) x[n - 1 - i] *= i / fade;
  return level(x);
}

// What comes after, on the ground: the wave again off the woods, the walls and the undersides of the clouds, each later one
// softer and duller, running together into a roll. Two channels, from the shock on. There is nothing in it above 2 kHz, so it is
// made at ROLL_RATE, a quarter of the work.
export const ROLL_RATE = 12000;
export function roll(rate, { dur, seconds = 7, seed = 5, bright = 1400 } = {}) {
  const n = Math.ceil(seconds * rate), out = [new Float32Array(n), new Float32Array(n)], grit = new Float32Array(n);
  let h = (seed * 2654435761) >>> 0;   // noise, once, and each part takes it from a place of its own (Marsaglia's xorshift)
  for (let i = 0; i < n; i++) { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; grit[i] = h / 2147483648 - 1; }
  // in five parts, each through its own low-pass, darker as it is later: the air takes the high notes out by the way
  const parts = 5;
  for (let c = 0; c < 2; c++) {
    for (let p = 0; p < parts; p++) {
      const x = new Float32Array(n), hz = bright * Math.pow(0.42, p) + 55, t0 = (seconds * p) / parts / 1.6, t1 = t0 + seconds / 2.6;
      const wave = nWave(rate, dur, 0.002);
      for (let j = 0; j < 9; j++) {   // echoes
        const t = 0.09 + t0 + (t1 - t0) * draw(seed + c, 100 * p + j, 1), a = (0.35 + 0.65 * draw(seed + c, 100 * p + j, 2)) * Math.exp(-t / 1.5), i0 = Math.floor(t * rate);
        for (let i = 0; i < wave.length && i0 + i < n; i++) x[i0 + i] += a * wave[i];
      }
      const from = Math.floor(n * draw(seed + 31 + c, p));   // and what lies between them
      for (let i = 0; i < n; i++) {
        const t = i / rate, w = 1 - Math.abs((t - (t0 + t1) / 2) / (0.75 * (t1 - t0)));
        if (w > 0) x[i] += 0.3 * grit[(i + from) % n] * w * w * Math.exp(-t / 1.7) * (1 - Math.exp(-t / 0.05)) * Math.sqrt(1400 / hz);
      }
      pass(pass(x, rate, hz, false), rate, 24, true);
      for (let i = 0; i < n; i++) out[c][i] += x[i];
    }
    const fade = Math.floor(0.4 * rate);
    for (let i = 0; i < fade; i++) out[c][n - 1 - i] *= i / fade;
  }
  let m = 0;
  for (const x of out) for (const v of x) m = Math.max(m, Math.abs(v));
  for (const x of out) for (let i = 0; i < n; i++) x[i] /= m || 1;
  return out;
}

// The shocks in a sound: the moments its samples jump up by a share of their peak within so many seconds; to measure a boom by.
export function shocksIn(x, rate, share = 0.45, apart = 0.03, within = 0.0012) {
  const k = Math.max(1, Math.round(within * rate)), out = [];
  let m = 0;
  for (const v of x) m = Math.max(m, Math.abs(v));
  for (let i = k; i < x.length; i++) {
    if (x[i] - x[i - k] > share * m && (out.length === 0 || i / rate - out[out.length - 1] > apart)) {
      let best = i, d = 0;   // the steepest sample of the rise
      for (let j = i - k; j < i + k && j + 1 < x.length; j++) { const e = x[j + 1] - x[j]; if (e > d) { d = e; best = j; } }
      out.push(best / rate);
    }
  }
  return out;
}
