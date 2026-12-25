// sound-beds.js — the sounds that go on, made once and played round: the drive's roar and its crackle, the hull's rumble,
// the wind, an entry's fire, a buffet, a loose panel, and the Ring's leaves, water, town and turning. Each is a few seconds
// of samples worked out here by a rule (no recording anywhere), with the spectrum it should have and the slow life that
// makes a noise a place and not a hiss, and it closes on itself without a seam. The instrument (sound-engine.js) then only
// sets how loud each is and how fast it is played: faster is higher, which is how a jet's noise goes with its speed over its
// width. A loop costs a browser a fifth of what a filter costs it, so there can be more of them.
//
// Everything here is pure and seeded: the same seed, the same samples, bit for bit. No browser. MIT.
//
// How a bed is made: a spectrum is drawn (power by frequency), each frequency is given a random phase, and the inverse
// Fourier transform gives a noise of exactly that spectrum that is periodic in its own length: that is why it has no seam.
// Its level is then moved by a slow noise made the same way. What comes in pieces (shocklets, bubbles, leaves) is laid down
// piece by piece, what runs over the end going on at the start. Every bed is given a root mean square of 1.
//
// The work is written as generators that stop every few milliseconds of it, so that a page can make its beds between
// frames (Bakery) and drop none; whole() runs one to its end at once.

// ---- the parts -------------------------------------------------------------------------------------

const PIECE = 16384;   // samples worked on between two stops: a millisecond or so
export function whole(gen) { for (;;) { const { value, done } = gen.next(); if (done) return value; } }

// The discrete Fourier transform of re + i im, in place, by Cooley and Tukey's halving; inverse, the way back
// (divided by the length). The length a power of two.
function* transform(re, im, inverse) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    if (n >= PIECE) yield;
    const ang = ((inverse ? 2 : -2) * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  return re;
}
export const fft = (re, im, inverse = false) => whole(transform(re, im, inverse));

// Random numbers from a seed, uniform on 0..1 (xorshift32).
export function rng(seed) {
  let x = (seed | 0) || 0x9e3779b9;
  return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; };
}
// White noise, uniform on -scale..scale, from a seed: the same seed, the same noise.
export function fillNoise(buf, seed, scale = 1) {
  const r = rng(seed);
  for (let i = 0; i < buf.length; i++) buf[i] = (2 * r() - 1) * scale;
  return buf;
}
const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());   // a normal deviate (Box and Muller)

function unit(channels) {   // all the channels scaled together to a root mean square of 1, their means taken off
  let p = 0;
  for (const x of channels) {
    let m = 0, e = 0;
    for (let i = 0; i < x.length; i++) m += x[i];
    m /= x.length;
    for (let i = 0; i < x.length; i++) { x[i] -= m; e += x[i] * x[i]; }
    p += e / x.length;
  }
  const g = p > 0 ? 1 / Math.sqrt(p / channels.length) : 0;
  for (const x of channels) for (let i = 0; i < x.length; i++) x[i] *= g;
  return channels;
}

// Noise of n samples (a power of two) whose power at f Hz goes as power(f), periodic in n: one channel, or two that share
// the part of it that shared(f), 0..1, says. Low notes are longer than a head is wide, so two ears hear them alike; high
// ones reach each ear as they will.
function* noiseOf(n, fs, seed, power, shared = null) {
  const r = rng(seed), re = new Float64Array(n), im = new Float64Array(n), half = n / 2, df = fs / n;
  for (let k = 1; k < half; k++) {
    if (k % PIECE === 0) yield;
    const f = k * df, a = Math.sqrt(Math.max(0, power(f))), p1 = 2 * Math.PI * r(), p2 = shared ? 2 * Math.PI * r() : 0;
    if (!(a > 0)) continue;
    const ar = a * Math.cos(p1), ai = a * Math.sin(p1);
    let br = 0, bi = 0;
    if (shared) {
      const c = Math.min(1, Math.max(0, shared(f))), s = Math.sqrt(1 - c * c);
      br = c * ar + s * a * Math.cos(p2);
      bi = c * ai + s * a * Math.sin(p2);
    }
    // two real signals in one transform: A + iB, and at the mirrored frequency conj(A) + i conj(B)
    re[k] = ar - bi; im[k] = ai + br;
    re[n - k] = ar + bi; im[n - k] = -ai + br;
  }
  yield* transform(re, im, true);
  const out = [Float32Array.from(re)];
  if (shared) out.push(Float32Array.from(im));
  yield;
  return unit(out);
}
export const shaped = (...a) => whole(noiseOf(...a));

