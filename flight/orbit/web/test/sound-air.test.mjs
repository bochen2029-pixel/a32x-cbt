// The open Ring's air, heard: a craft comes down out of a vacuum into fifty metres of it. Stated as physics or as what the
// ear should meet, against made-up readouts and against the core's own air (the WebAssembly build's; ORBIT_CORE names
// another). handoff/RING_AIR_SPEC.md, 3.4 and 5.2, is the design. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUTO, Core, PH, RING } from '../src/core.js';
import { AIR_TOP_M, airAt, airTable, sigmaIn } from '../src/ring-air.js';
import { newMix, newInputs, mix, OUTSIDE } from '../src/sound-mix.js';
import { BELLS, C_OPEN, GIVES_BACK, TOP_M, arcTo, bellArc, bellsStruck, carry, inBand, inRing, mirrors, plumeNote, plumeWidth, sunSpoke, throughRing, washAt } from '../src/sound-ring.js';
import { fft } from '../src/sound-beds.js';
import { OCTAVES, ROOMS, SKY_DB, airAbsorption, roomIR, sheetImages } from '../src/sound-rooms.js';
import { Engine } from '../src/sound.js';
import { fakeAudio, reach, voice } from './fake-audio.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const skip = !existsSync(built) && `no module at ${built}: build it first`;
const near = (a, b, tol, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} is not ${b} within ${tol}`);
const db = (v) => 20 * Math.log10(v);
const run = (over = {}) => mix(Object.assign(newInputs(), over), newMix());
const make = async () => new Core(await createRequire(import.meta.url)(built)());
// the craft jet-borne on its way down, seen from 70 m behind, by the air at its plume and at the camera
const DOWN = { thr: 0.4, nozzle: 88, onGround: 0, gear: 1, open: 1, outside: 1, heard: 1, delay: 0.2, path: 70, range: 70, rho: 0 };

test('the air\'s top and how fast a sound goes in it are the core\'s, and nothing in the sound works the air out for itself', { skip }, async () => {
  assert.equal(TOP_M, AIR_TOP_M);
  near(C_OPEN, airAt(await make(), 0).sound, 1e-3);
  for (const f of ['sound.js', 'sound-mix.js', 'sound-ring.js', 'sound-land.js', 'sound-rooms.js', 'sound-engine.js']) {
    const src = readFileSync(join(here, '..', 'src', f), 'utf8');
    assert.ok(!/\bskin\s*=\s*7\b|8429|8430|0\.01688/i.test(src), `${f} has numbers of the air's own formula`);
  }
});

test('a sound goes as the square root of the air where it is made and where it is heard; nothing while either is in the vacuum', () => {
  near(carry(1, 1), 1, 1e-12); near(carry(0.25, 1), 0.5, 1e-12); near(carry(0.3, 0.3), 0.3, 1e-12, 'in one air, as its density');
  assert.equal(carry(0, 1), 0); assert.equal(carry(1, 0), 0); assert.equal(carry(NaN, 1), 0);
});

