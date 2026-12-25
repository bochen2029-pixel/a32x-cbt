// What the flight does to the air and the light about the craft, as the page works it out (fx-math.js, fx-now.js): each
// held to the physics it claims. A stream squeezed by thick air and let go by thin; mist that is only water the air can
// no longer hold; a trail where it is cold enough and nowhere else; light by Planck's law and cooling by Stefan's; small
// thrusters that give what is asked and nothing besides. No browser and no three.js. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { BELL, thrusters } from '../src/craft-shape.js';
import {
  CHAMBER, CP, DROP, EXIT_MACH, GAMMA, LATENT, R_AIR, R_VAPOUR, SIGMA, TURN_MOST, areaAt, brakeTemp, bulk, burstAt, condensed, contrail, exhaust, follow, hotLight, humidity, leeMist,
  machAt, plumeBox, plumeLamp, portsFor, rim, saturation, seeded, sheath, splash, stopDown, suction, tipPull, tyreSmoke, valve, veil,
} from '../src/fx-math.js';
import { flowPast, floorUnder, jetsNow } from '../src/fx-now.js';

// the 1976 standard atmosphere to 25 km, for the tests' own air
function standard(h) {
  if (h < 11000) { const T = 288.15 - 0.0065 * h; return { T, p: 101325 * (T / 288.15) ** 5.25588 }; }
  const p11 = 22632.1;
  return { T: 216.65, p: p11 * Math.exp((-9.80665 * (h - 11000)) / (R_AIR * 216.65)) };
}

test('the exhaust: narrower than its mouth in thick air, as wide where the pressures agree, ever wider above', () => {
  const at = (h) => exhaust(1, standard(h).p);
  assert.ok(at(0).radius < 0.75 * BELL.exit && at(0).turn < 0, `at sea level ${at(0).radius.toFixed(2)} m, squeezed`);
  // where the bell suits the air: the pressure it expands the gas to
  const suits = CHAMBER / (1 + ((GAMMA - 1) / 2) * EXIT_MACH ** 2) ** (GAMMA / (GAMMA - 1)), e = exhaust(1, suits);
  assert.ok(Math.abs(e.radius - BELL.exit) < 1e-6 && Math.abs(e.turn) < 1e-6 && Math.abs(e.mach - EXIT_MACH) < 1e-6, 'there it leaves as it is');
  assert.ok(suits < standard(7500).p && suits > standard(9500).p, `${suits.toFixed(0)} Pa, the air at 8.5 km`);
  let last = at(0);
  for (let p = 90000; p > 1e-4; p *= 0.8) {
    const now = exhaust(1, p);
    assert.ok(now.radius > last.radius && now.cell > last.cell && now.turn > last.turn && now.reach > last.reach, `at ${p} Pa`);
    last = now;
  }
  assert.ok(last.turn > Math.PI / 2 && last.turn < TURN_MOST, 'into nothing it turns past square to the bell, and no further than a gas can');
  assert.ok(Math.abs(areaAt(machAt(CHAMBER / 101325)) * BELL.throat ** 2 - at(0).radius ** 2) < 1e-9, 'the stream\'s area is the one its Mach number needs');
});

test('in thin air the jet\'s edge leaves the lip at the angle the gas turns there, and bends round to run with the column', () => {
  for (const h of [12000, 16000, 20000]) {
    const e = exhaust(1, standard(h).p), step = 1e-4;
    assert.ok(Math.abs(rim(e, 0) - BELL.exit) < 1e-9, 'from the lip');
    assert.ok(Math.abs((rim(e, step) - rim(e, 0)) / step - Math.tan(e.turn)) < 0.01, `at ${h} m it leaves at ${((Math.atan((rim(e, step) - rim(e, 0)) / step) * 180) / Math.PI).toFixed(1)} degrees, and the gas turns ${((e.turn * 180) / Math.PI).toFixed(1)}`);
    let last = 0;
    for (let x = 0; x < 200; x += 0.5) { const r = rim(e, x); assert.ok(r >= last && r <= 1.35 * e.radius + 1e-9); last = r; }
    assert.ok(last > 1.3 * e.radius, 'and comes to run beside it');
  }
  assert.equal(rim(exhaust(1, 101325), 7), bulk(exhaust(1, 101325), 7), 'squeezed, it has no edge but its own');
});

