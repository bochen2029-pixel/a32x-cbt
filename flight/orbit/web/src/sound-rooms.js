// sound-rooms.js — the rooms the ear can be in, as acoustics: how the air takes a sound, what the surfaces keep of it, how
// long a place rings and what it answers a clap with. Pure: no browser, no audio, nothing kept. The instrument (sound.js)
// plays what is worked out here. docs/provenance.md, 1h, "The map and the sound", names where the methods come from. MIT.

import { RING } from './core.js';
import { fft, fillNoise } from './sound-beds.js';
import { GIVES_BACK, TOP_M } from './sound-ring.js';
import { WALK } from './walk-core.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// ---- inside the Ring: its air, its rooms -----------------------------------------------------------
// The Ring's air is the standard's at sea level, at 20 °C (chosen), turning with the Ring: in its frame it
// stands still, so sound crosses it at the speed of sound in still air. The turning itself does nothing a
// person could hear to a sound: Coriolis's turn of a wave in a second is a twentieth of a radian of the
// Ring's spin, against its hundreds of cycles.
export const C_RING = 343.2;   // m/s, at 20 °C
export const OCTAVES = [63, 125, 250, 500, 1000, 2000, 4000, 8000];

// The air's absorption of sound, dB a metre, at f Hz: ISO 9613-1's formula, at T kelvin, rh % relative
// humidity and p kPa. 20 °C and 50 % unless said.
export function airAbsorption(f, T = 293.15, rh = 50, p = 101.325) {
  const pr = 101.325, T0 = 293.15, T01 = 273.16, pa = p / pr, tr = T / T0, f2 = f * f;
  const h = rh * Math.pow(10, -6.8346 * Math.pow(T01 / T, 1.261) + 4.6151) / pa;   // water vapour, % of the molecules
  const frO = pa * (24 + (4.04e4 * h * (0.02 + h)) / (0.391 + h));
  const frN = (pa / Math.sqrt(tr)) * (9 + 280 * h * Math.exp(-4.17 * (Math.pow(tr, -1 / 3) - 1)));
  return 8.686 * f2 * ((1.84e-11 / pa) * Math.sqrt(tr) + Math.pow(tr, -2.5) * ((0.01275 * Math.exp(-2239.1 / T)) / (frO + f2 / frO) + (0.1068 * Math.exp(-3352 / T)) / (frN + f2 / frN)));
}

// What the surfaces take of a sound that meets them, by octave from 63 Hz to 8 kHz (published tables' values
// for such materials from 125 Hz to 4 kHz, the ends carried on: docs/provenance.md).
export const MATERIALS = {
  grass: [0.05, 0.11, 0.26, 0.6, 0.69, 0.92, 0.99, 0.99],          // turf on soil
  water: [0.008, 0.008, 0.008, 0.013, 0.015, 0.02, 0.025, 0.025],
  town: [0.08, 0.06, 0.05, 0.04, 0.04, 0.05, 0.05, 0.05],           // paving, walls and windows
  glass: [0.25, 0.18, 0.06, 0.04, 0.03, 0.02, 0.02, 0.02],          // large heavy panes: the roof
  rubber: [0.02, 0.02, 0.03, 0.03, 0.03, 0.03, 0.02, 0.02],         // the lobby's grip floor
  lined: [0.12, 0.3, 0.65, 0.85, 0.85, 0.75, 0.65, 0.55],           // perforated metal over an absorber
  steel: [0.12, 0.1, 0.07, 0.05, 0.04, 0.04, 0.04, 0.04],           // painted steel panels
  wood: [0.1, 0.15, 0.3, 0.5, 0.65, 0.75, 0.8, 0.85],               // trees over soil: what goes in comes out scattered or not at all
  terrace: [0.1, 0.14, 0.24, 0.42, 0.5, 0.55, 0.6, 0.65],           // the rim walls' planted steps
  sky: Array(8).fill(1 - GIVES_BACK.sky ** 2),                      // the top of the open Ring's air (sound-ring.js)
};