test('coming down: exactly nothing outside until the plume is in the air, then the roar over the skin\'s twenty metres, never falling back', { skip }, async () => {
  const core = await make(), at = (h, cam) => run({ ...DOWN, rho: 1.225 * airAt(core, h).sigma, jetAir: airAt(core, h).sigma, earAir: airAt(core, cam).sigma });
  // someone on the deck, the craft over them: its drive full on in the vacuum
  for (const h of [200, 80, 50.01, 50]) { const m = at(h, 1.7); assert.equal((m.roar + m.tear + m.crack + m.wash + m.hullAir + m.cabinAir + m.knocksAir) * m.out + m.hallOut * m.roar, 0, `${h} m up`); assert.ok(m.out > 0, 'and the listener is in the air'); }
  let last = 0;
  const level = [];
  for (let h = 49.9; h >= 25; h -= 0.1) { const m = at(h, 1.7), v = m.roar * m.out; assert.ok(v >= last, `at ${h.toFixed(1)} m`); last = v; level.push([h, v]); }
  const db45 = db(level.find(([h]) => h <= 45)[1] / last), db35 = db(level.find(([h]) => h <= 35)[1] / last);
  near(db45, db(Math.sqrt(airAt(core, 45).sigma)), 0.2, 'at 45 m, by the density there');
  assert.ok(db45 < -9 && db35 > -2, `${db45.toFixed(1)} dB at 45 m, ${db35.toFixed(1)} at 35`);
  // at the autoland's 2.2 m/s through the skin: from 40 dB down to within 1 in about the nine seconds the specification gives it
  const from = level.find(([, v]) => db(v / last) > -40)[0], to = level.find(([, v]) => db(v / last) > -1)[0];
  assert.ok((from - to) / 2.2 > 5 && (from - to) / 2.2 < 10, `${((from - to) / 2.2).toFixed(1)} s`);
  // it is the plume's air that counts, not the craft's: the bells hang under it, or stand over it with the nose down
  const hung = (craft, plume) => run({ ...DOWN, rho: 1.225 * airAt(core, craft).sigma, jetAir: airAt(core, plume).sigma, earAir: 1 }).roar;
  assert.ok(hung(51, 47) > 0 && hung(49, 51) === 0);
  // the other way round, a camera left up in the vacuum hears nothing of a craft in the air under it
  const over = at(20, 60);
  assert.equal(over.out, 0);
});

test('the roar comes in deep and climbs as the air closes round the plume', { skip }, async () => {
  near(plumeWidth(1), 1, 1e-12);
  // a perfect gas let out from a hundred atmospheres into a tenth of one, against the area ratio worked out by hand: M 4.65, 2.45 wide
  near(plumeWidth(0.1), 2.45, 0.03);
  assert.equal(plumeWidth(0), Infinity);
  const core = await make();
  let last = 0;
  for (let h = 49.9; h > 28; h -= 0.5) { const n = plumeNote(airAt(core, h).sigma); assert.ok(n >= last - 1e-12 && n <= 1 + 1e-3); last = n; }
  assert.ok(plumeNote(airAt(core, 47).sigma) < 0.35 && last > 0.99, 'from under a third of its note to all of it');
});

test('the deck and the top of the air each send it back: longer ways by the images\' geometry, the sky\'s upside down', () => {
  const w = new Float64Array(4);
  // 20 m up, the ear 34 up and 70 off across the deck: by the deck, the straight line to the source's image under it
  const range = Math.hypot(70, 14);
  mirrors(range, 20, 34, TOP_M, GIVES_BACK.deck, w);
  near(w[0], Math.hypot(70, 54) - range, 1e-9, 'the deck\'s way');
  near(w[2], Math.hypot(70, 46) - range, 1e-9, 'the sky\'s: 30 m up to it and 16 down');
  assert.ok(w[1] > 0 && w[3] < 0, 'the one as it came, the other upside down');
  near(w[1], GIVES_BACK.deck * (range / Math.hypot(70, 54)), 1e-12, 'thinned by its longer way');
  // just under the top of the air the sky's echo comes at once and cancels: a source at a mirror that turns sound over is hardly heard
  mirrors(70, 49.9, 49.9, TOP_M, GIVES_BACK.deck, w);
  assert.ok(w[2] < 0.001 && w[3] < -0.85);
  // over the Earth there is no such top, and above the Ring's there is none either
  mirrors(70, 5, 10, 0, GIVES_BACK.ground, w); assert.equal(w[3], 0);
  mirrors(70, 60, 10, TOP_M, GIVES_BACK.deck, w); assert.equal(w[3], 0);
  // on the way to the ear: later, and in the mix as shares of the straight sound
  const m = run({ ...DOWN, rho: 1.225, jetAir: 1, earAir: 1, floorM: 17, floorGives: 0.7, skyM: 13, skyGives: -0.8 });
  near(m.floorDelay - m.outDelay, 17 / 340.294, 1e-9); near(m.skyOut / m.out, -0.8, 1e-12);
  assert.equal(run({ ...DOWN, open: 0, rho: 1.225, skyGives: -0.8 }).skyOut, 0);
});