test('the camera closes down for a fire, and opens again: less light the fiercer, never none, and all of it when there is none', () => {
  assert.equal(stopDown(0), 1);
  let last = 1;
  for (let s = 0; s <= 1; s += 0.05) { const e = stopDown(s); assert.ok(e <= last && e > 0.3); last = e; }
  assert.ok(last < 0.5);
});

test('the diamonds: spaced by Pack\'s rule, strongest where the pressures differ most, none when the drive only idles', () => {
  const e = exhaust(1, 101325);
  assert.ok(Math.abs(e.cell - 1.306 * 2 * e.radius * Math.sqrt(e.mach ** 2 - 1)) < 1e-9);
  assert.ok(e.cell > 3 && e.cell < 5, `${e.cell.toFixed(1)} m at sea level`);
  assert.ok(exhaust(1, 101325).diamonds > exhaust(1, 33000).diamonds + 0.5);
  assert.deepEqual([exhaust(0.05, 101325).diamonds, exhaust(0.05, 101325).cell], [0, 0], 'a stream under the speed of sound has no shocks');
  assert.equal(exhaust(0, 101325).throttle, 0);
  assert.equal(plumeBox(exhaust(0, 0)).length, 0);
});

test('a plume near a floor: from a fan to a column as the pressure comes up, its light and its dust with it', () => {
  // the last fifty metres to the open Ring's floor: vacuum, then the skin, then sea level's air
  const wide = [0, 200, 2000, 20000, 101325].map((p) => bulk(exhaust(0.6, p), 12));
  for (let i = 1; i < wide.length; i++) assert.ok(wide[i] < wide[i - 1], `${wide.map((w) => w.toFixed(1))}`);
  assert.ok(wide[0] > 5 * wide[4]);
  assert.ok(plumeLamp(exhaust(1, 101325)).back < plumeLamp(exhaust(1, 0)).back, 'its light comes from close behind the mouth in air');
  assert.equal(splash(exhaust(1, 0), 706e3, 5, 0), 0, 'with no air there is no cloud');
  assert.ok(splash(exhaust(1, 101325), 706e3, 5, 101325) > 0.9);
  assert.equal(splash(exhaust(1, 101325), 706e3, 80, 101325), 0, 'nor from high up');
});

test('saturation is the tables\' (Magnus and Sonntag), and over ice less than over water', () => {
  for (const [c, pa] of [[0, 611.2], [10, 1228], [20, 2339], [30, 4247], [-20, 125.6]]) assert.ok(Math.abs(saturation(273.15 + c) / pa - 1) < 0.004, `${c} C: ${saturation(273.15 + c)}`);
  assert.ok(Math.abs(saturation(273.15 - 40, true) / 12.85 - 1) < 0.01, `${saturation(233.15, true)} Pa over ice at -40`);
  for (let c = -1; c > -50; c -= 5) assert.ok(saturation(273.15 + c, true) < saturation(273.15 + c));
});

test('mist is water the air can no longer hold: what falls out and what stays make what there was, just saturated', () => {
  for (const [T, p, damp, ratio] of [[288, 101325, 0.7, 0.7], [278, 84500, 0.8, 0.55], [293, 100000, 0.95, 0.9], [228, 30000, 0.8, 0.8]]) {
    const m = condensed(T, p, damp, ratio), cold = T * ratio ** (2 / 7), ice = cold < 236, rho = (p * ratio) / (R_AIR * cold);
    const had = (damp * saturation(T, T < 236) * ratio) / (R_VAPOUR * cold), warm = cold + (LATENT * m) / (rho * CP);
    assert.ok(m > 0 && m < had, `${m} of ${had} kg/m3`);
    assert.ok(Math.abs((had - m) * R_VAPOUR * warm / saturation(warm, ice) - 1) < 1e-3, 'what is left is just what the warmed air holds');
  }
  assert.equal(condensed(288, 101325, 0.7, 1), 0, 'no pull, no mist');
  assert.equal(condensed(288, 101325, 0.05, 0.9), 0, 'dry air gives none');
  assert.ok(condensed(288, 101325, 0.9, 0.7) > condensed(288, 101325, 0.6, 0.7));
  assert.ok(veil(1e-3) > 1 && veil(1e-3) === (1.5 * 1e-3) / (1000 * DROP), 'a gram in each cubic metre hides what is a metre behind it');
});