// The three rooms the ear can be in, from the Ring's numbers (core.js RING, walk-core.js WALK). The band is
// the floor to the roof, wall to wall, all the way round but for the deck's open sector behind its
// bulkheads; the hub's lobby a drum about the axis; a lift's car a steel box. Each reverb's level is its
// diffuse field's against a sound's own at a metre (reverbShare); the band's is lifted, as chosen below.
// Each also has the echoes its shape gives a walker's ear: path, m; what the surfaces on the way keep of the
// sound's energy, each time; seconds of IR to make.
const BAND_OPEN = 1 - RING.deck.arc / (2 * Math.PI * RING.floor);
const FLOOR_M2 = 2 * Math.PI * RING.floor * RING.width * BAND_OPEN, WATER = (2 * WALK.canal) / RING.width, TOWN = 0.3;
const UP = RING.floor - RING.roof - 1.7;   // the ear to the roof
export const ROOMS = {
  band: {
    volume: Math.PI * (RING.floor ** 2 - RING.roof ** 2) * RING.width * BAND_OPEN,
    surfaces: [
      ['grass', FLOOR_M2 * (1 - WATER - TOWN)], ['water', FLOOR_M2 * WATER], ['town', FLOOR_M2 * TOWN],
      ['glass', 2 * Math.PI * RING.roof * RING.width * BAND_OPEN],
      ['town', 2 * Math.PI * (RING.floor ** 2 - RING.roof ** 2) * BAND_OPEN + 2 * (RING.floor - RING.roof) * RING.width],   // the rim walls, the bulkheads
    ],
    // Lifted 20 dB: at its diffuse field's own level, a kilometre's critical distance puts the band's answer
    // to a footstep 56 dB under the step, deep under the band's own hum. Heard, it says how big the band is.
    lift: 10,
    seconds: 8, predelay: 0.06, onset: 1.5,
    // the roof's glass, 298 m over the ear, a mirror at that: then the floor's grass and the roof again
    echoes: [{ path: 2 * UP, keep: 1 - MATERIALS.glass[4], every: 2 * (RING.floor - RING.roof), again: (1 - MATERIALS.grass[4]) * (1 - MATERIALS.glass[4]), n: 3 }],
  },
  hub: {
    volume: Math.PI * WALK.lobby ** 2 * (WALK.lobbyC1 - WALK.lobbyC0),
    surfaces: [['rubber', 2 * Math.PI * WALK.lobby * (WALK.lobbyC1 - WALK.lobbyC0)], ['lined', 2 * Math.PI * WALK.lobby ** 2]],
    lift: 1,
    seconds: 7, predelay: 0.04, onset: 0.4,
    // the drum's far side, 300 m across: a concave mirror of 150 m that brings the sound back to a focus 200 m
    // from it, so that the echo comes as from 346 m (the two curvatures' mean) rather than 600
    echoes: [{ path: Math.sqrt(4 * WALK.lobby * (4 * WALK.lobby) / 3), keep: 1 - MATERIALS.rubber[4], every: 4 * WALK.lobby, again: 0.5 * (1 - MATERIALS.rubber[4]) ** 2, n: 2, at: (4 * WALK.lobby) / C_RING }],
  },
  car: {
    volume: (2 * WALK.car) ** 2 * WALK.carTall,
    surfaces: [['rubber', (2 * WALK.car) ** 2], ['lined', (2 * WALK.car) ** 2], ['steel', 4 * 2 * WALK.car * WALK.carTall]],   // its ceiling lined
    lift: 1,
    seconds: 1.5, predelay: 0.005, onset: 0.02, echoes: [],
  },
};

// The open Ring's band is no room, and rings all the same: its air is a sheet fifty metres deep between the land and the
// mirror its top is (sound-ring.js), a kilometre wide between the rim walls and with no ends. Its answers are the images
// that shape gives, for an ear near the floor in the middle: straight up and back, the sky's, n times; from each wall,
// and from each wall by way of the sky, n times over. Two of them: `open`, what a walker's own sounds come back as; and
// `hall`, a landing craft's, over plating, without the first of the sky's, which the instrument gives it by itself as it
// comes down (mirrors). Each is lifted, as the roofed band's is by 20 dB: the walker's by 14, the walls' answer to the drive by
// 11, so that when the drive stops its own sound is heard to come back from half a kilometre off, once and again. OVER is the air's depth if it were all as thick as at the floor: its column over the floor's
// density.
const OVER = 47.11 / 1.225, SHEET = 2 * Math.PI * RING.floor * RING.width, WALL_M = 470;
function images(floor, from, walls = 1) {   // walls: how much more of them than there is, as pressure (chosen)
  const keepSky = GIVES_BACK.sky ** 2, keepFloor = 1 - MATERIALS[floor][4], keepWall = 1 - MATERIALS.terrace[4], out = [];
  for (let n = from; n <= 5; n++) out.push({ path: 2 * n * TOP_M - 3, keep: keepSky ** n * keepFloor ** (n - 1), sky: n });
  for (let m = 1; m <= 2; m++) for (let n = 0; n <= 5; n++) for (const side of [-1, 1]) {
    out.push({ path: Math.hypot(2 * m * WALL_M, 2 * n * TOP_M) * (1 + 0.006 * side), keep: walls ** 2 * keepWall ** m * keepSky ** n * keepFloor ** Math.max(0, n - 1), sky: n, side });   // the two walls never quite as far
  }
  return out;
}
const SHEETS = [['grass', 0.5 * SHEET], ['wood', 0.2 * SHEET], ['town', 0.2 * SHEET], ['water', 0.1 * SHEET], ['sky', SHEET], ['terrace', 2 * TOP_M * 2 * Math.PI * RING.floor]];
ROOMS.open = { volume: SHEET * OVER, surfaces: SHEETS, lift: 5, seconds: 6.5, predelay: 0.1, onset: 0.6, echoes: images('grass', 1).map((e) => ({ ...e, every: 0, again: 1, n: 1 })) };
ROOMS.hall = { volume: SHEET * OVER, surfaces: SHEETS, lift: 1.2, seconds: 6.5, predelay: 0.3, onset: 0.8, echoes: images('steel', 2, 3).map((e) => ({ ...e, every: 0, again: 1, n: 1 })) };

