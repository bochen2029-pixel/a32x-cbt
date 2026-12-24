#!/usr/bin/env node
// boom-export.mjs — the sonic boom as files, for a host that is no browser: its sounds as WAV, its curves as JSON and CSV. Everything comes out of the
// page's own modules (web/src/boom-tone.js, boom-math.js), called here as the page calls them, so the numbers are the page's; what depends on
// the flight (the speed of sound, the wave on the ground) is asked of the core. No browser.
//
//     node flight/orbit/unreal/tools/boom-export.mjs --out <folder> [--core flight/orbit/build-wasm/orbit_core.js]
//
//   sounds/one-shots/   each part by itself, at its full level, for an engine to mix: blasts, roll, rattle, the pressure wave as it is
//   sounds/whole/       ready to play: the double boom as each place hears it, at the levels and times the page plays it at
//   sounds/sounds.json  what each file is, when its bangs fall, what to play it at
//   curves/timeline.json   a passage of Mach 1 from half a second before it to the end, and how the core's readouts drive it
//   curves/*.csv        every curve as a table: before Mach 1 by the Mach number, after it by the seconds since
//   curves/air.csv      the speed of sound by height, and with it what Mach 1 is
//   curves/ground.csv   the double boom on the ground by the height it comes from: pascals, and seconds between the two
//
// MIT.

import { createRequire } from 'node:module';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), src = join(here, '..', '..', 'web', 'src');
const T = await import(join(src, 'boom-tone.js')), M = await import(join(src, 'boom-math.js')), { BOOM_OUT } = await import(join(src, 'boom-hud.js'));
const RATE = 48000, HIT = 1.3, ROLL = 1.1;            // boom-sound.js: what a boom and its roll are played at into the ceiling
const ceiling = (x) => 0.80 * Math.tanh(1.5 * x);     // and that ceiling
const hardOf = (dp) => M.clamp(0.30 * Math.log10(Math.max(dp, 5) / 6), 0, 1) * (dp > 1200 ? 1.25 : 1);
const brightOf = (dp) => M.clamp(300 + 0.5 * dp, 320, 1500);
const r = (v, n = 5) => (Number.isFinite(v) ? Number(v.toFixed(n)) : null);

// 24 bits, little end first; channels of the same length, -1 to 1.
export function wav(channels, rate = RATE) {
  const n = channels[0].length, c = channels.length, data = Buffer.alloc(n * c * 3), head = Buffer.alloc(44);
  for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) data.writeIntLE(Math.round(M.clamp(channels[k][i], -1, 1) * 8388607), 3 * (i * c + k), 3);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(c, 22);
  head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * c * 3, 28); head.writeUInt16LE(c * 3, 32); head.writeUInt16LE(24, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}
// From one rate to four times it, by a windowed sinc: the roll is made at 12 kHz, and nothing in it is over 2.
function finer(x, by = 4, reach = 16) {
  const out = new Float32Array(x.length * by);
  for (let i = 0; i < out.length; i++) {
    const at = i / by, k0 = Math.floor(at);
    let v = 0;
    for (let k = k0 - reach + 1; k <= k0 + reach; k++) { const d = at - k; if (k >= 0 && k < x.length) v += x[k] * (d === 0 ? 1 : (Math.sin(Math.PI * d) / (Math.PI * d)) * (0.5 + 0.5 * Math.cos((Math.PI * d) / reach))); }
    out[i] = v;
  }
  return out;
}
const lowPass = (x, hz, q) => {   // Web Audio's own lowpass: the cookbook's biquad, q in decibels
  const y = Float32Array.from(x), w = (2 * Math.PI * hz) / RATE, a = Math.sin(w) / (2 * 10 ** (q / 20)), c = Math.cos(w), a0 = 1 + a, b0 = (1 - c) / 2 / a0, b1 = (1 - c) / a0, a1 = (-2 * c) / a0, a2 = (1 - a) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < y.length; i++) { const v = y[i], o = b0 * v + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] = o; }
  return y;
};
const blast = (which, hard = 1) => T.blast(RATE, { ...(which === 'tail' ? T.TAIL_BOOM : T.NOSE_BOOM), hard });
const roll = (dur, bright) => T.roll(T.ROLL_RATE, { dur: Math.max(0.06, dur), seed: 1947, bright }).map((x) => finer(x));
// Several of them laid over one another, each from its own second and at its own gain, through the ceiling.
function mix(seconds, parts) {
  const n = Math.ceil(seconds * RATE), out = [new Float32Array(n), new Float32Array(n)];
  for (const { x, at, gain } of parts) for (let c = 0; c < 2; c++) { const y = x[c] || x[0], i0 = Math.round(at * RATE); for (let i = Math.max(0, -i0); i < y.length && i0 + i < n; i++) out[c][i0 + i] += gain * y[i]; }
  for (const x of out) { for (let i = 0; i < n; i++) x[i] = ceiling(x[i]); const fade = Math.floor(0.3 * RATE); for (let i = 0; i < fade; i++) x[n - 1 - i] *= i / fade; }
  return out;
}