test('a sound in the open band falls as a point\'s to the depth of the air and as a line\'s from there: 3 dB each time it is twice as far', () => {
  near(db(inBand(20, 1) / inBand(40, 1)), 6.02, 0.01);
  near(db(inBand(500) / inBand(1000)), 3.01, 0.01);
  let last = Infinity;
  for (let d = 1; d < 5000; d *= 1.1) { const v = inBand(d); assert.ok(v <= last && v > 0); last = v; }
  assert.ok(db(inBand(1000) / (1 / 1000)) > 12, 'a kilometre off, over 12 dB more than in the open');
});

test('the open band answers as its shape says: the sky, 0.28 s up and back and again and again, then the far walls, nearly three seconds late and once more', () => {
  const open = sheetImages(ROOMS.open.sheet, 6.5), hall = sheetImages(ROOMS.hall.sheet, 6.5), at = (l, walls) => l.filter((i) => i.walls === walls).map((i) => i.at);
  near(Math.min(...at(open, 0)), (2 * TOP_M - 0.2 - 1.7) / C_OPEN, 1e-9, 'the sky, from the feet to the ear');
  near(Math.min(...at(open, 1)), 940 / C_OPEN, 0.03, 'the nearer wall'); near(Math.min(...at(open, 2)), 1880 / C_OPEN, 0.05, 'and both');
  // each as weak as its way is long and as what it meets leaves it: the first off the sky, at 250 Hz, by hand
  const first = open.reduce((a, b) => (b.at < a.at ? b : a)), L = first.at * C_OPEN;
  near(10 * Math.log10(first.energy[2] * L * L), -(0.01 + airAbsorption(250) * L), 0.01, 'nothing taken but by the air');
  assert.ok(hall.every((i) => !(i.walls === 0 && i.sky === 1 && i.floor === 0)) && hall.some((i) => i.sky === 1), 'the drive\'s first echo from the sky is left to the way that follows it down (mirrors)');
});

test('and the answer that is played has just that energy, the first of it upside down, and rises when the walls\' comes', () => {
  const fs = 48000, power = (x, a, b) => { let e = 0; for (let k = Math.floor(a * fs); k < b * fs; k++) e += x[k] * x[k]; return e; };
  for (const name of ['open', 'hall']) {
    const room = ROOMS[name], n = Math.floor(room.seconds * fs), l = new Float32Array(n), r = new Float32Array(n), list = sheetImages(room.sheet, room.seconds);
    roomIR(l, r, fs, room);
    // the octave about 500 Hz, by the transform, against the list's
    const size = 1 << 19, re = new Float64Array(size), im = new Float64Array(size);
    let got = 0;
    for (const x of [l, r]) { re.fill(0); im.fill(0); re.set(x); fft(re, im); for (let k = Math.floor((354 / fs) * size); k < (707 / fs) * size; k++) got += (re[k] ** 2 + im[k] ** 2) / 2 / ((353 / fs) * size); }
    near(10 * Math.log10(got / list.reduce((a, i) => a + i.energy[3], 0)), 0, 1, `${name}: its energy at 500 Hz, dB off the list's`);
    assert.ok(power(l, 2.6, 3.1) > 4 * power(l, 2, 2.5), `${name}: the walls`);
    if (name === 'open') {   // the first of it that is whole, off the smooth sky alone, stands far out of what the land has scattered
      let at = 0;
      for (let k = 0; k < 0.4 * fs; k++) if (Math.abs(l[k]) > Math.abs(l[at])) at = k;
      near(at / fs, 98.1 / C_OPEN, 1e-3); assert.ok(l[at] < 0 && r[at] < 0, 'turned over by the sky');
    }
  }
});

test('what the top of the air takes of each octave is what the core\'s own air takes, thinning, on the way to where the note is turned back', { skip }, async () => {
  const core = await make();
  OCTAVES.forEach((f, k) => {
    const from = Math.log(C_OPEN / (2 * Math.PI * f)), to = Math.log(20), n = 2000;   // from a sixth of a wave under the top, by the logarithm of the way
    let dB = 0;
    for (let i = 0; i < n; i++) { const z = Math.exp(from + ((i + 0.5) / n) * (to - from)); dB += 2 * (airAbsorption(f, 293.15, 50, 101.325 * airAt(core, TOP_M - z).sigma) - airAbsorption(f)) * z * ((to - from) / n); }
    near(SKY_DB[k], dB, 0.02 + 0.05 * dB, `${f} Hz`);
  });
});