// A slow noise of n samples between lo and hi hertz, as strong in every octave, one deviate wide: what moves a level.
export function slow(n, fs, seed, lo, hi) {
  // made at a coarse step (its highest note needs no more) and drawn between
  let m = 64;
  while (m < n && (m * fs) / n < 16 * hi) m *= 2;
  const coarse = shaped(m, (m * fs) / n, seed, (f) => (f >= lo * 0.7 ? 1 / f : 0) / (1 + (f / hi) ** 4))[0], out = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i * m) / n, k = Math.floor(x), w = x - k; out[i] = coarse[k] + (coarse[(k + 1) % m] - coarse[k]) * w; }
  return out;
}

// The level of every channel moved by exp(depth x), x a slow noise: even swells and fades in decibels, never through nothing.
function* breathe(making, moves) {
  const channels = yield* making, n = channels[0].length;
  for (const [x, depth] of moves) for (let from = 0; from < n; from += PIECE) {
    yield;
    for (let i = from; i < Math.min(n, from + PIECE); i++) { const g = Math.exp(depth * x[i]); for (const ch of channels) ch[i] *= g; }
  }
  return unit(channels);
}

// ---- the beds --------------------------------------------------------------------------------------
// Each: { fs, make: a generator that returns the channels }. Those with nothing over 10 kHz are made at 24 kHz, half the
// work and half the room.

const hump = (f, peak, below, above) => { const x = f / peak; return Math.pow(x, below) / (1 + Math.pow(x, below + above)); };   // rises as x^below, falls as x^-above
const near = (f, hz, width) => Math.exp(-(((f - hz) / width) ** 2));
const together = (hz) => (f) => Math.exp(-f / hz);   // the ears alike under hz

const SIZE = 1 << 17, LONG = 1 << 18;   // 5.46 s and 10.9 at 24 kHz, 2.73 and 5.46 at 48
export const ROAR_HZ = 130, CRACKLE_RATE = 900, BUFFET_HZ = 9, DRONE_HZ = 40;