// A room's equivalent absorption area in octave k, m2: its surfaces' by Eyring's law, and its air's.
export function absorptionArea(room, k) {
  let S = 0, Sa = 0;
  for (const [m, area] of room.surfaces) { S += area; Sa += area * MATERIALS[m][k]; }
  return -S * Math.log(1 - Sa / S) + 4 * (airAbsorption(OCTAVES[k]) / (10 * Math.LOG10E)) * room.volume;
}

// The time a sound takes to die away by 60 dB in it, s, in octave k: Eyring's, with the air.
export function reverbTime(room, k) { return ((24 * Math.LN10) / C_RING) * (room.volume / absorptionArea(room, k)); }

// Its diffuse field against a sound's direct one at a metre, as amplitudes, at 1 kHz: the critical distance's
// square root of 16 pi / A, by the room's lift. A sound d metres off comes in at 1 / d of that, its room's
// answer at this whatever d is.
export function reverbShare(room) { return Math.min(1, room.lift * Math.sqrt((16 * Math.PI) / absorptionArea(room, 4))); }
// (hall's against a sound's own level 70 m off, where the drive's is reckoned: sound-mix.js's SPREAD_REF)
export const SHARE = {
  band: reverbShare(ROOMS.band), hub: reverbShare(ROOMS.hub), car: reverbShare(ROOMS.car), open: reverbShare(ROOMS.open), hall: 70 * ROOMS.hall.lift * Math.sqrt((16 * Math.PI) / absorptionArea(ROOMS.hall, 4)),
};

// The echoes a room's shape gives a walker's ear: [{ at: s, energy: against the diffuse field's whole, hz: the
// corner the air leaves it }]. A reflection's energy is 1 / L² at a metre's 1, kept by the surfaces it meets
// and the air on its way, where the diffuse field's whole is 16 pi / A: so their ratio is A keep air / 16 pi L².
export function echoesOf(room) {
  const A = absorptionArea(room, 4), out = [];
  for (const e of room.echoes) {
    for (let r = 0; r < Math.max(1, e.n); r++) {
      const L = e.path + r * e.every, keep = e.keep * Math.pow(e.again, r), heard = L + (e.at ? e.at * C_RING - e.path : 0);
      const air = Math.pow(10, (-airAbsorption(1000) * heard) / 10);
      let hz = 18000;                                   // where the air has taken 10 dB more than at 1 kHz
      for (const f of [16000, 8000, 4000, 2000]) if ((airAbsorption(f) - airAbsorption(1000)) * heard > 10) hz = f / 2;
      out.push({ at: (e.at || e.path / C_RING) + (r * e.every) / C_RING, energy: (A * keep * air) / (16 * Math.PI * L * L), hz, side: e.side || 0, sky: e.sky || 0 });
    }
  }
  return out;
}