test('over the wing: clear in cruise, ropes when it is pulled hard low down, a torn wake past the stall, and nothing in dry thin air', () => {
  const low = { T: 278, p: 84500, damp: humidity(1500) }, high = { ...standard(20000), damp: humidity(20000) };
  const cruise = leeMist(3, 20000, low), pull = leeMist(15, 20000, low), stalled = leeMist(80, 20000, low);
  assert.equal(cruise.core + cruise.sheet + cruise.wake, 0);
  assert.ok(pull.core > 1 && pull.core > pull.sheet && pull.wake === 0, `${JSON.stringify(pull)}`);
  assert.ok(stalled.wake > 1 && stalled.sheet === 0 && stalled.burst === 1);
  assert.ok(leeMist(15, 20000, high).core < 0.02, 'no water at 20 km');
  assert.ok(leeMist(15, 20000, low, 1).core < 0.2 * pull.core, 'burst, as the core says it has, the ropes are gone');
  assert.equal(burstAt(20), 0);
  assert.ok(suction(20).core > suction(20).sheet, 'the vortex\'s core is the lowest pressure over the wing');
  assert.ok(tipPull(5, 50000, 1.1, 120, 95000) > tipPull(1, 50000, 1.1, 120, 95000) && tipPull(1, 50000, 0, 7000, 0) === 0);
});

test('a trail between about 8 and 12 km, and not low down where it is warm nor high up where there is nothing to make it', () => {
  const at = (h) => { const a = standard(h); return contrail(a.T, a.p, humidity(h)); };
  for (const h of [0, 2000, 4000, 5000]) assert.equal(at(h).forms, 0, `at ${h} m`);
  for (const h of [8000, 9000, 10000, 11000, 12000]) assert.ok(at(h).forms > 0.95, `at ${h} m`);
  assert.ok(at(20000).forms < 0.05);
  assert.ok(at(9000).lasts > 40 && at(9000).lasts > 5 * at(14000).lasts, 'long in damp air, short in dry');
});

test('hot things shine by Planck\'s law, red first, and the shader has the same number', () => {
  const planck = (l, T) => 1 / (l ** 5 * (Math.exp(14387.77 / (l * T)) - 1));
  for (const T of [900, 1200, 1500, 1900, 3000]) {
    const c = hotLight(T);
    [0.61, 0.55, 0.465].forEach((l, k) => assert.ok(Math.abs(c[k] / (planck(l, T) / planck(0.61, 1500)) - 1) < 2e-3, `${T} K, ${l} um`));
    assert.ok(c[0] > c[1] && c[1] > c[2]);
  }
  assert.ok(Math.abs(hotLight(1500)[0] - 1) < 1e-12);
  assert.deepEqual(hotLight(400), [0, 0, 0]);
  const shader = Number(readFileSync(new URL('../src/craft-skin.js', import.meta.url), 'utf8').match(/return ([\d.e]+) \* pow\(L, vec3\(-5\.0\)\)/)[1]);
  assert.ok(Math.abs(shader * 0.61 ** -5 * Math.exp(-14388 / (0.61 * 1500)) - 1) < 1e-3, `${shader}`);
  assert.ok(brakeTemp(0) < 320 && hotLight(brakeTemp(0.8))[0] > 0 && hotLight(brakeTemp(0.4))[0] === 0, 'brakes glow only when they are very hot');
});

test('a tile cools by the fourth power: fast when bright, slowly after, never past what holds it, the same at any frame rate', () => {
  const run = (dt, over) => { let T = 1500; for (let t = 0; t < over - 1e-9; t += dt) T = follow(T, 300, dt); return T; };
  const first = 1500 - follow(1500, 300, 0.01), rate = (0.85 * SIGMA * (1500 ** 4 - 300 ** 4)) / 9000;
  assert.ok(Math.abs(first / 0.01 / rate - 1) < 0.01, `${(first / 0.01).toFixed(1)} K/s against Stefan's ${rate.toFixed(1)}`);
  assert.ok(Math.abs(run(0.02, 30) - run(0.5, 30)) < 6 && Math.abs(run(0.02, 30) - run(5, 30)) < 6);
  assert.ok(1500 - run(0.1, 10) > 3 * (run(0.1, 60) - run(0.1, 70)));
  let T = 300;
  for (let k = 0; k < 400; k++) { const n = follow(T, 1400, 0.5); assert.ok(n >= T && n <= 1400); T = n; }
  assert.ok(T > 1390);
});