// ---- what the core knows ------------------------------------------------------------------------------------------

async function core(file) {
  if (!existsSync(file)) return null;
  const m = await createRequire(import.meta.url)(file)(), at = (name) => m.HEAPF64[m._oc_boom_out() / 8 + BOOM_OUT.indexOf(name)];
  m._oc_reset(32.91569901, -97.02600098, 180.3);
  return { m, at };
}
// The double boom straight under a craft that flies level at so many metres and that Mach number: null where none comes down.
function under(c, height, mach) {
  if (typeof c.m._oc_begin !== 'function') return null;
  c.m._oc_reset(32.91569901, -97.02600098, 180.3);
  c.m._oc_begin(30, -100, 90, height, 200, 15000);
  c.m._oc_step(1);
  const sound = c.at('sound');
  c.m._oc_begin(30, -100, 90, height, mach * sound, 15000);
  c.m._oc_step(1);
  return c.at('reaches') > 0.5 ? { mach: c.at('mach'), dp: c.at('groundDp'), dur: c.at('groundDur'), later: c.at('groundT') - c.m.HEAPF64[c.m._oc_out() / 8] } : null;
}

export async function write(out, file) {
  const put = (name, data) => { const f = join(out, name); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, data); };
  const csv = (name, head, rows) => put(`curves/${name}.csv`, `${head.join(',')}\n${rows.map((q) => q.map((v) => (typeof v === 'number' ? r(v, 6) : v ?? '')).join(',')).join('\n')}\n`);
  const range = (a, b, step) => Array.from({ length: Math.round((b - a) / step) + 1 }, (_, i) => a + i * step);
  const c = await core(file), files = [], GAP = M.GAP, LEAD = T.LEAD;

  // ---- the sounds ----
  const shot = (name, x, more) => { put(`sounds/one-shots/${name}.wav`, wav(x)); files.push({ file: `one-shots/${name}.wav`, channels: x.length, seconds: r(x[0].length / RATE, 3), ...more }); };
  for (const [word, hard] of [['close', 1], ['some-kilometres-off', 0.6], ['from-high-up', 0.25]]) for (const which of ['nose', 'tail']) shot(`${which}-boom-${word}`, blast(which, hard), { what: `the ${which}'s boom, hardness ${hard}: ${word.replaceAll('-', ' ')}`, bang_at_s: LEAD, play_at: HIT });
  shot('roll-after', roll(0.12, 900), { what: 'the long roll going away behind the tail\'s', play_at: ROLL, start_after_tail_s: 0.09 });
  shot('roll-on-the-ground', roll(0.3, 400), { what: 'the same off woods, walls and clouds, for a boom from high up', play_at: ROLL, start_after_tail_s: 0.05 });
  shot('cabin-rattle', T.rattle(RATE), { what: 'everything loose in the cabin after a slam', play_at: 0.22, start_after_bang_s: 0.010 });
  for (const [dp, dur] of [[2300, 0.10], [100, 0.20], [35, 0.35]]) shot(`pressure-wave-${dp}-pa`, [T.crack(RATE, { dp, dur })], { what: `the N-wave of ${dp} Pa itself, ${dur} s from bow to tail shock, as an ear has it: truer and less loud than the booms above`, bang_at_s: LEAD, second_bang_at_s: LEAD + dur });

  const whole = (name, seconds, parts, more) => { put(`sounds/whole/${name}.wav`, wav(mix(seconds, parts))); files.push({ file: `whole/${name}.wav`, channels: 2, seconds, play_at: 1, ...more }); };
  const t0 = 0.05, nose = blast('nose'), tail = blast('tail');
  whole('beside-the-craft', 9, [{ x: nose, at: t0 - LEAD, gain: HIT }, { x: tail, at: t0 + GAP - LEAD, gain: 0.92 * HIT }, { x: roll(0.12, 900), at: t0 + GAP + 0.09, gain: 0.92 * ROLL }], { what: 'boom, boom, and the roll: the camera beside or behind the craft', bangs_at_s: [t0, r(t0 + GAP)] });
  const inside = (x, hz) => x.map((y) => lowPass(y, hz, 0.8)), rattle = T.rattle(RATE);
  whole('in-the-cockpit', 4, [{ x: inside(nose, 820), at: t0 - LEAD, gain: 1.5 }, { x: rattle, at: t0 + 0.010, gain: 0.22 }, { x: inside(tail, 620), at: t0 + GAP - LEAD, gain: 1.5 * 0.92 }, { x: rattle, at: t0 + GAP + 0.010, gain: 0.22 * 0.92 }], { what: 'two slams through the hull and everything loose rattling; after it duck the drive by 15 dB for 2.6 s', bangs_at_s: [t0, r(t0 + GAP)] });
  const ground = [];
  for (const [word, height, mach] of [['300-m', 300, 1.15], ['3-km', 3000, 1.2], ['10-km', 10000, 1.4], ['20-km', 20000, 2.0]]) {
    const w = c && under(c, height, mach);
    if (!w) continue;
    const gain = T.peakOf(w.dp), hard = hardOf(w.dp);
    whole(`on-the-ground-from-${word}`, 9, [{ x: blast('nose', hard), at: t0 - LEAD, gain: HIT * gain }, { x: blast('tail', hard), at: t0 + w.dur - LEAD, gain: HIT * gain }, { x: roll(w.dur, brightOf(w.dp)), at: t0 + w.dur + 0.05, gain: ROLL * gain }],
      { what: `standing on the ground, the craft over at ${word.replace('-', ' ')} and Mach ${mach}: ${r(w.dp, 1)} Pa, ${r(w.dur, 3)} s between the two`, bangs_at_s: [t0, r(t0 + w.dur)], comes_after_it_left_the_craft_s: r(w.later, 2) });
  }
  put('sounds/sounds.json', `${JSON.stringify({ rate: RATE, bits: 24, ceiling: 'the page sends all of these through y = 0.80 tanh(1.5 x): the files under whole/ have been through it, the one-shots have not', levels: { boom: HIT, roll: ROLL }, files }, null, 1)}\n`);

  // ---- the curves ----
  const disc = ['wide', 'bell', 'sweep', 'shock', 'rag', 'collar', 'thick', 'tear', 'hole', 'wall', 'flash'], shell = ['r', 'w', 'k', 'tear', 'bend'];
  csv('cloud-before-by-mach', ['mach', ...disc], range(0.93, 1, 0.001).map((m) => { const d = M.discOf(Math.min(m, 1)); return [m, ...disc.map((k) => d[k])]; }));
  csv('disc-let-go-by-seconds', ['since_s', ...disc], range(0, 0.6, 0.005).map((t) => { const d = M.discOf(1, t); return [t, ...disc.map((k) => d[k])]; }));
  csv('cloud-that-clings-by-seconds', ['since_s', ...disc], range(0, 1.5, 0.01).map((t) => { const d = M.clingOf(t); return [t, ...disc.map((k) => d[k])]; }));
  csv('shells-by-seconds', ['age_s', 'radius_m_at_340_m_s', ...shell.slice(1)], range(0, 1.6, 0.01).map((t) => { const s = M.shellOf(t, 340); return [t, ...shell.map((k) => s[k])]; }));
  csv('flash-by-seconds', ['since_s', 'light'], range(0, 1, 0.005).map((t) => [t, M.flashOf(t)]));
  csv('shake-by-buffet', ['buffet_g_rms', 'drawn_g'], range(0, 0.4, 0.01).map((g) => [g, M.shudder(g)]));
  csv('blow-by-pressure', ['pascals', 'blow_g'], [5, 10, 20, 35, 50, 100, 200, 500, 1000, 2000, 2500, 5000].map((p) => [p, M.blowOf(p)]));
  const blows = [{ t: 0, g: 2.6 }, { t: GAP, g: 2.4 }], axes = ['pitch', 'yaw', 'roll', 'x', 'y', 'z'];
  csv('camera-shake-by-seconds', ['since_s', 'pitch_rad', 'yaw_rad', 'roll_rad', 'x_m', 'y_m', 'z_m'], range(0, 3, 1 / 120).map((t) => { const s = M.shake(t, { blows }); return [t, ...axes.map((k) => s[k])]; }));
  csv('air-share-by-height', ['height_m', 'share_at_9_kpa'], range(0, 22000, 500).map((h) => [h, M.airOf(9000, h)]));
  if (c && typeof c.m._oc_begin === 'function') {
    const air = [];
    for (let h = 0; h <= 30000; h += 500) { c.m._oc_reset(32.91569901, -97.02600098, 180.3); c.m._oc_begin(30, -100, 90, Math.max(h, 30), 250, 15000); c.m._oc_step(1); air.push([h, c.at('sound'), c.at('temp')]); }
    csv('air', ['height_m', 'speed_of_sound_m_s', 'temperature_k'], air);
    for (const h of [200, 300, 500, 1000, 2000, 3000, 5000, 8000, 10000, 12000, 15000, 20000, 25000, 30000]) for (const mach of [1.05, 1.15, 1.3, 1.6, 2, 3]) { const w = under(c, h, mach); ground.push([h, mach, w ? w.dp : 0, w ? w.dur : 0, w ? w.later : 0]); }
    csv('ground', ['height_m', 'mach', 'pascals', 'seconds_between_the_two', 'seconds_until_it_is_heard'], ground);
  }
  put('curves/timeline.json', `${JSON.stringify({
    what: 'A passage of Mach 1 upward, in seconds from the step the craft passes it (oc_boom_out()[OC_BOOM_CROSSINGS] goes up by one; OC_BOOM_CROSS_T is the flight\'s time of it). Every passage is one, however many there are.',
    before: { by: 'OC_BOOM_MACH', cloud_from_mach: M.CLOUDS_FROM, cloud: 'cloud-before-by-mach.csv', shaking: 'OC_BOOM_BUFFET_G through shake-by-buffet.csv, in the modes below' },
    events: [
      { at_s: -0.5, what: 'the breath is held', sound: 'everything else ducked by 26 dB in 0.16 s, until 0.63 s after Mach 1; back over 2.6 s' },
      { at_s: 0, what: 'the nose: the cloud lets go of its disc, the flash, the first shell', picture: ['disc-let-go-by-seconds.csv', 'cloud-that-clings-by-seconds.csv', 'flash-by-seconds.csv', 'shells-by-seconds.csv'], sound: 'nose-boom-close', heard: 'when the shell goes over the ear; aboard at once' },
      { at_s: GAP, what: 'the tail: the second shell', picture: ['shells-by-seconds.csv (its age from here, its cloud 0.92 of the first\'s)'], sound: 'tail-boom-close, then roll-after', sound_after: 'the drive ducked by 18 dB for 2.2 s outside, by 15 dB for 2.6 s aboard: it cannot catch the craft up any more' },
      { at_s: 1.5, what: 'the last of the cloud is gone' }, { at_s: 1.6, what: 'the shells are gone' },
    ],
    shells: M.LET_GO.map((s) => ({ which: s.which, let_go_m_ahead_of_the_middle: s.at, after_s: s.after, strength: s.k, radius: 'the speed of sound there (OC_BOOM_SOUND) times its age', centre: 'the place in the air, not on the craft, where it was let go' })),
    columns: {
      cloud_and_disc: { wide: 'm, its rim\'s radius', bell: 'how it opens: 1 a cone, 2 a trumpet\'s mouth', sweep: 'how far its flat back leans', shock: 'm ahead of the craft\'s middle, where that back is', rag: 'how torn its edge is', collar: '0 to 1, the ring round the canopy', thick: '1/m, what a metre of it hides', tear: '0 to 1, how much is torn away', hole: 'm, how wide its middle has gone', wall: 'how much of it is inside its wall', flash: 'the light in it, 1 is white' },
      shells: { w: 'm, how deep the torn cloud behind it is', k: '1/m, what a metre of that hides', tear: '0 to 1', bend: '0 to 1, how hard it bends the light' },
    },
    air_share: 'thick, k and bend are for thick air; multiply them by airOf(q, h) = s(1500, 9000, q) (1 - 0.25 s(4000, 11000, h)) (1 - s(14000, 21000, h)), s the smoothstep, q the dynamic pressure in Pa, h the height in m',
    shake: { modes: M.MODES, most: M.SHAKE_MOST, calm_share: M.CALM, blow: 'each blow of g rings every mode: g exp(-damp 2 pi f t) sin(2 pi f t) times what the mode does to the eye; the sum held under `most` by most tanh(x / most)', a_passage: 'blows of 2.6 g at 0 and 2.4 g at the tail\'s: camera-shake-by-seconds.csv' },
    ground: 'an ear on the ground: oc_boom_ears_out() says when its wave comes, how hard and how long; ground.csv has the same for level flight. Hardness of the sound 0.30 log10(max(dp, 5) / 6), its level (dp / 2400)^0.3',
  }, null, 1)}\n`);
  return { sounds: files.length, curves: 10 + (ground.length ? 2 : 0) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opt = (n, or) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? or : process.argv[i + 1]; };
  if (!opt('out')) { console.error('node boom-export.mjs --out <folder> [--core <orbit_core.js>]'); process.exit(2); }
  console.log(await write(resolve(opt('out')), resolve(opt('core', join(here, '..', '..', 'build-wasm', 'orbit_core.js')))));
}