export const BEDS = {
  // The cabin: air moving behind panels, a fan's note and its blades', and the 400 Hz supply's faint hum.
  cabin: { fs: 24000, make: () => breathe(noiseOf(SIZE, 24000, 0xfa25, (f) => hump(f, 260, 1.1, 1.7) / (1 + (f / 5000) ** 2) + 2.2 * near(f, 117.2, 0.25) + 5 * near(f, 234.4, 0.35) + 1.2 * near(f, 400, 0.2) + 1.0 * near(f, 468.8, 0.4) + 0.12 * near(f, 1200, 0.2), together(500)),
    [[slow(SIZE, 24000, 0xfa26, 0.2, 1.2), 0.05]]) },
  // What the drive does to the structure: a slow, uneven shaking between 20 and 100 Hz.
  rumble: { fs: 24000, make: () => breathe(noiseOf(SIZE, 24000, 0x7a3b, (f) => hump(f, 44, 2.2, 3.2), together(160)),
    [[slow(SIZE, 24000, 0x7a3c, 0.4, 3), 0.2], [slow(SIZE, 24000, 0x7a3d, 4, 13), 0.24]]) },
  // A big jet's mixing noise: a broad haystack (Tam's large-scale similarity spectrum has this shape: slow to rise, then
  // falling as the square of the frequency), its peak at ROAR_HZ as played at its own speed; swelling as the eddies pass.
  roar: { fs: 24000, make: () => breathe(noiseOf(SIZE, 24000, 0x51ade, (f) => hump(f, ROAR_HZ, 0.4, 2.1) / (1 + (f / 3500) ** 2), together(220)),
    [[slow(SIZE, 24000, 0x51adf, 0.3, 4), 0.14], [slow(SIZE, 24000, 0x51ae0, 7, 24), 0.12]]) },
  // Its crackle: shocklets, each a jump and a slower fall, coming at random, most small and a few hard, in flurries; the
  // pressure leans positive, as a rocket's does.
  crackle: { fs: 48000, make: () => crackle(LONG, 48000, 0xc0ffee, CRACKLE_RATE) },
  // The machinery's hum: a drone that never quite resolves, each of its notes a pair a fraction of a hertz apart. Its
  // lowest is DRONE_HZ as played at its own speed.
  drone: { fs: 24000, make: () => tones(SIZE, 24000, 0xd407, [[1, 1], [2, 0.5], [2.98, 0.3], [4.21, 0.18]].map(([r, a]) => [r * DRONE_HZ, a])) },
  // The air along a skin: a broad rush, soft at the top.
  wind: { fs: 24000, make: () => breathe(noiseOf(SIZE, 24000, 0x0a1e, (f) => hump(f, 300, 0.6, 1.95) / (1 + (f / 7000) ** 2), together(300)),
    [[slow(SIZE, 24000, 0x0a1f, 0.25, 2.5), 0.12], [slow(SIZE, 24000, 0x0a20, 5, 18), 0.06]]) },
  // Tyres on a grooved runway: a coarse, dry rumble.
  tyres: { fs: 24000, make: () => breathe(noiseOf(SIZE, 24000, 0x7c12, (f) => hump(f, 85, 1.4, 2.0) + 0.012 * hump(f, 700, 2, 2), together(160)), [[slow(SIZE, 24000, 0x7c13, 2, 14), 0.3]]) },
  // A loose panel and what is stowed behind it, buzzing in bursts as the structure shakes.
  rattle: { fs: 48000, make: () => rattle(LONG, 48000, 0x4a77) },
  // An entry's fire over the skin, and a jet torn along a deck: deep, ragged and never steady.
  fire: { fs: 24000, make: () => breathe(noiseOf(SIZE, 24000, 0xf12e, (f) => hump(f, 95, 0.9, 1.6) / (1 + (f / 2600) ** 2), together(200)),
    [[slow(SIZE, 24000, 0xf12f, 0.3, 2), 0.2], [slow(SIZE, 24000, 0xf130, 3, 14), 0.3], [slow(SIZE, 24000, 0xf131, 18, 60), 0.16]]) },
  // A wing past its smooth angle: the burst vortices beat on it, BUFFET_HZ blows a second as played at its own speed, no two alike.
  buffet: { fs: 24000, make: () => buffet(SIZE, 24000, 0xb0ff) },
};