test('the air of an entry shines with its heat, whiter the faster, and a climb through Mach 2 does not', () => {
  let last = sheath(0, 7600);
  assert.equal(last.strength, 0);
  for (let q = 5e4; q <= 6e5; q += 5e4) { const s = sheath(q, 7600); assert.ok(s.strength >= last.strength); last = s; }
  assert.equal(last.strength, 1);
  assert.equal(sheath(9000, 650).strength, 0);
  assert.ok(sheath(3e5, 7600).core[2] > sheath(3e5, 3000).core[2]);
});

const effect = (u) => {   // what a set of ports does: a push, and a turn about the centre of mass
  const F = [0, 0, 0], M = [0, 0, 0];
  thrusters().forEach(({ p, d }, i) => {
    for (let k = 0; k < 3; k++) F[k] -= u[i] * d[k];
    M[0] -= u[i] * (p[1] * d[2] - p[2] * d[1]); M[1] -= u[i] * (p[2] * d[0] - p[0] * d[2]); M[2] -= u[i] * (p[0] * d[1] - p[1] * d[0]);
  });
  return { F, M };
};

test('the small thrusters give the push or the turn asked for and nothing else to speak of', () => {
  const used = new Set();
  for (let a = 0; a < 3; a++) for (const s of [1, -1]) {
    const one = [0, 0, 0];
    one[a] = s;
    const push = effect(portsFor(one, [0, 0, 0])), turn = effect(portsFor([0, 0, 0], one));
    assert.ok(s * push.F[a] > 1, `asked ${one}, pushed ${push.F}`);
    push.F.forEach((f, k) => { if (k !== a) assert.ok(Math.abs(f) < 0.05 * Math.abs(push.F[a]), `asked ${one}, pushed ${push.F}`); });
    assert.ok(Math.hypot(...push.M) < 0.06 * 13 * Math.abs(push.F[a]), `asked for a push it turns by ${push.M}`);
    assert.ok(s * turn.M[a] > 1, `asked ${one}, turned ${turn.M}`);
    turn.M.forEach((m, k) => { if (k !== a) assert.ok(Math.abs(m) < 0.2 * Math.abs(turn.M[a]), `asked ${one}, turned ${turn.M}`); });
    assert.ok(Math.hypot(...turn.F) < 0.05 * Math.abs(turn.M[a]), `asked to turn it pushes by ${turn.F}`);
    for (const u of [portsFor(one, [0, 0, 0]), portsFor([0, 0, 0], one)]) u.forEach((v, i) => { assert.ok(v >= 0 && v <= 1); if (v > 0) used.add(i); });
  }
  assert.equal(used.size, thrusters().length, 'and every port has its work');
  assert.ok(portsFor([0, 0, 0], [0, 0, 0]).every((v) => v === 0));
});

test('a port is open for its share of the time', () => {
  for (const share of [0.25, 0.5, 0.8]) {
    let open = 0;
    for (let k = 0; k < 20000; k++) if (valve(share, k * 0.013, 3)) open++;
    assert.ok(Math.abs(open / 20000 - share) < 0.02, `${share}: open ${open / 20000}`);
  }
  assert.ok(valve(1, 0.3, 1) && !valve(0, 0.3, 1));
});

test('the seeds are even, and the same twice', () => {
  const n = 20000, bins = new Array(10).fill(0);
  for (let i = 0; i < n; i++) { const v = seeded(i, 4); assert.ok(v >= 0 && v < 1); assert.equal(v, seeded(i, 4)); bins[Math.floor(v * 10)]++; }
  for (const b of bins) assert.ok(Math.abs(b / n - 0.1) < 0.012, `${bins}`);
  assert.ok(tyreSmoke(90, 0.7) > tyreSmoke(40, 0.7) && tyreSmoke(10, 0.7) === 0);
});

test('the air comes from ahead, and from below when the nose is high', () => {
  const near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-12, `${a}`));
  near(flowPast(0, 0), [-1, 0, 0]);
  near(flowPast(90, 0), [0, 1, 0]);
  near(flowPast(0, 90), [0, 0, -1]);   // slipping to the right, the air crosses from the right
});

