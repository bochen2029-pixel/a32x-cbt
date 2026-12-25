// The whole flight, by ear: its moments (sound-moments.mjs) played over the core's own flight by the page's own part of the
// sound, rendered and measured. How loud each is, in LUFS, at the volume the page starts with; that none clips; that
// nothing clicks as the ear is moved about; that outside a craft in vacuum there is exactly nothing. Needs Chromium
// through Playwright, the page's esbuild and the core's module; without them it is skipped, and says so. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hardest } from './loudness.mjs';
import { openLab, whyNot } from './sound-lab.mjs';

const skip = whyNot(), timeout = 300000, db = (v) => (v > 0 ? 20 * Math.log10(v) : -Infinity);
async function shared(jobs, pages = 4) {   // several pages at once, each taking the next moment
  const labs = await Promise.all(Array.from({ length: Math.min(pages, jobs.length) }, () => openLab({ timeout: 280000 }))), left = jobs.map((j, k) => [k, j]), out = [];
  try {
    await Promise.all(labs.map(async (lab) => { for (let j; (j = left.shift());) out[j[0]] = await lab.render(j[1]); }));
    assert.deepEqual(labs.flatMap((l) => l.errors), []);
  } finally { await Promise.all(labs.map((l) => l.close())); }
  for (const [k, r] of out.entries()) assert.deepEqual(r.log.filter((l) => /^frame/.test(l)), [], JSON.stringify(jobs[k]));
  return out;
}

// The loudest three seconds of each, LUFS: what was set, and is to stay. The drive at full power on the runway is the
// loudest thing there is; the coast after it the quietest; between them each is where its moment asks for it.
const SET = [
  ['takeoff', 'chase', 30, -16.5], ['takeoff', 'cockpit', 30, -20], ['climb', 'cockpit', 15, -21.5], ['vacuum', 'cockpit', 10, -25.5],
  ['cutoff', 'cockpit', 20, -38.5], ['docking', 'cockpit', 22, -29], ['deck', 'cockpit', 25, -26], ['entry', 'cockpit', 12, -21.5],
  ['landing', 'cockpit', 45, -22.5], ['landing', 'chase', 45, -21], ['openRing', 'chase', 56, -19.5, { from: 52 }], ['openRing', 'cockpit', 56, -24, { from: 52 }],
  ['openRing', 'from the Ring', 56, -19.5, { from: 52 }],   // beside the pad, where the approach's own camera stands (-18 while that stood nearer)
  ['band', 'cockpit', 10, -36], ['openBand', 'cockpit', 10, -33], ['lobby', 'cockpit', 8, -41.5], ['vectoring', 'cockpit', 12, -20],
];

test('each moment of the flight is as loud as it was set to be, and none reaches full scale', { skip, timeout }, async () => {
  const got = await shared(SET.map(([moment, view, seconds, , args]) => ({ moment, view, seconds, args }))), lines = [];
  SET.forEach(([moment, view, , set], k) => {
    const m = got[k].measures;
    lines.push(`${moment} (${view}): ${m.shortTerm.toFixed(1)} LUFS, peak ${db(m.truePeak).toFixed(1)} dBFS`);
    assert.equal(m.bad, 0, `${moment}: not a number`);
    assert.ok(db(m.truePeak) < -3, `${moment}: ${db(m.truePeak).toFixed(1)} dBFS`);
  });
  const off = SET.map(([moment, view, , set], k) => [moment, view, got[k].measures.shortTerm - set]).filter(([, , d]) => !(Math.abs(d) <= 1.5));
  assert.deepEqual(off.map(([m, v, d]) => `${m} (${v}) ${d > 0 ? '+' : ''}${d.toFixed(1)}`), [], lines.join('\n'));
});

test('in vacuum the camera outside is given exactly nothing: over the roofed Ring\'s deck, in orbit under the drive, and on the way down to the open Ring until the air', { skip, timeout }, async () => {
  const [deck, vacuum, cutoff, down] = await shared([{ moment: 'deck', view: 'chase', seconds: 25 }, { moment: 'vacuum', view: 'chase', seconds: 4 }, { moment: 'cutoff', view: 'chase', seconds: 10 }, { moment: 'openRing', view: 'chase', seconds: 14, samples: true }]);
  for (const [name, r] of Object.entries({ deck, vacuum, cutoff })) assert.equal(r.measures.peak, 0, name);
  // down the autoland's path from 62 m: silence, and then the roar, rising out of nothing
  const [l] = down.channels, first = l.findIndex((v) => v !== 0) / 48000;
  assert.ok(first > 1.5 && first < 9, `the first sound at ${first.toFixed(1)} s`);
  const at = (t) => down.curve.find((c) => c.t >= t).lufs;
  assert.ok(at(first + 1.5) < at(first + 6) - 10 && at(first + 6) > -40, `${at(first + 1.5).toFixed(0)}, then ${at(first + 6).toFixed(0)} LUFS`);
});

test('nothing clicks: the ear moved from the cockpit to outside and back, the sound put off and on, the throttle stepped', { skip, timeout }, async () => {
  // (the throttle in the cockpit alone: outside, the drive's crackle is made of steps)
  const jobs = [{ moment: 'about', view: 'cockpit', samples: true }, { moment: 'about', view: 'cockpit', args: { orbit: true }, samples: true }, { moment: 'steps', view: 'cockpit', samples: true }];
  const got = await shared(jobs);
  got.forEach((r, k) => { const h = hardest(r.channels.map((x) => x.subarray(4800))); assert.ok(h.ratio < 7, `${JSON.stringify(jobs[k])}: ${h.ratio.toFixed(1)} times its own roughness at ${(h.at + 0.1).toFixed(2)} s`); });
});

test('the same flight sounds the same: two renders, sample for sample', { skip, timeout }, async () => {
  const [a, b] = await shared([{ moment: 'takeoff', view: 'chase', seconds: 9, samples: true }, { moment: 'takeoff', view: 'chase', seconds: 9, samples: true }]);
  let most = 0;
  a.channels.forEach((x, c) => x.forEach((v, i) => { most = Math.max(most, Math.abs(v - b.channels[c][i])); }));
  assert.ok(most < 1e-5, `they part by ${most}`);
});

test('the sound only listens: heard or not, the flight ends in the same state, to the last bit', { skip, timeout }, async () => {
  const jobs = [['takeoff', 'chase', 12], ['docking', 'cockpit', 12], ['deck', 'cockpit', 8], ['landing', 'chase', 8]].flatMap(([moment, view, seconds]) => [false, true].map((deaf) => ({ moment, view, seconds, deaf })));
  const got = await shared(jobs);
  for (let k = 0; k < jobs.length; k += 2) {
    assert.ok(got[k].measures.peak > 0 && got[k + 1].measures.peak === 0, `${jobs[k].moment}: heard, and then not`);
    assert.equal(got[k].hash, got[k + 1].hash, `${jobs[k].moment}: the flight's hash`);
  }
});