// The open Ring's, and the canal's in the roofed one: made when the ear first comes near them.
export const PLACE_BEDS = {
  // Leaves: thousands of small dry touches between 2 and 9 kHz.
  leaves: { fs: 48000, make: () => grains(LONG, 48000, 0x1eaf, { rate: 2600, lo: 2000, hi: 8500, q: 2.2, spread: 0.9 }) },
  // Water against stone: slow laps, and bubbles ringing at their sizes' own notes (Minnaert).
  water: { fs: 48000, make: () => water(LONG, 48000, 0x3a7e, 34, 0.75) },
  // Water let fall: the same bubbles by the thousand, no one of them heard, under a broad soft roar.
  falls: { fs: 48000, make: () => water(LONG, 48000, 0xfa11, 420, 0.1) },
  // A town a long way off: no one thing, a warm low murmur.
  town: { fs: 24000, make: () => breathe(noiseOf(LONG, 24000, 0x70e0, (f) => hump(f, 140, 1.2, 1.9) / (1 + (f / 1800) ** 2) + 0.004 * hump(f, 900, 3, 3), together(260)), [[slow(LONG, 24000, 0x70e1, 0.1, 0.8), 0.22]]) },
  // Crickets in the grass: each a chirr of its own, over and over at its own pace, a few tenths of a second apart.
  crickets: { fs: 48000, make: () => crickets(LONG, 48000, 0xc21c) },
  // The wheel itself, turning: the lowest notes of the hull and its girders, coming and going against each other.
  wheel: { fs: 24000, make: () => wheel(LONG, 24000, 0x3e1) },
  // A bell struck once, its strike note BELL_HZ as played at its own speed: not a loop, the one that is not.
  bell: { fs: 24000, make: () => bell(7.5, 24000, 0xbe11) },
};
export const BELL_HZ = 196;

// Shocklets: `rate` a second at random, each a jump up and an exponential fall with as much under the line after as over
// it, its strength log-normal, so that a few stand far out; thicker and thinner by turns.
function* crackle(n, fs, seed, rate) {
  const r = rng(seed), x = new Float32Array(n), flurry = slow(n, fs, seed + 1, 2, 22), count = Math.round((rate * n) / fs);
  for (let k = 0; k < count; k++) {
    if (k % 400 === 0) yield;
    const at = Math.floor(r() * n), strong = Math.exp(0.72 * gauss(r) + 0.35 * flurry[at]);
    const tau = fs * (0.00022 + 0.0007 * r()), slowTau = 4.5 * tau, len = Math.min(n, Math.ceil(5 * slowTau)), d1 = Math.exp(-1 / tau), d2 = Math.exp(-1 / slowTau);
    for (let i = 0, a = strong, b = strong / 4.5; i < len; i++, a *= d1, b *= d2) x[at + i < n ? at + i : at + i - n] += a - b;
  }
  // the jump a little rounded: the air takes the top off it within metres
  let lp = 0;
  const a = 1 - Math.exp((-2 * Math.PI * 7500) / fs);
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) { lp += a * (x[i] - lp); if (pass) x[i] = lp; }
  return unit([x]);
}

// Notes, each [hz, how strong] as two a little apart, whole numbers of cycles in the loop, one toward each ear.
function* tones(n, fs, seed, list, out = [new Float32Array(n), new Float32Array(n)]) {
  const r = rng(seed), seconds = n / fs;
  for (const [hz, a] of list) for (const split of [-1, 1]) {
    yield;
    const w = (2 * Math.PI * Math.round(hz * seconds + split * (1 + Math.floor(2 * r())))) / n, side = split * 0.35, c = 2 * Math.cos(w), p = 2 * Math.PI * r();
    let y1 = Math.sin(p - w), y2 = Math.sin(p - 2 * w);   // a sine by its own recurrence
    for (let i = 0; i < n; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; out[0][i] += (1 - side) * a * y; out[1][i] += (1 + side) * a * y; }
  }
  return unit(out);
}

// Blows: a deep, dull noise let through in pulses BUFFET_HZ a second whose times and strengths wander, over a floor of its own.
function* buffet(n, fs, seed) {
  const [l, rr] = yield* noiseOf(n, fs, seed, (f) => hump(f, 36, 1.6, 2.2) + 0.05 * hump(f, 150, 2, 2.4), together(180));
  const r = rng(seed + 1), env = new Float32Array(n), mean = fs / BUFFET_HZ, count = Math.round(n / mean);
  for (let k = 0; k < count; k++) {
    const at = Math.floor((((k + 0.34 * (r() - 0.5)) * n) / count + n) % n), strong = Math.exp(0.3 * gauss(r)), rise = 0.09 * mean, fall = 0.3 * mean, len = Math.min(n, Math.ceil(3 * mean));
    for (let i = 0; i < len; i++) { const j = (at + i) % n; env[j] += strong * (1 - Math.exp(-i / rise)) * Math.exp(-i / fall); }
  }
  yield;
  for (let i = 0; i < n; i++) { const e = 0.22 + 1.5 * env[i]; l[i] *= e; rr[i] *= e; }
  return unit([l, rr]);
}

