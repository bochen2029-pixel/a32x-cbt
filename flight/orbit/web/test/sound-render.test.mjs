// The sound, rendered: the instrument played on an OfflineAudioContext in a browser, as it plays in the page,
// and measured. Every voice asked for 1 comes out at one loudness; every cue plays without a fault, sounds, peaks
// under full scale and makes no NaN; over the deck in vacuum a camera outside hears exactly nothing while the cockpit hears the
// structure; the hover's level follows the thrust; footsteps on paving are brighter than on grass; the ducking takes off what it
// says; a phone's instrument is as loud as a desktop's. Needs Chromium through Playwright and the page's esbuild
// (flight/web, npm ci) and the core's module; without them it is skipped, and says so. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openLab, whyNot } from './sound-lab.mjs';

const here = dirname(fileURLToPath(import.meta.url)), entry = join(here, 'sound-voices-page.mjs');
const db = (v) => (v > 0 ? 20 * Math.log10(v) : -Infinity);
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a.toFixed(2)} is not ${b.toFixed(2)} within ${tol}`);
// several pages at once, each taking the next job: the renders are most of the time
async function shared(jobs, run, pages = 4) {
  const labs = await Promise.all(Array.from({ length: Math.min(pages, jobs.length) }, () => openLab({ entry, timeout: 280000 }))), left = [...jobs], out = new Map();
  try {
    await Promise.all(labs.map(async (lab) => { for (let j; (j = left.shift()) !== undefined;) out.set(j, await run(lab, j)); }));
    assert.deepEqual(labs.flatMap((l) => l.errors), []);
  } finally { await Promise.all(labs.map((l) => l.close())); }
  return out;
}
const skip = whyNot(), timeout = 300000;

test('every voice asked for 1 comes out at one loudness, ahead of the volume, by its ordinary way to the ear', { skip, timeout }, async () => {
  const lab = await openLab({ entry });
  const { voices, ref } = await lab.evaluate((L) => ({ voices: L.VOICES, ref: L.REF_LUFS }));
  await lab.close();
  assert.ok(voices.length > 30, `${voices.length} voices`);
  const got = await shared([...voices, 'wall'], (l, k) => (k === 'wall' ? l.evaluate((L) => L.wall()) : l.evaluate((L, v) => L.voice(v, 0.25), k)));
  // at a quarter, clear of the limiter: 12 dB under the reference, and each within a decibel of it
  for (const [k, r] of got) { assert.equal(r.bad, 0, k); near(r.lufs, k === 'wall' ? ref : ref + 20 * Math.log10(0.25), 1, `${k}, LUFS`); }
});

test('every cue plays, sounds, peaks under full scale and makes no NaN', { skip, timeout }, async () => {
  const lab = await openLab({ entry }), names = await lab.evaluate((L) => Object.keys(L.CUES));
  await lab.close();
  const got = await shared(names, (l, name) => l.evaluate((L, n) => L.cue(n), name));
  for (const [name, r] of got) {
    assert.equal(r.bad, 0, `${name}: NaN`);
    assert.ok(r.truePeak < 1, `${name}: peak ${db(r.truePeak).toFixed(1)} dBFS`);
    assert.ok(r.peak > 1e-4, `${name}: silent (${db(r.peak).toFixed(1)} dBFS)`);
  }
});

test('over the roofed Ring\'s deck, in vacuum, the camera outside hears exactly nothing and the cockpit the swivelled drive; the thrum follows the thrust', { skip, timeout }, async () => {
  const hover = { thr: 0.78, nozzle: 90, nozzleRate: 8, posts: 0.4, liftJet: 0.3, rho: 0, onGround: 0, gear: 1, qbar: 0, tas: 0 };
  const jobs = [{ name: 'outside', over: { ...hover, outside: 1, heard: 1, delay: 0.2, path: 70, range: 70 }, moments: true }, { name: 'cockpit', over: hover, moments: true },
    { name: 'half', over: { ...hover, thr: 0.5 }, only: 'hover' }, { name: 'full', over: { ...hover, thr: 1 }, only: 'hover' }];
  const got = await shared(jobs, (l, j) => l.evaluate((L, a) => L.scene(a), j));
  const r = Object.fromEntries(jobs.map((j) => [j.name, got.get(j)]));
  assert.equal(r.outside.peak, 0, `outside, in vacuum: ${db(r.outside.peak)} dBFS`);
  assert.ok(r.cockpit.rms > 1e-3 && r.cockpit.peak < 1, `the cockpit: ${db(r.cockpit.rms).toFixed(1)} dBFS`);
  near(r.full.lufs - r.half.lufs, 20 * Math.log10(2 ** 0.8), 0.8, 'the thrum from half thrust to full, dB, by the thrust\'s 0.8 power');
});

test('a footstep on paving is brighter and harder than on grass; what the mix sounds steps back as far as it is asked to', { skip, timeout }, async () => {
  const jobs = [{ step: 'paving' }, { step: 'grass' }, { duck: 0 }, { duck: 12 }];
  const got = await shared(jobs, (l, j) => l.evaluate((L, a) => (a.step ? L.steps(a.step) : L.ducked(a.duck)), j));
  const [paving, grass, open, ducked] = jobs.map((j) => got.get(j));
  assert.ok(paving.bright > 1.5 * grass.bright && paving.peak > grass.peak, `paving ${paving.bright.toFixed(4)}, grass ${grass.bright.toFixed(4)}`);
  near(open.lufs - ducked.lufs, 12, 0.7, 'ducked by 12 dB');
});

test('a phone\'s instrument, its rooms\' answers shorter and its ceiling simpler, is as loud as a desktop\'s in every scene', { skip, timeout }, async () => {
  const land = { leaves: 0.4, water: 0.4, falls: 0.3, town: 0.4 }, out = { outside: 1, heard: 1, delay: 0.2, path: 70 };
  const scenes = {
    'the take-off, aboard': { thr: 1, tas: 60, mach: 0.18, qbar: 2200 }, 'the take-off, from behind': { thr: 1, tas: 60, mach: 0.18, qbar: 2200, floorM: 2, floorGives: 0.45, ...out }, 'an entry': { onGround: 0, gear: 0, heat: 1, tas: 6500, mach: 22, qbar: 8000, rho: 3e-4 },
    'the hover in the open Ring': { thr: 0.48, nozzle: 90, open: 1, onGround: 0, nozzleHeight: 10, floorM: 9, floorGives: 0.7, skyM: 11, skyGives: -0.8, ...land, ...out }, 'the band': { scene: 1, canal: 0.5 }, 'the open band': { scene: 1, open: 1, onRing: 1, ...land },
  };
  const jobs = Object.keys(scenes).flatMap((name) => [true, false].map((fine) => ({ name, over: scenes[name], fine })));
  const got = await shared(jobs, (l, j) => l.evaluate((L, a) => L.scene(a), j));
  for (const name of Object.keys(scenes)) {
    const [fine, phone] = [true, false].map((f) => got.get(jobs.find((j) => j.name === name && j.fine === f)));
    near(phone.lufs, fine.lufs, 0.5, `${name}, LUFS`);
  }
});