// A room's answer to a clap, made up: noise whose spectrum dies away bin by bin at the room's own time for that
// frequency (reverbTime, by octave, and between the octaves in proportion on a log scale), after a first
// silence while the sound crosses to a surface and a build-up as it fills the room. Made frame by frame in the
// frequency domain, so that each octave decays at its own time and no other's: summing octaves of filtered
// noise would let the low notes' long tails into their neighbours. Faded out over its last fifth and its
// energy made 1 in each channel; then the echoes the room's shape gives (echoesOf), each with its own energy
// against that 1, darker by the air on its way. Into left and right, at sampleRate.
export function roomIR(left, right, sampleRate, room, seed = 7) {
  const n = left.length, fs = sampleRate, N = 1024, hop = N / 2, bins = N / 2;   // Hann windows half over each other sum to 1
  const start = Math.floor(room.predelay * fs);
  const t60 = OCTAVES.map((f, k) => reverbTime(room, k)), echoes = echoesOf(room);
  const rate = new Float64Array(bins + 1), fall = new Float64Array(bins + 1), env = new Float64Array(bins + 1);   // each bin falls as exp(-rate t)
  for (let b = 0; b <= bins; b++) {
    const x = clamp(Math.log2(Math.max(1, (b * fs) / N) / OCTAVES[0]), 0, OCTAVES.length - 1), k = Math.floor(x), w = x - k;
    rate[b] = 6.9078 / Math.exp(Math.log(t60[k]) * (1 - w) + Math.log(t60[Math.min(OCTAVES.length - 1, k + 1)]) * w);
    fall[b] = Math.exp((-rate[b] * hop) / fs);
  }
  const win = new Float64Array(N), re = new Float64Array(N), im = new Float64Array(N), cos = new Float64Array(1024), sin = new Float64Array(1024);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
  for (let i = 0; i < 1024; i++) { cos[i] = Math.cos((2 * Math.PI * i) / 1024); sin[i] = Math.sin((2 * Math.PI * i) / 1024); }
  for (const [ch, out] of [[0, left], [1, right]]) {
    out.fill(0);
    const noise = fillNoise(new Float32Array(n), seed + 977 * ch);
    const first = start - N + hop, t0 = (first + N / 2 - start) / fs;
    for (let b = 0; b <= bins; b++) env[b] = Math.exp(-rate[b] * Math.max(0, t0));
    let r = 0;
    for (let at = first; at < n; at += hop) {
      const t = (at + N / 2 - start) / fs, fill = t <= 0 ? 0 : room.onset > 0 ? 1 - Math.exp(-t / room.onset) : 1;
      for (let b = 0; b <= bins; b++) {   // as much as is left of each bin, at a random phase
        const m = fill * env[b], p = ((noise[r++ % n] + 1) * 512) & 1023;
        if (t > 0) env[b] *= fall[b];
        re[b] = m * cos[p];
        im[b] = b === 0 || b === bins ? 0 : m * sin[p];
        if (b > 0 && b < bins) { re[N - b] = re[b]; im[N - b] = -im[b]; }
      }
      fft(re, im, true);
      for (let i = 0; i < N; i++) { const j = at + i; if (j >= start && j < n) out[j] += win[i] * re[i]; }
    }
    const fade = Math.floor(0.2 * n);
    for (let i = n - fade; i < n; i++) out[i] *= 0.5 + 0.5 * Math.cos((Math.PI * (i - (n - fade))) / fade);
    let e = 0;
    for (let i = 0; i < n; i++) e += out[i] * out[i];
    const g = e > 0 ? 1 / Math.sqrt(e) : 0;
    for (let i = 0; i < n; i++) out[i] *= g;
    for (const echo of echoes) {   // 20 ms of the roof's or the wall's scatter, as much energy as the echo has
      if (echo.sky && !echo.side) { mirrored(out, echo, fs); continue; }
      if (echo.side && echo.side !== (ch ? 1 : -1)) echo.near = 0.35; else echo.near = echo.side ? 1 : undefined;   // a wall is on one side, and heard there more
      const at = Math.floor(echo.at * fs), len = Math.floor(0.02 * fs), a = Math.exp((-2 * Math.PI * Math.min(0.45 * fs, echo.hz)) / fs);
      if (at >= n) continue;
      const burst = new Float32Array(Math.min(len, n - at));
      let lp = 0, eb = 0;
      for (let i = 0; i < burst.length; i++) {
        lp = (1 - a) * noise[(at * 3 + i * 7 + 1) % n] + a * lp;
        burst[i] = lp * Math.exp((-4 * i) / len);
        eb += burst[i] * burst[i];
      }
      const k = eb > 0 ? (echo.near ?? 1) * Math.sqrt(echo.energy / eb) : 0;
      for (let i = 0; i < burst.length; i++) out[at + i] += k * burst[i];
    }
  }
  return [left, right];
}

// The sky's echo: the top of the air is as smooth as the air is still, so it gives a sound back whole, not scattered: one
// pulse, upside down for each time it has been there, its highest notes gone.
function mirrored(out, echo, fs) {
  const at = Math.floor(echo.at * fs), a = Math.exp((-2 * Math.PI * Math.min(0.2 * fs, Math.min(echo.hz, 9000 / echo.sky))) / fs), sign = echo.sky % 2 ? -1 : 1;
  const k = sign * Math.sqrt(echo.energy * (1 - a * a));   // a one-pole's own energy taken out
  for (let i = at, v = k; i < out.length && Math.abs(v) > 1e-6 * Math.abs(k); i++, v *= a) out[i] += v;
}

// A band-pass biquad's coefficients [b0, b1, b2, a1, a2], a0 made 1: the Audio EQ Cookbook's, constant 0 dB peak.
export function bandpass(fc, q, fs) {
  const w = (2 * Math.PI * fc) / fs, alpha = Math.sin(w) / (2 * q), a0 = 1 + alpha;
  return [alpha / a0, 0, -alpha / a0, (-2 * Math.cos(w)) / a0, (1 - alpha) / a0];
}