// Small, stiff things knocking: bursts of damped notes between 1.4 and 4.2 kHz at the shaking's own pace.
function* rattle(n, fs, seed) {
  const r = rng(seed), x = new Float32Array(n), notes = [1430, 1890, 2570, 3310, 4180];
  for (let t = 0; t < n;) {
    const run = 2 + Math.floor(r() * 9), pace = fs / (17 + 24 * r());
    const hard = Math.exp(0.6 * gauss(r));
    for (let k = 0; k < run; k++) {
      const at = Math.floor(t + k * pace * (1 + 0.12 * (r() - 0.5))), hz = notes[Math.floor(r() * notes.length)] * (1 + 0.02 * (r() - 0.5));
      const tau = fs * (0.0012 + 0.003 * r()), len = Math.ceil(6 * tau), w = (2 * Math.PI * hz) / fs, a = hard * (0.4 + 0.6 * r());
      for (let i = 0; i < len; i++) x[(at + i) % n] += a * Math.exp(-i / tau) * Math.sin(w * i);
    }
    t += run * pace + fs * (0.05 + 0.5 * r() * r());
  }
  yield;
  return unit([x]);
}

// Grains: `rate` a second, each a damped note somewhere between lo and hi, in two ears by its own place.
function* grains(n, fs, seed, { rate, lo, hi, q, spread }) {
  const r = rng(seed), L = new Float32Array(n), R = new Float32Array(n), count = Math.round((rate * n) / fs);
  for (let k = 0; k < count; k++) {
    if (k % 600 === 0) yield;
    const hz = lo * Math.pow(hi / lo, r()), tau = (q * fs) / (Math.PI * hz), len = Math.ceil(6 * tau), at = Math.floor(r() * n), w = (2 * Math.PI * hz) / fs;
    const a = Math.exp(0.7 * gauss(r)) * (r() < 0.5 ? -1 : 1), side = spread * (2 * r() - 1), gl = a * Math.sqrt(0.5 - 0.5 * side), gr = a * Math.sqrt(0.5 + 0.5 * side), late = Math.round(side * 0.0003 * fs);
    for (let i = 0; i < len; i++) {
      const v = Math.exp(-i / tau) * Math.sin(w * i);
      L[(at + i + (late > 0 ? late : 0)) % n] += gl * v;
      R[(at + i + (late < 0 ? -late : 0)) % n] += gr * v;
    }
  }
  return unit([L, R]);
}

// Crickets: each with its place, its note between 4 and 5.4 kHz, and a chirr of three to five strokes that comes round a whole number of
// times in the loop.
function* crickets(n, fs, seed) {
  const r = rng(seed), L = new Float32Array(n), R = new Float32Array(n), seconds = n / fs;
  for (let k = 0; k < 15; k++) {
    yield;
    const hz = 4000 + 1400 * r(), times = Math.round(seconds * (1.1 + 1.1 * r())), strokes = 3 + Math.floor(3 * r()), apart = 0.017 + 0.007 * r(), a = Math.exp(0.6 * gauss(r)), side = 1.7 * (r() - 0.5), from = r(), w = (2 * Math.PI * hz) / fs;
    const gl = a * Math.sqrt(0.5 - 0.5 * side), gr = a * Math.sqrt(0.5 + 0.5 * side), len = Math.floor(0.011 * fs);
    for (let j = 0; j < times; j++) for (let q = 0; q < strokes; q++) {
      const at = Math.floor(((j + from + 0.05 * r()) / times) * n + q * apart * fs), hard = 0.6 + 0.4 * Math.sin((Math.PI * (q + 1)) / (strokes + 1));
      for (let i = 0; i < len; i++) { const v = hard * Math.sin((Math.PI * i) / len) ** 2 * Math.sin(w * i), x = (at + i) % n; L[x] += gl * v; R[x] += gr * v; }
    }
  }
  return unit([L, R]);
}