test('the plume on the deck: from thirty metres down it tears at it, most at the touch, and only in the open Ring\'s air', () => {
  assert.equal(washAt(30), 0); assert.equal(washAt(1e9), 0); assert.equal(washAt(2), 1);
  assert.ok(washAt(15) > 0.2 && washAt(15) < washAt(6));
  assert.ok(run({ ...DOWN, rho: 1.225, nozzleHeight: 4 }).wash > 0.2);
  assert.equal(run({ ...DOWN, rho: 1.225, nozzleHeight: 4, nozzle: 0 }).wash, 0, 'blowing aft, it does not strike it');
  assert.equal(run({ ...DOWN, rho: 0, jetAir: 0, nozzleHeight: 4 }).wash, 0, 'in the roofed Ring\'s vacuum, nothing');
  assert.equal(run({ ...DOWN, open: 0, rho: 1.225, nozzleHeight: 4 }).wash, 0, 'and none from a height that is not over the open Ring\'s deck');
});

test('where a place is in the Ring, and how fast a craft goes through its air, are what the core\'s own readouts say', { skip }, async () => {
  const core = await make();
  core.reset();
  while (core.s.phase !== PH.orbit) core.step(500);
  const s = core.s, axis = [s.ringAxE, s.ringAxN, s.ringAxU], ref = [s.ringRefE, s.ringRefN, s.ringRefU], out = {};
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], third = cross(ref, axis), C = [s.ringE, s.ringN, s.ringU];
  for (const [deg, h, y] of [[0, 0, 0], [30, 20, -120], [200, 48, 400], [359, 1.7, 30]]) {
    const a = (deg * Math.PI) / 180, r = RING.floor - h, p = [0, 1, 2].map((k) => C[k] + r * (Math.sin(a) * ref[k] + Math.cos(a) * third[k]) + y * axis[k]);
    inRing(p, s, out);
    near(out.h, h, 1e-6, 'height'); near(out.y, y, 1e-6, 'across'); near(arcTo(out.arc, a * RING.floor), 0, 1e-5, 'round the floor, as the walk counts it');
    // at rest among the stars there, the floor sweeps by at the spin's speed; carried round with it, not at all
    const still = throughRing(p, { ...s, vrelE: 0, vrelN: 0, vrelU: 0 }, []);
    near(Math.hypot(...still), RING.spin * r, 1e-6);
    const w = cross(axis.map((v) => v * RING.spin), [0, 1, 2].map((k) => p[k] - C[k]));
    near(Math.hypot(...throughRing(p, { ...s, vrelE: w[0], vrelN: w[1], vrelU: w[2] }, [])), 0, 1e-9, 'riding with it');
  }
});

test('the place comes back when the drive is quiet, slowly, and only where there is air to hear it in', () => {
  const land = { leaves: 0.5, water: 0.5, falls: 0.3, town: 0.5 }, parked = { ...DOWN, ...land, thr: 0, rho: 1.225, jetAir: 1, earAir: 1, onRing: 1 };
  assert.ok(run(parked).place > 0.95 && run(parked).leaves > 0, 'the drive stopped');
  assert.ok(run({ ...parked, thr: 0.46, nozzleHeight: 5 }).place < 0.15, 'under it');
  assert.equal(run({ ...parked, earAir: 0, rho: 0, jetAir: 0 }).place, 0, 'in the vacuum');
  const inside = run({ ...parked, outside: 0 });
  assert.ok(inside.place === 0 && inside.placeAboard > 0.2 && inside.placeAboard < 0.6, 'aboard, through the wall');
  assert.equal(run({ ...parked, open: 0 }).place, 0, 'the roofed Ring\'s deck is a vacuum');
  // the wheel's own turning is felt by whatever stands on it, air or none
  assert.ok(run({ onRing: 1, rho: 0, onGround: 0 }).wheel > 0 && run({ onRing: 0, rho: 0, onGround: 0 }).wheel === 0);
  const { ac } = fakeAudio(), e = new Engine(ac);
  e.openAir();
  const at = e.keys.indexOf('place');
  assert.ok(e.up[at] > 2 && e.down[at] < 0.5, 'it goes at once and comes back over seconds, as ears do');
  e.apply(run(parked), 0, true);
  assert.ok(reach(voice(e, 'leaves'), ac.destination) > 0);
});

