// sound-rooms.js — the rooms the ear can be in, as acoustics: how the air takes a sound, what the surfaces keep of it, how
// long a place rings and what it answers a clap with. Pure: no browser, no audio, nothing kept. The instrument (sound.js)
// plays what is worked out here. docs/provenance.md, 1h, "The map and the sound", names where the methods come from. MIT.

import { RING } from './core.js';
import { fft, fillNoise, rng, whole } from './sound-beds.js';
import { C_OPEN, TOP_M } from './sound-ring.js';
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
};
// The top of the open Ring's air is a mirror, and nearly a whole one. A note goes up into air that thins to nothing and is
// turned back where less than a sixth of its wave is left above it; the thinner the air it has gone through by then, the more it has lost
// there, and high notes go highest. So many dB each time, by octave, over what the way itself takes: worked out from the core's
// air with the formula above at the pressure there, for a sound straight up and down (sound-air.test.mjs does it again).
export const SKY_DB = [0, 0, 0.01, 0.04, 0.17, 0.82, 3.8, 17];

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

// The open Ring's band is no room, and answers all the same. Its air is a sheet fifty metres deep between the land and the mirror
// its top is (sound-ring.js), a kilometre wide between the rim walls, and with no ends: what is made in it does not fill it and
// die away evenly, but goes off round the wheel, and what comes back is a list: the sky, again and again, each time from
// further; and from each wall, 470 m off, the same all over, three seconds late, and once more at five and a half. `sheet`
// says what is needed for it: the floor there, how high a sound is made and heard over it, and what is played by other means and is to be left out.
// Two of them: `open`, a walker's own sounds; and `hall`, a landing craft's, over plating, without the first of the sky's,
// which the instrument gives it by itself as it comes down (mirrors). A walker's is lifted by 8 dB, as the roofed band's is by 20, and the craft's taken
// down by 6, or it would be as loud from the sky as from the craft itself: a steel floor and a mirror fifty metres over it (all chosen).
const WALL_M = 470;
ROOMS.open = { sheet: { floor: [['grass', 0.5], ['wood', 0.2], ['town', 0.2], ['water', 0.1]], from: 0.2, ear: 1.7, walls: 1, leave: () => false }, lift: 2.5, seconds: 6.5 };
ROOMS.hall = { sheet: { floor: [['steel', 1]], from: 8, ear: 12, walls: 2.5, leave: (i) => i.walls === 0 && i.sky === 1 && i.floor === 0 }, lift: 0.5, seconds: 6.5 };
const UNEVEN = { steel: 0, water: 0, grass: 0.4, town: 9, wood: 10, terrace: 14 };   // m, how far out of flat each is, which is how long it draws an echo out (chosen)

// What comes back in the sheet, as images of the sound in the floor, the sky and the two walls: [{ at: s, walls, side: -1 or 1 (the
// wall's), sky, floor: how many times it has met each, late: s, how long it is drawn out, energy: by octave, over the sound's own
// at a metre }]. The straight way and the floor's under the ear are not among them: those are played.
export function sheetImages({ floor, from, ear, walls: more, leave }, seconds) {
  const kept = (share) => OCTAVES.map((_, k) => 1 - share.reduce((a, [m, w]) => a + w * MATERIALS[m][k], 0));
  const keepFloor = kept(floor), keepWall = kept([['terrace', 1]]), keepSky = SKY_DB.map((d) => Math.pow(10, -d / 10)), out = [];
  const rough = Math.sqrt(floor.reduce((a, [m, w]) => a + w * UNEVEN[m] ** 2, 0)), far = C_OPEN * seconds;
  for (const side of [0, -1, 1]) for (let walls = side ? 1 : 0; walls <= (side ? 2 : 0); walls++) {
    const y = walls * 2 * WALL_M * (1 + 0.006 * side);   // the two walls never quite as far
    for (let sky = 0; Math.hypot(y, 2 * sky * TOP_M - from - ear) < far; sky++) {
      const ways = sky === 0 ? [[Math.abs(from - ear), 0], [from + ear, 1]] : [[2 * sky * TOP_M - from - ear, sky - 1], [2 * sky * TOP_M + from - ear, sky], [2 * sky * TOP_M - from + ear, sky], [2 * sky * TOP_M + from + ear, sky + 1]];
      for (const [z, hits] of ways) {
        const L = Math.hypot(y, z), i = { at: L / C_OPEN, walls, side, sky, floor: hits };
        if ((walls === 0 && sky === 0) || leave(i)) continue;
        i.late = (2 / C_OPEN) * Math.hypot(Math.sqrt(hits) * rough * (z / L), Math.sqrt(walls) * UNEVEN.terrace * (y / L));
        i.energy = OCTAVES.map((f, k) => ((walls ? more * more : 1) * keepWall[k] ** walls * keepSky[k] ** sky * keepFloor[k] ** hits * Math.pow(10, (-airAbsorption(f) * L) / 10)) / (L * L));
        out.push(i);
      }
    }
  }
  return out;
}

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
// (The open band's answers are made at their own levels, against a sound's at a metre; the hall's is wanted against the level 70 m off,
// where the drive's is reckoned: sound-mix.js's SPREAD_REF.)
export const SHARE = { band: reverbShare(ROOMS.band), hub: reverbShare(ROOMS.hub), car: reverbShare(ROOMS.car), open: ROOMS.open.lift, hall: 70 * ROOMS.hall.lift };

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
      out.push({ at: (e.at || e.path / C_RING) + (r * e.every) / C_RING, energy: (A * keep * air) / (16 * Math.PI * L * L), hz });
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
// against that 1, darker by the air on its way. Into left and right, at sampleRate. It is a tenth of a second's work or two, so
// it is written to stop every millisecond or so (answerOf), for a page to do between frames; roomIR does it at one go.
export const roomIR = (...a) => whole(answerOf(...a));
export function* answerOf(left, right, sampleRate, room, seed = 7) {
  if (room.sheet) return yield* sheetIR(left, right, sampleRate, room, seed);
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
    for (let at = first, k = 0; at < n; at += hop) {
      if (++k % 8 === 0) yield;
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
    for (const echo of echoes) {   // 20 ms of the roof's or the far side's scatter, as much energy as the echo has
      const at = Math.floor(echo.at * fs), len = Math.floor(0.02 * fs), a = Math.exp((-2 * Math.PI * Math.min(0.45 * fs, echo.hz)) / fs);
      if (at >= n) continue;
      const burst = new Float32Array(Math.min(len, n - at));
      let lp = 0, eb = 0;
      for (let i = 0; i < burst.length; i++) {
        lp = (1 - a) * noise[(at * 3 + i * 7 + 1) % n] + a * lp;
        burst[i] = lp * Math.exp((-4 * i) / len);
        eb += burst[i] * burst[i];
      }
      const k = eb > 0 ? Math.sqrt(echo.energy / eb) : 0;
      for (let i = 0; i < burst.length; i++) out[at + i] += k * burst[i];
    }
  }
  return [left, right];
}