// Water: a soft noise let through in slow lumps (lumps: how far they rise and fall), and `bubbles` a second, each a note at
// 3.26 m/s over its radius that rises as the bubble nears the top and rings for a few of its own cycles.
function* water(n, fs, seed, bubbles, lumps) {
  const [l, rr] = yield* noiseOf(n, fs, seed, (f) => hump(f, 420, 1.6, 2.1), together(400)), lap = slow(n, fs, seed + 1, 0.5, 2.4), r = rng(seed + 2);
  yield;
  for (let i = 0; i < n; i++) { const e = 0.35 * Math.exp(lumps * lap[i]); l[i] *= e; rr[i] *= e; }
  const count = Math.round((bubbles * n) / fs), each = 2.6 / Math.sqrt(Math.max(1, bubbles / 40));
  for (let k = 0; k < count; k++) {
    if (k % 60 === 0) yield;
    const at = Math.floor(r() * n), radius = 0.0012 + 0.0052 * r() * r(), hz = 3.26 / radius, tau = Math.min(0.035, 16 / hz) * fs, len = Math.ceil(6 * tau);
    const a = each * Math.exp(0.5 * gauss(r)) * Math.sqrt(radius / 0.003) * Math.exp(0.7 * lumps * lap[at]), side = 1.6 * (r() - 0.5), gl = a * Math.sqrt(0.5 - 0.5 * side), gr = a * Math.sqrt(0.5 + 0.5 * side);
    const w = (2 * Math.PI * hz) / fs, up = (0.35 * w) / len, fade = Math.exp(-1 / tau), open = Math.exp(-1 / (0.0008 * fs));
    let ph = 0, dying = 1, opening = 1;
    for (let i = 0; i < len; i++) {
      ph += w + up * i; dying *= fade; opening *= open;
      const v = (1 - opening) * dying * Math.sin(ph), j = at + i < n ? at + i : at + i - n;
      l[j] += gl * v; rr[j] += gr * v;
    }
  }
  return unit([l, rr]);
}

// Girders: low notes in pairs, over a very low noise.
function* wheel(n, fs, seed) {
  const under = yield* noiseOf(n, fs, seed, (f) => hump(f, 31, 3, 4), together(300));
  return yield* tones(n, fs, seed + 1, [[33.4, 0.5], [49.9, 0.42], [66.1, 0.3], [89.3, 0.2], [118.7, 0.11], [163.2, 0.055]], under);
}

// A bell as founders tune one: under the note it is known by a hum an octave down, over it a minor third, a fifth, the octave and
// more, each dying at its own pace, the high ones first, each a pair a little apart because no bell is quite round; and the clapper's
// knock. (The ratios are the trade's; how strong and how long each is, chosen.)
function* bell(seconds, fs, seed) {
  const n = Math.floor(seconds * fs), x = new Float32Array(n), r = rng(seed);
  for (const [ratio, a, life] of [[0.5, 0.55, 3.2], [1, 0.8, 2.3], [1.189, 0.7, 1.9], [1.498, 0.28, 1.5], [2, 1, 1.35], [2.51, 0.3, 0.8], [2.66, 0.26, 0.75], [3.01, 0.32, 0.65], [4.17, 0.2, 0.4], [5.43, 0.12, 0.25]]) {
    for (const split of [-1, 1]) {
      yield;
      const w = (2 * Math.PI * BELL_HZ * ratio * (1 + split * (0.0006 + 0.0009 * r()))) / fs, c = 2 * Math.cos(w), fade = Math.exp(-1 / (life * fs)), p = 2 * Math.PI * r();
      let y1 = Math.sin(p - w), y2 = Math.sin(p - 2 * w), e = 0.5 * a;
      for (let i = 0; i < n; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; x[i] += e * y; e *= fade; }
    }
  }
  let lp = 0;
  for (let i = 0; i < 0.03 * fs; i++) { lp += 0.45 * (2 * r() - 1 - lp); x[i] += 1.6 * lp * Math.exp(-i / (0.004 * fs)); }
  for (let i = 0; i < 0.0025 * fs; i++) x[i] *= i / (0.0025 * fs);                             // no click at the start
  for (let i = Math.floor(0.7 * n); i < n; i++) x[i] *= 0.5 + 0.5 * Math.cos((Math.PI * (i - 0.7 * n)) / (0.3 * n));   // nor at the end
  return unit([x]);
}