test('the floor under the craft: the Earth\'s near it, the deck\'s over the deck, and none over the Ring\'s roof', () => {
  const s = { alt: 3, tas: 50, vs: -3, ringRange: 9e6 }, up = [0, 0, 1];
  assert.deepEqual(floorUnder({ s, P: [0, 0, 3], up }), { kind: 'earth', up, height: 3, speed: Math.sqrt(2491) });
  const ring = { alt: 5e5, ringRange: 4980, ringE: 0, ringN: 0, ringU: 5e5, ringAxE: 0, ringAxN: 1, ringAxU: 0 }, P = [0, 40, 5e5 - 4980];
  const over = floorUnder({ s: ring, P, up, deck: { sectorS: 100, along: 3, across: 4 }, ringAir: { open: 0 } });
  assert.equal(over.kind, 'deck');
  assert.ok(Math.abs(over.height - 20) < 1e-6 && Math.abs(over.speed - 5) < 1e-12 && Math.abs(over.up[2] - 1) < 1e-9, `${JSON.stringify(over)}`);
  assert.equal(floorUnder({ s: ring, P, up, deck: { sectorS: 1200, along: 3, across: 4 }, ringAir: { open: 0 } }), null, 'under the roof, past the deck\'s end');
  assert.equal(floorUnder({ s: ring, P, up, deck: { sectorS: 1200, along: 3, across: 4 }, ringAir: { open: 1 } }).kind, 'deck', 'in the open world the whole band is floor');
  assert.equal(floorUnder({ s: { ...ring, ringRange: 25000 }, P: [0, 0, 5.3e5], up, deck: { sectorS: 0 }, ringAir: { open: 0 } }), null);
});

test('jets: two aft; and jet-borne the lift jet and the posts as well, the one under the low wing the harder', () => {
  assert.equal(jetsNow({ throttle: 0, swivel: 0 }).length, 0);
  const aft = jetsNow({ throttle: 1, swivel: 0 });
  assert.equal(aft.length, 2);
  assert.ok(aft.every((j) => j.d[0] === -1));
  const hover = jetsNow({ throttle: 0.6, swivel: Math.PI / 2, jet: 1, turnX: -0.5 });
  assert.equal(hover.length, 5);
  assert.ok(hover.every((j) => j.d[1] < -0.999), 'all down');
  const [left, right] = hover.slice(3);
  assert.ok(left.p[2] < 0 && right.p[2] > 0 && right.power > left.power, 'asked to roll left, the right post pushes that wing up');
});

// What GLSL leaves undefined, found in a source: a smoothstep whose first edge is the higher, and a square written as a power,
// which is not a number where what is squared is negative. A card may give anything for either.
function undefinedGlsl(text) {
  const found = [];
  for (const m of text.matchAll(/(?<![.\w])smoothstep\(\s*(-?[0-9.]+)\s*,\s*(-?[0-9.]+)\s*,/g)) if (Number(m[1]) >= Number(m[2])) found.push(m[0]);
  for (const m of text.matchAll(/(?<![.\w])pow\(/g)) {
    let i = m.index + m[0].length, depth = 1, comma = i;
    for (; depth; i++) { const c = text[i]; depth += (c === '(') - (c === ')'); if (c === ',' && depth === 1) comma = i; }
    if (/^\s*[0-9]*[02468]\.0\s*$/.test(text.slice(comma + 1, i - 1)) && !/^\s*(max|smoothstep|abs|0\.5 \+ 0\.5)/.test(text.slice(m.index + m[0].length, comma))) found.push(text.slice(m.index, i));
  }
  return found;
}

test('no shader of the craft\'s or its effects\' leans on what GLSL leaves undefined', () => {
  const src = new URL('../src/', import.meta.url), files = readdirSync(src).filter((f) => /^(craft|fx|glow|pipeline)/.test(f));
  assert.ok(files.length >= 20, `${files.length} files`);
  for (const f of files) assert.deepEqual(undefinedGlsl(readFileSync(new URL(f, src), 'utf8')), [], f);
  assert.deepEqual(undefinedGlsl('smoothstep(1.0, 0.5, x) + pow(a - b, 2.0) + pow(max(0.0, a - b), 2.0) + smoothstep(0.5, 1.0, x)'), ['smoothstep(1.0, 0.5,', 'pow(a - b, 2.0)'], 'the scan sees both, and lets the sound ones by');
});