test('the bells go round with the wheel: each spoke\'s once a turn, a sixth of a turn after the last, and none in time not lived through', { skip }, async () => {
  const core = await make();
  core.reset();
  while (core.s.phase !== PH.orbit) core.step(500);
  const rung = [], struck = [], dt = 0.1;
  let was = NaN;
  for (let t = 0; t < 2 * 141.83; t += dt) {
    core.step(Math.round(dt * 50));
    const now = sunSpoke(core.s);
    for (const k of bellsStruck(was, now, struck)) rung.push([core.s.t, k]);
    was = now;
  }
  assert.ok(rung.length === 12 || rung.length === 13, `${rung.length} in two turns`);
  const sixth = (2 * Math.PI) / RING.spin / RING.spokes;
  for (let i = 1; i < rung.length; i++) {
    near(rung[i][0] - rung[i - 1][0], sixth, 0.25, 'a sixth of a turn apart');
    assert.equal((((rung[i][1] - rung[i - 1][1]) % 6) + 6) % 6, (((rung[1][1] - rung[0][1]) % 6) + 6) % 6, 'always the next spoke the same way round');
  }
  assert.equal(new Set(rung.slice(0, 6).map(([, k]) => k)).size, 6, 'all six in a turn');
  assert.deepEqual(bellsStruck(0.1, 2.9, []), [], 'a jump in time strikes none');
  assert.deepEqual(bellsStruck(NaN, 1, []), []);
  // the way to one: the short way round, and from the deck's middle the two nearest stand alike, 2,618 m each way: 7.6 s
  near(arcTo(2618, bellArc(0)), -2618, 1, 'back'); near(arcTo(2618, bellArc(1)), 2618, 1, 'and on');
  near(arcTo(100, bellArc(5)), -5336, 1, 'over the seam');
  assert.equal(BELLS.length, RING.spokes);
  assert.ok(OUTSIDE > 0 && OUTSIDE < 1);
});

test('the table the sound reads the ear\'s air from is the core\'s', { skip }, async () => {
  const core = await make(), table = airTable(core);
  for (let h = 0; h < 55; h += 0.37) near(sigmaIn(table, h), airAt(core, h).sigma, 3e-4);
  assert.ok(AUTO.autoland === 7);
});

test('after a crash nothing that lasts is heard, whichever voice it is, aboard or outside, in the field\'s air or the Ring\'s', () => {
  const { ac } = fakeAudio(), e = new Engine(ac);
  e.openAir();
  // everything going at once, the wind on the camera and the breeze with it
  const all = { thr: 1, tas: 200, mach: 0.6, qbar: 24000, alpha: 25, heat: 1, rcs: 1, gimbalRate: 90, burst: 1, earSpeed: 200, breeze: 2, leaves: 1, water: 1, falls: 1, town: 1, onRing: 1, delay: 0.2, path: 70, rho: 1.225, jetAir: 1, earAir: 1 };
  let t = 0;
  for (const outside of [0, 1]) for (const open of [0, 1]) for (const crashed of [0, 1]) {
    e.apply(run({ ...all, outside, open, onGround: 0, crashed }), (t += 60), true);
    const loud = [...new Set(e.keys)].filter((k) => { const g = voice(e, k); return g && k !== 'ui' && k !== 'master' && reach(g, ac.destination) > 0; });
    if (crashed) assert.deepEqual(loud, [], `outside ${outside}, open ${open}`);
    else assert.ok(loud.length > 10 && loud.includes('eyeWind') === Boolean(outside), `${loud.length} voices before it`);
  }
});