// Every bed's samples, by name: { fs, channels }, made at once.
export function makeBed(name) {
  const b = BEDS[name] || PLACE_BEDS[name];
  if (!b) throw new Error(`there is no bed named ${name}`);
  return { fs: b.fs, channels: whole(b.make()) };
}

// ---- made between frames ---------------------------------------------------------------------------

// The beds as a page wants them, and whatever else is samples worked out by a rule (add: a room's answer): ask for one and be told
// when it is there; each is made once, a few milliseconds of its work at a time (work), or at once if nothing is to wait (now).
export class Bakery {
  constructor() { this.done = new Map(); this.queue = []; this.waiting = new Map(); this.at = null; this.longest = 0; this.recipes = new Map(); }   // longest: ms the longest spell of work took

  // Something of the caller's own to make, by a name of its own: { fs, make: a generator that returns the channels }.
  add(name, recipe) { if (!this.recipes.has(name)) this.recipes.set(name, recipe); return name; }
  recipe(name) { return BEDS[name] || PLACE_BEDS[name] || this.recipes.get(name); }

  // Put these on the list, in this order, behind what is there.
  want(names) { for (const n of names) if (!this.done.has(n) && !this.queue.includes(n)) this.queue.push(n); }

  // Tell `then` the bed when it is made: at once if it is. What someone waits for goes ahead of what is only wanted some time.
  get(name, then) {
    if (this.done.has(name)) { then(this.done.get(name)); return; }
    this.waiting.set(name, [...(this.waiting.get(name) || []), then]);
    const at = this.queue.indexOf(name);
    if (at === 0) return;
    if (at > 0) this.queue.splice(at, 1);
    let ahead = this.at ? 1 : 0;                       // behind what is begun, and those already waited for
    while (ahead < this.queue.length && this.waiting.has(this.queue[ahead])) ahead++;
    this.queue.splice(ahead, 0, name);
  }

  // Work for about `ms` milliseconds; false when there is nothing left to do. clock: what tells the time.
  work(ms, clock) {
    if (!this.queue.length) return false;
    const from = clock(), until = from + ms;
    while (this.queue.length) {
      const name = this.queue[0], b = this.recipe(name);
      if (!this.at) this.at = b.make();
      do {
        const { value, done } = this.at.next();
        if (done) { this.at = null; this.queue.shift(); this.bring(name, { fs: b.fs, channels: value }); break; }
      } while (clock() < until);
      if (clock() >= until) break;
    }
    this.longest = Math.max(this.longest, clock() - from);
    return this.queue.length > 0;
  }

  // One bed now, whatever it takes.
  now(name) {
    if (!this.done.has(name)) {
      const begun = this.queue[0] === name ? this.at : null, b = this.recipe(name);
      if (begun) this.at = null;
      this.queue = this.queue.filter((n) => n !== name);
      this.bring(name, { fs: b.fs, channels: whole(begun || b.make()) });
    }
    return this.done.get(name);
  }

  bring(name, bed) {
    this.done.set(name, bed);
    const waiting = this.waiting.get(name) || [];
    this.waiting.delete(name);
    for (const f of waiting) f(bed);
  }
}