// The sheet's answer to a clap: each image (sheetImages) with its own energy in each octave, at a metre's scale. One that has met only
// what is smooth comes whole: a pulse, upside down for each time it has been to the sky, its high notes gone. One that has met anything
// uneven comes drawn out, as noise that dies away. A wall is on one side, and heard there more.
function* sheetIR(left, right, fs, room, seed) {
  const n = left.length, N = 1024, hop = N / 2, frames = Math.ceil(n / hop) + 1, list = sheetImages(room.sheet, room.seconds), near = Math.SQRT2 / Math.hypot(1, 0.35);
  const re = new Float64Array(N), im = new Float64Array(N);
  yield;
  for (const [ch, out] of [left, right].entries()) {
    out.fill(0);
    const r = rng(seed + 977 * ch), power = OCTAVES.map(() => new Float64Array(frames + 1));   // what each octave has in each frame
    for (const i of list) {
      const ear = i.side ? ((i.side > 0) === (ch === 1) ? near : 0.35 * near) : 1;
      if (i.late < 0.003) {
        const at = Math.floor(i.at * fs), fell = i.energy[6] / i.energy[1];   // 4 kHz against 125 Hz: a one-pole that falls as far
        const hz = fell < 0.98 ? 4000 / Math.sqrt(1 / Math.max(fell, 1e-9) - 1) : 0.4 * fs, a = Math.exp((-2 * Math.PI * Math.min(0.4 * fs, hz)) / fs);
        for (let j = at, v = (i.sky % 2 ? -1 : 1) * ear * Math.sqrt(i.energy[1]) * (1 - a), least = 1e-6 * Math.abs(v); j < n && Math.abs(v) > least; j++, v *= a) out[j] += v;
        continue;
      }
      const step = hop / fs / 4, each = 1 - Math.exp(-step / i.late);
      for (let t = i.at + step / 2, w = each; w > 1e-3 * each; t += step, w *= 1 - each) {
        const x = (t * fs) / hop, j = Math.floor(x), f = x - j;
        if (j + 1 > frames) break;
        for (let k = 0; k < OCTAVES.length; k++) { const e = ear * ear * i.energy[k] * w; power[k][j] += e * (1 - f); power[k][j + 1] += e * f; }
      }
    }
    yield;
    for (let j = 0; j < frames; j++) {
      if (j % 8 === 0) yield;
      let any = 0;
      for (let k = 0; k < OCTAVES.length; k++) any += power[k][j];
      if (!(any > 0)) continue;
      for (let b = 0; b <= N / 2; b++) {   // between the octaves, in proportion on both scales; a Hann window keeps 0.375 of a frame's energy
        const x = clamp(Math.log2(Math.max(1, (b * fs) / N) / OCTAVES[0]), 0, OCTAVES.length - 1), k = Math.floor(x), w = x - k, q = Math.min(OCTAVES.length - 1, k + 1);
        const m = Math.sqrt(Math.exp(Math.log(power[k][j] + 1e-30) * (1 - w) + Math.log(power[q][j] + 1e-30) * w) / 0.375), p = 2 * Math.PI * r();
        re[b] = m * Math.cos(p); im[b] = b === 0 || b === N / 2 ? 0 : m * Math.sin(p);
        if (b > 0 && b < N / 2) { re[N - b] = re[b]; im[N - b] = -im[b]; }
      }
      fft(re, im, true);
      for (let i = 0; i < N; i++) { const at = j * hop + i - hop; if (at >= 0 && at < n) out[at] += (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)) * re[i]; }
    }
    const fade = Math.floor(0.12 * n);
    for (let i = n - fade; i < n; i++) out[i] *= 0.5 + 0.5 * Math.cos((Math.PI * (i - (n - fade))) / fade);
  }
  return [left, right];
}

// A band-pass biquad's coefficients [b0, b1, b2, a1, a2], a0 made 1: the Audio EQ Cookbook's, constant 0 dB peak.
export function bandpass(fc, q, fs) {
  const w = (2 * Math.PI * fc) / fs, alpha = Math.sin(w) / (2 * q), a0 = 1 + alpha;
  return [alpha / a0, 0, -alpha / a0, (-2 * Math.cos(w)) / a0, (1 - alpha) / a0];
}
